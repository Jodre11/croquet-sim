/**
 * The jump shot: the single-ball stroke leaned forward, against the Croquet Association's filmed jumps (Series F,
 * docs/superpowers/probes/compare/2026-12-26-jumps.md).
 */
import { describe, expect, it } from "vitest";
import { playFrames, type FramedPlay } from "../../src/lab/frames";
import { flightOf, jumpStart } from "../../src/lab/jump";
import { textBook } from "../../src/lab/play";

const DEG = Math.PI / 180;

function jump(lean: number, power: number, up: number): FramedPlay {
    const { plan, extras } = jumpStart();
    return playFrames("single-ball", { ...plan, lean: lean * DEG }, power, 1, 10, { ...extras, up });
}

const launch = (f: FramedPlay): number => {
    const d = f.departures[0] as { along: number; up: number };
    return Math.atan2(d.up, d.along) / DEG;
};

describe("the jump shot", () => {
    it("clears a ball from its start values, struck once and off the turf", () => {
        const { plan, extras, power } = jumpStart();
        const framed = playFrames("single-ball", plan, power, 1, 10, extras);
        expect(framed.sample.klass).toBeNull();
        const flight = flightOf(framed);
        expect(flight?.rise).toBeGreaterThan(0.1);
        expect(flight?.clears?.from).toBeLessThan(0.5);
        expect(flight?.clears?.to).toBeGreaterThan(0.8);
    });

    // Filmed: F8 (15–17° of lean) leaves at 11.0°, F4 (23°) at 17.5° and F3 (24°) at 19.4°.
    it.each([
        { clip: "F8", lean: 15, power: 2, up: 0.009, filmed: 11.0 },
        { clip: "F4", lean: 23, power: 2, up: 0.002, filmed: 17.5 },
        { clip: "F3", lean: 24, power: 2, up: 0.006, filmed: 19.4 },
    ])("leaves the turf within 2° of $clip's filmed angle", ({ lean, power, up, filmed }) => {
        expect(Math.abs(launch(jump(lean, power, up)) - filmed)).toBeLessThan(2);
    });

    it.each([1.2, 1.4, 1.7, 2])("lands about twice as far on as its peak at power %s", (power) => {
        const flight = flightOf(jump(24, power, 0.005));
        const ratio = (flight?.landsAt ?? 0) / (flight?.peakAt ?? 1);
        expect(ratio).toBeGreaterThan(1.8);
        expect(ratio).toBeLessThan(2.1);
    });

    it("rises with the power and with the lean", () => {
        const rise = (lean: number, power: number): number => flightOf(jump(lean, power, 0.005))?.rise ?? 0;
        expect(rise(24, 1.8)).toBeGreaterThan(rise(24, 1.4));
        expect(rise(24, 1.4)).toBeGreaterThan(rise(10, 1.4));
    });

    it("faults a second hit when the mallet is leaned too steeply (Law 29.1.6.2)", () => {
        const { sample } = jump(34, 1.2, 0.005);
        expect(sample.klass).toBe("unlawful");
        expect(sample.reason).toBe("29.1.6.2");
    });

    it("reads no jump in the upright single-ball stroke", () => {
        expect(flightOf(playFrames("single-ball", textBook("single-ball"), 1, 1))).toBeNull();
    });
});
