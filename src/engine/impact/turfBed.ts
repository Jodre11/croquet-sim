/**
 * The turf bed (P2b.2b.2b.2a design §4): a Winkler bed of square Kelvin–Voigt cells that a ball presses down and that
 * recovers at a finite rate. Each ball has its own sparse set of cells on one world lattice, cell (i, j) centred at
 * ((i + ½)·h, (j + ½)·h), so the lattice is symmetric about x = 0 and y = 0.
 *
 * A cell is created, held, when the ball's lowest surface over its centre first goes below z = 0. A held cell's
 * surface follows the ball's, w = −z_b, with w′ = −dz_b/dt the total derivative at the cell's fixed centre (the
 * ball's horizontal motion over its own curved surface included). It pushes A·k_w·(w + τ_r·w′) along the sphere's
 * inward normal over its centre, through the ball's centre, its vertical component that force. So the cells on a
 * moving ball's leading wall push back as well as up: the ramp. A held cell whose force would pull lets go. Released,
 * it recovers freely, w′ = −w/τ_r, exactly over each step (bedRelax). It is held again when the ball's surface
 * reaches it, and dropped once released below BED_DROP. The pair's friction is one Cundall–Strack spring at µ, on the
 * bed's current tangent stiffness k_w·A·N over its N held cells (design §4.3).
 *
 * Where the law relaxes (relaxing turf design §2), a share φ of each cell's spring lets go over a time T: a held cell
 * pushes A·k_w·((1 − φ)·w + m + τ_r·w′), m′ = φ·w′ − m/T, and a released one recovers w and m together at no pressure.
 *
 * Determinism (design §4.1). Every cell's update depends only on the cell and the ball, so the order of updates does
 * not matter. The resultant is summed over each mirror pair (j, −j − 1) first, then over the pairs in ascending
 * (i, p) order, p = max(j, −j − 1). A set-up mirrored across y = 0 therefore gives the mirrored resultant bit for bit,
 * wherever the ball lies.
 */
import { exp } from "../math/elementary";
import { ZERO, add, cross, dot, length, scale, sub, vec3, type Vec3 } from "../math/vec3";
import { contactReference } from "../../reference/index";
import type { BallState, SurfaceProps } from "../types";
import { TANGENTIAL_STIFFNESS_RATIO, carrySpring, tangentialForce, type PairLaw } from "./contactLaw";
import type { BedLaw } from "./types";

/**
 * Side (m) of the bed's cells (design §4.1). Numerical, not physical: §5.1's grid convergence (1 mm against 2 mm)
 * bounds its effect, and about 20 cells carry a ball at rest.
 */
export const BED_CELL = 0.002;

/** Depth (m) below which a released cell is dropped (design §4.2). Numerical, not physical: 1 µm against pits in mm. */
export const BED_DROP = 1e-6;

/**
 * A cell's key, (i + KEY_OFFSET)·KEY_STRIDE + (j + KEY_OFFSET): exact for |i|, |j| < 2^20, about 2 km of lawn at
 * 2 mm, far beyond any court.
 */
const KEY_OFFSET = 1048576;
const KEY_STRIDE = 2097152;

/** A column's key on the lattice: (i + KEY_OFFSET)·KEY_STRIDE + (j + KEY_OFFSET), exact for |i|, |j| < 2^20. */
export function cellKey(i: number, j: number): number {
    return (i + KEY_OFFSET) * KEY_STRIDE + (j + KEY_OFFSET);
}

/** The friction spring's damping over the bed's own: √(k_t/k_n), times the turf's harder sideways damping. */
const GRIP_DAMPING = contactReference.bedGripDamping.value * Math.sqrt(TANGENTIAL_STIFFNESS_RATIO);

interface Cell {
    /** Surface depth (m), never negative: the cell's surface lies at z = −w. */
    w: number;
    /** The relaxing spring's stretch (m), 0 where the law does not relax. */
    m: number;
    held: boolean;
    /** The load (BallBed.step) that last updated it. */
    seen: number;
}

/**
 * One ball's cells on the bed (design §4.1), its friction spring ξ and the tangential stiffness that spring last
 * carried (0 while no cell is held), the cells it held at the last load, the loads so far, and the columns visited
 * (a cost count for the probes).
 */
