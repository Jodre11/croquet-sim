/** Which balls hit which (rehearsal design §4). */
import { describe, expect, it } from "vitest";
import { playFrames, type FramedPlay } from "../../src/lab/frames";
import { COURT, MATCH_START, croquetFrom, textBook, type CourtPoint, type Laid } from "../../src/lab/index";
import type { MapType } from "../../src/lab/play";
import { sayFaults, sayPlay } from "../../src/viewer/swung";

const R = COURT.ball.radius;
const NAMES = ["blue", "red", "black", "yellow"];
const FAR = MATCH_START.slice(1);
/** In the open, clear of every hoop for some way north. */
const FROM = { x: 9.6, y: 8, bearing: 0 };

const single = (place: Laid["place"], others: readonly CourtPoint[]): Laid => ({
    place,
    aim: { type: "single-ball", split: 0 },
    others,
});
const play = ({ place, aim, others = [] }: Laid, power: number): FramedPlay => {
    const type = aim.type as MapType;
    return playFrames(type, { ...textBook(type), split: aim.split }, power, 0.6, 10, { court: place, others });
};
const told = (laid: Laid, framed: FramedPlay): readonly string[] => {
    const type = laid.aim.type as MapType;
    return sayPlay({ type, plan: textBook(type), power: 0.4, firmness: 0.6, extras: {} }, framed, NAMES);
};

describe("which balls hit which", () => {
    it("has one hit in the roll, by the ball that came to it, and tells it", () => {
        const laid = single(FROM, [{ x: 9.6, y: 11 }, ...FAR.slice(1)]);
        const framed = play(laid, 0.5);
        expect(framed.hits.map(({ balls }) => balls)).toEqual([[0, 1]]);
        expect(framed.hits[0]?.at).toBeGreaterThan(0);
        expect(told(laid, framed)[0]).toMatch(/^Blue went \d\.\d m, hitting red/);
        expect(told(laid, framed)[1]).not.toMatch(/hitting blue/);
    });

    it("has one hit in the strike, before the mallet has done", () => {
        const framed = play(single(FROM, [{ x: 9.6, y: 8 + 2 * R + 0.004 }, ...FAR.slice(1)]), 0.3);
        expect(framed.hits[0]?.balls).toEqual([0, 1]);
        expect(framed.hits[0]?.at).toBeLessThan(0);
    });

    it("has them in order, and one that a ball sent on hits in its turn", () => {
        const others = [{ x: 9.6, y: 9 }, { x: 9.6, y: 10 }, FAR[2] as CourtPoint];
        const framed = play(single(FROM, others), 0.6);
        expect(framed.hits.slice(0, 2).map(({ balls }) => balls)).toEqual([
            [0, 1],
            [1, 2],
        ]);
    });

    it("leaves out a croquet stroke's two balls, but not a third that one of them hits", () => {
        const red = { x: 9.6, y: 8 };
        const from = single({ x: 9.6, y: 7, bearing: 0 }, [red, { x: 9.6, y: 9.5 }, FAR[2] as CourtPoint]);
        const laid = croquetFrom(from, 1) as Laid;
        const framed = play(laid, 0.4);
        expect(framed.hits.some(({ balls }) => balls.includes(0) && balls.includes(1))).toBe(false);
        expect(framed.hits[0]?.balls).toEqual([1, 2]);
    });

    it("leaves out one met after a ball has gone off the court", () => {
        const north = COURT.lawn.length;
        // Red lies on the boundary itself, all but off: blue is over the line beside it before it comes to yellow.
        const on = play(
            single({ x: 9.6, y: north - 3, bearing: 0 }, [{ x: 9.6, y: north - 0.5 }, ...FAR.slice(1)]),
            0.5,
        );
        expect(on.hits).toHaveLength(1);
        const gone = on.court?.[1]?.left?.at ?? Infinity;
        expect(gone).toBeLessThan(Infinity);
        expect(on.hits.every(({ at }) => at < gone)).toBe(true);
    });
});

describe("the fault of playing away from the croqueted ball (Law 29.1.13)", () => {
    it("is told in plain words, once", () => {
        const fault = { law: "29.1.13", id: null, ifSeen: false } as const;
        const framed = { faults: [fault], ballReturns: false, sample: { reason: null } } as unknown as FramedPlay;
        expect(sayFaults(framed)).toEqual(["A fault (Law 29.1.13): the croqueted ball did not move."]);
    });
});
