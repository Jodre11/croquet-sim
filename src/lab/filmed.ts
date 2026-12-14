/**
 * The filmed strokes as sourced data (P2b.2b.2c.2b design §5.1, §7.1, §7.2): Gugan 4's ten two-ball strokes from the
 * CA's high-speed video (Table 5), their contact timing (Fig. 4), the video's free ball–ball collisions (Table 1) and
 * the face's contact in a single-ball drive (Table 2), and Gugan 5's drive and stop. The impact is judged against
 * these; nothing here is fitted. Every figure is cited, by table, row and column, in reference/sources/README.md,
 * section "P2b.2b.2c.2b: the croquet stroke's squeeze"; the line numbers below are that file's. Table 6's nine
 * rolls follow, as the roll launch design §3.3 and the scorecard read them. Kept in src/lab so the comparison mode
 * can read them in the browser (comparison mode plan, task 1).
 */
import type { RollType } from "./play";

/** The preset a filmed stroke is played on (design §5.2): drives, stop-shots and close scatter shots. */
export type FilmedPreset = "drive" | "stop-ac" | "single-ball";

/**
 * One of Table 5's strokes. Speeds in m/s: `malletSpeed` U (row 1), `malletAfter` W "after the double tap" (row 5),
 * `striker` w₁ (row 6), `croqueted` v₂ (row 9). `gap` is row 2's separation in m; `nominal` is its asterisk, note
 * (i)'s "nominally in contact, but ... in fact clearly separated". `squaredRatio` is row 16, (v₂/w₁)ᵣ² corrected for
 * roll, and `distanceRatio` row 17, L₂/L₁; `null` where Gugan marks the figure in error.
 */
export interface FilmedStroke {
    readonly name: string;
    readonly preset: FilmedPreset;
    readonly malletSpeed: number;
    readonly gap: number;
    readonly nominal: boolean;
    readonly malletAfter: number;
    readonly striker: number;
    readonly croqueted: number;
    readonly squaredRatio: number | null;
    readonly distanceRatio: number | null;
}

/**
 * Gugan 4, Table 5, in its column order (README lines 562-568). B1MS's row 17 is `null`: Gugan underlines it as an
 * anomaly of its L₁ (row 8), "anomalous ... a likely explanation is an inversion error in recording" (README lines
 * 574-582).
 */
export const FILMED_STROKES: readonly FilmedStroke[] = [
    {
        name: "B2GS",
        preset: "single-ball",
        malletSpeed: 1.68,
        gap: 0.006,
        nominal: false,
        malletAfter: 0.53,
        striker: 0.98,
        croqueted: 1.75,
        squaredRatio: 3.6,
        distanceRatio: 3.4,
    },
    {
        name: "B1GS",
        preset: "single-ball",
        malletSpeed: 1.75,
        gap: 0.001,
        nominal: false,
        malletAfter: 0.54,
        striker: 0.93,
        croqueted: 1.8,
        squaredRatio: 4.3,
        distanceRatio: 4.2,
    },
    {
        name: "B1MS",
        preset: "single-ball",
        malletSpeed: 5.1,
        gap: 0.002,
        nominal: false,
        malletAfter: 1.7,
        striker: 2.78,
        croqueted: 5.6,
        squaredRatio: 4.9,
        distanceRatio: null,
    },
    {
        name: "B2MS",
        preset: "single-ball",
        malletSpeed: 5.87,
        gap: 0.006,
        nominal: false,
        malletAfter: 1.9,
        striker: 3.25,
        croqueted: 6.13,
        squaredRatio: 3.6,
        distanceRatio: 2.8,
    },
    {
        name: "C3S",
        preset: "stop-ac",
        malletSpeed: 1.92,
        gap: 0,
        nominal: false,
        malletAfter: 0.56,
        striker: 0.97,
        croqueted: 2.2,
        squaredRatio: 6.5,
        distanceRatio: 6.6,
    },
    {
        name: "C10S",
        preset: "stop-ac",
        malletSpeed: 3.57,
        gap: 0.0005,
        nominal: true,
        malletAfter: 1.07,
        striker: 1.92,
        croqueted: 4.1,
        squaredRatio: 5.2,
        distanceRatio: 4.2,
    },
    {
        name: "C20S",
        preset: "stop-ac",
        malletSpeed: 5.8,
        gap: 0,
        nominal: false,
        malletAfter: 1.8,
        striker: 2.9,
        croqueted: 6.3,
        squaredRatio: 5.5,
        distanceRatio: 4.1,
    },
    {
        name: "C1D",
        preset: "drive",
        malletSpeed: 2.5,
        gap: 0.001,
        nominal: true,
        malletAfter: 0.76,
        striker: 1.24,
        croqueted: 2.88,
        squaredRatio: 4.8,
        distanceRatio: 4.0,
    },
    {
        name: "C3D",
        preset: "drive",
        malletSpeed: 4.96,
        gap: 0.001,
        nominal: true,
        malletAfter: 1.46,
        striker: 2.8,
        croqueted: 5.5,
        squaredRatio: 4.2,
        distanceRatio: 3.0,
    },
    {
        name: "C10D",
        preset: "drive",
        malletSpeed: 7.0,
        gap: 0.001,
        nominal: true,
        malletAfter: 2.32,
        striker: 3.44,
        croqueted: 7.76,
        squaredRatio: 5.1,
        distanceRatio: 3.8,
    },
];

