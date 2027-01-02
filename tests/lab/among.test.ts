import { describe, expect, it } from "vitest";
import { uprightsOf } from "../../src/engine/world";
import type { Hoop } from "../../src/engine/types";
import { playFrames, type FramedPlay } from "../../src/lab/frames";
import { COURT, textBook, type CourtPoint, type Place } from "../../src/lab/index";
import type { MapType } from "../../src/lab/play";

const R = COURT.ball.radius;
const HOOP = COURT.hoops.find((h) => h.id === "1") as Hoop;
const HOLD = 0.6;
/** Where the user's ball lay in the jaws of hoop 2, aimed through it (2027-01-01). */
const JAWS: Place = { x: 6.39320251756167, y: 25.5752073980035, bearing: 0.325699170066214 };
const OPEN: Place = { x: 12, y: 6, bearing: 0 };

const played = (court: Place, power: number, others: readonly CourtPoint[] = [], type: MapType = "single-ball") =>
    playFrames(type, textBook(type), power, HOLD, 10, { court, others });
/** A ball `gap` (m) short of a wire of hoop 1, hit straight at it. */
const atWire = (gap: number): FramedPlay => {
    const [{ centre }] = uprightsOf(HOOP, COURT.ballUpright);
    return played({ x: centre.x, y: centre.y - R - HOOP.uprightRadius - gap, bearing: 0 }, 0.6);
};
const laws = ({ faults }: FramedPlay): string[] => faults.map(({ law }) => law);
const went = ({ frames }: FramedPlay): number => {
    const [from, to] = [frames[0]?.lawn[0], frames.at(-1)?.lawn[0]];
    return Math.hypot((to?.along ?? NaN) - (from?.along ?? NaN), (to?.across ?? NaN) - (from?.across ?? NaN));
};

describe("a ball hit at another just in front of it", () => {
    const atBall = (gap: number, extras: { roquets?: boolean } = {}): FramedPlay =>
        playFrames("single-ball", textBook("single-ball"), 1, HOLD, 10, {
            ...{ court: OPEN, others: [{ x: OPEN.x, y: OPEN.y + 2 * R + gap }] },
            ...extras,
        });

    it("is hit twice with no fault in association croquet, for it has made a roquet (Law 29.2.4.1)", () => {
        expect(atBall(3e-3).hits).toMatchObject([{ balls: [0, 1] }]);
        expect(laws(atBall(3e-3))).toEqual([]);
    });

    it("is hit twice, a fault, in golf croquet, which has no roquet (GC Rule 11.2.4)", () => {
        expect(laws(atBall(3e-3, { roquets: false }))).toEqual(["29.1.6"]);
        // From far enough off the mallet has stopped following before the ball is met.
        expect(laws(atBall(2, { roquets: false }))).toEqual([]);
    });
});

describe("a stroke in the jaws of a hoop", () => {
    it("plays the user's, off the wire and away with no fault", () => {
        const framed = played(JAWS, 0.935);
        expect(framed.rejected).toBeNull();
        expect(framed.sample.klass).toBeNull();
        expect(framed.faults).toEqual([]);
        expect(framed.hampered).toBe(true);
        expect(framed.court?.[0]?.deeds[0]).toMatchObject({ id: "2", did: "hit" });
        // The wire is met before the mallet has done with the stroke.
        expect(framed.court?.[0]?.deeds[0]?.at).toBeLessThan(0);
        expect(went(framed)).toBeGreaterThan(3);
    });

    it("is a double hit when a soft one is straight at the wire, and is followed on from there", () => {
        const framed = played({ ...JAWS, bearing: 0 }, 0.3);
        expect(framed.sample).toMatchObject({ klass: "unlawful", reason: "29.1.6.2" });
        expect(laws(framed)).toEqual(["29.1.6"]);
        expect(framed.frames.at(-1)?.t).toBeCloseTo(framed.finish, 6);
        expect(went(framed)).toBeGreaterThan(0.3);
    });

    it("bends the wire out of its way when a harder one is, and goes through with no fault", () => {
        const framed = played({ ...JAWS, bearing: 0 }, 0.935);
        expect(framed.sample.klass).toBeNull();
        expect(laws(framed)).toEqual([]);
        expect(went(framed)).toBeGreaterThan(1.5);
    });

    it("tells a ball that went on through from partway as no running of the hoop", () => {
        const through = played({ x: HOOP.centre.x, y: HOOP.centre.y - 0.03, bearing: 0 }, 0.6);
        expect(through.court?.[0]?.deeds.map(({ did }) => did)).toEqual(["through"]);
        const ran = played({ x: HOOP.centre.x, y: HOOP.centre.y - 0.06, bearing: 0 }, 0.6);
        expect(ran.court?.[0]?.deeds.map(({ did }) => did)).toEqual(["ran"]);
    });
});

