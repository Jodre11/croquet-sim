import { describe, expect, it } from "vitest";
import type { Frame, FramedPlay } from "../../src/lab/frames";
import { openWorld } from "../../src/lab/index";
import { MAP_TYPES } from "../../src/lab/play";
import { powerFor } from "../../src/lab/powerFor";
import { frameBetween } from "../../src/viewer/compare/between";
import {
    directionOf,
    faceAngleOf,
    frameAtTime,
    scaleOf,
    speedOf,
    strokeTime,
    windowWidth,
} from "../../src/viewer/compare/calibrate";
import { clockOf, filmFrame, mediaTimeOf } from "../../src/viewer/compare/clock";
import { contactTime, modelFigures, readTimes } from "../../src/viewer/compare/figures";
import { FILM, filmTimes } from "../../src/viewer/compare/film";
import { PRESETS, presetPlan } from "../../src/viewer/compare/presets";

const DEG = Math.PI / 180;

/** The comparison mode plan, tasks 6–9: calibration, the recording's clock, interpolation and the presets. */
describe("calibrate (task 6)", () => {
    it("reads the scale and the ball's centre from its edges", () => {
        const { metresPerPixel, centre } = scaleOf({ x: 100, y: 50 }, { x: 330, y: 50 }, 0.092);
        expect(metresPerPixel).toBeCloseTo(0.092 / 230, 15);
        expect(centre).toEqual({ x: 215, y: 50 });
        expect(windowWidth(640, metresPerPixel)).toBeCloseTo(0.256, 12);
    });

    it("reads the direction, the face angle and the mallet speed, mirrored or not", () => {
        expect(directionOf({ x: 90, y: 40 }, { x: 215, y: 50 })).toBe(1);
        expect(directionOf({ x: 340, y: 40 }, { x: 215, y: 50 })).toBe(-1);
        // A face 100 px tall, its top 100·tan 30° px ahead of its foot.
        const lead = 100 * Math.tan(30 * DEG);
        expect(faceAngleOf({ x: 50 + lead, y: 0 }, { x: 50, y: 100 }, 1)).toBeCloseTo(30 * DEG, 12);
        expect(faceAngleOf({ x: 50, y: 100 }, { x: 50 - lead, y: 0 }, -1)).toBeCloseTo(30 * DEG, 12);
        // 2.5 m/s at 0.4 mm/px and 8,000 fps: 0.78125 px a frame, 7.8125 px over ten frames.
        const marks = { a: { x: 10, y: 0 }, b: { x: 17.8125, y: 0 }, frameA: 30, frameB: 40 };
        expect(speedOf(marks, 43, 8000, 4e-4, 1)).toBeCloseTo(2.5, 12);
        const mirrored = { ...marks, a: { x: 17.8125, y: 0 }, b: { x: 10, y: 0 } };
        expect(speedOf(mirrored, 43, 8000, 4e-4, -1)).toBeCloseTo(2.5, 12);
    });

    it("maps film frames to stroke time and back", () => {
        expect(strokeTime(56, 43, 8000)).toBeCloseTo(13 / 8000, 15);
        expect(frameAtTime(strokeTime(218, 43, 8000), 43, 8000)).toBeCloseTo(218, 9);
    });

    it("rejects degenerate and out-of-order marks", () => {
        const p = { x: 1, y: 1 };
        expect(() => scaleOf(p, p, 0.092)).toThrow(/same point/);
        expect(() => faceAngleOf(p, p, 1)).toThrow(/same point/);
        expect(() => directionOf({ x: 5, y: 0 }, { x: 5, y: 9 })).toThrow(/level/);
        const marks = { a: { x: 0, y: 0 }, b: { x: 5, y: 0 }, frameA: 40, frameB: 30 };
        expect(() => speedOf(marks, 43, 8000, 4e-4, 1)).toThrow(/after the first/);
        expect(() => speedOf({ ...marks, frameA: 30, frameB: 50 }, 43, 8000, 4e-4, 1)).toThrow(/before contact/);
    });
});

describe("the counter's clock (decision 3, amended 2026-12-15)", () => {
    // A made-up clip showing 80 film frames a second (Series C's stream shows 25).
    const at = (time: number): number => 30 + 80 * (time - 4);

    it("fits film frames to recording time through two counter readings", () => {
        const clock = clockOf([
            { time: 4, frame: at(4) },
            { time: 7.5, frame: at(7.5) },
        ]);
        expect(clock.rate).toBeCloseTo(80, 12);
        expect(filmFrame(4.16, clock)).toBeCloseTo(42.8, 9);
        expect(clock.residual).toBeCloseTo(0, 9);
        for (const frame of [0, 43, 56.4, 320]) {
            expect(filmFrame(mediaTimeOf(frame, clock), clock)).toBeCloseTo(frame, 9);
        }
    });

    it("takes more readings by least squares and reports their largest miss", () => {
        const clock = clockOf([
            { time: 4, frame: 30 },
            { time: 5, frame: 111 },
            { time: 6, frame: 190 },
        ]);
        expect(clock.rate).toBeCloseTo(80, 12);
        expect(clock.residual).toBeCloseTo(2 / 3, 9);
    });

    it("rejects too few, simultaneous or falling readings", () => {
        expect(() => clockOf([{ time: 1, frame: 43 }])).toThrow(/two frames/);
        expect(() =>
            clockOf([
                { time: 1, frame: 43 },
                { time: 1, frame: 56 },
            ]),
        ).toThrow(/different frames/);
        expect(() =>
            clockOf([
                { time: 1, frame: 56 },
                { time: 2, frame: 43 },
            ]),
        ).toThrow(/rise/);
    });
});