/**
 * Gugan 4, §9.3's means over the ten strokes, each ± its standard error of the mean (README lines 585-590): v₂/U
 * "approximately constant at 1.10 ± 0.02 (sem)", w₁/W "1.71 ± 0.05", v₂/w₁ "2.07 ± 0.06".
 */
export const GUGAN_MEANS = {
    v2U: { value: 1.1, sem: 0.02 },
    w1W: { value: 1.71, sem: 0.05 },
    v2w1: { value: 2.07, sem: 0.06 },
} as const;

/** One video frame in s: "images taken at a rate of 8000 per second (125 microseconds/frame)" (README line 644). */
export const VIDEO_FRAME = 1 / 8000;

/**
 * The displacement in m at which the video first shows a body moving: Gugan 4's stated resolution, positions "to
 * about ± 0.2 mm" (README lines 665-674). His "several times greater" in practice gives no figure and is not applied.
 */
export const VISIBLE_SHIFT = 2e-4;

/**
 * A filmed stroke's contact timing in s from the mallet's first contact: the croqueted ball first seen moving (the
 * cross-hatched bar's start), the mallet's first contact's end, the croqueted ball leaving (the bar's end), and the
 * mallet's second contact, if any.
 */
export interface FilmedTiming {
    readonly name: string;
    readonly firstMoves: number;
    readonly firstContactEnds: number;
    readonly leaves: number;
    readonly secondTap: readonly [number, number] | null;
}

/** A Fig. 4 reading: frames from the mallet's first contact, as the figure counts them. */
function timing(name: string, frames: readonly [number, number, number, number, number]): FilmedTiming {
    const [firstMoves, firstContactEnds, leaves, tapStart, tapEnd] = frames;
    return {
        name,
        firstMoves: firstMoves * VIDEO_FRAME,
        firstContactEnds: firstContactEnds * VIDEO_FRAME,
        leaves: leaves * VIDEO_FRAME,
        secondTap: [tapStart * VIDEO_FRAME, tapEnd * VIDEO_FRAME],
    };
}

/**
 * Gugan 4, Fig. 4, the re-reading by pixel (2026-10-21), each ±0.5 frame on top of Gugan's "a frame or two" (README
 * lines 609-616, beside the research reading). C1D's first contact ends where its heavy line does, 6.5 frames; Gugan saw
 * "no clear separation" from there to the second contact "because of shadows".
 */
export const FIG4_TIMING: readonly FilmedTiming[] = [
    timing("C3S", [4.8, 5.2, 11.2, 11.0, 19.1]),
    timing("C20S", [4.0, 5.1, 10.0, 9.8, 16.2]),
    timing("C1D", [5.9, 6.5, 13.2, 12.8, 21.1]),
    timing("C10S", [4.8, 6.1, 11.2, 10.9, 19.0]),
    timing("C3D", [4.8, 7.9, 11.2, 10.9, 16.2]),
    timing("C10D", [3.9, 6.0, 9.4, 6.3, 13.3]),
];

