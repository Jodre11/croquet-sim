/**
 * A hoop or the peg ahead of a stroke: where it stands, and what the balls did at it. Nothing about running a hoop is
 * scripted. Sources and measurements: docs/superpowers/specs/2026-12-27-hoop-peg-design.md.
 */
import { judgeHoopRun } from "../engine/hoopRun";
import { add, dot, scale, sub, vec3, type Vec3 } from "../engine/math/vec3";
import { segmentState, stateAtTime } from "../engine/sample";
import type { BallId, BallStates, Hoop, ShotResult, World } from "../engine/types";
import { defaultWorld, hoopHalfSpan, uprightsOf } from "../engine/world";

/** A hoop or the peg, placed from the striker's ball. */
export interface Goal {
    readonly kind: "hoop" | "peg";
    /** How far on along the aim its centre stands (m). */
    readonly ahead: number;
    /** How far its centre stands off the aim (m), left positive. */
    readonly across: number;
    /** The line straight through the hoop, off the aim (rad), left positive; nothing for the peg. */
    readonly turn: number;
}

/** The nearest (m) one is offered: the ball all but touching a straight hoop's wires. */
export const GOAL_LEAST = 0.06;

/** The furthest (m) one is offered, ahead and off the line: past both, the ball misses it. */
export const GOAL_MOST = 10;
export const OFF_MOST = 0.08;

/**
 * Closer than this (m) one hampers the stroke: "the swing is blocked by the hoop" (the user, 2026-12-27), and it takes a
 * stroke whose mallet stops short.
 */
export const HAMPERS_WITHIN = 0.4;

/** The furthest off straight (rad) a hoop is offered: past where any ball runs it. */
export const TURN_MOST = (60 * Math.PI) / 180;

const HOOP_ID = "1";

/** The standard hoop and peg, wherever they stand. */
const COURT = defaultWorld(10);
const HOOP = COURT.hoops[0] as Hoop;
const SPAN = hoopHalfSpan(HOOP);

/** The height (m) of the underside of a hoop's crown. */
export const CROWN = HOOP.crownClearance;

/** A post standing on the lawn (m): along the aim from the striker's ball, across it (left positive), and its radius. */
export interface Post {
    readonly along: number;
    readonly across: number;
    readonly radius: number;
}

/** `goal`'s posts: a hoop's left wire then its right, or the peg. */
export function postsOf(goal: Goal): readonly Post[] {
    const { ahead, across, turn } = goal;
    if (goal.kind === "peg") {
        return [{ along: ahead, across, radius: COURT.peg.radius }];
    }
    return [1, -1].map((side) => ({
        along: ahead - side * SPAN * Math.sin(turn),
        across: across + side * SPAN * Math.cos(turn),
        radius: HOOP.uprightRadius,
    }));
}

/** Which side the hoop's nearer wire is, 1 left or −1 right: straight on, the one closer to the ball's line. */
const nearSide = ({ turn, across }: Goal): number => (turn < 0 || (turn === 0 && across > 0) ? -1 : 1);

/** The gap (m) by which a ball of `radius` along the aim clears the hoop's nearer wire; negative where it hits it. */
export function nearWireGap(goal: Goal, radius: number): number {
    const side = nearSide(goal);
    return side * goal.across + SPAN * Math.cos(goal.turn) - HOOP.uprightRadius - radius;
}

/** `goal` turned to `turn`, the aim kept as far clear of the nearer wire. */
export function turnedTo(goal: Goal, turn: number, radius: number): Goal {
    return clearing({ ...goal, turn }, nearWireGap(goal, radius), radius);
}

/** `goal` moved across the aim so that a ball of `radius` clears its nearer wire by `gap` (m). */
export function clearing(goal: Goal, gap: number, radius: number): Goal {
    const across = nearSide(goal) * (gap + radius + HOOP.uprightRadius - SPAN * Math.cos(goal.turn));
    return { ...goal, across };
}

/** `world` with `goal` standing in it, for a stroke along `aim` whose striker's ball starts at `start`. */
export function goalWorld(world: World, goal: Goal, start: Vec3, aim: Vec3): World {
    const left = vec3(-aim.y, aim.x, 0);
    const p = add(start, add(scale(aim, goal.ahead), scale(left, goal.across)));
    const centre = vec3(p.x, p.y, 0);
    if (goal.kind === "peg") {
        return { ...world, peg: { ...world.peg, centre } };
    }
    const n = add(scale(aim, Math.cos(goal.turn)), scale(left, Math.sin(goal.turn)));
    const long = Math.hypot(n.x, n.y);
    return { ...world, hoops: [{ ...HOOP, id: HOOP_ID, centre, normal: vec3(n.x / long, n.y / long, 0) }] };
}

/**
 * Why the balls cannot be played on from `now`, having started the stroke along `aim` at `from`, with `goal` standing in
 * `world`; null where they can. A ball still lying beyond it is no bar.
 */
