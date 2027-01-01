/** Hoops and the peg ahead of a stroke (docs/superpowers/specs/2026-12-27-hoop-peg-design.md). */
import { describe, expect, it } from "vitest";
import { vec3 } from "../../src/engine/math/vec3";
import { simulateFreeMotion } from "../../src/engine/simulate";
import { uprightsOf } from "../../src/engine/world";
import type { Hoop } from "../../src/engine/types";
import { playFrames, type FramedPlay } from "../../src/lab/frames";
import { atGoal, goalWorld, type AtGoal, type Goal } from "../../src/lab/goal";
import {
    angledHoopStart,
    clearing,
    glanceStart,
    hoopStart,
    nearWireGap,
    openWorld,
    peelStart,
    pegStart,
    postsOf,
    textBook,
    turnedTo,
} from "../../src/lab/index";
import { jumpStart, type ShotStart } from "../../src/lab/jump";
import { roquetStart } from "../../src/lab/rush";
import type { MapType } from "../../src/lab/play";
import { ownShot, playOf } from "../../src/lab/setUp";

const WORLD = openWorld(10);
const R = WORLD.ball.radius;
const DEG = Math.PI / 180;
const HOOP: Goal = { kind: "hoop", ahead: 1, across: 0, turn: 0 };

const played = (type: MapType, { plan, extras, power }: ShotStart): FramedPlay =>
    playFrames(type, plan, power, 1, 10, extras);
const single = (start: ShotStart, goal: Partial<Goal>, power = start.power): FramedPlay =>
    played("single-ball", {
        ...start,
        power,
        extras: { ...start.extras, goal: { ...(start.extras.goal as Goal), ...goal } },
    });

/** A ball rolling truly at `speed` (m/s) along the aim to `goal`. */
function rolled(goal: Goal, speed: number): AtGoal {
    const [start, aim] = [vec3(100, 100, R), vec3(0, 1, 0)];
    const world = goalWorld(WORLD, goal, start, aim);
    const blue = { position: start, velocity: vec3(0, speed, 0), angularVelocity: vec3(-speed / R, 0, 0) };
    return atGoal(simulateFreeMotion({ blue }, world), "blue", goal, world, aim);
}

describe("where a hoop or the peg stands", () => {
    it("puts the engine's wires where the posts are drawn", () => {
        const goal = { ...HOOP, ahead: 2, across: 0.03, turn: 25 * DEG };
        // Aim along +x: left is +y.
        const world = goalWorld(WORLD, goal, vec3(50, 60, R), vec3(1, 0, 0));
        const wires = uprightsOf(world.hoops[0] as Hoop, world.ballUpright);
        postsOf(goal).forEach((post, i) => {
            expect(wires[i]?.centre.x).toBeCloseTo(50 + post.along, 12);
            expect(wires[i]?.centre.y).toBeCloseTo(60 + post.across, 12);
            expect(wires[i]?.radius).toBe(post.radius);
        });
        const peg = goalWorld(WORLD, { ...goal, kind: "peg" }, vec3(50, 60, R), vec3(1, 0, 0)).peg;
        expect(peg.centre).toEqual(vec3(52, 60.03, 0));
    });

    it("measures the ball's room from the wire it is closer to", () => {
        expect(nearWireGap({ ...HOOP, across: 0.005 }, R)).toBeCloseTo(nearWireGap({ ...HOOP, across: -0.005 }, R), 12);
        expect(nearWireGap({ ...HOOP, across: 0.005 }, R)).toBeLessThan(nearWireGap(HOOP, R));
        for (const turn of [-40, -10, 0, 10, 40]) {
            const goal = clearing({ ...HOOP, turn: turn * DEG }, 0.002, R);
            expect(nearWireGap(goal, R)).toBeCloseTo(turn === 0 ? nearWireGap(HOOP, R) : 0.002, 3);
        }
    });

    it("keeps the ball as far clear of the near wire as the hoop turns", () => {
        const goal = clearing({ ...HOOP, turn: 20 * DEG }, 0.003, R);
        for (const turn of [-30, 35]) {
            expect(nearWireGap(turnedTo(goal, turn * DEG, R), R)).toBeCloseTo(0.003, 12);
        }
    });

    it("stays with the shot where the controls start from it", () => {
        const start = angledHoopStart(WORLD);
        const own = ownShot("single-ball", start);
        expect(playOf(own, own).extras.goal).toEqual(start.extras.goal);
    });
});

