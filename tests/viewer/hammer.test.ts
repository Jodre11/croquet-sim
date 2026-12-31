import { describe, expect, it } from "vitest";
import { playFrames, type FramedPlay } from "../../src/lab/frames";
import { COURT, aimedFrom, onCourt, type CourtPoint, type Laid } from "../../src/lab/index";
import { ownShot, stanceOf } from "../../src/lab/setUp";
import { arcsOf } from "../../src/viewer/arcs";
import { Cast, LEVER, glowOf, mostFrom, outcomeOf, sayHit, strengthOf, styleOf, type Hit } from "../../src/viewer/cast";
import { castCamera } from "../../src/viewer/castScene";
import { inWay } from "../../src/viewer/inWay";
import { project } from "../../src/viewer/scene";
import { shotOf } from "../../src/viewer/shots";
import { sayPlay, swungBy, unswung } from "../../src/viewer/swung";

const DEG = Math.PI / 180;
const SCALE = 240;
const own = ownShot("single-ball", shotOf("hammer").start(10));
const leant = (lean: number) => ({ ...own, setUp: { ...own.setUp, lean: lean * DEG } });
const styleAt = (lean: number) => styleOf(own, leant(lean));
const STYLE = styleOf(own, own);
const PLACE = { x: 14, y: 5, bearing: 0.7 };
const laidWith = (others: readonly CourtPoint[] = [], place = PLACE): Laid => ({
    place,
    aim: aimedFrom(own.aim, place),
    others,
});

/** A mallet held at the ball, lowered or not, then moved up the screen by `up` and `aside` (px) in 0.6 s. */
function raised(up: number, aside = 0, lowered = true, style = STYLE): Cast {
    const cast = new Cast(SCALE);
    cast.style = style;
    cast.lower(lowered, 0);
    cast.press({ x: 0, y: 0, at: 1000 });
    for (let i = 1; i <= 60; i++) {
        cast.move({ x: (aside * i) / 60, y: (-up * i) / 60, at: 1000 + 10 * i });
    }
    return cast;
}
/** One let go from strength 1's place, once still. */
function letGo(aside = 0, lowered = true): Cast {
    const cast = raised(STYLE.travel.one * SCALE, aside, lowered);
    cast.release({ at: 1800 });
    for (let at = 1800; at < 3500; at += 16) {
        cast.advance(at);
    }
    return cast;
}
const hitOf = (cast: Cast): Hit => {
    expect(cast.hit).not.toBeNull();
    return cast.hit as Hit;
};

