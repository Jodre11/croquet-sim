import { describe, expect, it } from "vitest";
import {
    CLEAR,
    Cast,
    HIGHEST,
    KNEE,
    LEVER,
    ROOM,
    SHOWN_LATE,
    TWO,
    USUAL,
    backFor,
    glowOf,
    mostFrom,
    outcomeOf,
    pushedBy,
    sayHit,
    stopOf,
    strengthOf,
    travelIn,
    type Hit,
} from "../../src/viewer/cast";

/** The hand's travel (px) for a radian. */
const SCALE = 240;
const START = 1000;

/** A hand on `cast` from (`x`, `y`), moved to each place in turn over its time (ms), every 8 ms; where it ends. */
function hand(cast: Cast, at: number, path: readonly (readonly [x: number, y: number, over: number])[]) {
    let [x, y] = [0, 0];
    for (const [toX, toY, over] of path) {
        const steps = Math.max(1, Math.round(over / 8));
        for (let i = 1; i <= steps; i++) {
            cast.move({ x: x + ((toX - x) * i) / steps, y: y + ((toY - y) * i) / steps, at: at + (over * i) / steps });
        }
        [x, y, at] = [toX, toY, at + over];
    }
    return { x, y, at };
}

/** A lowered mallet, the button long down, held at the ball. */
function planted(): Cast {
    const cast = new Cast(SCALE);
    cast.lower(true, START - 500);
    cast.press({ x: 0, y: 0, at: START });
    return cast;
}

/** `cast` on by `ms` from `at`, a frame at a time. */
function on(cast: Cast, at: number, ms: number): void {
    for (let t = 0; t <= ms; t += 16) {
        cast.advance(at + t);
    }
}

/** A planted mallet drawn back `turn` (rad) and `x` (px) to the side, then let go once still. */
function letGo(turn: number, x = 0): { cast: Cast; at: number } {
    const cast = planted();
    const { at } = hand(cast, START, [
        [x, cast.downAt(turn) as number, 600],
        [x, cast.downAt(turn) as number, 100],
    ]);
    cast.release({ at });
    return { cast, at };
}

const hitOf = (cast: Cast): Hit => {
    expect(cast.hit).not.toBeNull();
    return cast.hit as Hit;
};

describe("a mallet let go", () => {
    it("comes through at the speed its height gives it, dead straight, about half a second on", () => {
        const { cast, at } = letGo(1);
        on(cast, at, 1300);
        const hit = hitOf(cast);
        expect(hit.speed).toBeCloseTo(Math.sqrt(2 * 9.81 * LEVER * (1 - Math.cos(1))), 1);
        expect(hit.at - at).toBeGreaterThan(400);
        expect(hit.at - at).toBeLessThan(600);
        expect(hit.across).toBeCloseTo(0, 6);
        expect(hit.line).toBeCloseTo(0, 6);
        expect(hit.free).toBe(true);
        expect(outcomeOf(hit)).toBe("clean");
        expect(cast.over).toBe(true);
        expect(hit.follow).toBeCloseTo(LEVER, 2);
        // However seldom the browser draws it.
        const seldom = letGo(1);
        seldom.cast.advance(seldom.at + 1300);
        expect(hitOf(seldom.cast).follow).toBeCloseTo(LEVER, 2);
    });

    it("has the engine's strength of 1 from as far back as that swings", () => {
        const { cast, at } = letGo(KNEE);
        on(cast, at, 900);
        expect(strengthOf(hitOf(cast))).toBeCloseTo(1, 1);
    });

    it("gains nothing from further back, and loses a little: only a push makes use of that", () => {
        const strength = (back: number): number => {
            const { cast, at } = letGo(back);
            on(cast, at, 1500);
            return strengthOf(hitOf(cast));
        };
        const [short, best, past, most] = [0.9 * KNEE, KNEE, (KNEE + HIGHEST) / 2, HIGHEST].map(strength) as [
            number,
            number,
            number,
            number,
        ];
        expect(short).toBeLessThan(best);
        expect(past).toBeLessThan(best);
        expect(most).toBeLessThan(past);
        expect(most).toBeGreaterThan(0.75);
        expect(best).toBeLessThan(1.02);
        const { cast, at } = letGo(HIGHEST);
        on(cast, at, 1500);
        expect(sayHit(hitOf(cast)).join(" ")).toMatch(/too far back/);
    });

    it("drawn back crooked, comes through the ball's middle but off the line, the other way", () => {
        const { cast, at } = letGo(1, 40);
        on(cast, at, 900);
        const hit = hitOf(cast);
        expect(hit.line).toBeLessThan(-0.02);
        expect(Math.abs(hit.across)).toBeLessThan(0.005);
    });

    it("is stopped by a tap as it meets the ball, and only then", () => {
        const { cast, at } = letGo(1);
        on(cast, at, 900);
        const due = hitOf(cast).at + SHOWN_LATE;
        for (const [off, stop] of [
            [-75, 0.5],
            [-30, 1],
            [0, 1],
            [40, 1],
            [75, 0.5],
        ] as const) {
            const again = letGo(1);
            on(again.cast, again.at, due + off - again.at - 1);
            again.cast.press({ x: 0, y: 0, at: due + off });
            on(again.cast, due + off, 300);
            const hit = hitOf(again.cast);
            expect(hit.stop).toBeCloseTo(stop, 1);
            expect(hit.tapped).toBeCloseTo(off, -1);
        }
    });

    it("goes no further back than the arms do, however fast it was flicked", () => {
        const cast = planted();
        cast.move({ x: 0, y: 200, at: START + 8 });
        cast.release({ at: START + 9 });
        for (let t = 0; t < 1500; t += 16) {
            cast.advance(START + 9 + t);
            expect(cast.turn.along).toBeGreaterThanOrEqual(-HIGHEST - 1e-9);
        }
        expect(hitOf(cast).speed).toBeLessThan(5);
    });

    it("is caught by a hand put on it well before the ball", () => {
        const { cast, at } = letGo(1);
        on(cast, at, 200);
        cast.press({ x: 0, y: 0, at: at + 220 });
        on(cast, at + 220, 900);
        expect(cast.hit).toBeNull();
        expect(cast.held).toBe(true);
        expect(cast.turn.along).toBeLessThan(-0.3);
    });
});

