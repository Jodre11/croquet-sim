/**
 * Rushes and roquets: the single-ball stroke on a ball at rest ahead, against the measured rushes in
 * docs/superpowers/probes/compare/2026-12-26-rushes.md.
 */
import { describe, expect, it } from "vitest";
import { defaultProfile } from "../../src/engine/swing/profile";
import { playFrames, type FramedPlay, type PlayedRush } from "../../src/lab/frames";
import { textBook, type MapPlan } from "../../src/lab/play";
import { RUSH_LEAST, roquetStart, rushStart } from "../../src/lab/rush";

const DEG = Math.PI / 180;
const HOLD = defaultProfile.shape["single-ball"].holdFirmness;

function rush(power: number, ahead: number, cut = 0, over: Partial<MapPlan> = {}): FramedPlay & { rush: PlayedRush } {
    const plan = { ...textBook("single-ball"), ...over };
    const framed = playFrames("single-ball", plan, power, HOLD, 10, { rush: { ahead, cut } });
    if (framed.rush === null) {
        throw new Error("the balls never met");
    }
    return { ...framed, rush: framed.rush };
}

describe("the rush", () => {
    it("sends the other ball on from its start values, the striker's ball following a little way", () => {
        const { plan, extras, power } = rushStart();
        const framed = playFrames("single-ball", plan, power, HOLD, 10, extras);
        expect(framed.sample.klass).toBeNull();
        expect(framed.rush?.travels[1]).toBeGreaterThan(3 * (framed.rush?.travels[0] ?? Infinity));
        expect(framed.rush?.direction).toBeCloseTo(0, 6);
        expect(framed.rush?.malletMeets).toBe(false);
    });

    // Dutton (2025): a 2 ft rush at a strength that sends a ball alone 14.2–14.7 m sent the other 7.8–10.0 m.
    it("sends a ball two feet ahead as far as Dutton's rig did", () => {
        const powers = [1.05, 1.1, 1.15, 1.2];
        const played = powers.map((p) => rush(p, 0.61));
        const alone = played.map((f) => f.sample.byLawn[10]?.range ?? 0);
        const k = alone.findIndex((r) => r > 14.45);
        expect(k).toBeGreaterThan(0);
        const share = (14.45 - (alone[k - 1] as number)) / ((alone[k] as number) - (alone[k - 1] as number));
        const [low, high] = [played[k - 1], played[k]].map((f) => f?.rush.travels[1] ?? 0) as [number, number];
        const rushed = low + share * (high - low);
        expect(rushed).toBeGreaterThan(7.8);
        expect(rushed).toBeLessThan(10);
    });

    it("sends the ball off towards the cut's side, pulled in from the line of centres by the balls' friction", () => {
        const left = rush(1, 0.61, 45 * DEG).rush;
        const right = rush(1, 0.61, -45 * DEG).rush;
        expect(left.direction).toBeGreaterThan(33 * DEG);
        expect(left.direction).toBeLessThan(45 * DEG);
        expect(right.direction).toBeCloseTo(-left.direction, 6);
    });

    it("pops the striker's ball off the top of the other when the mallet is leaned forward", () => {
        const flat = rush(1.3, 0.61).rush;
        const leaned = rush(1.3, 0.61, 0, { lean: 10 * DEG }).rush;
        expect(leaned.height).toBeGreaterThan(0.005);
        expect(leaned.rises[0]).toBeGreaterThan(0.1);
        expect(flat.height).toBeLessThan(0.002);
        expect(flat.rises[0]).toBeLessThan(0.02);
        expect(leaned.travels[1]).toBeLessThan(flat.travels[1]);
    });

    it("draws the other ball at rest until they meet, and both balls' hops after", () => {
        const framed = rush(1, 0.61);
        const { at, rises } = framed.rush;
        for (const f of framed.frames.filter((g) => g.t < at)) {
            expect(f.balls[1]?.x).toBeCloseTo(0.61, 4);
        }
        const most = Math.max(...framed.frames.filter((f) => f.t > at).map((f) => f.balls[1]?.z ?? 0));
        expect(Math.abs(most - framed.radius - rises[1])).toBeLessThan(2e-4);
    });

    it("rolls a long roquet's ball truly before the balls meet", () => {
        const { plan, extras, power } = roquetStart();
        const framed = playFrames("single-ball", plan, power, HOLD, 10, extras);
        expect(framed.rush?.roll).toBeCloseTo(1, 6);
        expect(framed.rush?.height).toBeCloseTo(0, 6);
    });

    it("reads no rush where the ball stops short, and refuses a ball nearer than the impact allows", () => {
        const book = textBook("single-ball");
        expect(playFrames("single-ball", book, 1, HOLD, 10, { rush: { ahead: 9, cut: 0 } }).rush).toBeNull();
        const near = { rush: { ahead: RUSH_LEAST / 2, cut: 0 } };
        expect(() => playFrames("single-ball", book, 1, HOLD, 10, near)).toThrow(RangeError);
        expect(() => playFrames("drive", textBook("drive"), 1, 1, 10, { rush: { ahead: 1, cut: 0 } })).toThrow(
            RangeError,
        );
    });
});
