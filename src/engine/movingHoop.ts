/**
 * A ball's passage against a hoop that moves (moving hoop design, 2026-12-27).
 *
 * An upright is a slender rod standing in turf. Struck low down it bends away, swings back and shakes its energy into
 * the ground, all while the ball is still in the jaws, so neither a rigid upright nor a lower bounce plays it. From a
 * ball's first touch until it is clear, the ball and both uprights are therefore played together at IMPACT_DT.
 *
 * The rod. Upright and leg are one Euler–Bernoulli rod in finite differences, its foot free, the ground a spring and a
 * dashpot along the leg and half the crown's mass on its top. It is reduced to its MODES lowest modes, whose dampings
 * stay coupled because the ground damps only the leg. An upright swings alike, and independently, across the hoop's
 * plane and along it. The two uprights are not joined, and an upright does not move vertically.
 *
 * The contact. The impact's clamped spring and dashpot (impact/contactLaw.ts), set by the restitution and contact time
 * of a ball on a body that cannot move, so that the hoop's own give comes only from the rod; and Coulomb friction, at
 * most what stops the slip. The rod is met at the height of a ball on the turf, however high the ball is.
 *
 * The turf. A ball on it is held up, rubbed against its slip and slowed as it rolls, as in free motion. Friction from an
 * upright can lift it off; its landing ends the stretch, for the caller to play (impact/landing.ts).
 */
import { CONTACT_TOLERANCE } from "./detect";
import { lawFromContactTime, normalForce, type PairLaw } from "./impact/contactLaw";
import { IMPACT_DT } from "./impact/integrate";
import { horizontal, length, vec3 } from "./math/vec3";
import { onTurf } from "./motion";
import { RESTING_SPEED } from "./push";
import { SETTLE_SPEED } from "./resolve";
import type { BallState, Cylinder, Hoop, HoopMake, World } from "./types";
import { hoopHalfSpan, hoopLateral, motionParamsAt, turfAt, uprightsOf } from "./world";

/** Steps in one stretch of a passage: 0.5 ms, about one contact, short enough to draw as a uniform acceleration. */
const STRETCH_STEPS = 100;

/** Modes kept of each rod. Numerical: twice as many move no run past the hoop beyond the scatter between aims. */
export const MODES = 8;

/** Spacing (m) of the rod's nodes. Numerical. */
const NODE_SPACING = 0.008;

/** An upright that can swing no further than this (m) is still: far below the clearance in the jaws. Numerical. */
const STILL = 2e-5;

/** Longest passage (s). A bound against a passage that never ends, not physical: real ones last 10 to 60 ms. */
const PASSAGE_CAP = 1;

/** One upright's modes, their shapes scaled to unit modal mass. */
export interface UprightModes {
    /** Each mode's squared angular frequency (1/s²), and its displacement at the ball's height (1/√kg). */
    readonly stiffness: Float64Array;
    readonly shape: Float64Array;
    /** The ground's damping between modes (1/s), row by row. */
    readonly damping: Float64Array;
    /** How far a steady force moves the upright at the ball's height (m/N). */
    readonly compliance: number;
    /** What a blow there gives the upright in speed (1/kg). */
    readonly mobility: number;
}

