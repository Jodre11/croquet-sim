import { describe, expect, it } from "vitest";
import { Taps } from "../../src/viewer/taps";

/** Presses, each at `x` (px) from `from` to `to` (ms) and let go `strays` (px) off; what each release says. */
const tapped = (
    ...presses: readonly { x?: number; from: number; to: number; strays?: number; counts?: boolean }[]
): boolean[] => {
    const taps = new Taps();
    return presses.map(({ x = 100, from, to, strays = 0, counts = true }) => {
        taps.press({ x, y: 50, at: from }, counts);
        return taps.release({ x: x + strays, y: 50, at: to });
    });
};

describe("a double tap", () => {
    it("is two taps near each other, one soon after the other", () => {
        expect(tapped({ from: 0, to: 80 }, { from: 250, to: 330 })).toEqual([false, true]);
        expect(tapped({ from: 0, to: 300 }, { x: 125, from: 750, to: 1100, strays: 4 })).toEqual([false, true]);
        // A third begins another.
        expect(
            tapped({ from: 0, to: 80 }, { from: 200, to: 280 }, { from: 400, to: 480 }, { from: 600, to: 680 }),
        ).toEqual([false, true, false, true]);
    });

    it("is none too late, too far off, held, dragged, or with a ball touched", () => {
        const first = { from: 0, to: 80 };
        expect(tapped(first, { from: 700, to: 780 })).toEqual([false, false]);
        expect(tapped(first, { x: 200, from: 200, to: 280 })).toEqual([false, false]);
        expect(tapped(first, { from: 200, to: 900 })).toEqual([false, false]);
        expect(tapped(first, { from: 200, to: 280, strays: 20 })).toEqual([false, false]);
        expect(tapped(first, { from: 200, to: 280, counts: false }, { from: 400, to: 480 })).toEqual([
            false,
            false,
            false,
        ]);
        expect(tapped({ ...first, strays: 20 }, { from: 200, to: 280 })).toEqual([false, false]);
    });
});
