/**
 * The player's stop at the end of a hard follow-through (mallet topspin design §7.1). The engine's finish is a free
 * pendulum, which a hard enough stroke carries over the player's head and round: "the player would stop the mallet around
 * vertical to avoid injury" (the user, 2026-12-31). The balls have gone by then, so only the mallet's finish changes.
 */
import { rotate } from "../engine/impact/rigidBody";
import { dot, scale, vec3, type Vec3 } from "../engine/math/vec3";
import type { StrokeSample, SwingTrajectory } from "../engine/swing/trajectory";

/** The shaft's angle past hanging straight down (rad) where the arms begin to slow the mallet: level (assumption). */
const SLOWED_FROM = Math.PI / 2;

/** Where they have it stopped (rad): 10° short of straight up, "around vertical" (assumption). */
export const STOPPED_AT = (170 * Math.PI) / 180;

/**
 * `whole`, its mallet brought to rest at STOPPED_AT where it would swing past it: from SLOWED_FROM it keeps to the same
 * path, its pace dying evenly to nothing, which takes twice as long. `whole` itself where the swing ends short of that.
 */
export function stoppedShort(whole: SwingTrajectory, aim: Vec3): SwingTrajectory {
    const { samples, impactEnd } = whole;
    const angle = ({ orientation }: StrokeSample): number => {
        const along = rotate(orientation, vec3(1, 0, 0));
        return Math.atan2(along.z, dot(along, aim));
    };
    const over = samples.findIndex((s) => s.t > impactEnd && angle(s) >= STOPPED_AT);
    if (over < 0) {
        return whole;
    }
    let from = over;
    while (
        from > 0 &&
        (samples[from - 1] as StrokeSample).t > impactEnd &&
        angle(samples[from - 1] as StrokeSample) >= SLOWED_FROM
    ) {
        from--;
    }
    const start = (samples[from] as StrokeSample).t;
    const span = (samples[over] as StrokeSample).t - start;
    const slowed = samples.slice(from, over + 1).map((s): StrokeSample => {
        const pace = Math.sqrt(Math.max(1 - (s.t - start) / span, 0));
        return { ...s, t: start + 2 * span * (1 - pace), velocity: scale(s.velocity, pace) };
    });
    return {
        ...whole,
        samples: [...samples.slice(0, from), ...slowed],
        finish: start + 2 * span,
        flags: whole.flags.filter((flag) => flag !== "follow-cap"),
    };
}