/** The eigenvalues of the symmetric matrix `a` (n × n, by rows; overwritten) and its eigenvectors, by columns. */
function symmetricModes(a: Float64Array, n: number): { values: Float64Array; vectors: Float64Array } {
    const vectors = new Float64Array(n * n);
    let scale = 0;
    for (let i = 0; i < n; i++) {
        vectors[i * n + i] = 1;
        scale = Math.max(scale, Math.abs(a[i * n + i] as number));
    }
    // Cyclic Jacobi: rotate every pair until the largest off-diagonal entry is at rounding level.
    for (let sweep = 0; sweep < 60; sweep++) {
        let worst = 0;
        for (let p = 0; p < n - 1; p++) {
            for (let q = p + 1; q < n; q++) {
                const apq = a[p * n + q] as number;
                worst = Math.max(worst, Math.abs(apq));
                if (Math.abs(apq) <= 1e-16 * scale) {
                    continue;
                }
                const theta = ((a[q * n + q] as number) - (a[p * n + p] as number)) / (2 * apq);
                const t = (theta >= 0 ? 1 : -1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
                const c = 1 / Math.sqrt(t * t + 1);
                const s = t * c;
                for (let k = 0; k < n; k++) {
                    const [kp, kq] = [a[k * n + p] as number, a[k * n + q] as number];
                    a[k * n + p] = c * kp - s * kq;
                    a[k * n + q] = s * kp + c * kq;
                }
                for (let k = 0; k < n; k++) {
                    const [pk, qk] = [a[p * n + k] as number, a[q * n + k] as number];
                    a[p * n + k] = c * pk - s * qk;
                    a[q * n + k] = s * pk + c * qk;
                    const [vp, vq] = [vectors[k * n + p] as number, vectors[k * n + q] as number];
                    vectors[k * n + p] = c * vp - s * vq;
                    vectors[k * n + q] = s * vp + c * vq;
                }
            }
        }
        if (worst <= 1e-14 * scale) {
            break;
        }
    }
    return { values: Float64Array.from({ length: n }, (_, i) => a[i * n + i] as number), vectors };
}

/** Works out the `kept` lowest modes of an upright of `hoop`, made as `make`, struck `height` above the lawn. */
export function uprightModes(hoop: Hoop, make: HoopMake, height: number, kept = MODES): UprightModes {
    const h = NODE_SPACING;
    const { uprightRadius: radius, crownClearance } = hoop;
    const buried = Math.round(make.legLength / h);
    const n = buried + Math.round((crownClearance + radius) / h) + 1;
    const mass = new Float64Array(n);
    const dashpot = new Float64Array(n);
    const k = new Float64Array(n * n);
    const add = (i: number, j: number, value: number): void => {
        k[i * n + j] = (k[i * n + j] as number) + value;
    };
    // The speed of a shear wave in the ground, whose shear modulus is about a third of its Young's modulus.
    const wave = Math.sqrt(make.groundModulus / 3 / make.groundDensity);
    for (let i = 0; i < n; i++) {
        const d = 2 * radius + (i < buried ? ((make.legDiameter - 2 * radius) * i) / buried : 0);
        mass[i] = ((make.density * Math.PI * d * d) / 4) * h;
        if (i < buried) {
            add(i, i, make.groundModulus * h);
            // What a rod shaken sideways sends off through the ground: about 4·ρ·v·d for each metre of it.
            dashpot[i] = 4 * make.groundDensity * wave * d * h;
        }
        if (i > 0 && i < n - 1) {
            const bend = (make.youngModulus * Math.PI * d * d * d * d) / 64 / (h * h * h);
            const curve = [1, -2, 1];
            curve.forEach((a, p) => curve.forEach((b, q) => add(i - 1 + p, i - 1 + q, bend * a * b)));
        }
    }
    // Half the crown: a bar of the upright's section across half the hoop.
    mass[n - 1] = (mass[n - 1] as number) + make.density * Math.PI * radius * radius * (hoopHalfSpan(hoop) + radius);
    const root = Float64Array.from(mass, (m) => Math.sqrt(m));
    for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
            k[i * n + j] = (k[i * n + j] as number) / ((root[i] as number) * (root[j] as number));
        }
    }
    const { values, vectors } = symmetricModes(k, n);
    const order = Array.from({ length: n }, (_, i) => i)
        .sort((a, b) => (values[a] as number) - (values[b] as number) || a - b)
        .slice(0, kept);
    const at = (node: number, mode: number): number => (vectors[node * n + mode] as number) / (root[node] as number);
    const struck = buried + height / h;
    const low = Math.min(Math.floor(struck), n - 2);
    const shape = Float64Array.from(order, (m) => at(low, m) + (struck - low) * (at(low + 1, m) - at(low, m)));
    const stiffness = Float64Array.from(order, (m) => values[m] as number);
    const damping = new Float64Array(order.length * order.length);
    order.forEach((a, p) =>
        order.forEach((b, q) => {
            let sum = 0;
            for (let i = 0; i < buried; i++) {
                sum += (dashpot[i] as number) * at(i, a) * at(i, b);
            }
            damping[p * order.length + q] = sum;
        }),
    );
    let [compliance, mobility] = [0, 0];
    shape.forEach((s, m) => {
        compliance += (s * s) / (stiffness[m] as number);
        mobility += s * s;
    });
    return { stiffness, shape, damping, compliance, mobility };
}

