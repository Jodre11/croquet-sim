import { describe, expect, it } from "vitest";
import { defaultProfile } from "../../src/engine/swing/profile";
import { DEFAULT_CROQUET_GAP, croquetGapAt } from "../../src/lab/canonical";
import type { BallState } from "../../src/engine/types";
import { mapSetup, playSample, textBook, type MapType } from "../../src/lab/index";
import { playFrames } from "../../src/lab/frames";

const DEG = Math.PI / 180;

/** Where a stroke at a split leaves its balls: each one's direction off the aim (rad, left positive) and distance (m). */
function finish(type: MapType, split: number, power = 0.8) {
    const plan = { ...textBook(type), split: split * DEG };
    const framed = playFrames(type, plan, power, defaultProfile.shape[type].holdFirmness);
    const first = framed.frames[0];
    const last = framed.frames[framed.frames.length - 1];
    const [striker, croqueted] = [0, 1].map((i) => {
        const along = (last?.lawn[i]?.along ?? NaN) - (first?.lawn[i]?.along ?? NaN);
        const across = (last?.lawn[i]?.across ?? NaN) - (first?.lawn[i]?.across ?? NaN);
        return { along, across, distance: Math.hypot(along, across) };
    }) as [Finish, Finish];
    return { klass: framed.sample.klass, striker, croqueted };
}
interface Finish {
    readonly along: number;
    readonly across: number;
    readonly distance: number;
}

describe("croquetGapAt", () => {
    it("is the default gap up to 60°, and always small enough for the striker's ball to meet the croqueted ball", () => {
        const twoR = 2 * 0.046;
        for (let split = 0; split < 90; split += 0.5) {
            const gap = croquetGapAt(split * DEG);
            if (split < 60) {
                expect(gap).toBe(DEFAULT_CROQUET_GAP);
            }
            const contact = Math.asin(((twoR + gap) * Math.sin(split * DEG)) / twoR);
            expect(contact - split * DEG).toBeLessThan(1 * DEG);
        }
    });

    it("gives way to a gap the caller sets", () => {
        const plan = { ...textBook("drive"), split: 85 * DEG };
        const reach = (gap?: number): number => {
            const { balls } = mapSetup("drive", plan, 0.8, {}, 0, gap === undefined ? {} : { gap });
            const [a, b] = Object.values(balls) as [BallState, BallState];
            return Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y);
        };
        expect(reach(0.001) - reach()).toBeCloseTo(0.001 - croquetGapAt(85 * DEG), 9);
    });
});

describe("splits against the coaches' aiming rules", () => {
    // Plummer (oxfordcroquet.com/coach/aiming): aim at the mid-point between the balls' final positions.
    it.each(["drive", "half-roll", "full-roll", "pass-roll"] as const)(
        "%s: the mid-point of the finishing places lies near the aim at 20° and 40°",
        (type) => {
            for (const split of [20, 40]) {
                const { klass, striker, croqueted } = finish(type, split);
                expect(klass).toBeNull();
                const off = Math.atan2(striker.across + croqueted.across, striker.along + croqueted.along);
                expect(Math.abs(off)).toBeLessThan(7 * DEG);
            }
        },
        120_000,
    );

    // Furse (oxfordcroquet.com/tech/furse2): in a take-off, tan²(angle into the croqueted ball) = the distances' ratio.
    it("drive: a take-off thins out smoothly to 89°, as Furse's rule has it", () => {
        let before = Infinity;
        for (const split of [60, 70, 80, 85, 88, 89]) {
            const { klass, striker, croqueted } = finish("drive", split);
            expect(klass).toBeNull();
            expect(croqueted.distance).toBeGreaterThan(0);
            expect(croqueted.distance).toBeLessThan(before);
            before = croqueted.distance;
            const into = Math.atan(Math.sqrt(croqueted.distance / striker.distance));
            expect(Math.abs(into - (90 - split) * DEG)).toBeLessThan(2.5 * DEG);
        }
    }, 120_000);

    it("every croquet stroke moves the croqueted ball in a thin take-off", () => {
        for (const type of ["drive", "stop-ac", "half-roll", "full-roll", "pass-roll"] as const) {
            const plan = { ...textBook(type), split: 85 * DEG };
            const { klass, byLawn } = playSample(type, plan, 0.8, [10], defaultProfile.shape[type].holdFirmness);
            expect(klass).toBeNull();
            expect(byLawn[10]?.ratio).toBeGreaterThan(0);
        }
    }, 120_000);
});