describe("frameBetween (task 8)", () => {
    const frame = (t: number, x: number): Frame =>
        ({
            t,
            head: { x, z: 2 * x, pitch: x / 10, across: 3 * x, yaw: x / 5 },
            top: { x, z: x },
            bottom: { x, z: x },
            low: x,
            balls: [{ x, z: 0 }],
            lawn: [{ along: x, across: 0 }],
            spin: [x],
            turf: x,
            face: x,
        }) as Frame;
    const frames = [frame(0, 0), frame(0.002, 1), frame(0.004, 3)];

    it("is a frame at its own time, the mean halfway, and the ends outside", () => {
        expect(frameBetween(frames, 0.002)).toEqual(frames[1]);
        const half = frameBetween(frames, 0.003) as Frame;
        expect(half.head.x).toBeCloseTo(2, 12);
        expect(half.balls[0]?.x).toBeCloseTo(2, 12);
        expect(half.spin[0]).toBeCloseTo(2, 12);
        expect(half.head.pitch).toBeCloseTo(0.2, 12);
        expect(frameBetween(frames, -1)).toBe(frames[0]);
        expect(frameBetween(frames, 1)).toBe(frames[2]);
        expect(frameBetween([], 0)).toBeNull();
    });
});

describe("the presets (task 9)", () => {
    it("covers every filmed stroke, each a map type", () => {
        expect(PRESETS.length).toBe(23);
        expect(new Set(PRESETS.map((p) => p.name)).size).toBe(23);
        for (const p of PRESETS) {
            expect(MAP_TYPES).toContain(p.type);
        }
    });

    it("sets C3H's lean and C1D's gap", () => {
        const c3h = PRESETS.find((p) => p.name === "C3H");
        const c1d = PRESETS.find((p) => p.name === "C1D");
        expect(presetPlan(c3h as (typeof PRESETS)[number]).plan.lean).toBeCloseTo(23.5 * DEG, 12);
        expect(presetPlan(c1d as (typeof PRESETS)[number]).extras).toEqual({ gap: 0.001 });
    });

    it("finds a power for every preset's U at its plan (C25P's within reach at its own 32° lean)", () => {
        const world = openWorld(13);
        const unreached = PRESETS.filter((p) => {
            const { plan, extras } = presetPlan(p);
            return powerFor(p.type, p.U, world, plan, extras) === null;
        }).map((p) => p.name);
        expect(unreached).toEqual([]);
    }, 120_000);
});

describe("the figures at stated times (decision 9, amended 2026-12-23)", () => {
    // Contact at 0.05 s; the croqueted ball slows steadily, 4 m/s at contact and 100 m/s² of drag, turning backward.
    const START = 0.05;
    const R = 0.046;
    const frameAt = (ms: number, balls: number): Frame => {
        const s = ms / 1000;
        return {
            t: START + s,
            balls: [
                { x: 1.5 * s, z: 0 },
                { x: 4 * s - 50 * s * s, z: 0 },
            ].slice(0, balls),
            head: { x: 0, z: 0, pitch: 0, across: 0, yaw: 0 },
            top: { x: 0, z: 0 },
            bottom: { x: 0, z: 0 },
            low: 0,
            lawn: [],
            spin: [(1.5 / R) * s, -10 * s].slice(0, balls),
            turf: 0,
            face: ms > 0 && ms < 2 ? 100 : 0,
        };
    };
    // The impact phase starts 10 ms before the face meets the ball and ends 90 ms after, as in a full roll.
    const play = (balls: number): FramedPlay =>
        ({
            frames: Array.from({ length: 1101 }, (_, k) => frameAt((k - 100) / 10, balls)),
            radius: R,
            impactStart: START - 0.01,
            impactEnd: START + 0.09,
        }) as unknown as FramedPlay;

    it("times contact from the face's first touch, not the impact phase's start", () => {
        expect(contactTime(play(2))).toBeCloseTo(START, 12);
        expect(contactTime({ ...play(2), frames: [] })).toBeCloseTo(START - 0.01, 12);
    });

    it("reads each ball over its own time after contact, not at the impact's end", () => {
        const f = modelFigures(play(2), readTimes("full-roll"));
        expect(f.w1).toBeCloseTo(1.5, 6);
        expect(f.o1).toBeCloseTo(100, 4);
        // The mean speed over a span is the speed at its middle: 4.25 ms and 11 ms.
        expect(f.v2Early).toBeCloseTo(4 - 0.425, 3);
        expect(f.v2Late).toBeCloseTo(4 - 1.1, 3);
        expect(f.o2).toBeCloseTo(((-10 * R) / 2.9) * 100, 1);
    });

    it("has no croqueted ball's figures in a single-ball stroke, and none at all without frames", () => {
        const single = modelFigures(play(1), readTimes("single-ball"));
        expect(single.w1).toBeCloseTo(1.5, 6);
        expect([single.v2Early, single.v2Late, single.o2]).toEqual([null, null, null]);
        const none = modelFigures({ ...play(2), frames: [] }, readTimes("drive"));
        expect(Object.values(none)).toEqual([null, null, null, null, null]);
    });

    it("holds the film's figures for Series C's 15 strokes, each a preset, and shortens Ω₂'s time for two", () => {
        const names = Object.keys(FILM);
        expect(names.length).toBe(15);
        for (const name of names) expect(PRESETS.map((p) => p.name)).toContain(name);
        expect(filmTimes("half-roll", "C10H").spin).toEqual([1.7, 4.5]);
        expect(filmTimes("full-roll", "C25F").spin).toEqual([3, 7.5]);
        expect(filmTimes("half-roll", "C3H")).toEqual(readTimes("half-roll"));
    });
});