describe("a mallet swung by the hand", () => {
    it("hits as hard as the hand brings it through, and says how far the hand went on", () => {
        const cast = planted();
        const { at } = hand(cast, START, [
            [0, 200, 500],
            [0, -120, 160],
        ]);
        on(cast, at, 300);
        const hit = hitOf(cast);
        expect(hit.speed).toBeCloseTo((LEVER * 320) / SCALE / 0.16, 1);
        expect(hit.follow).toBeCloseTo((LEVER * 120) / SCALE, 2);
        expect(hit.push).toBeCloseTo(0, 1);
        expect(hit.free).toBe(false);
    });

    it("is a stop where the hand pulls up at the ball, and tells speeding up from slowing", () => {
        const swing = (path: readonly (readonly [number, number, number])[]): Hit => {
            const cast = planted();
            on(cast, hand(cast, START, [[0, 200, 500], ...path]).at, 800);
            return hitOf(cast);
        };
        expect(sayHit(swing([[0, -8, 160]]))).toContain("Stopped at the ball.");
        expect(
            swing([
                [0, 0, 200],
                [0, -120, 60],
            ]).push,
        ).toBeGreaterThan(0.5);
        expect(
            swing([
                [0, 0, 100],
                [0, -120, 240],
            ]).push,
        ).toBeLessThan(-0.5);
    });

    it("tells a smooth push from a swing that is fastest at the ball, a mouse's or a finger's whole pixels apart", () => {
        /** The push of a hand from 200 px back, at `where` (px past the ball) by the time (ms) from setting out. */
        const push = (where: (t: number) => number, over: number, every: number): number => {
            const cast = planted();
            const { at } = hand(cast, START, [
                [0, 200, 500],
                [0, 200, 60],
            ]);
            for (let t = every; t <= over; t += every) {
                cast.move({ x: 0, y: -Math.round(where(t)), at: at + t });
            }
            on(cast, at + over, 800);
            return pushedBy(hitOf(cast));
        };
        /** As smoothly as an arm goes from rest to rest, over `ms`, ending `past` the ball. */
        const arm = (past: number, ms: number) => {
            const goes = (t: number): number => 10 * t ** 3 - 15 * t ** 4 + 6 * t ** 5;
            return (t: number): number => -200 + (200 + past) * goes(Math.min(1, t / ms));
        };
        for (const every of [8, 16]) {
            for (const ms of [500, 800, 1200]) {
                expect(push(arm(200, ms), ms, every), `even, ${ms} ms, each ${every}`).toBeLessThan(0.1);
                expect(push(arm(100, ms), ms, every), `short, ${ms} ms, each ${every}`).toBe(0);
            }
            // Speeding up evenly all the way, it comes to the ball at twice its average.
            for (const ms of [300, 500]) {
                const sped = (t: number): number => -200 + 200 * (t / ms) ** 2;
                expect(push(sped, 1.4 * ms, every), `sped, ${ms} ms, each ${every}`).toBeGreaterThan(0.3);
            }
        }
    });

    it("takes a hand held off to one side as being on line, so long as it comes back the same way", () => {
        const cast = new Cast(SCALE);
        cast.lower(true, START - 500);
        cast.press({ x: 300, y: 500, at: START });
        cast.move({ x: 300, y: 700, at: START + 400 });
        cast.move({ x: 300, y: 560, at: START + 440 });
        cast.move({ x: 300, y: 400, at: START + 480 });
        on(cast, START + 480, 300);
        expect(hitOf(cast).across).toBeCloseTo(0, 9);
        expect(hitOf(cast).line).toBeCloseTo(0, 9);
    });

    it("forgives most of a wander up to strength 2, and less of it from the area at the back", () => {
        const across = (back: number): number => {
            const cast = planted();
            on(
                cast,
                hand(cast, START, [
                    [0, cast.downAt(back) as number, 500],
                    [12, 0, 150],
                    [12, -60, 40],
                ]).at,
                300,
            );
            return hitOf(cast).across;
        };
        const whole = (LEVER * 12) / SCALE;
        expect(across(0.5 * KNEE)).toBeCloseTo(USUAL.wander * whole, 3);
        expect(across(TWO)).toBeCloseTo(USUAL.wander * whole, 3);
        expect(across(HIGHEST)).toBeCloseTo(1.5 * USUAL.wander * whole, 3);
    });

    it("takes each way back as the line, whatever the hand drifted before, and never jumps", () => {
        const cast = new Cast(SCALE);
        cast.press({ x: 0, y: 0, at: START });
        const path: [number, number, number][] = [];
        for (let i = 1; i <= 4; i++) {
            path.push([30 * i - 30, 150, 400], [30 * i - 30, -60, 300], [30 * i, -60, 200]);
        }
        const { at } = hand(cast, START, path);
        cast.lower(true, at);
        let was = cast.turn.across;
        for (let i = 1; i <= 210; i++) {
            cast.move({ x: 120, y: -60 + i, at: at + 2 * i });
            expect(Math.abs(cast.turn.across - was)).toBeLessThan(0.005);
            was = cast.turn.across;
        }
        for (let i = 1; i <= 210; i++) {
            cast.move({ x: 120, y: 150 - i, at: at + 600 + i });
        }
        on(cast, at + 810, 300);
        expect(hitOf(cast).across).toBeCloseTo(0, 6);
        expect(hitOf(cast).line).toBeCloseTo(0, 6);
    });

    it("tells how the hand itself came through, cast or hit", () => {
        const cast = new Cast(SCALE);
        cast.press({ x: 0, y: 0, at: START });
        expect(cast.stray).toBeNull();
        hand(cast, START, [
            [10, 200, 500],
            [6, 0, 200],
            [6, -40, 50],
        ]);
        expect(cast.stray?.aside).toBeCloseTo(6, 0);
        expect(cast.stray?.back).toBeCloseTo(200, 0);
        expect(cast.stray?.lean).toBeCloseTo(10, 0);
    });

    it("reads the line over the whole way to the ball, though the hand trembles", () => {
        const cast = planted();
        const { at } = hand(cast, START, [
            [0, 200, 500],
            [20, 10, 150],
            [18, 11, 8],
            [20, -80, 60],
        ]);
        on(cast, at, 300);
        expect(hitOf(cast).line).toBeCloseTo(USUAL.wander * (20 / 190), 1);
    });

    it("gives no more than its backswing does, however hard it is pushed, and that with some to spare", () => {
        const pushed = (reach: number, speed: number): number => strengthOf({ speed, reach, free: false });
        for (const strength of [1, 1.5, 2]) {
            expect(pushed(backFor(strength), 20)).toBeCloseTo(strength, 6);
        }
        expect(pushed(HIGHEST, 20)).toBeCloseTo(3, 6);
        expect(pushed(0.5 * KNEE, 20)).toBeLessThan(0.4);
        // Strength 2 is 9.0 m/s: most of that is enough, and half is not.
        expect(pushed(TWO, 7.4)).toBeCloseTo(2, 6);
        expect(pushed(TWO, 4.5)).toBeLessThan(1.5);
        // The hardest is 11.5 m/s, and takes little more of a push than that.
        expect(pushed(HIGHEST, 7.6)).toBeCloseTo(3, 6);
        expect(pushed(HIGHEST, 6)).toBeLessThan(2.6);
        expect(strengthOf({ speed: 7.4, reach: TWO, free: true })).toBeLessThan(1.7);
    });

    it("has room to find a strength past 1 in, all of it on the screen", () => {
        const downs = (room: number): [number, number, number, number] => {
            const cast = new Cast(SCALE);
            cast.press({ x: 0, y: 0, at: START }, travelIn(room));
            return [KNEE, backFor(1.5), TWO, HIGHEST].map((back) => (cast.downAt(back) as number) / SCALE) as [
                number,
                number,
                number,
                number,
            ];
        };
        const [one, half, two, most] = downs(5);
        expect(one).toBeCloseTo(KNEE, 9);
        expect(two - one).toBeCloseTo(one, 9);
        expect(half - one).toBeGreaterThan(0.5);
        expect(two - half).toBeGreaterThan(0.35);
        expect(most).toBeCloseTo(ROOM, 9);
        // With less room every part of it is cut alike.
        const tight = downs(0.75 * ROOM);
        [one, half, two, most].forEach((down, i) => expect(tight[i]).toBeCloseTo(0.75 * down, 9));
        expect(downs(0.1)[3]).toBeCloseTo(0.5 * ROOM, 9);
    });

    it("keeps the mallet under the hand on the way back and through, past every strength", () => {
        const cast = planted();
        for (const back of [0.5, KNEE, 1.3, TWO, 1.7]) {
            cast.move({ x: 0, y: cast.downAt(back) as number, at: START + 400 * back });
            expect(cast.turn.along).toBeCloseTo(-back, 9);
        }
    });

    it("starts the next swing from the ball, though the last has yet to settle", () => {
        const cast = planted();
        const { at } = hand(cast, START, [
            [0, 200, 500],
            [0, -120, 160],
        ]);
        on(cast, at, 300);
        cast.release({ at: at + 300 });
        cast.press({ x: 50, y: 50, at: at + 350 });
        expect(cast.hit).toBeNull();
        expect(cast.turn).toEqual({ across: 0, along: 0 });
    });

    it("hits nothing drawn back over the ball, nor pushed at it from where it hangs", () => {
        const cast = planted();
        const { at } = hand(cast, START, [[0, -80, 200]]);
        on(cast, at, 300);
        expect(cast.hit).toBeNull();
        expect(cast.turn.along).toBe(0);
    });
});