const cache = new Map<string, UprightModes>();

function modesOf(hoop: Hoop, make: HoopMake, height: number): UprightModes {
    const metal = [make.legDiameter, make.legLength, make.youngModulus, make.density];
    const ground = [make.groundModulus, make.groundDensity];
    const key = [hoop.uprightRadius, hoop.innerWidth, hoop.crownClearance, height, ...metal, ...ground].join("/");
    let modes = cache.get(key);
    if (modes === undefined) {
        modes = uprightModes(hoop, make, height);
        cache.set(key, modes);
    }
    return modes;
}

/** A passage in progress: the hoop, and how its uprights are swinging. Never changed in place. */
export interface Passage {
    readonly hoop: Hoop;
    /** Time (s) since the ball first touched. */
    readonly age: number;
    /**
     * The modes' displacements and then their speeds, for upright a across the hoop's plane, a along it, b across and b
     * along it.
     */
    readonly swing: Float64Array;
    /** Whether the ball was pressing on each upright. */
    readonly pressing: readonly [boolean, boolean];
}

/** What a stretch of a passage did. */
export interface Stretch {
    readonly ball: BallState;
    readonly passage: Passage;
    readonly duration: number;
    /** The ball came down on the turf, and is still moving down: its landing is the caller's. */
    readonly touchdown: boolean;
    /** The passage is over: the ball is clear, or it rests against an upright that is still. */
    readonly over: boolean;
    /** Each new blow: how long into the stretch, and on which upright. */
    readonly strikes: readonly { readonly after: number; readonly upright: string }[];
}

/** The passage of a ball just touching an upright of `hoop`, whose uprights stand still. Null if `hoop` is rigid. */
export function startPassage(hoop: Hoop): Passage | null {
    if (hoop.make === undefined) {
        return null;
    }
    return { hoop, age: 0, swing: new Float64Array(8 * MODES), pressing: [false, false] };
}

/** The furthest (m) an upright can still swing at the ball's height, from the energy left in it. */
function reachOf(modes: UprightModes, swing: Float64Array, upright: number): number {
    const m = modes.shape.length;
    let energy = 0;
    for (let i = 0; i < 2 * m; i++) {
        const q = swing[4 * m * upright + (i < m ? i : i + m)] as number;
        const v = swing[4 * m * upright + (i < m ? i : i + m) + m] as number;
        energy += v * v + (modes.stiffness[i % m] as number) * q * q;
    }
    return Math.sqrt(energy * modes.compliance);
}

const laws = new Map<string, PairLaw>();

function contactLaw(world: World, hoop: Hoop): PairLaw {
    const { restitution, friction } = world.ballUpright;
    const key = [world.ball.mass, restitution, hoop.contactTime, friction].join("/");
    let law = laws.get(key);
    if (law === undefined) {
        law = lawFromContactTime(world.ball.mass, restitution, hoop.contactTime, friction);
        laws.set(key, law);
    }
    return law;
}

/**
 * Plays `passage` on from ball state `s` for STRETCH_STEPS steps, or until the ball lands. `limit` (s) stops it sooner,
 * where something else met the ball.
 */
