import { describe, expect, it } from "vitest";
import { judgeHoopRun } from "../../src/engine/hoopRun";
import { MODES, giveAt, hoopModes } from "../../src/engine/hoopSwing";
import { length, sub, vec3 } from "../../src/engine/math/vec3";
import { playPassage, startPassage } from "../../src/engine/movingHoop";
import { segmentState } from "../../src/engine/sample";
import { simulateFreeMotion } from "../../src/engine/simulate";
import type { BallState, Hoop, HoopMake, Segment, ShotResult, World } from "../../src/engine/types";
import { defaultWorld, hoopHalfSpan } from "../../src/engine/world";
import { mechanicalEnergy } from "./support/energy";
import { rng } from "./support/rng";

const COURT = defaultWorld(10);
const HOOP = COURT.hoops[0] as Hoop;
const MAKE = HOOP.make as HoopMake;
const R = COURT.ball.radius;

/** The court with hoop 1 alone, changed by `over`. */
function courtWith(over: Partial<Hoop> = {}): World {
    return { ...COURT, hoops: [{ ...HOOP, ...over }] };
}

/** A ball `back` m short of hoop 1 and `aside` m off its middle, going north at `speed` with `roll` of full roll. */
function shotAt(aside: number, back: number, speed: number, roll: number): BallState {
    return {
        position: vec3(HOOP.centre.x + aside, HOOP.centre.y - back, R),
        velocity: vec3(0, speed, 0),
        angularVelocity: vec3((0 - roll * speed) / R, 0, 0),
    };
}

function ran(result: ShotResult, world: World): boolean {
    return judgeHoopRun(result, "blue", { hoopId: HOOP.id, direction: 1 }, world) === "ran";
}

const energyOf = (s: BallState): number => mechanicalEnergy(s, COURT.ball, COURT.gravity);

describe("hoopModes", () => {
    it("gives modes whose static give has settled, and more give in softer ground", () => {
        const modes = hoopModes(HOOP, MAKE);
        expect(giveAt(modes, R).shapes.map((shape) => shape.length)).toEqual([MODES, MODES, MODES, MODES]);
        const finer = hoopModes(HOOP, MAKE, 2 * MODES);
        const give = giveAt(modes, R).compliance;
        expect(give / giveAt(finer, R).compliance).toBeGreaterThan(0.98);
        const soft = hoopModes(HOOP, { ...MAKE, groundModulus: MAKE.groundModulus / 3 });
        expect(giveAt(soft, R).compliance).toBeGreaterThan(1.3 * give);
    });

    it("gives the more the higher it is struck, and above the crown as at its top", () => {
        const modes = hoopModes(HOOP, MAKE);
        const gives = [R, 2 * R, 3 * R, 4 * R, 6 * R].map((height) => giveAt(modes, height).compliance);
        gives.slice(1).forEach((give, i) => expect(give).toBeGreaterThan(1.3 * (gives[i] as number)));
        expect(giveAt(modes, 1).compliance).toBe(giveAt(modes, HOOP.crownClearance + 0.05).compliance);
    });
});

describe("crownHolds", () => {
    it("keeps an upright from giving along the crown, the more so the higher it is struck", () => {
        const [together, apart, free] = hoopModes(HOOP, MAKE);
        // The third way has only the crown's mass on top, which a steady force does not feel: an upright alone.
        const share = (height: number): number =>
            giveAt([together, apart, together, apart], height).compliance /
            giveAt([free, free, free, free], height).compliance;
        expect(share(R)).toBeGreaterThan(0.45);
        expect(share(R)).toBeLessThan(0.65);
        expect(share(4 * R)).toBeLessThan(0.7 * share(R));
    });
});

describe("playPassage", () => {
    it("is not offered by a rigid hoop", () => {
        const { make: _make, ...rigid } = HOOP;
        expect(startPassage(rigid)).toBeNull();
    });

    it("leaves the passage it was given as it was, and stops at its limit", () => {
        const world = courtWith();
        const passage = startPassage(HOOP);
        if (passage === null) {
            throw new Error("the default hoop moves");
        }
        const touch = shotAt(hoopHalfSpan(HOOP), R + HOOP.uprightRadius, 3, 1);
        const whole = playPassage(passage, touch, world);
        expect(passage.swing.every((x) => x === 0)).toBe(true);
        expect(whole.strikes).toHaveLength(1);
        const part = playPassage(passage, touch, world, whole.duration / 2);
        expect(part.duration).toBeCloseTo(whole.duration / 2, 12);
        const rest = playPassage(part.passage, part.ball, world, whole.duration / 2);
        expect(length(sub(rest.ball.position, whole.ball.position))).toBeLessThan(1e-12);
        expect(length(sub(rest.ball.velocity, whole.ball.velocity))).toBeLessThan(1e-9);
    });
});