export interface BallBed {
    readonly law: BedLaw;
    /** exp(−dt/τ_r): a released cell's recovery over one step. */
    readonly decay: number;
    /** The relaxing law's step (design §2), or null where the law does not relax. */
    readonly relax: RelaxStep | null;
    readonly cells: Map<number, Cell>;
    spring: Vec3;
    tangent: number;
    held: number;
    step: number;
    visits: number;
}

/**
 * The relaxing law over one step (relaxing turf design §2): the share φ; for a held cell, m's factors `keep` on itself
 * and `gain` on w's change, exact for a steady w′; for a released one, the matrix that takes (w, m) to (w, m).
 */
interface RelaxStep {
    readonly share: number;
    readonly keep: number;
    readonly gain: number;
    readonly free: readonly [number, number, number, number];
}

/**
 * The relaxing law's step at `dt`, or null where it does not relax. A released cell's (w, m)′ = A·(w, m) has two
 * distinct real rates, the product of A's off-diagonal terms being positive, so exp(A·dt) is closed by them.
 */
function relaxStep(law: BedLaw, dt: number): RelaxStep | null {
    if (law.relaxation === undefined || law.relaxation.share === 0) {
        return null;
    }
    const { share, time } = law.relaxation;
    const keep = exp(0 - dt / time);
    const a = (0 - (1 - share) * dt) / law.recovery;
    const b = (0 - dt) / law.recovery;
    const c = share * a;
    const d = share * b - dt / time;
    const gap = Math.sqrt((a - d) * (a - d) + 4 * b * c);
    const fast = (a + d - gap) / 2;
    const slow = (a + d + gap) / 2;
    const p = exp(slow) / gap;
    const q = exp(fast) / gap;
    return {
        share,
        keep,
        gain: (share * (1 - keep) * time) / dt,
        free: [p * (a - fast) - q * (a - slow), (p - q) * b, (p - q) * c, p * (d - fast) - q * (d - slow)],
    };
}

/** The bed's stiffness at rest (N/m³): k_w less the share that relaxes. */
function restModulus(law: BedLaw): number {
    return law.relaxation === undefined ? law.modulus : law.modulus * (1 - law.relaxation.share);
}

/** A ball's bed with no cell yet, stepping at `dt` (s). Cells its first load creates are at rest, already relaxed. */
export function newBallBed(law: BedLaw, dt: number): BallBed {
    return {
        law,
        decay: exp(0 - dt / law.recovery),
        relax: relaxStep(law, dt),
        cells: new Map(),
        spring: ZERO,
        tangent: 0,
        held: 0,
        step: 0,
        visits: 0,
    };
}

/** The bed's load on a ball in one step (design §4.3), all on the ball, world frame. */
export interface BedLoad {
    /** The held cells' resultant plus friction (N), and friction's moment about the ball's centre (N·m). */
    readonly force: Vec3;
    readonly torque: Vec3;
    /** The resultant's unit direction and size (N): the pair's normal and normal force, as the probe sees them. */
    readonly normal: Vec3;
    readonly normalForce: number;
    /** Friction's force, the spring after the step, and the linearised law it used. */
    readonly tangentialForce: Vec3;
    readonly spring: Vec3;
    readonly law: PairLaw;
    readonly held: number;
}

/**
 * The cells' index range [lo, hi] along one axis for a footprint of radius ρ about `centre`, padded by one cell each
 * side: every column whose centre lies within ρ is inside, and a column outside is more than ρ + h/2 away.
 */
export function columnSpan(centre: number, rho: number, h: number): readonly [number, number] {
    return [Math.floor((centre - rho) / h) - 1, Math.floor((centre + rho) / h) + 1];
}

/**
 * Visits the columns i0..i1 × j0..j1 in the bed's summation order (see the file header): i ascending, then
 * p = max(j, −j − 1) ascending, calling `pair` once per (i, p) with its mirror pair j = p and j = −p − 1, each null
 * where it lies outside [j0, j1]. The head's turf visits its columns so too (P2b.2b.2b.3 design §4.1).
 */
export function mirrorPairsOver(
    i0: number,
    i1: number,
    j0: number,
    j1: number,
    pair: (i: number, a: number | null, b: number | null) => void,
): void {
    const pLo = j0 >= 0 ? j0 : j1 < 0 ? 0 - j1 - 1 : 0;
    const pHi = Math.max(j1, 0 - j0 - 1);
    for (let i = i0; i <= i1; i++) {
        for (let p = pLo; p <= pHi; p++) {
            const q = 0 - p - 1;
            pair(i, p >= j0 && p <= j1 ? p : null, q >= j0 && q <= j1 ? q : null);
        }
    }
}

