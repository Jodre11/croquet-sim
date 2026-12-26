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
import {
    INPUTS,
    clampPlan,
    extraDefaults,
    inputSpans,
    offGrid,
    playableSpans,
    sameExtras,
} from "../../src/viewer/spans";
import { SHOTS } from "../../src/viewer/shots";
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

describe("inputSpans (spec §2)", () => {
    it.each(MAP_TYPES)("%s: each input's span and ticks are the band table's graded axis", async (type) => {
        const t = await table(type);
        const spans = inputSpans(t);
        for (const input of INPUTS) {
            const graded = t.axes[input].values.filter((_, i) => t.axes[input].graded[i]);
            expect(spans[input].ticks).toEqual(graded);
            expect(spans[input].least).toBe(graded[0]);
            expect(spans[input].most).toBe(graded[graded.length - 1]);
        }
    });
});

describe("playableSpans (hands-from-lean design §5.1)", () => {
    it("spans every type's values, the picked type's graded values as ticks", async () => {
        const tables = await Promise.all(MAP_TYPES.map(table));
        const half = tables[MAP_TYPES.indexOf("half-roll")] as Awaited<ReturnType<typeof table>>;
        const spans = playableSpans(tables, half);
        const every = (input: "lean" | "feet" | "handReach") => tables.flatMap((t) => t.axes[input].values);
        expect(spans.lean.least).toBe(Math.min(...every("lean")));
        expect(spans.lean.most).toBe(Math.PI / 4);
        // A striker facing away (the hammer) may lean the mallet further.
        const away = playableSpans(tables, half, { away: true });
        expect(away.lean.most).toBeCloseTo((70 * Math.PI) / 180, 12);
        // Every shot's start values lie on its sliders.
        for (const shot of SHOTS) {
            const { plan, extras } = shot.start(10);
            expect(clampPlan(playableSpans(tables, half, extras), plan), shot.id).toEqual(plan);
        }
        for (const input of ["feet", "handReach"] as const) {
            expect(spans[input].least).toBe(Math.min(...every(input)));
            expect(spans[input].most).toBe(Math.max(...every(input)));
        }
        expect([spans.drive.least, spans.drive.most]).toEqual([-1, 1]);
        expect([spans.window.least, spans.window.most]).toEqual([0.001, 0.1]);
        expect(spans.lean.ticks).toEqual(inputSpans(half).lean.ticks);
    });

    it("judges a set-up off the grid where an input leaves the type's span or an extra moves", async () => {
        const half = await table("half-roll");
        const book = textBook("half-roll");
        const defaults = extraDefaults("half-roll");
        expect(offGrid(half, book, {}, defaults)).toBe(false);
        expect(offGrid(half, book, { bottomGrip: defaults.bottomGrip }, defaults)).toBe(false);
        expect(offGrid(half, book, { bottomGrip: 0.5 }, defaults)).toBe(true);
        expect(offGrid(half, { ...book, lean: inputSpans(half).lean.most + 0.01 }, {}, defaults)).toBe(true);
        expect(clampPlan(inputSpans(half), { ...book, lean: 1 }).lean).toBe(inputSpans(half).lean.most);
    });

    it("compares extras by value, an absent one as its default, whatever the keys' order", () => {
        const defaults = extraDefaults("drive");
        expect(sameExtras({}, { bottomGrip: defaults.bottomGrip }, defaults)).toBe(true);
        expect(
            sameExtras({ bottomGrip: 0.5, followThrough: 0.1 }, { followThrough: 0.1, bottomGrip: 0.5 }, defaults),
        ).toBe(true);
        expect(sameExtras({}, { bottomGrip: 0.5 }, defaults)).toBe(false);
        expect(sameExtras({ away: false }, {}, defaults)).toBe(true);
        expect(sameExtras({ away: true }, {}, defaults)).toBe(false);
        expect(sameExtras({ jump: true }, {}, defaults)).toBe(false);
        const rush = { ahead: 1, cut: 0 };
        expect(sameExtras({ rush }, { rush: { ...rush } }, defaults)).toBe(true);
        expect(sameExtras({ rush }, {}, defaults)).toBe(false);
        expect(sameExtras({ rush }, { rush: { ...rush, cut: 0.1 } }, defaults)).toBe(false);
        expect(sameExtras({ rush }, { rush: { ...rush, ahead: 2 } }, defaults)).toBe(false);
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