describe("a ball hit at a wire", () => {
    it.each([0.0005, 0.005])("is crushed on it from %s m", (gap) => {
        expect(atWire(gap).faults).toContainEqual({ law: "29.1.8", id: "1", ifSeen: false });
    });

    it("is hit into it from touching", () => {
        const framed = atWire(0);
        expect(framed.rejected).toBeNull();
        expect(framed.faults).toContainEqual({ law: "29.1.9", id: "1", ifSeen: false });
    });

    it("comes back to be hit twice from a little farther, with no crush", () => {
        expect(laws(atWire(0.01))).toEqual(["29.1.6"]);
    });

    it("comes back on to the mallet following it from farther still, a second hit", () => {
        const framed = atWire(0.1);
        expect(laws(framed)).toEqual(["29.1.6"]);
        expect(framed.ballReturns).toBe(false);
    });

    it("is thrown back with the mallet, which comes to rest clear of it", () => {
        const framed = atWire(0.02);
        const after = framed.frames.filter((f) => f.t > framed.impactEnd);
        expect(after.length).toBeGreaterThan(50);
        for (const { head, balls } of after) {
            expect(head.x + framed.head.length / 2).toBeLessThan((balls[0]?.x ?? NaN) - R + 0.002);
        }
    });
});

describe("a stroke with another ball close by", () => {
    it.each([0.001, 0.01])("hits one %s m ahead, which may be roqueted, with no fault", (gap) => {
        const framed = played(OPEN, 0.6, [{ x: OPEN.x, y: OPEN.y + 2 * R + gap }]);
        expect(framed.rejected).toBeNull();
        expect(framed.faults).toEqual([]);
        expect(framed.hampered).toBe(false);
        expect(framed.others[0]?.travel).toBeGreaterThan(went(framed));
        // It lies still until it is hit, and is drawn where it goes.
        expect(framed.frames[0]?.others?.[0]?.along).toBeCloseTo(2 * R + gap, 3);
        expect(framed.frames.at(-1)?.others?.[0]?.along).toBeGreaterThan(2);
    });

    it("hits two at once, evenly", () => {
        const [across, ahead] = [0.07, 0.062];
        const framed = played(OPEN, 0.6, [
            { x: OPEN.x - across, y: OPEN.y + ahead },
            { x: OPEN.x + across, y: OPEN.y + ahead },
        ]);
        const [left, right] = framed.others;
        expect(left?.travel).toBeGreaterThan(1);
        expect(right?.travel).toBeCloseTo(left?.travel as number, 2);
    });

    it("is the same stroke with one lying out of its way", () => {
        const [alone, by] = [played(OPEN, 0.6), played(OPEN, 0.6, [{ x: OPEN.x + 0.2, y: OPEN.y + 0.01 }])];
        expect(by.frames.at(-1)?.lawn).toEqual(alone.frames.at(-1)?.lawn);
        expect(by.hampered).toBe(false);
    });
});

describe("a croquet stroke at a hoop", () => {
    it("sends the croqueted ball through in the strike itself", () => {
        const framed = played({ x: HOOP.centre.x, y: HOOP.centre.y - 0.16, bearing: 0 }, 0.5, [], "drive");
        expect(framed.rejected).toBeNull();
        expect(framed.faults).toEqual([]);
        expect(framed.court?.map(({ deeds }) => deeds.map(({ did }) => did))).toEqual([["ran"], ["ran"]]);
    });
});
