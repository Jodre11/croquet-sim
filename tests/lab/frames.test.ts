import { describe, expect, it } from "vitest";
import { plannedSpeed } from "../../src/engine/swing/buildContact";
import { defaultProfile } from "../../src/engine/swing/profile";
import { IMPACT_STEP, playFrames } from "../../src/lab/frames";
import { canonicalPower, mapSetup, openWorld, playSample, textBook, type MapType } from "../../src/lab/index";
import { encodePinned } from "./pinCodec";

const FIRMNESS = 0.5;

/** The viewer's frames (side-on viewer plan Task 4; spec §1 item 2: the frame probes change no play). */
describe("playFrames", () => {
    it.each(["drive", "pass-roll"] as const)(
        "%s: the text book's sample is playSample's, its frames in time order, the impact every 0.1 ms",
        (type: MapType) => {
            const plan = textBook(type);
            const power = canonicalPower(type, openWorld(10));
            const framed = playFrames(type, plan, power, FIRMNESS);
            expect(encodePinned(framed.sample)).toBe(encodePinned(playSample(type, plan, power, [10], FIRMNESS)));
            expect(framed.rejected).toBeNull();
            const times = framed.frames.map((f) => f.t);
            expect(times.length).toBeGreaterThan(100);
            for (let i = 1; i < times.length; i++) {
                expect(times[i] as number).toBeGreaterThan(times[i - 1] as number);
            }
            expect(framed.frames.some((f) => f.face > 0)).toBe(true);
            const inside = framed.frames.filter((f) => f.t >= framed.impactStart && f.t <= framed.impactEnd);
            expect(inside.length).toBeGreaterThan(10);
            for (let i = 1; i < inside.length; i++) {
                const gap = (inside[i] as { t: number }).t - (inside[i - 1] as { t: number }).t;
                expect(gap).toBeGreaterThanOrEqual(IMPACT_STEP * (1 - 1e-6));
                expect(gap).toBeLessThan(IMPACT_STEP * 1.1);
            }
            // Both are croquet strokes: the striker's ball and the croqueted ball depart.
            expect(framed.departures.length).toBe(2);
            // The play runs on to the balls' rest: the last frame's balls lie where the sample reads them.
            const read = framed.sample.byLawn[10] as { range: number; ratio: number };
            const [first, last] = [framed.frames[0], framed.frames[framed.frames.length - 1]];
            expect(framed.finish).toBeGreaterThan(framed.strokeEnd);
            expect(last?.t).toBeCloseTo(framed.finish, 9);
            const travel = (i: number): number =>
                Math.hypot(
                    (last?.lawn[i]?.along ?? NaN) - (first?.lawn[i]?.along ?? NaN),
                    (last?.lawn[i]?.across ?? NaN) - (first?.lawn[i]?.across ?? NaN),
                );
            expect(travel(0)).toBeCloseTo(read.range, 3);
            expect(travel(1) / travel(0)).toBeCloseTo(read.ratio, 2);
        },
        120_000,
    );

    // Hands held to the ball's pace before it left the face drew a soft half roll's mallet 0.15 m back (engine 0.68.0).
    it.each([0.3, 0.5])(
        "half roll at power %d: the head follows the ball, and is never drawn back",
        (power) => {
            const framed = playFrames(
                "half-roll",
                textBook("half-roll"),
                power,
                defaultProfile.shape["half-roll"].holdFirmness,
            );
            const after = framed.frames.filter((f) => f.t >= framed.impactStart && f.t <= framed.strokeEnd);
            const start = (after[0] as { head: { x: number } }).head.x;
            let furthest = start;
            for (const { head } of after) {
                furthest = Math.max(furthest, head.x);
                expect(head.x).toBeGreaterThan(furthest - 0.002);
            }
            expect(furthest - start).toBeGreaterThan(0.05);
            expect(framed.recontacts).toHaveLength(0);
        },
        120_000,
    );

    // A graze after the strike brought the hands' whole press back, and the face rode the ball to twice its distance.
    it("half roll at a 20° split: the distance rises evenly with power, the face soon off the ball", () => {
        const plan = { ...textBook("half-roll"), split: Math.PI / 9 };
        const [low, mid, high] = [0.55, 0.6, 0.65].map((power) => {
            const framed = playFrames("half-roll", plan, power, defaultProfile.shape["half-roll"].holdFirmness);
            expect(framed.sample.klass).toBeNull();
            expect(framed.frames.filter((f) => f.face > 0).length * IMPACT_STEP).toBeLessThan(0.01);
            return framed.sample.byLawn[10]?.range ?? NaN;
        }) as [number, number, number];
        expect(mid).toBeGreaterThan(low);
        expect(high).toBeGreaterThan(mid);
        expect(mid / ((low + high) / 2)).toBeCloseTo(1, 1);
    }, 120_000);

    // Hands following the ball at its own pace struck it again after the parting (29.1.6.1).
    it("full roll at a 40° lean and a 45° split, played softly: no second hit", () => {
        const plan = { ...textBook("full-roll"), lean: (40 * Math.PI) / 180, split: Math.PI / 4 };
        const framed = playFrames("full-roll", plan, 0.15, defaultProfile.shape["full-roll"].holdFirmness);
        expect(framed.sample.klass).toBeNull();
        expect(framed.recontacts).toHaveLength(0);
    }, 120_000);

    // A check's brake is its own: read again from the ball's pace it played on, faster, and the head jumped.
    it("half roll braked hard: the head is not drawn back", () => {
        const plan = { ...textBook("half-roll"), drive: -0.9 };
        const framed = playFrames("half-roll", plan, 0.5, defaultProfile.shape["half-roll"].holdFirmness);
        const after = framed.frames.filter((f) => f.t >= framed.impactStart && f.t <= framed.strokeEnd);
        let furthest = -Infinity;
        for (const { head } of after) {
            furthest = Math.max(furthest, head.x);
            expect(head.x).toBeGreaterThan(furthest - 0.005);
        }
    }, 120_000);

    // Reading the hands at another backswing than the one played left a band of powers no swing could reach.
    it.each([25, 30, 45])("half roll at a %d° lean: every power has a swing, and more power more speed", (degrees) => {
        const plan = { ...textBook("half-roll"), lean: (degrees * Math.PI) / 180 };
        const world = openWorld(10);
        let last = 0;
        for (let i = 1; i <= 20; i++) {
            const speed = plannedSpeed(mapSetup("half-roll", plan, i / 10), world);
            expect(speed).toBeGreaterThan(last);
            last = speed;
        }
    });
});