/**
 * Visits the columns of a footprint of radius ρ about (x, y), as columnSpan pads it, in the bed's summation order (see
 * the file header): i ascending, then p = max(j, −j − 1) ascending, calling `pair` once per (i, p) with its mirror
 * pair j = p and j = −p − 1, each null where it lies outside the footprint's range.
 */
function mirrorPairs(
    x: number,
    y: number,
    rho: number,
    h: number,
    pair: (i: number, a: number | null, b: number | null) => void,
): void {
    const [i0, i1] = columnSpan(x, rho, h);
    const [j0, j1] = columnSpan(y, rho, h);
    mirrorPairsOver(i0, i1, j0, j1, pair);
}

/**
 * Updates `bed` at column (i, j) under ball state `s` (design §4.2): counts the visit and updates the column's cell,
 * creating it, held, where the ball's lowest surface over its centre lies below z = 0. Returns its push on the ball
 * (N), or null unless it is held.
 */
function column(bed: BallBed, i: number, j: number, s: BallState, radius: number): Vec3 | null {
    bed.visits += 1;
    const { law } = bed;
    const h = law.cell;
    const key = cellKey(i, j);
    const dx = (i + 0.5) * h - s.position.x;
    const dy = (j + 0.5) * h - s.position.y;
    const r2 = dx * dx + dy * dy;
    const R2 = radius * radius;
    const reaches = r2 < R2;
    const root = reaches ? Math.sqrt(R2 - r2) : 0;
    const zb = reaches ? s.position.z - root : Infinity;
    let cell = bed.cells.get(key);
    if (cell === undefined) {
        if (!(zb < 0)) {
            return null;
        }
        cell = { w: 0, m: 0, held: true, seen: bed.step };
        bed.cells.set(key, cell);
    }
    cell.seen = bed.step;
    if (!(zb < 0)) {
        // The ball's surface has risen above the undeformed turf here: a held cell followed it to w = 0.
        if (cell.held) {
            cell.held = false;
            cell.w = 0;
            cell.m = 0;
        }
        return null;
    }
    if (!cell.held && zb > 0 - cell.w) {
        return null;
    }
    const w = 0 - zb;
    // w′ = −dz_b/dt at the cell's fixed centre, with z_b = c_z − √(R² − dx² − dy²) and dx, dy falling as c moves.
    const rate = (dx * s.velocity.x + dy * s.velocity.y) / root - s.velocity.z;
    let press = w;
    if (bed.relax !== null) {
        const { share, keep, gain } = bed.relax;
        cell.m = bed.step === 1 ? 0 : cell.m * keep + gain * (w - cell.w);
        press = (1 - share) * w + cell.m;
    }
    const force = h * h * law.modulus * (press + law.recovery * rate);
    cell.w = w;
    if (force < 0) {
        cell.held = false;
        return null;
    }
    cell.held = true;
    // Along the inward normal (−dx, −dy, root)/R, scaled so that its vertical component is the cell's force.
    return vec3((force * (0 - dx)) / root, (force * (0 - dy)) / root, force);
}

/**
 * Updates `bed` (its step, cells, held count and friction spring) under ball state `s` and returns its load for a step
 * of `dt` (design §4.2, §4.3), or null while it holds no cell (its friction spring then reset). Visits every column
 * under the ball's footprint ρ = √(R² − z²), and releases every held cell outside it, so a cell's state depends only
 * on itself and the ball (see the file header). Friction acts where the resultant's line meets the ball's surface,
 * below the centre, at µ times the resultant's size; its spring follows §3.5's rule on the bed's tangent stiffness
 * k_w·A·N, carried by carrySpring.
 */
