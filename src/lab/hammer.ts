/**
 * The hammer shot: the striker, a hoop or a ball in the way of an ordinary swing, faces away from the aim and brings the
 * mallet down steeply on the ball. Nothing about it is scripted; these are only the set-up's start values. Sources and
 * measurements: docs/superpowers/probes/compare/2026-12-26-hammers.md.
 */
import type { ShotStart } from "./jump";
import { textBook } from "./play";

/**
 * The hammer shot's start values: the single-ball stroke by a striker facing away, the feet where the filmed striker's
 * stand (about 0.45 m on from the ball). The lean is the shallowest filmed hammer's (E6, 31°) and, in the model, about
 * the steepest that strikes the ball once. The swing is stopped after the hit and the power, a full backswing falling
 * freely, sends the ball about 8 m: both are assumptions.
 */
export function hammerStart(): ShotStart {
    return {
        plan: { ...textBook("single-ball"), lean: (31 * Math.PI) / 180, feet: 0.45, drive: -0.5 },
        extras: { away: true },
        power: 1,
    };
}