describe("casting and the button", () => {
    /** A cast mallet swung back and through, the button pressed or let go `before` (ms) the ball. */
    function timed(before: number, press: boolean): Cast {
        const cast = new Cast(SCALE);
        if (!press) {
            cast.lower(true, START - 500);
        }
        cast.press({ x: 0, y: 0, at: START });
        const back = hand(cast, START, [[0, 200, 500]]).at;
        const ball = back + 400;
        for (let t = back; t <= ball + 100; t += 4) {
            if (t >= ball - before && t < ball - before + 4) {
                cast.lower(press, t);
            }
            cast.move({ x: 0, y: 200 - ((t - back) * 200) / 400, at: t });
        }
        on(cast, ball + 100, 300);
        return cast;
    }

    it("casts over the ball and hits nothing, but shows the path", () => {
        const cast = new Cast(SCALE);
        cast.press({ x: 0, y: 0, at: START });
        const { at } = hand(cast, START, [
            [0, 150, 400],
            [0, -100, 300],
            [0, 150, 400],
            [0, -100, 300],
        ]);
        on(cast, at, 100);
        expect(cast.hit).toBeNull();
        expect(cast.passes).toHaveLength(2);
        const left = cast.passes.map((pass) => pass.left);
        expect(left[0]).toBeLessThan(left[1] as number);
        cast.advance(at + 5000);
        expect(cast.passes.at(-1)?.left).toBeCloseTo(0.5, 1);
        cast.advance(at + 10_100);
        expect(cast.passes).toHaveLength(0);
        expect(cast.high()).toBe(CLEAR);
    });

    it("hits it clean once lowered in time, thin a little late, and not at all later still", () => {
        expect(outcomeOf(hitOf(timed(250, true)))).toBe("clean");
        expect(outcomeOf(hitOf(timed(130, true)))).toBe("thin");
        expect(outcomeOf(hitOf(timed(40, true)))).toBe("over");
    });

    it("hits it thin with the head up a little early, over it earlier still, and cleanly once it has gone", () => {
        expect(outcomeOf(hitOf(timed(-20, false)))).toBe("clean");
        expect(outcomeOf(hitOf(timed(40, false)))).toBe("clean");
        expect(outcomeOf(hitOf(timed(150, false)))).toBe("thin");
        expect(outcomeOf(hitOf(timed(260, false)))).toBe("over");
        expect(sayHit(hitOf(timed(150, false)))[0]).toMatch(/Stay down/);
        expect(sayHit(hitOf(timed(130, true)))[0]).toMatch(/sooner/);
    });

    it("calls only what is so dead straight, or in the middle", () => {
        const clean = { ...hitOf(timed(150, true)), high: 0, down: true };
        const said = (degrees: number, mm: number): string =>
            sayHit({ ...clean, line: (degrees * Math.PI) / 180, across: mm / 1000 }).join(" ");
        expect(said(0.04, 0.4)).toMatch(/Dead straight\. In the middle/);
        expect(said(0.2, -1)).toMatch(/Nearly straight, 0\.2° to the right\. Nearly in the middle, 1 mm to the left/);
        expect(said(-0.8, 15)).toMatch(/Came through 0\.8° to the left\. 15 mm to the right/);
    });

    it("shows the last two paths only, and none of them once the ball is hit", () => {
        const cast = new Cast(SCALE);
        cast.press({ x: 0, y: 0, at: START });
        const casts: [number, number, number][] = [1, 2, 3].flatMap((): [number, number, number][] => [
            [0, 150, 400],
            [0, -100, 300],
        ]);
        const { at } = hand(cast, START, casts);
        expect(cast.passes).toHaveLength(2);
        cast.lower(true, at);
        for (const [y, after] of [
            [150, 400],
            [0, 700],
            [-60, 720],
        ] as const) {
            cast.move({ x: 0, y, at: at + after });
        }
        on(cast, at + 720, 300);
        expect(cast.hit).not.toBeNull();
        expect(cast.passes).toHaveLength(0);
    });

    it("does not move the mallet under the hand", () => {
        const cast = new Cast(SCALE);
        cast.press({ x: 0, y: 0, at: START });
        const { at } = hand(cast, START, [[5, 150, 400]]);
        const was = cast.turn;
        cast.lower(true, at);
        on(cast, at, 400);
        expect(cast.turn).toEqual(was);
        expect(cast.lowered()).toBe(1);
    });
});