export function bedLoad(bed: BallBed, s: BallState, radius: number, dt: number): BedLoad | null {
    bed.step += 1;
    const h = bed.law.cell;
    const { x, y, z } = s.position;
    let resultant = ZERO;
    let held = 0;
    if (z < radius) {
        const rho = Math.sqrt(radius * radius - z * z);
        mirrorPairs(x, y, rho, h, (i, ja, jb) => {
            const a = ja === null ? null : column(bed, i, ja, s, radius);
            const b = jb === null ? null : column(bed, i, jb, s, radius);
            const pair = a === null ? b : b === null ? a : add(a, b);
            if (pair !== null) {
                held += (a === null ? 0 : 1) + (b === null ? 0 : 1);
                resultant = add(resultant, pair);
            }
        });
    }
    for (const cell of bed.cells.values()) {
        if (cell.held && cell.seen !== bed.step) {
            cell.held = false;
            cell.w = 0;
            cell.m = 0;
        }
    }
    bed.held = held;
    if (held === 0) {
        bed.spring = ZERO;
        bed.tangent = 0;
        return null;
    }
    const size = length(resultant);
    const normal = size > 0 ? scale(resultant, 1 / size) : vec3(0, 0, 1);
    const arm = scale(normal, 0 - radius);
    const u = add(s.velocity, cross(s.angularVelocity, arm));
    const slip = sub(u, scale(normal, dot(u, normal)));
    const stiffness = bed.law.modulus * h * h * held;
    const damping = stiffness * bed.law.recovery;
    const law: PairLaw = {
        stiffness,
        damping,
        tangentialStiffness: TANGENTIAL_STIFFNESS_RATIO * stiffness,
        tangentialDamping: damping * GRIP_DAMPING,
        friction: bed.law.friction,
    };
    const carried = carrySpring(bed.spring, normal, bed.tangent, law.tangentialStiffness);
    const tangential = tangentialForce(law, add(carried, scale(slip, dt)), slip, size);
    bed.spring = tangential.spring;
    bed.tangent = law.tangentialStiffness;
    return {
        force: add(resultant, tangential.force),
        torque: cross(arm, tangential.force),
        normal,
        normalForce: size,
        tangentialForce: tangential.force,
        spring: tangential.spring,
        law,
        held,
    };
}

/**
 * Advances the bed's released cells over one step (design §4.2): each recovers by `decay`, exactly, and is dropped
 * once below BED_DROP. Called after the step's bodies have moved.
 */
export function bedRelax(bed: BallBed): void {
    for (const [key, cell] of bed.cells) {
        if (cell.held) {
            continue;
        }
        if (bed.relax === null) {
            cell.w *= bed.decay;
        } else {
            const [ww, wm, mw, mm] = bed.relax.free;
            const { w, m } = cell;
            cell.w = ww * w + wm * m;
            cell.m = mw * w + mm * m;
        }
        if (cell.w < BED_DROP) {
            bed.cells.delete(key);
        }
    }
}

/**
 * The bed's stored energy (J): Σ ½·A·k_w·w² over its cells, held and released (design §5.2), w at the stiffness at rest
 * and the relaxing springs' own added where the law relaxes.
 */
export function bedEnergy(bed: BallBed): number {
    let sum = 0;
    for (const cell of bed.cells.values()) {
        sum += cell.w * cell.w;
    }
    const { cell: h } = bed.law;
    return 0.5 * h * h * restModulus(bed.law) * sum + springEnergy(bed, false);
}

/**
 * The energy (J) in the relaxing springs, Σ ½·A·k_w·m²/φ, over every cell or the held ones only (relaxing turf design
 * §2); 0 where the law does not relax.
 */
export function springEnergy(bed: BallBed, heldOnly: boolean): number {
    if (bed.relax === null) {
        return 0;
    }
    let sum = 0;
    for (const cell of bed.cells.values()) {
        if (cell.held || !heldOnly) {
            sum += cell.m * cell.m;
        }
    }
    return (0.5 * bed.law.cell * bed.law.cell * bed.law.modulus * sum) / bed.relax.share;
}

/** The deepest held cell's depth (m): how far the ball's surface lies below z = 0 over its held cells; 0 if none. */
export function heldDepth(bed: BallBed): number {
    let deepest = 0;
    for (const cell of bed.cells.values()) {
        if (cell.held) {
            deepest = Math.max(deepest, cell.w);
        }
    }
    return deepest;
}

/**
 * The cells' summed force (N) on a ball centred over (x, y) at depth δ = R − z, pressed slowly into a fresh bed:
 * Σ A·k_w·w over the columns it reaches below z = 0, in bedLoad's order and arithmetic, so that a ball placed at
 * staticSink's depth starts with the cells carrying exactly this.
 */
