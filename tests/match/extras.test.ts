/** The extra strokes of a handicap game (Rules 20.2 and 20.3, and Appendix 3). */
import { describe, expect, it } from "vitest";
import { extrasFor } from "../../src/match/extras";

describe("one against one", () => {
    it.each([
        [1, 1, 1, 1],
        [2, 1, 2, 3],
        [9, 5, 9, 13],
        [14, 8, 14, 20],
        [26, 14, 26, 38],
    ])("a difference of %i is %i, %i or %i strokes in 7, 13 or 19 points", (off, seven, thirteen, nineteen) => {
        const strokes = ([7, 13, 19] as const).map((length) => extrasFor([[off - 6], [-6]], length));
        expect(strokes).toEqual([
            [[seven], [0]],
            [[thirteen], [0]],
            [[nineteen], [0]],
        ]);
    });

    it("has them for the weaker, and none for equals", () => {
        expect(extrasFor([[3], [8]], 13)).toEqual([[0], [5]]);
        expect(extrasFor([[8], [8]], 7)).toEqual([[0], [0]]);
    });
});

describe("two against two", () => {
    it.each([
        // The half difference, by twice itself.
        [1, 0, 1, 1],
        [4, 1, 2, 3],
        [13, 4, 7, 10],
        [26, 7, 13, 19],
    ])("a difference of %i is %i, %i or %i strokes in 7, 13 or 19 points", (off, seven, thirteen, nineteen) => {
        // All but one are of -6, so that only the strongest and the weaker of the other side differ.
        const sides = [
            [-6, -6],
            [off - 6, -6],
        ] as const;
        expect(([7, 13, 19] as const).map((length) => extrasFor(sides, length)[1])).toEqual([
            [seven, 0],
            [thirteen, 0],
            [nineteen, 0],
        ]);
    });

    it("sets the strongest against the weaker of the other side, and the two left against each other", () => {
        // 0 against 10, and 6 against 4: one of each side has them.
        const strokes = extrasFor(
            [
                [6, 0],
                [4, 10],
            ],
            13,
        );
        expect(strokes).toEqual([
            [1, 0],
            [0, 5],
        ]);
    });

    it("takes half off the stronger of two partners whose halves are both odd", () => {
        // 0 against 9 is 4.5, and 2 against 7 is 2.5: 5, and 2 in place of 3.
        expect(
            extrasFor(
                [
                    [0, 2],
                    [7, 9],
                ],
                13,
            ),
        ).toEqual([
            [0, 0],
            [2, 5],
        ]);
        // Only one of the halves is odd.
        expect(
            extrasFor(
                [
                    [0, 2],
                    [8, 9],
                ],
                13,
            )[1],
        ).toEqual([3, 5]);
    });
});

describe("one against two", () => {
    it("has both players' strokes, as two of one handicap", () => {
        expect(extrasFor([[10], [2, 6]], 13)).toEqual([[6], [0, 0]]);
        expect(extrasFor([[2], [6, 10]], 13)).toEqual([[0], [2, 4]]);
    });
});
