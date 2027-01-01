/** What a step is, and the going back by them (rehearsal design §6). */
import { describe, expect, it } from "vitest";
import { aimedAt, croquetFrom, struckBy, turnedBySome, type Laid } from "../../src/lab/index";
import { STEPS_MOST, movedFrom, withStep, type Step } from "../../src/viewer/steps";

const LIES = [
    { x: 10, y: 14 },
    { x: 15, y: 20 },
    { x: 20, y: 25 },
];
const apart: Laid = {
    place: { x: 10, y: 10, bearing: 0 },
    aim: { type: "single-ball", split: 0 },
    others: LIES,
};
const joined = croquetFrom(apart, 1) as Laid;

describe("what was done", () => {
    it("is nothing where only the aim was turned, whatever the stroke", () => {
        expect(movedFrom(apart, aimedAt(apart, 1))).toBeNull();
        expect(movedFrom(joined, aimedAt(joined, joined.place.bearing + 1.4))).toBeNull();
    });

    it("names the ball moved, by which of the four it is", () => {
        expect(movedFrom(apart, { ...apart, place: { x: 11, y: 10, bearing: 0 } })).toBe("moving blue");
        const red = struckBy(apart, 1);
        expect(movedFrom(red, { ...red, place: { ...red.place, x: 12 } })).toBe("moving red");
        expect(movedFrom(apart, joined)).toBe("moving blue");
    });

    it("names all that moved together, or only the one held where the others made room", () => {
        const both = {
            ...apart,
            place: { x: 11, y: 10, bearing: 0 },
            others: [{ x: 11, y: 14 }, ...LIES.slice(1)],
        };
        expect(movedFrom(apart, both)).toBe("moving blue and red");
        expect(movedFrom(apart, both, 1)).toBe("moving red");
        expect(movedFrom(apart, both, 3)).toBe("moving blue and red");
        const off = (p: { x: number; y: number }) => ({ ...p, x: p.x + 1 });
        expect(movedFrom(apart, { ...apart, place: { x: 11, y: 10, bearing: 0 }, others: LIES.map(off) })).toBe(
            "moving the balls",
        );
    });

    it("is a change of stroke where a ball already there is played, or joined", () => {
        expect(movedFrom(apart, struckBy(apart, 1))).toBe("changing the stroke");
        const near: Laid = { ...apart, others: [{ x: 10, y: 10.0925 }, ...LIES.slice(1)] };
        expect(movedFrom(near, croquetFrom(near, 1) as Laid)).toBe("changing the stroke");
    });

    it("leaves a small turn of a ball to be told by the one who turned it", () => {
        // Each is far less than a ball has to be moved, though many come to more.
        expect(movedFrom(joined, turnedBySome(joined, 0, 0.0003))).toBeNull();
        expect(movedFrom(joined, turnedBySome(joined, 0, 0.3))).toBe("moving blue");
    });
});

describe("the steps", () => {
    type Steps = readonly Step<number>[];
    const done = (steps: Steps, was: number, says: string | null, during: string | null = null): Steps =>
        withStep(steps, { was, says, during });

    it("go back one at a time to the start", () => {
        let steps: Steps = [];
        for (const [i, says] of ["the new lawn", "moving red", "blue's shot"].entries()) {
            steps = done(steps, i, says);
        }
        expect(steps.map(({ was }) => was)).toEqual([0, 1, 2]);
        expect(steps.map(({ says }) => says)).toEqual(["the new lawn", "moving red", "blue's shot"]);
    });

    it("have a drag as one, from where it began, told as it ended", () => {
        let steps = done([], 0, "playing red");
        for (let i = 1; i < 9; i += 1) {
            steps = done(steps, i, i < 5 ? "moving red" : "moving red and black", "drag 1");
        }
        expect(steps).toHaveLength(2);
        expect(steps[1]).toMatchObject({ was: 1, says: "moving red and black" });
        expect(done(steps, 9, "moving red", "drag 2")).toHaveLength(3);
    });

    it("have none of a drag that comes back to where it began, nor of turning the aim", () => {
        const start = done([], 0, "playing red");
        expect(done(done(start, 1, "moving red", "drag 1"), 2, null, "drag 1")).toEqual(start);
        expect(done(start, 1, null, "drag 2")).toBe(start);
        expect(done(start, 1, null)).toBe(start);
    });

    it("have two done without a drag as two, though they are told the same", () => {
        expect(done(done([], 0, "moving red"), 1, "moving red")).toHaveLength(2);
    });

    it("are kept to a number, the first going first", () => {
        let steps: Steps = [];
        for (let i = 0; i < STEPS_MOST + 5; i += 1) {
            steps = done(steps, i, "moving red");
        }
        expect(steps).toHaveLength(STEPS_MOST);
        expect(steps[0]?.was).toBe(5);
    });
});
