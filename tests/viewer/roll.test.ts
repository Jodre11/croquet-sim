import { describe, expect, it } from "vitest";
import { playFrames, type FramedPlay } from "../../src/lab/frames";
import { COURT, aimedFrom, onCourt, type CourtPoint, type Laid } from "../../src/lab/index";
import { ownShot, stanceOf, type OwnShot } from "../../src/lab/setUp";
import { Cast, glowOf, outcomeOf, sayHit, strengthOf, styleOf, type Hit, type Style } from "../../src/viewer/cast";
import { castCamera } from "../../src/viewer/castScene";
import { inWay } from "../../src/viewer/inWay";
import { project } from "../../src/viewer/scene";
import { shotOf } from "../../src/viewer/shots";
import { swungBy } from "../../src/viewer/swung";

const SCALE = 240;
const PLACE = { x: 14, y: 8, bearing: 0.4 };
const ownOf = (id: "half-roll" | "full-roll" | "pass-roll") => ownShot(id, shotOf(id).start(10));
const [HALF, FULL, PASS] = [ownOf("half-roll"), ownOf("full-roll"), ownOf("pass-roll")];
const laidWith = (own = FULL, others: readonly CourtPoint[] = []): Laid => ({
    place: PLACE,
    aim: aimedFrom(own.aim, PLACE),
    others,
});

/** How far (px) the hand is on along the aim and to its right, as a player swinging in `style` sees it. */
function onScreen(on: number, right: number, { beside }: Style): { x: number; y: number } {
    return beside === 0 ? { x: right, y: -on } : { x: -beside * on, y: -beside * right };
}

/** A mallet drawn back 100 px and pushed through at `pace` (px/s) to `past` (px) beyond the ball, `aside` of it there. */
function pushed(style: Style, pace: number, past: number, aside = 0): Cast {
    const cast = new Cast(SCALE);
    cast.style = style;
    cast.press({ ...onScreen(0, 0, style), at: 1000 });
    for (let i = 1; i <= 20; i++) {
        cast.move({ ...onScreen(-5 * i, 0, style), at: 1000 + 10 * i });
    }
    let at = 1200;
    for (let on = -100; on < past;) {
        on = Math.min(past, on + pace / 100);
        at += 10;
        cast.move({ ...onScreen(on, aside * Math.max(0, 1 + on / 100), style), at });
    }
    for (let i = 0; i < 90; i++) {
        at += 10;
        cast.advance(at);
    }
    return cast;
}
const hitOf = (cast: Cast): Hit => {
    expect(cast.hit).not.toBeNull();
    return cast.hit as Hit;
};

describe("how a roll is swung", () => {
    it("is planted, with the mallet lying as the lab's does", () => {
        for (const own of [HALF, FULL, PASS]) {
            const style = styleOf(own, own);
            expect(style.planted).toBe(true);
            const { lean } = stanceOf(own, own);
            expect(style.lean).toBeCloseTo(lean, 6);
            const cast = new Cast(SCALE);
            cast.style = style;
            expect(cast.lowered()).toBe(1);
        }
    });

    it("is cast or not by the mallet's lean, whatever the shot is called", () => {
        const leant = (own: OwnShot, degrees: number): Style =>
            styleOf(own, { ...own, setUp: { ...own.setUp, lean: (degrees * Math.PI) / 180 } }, 1);
        const start = (id: string) => ownShot(shotOf(id).type, shotOf(id).start(10));
        for (const own of [HALF, start("drive"), start("single-ball"), start("stop-ac")]) {
            for (const degrees of [-6, 0, 9]) {
                expect(leant(own, degrees)).toMatchObject({ planted: false, pushed: false, beside: 0 });
            }
            for (const degrees of [11, 24]) {
                expect(leant(own, degrees)).toMatchObject({ planted: true, pushed: false, beside: 0 });
            }
        }
        // The hands push these all the way through, and a player facing away does not cast.
        expect(leant(FULL, 6)).toMatchObject({ planted: true, pushed: true, beside: 1 });
        expect(leant(start("hammer"), 0).planted).toBe(true);
    });

    it("is stopped as a drive is once it is flat enough to cast", () => {
        const flat = { ...HALF, setUp: { ...HALF.setUp, lean: 0 } };
        const hit: Hit = {
            ...{ at: 0, speed: 3, line: 0, across: 0, high: 0, down: true, free: false, reach: 1 },
            ...{ stop: 1, tapped: 0, follow: 0, push: null },
        };
        const { play } = swungBy(HALF, flat, laidWith(HALF), hit, 10);
        expect(play.type).toBe("stop-ac");
        expect(swungBy(HALF, HALF, laidWith(HALF), hit, 10).play.type).toBe("half-roll");
    });

    it("is a drive's swing in a half roll, let go or pushed through, and never from the side", () => {
        const style = styleOf(HALF, HALF, 1);
        expect([style.pushed, style.beside]).toEqual([false, 0]);
        const cast = new Cast(SCALE);
        cast.style = style;
        cast.press({ x: 0, y: 0, at: 1000 });
        for (let i = 1; i <= 60; i++) {
            cast.move({ x: 0, y: (style.travel.one * SCALE * i) / 60, at: 1000 + 10 * i });
        }
        cast.release({ at: 1800 });
        for (let at = 1800; at < 3500; at += 16) {
            cast.advance(at);
        }
        const hit = hitOf(cast);
        expect(outcomeOf(hit)).toBe("clean");
        expect(strengthOf(hit, style)).toBeCloseTo(1, 1);
        expect(cast.turn.along).toBeCloseTo(0, 2);
        expect(sayHit(hit, style)).toHaveLength(4);
    });

    it("is as hard as the hand is fast at the ball in a full or a pass roll, however short the backswing", () => {
        for (const own of [FULL, PASS]) {
            const style = styleOf(own, own);
            const at = (pace: number): number => strengthOf(hitOf(pushed(style, pace, 120)), style);
            expect(at(400)).toBeLessThan(at(800));
            expect(at(800)).toBeLessThan(at(1200));
            expect(glowOf(-style.highest, style).bright).toBe(0);
        }
    });

    it("may be hit harder from beside the balls, where a wander tells more", () => {
        const [along, beside] = [styleOf(FULL, FULL), styleOf(FULL, FULL, 1)];
        const hardest = (style: Style): number => strengthOf({ speed: 30, reach: 0.3, free: false }, style);
        expect(hardest(along)).toBeCloseTo(1.5, 9);
        expect(hardest(beside)).toBeCloseTo(2, 9);
        const off = (style: Style): number => hitOf(pushed(style, 600, 120, 20)).across;
        expect(off(along)).toBeGreaterThan(0);
        expect(off(beside)).toBeCloseTo(1.5 * off(along), 6);
        // The same from the right of the mallet, the aim then going to the right.
        expect(off(styleOf(FULL, FULL, -1))).toBeCloseTo(off(beside), 6);
    });

    it("is no shot when let go of", () => {
        const style = styleOf(FULL, FULL);
        const cast = new Cast(SCALE);
        cast.style = style;
        cast.press({ x: 0, y: 0, at: 1000 });
        cast.move({ x: 0, y: 100, at: 1200 });
        cast.move({ x: 0, y: 20, at: 1240 });
        cast.release({ at: 1241 });
        for (let at = 1250; at < 90_000; at += 500) {
            cast.advance(at);
        }
        expect(cast.hit).toBeNull();
        expect(cast.turn.along).toBeCloseTo(0, 6);
    });
});