export function playPassage(passage: Passage, s: BallState, world: World, limit = Infinity): Stretch {
    const { hoop } = passage;
    const { radius: R, mass: M } = world.ball;
    const dt = IMPACT_DT;
    const modes = modesOf(hoop, hoop.make as HoopMake, R);
    const { shape, stiffness, damping, mobility } = modes;
    const m = shape.length;
    const law = contactLaw(world, hoop);
    const uprights = uprightsOf(hoop, world.ballUpright);
    const across = hoopLateral(hoop);
    const along = hoop.normal;
    const turf = turfAt(world, s.position);
    const drag = motionParamsAt(world, s.position, length(horizontal(s.velocity))).rollingDecel;
    const inertia = 0.4 * M * R * R;
    const reach = R + hoop.uprightRadius;
    const swing = Float64Array.from(passage.swing);
    const pressing: [boolean, boolean] = [passage.pressing[0], passage.pressing[1]];
    const strikes: { after: number; upright: string }[] = [];
    let [px, py, pz] = [s.position.x, s.position.y, s.position.z];
    let [vx, vy, vz] = [s.velocity.x, s.velocity.y, s.velocity.z];
    let [wx, wy, wz] = [s.angularVelocity.x, s.angularVelocity.y, s.angularVelocity.z];
    let grounded = onTurf(s, R);
    let touchdown = false;
    let steps = 0;
    const last = Math.min(STRETCH_STEPS, Math.round(limit / dt));

    const kicks = new Float64Array(m);
    // Steps one direction of one upright's swing, its modes at `from`, under the blow `blow` (N·s) at the ball's height.
    const drive = (from: number, blow: number): void => {
        for (let i = 0; i < m; i++) {
            let pull = (stiffness[i] as number) * (swing[from + i] as number);
            for (let j = 0; j < m; j++) {
                pull += (damping[i * m + j] as number) * (swing[from + m + j] as number);
            }
            kicks[i] = (shape[i] as number) * blow - pull * dt;
        }
        for (let i = 0; i < m; i++) {
            const v = (swing[from + m + i] as number) + (kicks[i] as number);
            swing[from + m + i] = v;
            swing[from + i] = (swing[from + i] as number) + v * dt;
        }
    };
    const read = (from: number): number => {
        let sum = 0;
        for (let i = 0; i < m; i++) {
            sum += (shape[i] as number) * (swing[from + i] as number);
        }
        return sum;
    };

    while (steps < last && !touchdown) {
        // The step's impulse on the ball, and its moment about the ball's centre.
        let [jx, jy, jz] = [0, 0, 0];
        let [tx, ty, tz] = [0, 0, 0];
        for (let u = 0; u < 2; u++) {
            const from = 4 * m * u;
            const { centre, id } = uprights[u] as Cylinder;
            const [qa, va, ql, vl] = [read(from), read(from + m), read(from + 2 * m), read(from + 3 * m)];
            const dx = px - centre.x - across.x * qa - along.x * ql;
            const dy = py - centre.y - across.y * qa - along.y * ql;
            const d = Math.sqrt(dx * dx + dy * dy);
            const depth = reach - d;
            let [bx, by] = [0, 0];
            let touching = false;
            if (depth > 0) {
                const [nx, ny] = [dx / d, dy / d];
                const rx = vx - across.x * va - along.x * vl;
                const ry = vy - across.y * va - along.y * vl;
                const closing = 0 - (rx * nx + ry * ny);
                const load = normalForce(law, depth, closing) * dt;
                touching = load > 0;
                if (touching && !(pressing[u] as boolean) && closing > RESTING_SPEED) {
                    strikes.push({ after: steps * dt, upright: id });
                }
                // The ball touches at −R·n from its centre, where its spin adds ω × (−R·n). Its slip there:
                const [cx, cy] = [-R * nx, -R * ny];
                const spun = 0 - wz * cy;
                const spunY = wz * cx;
                const inward = (rx + spun) * nx + (ry + spunY) * ny;
                const sx = rx + spun - inward * nx;
                const sy = ry + spunY - inward * ny;
                const sz = vz + wx * cy - wy * cx;
                const slip = Math.sqrt(sx * sx + sy * sy + sz * sz);
                // Coulomb, and no more than stops the slip: a free ball's surface gives 7/(2M), the upright its own.
                const rub = slip > 0 ? Math.min(law.friction * load, slip / (3.5 / M + mobility)) / slip : 0;
                const [fx, fy, fz] = [-rub * sx, -rub * sy, -rub * sz];
                bx = load * nx + fx;
                by = load * ny + fy;
                jx += bx;
                jy += by;
                jz += fz;
                tx += cy * fz;
                ty -= cx * fz;
                tz += cx * fy - cy * fx;
            }
            pressing[u] = touching;
            drive(from, 0 - (bx * across.x + by * across.y));
            drive(from + 2 * m, 0 - (bx * along.x + by * along.y));
        }
        vx += jx / M;
        vy += jy / M;
        wx += tx / inertia;
        wy += ty / inertia;
        wz += tz / inertia;
        jz -= M * world.gravity * dt;
        if (grounded && jz <= 0) {
            const load = 0 - jz;
            const [ux, uy] = [vx - R * wy, vy + R * wx];
            const slip = Math.sqrt(ux * ux + uy * uy);
            const grip = (2 * M * slip) / 7;
            const rub = slip > 0 ? Math.min(turf * load, grip) / slip : 0;
            vx -= (rub * ux) / M;
            vy -= (rub * uy) / M;
            wx -= (R * rub * uy) / inertia;
            wy += (R * rub * ux) / inertia;
            if (turf * load >= grip) {
                const speed = Math.sqrt(vx * vx + vy * vy);
                const kept = speed > drag * dt ? 1 - (drag * dt) / speed : 0;
                vx *= kept;
                vy *= kept;
                wx *= kept;
                wy *= kept;
            }
        } else {
            vz += jz / M;
            grounded = false;
        }
        px += vx * dt;
        py += vy * dt;
        steps++;
        if (!grounded) {
            pz += vz * dt;
            if (pz <= R && vz <= 0) {
                pz = R;
                grounded = true;
                touchdown = 0 - vz >= SETTLE_SPEED;
                vz = touchdown ? vz : 0;
            } else {
                pz = Math.max(pz, R);
            }
        }
    }

    const ball = { position: vec3(px, py, pz), velocity: vec3(vx, vy, vz), angularVelocity: vec3(wx, wy, wz) };
    const age = passage.age + steps * dt;
    return {
        ball,
        passage: { hoop, age, swing, pressing },
        duration: steps * dt,
        touchdown,
        over: !touchdown && isOver(ball, hoop, uprights, modes, swing, pressing, age, reach),
        strikes,
    };
}

