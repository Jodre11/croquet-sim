/**
 * A hoop that swings (moving hoop design, 2026-12-27), in the strike (impact/integrate.ts) as in the roll
 * (movingHoop.ts).
 *
 * Each upright and its leg are one Euler–Bernoulli rod in finite differences, its foot free, the ground a spring and a
 * dashpot along the leg. The crown, a bar of the same section, joins their tops. The two being alike, they swing
 * together or apart, across the hoop's plane or along it: four Ways, each one rod with its own hold at the top, and an
 * upright's place the sum or the difference of two. Each is reduced to its MODES lowest modes, whose dampings stay
 * coupled because the ground damps only the leg. An upright does not move vertically, nor twist.
 */
import type { Hoop, HoopMake } from "./types";
import { hoopHalfSpan } from "./world";

/** Modes kept of each rod. Numerical: twice as many move no run past the hoop beyond the scatter between aims. */
export const MODES = 8;

/** Spacing (m) of the rod's nodes. Numerical. */
const NODE_SPACING = 0.008;

/** How the crown holds the top of an upright swinging one way, for each of the two. */
export interface Hold {
    /** The crown's mass that goes with it (kg). */
    readonly mass: number;
    /** What holds it from moving (N/m), and from turning (N·m/rad). */
    readonly push: number;
    readonly turn: number;
}

/** The ways a hoop swings: together across its plane, apart across it, together along it, apart along it. */
export type Ways<T> = readonly [T, T, T, T];

/**
 * How the crown, a bar of `hoop`'s upright's section made as `make`, holds them each way. Together across, it bends
 * into an S; apart across, it is squeezed or stretched, and bows. Together along, it only goes with them; apart along,
 * it turns about its middle, and is twisted.
 */
export function crownHolds(hoop: Hoop, make: HoopMake): Ways<Hold> {
    const { uprightRadius: r } = hoop;
    const half = hoopHalfSpan(hoop);
    const area = Math.PI * r * r;
    const bend = (make.youngModulus * area * r * r) / 4 / half;
    const mass = make.density * area * (half + r);
    return [
        { mass, push: 0, turn: 3 * bend },
        { mass: 0, push: (make.youngModulus * area) / half, turn: bend },
        { mass, push: 0, turn: 0 },
        // Steel's shear modulus is 1/2.6 of its Young's, and a round bar's twist meets twice what its bending does.
        { mass: mass / 3, push: 0, turn: bend / 1.3 },
    ];
}

/** An upright's modes swinging one way, their shapes scaled to unit modal mass. */
export interface UprightModes {
    /** Each mode's squared angular frequency (1/s²). */
    readonly stiffness: Float64Array;
    /** The modes' displacements (1/√kg), node by node from the leg's foot up, and which node is at the lawn. */
    readonly shapes: Float64Array;
    readonly lawn: number;
    /** The ground's damping between modes (1/s), row by row. */
    readonly damping: Float64Array;
}

/** How one upright gives where it is struck. */
export interface Give {
    /** Each mode's displacement there (1/√kg), by the way the hoop swings. */
    readonly shapes: Ways<Float64Array>;
    /** How far a steady force moves it there (m/N), the way it gives the more. */
    readonly compliance: number;
    /** What a blow there gives it in speed (1/kg), likewise. */
    readonly mobility: number;
}