describe("a ball against a hoop that moves", () => {
    it("bounces off an upright met square with far less than a rigid one gives", () => {
        const speedOff = (world: World): number => {
            const result = simulateFreeMotion({ blue: shotAt(hoopHalfSpan(HOOP), 0.1, 3, 0) }, world);
            const after = (result.segments.blue as readonly Segment[]).find(
                (s, i, all) => i > 0 && s.hoopId === undefined && (all[i - 1] as Segment).start.velocity.y !== 3,
            );
            return 0 - (after as Segment).start.velocity.y;
        };
        const { make: _make, ...rigid } = HOOP;
        const still = speedOff({ ...COURT, hoops: [rigid] });
        const moving = speedOff(courtWith());
        expect(still).toBeGreaterThan(2);
        expect(moving).toBeGreaterThan(0.1 * still);
        expect(moving).toBeLessThan(0.65 * still);
    });

    it("lands a mirrored shot in the mirrored place", () => {
        const world = courtWith();
        const rest = (aside: number): number => {
            const end = simulateFreeMotion({ blue: shotAt(aside, 0.3, 4, 1) }, world).rest.blue;
            return (end?.x ?? NaN) - HOOP.centre.x;
        };
        expect(rest(0.005)).toBeCloseTo(0 - rest(-0.005), 3);
    });

    it("joins its positions, marks the hoop, never gains energy and leaves the ball clear", () => {
        const random = rng(20261227);
        const world = courtWith();
        const between = (lo: number, hi: number): number => lo + (hi - lo) * random();
        let passages = 0;
        for (let n = 0; n < 60; n++) {
            const shot = shotAt(between(-0.08, 0.08), 0.12, between(0.2, 8), between(-1, 1.5));
            const result = simulateFreeMotion({ blue: shot }, world);
            const label = `shot ${n}`;
            expect(result.aborted, label).toBe(false);
            const segments = result.segments.blue as readonly Segment[];
            let before = energyOf((segments[0] as Segment).start);
            segments.forEach((s, i) => {
                const next = segments[i + 1];
                if (next === undefined) {
                    return;
                }
                expect(s.hoopId ?? HOOP.id, label).toBe(HOOP.id);
                // At a passage's end the ball may be set clear of an upright it leant on.
                const step = length(sub(segmentState(s, s.t1 - s.t0).position, next.start.position));
                expect(step, label).toBeLessThan(3e-5);
                // The upright holds and returns energy within a passage, so only free motion's starts are compared.
                if (next.hoopId === undefined) {
                    const now = energyOf(next.start);
                    expect(now, label).toBeLessThanOrEqual(before + 1e-9);
                    before = now;
                    passages += s.hoopId === undefined ? 0 : 1;
                }
            });
        }
        expect(passages).toBeGreaterThan(30);
    });

    it("gives a ball in the air no energy, however high it meets the uprights, and lets it clear", () => {
        const random = rng(20270101);
        const world = courtWith();
        const between = (lo: number, hi: number): number => lo + (hi - lo) * random();
        let passages = 0;
        for (let n = 0; n < 40; n++) {
            const shot = shotAt(between(-0.06, 0.06), 0.12, between(1, 6), between(-1, 1.5));
            const up = {
                ...shot,
                position: vec3(shot.position.x, shot.position.y, R + between(0.02, 0.15)),
                velocity: vec3(between(-1, 1), shot.velocity.y, between(-1, 0.5)),
            };
            const result = simulateFreeMotion({ blue: up }, world);
            expect(result.aborted, `shot ${n}`).toBe(false);
            const free = (result.segments.blue as readonly Segment[]).filter((s) => s.hoopId === undefined);
            passages += free.length < (result.segments.blue as readonly Segment[]).length ? 1 : 0;
            let before = energyOf((free[0] as Segment).start);
            for (const { start } of free) {
                expect(energyOf(start), `shot ${n}`).toBeLessThanOrEqual(before + 1e-9);
                before = energyOf(start);
            }
        }
        expect(passages).toBeGreaterThan(20);
    });

    it("plays on when another ball is met in the jaws", () => {
        const world = courtWith();
        for (const aside of [-0.003, 0.002, 0.012]) {
            for (const speed of [0.9, 2, 6]) {
                const red = shotAt(0.001, 0.01, 0, 0);
                const result = simulateFreeMotion({ blue: shotAt(aside, 0.4, speed, 1), red }, world);
                expect(result.aborted).toBe(false);
                expect(result.events.some((e) => e.kind === "ball-ball")).toBe(true);
                const blows = result.events.flatMap((e) =>
                    e.kind === "ball-obstacle" ? [`${e.t} ${e.ball} ${e.obstacleId}`] : [],
                );
                expect(new Set(blows).size).toBe(blows.length);
                const [blue, other] = [result.rest.blue, result.rest.red];
                expect(length(sub(blue ?? red.position, other ?? red.position))).toBeGreaterThan(2 * R - 1e-6);
            }
        }
    });
});

