/**
 * Cannons and the bombard: croquet strokes with a third ball, judged by where Parker sends the balls
 * (docs/superpowers/specs/2026-12-27-cannons-bombards-design.md).
 */
import { describe, expect, it } from "vitest";
import type { BallState } from "../../src/engine/types";
import { playFrames, type FramedPlay, type LawnPoint } from "../../src/lab/frames";
import {
    BOMBARD_TURN,
    NEAR_LEAST,
    TOUCHING,
    COURT,
    YARD,
    bombardStart,
    cornerCannonPlace,
    cornerCannonStart,
    isCannon,
    liesOf,
    nearGap,
    onCourt,
    openWorld,
    textBook,
    thirdAt,
    thirdPlace,
    turnFor,
    waferPlace,
    waferStart,
    type ThirdBall,
} from "../../src/lab/index";
import { WAFER } from "../../src/lab/cannon";
import type { ShotStart } from "../../src/lab/jump";
import { FOURTH_ID, THIRD_ID, mapSetup } from "../../src/lab/play";
import { ownShot, playOf } from "../../src/lab/setUp";

const WORLD = openWorld(10);
const R = WORLD.ball.radius;
const DEG = Math.PI / 180;

const played = ({ plan, extras, power }: ShotStart): FramedPlay => playFrames("drive", plan, power, 1, 10, extras);

/** Ball `i`'s place before the stroke and at rest: 0 the striker's, 1 the croqueted, 2 the third. */
function ends(framed: FramedPlay, i: number): { from: LawnPoint; to: LawnPoint; travel: number } {
    const from = framed.frames[0]?.lawn[i] as LawnPoint;
    const to = framed.frames[framed.frames.length - 1]?.lawn[i] as LawnPoint;
    return { from, to, travel: Math.hypot(to.along - from.along, to.across - from.across) };
}

describe("a cannon laid out in corner 1", () => {
    const hoop = (id: string): { x: number; y: number } =>
        COURT.hoops.find((h) => h.id === id)?.centre ?? { x: NaN, y: NaN };

    it.each([
        ["corner cannon", cornerCannonStart(WORLD), cornerCannonPlace, { 1: "2", 2: "1" }],
        ["wafer cannon", waferStart(WORLD), waferPlace, { 2: "4" }],
    ] as const)("sends the %s's balls to their hoops from the corner spot", (_, start, placeOf, hoops) => {
        const place = placeOf(start.plan.split);
        const lies = liesOf({ place, aim: ownShot("drive", start).aim });
        expect(lies[1]?.x).toBeCloseTo(YARD, 3);
        expect(lies[1]?.y).toBeCloseTo(YARD, 3);
        const framed = played({ ...start, extras: { ...start.extras, court: place } });
        for (const [ball, id] of Object.entries(hoops)) {
            const end = onCourt(place, ends(framed, Number(ball)).to);
            expect(Math.hypot(end.x - hoop(id).x, end.y - hoop(id).y)).toBeLessThan(4);
        }
    });
});

