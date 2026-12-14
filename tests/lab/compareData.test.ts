import { describe, expect, it } from "vitest";
import { plannedSpeed } from "../../src/engine/swing/buildContact";
import { FILMED_STROKES, ROLLS, TABLE2_FACE } from "../../src/lab/filmed";
import { playFrames, turned, type Frame } from "../../src/lab/frames";
import { canonicalPower, mapSetup, openWorld, textBook } from "../../src/lab/index";
import { powerFor } from "../../src/lab/powerFor";
import * as filmedScript from "../../scripts/filmedStrokes";
import * as table6Script from "../../scripts/table6";

const DEG = Math.PI / 180;
const WORLD = openWorld(13);

/** The comparison mode plan, tasks 1–4: the data and helpers the browser needs, and the balls' spin. */
describe("the filmed strokes in src/lab (task 1)", () => {
    it("holds Table 6's face angles", () => {
        const alphas = Object.fromEntries(ROLLS.map((r) => [r.name, Math.round((r.alpha / DEG) * 1e9) / 1e9]));
        expect(alphas).toEqual({
            C3H: 23.5,
            C10H: 25,
            C1F: 31,
            C3F: 29,
            C10F: 33,
            C25F: 30,
            C3P: 36,
            C10P: 34,
            C25P: 32,
        });
    });

    it("is what the scripts re-export", () => {
        expect(filmedScript.FILMED_STROKES).toBe(FILMED_STROKES);
        expect(filmedScript.TABLE2_FACE).toBe(TABLE2_FACE);
        expect(table6Script.ROLLS).toBe(ROLLS);
        expect(table6Script.powerFor).toBe(powerFor);
    });
});

describe("powerFor (task 2)", () => {
    const speedAt = (type: Parameters<typeof powerFor>[0], plan = textBook(type), power: number): number =>
        plannedSpeed(mapSetup(type, plan, power), WORLD);

    it("meets each roll's U at the text book, C25P's beyond the pass roll's top as on the scorecard", () => {
        expect(powerFor("pass-roll", 8.85, WORLD)).toBeNull();
        for (const roll of ROLLS.filter((r) => r.name !== "C25P")) {
            const power = powerFor(roll.type, roll.U, WORLD) as number;
            expect(power).not.toBeNull();
            expect(speedAt(roll.type, undefined, power) / roll.U).toBeCloseTo(1, 9);
        }
    });

    it("meets U with the lean changed, at the changed plan's own power", () => {
        const plan = { ...textBook("half-roll"), lean: 20 * DEG };
        const power = powerFor("half-roll", 3.55, WORLD, plan) as number;
        expect(speedAt("half-roll", plan, power) / 3.55).toBeCloseTo(1, 9);
        expect(power).not.toBe(powerFor("half-roll", 3.55, WORLD));
    });

    it("finds a drive's and a single-ball stroke's power, and none far beyond the top", () => {
        expect(powerFor("drive", 2.5, WORLD)).not.toBeNull();
        expect(powerFor("single-ball", 1.68, WORLD)).not.toBeNull();
        expect(powerFor("drive", 50, WORLD)).toBeNull();
    });
});

describe("the croquet gap as a stroke extra (task 3)", () => {
    it("leaves the set-up unchanged where none is given, and places the croqueted ball at it where one is", () => {
        const plan = textBook("drive");
        expect(mapSetup("drive", plan, 1, {}, 0, {})).toEqual(mapSetup("drive", plan, 1));
        const set = mapSetup("drive", plan, 1, {}, 0, { gap: 0.006 });
        const { striker, croqueted } = set;
        const a = set.balls[striker]?.position;
        const b = set.balls[croqueted as typeof striker]?.position;
        const R = WORLD.ball.radius;
        expect(Math.hypot((b?.x ?? 0) - (a?.x ?? 0), (b?.y ?? 0) - (a?.y ?? 0)) - 2 * R).toBeCloseTo(0.006, 9);
    });
});

describe("the balls' spin in the frames (task 4)", () => {
    it("integrates rates by the trapezium rule from 0", () => {
        const frame = (t: number, spin: number[]): Frame =>
            ({ t, spin, balls: [], lawn: [], turf: 0, face: 0, low: 0 }) as unknown as Frame;
        const out = turned([frame(0, [1]), frame(1, [3]), frame(3, [3])]);
        expect(out.map((f) => f.spin[0])).toEqual([0, 2, 8]);
    });

    it("turns a driven ball forward at its rolling rate", () => {
        const framed = playFrames("drive", textBook("drive"), canonicalPower("drive", openWorld(10)), 0.5);
        const R = framed.radius;
        const first = framed.frames[0] as Frame;
        expect(first.spin.every((s) => s === 0)).toBe(true);
        // Halfway through the roll-out both balls roll: the angle's rate is the speed over R.
        const rolling = framed.frames.filter((f) => f.t > framed.strokeEnd + 0.2 && f.t < framed.finish - 0.2);
        const [a, b] = [rolling[0] as Frame, rolling[1] as Frame];
        const dt = b.t - a.t;
        for (const i of [0, 1]) {
            const v = ((b.balls[i]?.x ?? 0) - (a.balls[i]?.x ?? 0)) / dt;
            const rate = ((b.spin[i] ?? 0) - (a.spin[i] ?? 0)) / dt;
            expect(v).toBeGreaterThan(0);
            expect(rate / (v / R)).toBeCloseTo(1, 1);
        }
    }, 120_000);

    it("turns a stop shot's croqueted ball forward, far more than the striker's ball", () => {
        const framed = playFrames("stop-ac", textBook("stop-ac"), canonicalPower("stop-ac", openWorld(10)), 0.5);
        const last = framed.frames[framed.frames.length - 1] as Frame;
        expect(last.spin[1]).toBeGreaterThan(1);
        expect(Math.abs(last.spin[0] ?? NaN)).toBeLessThan((last.spin[1] ?? 0) / 2);
        expect(framed.frames.every((f) => f.spin.every(Number.isFinite))).toBe(true);
    }, 120_000);
});
