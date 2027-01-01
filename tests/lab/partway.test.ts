/** A hoop run over more than one stroke (Law 20; docs/superpowers/specs/2027-01-01-partway-hoops-design.md). */
import { describe, expect, it } from "vitest";
import { vec3 } from "../../src/engine/math/vec3";
import { simulateFreeMotion } from "../../src/engine/simulate";
import type { Hoop } from "../../src/engine/types";
import { courtRead, type CourtBall, type Running } from "../../src/lab/court";
import { playFrames, type FramedPlay } from "../../src/lab/frames";
import {
    COURT,
    MATCH_START,
    playedOn,
    roomMade,
    runningOf,
    textBook,
    type CourtPoint,
    type Laid,
} from "../../src/lab/index";
import type { MapType } from "../../src/lab/play";
import { sayPlay } from "../../src/viewer/swung";

const R = COURT.ball.radius;
const HOOP = COURT.hoops.find((h) => h.id === "2") as Hoop;
const { x: X, y: Y } = HOOP.centre;
const ROLLING = COURT.lawn.surfaceAt(HOOP.centre).rollingResistance;
const NORTH: Running = { id: "2", way: 1 };
const SOUTH: Running = { id: "2", way: -1 };

/** A ball `off` (m) north of the middle of hoop 2, rolling north, or south below 0, far enough to go `far` (m). */
const roll = (off: number, far: number, running: Running | null = null): CourtBall => {
    const speed = Math.sign(far) * Math.sqrt(2 * ROLLING * COURT.gravity * Math.abs(far));
    const ball = {
        position: vec3(X, Y + off, R),
        velocity: vec3(0, speed, 0),
        angularVelocity: vec3(-speed / R, 0, 0),
    };
    return courtRead(simulateFreeMotion({ blue: ball }, COURT), "blue", COURT, true, running);
};
const did = ({ deeds }: CourtBall): string[] => deeds.map((d) => d.did);

describe("a ball partway through a hoop", () => {
    it("has started to run it from the side it came in by, its middle past the wires or not", () => {
        for (const far of [0.18, 0.22]) {
            const north = roll(-0.2, far);
            expect([did(north), north.partway]).toEqual([["jaws"], NORTH]);
            const south = roll(0.2, -far);
            expect([did(south), south.partway]).toEqual([["jaws"], SOUTH]);
        }
    });

    it("has not where it does not yet show on the far side, and may run it afresh", () => {
        const short = roll(-0.2, 0.155);
        expect([did(short), short.partway]).toEqual([[], null]);
        expect(did(roll(-0.045, 1))).toEqual(["ran"]);
    });

    it("finishes the run in a later stroke, its middle past the wires or not", () => {
        for (const off of [-0.02, 0.02]) {
            const on = roll(off, 1, NORTH);
            expect([did(on), on.partway]).toEqual([["finished"], null]);
        }
    });

    it("keeps its run while it still shows on the far side, moved on or back", () => {
        for (const far of [0.02, -0.02]) {
            const still = roll(0, far, NORTH);
            expect([did(still), still.partway]).toEqual([["jaws"], NORTH]);
        }
    });

    it("has it to start again once it comes back out", () => {
        for (const off of [-0.02, 0.02]) {
            const back = roll(off, -1, NORTH);
            expect([did(back), back.partway]).toEqual([["back"], null]);
        }
    });

    it("has done nothing to tell of where it goes in and comes back out in one stroke", () => {
        const ball = {
            position: vec3(X, Y - 0.2, R),
            velocity: vec3(0, 0.1, 0),
            angularVelocity: vec3(-0.1 / R, 0, 0),
        };
        const motion = simulateFreeMotion({ blue: ball }, COURT);
        const passage = { kind: "hoop-passage", ball: "blue", hoopId: "2" } as const;
        const events = [
            { ...passage, t: 0.01, direction: 1 } as const,
            { ...passage, t: 0.02, direction: -1 } as const,
        ];
        const read = courtRead({ ...motion, events }, "blue", COURT, true);
        expect([did(read), read.partway]).toEqual([[], null]);
    });

    it("is not said to have run it where nothing is known of how it got there", () => {
        for (const far of [1, -1]) {
            expect(did(roll(0.01, far))).toEqual(["through"]);
        }
        const still = roll(0, 0.02);
        expect([did(still), still.partway]).toEqual([["jaws"], null]);
        expect(did(roll(0, 1, { id: "1", way: 1 }))).toEqual(["through"]);
    });
});

describe("playing on from partway through a hoop", () => {
    const at = (off: number, bearing = 0) => ({ x: X, y: Y + off, bearing });
    const lay = (place: ReturnType<typeof at>, others: readonly CourtPoint[] = MATCH_START.slice(1)): Laid =>
        roomMade({ place, aim: { type: "single-ball", split: 0 }, others });
    const play = (laid: Laid, power: number): FramedPlay => {
        const type = laid.aim.type as MapType;
        const { place: court, others = [] } = laid;
        return playFrames(type, textBook(type), power, 0.6, 10, { court, others, running: runningOf(laid) });
    };
    const known = (laid: Laid): Laid => ({ ...laid, partway: [{ ...NORTH, x: laid.place.x, y: laid.place.y }] });

    it("finishes the run with the next stroke, and says so", () => {
        const laid = known(lay(at(-0.02)));
        const framed = play(laid, 0.3);
        expect(framed.court?.[0]?.deeds.map((d) => d.did)).toEqual(["finished"]);
        const { place: court } = laid;
        const swing = {
            type: "single-ball",
            plan: textBook("single-ball"),
            power: 0.3,
            firmness: 0.6,
            extras: { court },
        };
        expect(sayPlay(swing as never, framed, ["blue"])[0]).toMatch(/^Blue went .* m, finishing its run of hoop 2\.$/);
        expect(playedOn(laid, framed, 0).partway).toEqual([]);
    });

    it("keeps a ball's run while another is played, wherever in the order it then is", () => {
        const waiting = at(0.01);
        const laid: Laid = { ...lay({ x: 12, y: 6, bearing: 0 }, [waiting]), partway: [{ ...NORTH, ...waiting }] };
        expect(runningOf(laid)).toEqual([null, NORTH]);
        const next = playedOn(laid, play(laid, 0.2), 1);
        expect(next.partway).toEqual([{ ...NORTH, x: waiting.x, y: waiting.y }]);
        expect(runningOf(next)).toEqual([null, NORTH]);
    });

    it("loses it where the ball is moved by hand, or is the striker's taken up for a croquet stroke", () => {
        const laid = known(lay(at(-0.02)));
        expect(runningOf(laid)[0]).toEqual(NORTH);
        expect(runningOf({ ...laid, place: at(-0.01) })[0]).toBeNull();
        expect(runningOf({ ...laid, aim: { type: "drive", split: 0 } })[0]).toBeNull();
        // Only turned: the ball has not moved.
        expect(runningOf({ ...laid, place: at(-0.02, 1) })[0]).toEqual(NORTH);
    });
});
