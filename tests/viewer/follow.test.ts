import { describe, expect, it } from "vitest";
import type { MotionPhase, ShotEvent } from "../../src/engine/types";
import { settledAt, type Frame } from "../../src/lab/frames";
import { ballsNow, following, onLawn } from "../../src/viewer/follow";
import { project } from "../../src/viewer/scene";
import { slowly } from "../../src/viewer/time";

const PLACE = { x: 14, y: 3, bearing: 0.4 };
const ASPECT = 1.6;
const [W, H] = [ASPECT * 500, 500];

/** A ball that goes `far` (m, on and to the left) from `at` in `until` s, slowing evenly. */
interface Goes {
    readonly at: readonly [number, number];
    readonly far: readonly [number, number];
    readonly until: number;
}

const framesOf = (balls: readonly Goes[], finish: number): Frame[] =>
    Array.from({ length: Math.round(finish / 0.02) + 1 }, (_, k) => {
        const t = k * 0.02;
        const lawn = balls.map(({ at, far, until }) => {
            const gone = 1 - (1 - Math.min(1, t / until)) ** 2;
            return { along: at[0] + far[0] * gone, across: at[1] + far[1] * gone };
        });
        const point = { x: 0, z: 0 };
        return {
            t,
            head: { ...point, pitch: 0, across: 0, yaw: 0 },
            top: point,
            bottom: point,
            low: 0,
            balls: lawn.map(({ along }) => ({ x: along, z: 0.046 })),
            lawn,
            spin: lawn.map(() => 0),
            turf: 0,
            face: 0,
        };
    });

describe("the view that follows a shot", () => {
    it("goes along behind a ball on its own, which stays put in it", () => {
        const framed = { frames: framesOf([{ at: [0, 0], far: [20, 0], until: 6 }], 6), impactStart: -1 };
        const follow = following(framed, PLACE);
        const seen = [0.5, 2, 4, 6].map((t) =>
            onLawn(ballsNow(framed, t), PLACE).map((ball) => project(follow(t, ASPECT), W, H, ball)),
        );
        const [, low] = seen[0]?.[0] as [number, number];
        for (const [ball] of seen) {
            const [x, y] = ball as [number, number];
            expect(x).toBeCloseTo(W / 2, 3);
            expect(y).toBeCloseTo(low, 3);
        }
        expect(low).toBeGreaterThan(H / 2);
        expect(low).toBeLessThan(H);
        expect(follow(4, ASPECT).bearing).toBe(PLACE.bearing);
    });

    const goes: Goes[] = [
        { at: [0, 0], far: [8, -6], until: 7 },
        { at: [0.09, 0.02], far: [9, 7], until: 4 },
    ];
    const split = { frames: framesOf(goes, 7), impactStart: 0 };

    it("draws back to keep every ball still moving in sight, then closes in on the one left", () => {
        const follow = following(split, PLACE);
        for (let t = 0; t < 3.8; t += 0.1) {
            for (const ball of onLawn(ballsNow(split, t), PLACE)) {
                const [x, y] = project(follow(t, ASPECT), W, H, ball) as [number, number];
                expect(x).toBeGreaterThan(0);
                expect(x).toBeLessThan(W);
                expect(y).toBeGreaterThan(0);
                expect(y).toBeLessThan(H);
            }
        }
        const far = (t: number): number => Math.hypot(follow(t, ASPECT).back, follow(t, ASPECT).up);
        expect(far(3.7)).toBeGreaterThan(4 * far(0));
        expect(far(6.5)).toBeLessThan(far(3.7) / 2);
    });

    it("is straight down on the ball until it is hit, along the aim as it was set up", () => {
        const framed = { ...split, impactStart: 1 };
        const { bearing, back, up, pitch } = following(framed, PLACE, PLACE.bearing - 0.3)(0, ASPECT);
        expect(bearing).toBeCloseTo(PLACE.bearing - 0.3, 9);
        expect(back).toBeCloseTo(0, 9);
        expect(up).toBeLessThan(1);
        expect(pitch).toBeCloseTo(Math.PI / 2, 9);
        expect(following(framed, PLACE, PLACE.bearing - 0.3)(3, ASPECT).bearing).toBe(PLACE.bearing);
    });

    it("never jumps", () => {
        const follow = following(split, PLACE);
        let was = follow(0, ASPECT);
        for (let t = 0.01; t <= 7; t += 0.01) {
            const is = follow(t, ASPECT);
            const moved = [is.at.x - was.at.x, is.at.y - was.at.y, is.back - was.back, is.up - was.up];
            expect(Math.hypot(...moved)).toBeLessThan(0.3);
            was = is;
        }
    });
});

describe("when the striker's ball has settled", () => {
    const phase = (t: number, to: MotionPhase, ball: "blue" | "red" = "blue"): ShotEvent => ({
        kind: "phase",
        t,
        ball,
        phase: to,
    });

    it("is when it begins to roll", () => {
        const events = [phase(0, "sliding"), phase(0.3, "rolling"), phase(5, "stationary")];
        expect(settledAt(events, "blue")).toBe(0.3);
        expect(settledAt([phase(0.2, "rolling", "red")], "blue")).toBe(0);
    });

    it("waits for a meeting soon to come, as in a close rush, but not for one far off", () => {
        const rush = (at: number): ShotEvent[] => [
            phase(0, "sliding"),
            phase(0.1, "rolling"),
            phase(at, "airborne"),
            phase(at + 0.2, "sliding"),
            phase(at + 0.4, "rolling"),
        ];
        expect(settledAt(rush(0.3), "blue")).toBeCloseTo(0.7, 9);
        expect(settledAt(rush(2), "blue")).toBeCloseTo(0.1, 9);
    });
});

describe("a slow-motion replay", () => {
    it("slows for the strike and what follows it, then goes on as it was", () => {
        expect(slowly(-0.3, 0, 0.4)).toBeCloseTo(0.25, 9);
        expect(slowly(0, 0, 0.4)).toBeCloseTo(0.1, 9);
        expect(slowly(0.39, 0, 0.4)).toBeCloseTo(0.1, 9);
        expect(slowly(0.4, 0, 0.4)).toBe(1);
    });
});
