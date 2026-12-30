import { describe, expect, it } from "vitest";
import { COURT } from "../../src/lab/index";
import { FINE, HOLD, REPEAT, heldStep } from "../../src/viewer/fineTurn";
import { turnBy } from "../../src/viewer/scene";

/** The user, 2026-12-30: a small adjustment either way, for lining up at long range. */
describe("a small turn", () => {
    it("is finer than a drag, and no more than about 1 cm across the length of the lawn", () => {
        expect(FINE).toBeLessThan(Math.abs(turnBy(1, 900)) / 2);
        expect(FINE * COURT.lawn.length).toBeLessThan(0.0125);
    });

    it("held, goes on evenly and then faster, 5° within 5 s", () => {
        expect(heldStep(0)).toBe(FINE);
        expect(heldStep(10)).toBe(FINE);
        const turns = 1 + Math.floor((5000 - HOLD) / REPEAT);
        const far = Array.from({ length: turns }, (_, i) => heldStep(i)).reduce((a, b) => a + b);
        expect(far).toBeGreaterThan((5 * Math.PI) / 180);
    });
});
