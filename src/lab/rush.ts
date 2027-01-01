/**
 * Rushes and roquets: a single-ball stroke with another ball at rest ahead. Nothing about the collision is scripted;
 * these are only the set-up's start values, where the other ball lies and what is read of the play. Sources and
 * measurements: docs/superpowers/probes/compare/2026-12-26-rushes.md.
 */
import { add, cross, dot, length, scale, sub, vec3, ZERO, type Vec3 } from "../engine/math/vec3";
import { stateAtTime } from "../engine/sample";
import type { BallId, BallState, ShotResult } from "../engine/types";
import type { ShotStart } from "./jump";
import { textBook, type RushTarget } from "./play";

/** The nearest (m) the other ball may lie: but for a push, the impact is over well before the balls meet. */
export const RUSH_LEAST = 0.3;

/** The furthest cut offered (rad): past it the balls barely touch. */
export const CUT_MOST = (75 * Math.PI) / 180;

/** A rush's start values: the upright single-ball stroke on a ball two feet ahead, as Dutton's rig played it. */
export function rushStart(): ShotStart {
    return { plan: textBook("single-ball"), extras: { rush: { ahead: 0.61, cut: 0 } }, power: 1 };
}

/** A roquet's start values: the same stroke on a ball 5 m away, which the striker's ball reaches rolling. */
export function roquetStart(): ShotStart {
    return { plan: textBook("single-ball"), extras: { rush: { ahead: 5, cut: 0 } }, power: 1 };
}

/** The other ball at rest on the lawn, `target.ahead` along `aim` from the striker's ball at `start` and cut off it. */
export function rushBall(target: RushTarget, start: Vec3, aim: Vec3, radius: number): BallState {
    const left = vec3(-aim.y, aim.x, 0);
    const p = add(start, add(scale(aim, target.ahead), scale(left, 2 * radius * Math.sin(target.cut))));
    return { position: vec3(p.x, p.y, radius), velocity: ZERO, angularVelocity: ZERO };
}

/** What a rush did (m, m/s, rad), read from the balls' motion. */
export interface RushRead {
    /** When the balls met (s from the start of the motion read). */
    readonly at: number;
    /** The striker's ball's speed then, and its spin as a share of true rolling's: 0 skidding, 1 rolling. */
    readonly speed: number;
    readonly roll: number;
    /** How far above the other ball's centre it was met: positive where the striker's ball was off the turf. */
    readonly height: number;
    /** Each ball's greatest rise off the turf after they met, the striker's first. */
    readonly rises: readonly [number, number];
    /** How far each ball finished from where it was when they met, the striker's first. */
    readonly travels: readonly [number, number];
    /** The other ball's direction to rest, off the aim: left positive. */
    readonly direction: number;
}

/** A meeting of the balls in the strike itself: when (s from the start of the motion after it, so below 0), and each. */
export interface MetInStrike {
    readonly at: number;
    readonly striker: BallState;
    readonly other: BallState;
}

/**
 * The first meeting of `striker` and `other` in `motion`, aim along `aim`, or the one before it `inStrike`; null where
 * they never met.
 */
export function rushRead(
    motion: ShotResult,
    striker: BallId,
    other: BallId,
    aim: Vec3,
    radius: number,
    gravity: number,
    inStrike: MetInStrike | null = null,
): RushRead | null {
    const met = motion.events.find(
        (e) => e.kind === "ball-ball" && e.balls.includes(striker) && e.balls.includes(other),
    );
    const at = inStrike?.at ?? met?.t;
    if (at === undefined) {
        return null;
    }
    // The state at the instant is the one after the collision: the one before it is read a nanosecond earlier.
    const before = inStrike?.striker ?? stateAtTime(motion, striker, Math.max(0, at - 1e-9));
    const from = [
        (inStrike?.striker ?? stateAtTime(motion, striker, at)).position,
        (inStrike?.other ?? stateAtTime(motion, other, at)).position,
    ] as const;
    const speed = length(vec3(before.velocity.x, before.velocity.y, 0));
    // True rolling spins the ball about up × travel at speed / radius.
    const forward = dot(before.angularVelocity, cross(vec3(0, 0, 1), scale(before.velocity, 1 / speed)));
    const rise = (id: BallId): number =>
        Math.max(
            0,
            ...(motion.segments[id] ?? [])
                .filter((s) => s.t0 >= at && s.phase === "airborne")
                .map((s) => s.start.position.z - radius + Math.max(s.start.velocity.z, 0) ** 2 / (2 * gravity)),
        );
    const move = (id: BallId, p: Vec3): Vec3 => sub(motion.rest[id] ?? p, p);
    const sent = move(other, from[1]);
    return {
        at,
        speed,
        roll: (forward * radius) / speed,
        height: (from[0].z - from[1].z) / 2,
        rises: [rise(striker), rise(other)],
        travels: [length(move(striker, from[0])), length(sent)],
        direction: Math.atan2(dot(sent, vec3(-aim.y, aim.x, 0)), dot(sent, aim)),
    };
}
