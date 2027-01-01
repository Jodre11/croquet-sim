import { describe, expect, it } from "vitest";
import { lawFromContactTime } from "../../../src/engine/impact/contactLaw";
import { integrate, type ImpactSetup } from "../../../src/engine/impact/integrate";
import { simulateImpact } from "../../../src/engine/impact/simulateImpact";
import type { ImpactRun } from "../../../src/engine/impact/types";
import { length, sub, vec3, type Vec3 } from "../../../src/engine/math/vec3";
import { playPassage, startPassage, type Passage } from "../../../src/engine/movingHoop";
import { simulateFreeMotion } from "../../../src/engine/simulate";
import type { BallState, Cylinder, Hoop, World } from "../../../src/engine/types";
import { defaultWorld, uprightsOf } from "../../../src/engine/world";
import { kineticEnergy } from "../support/energy";
import { freeBall, isolated, strike } from "../support/impact";

const COURT = defaultWorld(10);
const HOOP = COURT.hoops[0] as Hoop;
const RIGID: Hoop = { ...HOOP, make: undefined } as unknown as Hoop;
const R = COURT.ball.radius;
const REACH = R + HOOP.uprightRadius;
const [A] = uprightsOf(HOOP, COURT.ballUpright) as readonly [Cylinder, Cylinder];
const WORLD: World = { ...COURT, hoops: [HOOP] };

/** A strike with no mallet near and nothing under the balls: `balls` among the wires of `hoop`. */
function among(hoop: Hoop, balls: ImpactSetup["balls"]): ImpactSetup {
    const { restitution, friction } = COURT.ballUpright;
    return isolated({
        ball: COURT.ball,
        balls,
        obstacles: uprightsOf(hoop, COURT.ballUpright).map(({ id, centre, radius }, i) => ({
            id,
            centre,
            radius,
            law: lawFromContactTime(COURT.ball.mass, restitution, hoop.contactTime, friction),
            ...(hoop.make === undefined ? {} : { wire: { hoop, side: i === 0 ? (1 as const) : (-1 as const) } }),
        })),
    });
}

/** A ball a hair short of the first wire, `aside` (m) of its middle, going at it at `speed`. */
const at = (aside: number, speed: number): { position: Vec3; velocity: Vec3 } => ({
    position: vec3(A.centre.x + aside, A.centre.y - Math.sqrt(REACH * REACH - aside * aside) - 1e-5, R),
    velocity: vec3(0, speed, 0),
});

const ballOf = (run: ImpactRun): BallState => run.balls.blue as BallState;

