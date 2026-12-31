import { describe, expect, it } from "vitest";
import { AC_FIRST, COURT, MATCH_START, aimedFrom, onCourt, type CourtPoint, type Laid } from "../../src/lab/index";
import { ownShot } from "../../src/lab/setUp";
import { Cast, DRAWN, HIGHEST, KNEE, LEVER } from "../../src/viewer/cast";
import { inWay } from "../../src/viewer/inWay";
import { shotOf } from "../../src/viewer/shots";

const own = ownShot("single-ball", shotOf("single-ball").start(10));
const laidAt = (x: number, y: number, bearing: number, others: readonly CourtPoint[] = []): Laid => {
    const place = { x, y, bearing };
    return { place, aim: aimedFrom(own.aim, place), others };
};
const HOOP = (COURT.hoops[0] as (typeof COURT.hoops)[number]).centre;
/** Clear of every hoop and the peg. */
const OPEN = { x: 14, y: 5, bearing: 0.7 };
/** `laid` on the open lawn with a ball `behind` (m) the striker's and `aside` to its left. */
const ballBehind = (behind: number, aside = 0): Laid =>
    laidAt(OPEN.x, OPEN.y, OPEN.bearing, [onCourt(OPEN, { along: -behind, across: aside })]);

describe("what is in the way of a backswing", () => {
    it("is nothing on the open lawn, nor at the start of a match", () => {
        expect(inWay(laidAt(OPEN.x, OPEN.y, OPEN.bearing))).toBeNull();
        expect(inWay(laidAt(AC_FIRST.x, AC_FIRST.y, 0, MATCH_START.slice(1)))).toBeNull();
        // Nor what is ahead.
        expect(inWay(laidAt(HOOP.x, HOOP.y - 0.3, 0))).toBeNull();
    });

    it("is a ball behind, the nearer the sooner, and not one well to the side", () => {
        const [near, far] = [inWay(ballBehind(0.45)), inWay(ballBehind(0.6))];
        expect(near?.name).toBe("the red ball");
        expect(near?.back).toBeGreaterThan(DRAWN);
        expect(near?.back ?? NaN).toBeLessThan(far?.back ?? HIGHEST);
        expect(inWay(ballBehind(0.4, 0.2))).toBeNull();
        // The head is over one far enough back by the time it gets there.
        expect(inWay(ballBehind(0.95))).toBeNull();
        // One all but touching the mallet leaves no room at all.
        expect(inWay(ballBehind(0.33))?.back).toBeLessThan(DRAWN);
    });

    it("is a hoop just run, by its wire or, between them, by the shaft at its crown", () => {
        const wire = inWay(laidAt(HOOP.x + 0.04, HOOP.y + 0.5, 0));
        const between = inWay(laidAt(HOOP.x, HOOP.y + 0.5, 0));
        expect(wire?.name).toBe("hoop 1");
        expect(between?.name).toBe("hoop 1");
        expect(between?.back).toBeGreaterThan(wire?.back ?? Infinity);
        expect(between?.back).toBeLessThan(KNEE);
    });

    it("is the peg", () => {
        const { x, y } = COURT.peg.centre;
        expect(inWay(laidAt(x, y + 0.5, 0))?.name).toBe("the peg");
        expect(inWay(laidAt(x, y - 0.5, 0))).toBeNull();
    });
});

describe("a mallet with something in its way", () => {
    it("goes no further back, held or let go, and hits from there", () => {
        const room = 0.3;
        const cast = new Cast(240);
        cast.room = room;
        cast.lower(true, 0);
        cast.press({ x: 0, y: 0, at: 500 });
        for (let i = 1; i <= 50; i++) {
            cast.move({ x: 0, y: 4 * i, at: 500 + 8 * i });
        }
        expect(cast.turn.along).toBeCloseTo(-room, 9);
        cast.release({ at: 1000 });
        cast.advance(2500);
        expect(cast.hit?.reach).toBeCloseTo(room, 9);
        expect(cast.hit?.speed).toBeCloseTo(Math.sqrt(2 * 9.81 * LEVER * (1 - Math.cos(room))), 1);
    });
});