/**
 * Gugan 4, Table 1's three clean free collisions, B4GS, B6MS and B5MS (README lines 621-643): v₁ (row 6) in m/s and
 * the contact time Tb (row 5) in s. The restitution is Gugan's stated e = 0.72 ± 0.02 (§4), from row 8's mean over all
 * seven strokes; the clean strokes' own (A7) figures scatter about it and are in the README only. The double-tap
 * columns, among them the 0.50 and 0.87 ms readings, are left out.
 */
export const FREE_COLLISIONS: readonly {
    readonly speed: number;
    readonly restitution: number;
    readonly contactTime: number;
}[] = [
    { speed: 1.9, restitution: 0.72, contactTime: 7.5e-4 },
    { speed: 5.54, restitution: 0.72, contactTime: 7.5e-4 },
    { speed: 7.64, restitution: 0.72, contactTime: 7.5e-4 },
];

/**
 * Gugan 4, Table 2's four single-ball drives, A1D to A4D (README lines 646-664): the mallet's speed before impact U
 * (row 7) in m/s, the face's contact time Τh as the video timed it (row 4, ± 0.1 ms) in s, and the speeds after, the
 * ball's v (row 9) and the mallet's V (row 8), in m/s. A4D's v is the table's 10.03, not the TEXT file's 8.62 (§5).
 */
export const TABLE2_FACE: readonly {
    readonly name: "A1D" | "A2D" | "A3D" | "A4D";
    readonly speed: number;
    readonly contactTime: number;
    readonly ballAfter: number;
    readonly malletAfter: number;
}[] = [
    { name: "A1D", speed: 0.76, contactTime: 1e-3, ballAfter: 0.97, malletAfter: 0.41 },
    { name: "A2D", speed: 3.26, contactTime: 7.5e-4, ballAfter: 4.22, malletAfter: 1.53 },
    { name: "A3D", speed: 5.7, contactTime: 6e-4, ballAfter: 6.7, malletAfter: 2.72 },
    { name: "A4D", speed: 8.54, contactTime: 6e-4, ballAfter: 10.03, malletAfter: 4.02 },
];

const A2D = TABLE2_FACE[1] as (typeof TABLE2_FACE)[number];

/**
 * Gugan 4, Table 2, column A2D: the face's contact in a single-ball drive as the video timed it, row 4's 0.75 ms
 * (± 0.1 ms) at row 7's U of 3.26 m/s, the column the face's law is anchored on (README lines 646-664).
 */
export const SINGLE_BALL_FACE = { speed: A2D.speed, contactTime: A2D.contactTime } as const;

/** Gugan 4, §5.2's caveat on Table 2's contact times (README lines 661-664), as the design quotes it. */
export const TABLE2_CAVEAT =
    "Even at 8000 frames per second the duration of contact is hard to measure ... its end is often uncertain to a " +
    "frame or two";

/**
 * The relative uncertainty of each of Table 5's speeds: Gugan 4, §9.3's "within the precision of measurement of about
 * 3% for the speeds" (README lines 587-588).
 */
export const SPEED_UNCERTAINTY = 0.03;

/**
 * The band (P2b.2b.2c.2c design §5.2) within which a touching stop's judged figure `value`, a ratio of two of Table 5's
 * speeds, passes: each speed SPEED_UNCERTAINTY, combined in quadrature, value · SPEED_UNCERTAINTY · √2.
 */
export function touchingBand(value: number): number {
    return value * SPEED_UNCERTAINTY * Math.SQRT2;
}

/**
 * Gugan 5's drive and stop at "a mallet speed of about 3 m/s" (README lines 676-690): the drive's distance ratio
 * 4.23 ± 0.2 (sem), its single strokes' standard deviation 0.6; the jab stop's twelve's mean, 7.15 ± 0.6, "the
 * scatter is about ± 2.0" (user ruling 2026-12-06 on Gugan 5's lawn; 5.64, the lowest seven's, from 2026-12-05); the
 * Dawson Internationals' e = 0.772 by the maker's
 * bounce test; the lawn's speed slope c 0 (s/m): on his "well-grassed, closely-mown and fairly fast court" Gugan makes
 * "the usual assumption that the balls finally come to rest after their kinetic energy has been dissipated by a uniform
 * friction force", and his drives bear it out (4.23 measured against 4.12 calculated; user ruling 2026-12-06, gap
 * register G3).
 */