describe("a hammer's mallet", () => {
    it("is raised by pushing up the screen, and hits as the hand comes down it", () => {
        const cast = raised(200);
        expect(cast.turn.along).toBeLessThan(-0.5);
        expect(cast.downAt(0)).toBeCloseTo(0, 6);
        expect(cast.downAt(STYLE.knee)).toBeCloseTo(-STYLE.travel.one * SCALE, 6);
        for (let i = 1; i <= 15; i++) {
            cast.move({ x: 0, y: -200 + 20 * i, at: 1600 + 10 * i });
        }
        cast.advance(1760);
        const hit = hitOf(cast);
        expect(outcomeOf(hit)).toBe("clean");
        expect(hit.free).toBe(false);
        expect(hit.speed).toBeCloseTo((LEVER * STYLE.knee * 2000) / (STYLE.travel.one * SCALE), 0);
        // The lawn stops it, so there is nothing more to wait for.
        expect(cast.over).toBe(true);
        expect(cast.turn.along).toBeLessThan(0.2);
    });

    it("lies at the ball as the lab's does", () => {
        for (const lean of [15, 31, 60]) {
            const { hands } = styleAt(lean);
            const { top } = stanceOf(own, leant(lean));
            expect(hands.along).toBeCloseTo(top.x, 2);
            expect(hands.up).toBeCloseTo(top.z, 2);
        }
    });

    it("let go from level, falls to the engine's strength of 1, straight and in the middle", () => {
        const hit = hitOf(letGo());
        expect(hit.reach).toBeCloseTo(STYLE.knee, 6);
        expect(strengthOf(hit, STYLE)).toBeCloseTo(1, 1);
        expect(hit.line).toBeCloseTo(0, 9);
        expect(hit.across).toBeCloseTo(0, 9);
    });

    it("drawn back crooked, comes in from that side, told as the player facing away sees it", () => {
        const hit = hitOf(letGo(60));
        // Up to the player's right is to the aim's left.
        expect(hit.across).toBeLessThan(-0.001);
        expect(hit.line).toBeGreaterThan(-0.2);
        expect(sayHit(hit, STYLE).join(" ")).toMatch(/to the right of the ball's middle/);
        expect(hitOf(letGo(-60)).across).toBeCloseTo(-hit.across, 9);
    });

    it("is planted from the start, and practised short of the ball", () => {
        const cast = raised(200, 0, false);
        expect(cast.lowered()).toBe(1);
        expect(cast.high()).toBe(0);
        for (const [up, at] of [
            [40, 1700],
            [200, 1800],
            [40, 1900],
        ] as const) {
            cast.move({ x: 0, y: -up, at });
        }
        expect(cast.hit).toBeNull();
        cast.move({ x: 0, y: 40, at: 2000 });
        expect(outcomeOf(hitOf(cast))).toBe("clean");
        expect(outcomeOf(hitOf(letGo(0, false)))).toBe("clean");
    });

    it("is swung no harder than about the hardest filmed, and only by pulling it down", () => {
        expect(mostFrom(STYLE.knee, STYLE)).toBeCloseTo(1, 6);
        expect(mostFrom(STYLE.highest, STYLE)).toBeCloseTo(1.6, 6);
        expect(strengthOf({ speed: 20, reach: STYLE.highest, free: false }, STYLE)).toBeCloseTo(1.6, 6);
        expect(strengthOf({ speed: 20, reach: 0.5, free: false }, STYLE)).toBeLessThan(1);
        expect(glowOf(-STYLE.highest, STYLE).bright).toBe(1);
        expect(raised(5000).turn.along).toBeCloseTo(-STYLE.highest, 9);
    });

    it("says nothing of a stop or a follow-through, which the lawn leaves none of", () => {
        expect(sayHit(hitOf(letGo()), STYLE)).toEqual([
            "A clean hit.",
            expect.stringMatching(/^Strength (0\.9|1\.0), let go\.$/),
            "Dead straight.",
            "In the middle of the mallet.",
        ]);
    });
});

describe("a hammer's view", () => {
    it("has the mallet in sight from the ball to its highest, always further up", () => {
        const [width, height] = [700, 700];
        for (const lean of [15, 31, 60]) {
            const { hands, highest } = styleAt(lean);
            const camera = castCamera({ x: 0, y: 0, bearing: 0 }, 1, 0, STYLE);
            const ball = project(camera, width, height, { x: 0, y: 0, z: 0.046 }) as [number, number];
            expect(ball[1]).toBeGreaterThan(0.6 * height);
            expect(ball[1]).toBeLessThan(0.95 * height);
            let last = Infinity;
            for (let back = 0; back <= highest; back += 0.1) {
                const turn = lean * DEG + back;
                const y = hands.along - LEVER * Math.sin(turn);
                const at = project(camera, width, height, { x: 0, y, z: hands.up - LEVER * Math.cos(turn) });
                expect(at?.[1]).toBeLessThan(last);
                last = at?.[1] ?? NaN;
            }
            expect(last).toBeGreaterThan(0);
        }
    });
});

describe("what is in the way of a hammer", () => {
    const behind = (m: number): Laid => laidWith([onCourt(PLACE, { along: -m, across: 0 })]);
    const HOOP = (COURT.hoops[0] as (typeof COURT.hoops)[number]).centre;

    it("is less than of a drive: it goes up over a ball behind", () => {
        expect(inWay(laidWith(), STYLE)).toBeNull();
        expect(inWay(behind(0.4))).not.toBeNull();
        expect(inWay(behind(0.4), STYLE)).toBeNull();
    });

    it("is a hoop close behind, unless the mallet is steep enough", () => {
        const run = laidWith([], { x: HOOP.x, y: HOOP.y + 0.3, bearing: 0 });
        expect(inWay(run)?.back).toBeLessThan(0.3);
        const flat = inWay(run, styleAt(15));
        expect(flat?.name).toBe("hoop 1");
        expect(flat?.back).toBeLessThan(0.3);
        // As the filmed ones at 300 mm were, at 31 to 49 degrees.
        expect(inWay(run, styleAt(49))).toBeNull();
    });
});

describe("a hammer as it was swung", () => {
    it("is played by the lab, facing away, as set up but for its strength and line", () => {
        expect(unswung(own)).toBeNull();
        expect(arcsOf(laidWith(), 10)).toEqual([]);
        const laid = laidWith();
        const hit = hitOf(letGo());
        const { play, laid: after } = swungBy(own, own, laid, hit, 10);
        expect(play.extras.away).toBe(true);
        expect(play.plan.lean).toBeCloseTo(31 * DEG, 9);
        expect(play.power).toBeCloseTo(strengthOf(hit, STYLE), 9);
        expect(after.place.bearing).toBeCloseTo(PLACE.bearing, 9);
        const framed: FramedPlay = playFrames(play.type, play.plan, play.power, play.firmness, 10, play.extras);
        expect(framed.rejected).toBeNull();
        expect(framed.frames.at(-1)?.lawn[0]?.along).toBeGreaterThan(7);
    });

    it("is kept off the lawn when let go, and digs in when pulled hard, a fault for one so hampered", () => {
        const told = (hit: Hit): string => {
            const { play } = swungBy(own, own, laidWith(), hit, 10);
            const framed = playFrames(play.type, play.plan, play.power, play.firmness, 10, play.extras);
            return sayPlay(play, framed, ["blue"]).join(" ");
        };
        const pulled = (speed: number): Hit => ({ ...hitOf(letGo()), free: false, reach: STYLE.highest, speed });
        expect(told(hitOf(letGo()))).not.toMatch(/lawn/);
        const deep = (speed: number): number => Number(/dug (\d+) mm .*: a fault, if/.exec(told(pulled(speed)))?.[1]);
        expect(deep(5)).toBeGreaterThan(1);
        expect(deep(7.6)).toBeGreaterThan(deep(5));
    });
});
