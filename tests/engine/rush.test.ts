import { describe, expect, it } from "vitest";
import { vec3, ZERO, type Vec3 } from "../../src/engine/math/vec3";
import { simulateFreeMotion } from "../../src/engine/simulate";
import type { BallId, BallState, ShotResult, World } from "../../src/engine/types";
import { openWorld } from "../../src/lab/lawn";
import { softCollision } from "./support/softCollision";

const WORLD = openWorld(10);
const R = WORLD.ball.radius;
const AT = vec3(WORLD.lawn.width / 2, WORLD.lawn.length / 2, R);

/** A ball rolling along +x at `speed` (m/s) into a still one, the line of centres `cut` (rad) off its path. */
function roquet(world: World, speed: number, cut = 0, roll = 1): ShotResult {
    const blue = {
        position: vec3(AT.x - 2 * R * Math.cos(cut), AT.y - 2 * R * Math.sin(cut), R),
        velocity: vec3(speed, 0, 0),
        angularVelocity: vec3(0, (roll * speed) / R, 0),
    };
    return simulateFreeMotion({ blue, red: { position: AT, velocity: ZERO, angularVelocity: ZERO } }, world);
}

/** How far (m) `ball` first hops: from the upward speed it first leaves the turf at. */
function hop(result: ShotResult, ball: BallId): number {
    const up = result.segments[ball]?.map((s) => s.start.velocity.z).find((v) => v > 0) ?? 0;
    return (up * up) / (2 * WORLD.gravity);
}

/** The speed (m/s) at which `s` will roll once its sliding is over, which the sliding itself does not change. */
const settled = (s: BallState): number => (5 * s.velocity.x + 2 * R * s.angularVelocity.y) / 7;

const travel = (result: ShotResult, ball: BallId, from: Vec3): number => {
    const p = result.rest[ball] as Vec3;
    return Math.hypot(p.x - from.x, p.y - from.y);
};

describe("a rolling ball's roquet", () => {
    it.each([2, 4, 6])("hops both balls as the soft contact does at %d m/s", (speed) => {
        const soft = softCollision(WORLD, AT, speed, 1);
        const result = roquet(WORLD, speed);
        expect(Math.abs(hop(result, "blue") - soft[0].rise)).toBeLessThan(0.001);
        expect(Math.abs(hop(result, "red") - soft[1].rise)).toBeLessThan(0.001);
        // The struck ball leaves the turf with the speed it will settle to rolling at, whenever that is read.
        const off = result.segments.red?.find((r) => r.start.velocity.z > 0)?.start;
        expect(off).toBeDefined();
        expect(Math.abs(settled(off as BallState) / settled(soft[1].state) - 1)).toBeLessThan(0.02);
    });

    // Neil Hardie, "Replacing Balls after Collisions" (2017): Dawson Internationals rolled down a ramp, whose
    // restitution Gugan 5 gives as 0.772. d is the distance (m) the ball rolls alone; other/striker is the split of
    // the two distances after a full hit, and the multiplier a in d = a·other + striker.
    it("sends the two balls as far apart as Hardie's ramp did after a full hit", () => {
        const world = { ...WORLD, ballBall: { ...WORLD.ballBall, restitution: 0.772 } };
        const speed = 2.32;
        const alone = simulateFreeMotion(
            { blue: { position: AT, velocity: vec3(speed, 0, 0), angularVelocity: vec3(0, speed / R, 0) } },
            world,
        );
        const d = travel(alone, "blue", AT);
        const result = roquet(world, speed);
        const striker = travel(result, "blue", vec3(AT.x - 2 * R, AT.y, R));
        const other = travel(result, "red", AT);
        // His two full hits: 3.97 and 4.05, with multipliers 2.61 and 2.70.
        expect(other / striker).toBeGreaterThan(3.4);
        expect(other / striker).toBeLessThan(4.6);
        expect((d - striker) / other).toBeGreaterThan(2.3);
        expect((d - striker) / other).toBeLessThan(2.9);
    });
});