export const GUGAN5 = {
    drive: { ratio: 4.23, tolerance: 0.2, sd: 0.6 },
    stop: { ratio: 7.15, tolerance: 0.6, spread: 2.0 },
    ballRestitution: 0.772,
    lawnSpeedSlope: 0,
    speed: 3,
} as const;

/**
 * One Table 6 row: U, w₁, Ω₁ (%), L₁ (m), v₂, Ω₂ (%), L₂ (m), as the speed-dependent lawn design §6 quotes them; and,
 * where Gugan read the croqueted ball only once the ground had worked on it, the time from the strike (the face's first
 * contact, s) at which his read begins (`settled`).
 */
export interface GuganRoll {
    readonly name: string;
    readonly type: RollType;
    readonly U: number;
    readonly w1: number;
    readonly o1: number;
    readonly l1: number;
    readonly v2: number;
    readonly o2: number;
    readonly l2: number;
    readonly settled?: number;
    /** The face angle α at contact (rad) from vertical, Gugan's table's. */
    readonly alpha: number;
}

// Gugan 4, Table 6: https://oxfordcroquet.org/tech/gugan4/. C1F's croqueted ball is read after the ground's friction,
// Table 6 n.b. (ii): "For this very gentle stroke, the initial negative spin was rapidly overcome by the strong
// frictional torque acting during the early parts of the video record, see figure 6"; §10.2: the deceleration lasts
// "up to about 15 ms", and the spin "appears to remain constant after about 15 ms, at a rate corresponding to Ω 2 ≈
// 0.4" (gap register, C1F's croqueted ball, 2026-12-06).
const DEG = Math.PI / 180;

export const ROLLS: readonly GuganRoll[] = [
    {
        name: "C3H",
        type: "half-roll",
        U: 3.55,
        w1: 1.35,
        o1: 92,
        l1: 3.12,
        v2: 3.35,
        o2: 0,
        l2: 7.67,
        alpha: 23.5 * DEG,
    },
    { name: "C10H", type: "half-roll", U: 6.5, w1: 2.6, o1: 94, l1: 7.83, v2: 6.8, o2: -35, l2: 18.0, alpha: 25 * DEG },
    {
        name: "C1F",
        type: "full-roll",
        U: 1.2,
        w1: 0.8,
        o1: 100,
        l1: 1.21,
        v2: 0.87,
        o2: 39,
        l2: 1.21,
        settled: 0.015,
        alpha: 31 * DEG,
    },
    { name: "C3F", type: "full-roll", U: 2.71, w1: 1.61, o1: 93, l1: 3.66, v2: 2.4, o2: 0, l2: 4.39, alpha: 29 * DEG },
    { name: "C10F", type: "full-roll", U: 5.1, w1: 2.9, o1: 90, l1: 8.49, v2: 5.2, o2: -25, l2: 10.5, alpha: 33 * DEG },
    {
        name: "C25F",
        type: "full-roll",
        U: 8.01,
        w1: 4.01,
        o1: 90,
        l1: 20.27,
        v2: 7.1,
        o2: -23,
        l2: 25.1,
        alpha: 30 * DEG,
    },
    { name: "C3P", type: "pass-roll", U: 3.07, w1: 1.78, o1: 97, l1: 3.73, v2: 2.41, o2: 0, l2: 4.51, alpha: 36 * DEG },
    {
        name: "C10P",
        type: "pass-roll",
        U: 4.9,
        w1: 2.55,
        o1: 87,
        l1: 10.35,
        v2: 4.6,
        o2: -30,
        l2: 9.76,
        alpha: 34 * DEG,
    },
    {
        name: "C25P",
        type: "pass-roll",
        U: 8.85,
        w1: 4.93,
        o1: 78,
        l1: 26,
        v2: 7.44,
        o2: -29,
        l2: 30.0,
        alpha: 32 * DEG,
    },
];
