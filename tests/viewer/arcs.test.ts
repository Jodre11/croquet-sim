import { describe, expect, it } from "vitest";
import { COURT, type Laid } from "../../src/lab/index";
import { playSample, textBook } from "../../src/lab/play";
import { REACH, arcsOf } from "../../src/viewer/arcs";

const MIDDLE = { x: COURT.lawn.width / 2, y: COURT.lawn.length / 2, bearing: 0 };
const single = (place: Laid["place"]): Laid => ({ place, aim: { type: "single-ball", split: 0 } });

describe("the strength arcs", () => {
    it("are as far as the engine sends the ball, on every lawn", () => {
        const lawns = Object.keys(REACH).map(Number);
        [1, 1.5, 2].forEach((strength, i) => {
            const { byLawn } = playSample("single-ball", textBook("single-ball"), strength, lawns, "preset");
            for (const lawn of lawns) {
                expect(REACH[lawn]?.[i]).toBeCloseTo(byLawn[lawn]?.range ?? NaN, 1);
            }
        });
    }, 60_000);

    it("go all round the ball at one distance, whichever way it is aimed", () => {
        const [one] = arcsOf(single(MIDDLE), 10);
        expect([one?.says, one?.short]).toEqual(["Strength 1", "1"]);
        expect(one?.runs).toHaveLength(1);
        for (const p of one?.runs[0] ?? []) {
            expect(Math.hypot(p.x - MIDDLE.x, p.y - MIDDLE.y)).toBeCloseTo(7.54, 9);
        }
        const [turned] = arcsOf(single({ ...MIDDLE, bearing: 2 }), 10);
        expect(turned?.runs).toEqual(one?.runs);
    });

    it("stop at the boundary, and are left out where none of them is on the lawn", () => {
        const corner = arcsOf(single({ x: 1, y: 1, bearing: Math.PI / 4 }), 10);
        expect(corner.map(({ says }) => says)).toEqual(["Strength 1", "Strength 1½", "Strength 2"]);
        expect(corner.map(({ tint }) => tint)).toEqual([0, 1, 2]);
        for (const { runs, labels } of corner) {
            expect(runs).toHaveLength(1);
            for (const { x, y } of [...runs.flat(), ...labels]) {
                expect(x).toBeGreaterThanOrEqual(0);
                expect(x).toBeLessThanOrEqual(COURT.lawn.width);
                expect(y).toBeGreaterThanOrEqual(0);
                expect(y).toBeLessThanOrEqual(COURT.lawn.length);
            }
        }
        expect(arcsOf(single(MIDDLE), 10)).toHaveLength(1);
    });

    it("are not drawn for a croquet stroke, whose two balls go different ways", () => {
        expect(arcsOf({ place: MIDDLE, aim: { type: "drive", split: 0 } }, 10)).toEqual([]);
    });
});
