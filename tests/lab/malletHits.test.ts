import { describe, expect, it } from "vitest";
import type { Hoop } from "../../src/engine/types";
import { uprightsOf } from "../../src/engine/world";
import { PEG } from "../../src/lab/among";
import { playFrames, type FramedPlay } from "../../src/lab/frames";
import { COURT, textBook, type CourtPoint, type Place } from "../../src/lab/index";

const R = COURT.ball.radius;
const HOOP = COURT.hoops.find((h) => h.id === "1") as Hoop;
const LEFT = uprightsOf(HOOP, COURT.ballUpright)
    .map(({ centre }) => centre)
    .reduce((a, b) => (a.x < b.x ? a : b));
/** A ball behind the hoop's left wire, `gap` (m) clear of it, and out of the way of one that runs it. */
const beside = (gap: number): CourtPoint => {
    const out = (R + HOOP.uprightRadius + gap) * Math.SQRT1_2;
    return { x: LEFT.x - out, y: LEFT.y + out };
};
/** A ball 0.2 m short of the hoop's middle: hit hard, its mallet follows through up into the crown. */
const SHORT: Place = { x: HOOP.centre.x, y: HOOP.centre.y - 0.2, bearing: 0 };
const HARD = 1.5;

const played = (court: Place, power: number, others: readonly CourtPoint[] = []): FramedPlay =>
    playFrames("single-ball", textBook("single-ball"), power, 0.6, 10, { court, others });
const shaken = ({ faults }: FramedPlay): (string | null)[] =>
    faults.filter(({ law }) => law === "29.1.10").map(({ id }) => id);
const furthest = ({ frames }: FramedPlay): number => Math.max(...frames.map(({ head }) => head.x));
const moved = ({ frames }: FramedPlay): number => {
    const [from, to] = [frames[0]?.others?.[0], frames.at(-1)?.others?.[0]];
    return Math.hypot((to?.along ?? NaN) - (from?.along ?? NaN), (to?.across ?? NaN) - (from?.across ?? NaN));
};

describe("a mallet that hits a hoop", () => {
    it("is stopped by it, which is no fault by itself, and the ball runs on as it did", () => {
        const open = played({ x: 12, y: 6, bearing: 0 }, HARD);
        const framed = played(SHORT, HARD);
        expect(open.malletMeets).toEqual([]);
        expect(framed).toMatchObject({ malletMeets: ["1"], malletEarly: [], hampered: true, faults: [] });
        expect(furthest(framed)).toBeLessThan(furthest(open) - 0.1);
        expect(framed.court?.[0]?.deeds[0]).toMatchObject({ id: "1", did: "ran" });
    });

    it("commits a fault where that moves a ball leaning on a wire", () => {
        const framed = played(SHORT, HARD, [beside(1e-5)]);
        expect(shaken(framed)).toEqual(["1"]);
        expect(moved(framed)).toBeGreaterThan(1e-4);
        expect(moved(framed)).toBeLessThan(1);
    });

    it("commits it too where the wire swings as far as one a millimetre off", () => {
        expect(shaken(played(SHORT, HARD, [beside(0.001)]))).toEqual(["1"]);
    });

    it("commits none where the ball lies out of the wire's reach", () => {
        const framed = played(SHORT, HARD, [beside(0.06)]);
        expect(framed.malletMeets).toEqual(["1"]);
        expect(shaken(framed)).toEqual([]);
        expect(moved(framed)).toBe(0);
    });

    it("does not, hit softly, and the ball leaning on the wire is let be", () => {
        const framed = played(SHORT, 0.6, [beside(1e-5)]);
        expect(framed).toMatchObject({ malletMeets: [], faults: [] });
        expect(moved(framed)).toBe(0);
    });

    it("commits the fault where the wire is between it and the ball that leans on it", () => {
        const through = played({ x: LEFT.x, y: LEFT.y + R + HOOP.uprightRadius + 1e-5, bearing: 0 }, 0.6);
        expect(through.malletEarly).toEqual(["1"]);
        expect(shaken(through)).toEqual(["1"]);
    });

    it("follows its ball into a wire that sent it aside", () => {
        const glance = played({ x: LEFT.x - 0.035, y: LEFT.y - 0.2, bearing: 0 }, 0.6);
        expect(glance).toMatchObject({ malletMeets: ["1"], faults: [] });
    });
});

describe("a mallet that hits the peg", () => {
    const { centre, radius } = COURT.peg;
    const short: Place = { x: centre.x - 0.035, y: centre.y - 0.2, bearing: 0 };
    const on = (gap: number): CourtPoint => ({ x: centre.x, y: centre.y + R + radius + gap });

    it("commits a fault only where a ball leans on it", () => {
        const leant = played(short, 1, [on(1e-5)]);
        expect(leant.malletMeets).toEqual([PEG]);
        expect(shaken(leant)).toEqual([PEG]);
        expect(shaken(played(short, 1, [on(0.01)]))).toEqual([]);
    });
});
