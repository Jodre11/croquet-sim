/**
 * Every knock in a stroke, for it to be heard: when, what met what, and how fast they closed (knock sounds design §2).
 * Which of them an ear picks out is the viewer's to say (src/viewer/knockSound.ts).
 */
import { ballPairKey, faceKey, obstacleKey } from "../engine/impact/contacts";
import { rotate } from "../engine/impact/rigidBody";
import type { HeadState, ImpactResult } from "../engine/impact/types";
import { add, dot, horizontal, length, scale, sub, vec3, type Vec3 } from "../engine/math/vec3";
import { stateAtTime } from "../engine/sample";
import type { BallId, BallState, Cylinder, ShotResult } from "../engine/types";
import { PEG } from "./among";

/** What was met: a ball by the mallet, or a ball, a hoop or the peg by either. */
export type KnockKind = "mallet" | "ball" | "hoop" | "peg";

/** One knock, at `t` (s), its two bodies closing at `speed` (m/s), by a body whose middle is at `where`. */
export interface Met {
    readonly t: number;
    readonly kind: KnockKind;
    readonly speed: number;
    readonly where: Vec3;
}

/** One instant of the strike: when (s from its start), the mallet's head, and its balls as its ids list them. */
interface Step {
    readonly t: number;
    readonly head: HeadState;
    readonly balls: readonly BallState[];
}

/** Numerical: how long (s) before they meet two bodies are looked at, for how fast they close. */
const BEFORE = 1e-6;

export const kindOf = (id: string): KnockKind => (id === PEG ? "peg" : "hoop");

/** How fast (m/s) `a` closes on `b`, which `gap` is the way to; 0 where it does not. */
const closing = (gap: Vec3, a: Vec3, b: Vec3): number => Math.max(0, dot(sub(a, b), gap) / length(gap));
const onPost = (ball: BallState, post: Cylinder): number =>
    closing(horizontal(sub(post.centre, ball.position)), ball.velocity, vec3(0, 0, 0));
const onBall = (a: BallState, b: BallState): number => closing(sub(b.position, a.position), a.velocity, b.velocity);
const halfway = (a: BallState, b: BallState): Vec3 => scale(add(a.position, b.position), 0.5);

const heard = (met: readonly Met[]): Met[] => met.filter(({ speed }) => speed > 0).sort((a, b) => a.t - b.t);

/** The knocks of the strike `result` on the balls `ids`, among `posts` in its own frame, from its start. */
export function knocksInStrike(
    { timeline }: Pick<ImpactResult, "timeline">,
    steps: readonly Step[],
    ids: readonly BallId[],
    posts: readonly Cylinder[],
): Met[] {
    /** What `read` makes of the bodies as each of `key`'s contacts began. */
    const each = (key: string, kind: KnockKind, read: (step: Step) => Pick<Met, "speed" | "where">): Met[] =>
        (timeline[key] ?? []).flatMap(({ start }) => {
            const step = steps.filter(({ t }) => t <= start).at(-1) ?? steps[0];
            return step === undefined ? [] : [{ t: start, kind, ...read(step) }];
        });
    return heard(
        ids.flatMap((id, i) => {
            const ball = (step: Step): BallState => step.balls[i] as BallState;
            return [
                // Either end of the mallet may meet it: its speed along the head is what counts.
                ...each(faceKey(id), "mallet", (step) => {
                    const axis = rotate(step.head.orientation, vec3(1, 0, 0));
                    const speed = Math.abs(dot(sub(step.head.velocity, ball(step).velocity), axis));
                    return { speed, where: ball(step).position };
                }),
                ...ids.slice(i + 1).flatMap((other, k) =>
                    each(ballPairKey(id, other), "ball", (step) => {
                        const [a, b] = [ball(step), step.balls[i + 1 + k] as BallState];
                        return { speed: onBall(a, b), where: halfway(a, b) };
                    }),
                ),
                ...posts.flatMap((post) =>
                    each(obstacleKey(id, post.id), kindOf(post.id), (step) => ({
                        speed: onPost(ball(step), post),
                        where: ball(step).position,
                    })),
                ),
            ];
        }),
    );
}

/** The knocks of the balls as they `rolled` among `posts`. */
export function knocksInRoll(rolled: ShotResult, posts: readonly Cylinder[]): Met[] {
    return heard(
        rolled.events.flatMap((e): Met[] => {
            if ((e.kind !== "ball-ball" && e.kind !== "ball-obstacle") || e.resting) {
                return [];
            }
            const at = (id: BallId): BallState => stateAtTime(rolled, id, e.t - BEFORE);
            if (e.kind === "ball-ball") {
                const [a, b] = [at(e.balls[0]), at(e.balls[1])];
                return [{ t: e.t, kind: "ball", speed: onBall(a, b), where: halfway(a, b) }];
            }
            const post = posts.find(({ id }) => id === e.obstacleId);
            const ball = at(e.ball);
            return post === undefined
                ? []
                : [{ t: e.t, kind: kindOf(post.id), speed: onPost(ball, post), where: ball.position }];
        }),
    );
}
