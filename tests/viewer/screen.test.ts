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
