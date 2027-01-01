/** Which balls hit which in a stroke, to be told of and to take croquet from (rehearsal design §4). */
import { ballPairKey } from "../engine/impact/contacts";
import type { ImpactResult } from "../engine/impact/types";
import { length } from "../engine/math/vec3";
import { stateAtTime } from "../engine/sample";
import type { BallId, ShotResult } from "../engine/types";
import { metInStrike } from "./among";

/** Two balls' first meeting, by their places in a frame, the one that hit the other first. */
export interface BallHit {
    readonly balls: readonly [number, number];
    /** When (s from the end of the strike, as a Deed's): below 0 in the strike itself. */
    readonly at: number;
}

/** Numerical: how long (s) before two balls meet they are looked at, to tell which of them hit the other. */
const BEFORE = 1e-6;

/**
 * Each pair of `ids`'s first meeting, in the strike or as they `rolled` after it, in order. Left out: a pair that lay
 * `touching` as the stroke began, and one that met once either was past its `until` (s), off the court or not to be
 * believed.
 */
export function hitsOf(
    strike: ImpactResult,
    rolled: ShotResult,
    ids: readonly BallId[],
    touching: (a: BallId, b: BallId) => boolean,
    until: readonly number[],
): BallHit[] {
    const metAt = (a: BallId, b: BallId): number | null => {
        if (touching(a, b) || strike.touchingAtStart.includes(ballPairKey(a, b))) {
            return null;
        }
        const soon = metInStrike(strike, a, b);
        const met = rolled.events.find(
            (e) => e.kind === "ball-ball" && !e.resting && e.balls.includes(a) && e.balls.includes(b),
        );
        return soon === null ? (met?.t ?? null) : soon - strike.duration;
    };
    const speed = (id: BallId, at: number): number => length(stateAtTime(rolled, id, at - BEFORE).velocity);
    const pairs = ids.flatMap((a, i) => ids.flatMap((b, j) => (j > i ? [{ a, b, i, j }] : [])));
    return pairs
        .flatMap(({ a, b, i, j }): BallHit[] => {
            const at = metAt(a, b);
            if (at === null || at >= Math.min(until[i] ?? Infinity, until[j] ?? Infinity)) {
                return [];
            }
            // In the strike it is the stroke's own ball that hits, which a frame lists before one that lay still.
            return [{ at, balls: at > 0 && speed(b, at) > speed(a, at) ? [j, i] : [i, j] }];
        })
        .sort((a, b) => a.at - b.at);
}