/** How an upright of a hoop with `modes` gives `height` (m) above the lawn: at its top, for any higher. */
export function giveAt(modes: Ways<UprightModes>, height: number): Give {
    const compliance = [0, 0];
    const mobility = [0, 0];
    const shapes = modes.map(({ stiffness, shapes: all, lawn }, way) => {
        const m = stiffness.length;
        const top = all.length / m - 1;
        const struck = Math.min(lawn + height / NODE_SPACING, top);
        const low = Math.min(Math.floor(struck), top - 1);
        const axis = way >> 1;
        return Float64Array.from(stiffness, (k, i) => {
            const below = all[low * m + i] as number;
            const there = below + (struck - low) * ((all[(low + 1) * m + i] as number) - below);
            // Half of it goes each way: a blow on one upright swings the pair together and apart alike.
            const s = there * Math.SQRT1_2;
            compliance[axis] = (compliance[axis] as number) + (s * s) / k;
            mobility[axis] = (mobility[axis] as number) + s * s;
            return s;
        });
    });
    return {
        shapes: shapes as unknown as Ways<Float64Array>,
        compliance: Math.max(...compliance),
        mobility: Math.max(...mobility),
    };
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

/** Works out the `kept` lowest modes of an upright of `hoop`, made as `make`, its top held by `hold`. */
export function uprightModes(hoop: Hoop, make: HoopMake, hold: Hold, kept = MODES): UprightModes {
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
    mass[n - 1] = (mass[n - 1] as number) + hold.mass;
    const turn = hold.turn / (h * h);
    add(n - 1, n - 1, hold.push + turn);
    add(n - 2, n - 2, turn);
    add(n - 1, n - 2, -turn);
    add(n - 2, n - 1, -turn);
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
    const shapes = Float64Array.from({ length: n * order.length }, (_, i) =>
        at(Math.floor(i / order.length), order[i % order.length] as number),
    );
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
    return { stiffness, shapes, lawn: buried, damping };
}

/** The `kept` lowest modes of `hoop`, made as `make`, each way it swings. */
export function hoopModes(hoop: Hoop, make: HoopMake, kept = MODES): Ways<UprightModes> {
    const [a, b, c, d] = crownHolds(hoop, make);
    const of = (hold: Hold): UprightModes => uprightModes(hoop, make, hold, kept);
    return [of(a), of(b), of(c), of(d)];
}

const cache = new Map<string, Ways<UprightModes>>();

function modesOf(hoop: Hoop, make: HoopMake): Ways<UprightModes> {
    const metal = [make.legDiameter, make.legLength, make.youngModulus, make.density];
    const ground = [make.groundModulus, make.groundDensity];
    const key = [hoop.uprightRadius, hoop.innerWidth, hoop.crownClearance, ...metal, ...ground].join("/");
    let modes = cache.get(key);
    if (modes === undefined) {
        modes = hoopModes(hoop, make);
        cache.set(key, modes);
    }
    return modes;
}

/** A hoop as it swings. Its arrays change in place. */
export interface HoopSwing {
    readonly modes: Ways<UprightModes>;
    /** The modes' displacements and then their speeds, for each way the hoop swings (Ways). */
    readonly state: Float64Array;
    /** What blows have given each mode's speed since the last step, way by way. */
    readonly kicks: Float64Array;
}

/** `hoop`, made as `make`, swinging as in `from` (not changed), or standing still. */
export function swingOf(hoop: Hoop, make: HoopMake, from?: Float64Array): HoopSwing {
    const state = from === undefined ? new Float64Array(8 * MODES) : Float64Array.from(from);
    return { modes: modesOf(hoop, make), state, kicks: new Float64Array(4 * MODES) };
}

/** How far the hoop has swung one `way` where it gives by `give`, or (`rate` 1) how fast it is swinging. */
export function swungTo({ state }: HoopSwing, give: Give, way: number, rate: 0 | 1): number {
    const shape = give.shapes[way] as Float64Array;
    const m = shape.length;
    const from = (2 * way + rate) * m;
    let sum = 0;
    for (let i = 0; i < m; i++) {
        sum += (shape[i] as number) * (state[from + i] as number);
    }
    return sum;
}

/** Deals the hoop the blow `blow` (N·s) one `way`, where it gives by `give`; stepSwing then moves it. */
export function strikeSwing({ kicks }: HoopSwing, give: Give, way: number, blow: number): void {
    const shape = give.shapes[way] as Float64Array;
    const m = shape.length;
    for (let i = 0; i < m; i++) {
        kicks[way * m + i] = (kicks[way * m + i] as number) + (shape[i] as number) * blow;
    }
}

/**
 * The mallet's blows on the hoop `id` once the strike is over, in order. Six numbers each: when it falls (s after the
 * strike's end), how high on the hoop (m), and what it deals each of the Ways (N·s).
 */
export interface HoopBlows {
    readonly id: string;
    readonly blows: Float64Array;
}

/** How many numbers a blow of HoopBlows takes. */
const BLOW = 6;

/** When the first of `blows` falls, and the last (s after the strike's end). */
export const blowsSpan = ({ blows }: HoopBlows): readonly [number, number] => [
    blows[0] as number,
    blows[blows.length - BLOW] as number,
];

/** Deals `swing` each of `blows` from the one numbered `next` that falls before `until` (s); returns the next after. */
export function dealBlows(swing: HoopSwing, { blows }: HoopBlows, next: number, until: number): number {
    let i = next;
    for (; i * BLOW < blows.length && (blows[i * BLOW] as number) < until; i++) {
        const give = giveAt(swing.modes, blows[i * BLOW + 1] as number);
        for (let way = 0; way < 4; way++) {
            strikeSwing(swing, give, way, blows[i * BLOW + 2 + way] as number);
        }
    }
    return i;
}

/** The number of the first of `blows` that falls at `from` (s) or after. */
export function blowFrom({ blows }: HoopBlows, from: number): number {
    let [low, high] = [0, blows.length / BLOW];
    while (low < high) {
        const middle = (low + high) >> 1;
        if ((blows[middle * BLOW] as number) < from) {
            low = middle + 1;
        } else {
            high = middle;
        }
    }
    return low;
}

/** Steps the hoop's swing by `dt` (s), under the blows dealt it since the last step. */
export function stepSwing({ modes, state, kicks }: HoopSwing, dt: number): void {
    for (let way = 0; way < 4; way++) {
        const { stiffness, damping } = modes[way] as UprightModes;
        const m = stiffness.length;
        const from = 2 * m * way;
        const kick = m * way;
        for (let i = 0; i < m; i++) {
            let pull = (stiffness[i] as number) * (state[from + i] as number);
            for (let j = 0; j < m; j++) {
                pull += (damping[i * m + j] as number) * (state[from + m + j] as number);
            }
            kicks[kick + i] = (kicks[kick + i] as number) - pull * dt;
        }
        for (let i = 0; i < m; i++) {
            const v = (state[from + m + i] as number) + (kicks[kick + i] as number);
            state[from + m + i] = v;
            state[from + i] = (state[from + i] as number) + v * dt;
            kicks[kick + i] = 0;
        }
    }
}

/** The furthest (m) an upright can still swing where it gives by `compliance`, from the energy left in the hoop. */
export function reachOf({ modes, state }: HoopSwing, { compliance }: Give): number {
    let energy = 0;
    let from = 0;
    for (const { stiffness } of modes) {
        const m = stiffness.length;
        for (let i = 0; i < m; i++) {
            const q = state[from + i] as number;
            const v = state[from + m + i] as number;
            energy += v * v + (stiffness[i] as number) * q * q;
        }
        from += 2 * m;
    }
    return Math.sqrt(energy * compliance);
}
