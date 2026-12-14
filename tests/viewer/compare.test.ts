import { describe, expect, it } from "vitest";
import type { Frame } from "../../src/lab/frames";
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
import { filmFrame, frameStep, framesBetween, mediaTimeOf } from "../../src/viewer/compare/clock";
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

describe("the recording's clock (task 7)", () => {
    const rates = { capture: 8000, video: 25, speed: 0.25 };

    it("steps 0.16 s of recording per film frame for a 25 fps video recorded at 0.25×", () => {
        expect(frameStep(rates)).toBeCloseTo(0.16, 12);
        expect(filmFrame(2 + 13 * 0.16, 2, rates)).toBeCloseTo(13, 12);
        expect(framesBetween(3, 3 + 13 * 0.16, rates)).toBeCloseTo(13, 12);
    });

    it("round-trips", () => {
        for (const frame of [0, 1, 43.5, 320]) {
            expect(filmFrame(mediaTimeOf(frame, 7.25, rates), 7.25, rates)).toBeCloseTo(frame, 12);
        }
    });

    it("rejects rates of zero or below", () => {
        expect(() => frameStep({ ...rates, speed: 0 })).toThrow(/speed/);
        expect(() => filmFrame(1, 0, { ...rates, video: -25 })).toThrow(/video/);
    });
});

describe("frameBetween (task 8)", () => {
    const frame = (t: number, x: number): Frame =>
        ({
            t,
            head: { x, z: 2 * x, pitch: x / 10 },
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