/**
 * Whether the passage is over: neither upright pressed on, nor able to swing as far as the ball, and the ball out of the
 * jaws, or both uprights still. A ball leaning on an upright that is still, not moving into it, is over too: that is a
 * resting contact, for free motion.
 */
function isOver(
    ball: BallState,
    hoop: Hoop,
    uprights: readonly Cylinder[],
    modes: UprightModes,
    swing: Float64Array,
    pressing: readonly boolean[],
    age: number,
    reach: number,
): boolean {
    if (age >= PASSAGE_CAP) {
        return true;
    }
    const [x, y] = [ball.position.x - hoop.centre.x, ball.position.y - hoop.centre.y];
    const lateral = hoopLateral(hoop);
    const inJaws =
        Math.abs(x * lateral.x + y * lateral.y) < hoopHalfSpan(hoop) &&
        Math.abs(x * hoop.normal.x + y * hoop.normal.y) < reach;
    return uprights.every((upright, u) => {
        const [dx, dy] = [ball.position.x - upright.centre.x, ball.position.y - upright.centre.y];
        const d = Math.sqrt(dx * dx + dy * dy);
        const swings = reachOf(modes, swing, u);
        if (swings < STILL && d - reach > -STILL) {
            const closing = 0 - (dx * ball.velocity.x + dy * ball.velocity.y) / d;
            return !(pressing[u] as boolean) ? d - reach >= -CONTACT_TOLERANCE : closing <= RESTING_SPEED;
        }
        return !inJaws && !(pressing[u] as boolean) && d - reach > swings;
    });
}