export function freshForce(x: number, y: number, radius: number, depth: number, law: BedLaw): number {
    const z = radius - depth;
    if (!(z < radius)) {
        return 0;
    }
    const h = law.cell;
    const R2 = radius * radius;
    const rho = Math.sqrt(R2 - z * z);
    const one = (i: number, j: number): number => {
        const dx = (i + 0.5) * h - x;
        const dy = (j + 0.5) * h - y;
        const r2 = dx * dx + dy * dy;
        if (!(r2 < R2)) {
            return 0;
        }
        const zb = z - Math.sqrt(R2 - r2);
        return zb < 0 ? h * h * restModulus(law) * (0 - zb) : 0;
    };
    let total = 0;
    mirrorPairs(x, y, rho, h, (i, ja, jb) => {
        const a = ja === null ? 0 : one(i, ja);
        const b = jb === null ? 0 : one(i, jb);
        total += a + b;
    });
    return total;
}

/**
 * The depth δ₀ (m) at which a ball of weight `weight` (N) centred over (x, y) rests on a fresh bed (design §4.6): the
 * smallest double at which freshForce carries it, by doubling from 0.1 mm and then bisection to adjacent doubles, so
 * the result is deterministic. Throws a RangeError if the bed cannot carry it within the ball's radius.
 */
export function staticSink(x: number, y: number, radius: number, weight: number, law: BedLaw): number {
    let hi = 1e-4;
    while (freshForce(x, y, radius, hi, law) < weight) {
        hi *= 2;
        if (hi > radius) {
            throw new RangeError("the bed cannot carry the ball's weight within its radius");
        }
    }
    let lo = 0;
    for (;;) {
        const mid = lo + (hi - lo) / 2;
        if (mid <= lo || mid >= hi) {
            return hi;
        }
        if (freshForce(x, y, radius, mid, law) < weight) {
            lo = mid;
        } else {
            hi = mid;
        }
    }
}

/** A fresh bed under a ball's position (design §4.6): every column's engagement depth R − √(R² − r²), ascending. */
export interface FreshBed {
    readonly law: BedLaw;
    readonly engage: readonly number[];
}

/** The fresh bed under a ball centred over (x, y): the engagement depth of every column whose centre it reaches. */
export function freshBed(x: number, y: number, radius: number, law: BedLaw): FreshBed {
    const h = law.cell;
    const R2 = radius * radius;
    const [i0, i1] = columnSpan(x, radius, h);
    const [j0, j1] = columnSpan(y, radius, h);
    const engage: number[] = [];
    for (let i = i0; i <= i1; i++) {
        for (let j = j0; j <= j1; j++) {
            const dx = (i + 0.5) * h - x;
            const dy = (j + 0.5) * h - y;
            const r2 = dx * dx + dy * dy;
            if (r2 < R2) {
                engage.push(radius - Math.sqrt(R2 - r2));
            }
        }
    }
    engage.sort((a, b) => a - b);
    return { law, engage };
}

/** U_f(δ): the work (J) to press the ball slowly to depth δ into the fresh bed, Σ ½·A·k_w·(δ − d)² over d < δ. */
export function freshPotential(fresh: FreshBed, depth: number): number {
    let sum = 0;
    for (const d of fresh.engage) {
        if (!(d < depth)) {
            break;
        }
        const w = depth - d;
        sum += w * w;
    }
    return 0.5 * fresh.law.cell * fresh.law.cell * restModulus(fresh.law) * sum;
}

/**
 * True while a ball in the turf at depth δ = R − z, moving vertically at v_z, still bounces (design §4.6; plan
 * decision 6). Its vertical oscillation energy E = ½·m·v_z² + U_f(δ) − U_f(δ₀) − m·g·(δ − δ₀) exceeds what it needs to
 * reach the surface from rest at δ₀, E(0) = m·g·δ₀ − U_f(δ₀). Expanded, E − E(0) = ½·m·v_z² + U_f(δ) − m·g·δ, which
 * no longer depends on δ₀. `spring` (J) is what the relaxing springs under it still hold (springEnergy).
 */
export function isBouncing(
    fresh: FreshBed,
    mass: number,
    gravity: number,
    vz: number,
    depth: number,
    spring = 0,
): boolean {
    return 0.5 * mass * vz * vz + freshPotential(fresh, depth) + spring - mass * gravity * depth > 0;
}

/** The bed's law at a lawn surface (design §4.4): its modulus and recovery, its sliding friction, and BED_CELL. */
export function bedLawOf(surface: SurfaceProps): BedLaw {
    const { bedRelaxation: relaxation } = surface;
    return {
        modulus: surface.bedModulus,
        recovery: surface.bedRecovery,
        friction: surface.slidingFriction,
        cell: BED_CELL,
        ...(relaxation === undefined ? {} : { relaxation }),
    };
}