describe("a ball met part-way through a passage", () => {
    it("never leaves the two balls with more energy than they came with", () => {
        const world = courtWith();
        // Blue strikes the upright and red within the same half-millisecond, by red's distance past the first touch.
        for (let gap = 0; gap <= 0.004; gap += 0.0002) {
            const blue = shotAt(0.012, 0.2, 6, 1);
            const touch = Math.sqrt((R + HOOP.uprightRadius) ** 2 - (hoopHalfSpan(HOOP) - 0.012) ** 2);
            const red = shotAt(0.012, touch - 2 * R - gap, 0, 0);
            const result = simulateFreeMotion({ blue, red }, world);
            const [a, b] = [result.segments.blue, result.segments.red] as [readonly Segment[], readonly Segment[]];
            const before = energyOf(blue) + energyOf(red);
            const settled = [...a, ...b].filter((s) => s.hoopId !== undefined).reduce((t, s) => Math.max(t, s.t1), 0);
            const at = (all: readonly Segment[]): number => {
                const s = all.filter((x) => x.t0 <= settled).at(-1) as Segment;
                return energyOf(segmentState(s, settled - s.t0));
            };
            expect(at(a) + at(b), `gap ${gap}`).toBeLessThanOrEqual(before);
            expect(result.aborted).toBe(false);
        }
    });
});

/** Means of the runs past the hoop (m) over aims 0.6 mm apart about `aside` (m), a ball that fails counting 0. */
function meanRun(aside: number, speed: number, roll: number, world: World): number {
    const runs = [-1.2, -0.6, 0, 0.6, 1.2].map((mm) => {
        const result = simulateFreeMotion({ blue: shotAt(aside + mm / 1000, 0.06, speed, roll) }, world);
        return ran(result, world) ? (result.rest.blue?.y ?? NaN) - HOOP.centre.y : 0;
    });
    return runs.reduce((sum, x) => sum + x, 0) / runs.length;
}

describe("the moving hoop against Croquet England's 2014 hoop tests", () => {
    // Hoops 1/16 in wide of the ball, a pendulum mallet giving 7.5 m on open lawn; means of the steel hoops, unpainted.
    const world = courtWith({ innerWidth: 2 * R + 0.0015875 });

    it.each([
        [1.6, 4.7, 7.6],
        [3.4, 3.3, 6.6],
        [6, 1.3, 3.6],
        [9, 0.29, 1.9],
        [12.4, 0, 0.4],
    ])("%d mm off centre runs within the spread of the hoops' means", (mm, low, high) => {
        const run = meanRun(mm / 1000, 3.75, 0.25, world);
        expect(run).toBeGreaterThanOrEqual(low);
        expect(run).toBeLessThanOrEqual(high);
    });
});

describe("topspin at a hoop", () => {
    it("runs it from further off centre, where a ball without top stops at it", () => {
        const world = courtWith();
        const aims = Array.from({ length: 13 }, (_, i) => 0.001 + 0.0015 * i);
        const play = (roll: number): { runs: number; stopped: number } => {
            let [runs, stopped] = [0, 0];
            for (const aside of aims) {
                const result = simulateFreeMotion({ blue: shotAt(aside, 0.3, 7, roll) }, world);
                if (ran(result, world)) {
                    runs++;
                } else if (Math.abs((result.rest.blue?.y ?? NaN) - HOOP.centre.y) < 0.3) {
                    stopped++;
                }
            }
            return { runs, stopped };
        };
        const [plain, top] = [play(0), play(1)];
        expect(plain.stopped).toBeGreaterThan(0);
        expect(top.runs).toBeGreaterThanOrEqual(plain.runs + 2);
    });
});