describe("stopOf", () => {
    it("is whole near the ball and fades to none", () => {
        expect([0, 50, -50, 75, 100, -200].map(stopOf)).toEqual([1, 1, 1, 0.5, 0, 0]);
    });
});

describe("the glow round the view", () => {
    it("builds up to strength 1 as the mallet goes back, and is not there at the ball or past it", () => {
        for (const along of [0, 0.5, -0.3]) {
            expect(glowOf(along)).toEqual({ bright: 0, past: 0 });
        }
        const part = glowOf(-0.85 * KNEE);
        expect(part.bright).toBeGreaterThan(0);
        expect(part.bright).toBeLessThan(1);
        expect(glowOf(-KNEE).bright).toBe(1);
        expect(glowOf(-KNEE).past).toBeCloseTo(0, 6);
    });

    it("goes from strength 1's colour to 2's as the backswing does, and stays there", () => {
        expect(glowOf(-backFor(1.5)).bright).toBe(1);
        expect(glowOf(-backFor(1.5)).past).toBeCloseTo(0.5, 6);
        expect(glowOf(-TWO).past).toBeCloseTo(1, 6);
        expect(glowOf(-HIGHEST)).toEqual({ bright: 1, past: 1 });
        expect(mostFrom(HIGHEST)).toBeCloseTo(3, 6);
    });
});
