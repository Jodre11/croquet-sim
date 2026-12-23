/**
 * The model's figures for Compare's readout (comparison mode design, decision 9, amended 2026-12-23): the balls' speeds
 * and spin, Ω = ωR/v as a percentage of rolling, over stated times after contact. The turf slows and turns the balls
 * from the first milliseconds, so figures compare only where they are read at the same time.
 */
import type { FramedPlay } from "../../lab/frames";
import type { MapType } from "../../lab/play";
import { frameBetween } from "./between";

/** A span of time after contact (ms), from and to. */
export type Span = readonly [number, number];

/** When each figure is read: w₁ and Ω₁ over `striker`, v₂ over `early` and again over `late`, Ω₂ over `spin`. */
export interface ReadTimes {
    readonly striker: Span;
    readonly early: Span;
    readonly late: Span;
    readonly spin: Span;
}

/** w₁ and v₂ (m/s, along aim) and Ω₁ and Ω₂ (%), v₂ early and late; null where the play has no such ball. */
export interface ModelFigures {
    readonly w1: number | null;
    readonly o1: number | null;
    readonly v2Early: number | null;
    readonly v2Late: number | null;
    readonly o2: number | null;
}

/** The film's frames are 0.125 ms apart; the model is sampled at the same times. */
const SAMPLE_MS = 0.125;

/** When `type`'s figures are read: the film's own times (`film.ts`), later in the rolls, whose push lasts longer. */
export function readTimes(type: MapType): ReadTimes {
    const roll = type === "half-roll" || type === "full-roll" || type === "pass-roll";
    return {
        striker: roll ? [10, 20] : [6, 16],
        early: [2.5, 6],
        late: roll ? [6, 16] : [6, 12],
        spin: [3, 10],
    };
}

/**
 * When the face first meets the ball (s): the frame before the first with force on it. The impact phase starts at the
 * planned contact or before it, up to 10 ms early in the full and pass rolls, so `impactStart` is not contact.
 */
export function contactTime(framed: FramedPlay): number {
    const touching = framed.frames.findIndex((f) => f.face > 0);
    return framed.frames[touching - 1]?.t ?? framed.impactStart;
}

/** `framed`'s figures at `times`: least-squares slopes of the balls' positions and turned angles. */
export function modelFigures(framed: FramedPlay, times: ReadTimes): ModelFigures {
    const contact = contactTime(framed);
    const slope = ([from, to]: Span, of: (ball: { x: number; spin: number }) => number, i: number): number | null => {
        const n = Math.round((to - from) / SAMPLE_MS);
        const mid = (from + to) / 2;
        let sxy = 0;
        let sxx = 0;
        for (let k = 0; k <= n; k++) {
            const ms = from + k * SAMPLE_MS;
            const frame = frameBetween(framed.frames, contact + ms / 1000);
            const ball = frame?.balls[i];
            const spin = frame?.spin[i];
            if (ball === undefined || spin === undefined) return null;
            sxy += (ms - mid) * of({ x: ball.x, spin });
            sxx += (ms - mid) ** 2;
        }
        return (sxy / sxx) * 1000;
    };
    const omega = (span: Span, i: number, v: number | null): number | null => {
        const rate = slope(span, (b) => b.spin, i);
        return rate === null || v === null || v === 0 ? null : ((rate * framed.radius) / v) * 100;
    };
    const w1 = slope(times.striker, (b) => b.x, 0);
    const v2Late = slope(times.late, (b) => b.x, 1);
    return {
        w1,
        o1: omega(times.striker, 0, w1),
        v2Early: slope(times.early, (b) => b.x, 1),
        v2Late,
        o2: omega(times.spin, 1, v2Late),
    };
}
