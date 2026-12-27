/**
 * The single ball with top: the arms swinging up through a ball played further forward
 * (docs/superpowers/specs/2026-12-27-mallet-topspin-design.md).
 */
import { describe, expect, it } from "vitest";
import { simulateStroke } from "../../src/engine/impact/simulateImpact";
import { dot, vec3 } from "../../src/engine/math/vec3";
import { planStroke } from "../../src/engine/swing/buildContact";
import { playFrames } from "../../src/lab/frames";
import { openWorld, textBook, topspinStart } from "../../src/lab/index";
import type { ShotStart } from "../../src/lab/jump";
import { canonicalPower, mapSetup } from "../../src/lab/play";
import { changeStep, ownShot, playOf, type Played } from "../../src/lab/setUp";

const WORLD = openWorld(10);
const START = topspinStart(WORLD);
const USUAL: ShotStart = {
    plan: textBook("single-ball"),
    extras: {},
    power: canonicalPower("single-ball", WORLD),
};

/** The ball as it leaves the mallet: its pace (m/s) and its roll, a share of rolling without slipping. */
function leaving({ plan, extras, power }: Pick<Played, "plan" | "extras" | "power">): { pace: number; roll: number } {
    const setup = mapSetup("single-ball", plan, power, {}, 0, extras);
    const { contact } = planStroke(setup, WORLD);
    const ball = simulateStroke(contact, setup.balls, WORLD, {}).result.handover[setup.striker];
    if (ball === undefined) {
        throw new Error("the striker's ball was not struck");
    }
    const { aim } = setup.stroke;
    const pace = dot(ball.velocity, vec3(Math.cos(aim), Math.sin(aim), 0));
    const turning = dot(ball.angularVelocity, vec3(-Math.sin(aim), Math.cos(aim), 0));
    return { pace, roll: (turning * WORLD.ball.radius) / pace };
}

describe("the single ball with top", () => {
    it("leaves the mallet rolling more than the usual stroke's ball, the shaft as upright", () => {
        expect(START.plan.lean).toBe(USUAL.plan.lean);
        const [top, usual] = [leaving(START), leaving(USUAL)];
        expect(usual.roll).toBeGreaterThan(0.07);
        expect(usual.roll).toBeLessThan(0.12);
        expect(top.roll).toBeGreaterThan(usual.roll + 0.04);
    });

    it("takes its top from the stance: less with the ball no further forward", () => {
        const near = leaving({ ...START, plan: { ...START.plan, feet: USUAL.plan.feet } });
        expect(leaving(START).roll).toBeGreaterThan(near.roll + 0.05);
    });

    it.each([START.power, 1.5])("clears the lawn before the ball and plays lawfully at power %f", (power) => {
        const framed = playFrames("single-ball", START.plan, power, 1, 10, START.extras);
        expect(framed.rejected).toBeNull();
        expect(framed.sample.klass).toBeNull();
        const struck = framed.frames.findIndex((frame) => frame.face > 0);
        expect(struck).toBeGreaterThan(0);
        expect(Math.min(...framed.frames.slice(0, struck).map((frame) => frame.low))).toBeGreaterThan(0);
    });

    it("keeps its feet and its arms where the controls start from it", () => {
        const own = ownShot("single-ball", START);
        const play = playOf(own, own);
        expect(play.plan.feet).toBeCloseTo(START.plan.feet, 12);
        expect(play.extras.make).toEqual(START.extras.make);
        const moved = playOf(own, changeStep(own, own, "feet", -0.05));
        expect(moved.plan.feet).toBeCloseTo(START.plan.feet - 0.05, 12);
    });
});