describe("where the third ball lies", () => {
    it("lies in line at no turn, and beside the striker's ball at a cannon's most", () => {
        const straight = thirdPlace({ apart: 3, turn: 0 }, 0.4, R);
        expect(Math.atan2(straight.across, straight.along)).toBeCloseTo(0.4, 12);
        for (const near of [NEAR_LEAST, WAFER, 0.01]) {
            for (const split of [0, 1, 1.5]) {
                const third = { apart: TOUCHING, turn: turnFor(near, split, R) };
                expect(nearGap(third, split, R)).toBeCloseTo(near, 12);
            }
        }
    });

    it("is kept clear of the striker's ball as the split changes", () => {
        const wide = { apart: TOUCHING, turn: -turnFor(NEAR_LEAST, 0, R) };
        expect(nearGap(thirdAt(wide, 1.5, R), 1.5, R)).toBeGreaterThanOrEqual(NEAR_LEAST - 1e-12);
        const beyond = { apart: 3, turn: 0.1 };
        expect(thirdAt(beyond, 1.5, R)).toBe(beyond);
    });

    it("is placed in the set-up where thirdPlace has it, and only for a croquet stroke clear of the striker's", () => {
        const { plan, extras, power } = waferStart(WORLD);
        const setup = mapSetup("drive", plan, power, {}, 0, extras);
        const [s, t] = [setup.balls[setup.striker] as BallState, setup.balls[THIRD_ID] as BallState];
        const gap = Math.hypot(t.position.x - s.position.x, t.position.y - s.position.y) - 2 * R;
        expect(gap).toBeCloseTo(WAFER, 9);
        expect(Math.atan2(t.position.y - s.position.y, t.position.x - s.position.x)).toBeCloseTo(setup.stroke.aim, 9);
        const third = { apart: TOUCHING, turn: 0 };
        expect(() => mapSetup("single-ball", textBook("single-ball"), 0.5, {}, 0, { third })).toThrow(RangeError);
        const over = { apart: TOUCHING, turn: Math.PI };
        expect(() => mapSetup("drive", textBook("drive"), 0.5, {}, 0, { third: over })).toThrow(RangeError);
    });

    it("stays with the shot where the controls start from it", () => {
        const start = cornerCannonStart(WORLD);
        const own = ownShot("drive", start);
        expect(playOf(own, own).extras.third).toEqual(start.extras.third);
    });
});

describe("cannons", () => {
    it("wafer: rushes the third ball along the aim, furthest of the three, and moves the croqueted ball some yards", () => {
        const framed = played(waferStart(WORLD));
        expect(framed.rejected).toBeNull();
        const [croqueted, third] = [ends(framed, 1), ends(framed, 2)];
        expect(Math.abs(framed.third?.direction ?? NaN)).toBeLessThan(6 * DEG);
        expect(third.travel).toBeGreaterThan(1.5 * croqueted.travel);
        expect(third.travel).toBeGreaterThan(1.5 * ends(framed, 0).travel);
        expect(croqueted.travel).toBeGreaterThan(2);
        expect(croqueted.to.across).toBeGreaterThan(1);
        expect(framed.third?.travel).toBeCloseTo(third.travel, 2);
    });

    it("corner: sends the croqueted ball to hoop 2 and the third to hoop 1, from corner 1", () => {
        // From the corner's spot hoop 2 lies 25.3 m away and hoop 1 7.8 m, 45° east of the boundary line.
        const framed = played(cornerCannonStart(WORLD));
        expect(framed.rejected).toBeNull();
        // The first two balls' line runs a yard and a half to the left of hoop 2: 9.4° east.
        const line = Math.atan2(5.486 - 1.372, 24.689);
        const aim = line + 25 * DEG;
        const place = (p: LawnPoint): { east: number; north: number } => ({
            east: p.along * Math.sin(aim) - p.across * Math.cos(aim),
            north: p.along * Math.cos(aim) + p.across * Math.sin(aim),
        });
        const [croqueted, third] = [place(ends(framed, 1).to), place(ends(framed, 2).to)];
        expect(Math.hypot(croqueted.east - 5.486, croqueted.north - 24.689)).toBeLessThan(4);
        expect(Math.hypot(third.east - 5.486, third.north - 5.486)).toBeLessThan(3);
    });
});