describe("hoops", () => {
    it("straight from 2 m with top: runs clean on the line, and not 16 mm off it", () => {
        const [middle] = single(hoopStart(WORLD), {}).goal?.balls as [AtGoal];
        expect(middle).toMatchObject({ run: "ran", struck: null });
        const wide = single(hoopStart(WORLD), { across: 0.016 }).goal;
        expect(wide?.balls[0]?.run).toBe("not run");
        expect(wide?.at).toBeLessThan(Infinity);
    });

    it("angled: runs off the far wire, the same from either side", () => {
        const [left] = single(angledHoopStart(WORLD), {}).goal?.balls as [AtGoal];
        expect(left.run).toBe("ran");
        expect(left.struck).not.toBeNull();
        const other = turnedTo(angledHoopStart(WORLD).extras.goal as Goal, -30 * DEG, R);
        const [right] = single(angledHoopStart(WORLD), other).goal?.balls as [AtGoal];
        expect(right.run).toBe("ran");
        expect(right.past).toBeCloseTo(left.past, 1);
    });

    it("angled: a ball just clearing the near wire runs as steeply as at real hoops, up to 45° to 50° off", () => {
        const at = (turn: number, speed: number): AtGoal["run"] =>
            rolled(clearing({ ...HOOP, ahead: 0.5, turn: turn * DEG }, 0.0005, R), speed).run;
        for (const speed of [2, 4, 7]) {
            expect(at(44, speed)).toBe("ran");
            expect(at(52, speed)).not.toBe("ran");
        }
    });

    it("a straight peel sends the croqueted ball through", () => {
        const goal = played("drive", peelStart(WORLD)).goal;
        expect(goal?.balls).toHaveLength(2);
        expect(goal?.balls[1]).toMatchObject({ run: "ran" });
        expect(goal?.balls[1]?.past).toBeGreaterThan(2);
    });

    it("plays on where another ball lies still beyond the hoop, and not where one lies on a wire", () => {
        const { plan, extras, power } = roquetStart();
        const roquet = (ahead: number, across = 0): FramedPlay =>
            playFrames("single-ball", plan, power, 1, 10, { ...extras, goal: { ...HOOP, ahead, across } });
        const through = roquet(2);
        expect(through.rejected).toBeNull();
        expect(through.goal?.balls.map((b) => b.run)).toEqual(["ran", "began past"]);
        expect(roquet(extras.rush?.ahead as number, 0.05).rejected).toMatch(/lies where the hoop stands/);
    });

    it("says where a jumped ball meets the hoop's top, which is not played", () => {
        const start = jumpStart();
        const jumped = (power: number): AtGoal =>
            played("single-ball", { ...start, power, extras: { ...start.extras, goal: HOOP } }).goal
                ?.balls[0] as AtGoal;
        expect(jumped(start.power)).toMatchObject({ run: "ran", crown: null });
        expect(jumped(2).crown).not.toBeNull();
    });

    it("says where the mallet reaches the hoop, and plays a ball that is there before the stroke is over", () => {
        expect(single(hoopStart(WORLD), { ahead: 0.4 }, 1.5).goal?.malletMeets).toBe(true);
        expect(single(hoopStart(WORLD), {}, 1.5).goal?.malletMeets).toBe(false);
        const roll = playFrames("full-roll", textBook("full-roll"), 1.5, 1, 10, {
            goal: { ...HOOP, ahead: 0.4 },
        });
        expect(roll.rejected).toBeNull();
        expect(roll.hampered).toBe(true);
        expect(roll.goal?.balls[1]?.run).toBe("ran");
        expect(() => single(hoopStart(WORLD), { ahead: 0.05 })).toThrow(RangeError);
    });
});

describe("the glancing shot (docs/superpowers/specs/2026-12-27-glancing-shot-design.md)", () => {
    const START = glanceStart();
    const nose = (f: FramedPlay): number =>
        Math.max(...f.frames.map((x) => x.head.x + (f.head.length / 2) * Math.cos(x.head.pitch)));

    it.each([0.1, 0.15])("runs a hoop %s m on, struck once, the mallet stopping where the ball lay", (ahead) => {
        const framed = single(START, { ahead });
        expect(framed.sample.klass).toBeNull();
        expect(framed.goal?.balls[0]?.run).toBe("ran");
        expect(framed.goal?.malletMeets).toBe(false);
        expect(framed.ballReturns).toBe(false);
        expect(nose(framed)).toBeLessThan(0.03);
        expect(framed.goal?.marksLawn).toBe(true);
    });

    it("does what the usual stroke, as soft, cannot: its mallet goes on in between the wires", () => {
        const goal = { ...HOOP, ahead: 0.1 };
        const usual = playFrames("single-ball", textBook("single-ball"), START.power, 1, 10, { goal });
        expect(nose(usual)).toBeGreaterThan(0.1);
        expect(usual.goal?.malletMeets).toBe(false);
    });

    it("stops short up to a middling strength, and breaks on into the hoop past it", () => {
        const framed = single(START, {}, 0.6);
        expect(framed.goal?.malletMeets).toBe(false);
        expect(framed.ballReturns).toBe(false);
        expect(framed.goal?.balls[0]?.past).toBeGreaterThan(3);
        expect(single(START, {}, 1).goal?.malletMeets).toBe(true);
    });

    it("plays the ball that comes back off a wire on to the mallet, a second hit", () => {
        const goal = { ...HOOP, ahead: 0.12, across: 0.045 };
        const usual = playFrames("single-ball", textBook("single-ball"), 0.5, 1, 10, { goal });
        expect(usual.goal?.balls[0]?.struck).not.toBeNull();
        expect(usual.faults.map((f) => f.law)).toEqual(["29.1.6"]);
        expect(usual.ballReturns).toBe(false);
    });
});

describe("the peg", () => {
    it("sends a ball back that hits it full, and one on that brushes it; past its edge the ball misses", () => {
        const [full] = single(pegStart(WORLD), {}).goal?.balls as [AtGoal];
        expect(full.struck).not.toBeNull();
        expect(full.past).toBeLessThan(-0.2);
        expect(full.run).toBeNull();
        const edge = R + (postsOf({ ...HOOP, kind: "peg" })[0]?.radius as number);
        expect(single(pegStart(WORLD), { across: edge - 0.005 }).goal?.balls[0]?.struck).not.toBeNull();
        expect(single(pegStart(WORLD), { across: edge + 0.005 }).goal?.balls[0]?.struck).toBeNull();
    });
});
