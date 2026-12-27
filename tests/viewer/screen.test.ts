import { describe, expect, it } from "vitest";
import { readBandTable } from "../../src/lab/judge";
import { MAP_TYPES, mapSetup, openWorld, textBook } from "../../src/lab/index";
import { feetReading } from "../../src/lab/play";
import { complexityOf } from "../../scripts/pushMapGrid";
import type { SweepRead } from "../../scripts/pushMapGrid";
import { departuresOf } from "../../src/viewer/departures";
import { followFlags, plumbOf } from "../../src/viewer/draw";
import type { FramedPlay } from "../../src/lab/frames";
import { labelsOf, lookupDefault, snapRange, splitsOf, type DefaultEntry } from "../../src/viewer/defaults";
import { BALLS, ballsOf, withBalls, type Balls } from "../../src/viewer/balls";
import { EASE, IMPACT_WALL, RUSH_SPAN, SLOW_RATE, advance, playbackRate } from "../../src/viewer/time";

/** The Node file calls the test uses (the project has no Node types). */
async function readFile(path: string): Promise<Uint8Array> {
    const name = "node:fs";
    const fs = (await import(/* @vite-ignore */ name)) as { readFileSync(path: string): Uint8Array };
    return fs.readFileSync(path);
}

async function table(type: string) {
    const bytes = await readFile(`public/viewer/bands-${type}.bin`);
    return readBandTable(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
}

describe("playbackRate (spec §2's slow-down)", () => {
    it("plays at full rate where there is no impact yet, never NaN", () => {
        expect(playbackRate(0.1, Infinity, Infinity)).toBe(1);
        expect(advance(0, 0.1, 0.25, true, { start: Infinity, end: Infinity }, 1)).toBeCloseTo(0.025, 12);
    });

    const [start, end] = [0, 0.004];

    it("is 1 far from the impact and 1/50 inside it", () => {
        expect(playbackRate(-1, start, end)).toBe(1);
        expect(playbackRate(end + EASE, start, end)).toBe(1);
        expect(playbackRate(start, start, end)).toBe(SLOW_RATE);
        expect(playbackRate(0.002, start, end)).toBe(SLOW_RATE);
        expect(playbackRate(end, start, end)).toBe(SLOW_RATE);
    });

    it("is continuous at the edges and monotone across the easing", () => {
        for (const edge of [start - EASE, start, end, end + EASE]) {
            expect(
                Math.abs(playbackRate(edge - 1e-9, start, end) - playbackRate(edge + 1e-9, start, end)),
            ).toBeLessThan(1e-6);
        }
        let previous = playbackRate(start - EASE, start, end);
        for (let t = start - EASE; t <= start; t += EASE / 50) {
            const rate = playbackRate(t, start, end);
            expect(rate).toBeLessThanOrEqual(previous + 1e-12);
            previous = rate;
        }
    });

    it("advances at the speed, slowed only where asked, held at the end", () => {
        const impact = { start, end };
        expect(advance(-1, 0.1, 2, true, impact, 1)).toBeCloseTo(-0.8, 12);
        expect(advance(0.001, 0.1, 1, true, impact, 1)).toBeCloseTo(0.001 + 0.1 * SLOW_RATE, 12);
        expect(advance(0.001, 0.1, 1, false, impact, 1)).toBeCloseTo(0.101, 12);
        expect(advance(0.95, 0.1, 1, false, impact, 1)).toBe(1);
    });

    it("slows a long impact (a roll's push) only so far that it plays in IMPACT_WALL at ×1", () => {
        const push = 0.09;
        expect(playbackRate(push / 2, 0, push)).toBeCloseTo(push / IMPACT_WALL, 12);
        expect(playbackRate(push + EASE, 0, push)).toBe(1);
    });

    it("plays the roll-out in real time from the mallet's finish, whatever the speed", () => {
        const impact = { start, end };
        expect(advance(0.5, 0.1, 0.25, true, impact, 5, 0.3)).toBeCloseTo(0.6, 12);
        expect(advance(0.2, 0.1, 0.25, true, impact, 5, 0.3)).toBeCloseTo(0.225, 12);
        expect(advance(4.95, 0.1, 0.25, true, impact, 5, 0.3)).toBe(5);
    });

    it("stops the roll-out short of a rush's meeting, slows through it and plays its hops at the chosen speed", () => {
        const impact = { start, end };
        const met = 1;
        const step = (t: number, slow: boolean): number => advance(t, 0.1, 0.25, slow, impact, 5, 0.3, met);
        expect(step(0.5, true)).toBeCloseTo(0.6, 12);
        expect(step(0.9, true)).toBeCloseTo(met - RUSH_SPAN.before, 12);
        expect(step(met, true)).toBeCloseTo(met + 0.025 * SLOW_RATE, 12);
        expect(step(met, false)).toBeCloseTo(met + 0.025, 12);
        expect(step(met + 0.1, true)).toBeCloseTo(met + 0.125, 12);
        expect(step(met + RUSH_SPAN.after + 0.01, true)).toBeCloseTo(met + RUSH_SPAN.after + 0.11, 12);
    });
});

describe("the balls a stroke is played with (set-up chain design §2)", () => {
    it("reads back what is chosen, keeps a croquet stroke's name, and gives a rush its other ball", () => {
        const roll = { type: "full-roll", split: 0.3, away: true } as const;
        expect(withBalls(roll, "croquet")).toBe(roll);
        for (const balls of Object.keys(BALLS) as Balls[]) {
            expect(ballsOf(withBalls(roll, balls))).toBe(balls);
        }
        expect(withBalls(roll, "single")).toEqual({ type: "single-ball", split: 0, away: true });
        const rush = withBalls(roll, "rush");
        expect(rush.rush?.ahead).toBeGreaterThan(0);
        expect(withBalls(rush, "croquet")).toEqual({ type: "drive", split: 0, away: true });
    });
});

describe("the shot picker's lookup (spec §2, §7)", () => {
    it("has no default for the AC stop at 6.35 m on the 6 s lawn, and one at 0.25 m", async () => {
        const entries = JSON.parse(
            new TextDecoder().decode(await readFile("public/viewer/defaults.json")),
        ) as DefaultEntry[];
        const ranges = (await table("stop-ac")).ranges;
        const range = snapRange(ranges, 6.35);
        expect(range).toBe(ranges[10]);
        expect(lookupDefault(entries, { label: "AC stop", split: 0, range, lawn: 6 })).toBeNull();
        const near = lookupDefault(entries, { label: "AC stop", split: 0, range: ranges[0] as number, lawn: 6 });
        expect(near?.from).toBe("viable");
        expect(near?.pick.type).toBe("stop-ac");
        expect(labelsOf(entries)).toHaveLength(10);
        expect(splitsOf(entries, "drive").length).toBeGreaterThan(1);
        expect(splitsOf(entries, "AC stop")).toEqual([0]);
    });
});

describe("departuresOf (spec §2's badges)", () => {
    it.each(MAP_TYPES)("%s: counts as complexityOf does", (type) => {
        const book = textBook(type);
        for (const plan of [
            book,
            { ...book, drive: 0.5, lean: book.lean + 0.1 },
            { ...book, feet: book.feet + 0.05 },
        ]) {
            for (const strokeEffort of [50, 95]) {
                const want = complexityOf(type, plan, { strokeEffort } as SweepRead);
                expect(departuresOf(type, plan, strokeEffort)).toEqual({ timed: want.timed, setUp: want.setUp });
            }
        }
    });
});

describe("the plumb line and foot marker (hands-from-lean design §5.5)", () => {
    it("places the plumb at the top hand, its distance ahead of the striker's ball's centre", () => {
        const plumb = plumbOf({ x: 0.12, z: 0.8 }, { x: 0.02, z: 0.0475 });
        expect(plumb.x).toBe(0.12);
        expect(plumb.ahead).toBeCloseTo(0.1, 12);
        expect(plumbOf({ x: -0.05, z: 0.8 }, { x: 0, z: 0.0475 }).ahead).toBe(-0.05);
    });

    it.each(MAP_TYPES)("%s: the feet input is the planned arc's lowest point, where the marker stands", (type) => {
        const plan = textBook(type);
        const setup = mapSetup(type, plan, 1);
        expect(feetReading(setup, openWorld(10)).lowPoint).toBeCloseTo(plan.feet, 6);
    });
});

describe("followFlags (spec decision 6)", () => {
    it("places the follow-through's turf flags where the head first goes below the turf, the grip's at the slip", () => {
        const frame = (t: number, low: number) => ({ t, low }) as unknown as FramedPlay["frames"][number];
        const framed = {
            impactEnd: 0.002,
            slipAt: 0.05,
            frames: [frame(-0.01, -0.001), frame(0.001, -0.001), frame(0.01, 0.002), frame(0.03, -0.0005)],
            flags: ["follow-cap", "follow-turf-yield", "follow-grip-limit"],
        } as unknown as FramedPlay;
        expect(followFlags(framed)).toEqual([
            { t: 0.03, text: "turf yield (follow-through)" },
            { t: 0.05, text: "grip slipped (follow-through)" },
        ]);
    });
});
