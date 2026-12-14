/**
 * The model's figures for Compare's readout (comparison mode plan, task 11): the balls' speeds as they leave the
 * impact, and their spin as Gugan gives it, Ω = ωR/v as a percentage of rolling.
 */
import type { FramedPlay } from "../../lab/frames";

/** The span (s) after the impact over which the spin's rate is read. */
export const SPIN_SPAN = 2e-3;

/** w₁ and v₂ (m/s, along aim), and Ω₁ and Ω₂ (%); null where the play has no such ball. */
export interface ModelFigures {
    readonly w1: number | null;
    readonly v2: number | null;
    readonly o1: number | null;
    readonly o2: number | null;
}

/**
 * `framed`'s figures: the departures' along-aim speeds, and the spin angles' slope from the impact's end to the first
 * frame at least SPIN_SPAN later.
 */
export function modelFigures(framed: FramedPlay): ModelFigures {
    const a = framed.frames.find((f) => f.t >= framed.impactEnd);
    const b = framed.frames.find((f) => a !== undefined && f.t >= a.t + SPIN_SPAN);
    const omega = (i: number): number | null => {
        const v = framed.departures[i]?.along;
        if (a === undefined || b === undefined || v === undefined || v === 0) return null;
        const rate = ((b.spin[i] ?? 0) - (a.spin[i] ?? 0)) / (b.t - a.t);
        return ((rate * framed.radius) / v) * 100;
    };
    return {
        w1: framed.departures[0]?.along ?? null,
        v2: framed.departures[1]?.along ?? null,
        o1: omega(0),
        o2: framed.departures.length > 1 ? omega(1) : null,
    };
}
