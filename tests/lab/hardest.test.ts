import { describe, expect, it } from "vitest";
import { plannedSpeed } from "../../src/engine/swing/buildContact";
import { defaultProfile } from "../../src/engine/swing/profile";
import { openWorld } from "../../src/lab/lawn";
import { HARDEST, MAP_TYPES, mapSetup, playJudged, textBook, type MapType } from "../../src/lab/play";

// Strengths past a full backswing at full effort (mallet topspin design §7).

const WORLD = openWorld(10);
/** The head's planned speed (m/s) as it meets the ball. */
const speedAt = (type: MapType, power: number): number => plannedSpeed(mapSetup(type, textBook(type), power), WORLD);
const play = (type: MapType, power: number) => playJudged(type, textBook(type), power, [10], "preset").sample;

describe("the hardest strokes (mallet topspin design §7)", () => {
    it("leave the body as it is at every strength up to 2", () => {
        for (const type of MAP_TYPES) {
            for (const power of [0.2, 1, 1.5, 2]) {
                expect(mapSetup(type, textBook(type), power).profile.body, type).toEqual(defaultProfile.body);
            }
        }
    });

    it("go on from strength 2 without a step, and harder all the way", () => {
        for (const type of MAP_TYPES) {
            const speeds = [2, 2 + 1e-6, 2.25, 2.5, 2.75, HARDEST].map((power) => speedAt(type, power));
            expect((speeds[1] as number) - (speeds[0] as number), type).toBeLessThan(1e-4);
            for (let i = 1; i < speeds.length; i++) {
                expect(speeds[i], `${type} ${i}`).toBeGreaterThan(speeds[i - 1] as number);
            }
        }
    });

    it("take the head a metre up on a single ball, and less high with the hands low", () => {
        const rise = (type: MapType): number => mapSetup(type, textBook(type), HARDEST).stroke.backswing as number;
        expect(rise("single-ball")).toBeCloseTo(1, 2);
        expect(rise("full-roll")).toBeLessThan(0.75);
        expect(rise("full-roll")).toBeGreaterThan(defaultProfile.body.headRiseLimit);
    });

    it("send a single ball well over the far boundary, and the croqueted ball of a drive", () => {
        const single = play("single-ball", HARDEST);
        expect(single.klass).toBeNull();
        expect(single.byLawn[10]?.range).toBeGreaterThan(45);
        const drive = play("drive", HARDEST);
        expect(drive.klass).toBeNull();
        const { range, ratio } = drive.byLawn[10] as { range: number; ratio: number };
        expect(range * ratio).toBeGreaterThan(40);
        // The drive stays a drive: 3.48 at strength 2.
        expect(ratio).toBeGreaterThan(3.2);
        expect(ratio).toBeLessThan(3.6);
    });

    it("end there", () => {
        expect(play("drive", HARDEST + 0.01)).toMatchObject({ klass: "superhuman" });
    });
});
