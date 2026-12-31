import { describe, expect, it } from "vitest";
import { plannedSpeed } from "../../src/engine/swing/buildContact";
import { defaultProfile } from "../../src/engine/swing/profile";
import { STOPPED_AT } from "../../src/lab/finish";
import { playFrames } from "../../src/lab/frames";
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

    it("stop the mallet short of upright at the finish, the balls as they were", () => {
        const firmness = defaultProfile.shape["single-ball"].holdFirmness;
        const swung = (power: number) => {
            const { frames, sample, strokeEnd } = playFrames("single-ball", textBook("single-ball"), power, firmness);
            const after = frames.filter((f) => f.t > 0 && f.t <= strokeEnd);
            return { sample, pitches: after.map((f) => f.head.pitch), times: after.map((f) => f.t) };
        };
        const { sample, pitches, times } = swung(HARDEST);
        // It used to go over the top and round: a pitch past π, then negative.
        expect(Math.max(...pitches)).toBeCloseTo(STOPPED_AT, 1);
        expect(pitches.at(-1)).toBeCloseTo(STOPPED_AT, 1);
        pitches.slice(1).forEach((p, i) => expect(p).toBeGreaterThan((pitches[i] as number) - 0.01));
        // It slows to rest: the shaft turns far slower at the last than as it passes level.
        const level = pitches.findIndex((p) => p > Math.PI / 2);
        const turn = (i: number): number =>
            ((pitches[i] as number) - (pitches[i - 1] as number)) / ((times[i] as number) - (times[i - 1] as number));
        expect(turn(pitches.length - 1)).toBeLessThan(turn(level) / 3);
        expect(sample.byLawn[10]).toEqual(play("single-ball", HARDEST).byLawn[10]);
        // A swing that ends of itself is left to: 106° at strength 2.
        expect((Math.max(...swung(2).pitches) * 180) / Math.PI).toBeCloseTo(106, 0);
    });

    it("end there", () => {
        expect(play("drive", HARDEST + 0.01)).toMatchObject({ klass: "superhuman" });
    });
});