describe("a four-ball cannon", () => {
    /** The corner cannon with a fourth ball on the ball `on`, `turn` (degrees) off the first two's line. */
    const withFourth = (on: "croqueted" | "third", turn: number): ShotStart => {
        const start = cornerCannonStart(WORLD);
        const third = { ...(start.extras.third as ThirdBall), fourth: { on, turn: turn * DEG } };
        return { ...start, extras: { ...start.extras, third } };
    };

    it("places the fourth ball where fourthPlace has it, clear of the striker's", () => {
        const { plan, extras, power } = withFourth("third", -90);
        const setup = mapSetup("drive", plan, power, {}, 0, extras);
        const [t, f] = [setup.balls[THIRD_ID] as BallState, setup.balls[FOURTH_ID] as BallState];
        const gap = Math.hypot(t.position.x - f.position.x, t.position.y - f.position.y) - 2 * R;
        expect(gap).toBeCloseTo(TOUCHING, 9);
        const over = withFourth("croqueted", 180);
        expect(() => mapSetup("drive", over.plan, power, {}, 0, over.extras)).toThrow(RangeError);
    });

    it("sends on a fourth ball lying where the third would go, and the third not so far as without it", () => {
        const start = cornerCannonStart(WORLD);
        const alone = played(start);
        const framed = played(withFourth("third", ((alone.third?.direction ?? NaN) - start.plan.split) / DEG));
        expect(framed.rejected).toBeNull();
        expect(framed.frames.every((f) => f.lawn.length === 4)).toBe(true);
        expect(framed.departures).toHaveLength(4);
        expect(alone.fourth).toBeNull();
        expect(framed.fourth?.travel).toBeGreaterThan(framed.third?.travel ?? NaN);
        expect(framed.third?.travel).toBeLessThan(alone.third?.travel ?? NaN);
        expect(framed.fourth?.travel).toBeCloseTo(ends(framed, 3).travel, 2);
    });

    it("plays on the court with no ball left over", () => {
        const start = withFourth("croqueted", 0);
        const place = cornerCannonPlace(start.plan.split);
        const framed = played({ ...start, extras: { ...start.extras, court: place, others: [] } });
        expect(framed.rejected).toBeNull();
        expect(framed.others).toEqual([]);
        expect(framed.court).toHaveLength(4);
        expect(framed.fourth?.travel).toBeGreaterThan(1);
    });
});

describe("the bombard", () => {
    it("moves the third ball only when the croqueted ball reaches it", () => {
        const start = bombardStart(WORLD);
        expect(start.extras.third !== undefined && isCannon(start.extras.third)).toBe(false);
        const framed = played(start);
        expect(framed.rejected).toBeNull();
        const third = ends(framed, 2);
        expect(third.travel).toBeGreaterThan(0.5);
        const moved = framed.frames.find((f) => (f.lawn[2]?.along ?? 0) > third.from.along + 1e-3);
        const croqueted = moved?.lawn[1] as LawnPoint;
        expect(croqueted.along).toBeGreaterThan(third.from.along - 2 * R - 0.05);
    });

    it("can be played by the striker's ball of a split shot", () => {
        const split = { ...textBook("drive"), split: 45 * DEG };
        const start = { ...bombardStart(WORLD), plan: split };
        // The third ball is put a metre along the path the striker's ball takes alone.
        const alone = played({ ...start, extras: {} });
        const [s, c] = [ends(alone, 0), ends(alone, 1).from];
        const at = 1 / s.travel;
        const [along, across] = [s.to.along * at - c.along, s.to.across * at - c.across];
        const turn = Math.atan2(across, along) - split.split;
        expect(Math.abs(turn)).toBeLessThan(BOMBARD_TURN);
        const framed = played({ ...start, extras: { third: { apart: Math.hypot(along, across) - 2 * R, turn } } });
        expect(framed.third?.travel).toBeGreaterThan(0.1);
        expect(ends(framed, 0).travel).toBeLessThan(s.travel);
        expect(ends(framed, 1).to).toEqual(ends(alone, 1).to);
    });

    it("leaves the first two balls as they were where the croqueted ball misses", () => {
        const start = bombardStart(WORLD);
        const wide = played({ ...start, extras: { third: { apart: 3, turn: 10 * DEG } } });
        const alone = played({ ...start, extras: {} });
        expect(wide.third?.travel).toBeLessThan(1e-6);
        for (const i of [0, 1]) {
            expect(ends(wide, i).to).toEqual(ends(alone, i).to);
        }
        expect(alone.third).toBeNull();
        expect(alone.frames[0]?.lawn).toHaveLength(2);
    });
});
