/** What is to be heard of a shot (knock sounds design §2). */
import { describe, expect, it } from "vitest";
import { playFrames, type FramedPlay, type Knock } from "../../src/lab/frames";
import { COURT, MATCH_START, croquetFrom, textBook, type CourtPoint, type Laid } from "../../src/lab/index";
import type { MapType } from "../../src/lab/play";

const R = COURT.ball.radius;
const FAR = MATCH_START.slice(1);
const single = (place: Laid["place"], others: readonly CourtPoint[] = FAR): Laid => ({
    place,
    aim: { type: "single-ball", split: 0 },
    others,
});
const play = ({ place, aim, others = [] }: Laid, power: number): FramedPlay => {
    const type = aim.type as MapType;
    return playFrames(type, { ...textBook(type), split: aim.split }, power, 0.6, 10, { court: place, others });
};
const kinds = (knocks: readonly Knock[]): string[] => knocks.map(({ kind }) => kind);

describe("the knocks of a shot", () => {
    it("has the strike as the ball is hit, faster for a harder one", () => {
        const [soft, hard] = [0.2, 0.8].map((power) => play(single({ x: 9.6, y: 8, bearing: 0 }), power));
        const [a, b] = [soft?.knocks[0], hard?.knocks[0]];
        expect(a?.kind).toBe("mallet");
        expect(a?.t).toBeCloseTo(soft?.impactStart ?? NaN, 3);
        expect(a?.at.along).toBeCloseTo(0, 2);
        expect(b?.speed).toBeGreaterThan(1.5 * (a?.speed ?? Infinity));
    });

    it("has a roquet where and when the balls meet", () => {
        const framed = play(single({ x: 9.6, y: 8, bearing: 0 }, [{ x: 9.6, y: 11 }, ...FAR.slice(1)]), 0.5);
        const roquet = framed.knocks.find(({ kind }) => kind === "ball");
        expect(roquet?.at.along).toBeCloseTo(3 - R, 2);
        expect(roquet?.t).toBeCloseTo(framed.impactEnd + (framed.hits[0]?.at ?? NaN), 6);
        expect(roquet?.speed).toBeGreaterThan(1);
        expect(roquet?.speed).toBeLessThan(framed.departures[0]?.along ?? 0);
    });

    it("has a croquet stroke's balls within a few thousandths of a second of the mallet", () => {
        const laid = croquetFrom(single({ x: 9.6, y: 7, bearing: 0 }, [{ x: 9.6, y: 8 }, ...FAR.slice(1)]), 1) as Laid;
        const { knocks, impactStart } = play(laid, 0.4);
        const first = knocks.filter(({ t }) => t < impactStart + 0.002);
        expect(kinds(first)).toContain("mallet");
        expect(kinds(first)).toContain("ball");
    });

    it("has a ball's hit on the peg, and on a hoop's wires whether it meets them in the strike or after", () => {
        const { x, y } = COURT.peg.centre;
        expect(kinds(play(single({ x, y: y - 3, bearing: 0 }), 0.4).knocks)).toContain("peg");
        const hoop = COURT.hoops[0]?.centre as CourtPoint;
        for (const back of [0.11, 1.5]) {
            const met = play(single({ x: hoop.x + 0.045, y: hoop.y - back, bearing: 0 }), 0.3).knocks;
            expect(kinds(met)).toContain("hoop");
            expect(met.every((knock, i) => knock.speed > 0 && knock.t >= (met[i - 1]?.t ?? -Infinity))).toBe(true);
        }
    });
});
