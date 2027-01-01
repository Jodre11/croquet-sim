/**
 * A ball's passage against a hoop that moves (moving hoop design, 2026-12-27).
 *
 * An upright is a slender rod standing in turf. Struck low down it bends away, swings back and shakes its energy into
 * the ground, all while the ball is still in the jaws, so neither a rigid upright nor a lower bounce plays it. From a
 * ball's first touch until it is clear, the ball and the whole hoop are therefore played together at IMPACT_DT.
 *
 * How the hoop itself swings is hoopSwing.ts's.
 *
 * The contact. The impact's clamped spring and dashpot (impact/contactLaw.ts), set by the restitution and contact time
 * of a ball on a body that cannot move, so that the hoop's own give comes only from the rod; and Coulomb friction, at
 * most what stops the slip. The rod is met at the height of the ball's centre, and mostly gives more the
 * higher that is; above the crown it is met as at its top.
 *
 * The turf. A ball on it is held up, rubbed against its slip and slowed as it rolls, as in free motion. Friction from an
 * upright can lift it off; its landing ends the stretch, for the caller to play (impact/landing.ts).
 */
import { CONTACT_TOLERANCE } from "./detect";
import {
    MODES,
    blowFrom,
    blowsSpan,
    dealBlows,
    giveAt,
    reachOf,
    stepSwing,
    strikeSwing,
    swingOf,
    swungTo,
    type HoopBlows,
    type HoopSwing,
} from "./hoopSwing";
import { lawFromContactTime, normalForce, type PairLaw } from "./impact/contactLaw";
import { IMPACT_DT } from "./impact/integrate";
import { horizontal, length, sub, vec3 } from "./math/vec3";
import { onTurf } from "./motion";
import { RESTING_SPEED } from "./push";
import { SETTLE_SPEED } from "./resolve";
import type { BallState, Cylinder, Hoop, HoopMake, World } from "./types";
import { hoopHalfSpan, hoopLateral, motionParamsAt, turfAt, uprightsOf } from "./world";

/** Steps in one stretch of a passage: 0.5 ms, about one contact, short enough to draw as a uniform acceleration. */
const STRETCH_STEPS = 100;

/** An upright that can swing no further than this (m) is still: far below the clearance in the jaws. Numerical. */
const STILL = 2e-5;

/** Longest passage (s). A bound against a passage that never ends, not physical: real ones last 10 to 60 ms. */
const PASSAGE_CAP = 1;

/** How near (m) a wire a ball has to be for the mallet's push on it to reach the ball. Assumed. */
export const IN_REACH = 0.05;

