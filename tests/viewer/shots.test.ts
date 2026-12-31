import { describe, expect, it } from "vitest";
import { ownShot, standing, type Aim } from "../../src/lab/setUp";
import { BALLS, withBalls, type Balls } from "../../src/viewer/balls";
import { POSITIONS, SHOTS, laidOut, playable, shotOf, shotsOn, startOn, usualShot } from "../../src/viewer/shots";
import { nextStage } from "../../src/viewer/stages";

const DRIVE = shotOf("drive");
const aimOf = (id: string): Aim => {
    const shot = shotOf(id);
    return ownShot(shot.type, shot.start(10)).aim;
};
const offered = (aim: Aim): string[] => shotsOn(aim, usualShot(aim)).map(({ id }) => id);

/** The three stages design (2026-12-28): the lawn is laid out in the aim, and the shot chosen from what it allows. */
describe("the shots a lawn allows", () => {
    it("offers croquet strokes to touching balls, and cannons only to three", () => {
        const two = offered(aimOf("drive"));
        expect(two).toEqual(["drive", "stop-ac", "half-roll", "full-roll", "pass-roll"]);
        expect(offered(aimOf("wafer"))).toEqual([...two, "wafer", "corner-cannon"]);
        expect(offered(aimOf("bombard"))).toEqual(two);
    });

    it("offers the same shots at another ball, and the glancing shot only at a near hoop", () => {
        const one = offered(aimOf("single-ball"));
        expect(one).toEqual(["single-ball", "jump", "hammer"]);
        expect(offered(aimOf("rush"))).toEqual(one);
        expect(offered(aimOf("roquet"))).toEqual(one);
        expect(offered(aimOf("hoop"))).toEqual(one);
        expect(offered(aimOf("glance"))).toEqual([...one, "glance"]);
    });

    it("always has a usual shot, whatever the balls", () => {
        for (const balls of Object.keys(BALLS) as Balls[]) {
            const aim = withBalls(aimOf("drive"), balls);
            expect(playable(usualShot(aim), aim)).toBe(true);
        }
    });

    it("lays a match out first, association or golf croquet, on a single ball", () => {
        expect(POSITIONS.slice(0, 2).map(({ position }) => position)).toEqual([
            "start of an AC match",
            "start of a GC match",
        ]);
        expect(offered(aimOf("gc-start"))).toEqual(offered(aimOf("single-ball")));
    });

    it("lays out only lawns that the shot played there can be played on", () => {
        for (const { id, plays } of POSITIONS) {
            const aim = aimOf(id);
            const shot = shotOf(plays ?? id);
            expect(shotsOn(aim, DRIVE)).toContain(shot);
        }
    });

    it("plays a lawn's shot as the shot itself is played", () => {
        for (const position of SHOTS.filter(({ plays }) => plays !== undefined)) {
            const start = ownShot(position.type, position.start(10));
            const { shot, own, stroke } = laidOut(position, 10);
            expect(shot.id).toBe(position.plays);
            expect(own).toEqual(ownShot(shot.type, startOn(shot, start.aim, 10)));
            expect(stroke.swing.power).toBe(start.swing.power);
            expect(standing(own, stroke), position.id).toBeCloseTo(standing(start, start), 12);
            expect(stroke.setUp.up, position.id).toBeCloseTo(start.setUp.up, 12);
            expect(stroke.swing.carry, position.id).toBeCloseTo(start.swing.carry, 12);
        }
    });

    it("leaves the lawn as it lies when another shot is chosen", () => {
        const aim = { ...aimOf("wafer"), split: 0.6 };
        const half = shotOf("half-roll");
        const own = ownShot(half.type, startOn(half, aim, 10));
        expect(own.aim).toEqual({ ...aim, type: "half-roll" });
    });
});

describe("the stages", () => {
    it("go from the aim to the set-up to the swing", () => {
        expect(nextStage("aim")).toBe("setUp");
        expect(nextStage("setUp")).toBe("swing");
        expect(nextStage("swing")).toBeNull();
    });
});
