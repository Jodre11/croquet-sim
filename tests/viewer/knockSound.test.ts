/** What a shot sounds like (docs/superpowers/specs/2027-01-02-knock-sounds-design.md). */
import { describe, expect, it } from "vitest";
import type { Knock } from "../../src/lab/frames";
import type { KnockKind } from "../../src/lab/knocks";
import { farFrom, joined, loudness, readyFrom, soundOf } from "../../src/viewer/knockSound";
import { slowly, takes } from "../../src/viewer/time";

const RATE = 48000;
const SIZE = 4096;

/** The mean pitch (Hz) of a sound from 300 to 8,000 Hz, as the films' were measured. */
function meanPitch(sound: Float32Array): number {
    const cut = Array.from(sound.slice(0, SIZE), (v, i) => v * 0.5 * (1 + Math.cos((Math.PI * i) / SIZE)));
    let [weighed, whole] = [0, 0];
    for (let k = Math.ceil((300 * SIZE) / RATE); k < (8000 * SIZE) / RATE; k++) {
        const turn = (2 * Math.PI * k) / SIZE;
        const re = cut.reduce((sum, v, i) => sum + v * Math.cos(turn * i), 0);
        const im = cut.reduce((sum, v, i) => sum + v * Math.sin(turn * i), 0);
        const power = re * re + im * im;
        weighed += ((k * RATE) / SIZE) * power;
        whole += power;
    }
    return weighed / whole;
}

const knocks = (...list: readonly (readonly [ms: number, speed: number])[]): Knock[] =>
    list.map(([ms, speed]) => ({ t: ms / 1000, kind: "hoop", speed, at: { along: 0, across: 0 } }));
const told = (list: readonly Knock[]): number[][] => list.map(({ t, speed }) => [Math.round(t * 1e4) / 10, speed]);

describe("the sound of a knock", () => {
    it.each([1.25, 3.5, 8.85])("has a strike at %s m/s as bright as those filmed", (speed) => {
        const filmed = 625 + 355 * Math.log(speed / 1.25);
        expect(Math.abs(meanPitch(soundOf("mallet", speed, RATE)) / filmed - 1)).toBeLessThan(0.03);
    });

    it("has a peg brighter than a strike, as in every hit on it filmed", () => {
        expect(meanPitch(soundOf("peg", 3.5, RATE))).toBeGreaterThan(1.1 * meanPitch(soundOf("mallet", 3.5, RATE)));
    });

    it("is short, starts and ends at nothing, and is never past full size", () => {
        for (const kind of ["mallet", "ball", "hoop", "peg"] satisfies KnockKind[]) {
            const sound = soundOf(kind, 5, RATE);
            expect(sound[0]).toBeCloseTo(0, 9);
            expect(Math.abs(sound.at(-1) ?? 1)).toBeLessThan(0.001);
            expect(Math.max(...sound.map(Math.abs))).toBeCloseTo(1, 6);
        }
    });
});

describe("which knocks are heard", () => {
    it("has the engine's second touch of a wire, and a croquet stroke's two knocks, as one with the first", () => {
        // A passage of the engine's own: 3 m/s, 20° off square.
        const passage = knocks([0, 2.04], [1.5, 0.13], [10.3, 1.09], [21.3, 0.49], [22.7, 0.01], [35.1, 0.26]);
        expect(told(joined(passage))).toEqual([
            [0, 2.04],
            [10.3, 1.09],
            [21.3, 0.49],
            [35.1, 0.26],
        ]);
        expect(told(joined(knocks([0, 1.96], [0.6, 2.52], [1.3, 0.56])))).toEqual([[0, 2.52]]);
    });

    it("has the strike and a ball 2 cm in front of it as two", () => {
        expect(joined(knocks([0, 1.96], [8.2, 2.53]))).toHaveLength(2);
    });
});

describe("how loud a knock is", () => {
    it("falls by half as the distance doubles, and to nothing for a soft one far off", () => {
        expect(loudness(4, 8)).toBeCloseTo(loudness(4, 4) / 2, 9);
        expect(loudness(8, 32)).toBeGreaterThan(0);
        expect(loudness(0.3, 32)).toBe(0);
    });

    it("is no louder from a view nearer than a standing player's ear", () => {
        expect(loudness(4, 0.6)).toBe(loudness(4, 1.7));
        expect(loudness(50, 0)).toBeLessThan(1);
    });

    it("is as heard from the view's eye", () => {
        const place = { x: 10, y: 5, bearing: Math.PI / 2 };
        const knock = { t: 0, kind: "ball", speed: 1, at: { along: 6, across: 0 } } as const;
        // Looking east from 3 m behind (13, 5) and 4 m up: the knock is at (16, 5).
        const camera = { at: { x: 13, y: 5 }, bearing: Math.PI / 2, back: 3, up: 4 };
        expect(farFrom(camera, place, knock)).toBeCloseTo(Math.hypot(6, 4), 9);
    });
});

describe("when a knock is made ready", () => {
    const list = knocks([1000, 2], [1010, 1], [1035, 1], [1500, 1]);

    it("has a rattle's all at once, and not the next before its time", () => {
        const at = (now: number, next = 0): number => readyFrom(list, next, now, (t) => t - now);
        expect(at(0.5)).toBe(0);
        expect(at(0.8)).toBe(3);
        expect(at(1.1, 3)).toBe(0);
        expect(at(1.3, 3)).toBe(1);
        expect(at(2, 4)).toBe(0);
    });

    it("waits as long as the shot takes to be shown, in slow motion too", () => {
        expect(takes(0.2, 0.7, () => 1)).toBeCloseTo(0.5, 9);
        // From the strike until the ball rolls it goes at a tenth, and then at full speed.
        expect(takes(0, 0.1, (t) => slowly(t, 0, 1))).toBeCloseTo(1, 6);
        expect(takes(0, 0.3, (t) => slowly(t, 0, 0.2))).toBeCloseTo(2.1, 2);
        expect(takes(0.3, 0.3, () => 1)).toBe(0);
    });
});
