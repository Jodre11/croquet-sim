/**
 * Hoop-run verdict per the Laws (reference/laws.json): a ball runs its target hoop in a stroke if it starts
 * eligible, passes through in the running direction, and ends the stroke having completed the running.
 *
 * Only this stroke is judged: whether the ball had started to run the hoop in an earlier one (Law 20.2.2) is for the
 * caller to say, who alone knows its history.
 */
import { dot, horizontal, sub, type Vec3 } from "./math/vec3";
import type { BallId, ShotResult, World } from "./types";
import { hoopLateral, ruleThreshold } from "./world";

/** The hoop the striker's ball is attempting, and the direction (+1 along the hoop normal, −1 against). */
export interface HoopTarget {
    readonly hoopId: string;
    readonly direction: 1 | -1;
    /** The ball lies partway through, having started to run it in an earlier stroke. */
    readonly started?: boolean;
}

/** Outcome of a hoop attempt. */
export type HoopRunVerdict = "ran" | "not-eligible" | "no-passage" | "incomplete";

/** Judges whether `ball` ran the target hoop in this shot. */
export function judgeHoopRun(result: ShotResult, ball: BallId, target: HoopTarget, world: World): HoopRunVerdict {
    const hoop = world.hoops.find((h) => h.id === target.hoopId);
    if (!hoop) {
        throw new RangeError(`unknown hoop ${target.hoopId}`);
    }
    const first = result.segments[ball]?.[0];
    const rest = result.rest[ball];
    if (!first || !rest) {
        throw new RangeError(`ball ${ball} is not in this result`);
    }
    const R = world.ball.radius;
    const r = hoop.uprightRadius;
    // Signed distance of the centre from the plane through the uprights' axes, positive in the running direction.
    const signed = (p: Vec3): number => dot(horizontal(sub(p, hoop.centre)), hoop.normal) * target.direction;
    const start = first.start.position;
    const started = target.started === true;

    if (!started && signed(start) > ruleThreshold(world.hoopRunStart, R, r)) {
        return "not-eligible";
    }
    const own = result.events.filter((e) => e.kind === "hoop-passage" && e.ball === ball && e.hoopId === hoop.id);
    const last = own[own.length - 1];
    // One that had its middle through already goes on without passing the plane again.
    const on = last?.kind === "hoop-passage" ? last.direction === target.direction : started && signed(start) >= 0;
    if (!on) {
        return "no-passage";
    }
    // Short of the far side, but not between the wires, it has been through and come back round the hoop.
    const between = Math.abs(dot(sub(rest, hoop.centre), hoopLateral(hoop))) < hoop.innerWidth / 2;
    if (between && signed(rest) < ruleThreshold(world.hoopRunComplete, R, r)) {
        return "incomplete";
    }
    return "ran";
}