describe("wires that give in the strike", () => {
    it.each([
        ["straight", 0, 2],
        ["straight and hard", 0, 6],
        ["off its middle", 0.02, 4],
    ])("send a ball back as they do in the roll: %s", (_, aside, speed) => {
        const { position, velocity } = at(aside, speed);
        let ball: BallState = { position, velocity, angularVelocity: vec3(0, 0, 0) };
        let passage = startPassage(HOOP) as Passage;
        // Until it comes down, if the wire has lifted it: the landing is not the passage's to play.
        for (let i = 0, down = false; i < 10 && !down; i++) {
            ({ ball, passage, touchdown: down } = playPassage(passage, ball, COURT));
        }
        const setup = among(HOOP, [freeBall("blue", position, velocity)]);
        const struck = ballOf(integrate(setup, { cap: passage.age }));
        // The turf's hold on the ball is the roll's alone, and the two rub by laws of their own.
        expect(length(sub(struck.velocity, ball.velocity))).toBeLessThan(0.04 * speed);
        expect(length(sub(struck.position, ball.position))).toBeLessThan(5e-4);
    });

    it("take speed from a ball that rigid ones give back, and never add any", () => {
        for (const speed of [1, 3, 8]) {
            const { position, velocity } = at(0, speed);
            const balls = [freeBall("blue", position, velocity)];
            const [give, stand] = [HOOP, RIGID].map((hoop) => ballOf(integrate(among(hoop, balls), { cap: 0.01 })));
            const [before, after] = [balls[0]?.state, give].map((s) => kineticEnergy(s as BallState, COURT.ball));
            expect(after).toBeLessThan(before as number);
            expect(0 - (give as BallState).velocity.y).toBeLessThan(0 - (stand as BallState).velocity.y);
            expect((give as BallState).velocity.y).toBeLessThan(0);
        }
    });

    it("are steady in the step", () => {
        const { position, velocity } = at(0.01, 5);
        const setup = among(HOOP, [freeBall("blue", position, velocity)]);
        const [a, b] = [5e-6, 2.5e-6].map((dt) => ballOf(integrate(setup, { cap: 0.005, dt })).velocity);
        expect(length(sub(a as Vec3, b as Vec3))).toBeLessThan(0.02);
    });

    it("are bent by both of two balls at once", () => {
        const { position, velocity } = at(0, 4);
        const far = vec3(position.x, 2 * A.centre.y - position.y, R);
        const red = freeBall("red", far, vec3(0, -4, 0));
        const run = integrate(among(HOOP, [freeBall("blue", position, velocity), red]), { cap: 0.003 });
        const alone = integrate(among(HOOP, [freeBall("blue", position, velocity)]), { cap: 0.003 });
        // Squeezed evenly from both sides it stays where it is, and throws them back as a rigid one would.
        expect(ballOf(run).velocity.y).toBeCloseTo(0 - (run.balls.red as BallState).velocity.y, 6);
        expect(ballOf(run).velocity.y).toBeLessThan(ballOf(alone).velocity.y);
        const still = (run.hoops?.[0]?.swing ?? new Float64Array([1])).every((q) => Math.abs(q) < 1e-9);
        expect(still).toBe(true);
    });

    it("tell of a hoop only once a ball has touched it, and never of a rigid one", () => {
        const { position, velocity } = at(0, 2);
        const away = integrate(among(HOOP, [freeBall("blue", position, vec3(0, -2, 0))]), { cap: 0.003 });
        expect(away.hoops).toBeUndefined();
        const rigid = integrate(among(RIGID, [freeBall("blue", position, velocity)]), { cap: 0.003 });
        expect(rigid.hoops).toBeUndefined();
        expect(integrate(among(HOOP, [freeBall("blue", position, velocity)]), { cap: 0.003 }).hoops).toMatchObject([
            { id: HOOP.id },
        ]);
    });
});

describe("a hoop the strike left swinging", () => {
    /** A ball at the first wire, cut short by `cap` (s) with the wire bent away under it. */
    const midway = (cap: number): ImpactRun => {
        const { position, velocity } = at(0, 6);
        return integrate(among(HOOP, [freeBall("blue", position, velocity)]), { cap });
    };

    it("is rolled on from as it swings, a ball where the wire stands at rest and all", () => {
        const run = midway(0.001);
        const ball = ballOf(run);
        expect(length(sub(vec3(ball.position.x, ball.position.y, 0), vec3(A.centre.x, A.centre.y, 0)))).toBeLessThan(
            REACH - 1e-4,
        );
        expect(() => simulateFreeMotion({ blue: ball }, WORLD)).toThrow(/overlaps/);
        const rolled = simulateFreeMotion({ blue: ball }, WORLD, undefined, { hoops: run.hoops ?? [] });
        expect(rolled.segments.blue?.[0]).toMatchObject({ hoopId: HOOP.id, t0: 0 });
        // It comes back off the wire as it would have in the strike.
        const back = ballOf(midway(0.01));
        const free = rolled.segments.blue?.find((s) => s.hoopId === undefined);
        expect(free?.start.velocity.y).toBeCloseTo(back.velocity.y, 0);
    });

    it("leaves a ball clear of it alone", () => {
        const run = midway(0.001);
        const clear = { position: vec3(A.centre.x + 1, A.centre.y, R), velocity: vec3(1, 0, 0) };
        const ball = { ...clear, angularVelocity: vec3(0, 0, 0) };
        expect(simulateFreeMotion({ blue: ball }, WORLD, undefined, { hoops: run.hoops ?? [] })).toEqual(
            simulateFreeMotion({ blue: ball }, WORLD),
        );
    });

    it("is handed over from a whole strike with the ball not moved off it", () => {
        const position = vec3(A.centre.x - REACH - 1e-3, A.centre.y, R);
        const ball = { position, velocity: vec3(0, 0, 0), angularVelocity: vec3(0, 0, 0) };
        const result = simulateImpact(strike(position, { speed: 6 }), { blue: ball }, WORLD);
        expect(result.hoops).toMatchObject([{ id: HOOP.id }]);
        expect(result.timeline[`blue@${A.id}`]).toBeDefined();
        const { aborted } = simulateFreeMotion(result.handover, WORLD, undefined, { hoops: result.hoops ?? [] });
        expect(aborted).toBe(false);
    });
});
