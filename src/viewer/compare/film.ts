/**
 * Series C as measured from its frames (docs/superpowers/probes/compare/2026-12-23-series-c.md): the balls' speeds and
 * spins with their errors, each over the times `filmTimes` gives, for Compare's readout beside Gugan's.
 */
import type { MapType } from "../../lab/play";
import { readTimes, type ReadTimes } from "./figures";

/** A measured figure and its error. */
export type Measured = readonly [value: number, error: number];

/** One stroke's figures: w₁ and v₂ in m/s, Ω₁ and Ω₂ in percent of rolling. */
export interface FilmFigures {
    readonly w1: Measured;
    readonly o1: Measured;
    readonly v2Early: Measured;
    readonly v2Late: Measured;
    readonly o2: Measured;
}

const figures = (w1: Measured, o1: Measured, v2Early: Measured, v2Late: Measured, o2: Measured): FilmFigures => ({
    w1,
    o1,
    v2Early,
    v2Late,
    o2,
});

/** The 15 strokes by Gugan's names. Series C has no single-ball strokes. */
export const FILM: Readonly<Record<string, FilmFigures>> = {
    C1D: figures([1.24, 0.19], [8, 4], [3.09, 0.06], [2.87, 0.07], [3, 2]),
    C3D: figures([2.76, 0.09], [-5, 1], [5.6, 0.06], [5.45, 0.09], [4, 1]),
    C10D: figures([3.51, 0.07], [4, 1], [7.89, 0.11], [7.64, 0.61], [3, 2]),
    C3S: figures([0.91, 0.04], [7, 24], [2.25, 0.03], [2.19, 0.03], [11, 4]),
    C10S: figures([1.9, 0.04], [-7, 3], [4.16, 0.05], [4.09, 0.04], [6, 1]),
    C20S: figures([2.89, 0.16], [-12, 1], [6.43, 0.09], [6.27, 0.1], [4, 2]),
    C3H: figures([1.4, 0.04], [95, 6], [3.88, 0.04], [3.43, 0.06], [-14, 1]),
    C10H: figures([2.64, 0.06], [109, 3], [6.78, 0.07], [6.27, 0.07], [-26, 3]),
    C1F: figures([0.74, 0.09], [118, 18], [1.18, 0.13], [1.06, 0.02], [-14, 1]),
    C3F: figures([1.55, 0.08], [99, 6], [2.77, 0.08], [2.49, 0.04], [-15, 1]),
    C10F: figures([2.69, 0.03], [91, 7], [4.93, 0.05], [4.31, 0.09], [-21, 1]),
    C25F: figures([4.51, 0.05], [87, 6], [7.74, 0.08], [7.1, 0.26], [-21, 1]),
    C3P: figures([1.74, 0.09], [96, 2], [2.93, 0.07], [2.53, 0.05], [-21, 1]),
    C10P: figures([2.96, 0.1], [97, 3], [4.48, 0.27], [3.97, 0.18], [-7, 8]),
    C25P: figures([4.82, 0.06], [85, 3], [7.8, 0.14], [7.27, 0.14], [-15, 1]),
};

/** When a stroke's figures are read: its type's times, but Ω₂ sooner where the croqueted ball leaves the film early. */
export function filmTimes(type: MapType, name: string | null): ReadTimes {
    const times = readTimes(type);
    if (name === "C10H") return { ...times, spin: [1.7, 4.5] };
    if (name === "C25F") return { ...times, spin: [3, 7.5] };
    return times;
}