describe("a roll as it was swung", () => {
    const ratio = (past: number): number => {
        const style = styleOf(FULL, FULL);
        const hit = hitOf(pushed(style, 800, past));
        const { play } = swungBy(FULL, FULL, laidWith(), hit, 10);
        const framed: FramedPlay = playFrames(play.type, play.plan, play.power, play.firmness, 10, play.extras);
        expect(framed.sample.klass).toBeNull();
        return framed.sample.byLawn[10]?.ratio ?? NaN;
    };

    it("is the roll set up where the hands go on, and the striker's ball falls short where they stop", () => {
        expect(ratio(120)).toBeLessThan(1.1);
        expect(ratio(10)).toBeGreaterThan(1.35);
    });

    it("tells whether the hands went on", () => {
        const style = styleOf(FULL, FULL, 1);
        const said = (past: number): string => sayHit(hitOf(pushed(style, 800, past)), style).join(" ");
        expect(said(120)).toMatch(/went on through the ball/);
        expect(said(10)).toMatch(/stopped at the ball/);
        expect(sayHit({ ...hitOf(pushed(style, 800, 120)), across: 0.01 }, style).join(" ")).toMatch(/far side/);
    });
});

describe("a roll's view from beside the balls", () => {
    it("has the aim going to the left for a player to the left of the mallet, all of the swing in sight", () => {
        const [width, height] = [900, 700];
        for (const beside of [1, -1] as const) {
            const style = styleOf(FULL, FULL, beside);
            const camera = castCamera({ x: 0, y: 0, bearing: 0 }, 1, 0, style);
            const at = (y: number): [number, number] =>
                project(camera, width, height, { x: 0, y, z: 0.046 }) as [number, number];
            const [back, ball, on] = [at(-0.8), at(0), at(0.6)];
            expect(Math.sign(ball[0] - on[0])).toBe(beside);
            expect(Math.sign(back[0] - ball[0])).toBe(beside);
            for (const [x, y] of [back, ball, on]) {
                expect(x).toBeGreaterThan(0);
                expect(x).toBeLessThan(width);
                expect(y).toBeGreaterThan(0.2 * height);
                expect(y).toBeLessThan(0.8 * height);
            }
        }
    });
});

describe("what is in the way of a roll", () => {
    it("is a hoop close behind, but not a ball, which the leant mallet's tail is clear over", () => {
        const style = styleOf(FULL, FULL);
        expect(inWay(laidWith(), style)).toBeNull();
        expect(inWay(laidWith(FULL, [onCourt(PLACE, { along: -0.5, across: 0 })]), style)).toBeNull();
        const { x, y } = (COURT.hoops[0] as (typeof COURT.hoops)[number]).centre;
        const run = inWay({ ...laidWith(), place: { x, y: y + 0.6, bearing: 0 } }, style);
        expect(run?.name).toBe("hoop 1");
        expect(run?.back).toBeGreaterThan(0);
        expect(run?.back).toBeLessThan(style.highest);
    });
});
