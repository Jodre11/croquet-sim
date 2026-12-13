import { describe, expect, it } from "vitest";
import { playFrames } from "../../src/lab/frames";
import { mapSetup, textBook } from "../../src/lab/play";

describe("StrokeExtras (hands-from-lean plan Task 1)", () => {
    const plan = textBook("half-roll");

    it("leaves the set-up untouched when none are given", () => {
        expect(mapSetup("half-roll", plan, 1, {}, 0, {})).toEqual(mapSetup("half-roll", plan, 1));
    });

    it("writes the grips' tensions and the follow-through into the stroke", () => {
        const setup = mapSetup("half-roll", plan, 1, {}, 0, { gripTension: 0.5, bottomGrip: 0.4, followThrough: 0.05 });
        expect(setup.stroke.grip?.gripTension).toBe(0.5);
        expect(setup.stroke.grip?.bottomGrip).toBe(0.4);
        expect(setup.stroke.followThrough).toBe(0.05);
    });

    it("changes a play's follow-through only after the impact", { timeout: 120_000 }, () => {
        // The pass roll (was the half roll): the carry starts at the push's end, and since the half roll's arms swing
        // (2026-12-13) its 25 mm push ends inside the impact, at 16 ms of 23 ms; the pass roll's ends after it.
        const roll = textBook("pass-roll");
        const base = playFrames("pass-roll", roll, 1, 0.1);
        const short = playFrames("pass-roll", roll, 1, 0.1, 10, { followThrough: 0 });
        const before = (frames: typeof base.frames) => frames.filter((f) => f.t <= base.impactEnd);
        expect(before(short.frames)).toEqual(before(base.frames));
        expect(short.strokeEnd).not.toBe(base.strokeEnd);
    });
});
