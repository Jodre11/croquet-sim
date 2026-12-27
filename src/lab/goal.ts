/**
 * A hoop or the peg ahead of a stroke: where it stands, and what the balls did at it. Nothing about running a hoop is
 * scripted. Sources and measurements: docs/superpowers/specs/2026-12-27-hoop-peg-design.md.
 */
import { judgeHoopRun } from "../engine/hoopRun";
import { add, dot, scale, sub, vec3, type Vec3 } from "../engine/math/vec3";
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

/** The nearest (m) one is offered: closer, "the swing is blocked by the hoop" (the user, 2026-12-27). */
export const GOAL_LEAST = 0.4;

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

/** Whether any of `balls` lies against, or has already reached, `goal`, standing in `world` for a stroke along `aim`. */
export function reached(world: World, goal: Goal, balls: BallStates, aim: Vec3): boolean {
    const R = world.ball.radius;
    const posts = goal.kind === "peg" ? [world.peg] : uprightsOf(world.hoops[0] as Hoop, world.ballUpright);
    const nearest = Math.min(...posts.map((p) => dot(p.centre, aim) - p.radius));
    return Object.values(balls).some((b) => dot(b.position, aim) + R > nearest);
}

/** What one ball did at a goal. */
export interface AtGoal {
    /** Whether it struck a wire or the peg, and when first (s from the start of the motion read). */
    readonly struck: number | null;
    /** A hoop only: run, left in the jaws, or not run. */
    readonly run: "ran" | "jaws" | "not run" | null;
    /** How far beyond the hoop, in the direction it is run, or the peg, along the aim, it came to rest (m). */
    readonly past: number;
}

/** What `ball` did at `goal`, standing in `world`, over `motion`. */
export function atGoal(motion: ShotResult, ball: BallId, goal: Goal, world: World, aim: Vec3): AtGoal {
    const struck = motion.events.find((e) => e.kind === "ball-obstacle" && e.ball === ball)?.t ?? null;
    const rest = motion.rest[ball] as Vec3;
    if (goal.kind === "peg") {
        return { struck, run: null, past: dot(sub(rest, world.peg.centre), aim) };
    }
    const hoop = world.hoops[0] as Hoop;
    const verdict = judgeHoopRun(motion, ball, { hoopId: hoop.id, direction: 1 }, world);
    return {
        struck,
        run: verdict === "ran" ? "ran" : verdict === "incomplete" ? "jaws" : "not run",
        past: dot(sub(rest, hoop.centre), hoop.normal),
    };
}