export function blocked(world: World, goal: Goal, from: BallStates, now: BallStates, aim: Vec3): string | null {
    const R = world.ball.radius;
    const posts = goal.kind === "peg" ? [world.peg] : uprightsOf(world.hoops[0] as Hoop, world.ballUpright);
    const nearest = Math.min(...posts.map((p) => dot(p.centre, aim) - p.radius));
    const there = (p: Vec3): boolean => dot(p, aim) + R > nearest;
    const inside = (p: Vec3): boolean =>
        posts.some((post) => Math.hypot(p.x - post.centre.x, p.y - post.centre.y) < R + post.radius);
    if (Object.values(from).some((b) => inside(b.position))) {
        return `a ball lies where the ${goal.kind} stands`;
    }
    const moved = (id: BallId, p: Vec3): boolean => {
        const before = from[id]?.position ?? p;
        return Math.hypot(p.x - before.x, p.y - before.y) > STILL;
    };
    return Object.entries(now).some(([id, b]) => there(b.position) && moved(id as BallId, b.position))
        ? `a ball is at the ${goal.kind} before the stroke is over, which is not modelled yet`
        : null;
}

/** Numerical: a ball that has gone no further (m) than this in the stroke has not been moved by it. */
const STILL = 1e-4;

/** Numerical: how often (s) a flight is tried against the crown: a hard jump goes 5 mm on. */
const CROWN_STEP = 5e-4;

/**
 * When `ball` first meets the top of `hoop` in `motion`, null where it never does. The engine's hoop is two wires with
 * no top, so the motion after it is not what a hoop would do.
 */
export function crownMet(motion: ShotResult, ball: BallId, hoop: Hoop, world: World): number | null {
    const [R, r] = [world.ball.radius, hoop.uprightRadius];
    const meets = (p: Vec3): boolean => {
        const off = sub(p, hoop.centre);
        const on = dot(off, hoop.normal);
        const wide = Math.abs(off.y * hoop.normal.x - off.x * hoop.normal.y);
        return Math.hypot(on, Math.max(wide - SPAN, 0), p.z - CROWN - r) < R + r;
    };
    // The wires go on up for ever: one struck above the crown is its end, or not there.
    const wires = uprightsOf(hoop, world.ballUpright).map((p) => p.id);
    const high = motion.events.find(
        (e) =>
            e.kind === "ball-obstacle" &&
            e.ball === ball &&
            wires.includes(e.obstacleId) &&
            stateAtTime(motion, ball, e.t).position.z > CROWN,
    );
    let first = high?.t ?? Infinity;
    for (const segment of motion.segments[ball] ?? []) {
        const { position, velocity } = segment.start;
        if (position.z + Math.max(velocity.z, 0) ** 2 / (2 * world.gravity) + R <= CROWN) {
            continue;
        }
        for (let t = segment.t0; t < Math.min(segment.t1, first); t += CROWN_STEP) {
            if (meets(segmentState(segment, t - segment.t0).position)) {
                first = t;
            }
        }
    }
    return first < Infinity ? first : null;
}

/** What one ball did at a goal. */
export interface AtGoal {
    /** Whether it struck a wire or the peg, and when first (s from the start of the motion read). */
    readonly struck: number | null;
    /** When it first met the top of a hoop (s, likewise), which is not played: what it did after is not to be believed. */
    readonly crown: number | null;
    /** A hoop only: run, left in the jaws, not run, or already past it at the start. */
    readonly run: "ran" | "jaws" | "not run" | "began past" | null;
    /** How far beyond the hoop, in the direction it is run, or the peg, along the aim, it came to rest (m). */
    readonly past: number;
}

/** What `ball` did at `goal`, standing in `world` as its peg or `hoop`, over `motion`. */
export function atGoal(
    motion: ShotResult,
    ball: BallId,
    goal: Goal,
    world: World,
    aim: Vec3,
    hoop = world.hoops[0] as Hoop,
): AtGoal {
    const posts = goal.kind === "peg" ? [world.peg.id] : uprightsOf(hoop, world.ballUpright).map((p) => p.id);
    const struck =
        motion.events.find((e) => e.kind === "ball-obstacle" && e.ball === ball && posts.includes(e.obstacleId))?.t ??
        null;
    const rest = motion.rest[ball] as Vec3;
    if (goal.kind === "peg") {
        return { struck, crown: null, run: null, past: dot(sub(rest, world.peg.centre), aim) };
    }
    const direction = dot(hoop.normal, aim) >= 0 ? 1 : -1;
    const verdict = judgeHoopRun(motion, ball, { hoopId: hoop.id, direction }, world);
    const runs = { ran: "ran", incomplete: "jaws", "no-passage": "not run", "not-eligible": "began past" } as const;
    return {
        struck,
        crown: crownMet(motion, ball, hoop, world),
        run: runs[verdict],
        past: direction * dot(sub(rest, hoop.centre), hoop.normal),
    };
}