/** A passage in progress: the hoop, and how its uprights are swinging. Never changed in place. */
export interface Passage {
    readonly hoop: Hoop;
    /** Time (s) since the ball first touched. */
    readonly age: number;
    /** The modes' displacements and then their speeds, for each way the hoop swings (Ways). */
    readonly swing: Float64Array;
    /** Whether the ball was pressing on each upright. */
    readonly pressing: readonly [boolean, boolean];
    /** The mallet's blows on the hoop meanwhile, and how long after the strike's end (s) the passage has come to. */
    readonly mallet?: { readonly blows: HoopBlows; readonly now: number };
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

/**
 * The passage of `ball` against `hoop`, which a strike left swinging as in `swing`. Null if `hoop` is rigid, or the
 * ball is clear of it.
 */
export function passageLeft(hoop: Hoop, swing: Float64Array, ball: BallState, world: World): Passage | null {
    const { make } = hoop;
    if (make === undefined) {
        return null;
    }
    const pressing: Passage["pressing"] = [false, false];
    const uprights = uprightsOf(hoop, world.ballUpright);
    const reach = world.ball.radius + hoop.uprightRadius;
    return isOver(ball, hoop, uprights, swingOf(hoop, make, swing), pressing, 0, reach)
        ? null
        : { hoop, age: 0, swing, pressing };
}

/** How `hoop` swings `at` (s after the strike's end) under the mallet's `blows`, from `left`, no ball touching it. */
export function swungBy(hoop: Hoop, blows: HoopBlows, at: number, left?: Float64Array): Float64Array {
    const swing = swingOf(hoop, hoop.make as HoopMake, left);
    const from = left === undefined ? blowsSpan(blows)[0] : 0;
    const dt = IMPACT_DT;
    let next = 0;
    for (let i = 1; from + i * dt <= at; i++) {
        next = dealBlows(swing, blows, next, from + (i - 0.5) * dt);
        stepSwing(swing, dt);
    }
    return swing.state;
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
    const swing = swingOf(hoop, hoop.make as HoopMake, passage.swing);
    const law = contactLaw(world, hoop);
    const uprights = uprightsOf(hoop, world.ballUpright);
    const across = hoopLateral(hoop);
    const along = hoop.normal;
    const turf = turfAt(world, s.position);
    const drag = motionParamsAt(world, s.position, length(horizontal(s.velocity))).rollingDecel;
    const inertia = 0.4 * M * R * R;
    const reach = R + hoop.uprightRadius;
    const pressing: [boolean, boolean] = [passage.pressing[0], passage.pressing[1]];
    const strikes: { after: number; upright: string }[] = [];
    let [px, py, pz] = [s.position.x, s.position.y, s.position.z];
    let [vx, vy, vz] = [s.velocity.x, s.velocity.y, s.velocity.z];
    let [wx, wy, wz] = [s.angularVelocity.x, s.angularVelocity.y, s.angularVelocity.z];
    let height = pz;
    let give = giveAt(swing.modes, height);
    let grounded = onTurf(s, R);
    let touchdown = false;
    let steps = 0;
    const last = Math.min(STRETCH_STEPS, Math.round(limit / dt));
    const { mallet } = passage;
    let blow = mallet === undefined ? 0 : blowFrom(mallet.blows, mallet.now - dt / 2);

    while (steps < last && !touchdown) {
        if (pz !== height) {
            height = pz;
            give = giveAt(swing.modes, height);
        }
        // The step's impulse on the ball, and its moment about the ball's centre.
        let [jx, jy, jz] = [0, 0, 0];
        let [tx, ty, tz] = [0, 0, 0];
        // The blows across and along, on the uprights together and apart.
        const blows = [0, 0, 0, 0];
        const read = (way: number, rate: 0 | 1): number => swungTo(swing, give, way, rate);
        const [q0, q1, q2, q3] = [read(0, 0), read(1, 0), read(2, 0), read(3, 0)];
        const [v0, v1, v2, v3] = [read(0, 1), read(1, 1), read(2, 1), read(3, 1)];
        for (let u = 0; u < 2; u++) {
            const side = u === 0 ? 1 : -1;
            const { centre, id } = uprights[u] as Cylinder;
            const [qa, va, ql, vl] = [q0 + side * q1, v0 + side * v1, q2 + side * q3, v2 + side * v3];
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
                const rub = slip > 0 ? Math.min(law.friction * load, slip / (3.5 / M + give.mobility)) / slip : 0;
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
            const [blowAcross, blowAlong] = [0 - (bx * across.x + by * across.y), 0 - (bx * along.x + by * along.y)];
            blows[0] = (blows[0] as number) + blowAcross;
            blows[1] = (blows[1] as number) + side * blowAcross;
            blows[2] = (blows[2] as number) + blowAlong;
            blows[3] = (blows[3] as number) + side * blowAlong;
        }
        for (let way = 0; way < 4; way++) {
            strikeSwing(swing, give, way, blows[way] as number);
        }
        if (mallet !== undefined) {
            blow = dealBlows(swing, mallet.blows, blow, mallet.now + (steps + 0.5) * dt);
        }
        stepSwing(swing, dt);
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
    const later = mallet === undefined ? undefined : { ...mallet, now: mallet.now + steps * dt };
    return {
        ball,
        passage: { hoop, age, swing: swing.state, pressing, ...(later === undefined ? {} : { mallet: later }) },
        duration: steps * dt,
        touchdown,
        over:
            !touchdown &&
            !(later !== undefined && later.now <= blowsSpan(later.blows)[1] && isInReach(ball, uprights, R)) &&
            isOver(ball, hoop, uprights, swing, pressing, age, reach),
        strikes,
    };
}

/** Whether a mallet pushing on one of `uprights` may push `ball`, of radius `radius`, with it. */
export const isInReach = (ball: BallState, uprights: readonly Cylinder[], radius: number): boolean =>
    uprights.some(({ centre, radius: r }) => length(horizontal(sub(ball.position, centre))) - radius - r < IN_REACH);

/**
 * Whether the passage is over: neither upright pressed on, nor able to swing as far as the ball, and the ball out of the
 * jaws, or both uprights still. A ball leaning on an upright that is still, not moving into it, is over too: that is a
 * resting contact, for free motion.
 */
function isOver(
    ball: BallState,
    hoop: Hoop,
    uprights: readonly Cylinder[],
    swing: HoopSwing,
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
    const swings = reachOf(swing, giveAt(swing.modes, ball.position.z));
    return uprights.every((upright, u) => {
        const [dx, dy] = [ball.position.x - upright.centre.x, ball.position.y - upright.centre.y];
        const d = Math.sqrt(dx * dx + dy * dy);
        if (swings < STILL && d - reach > -STILL) {
            const closing = 0 - (dx * ball.velocity.x + dy * ball.velocity.y) / d;
            return !(pressing[u] as boolean) ? d - reach >= -CONTACT_TOLERANCE : closing <= RESTING_SPEED;
        }
        return !inJaws && !(pressing[u] as boolean) && d - reach > swings;
    });
}
