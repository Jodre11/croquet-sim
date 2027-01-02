/** Strokes on the real court (docs/superpowers/specs/2026-12-27-court-map-design.md). */
import { describe, expect, it } from "vitest";
import { vec3 } from "../../src/engine/math/vec3";
import { simulateFreeMotion } from "../../src/engine/simulate";
import type { BallState } from "../../src/engine/types";
import { courtFrame, courtRead, offPosts, type CourtBall } from "../../src/lab/court";
import { playFrames, type FramedPlay } from "../../src/lab/frames";
import {
    COURT,
    EAST_SPAN,
    NORTH_SPAN,
    START,
    YARD,
    canonicalPower,
    flightOf,
    fromAim,
    hoopStart,
    jumpStart,
    onCourt,
    openWorld,
    peelStart,
    pegStart,
    placeFor,
    targetAt,
    textBook,
    type Goal,
    type Place,
} from "../../src/lab/index";
import type { ShotStart } from "../../src/lab/jump";
import type { MapType } from "../../src/lab/play";

const WORLD = openWorld(10);
const R = WORLD.ball.radius;
const DEG = Math.PI / 180;

const played = (type: MapType, { plan, extras, power }: ShotStart, court?: Place): FramedPlay =>
    playFrames(type, plan, power, 1, 10, court === undefined ? extras : { ...extras, court });

/** A ball at (`x`, `y`) rolling truly on `bearing` at `speed` (m/s). */
function rolling(x: number, y: number, bearing: number, speed: number): BallState {
    const [e, n] = [Math.sin(bearing), Math.cos(bearing)];
    return {
        position: vec3(x, y, R),
        velocity: vec3(speed * e, speed * n, 0),
        angularVelocity: vec3((-speed * n) / R, (speed * e) / R, 0),
    };
}
const read = (ball: BallState, striker = true): CourtBall =>
    courtRead(simulateFreeMotion({ blue: ball }, COURT), "blue", COURT, striker);

describe("places on the court", () => {
    it("goes between the court and the aim's own view of it, left of a northward aim being west", () => {
        const place = { x: 10, y: 5, bearing: 70 * DEG };
        const point = onCourt(place, { along: 3, across: 0.5 });
        expect(fromAim(place, point).along).toBeCloseTo(3, 12);
        expect(fromAim(place, point).across).toBeCloseTo(0.5, 12);
        expect(onCourt({ ...place, bearing: 0 }, { along: 0, across: 1 }).x).toBeCloseTo(9, 12);
        expect(onCourt({ ...place, bearing: 90 * DEG }, { along: 1, across: 0 }).x).toBeCloseTo(11, 12);
    });

    it("carries a ball's motion there and back", () => {
        const start = vec3(100, 50, R);
        const frame = courtFrame({ x: 3, y: 4, bearing: 130 * DEG }, start, vec3(0, 1, 0));
        const ball = { position: vec3(100.2, 51, 0.1), velocity: vec3(1, 2, 3), angularVelocity: vec3(-4, 5, 6) };
        const back = frame.back(frame.to(ball));
        for (const key of ["position", "velocity", "angularVelocity"] as const) {
            for (const axis of ["x", "y", "z"] as const) {
                expect(back[key][axis]).toBeCloseTo(ball[key][axis], 10);
            }
        }
        const on = frame.to({ ...ball, velocity: vec3(0, 2, 0) }).velocity;
        expect(Math.atan2(on.x, on.y)).toBeCloseTo(130 * DEG, 12);
    });

    it("finds a place on the court for every hoop and peg the controls offer, and sees it from there", () => {
        for (const kind of ["hoop", "peg"] as const) {
            for (const ahead of [0.06, 0.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
                for (const across of [-0.08, 0, 0.03]) {
                    for (const turn of kind === "peg" ? [0] : [-60, -45, -30, -20, -10, 0, 5, 15, 25, 35, 50, 60]) {
                        const goal: Goal = { kind, ahead, across, turn: turn * DEG };
                        const place = placeFor(goal, START);
                        const seen = targetAt(place)?.goal;
                        expect(place.x).toBeGreaterThanOrEqual(EAST_SPAN.least);
                        expect(place.y).toBeGreaterThanOrEqual(NORTH_SPAN.least);
                        expect(seen?.kind).toBe(kind);
                        expect(seen?.ahead).toBeCloseTo(ahead, 9);
                        expect(seen?.across).toBeCloseTo(across, 9);
                        expect(seen?.turn).toBeCloseTo(turn * DEG, 9);
                    }
                }
            }
        }
        expect(targetAt(START)).toBeNull();
    });

    it("keeps to the hoop it is already at, run the way it is being run", () => {
        // Hoop 4 from the north, as it is run in order.
        const place = { x: 19.2024, y: 8.4, bearing: Math.PI };
        expect(targetAt(place)).toMatchObject({ id: "4", goal: { kind: "hoop" } });
        const nearer = placeFor({ kind: "hoop", ahead: 1, across: 0.02, turn: 10 * DEG }, place);
        expect(targetAt(nearer)?.id).toBe("4");
        expect(nearer.y).toBeGreaterThan(6.4008);
    });
});

describe("a stroke on the court", () => {
    it("rolls out as on the open lawn where nothing is in the way", () => {
        const start = { plan: textBook("drive"), extras: {}, power: 0.6 * canonicalPower("drive", WORLD) };
        const open = played("drive", start);
        const court = played("drive", start, { ...START, bearing: 0 });
        expect(open.court).toBeNull();
        expect(court.rejected).toBeNull();
        expect(court.goal).toBeNull();
        const [a, b] = [open.frames.at(-1)?.lawn, court.frames.at(-1)?.lawn];
        a?.forEach((p, i) => {
            expect(b?.[i]?.along).toBeCloseTo(p.along, 3);
            expect(b?.[i]?.across).toBeCloseTo(p.across, 3);
        });
        expect(court.court?.map((ball) => ball.left)).toEqual([null, null]);
    });

    it("runs any hoop as it runs one on the open lawn, from either side", () => {
        const start = { ...hoopStart(WORLD), power: 0.6 };
        const open = played("single-ball", start).goal;
        expect(open?.balls[0]?.run).toBe("ran");
        for (const place of [
            placeFor(start.extras.goal as Goal, START),
            { x: 12.8016, y: 9.6012 + 2, bearing: Math.PI },
        ]) {
            const { goal, court } = played("single-ball", start, place);
            expect(goal?.id).toBe(targetAt(place)?.id);
            expect(goal?.balls[0]?.run).toBe("ran");
            expect(goal?.balls[0]?.past).toBeCloseTo(open?.balls[0]?.past as number, 2);
            expect(court?.[0]?.deeds).toMatchObject([{ id: goal?.id, did: "ran", way: place.bearing === 0 ? 1 : -1 }]);
        }
    });

    it("peels and pegs there too", () => {
        const peel = peelStart(WORLD);
        const peeled = played("drive", peel, placeFor(peel.extras.goal as Goal, START)).court;
        expect(peeled?.[1]?.deeds.map((d) => d.did)).toContain("ran");
        const peg = pegStart(WORLD);
        const pegged = played("single-ball", peg, placeFor(peg.extras.goal as Goal, START));
        expect(pegged.goal).toMatchObject({ kind: "peg", id: "peg" });
        expect(pegged.court?.[0]?.deeds[0]).toMatchObject({ id: "peg", did: "hit" });
    });

    it("refuses balls lying off the court or on a hoop", () => {
        const drive = { plan: textBook("drive"), extras: {}, power: canonicalPower("drive", WORLD) };
        const at = (x: number, y: number, bearing = 0): string | null =>
            played("drive", drive, { x, y, bearing }).rejected;
        expect(at(5, NORTH_SPAN.most)).toMatch(/off the court/);
        expect(at(6.35, 6.4)).toMatch(/lies where hoop 1 stands/);
        expect(at(6.4008, 6.4008 + 0.1)).toBeNull();
    });

    it("tells of the mallet swung into a hoop the stroke is not at", () => {
        const start = { plan: textBook("single-ball"), extras: {}, power: 1 };
        const meets = (x: number, y: number, bearing: number): Pick<FramedPlay, "malletMeets" | "malletEarly"> => {
            const { malletMeets, malletEarly } = played("single-ball", start, { x, y, bearing });
            return { malletMeets, malletEarly };
        };
        // Edge-on to hoop 1, its near wire 0.24 m ahead, which sends the ball aside; then 1 m off.
        expect(meets(6.4008 - 0.3, 6.4008 + 0.03, 90 * DEG)).toEqual({ malletMeets: ["1"], malletEarly: [] });
        expect(meets(6.4008 - 1, 6.4008, 90 * DEG)).toEqual({ malletMeets: [], malletEarly: [] });
        // With it as near behind, the mallet comes down through it.
        expect(meets(6.4008 - 0.3, 6.4008, 270 * DEG)).toEqual({ malletMeets: ["1"], malletEarly: ["1"] });
    });

    it("still tells of a jump that is over before the ball hits a hoop", () => {
        const framed = played("single-ball", jumpStart(), { x: 6.4008 - 0.09, y: 6.4008 - 5, bearing: 0 });
        const [hit] = framed.court?.[0]?.deeds ?? [];
        expect(hit).toMatchObject({ id: "1", did: "hit" });
        expect(flightOf(framed)?.landedBy).toBeLessThan(framed.impactEnd + (hit?.at as number));
    });

    it("keeps a ball put into a wire by no more than a rounding just clear of it", () => {
        const { centre, radius } = COURT.peg;
        const near = offPosts({ x: centre.x + R + radius - 1e-4, y: centre.y });
        expect(near.x - centre.x).toBeGreaterThanOrEqual(R + radius);
        expect(near.x - centre.x).toBeCloseTo(R + radius, 5);
        const clear = { x: centre.x + 0.2, y: centre.y };
        expect(offPosts(clear)).toBe(clear);
    });
});

describe("what a ball did on the court", () => {
    it("leaves over a boundary and comes back on the yard-line nearest to where it left (Law 15.1.1)", () => {
        const east = read(rolling(24, 10, 80 * DEG, 4));
        expect(east.left?.side).toBe("east");
        expect(east.left?.x).toBeCloseTo(COURT.lawn.width - R, 6);
        expect(east.placed?.x).toBeCloseTo(COURT.lawn.width - YARD, 9);
        expect(east.placed?.y).toBeCloseTo(east.left?.y as number, 9);
        // Within a yard of the corner, the corner spot.
        const corner = read(rolling(0.5, 30, 0, 4));
        expect(corner.left?.side).toBe("north");
        expect(corner.placed).toEqual({ x: YARD, y: COURT.lawn.length - YARD });
    });

    it("brings in from the yard-line area any ball but the striker's (Laws 14.1 and 14.2)", () => {
        const ball = rolling(0.4, 12, 0, 0);
        expect(read(ball, true).placed).toBeNull();
        expect(read(ball, false).placed).toEqual({ x: YARD, y: 12 });
        expect(read(rolling(5, 12, 0, 0), false).placed).toBeNull();
    });

    it("tells every hoop run on the way, in order", () => {
        // Up the west side: hoop 1, then hoop 2, and off the north boundary.
        const { deeds, left } = read(rolling(6.4008, 4, 0, 9));
        expect(deeds.map((d) => [d.id, d.did])).toEqual([
            ["1", "ran"],
            ["2", "ran"],
        ]);
        expect(left?.side).toBe("north");
    });

    it("tells a wire hit, and a ball left in the jaws", () => {
        expect(read(rolling(6.4008 + 0.056, 5, 0, 3)).deeds[0]).toMatchObject({ id: "1", did: "hit" });
        const speeds = Array.from({ length: 20 }, (_, i) => 1.16 + i * 0.002);
        expect(speeds.some((v) => read(rolling(6.4008, 5, 0, v)).deeds.at(-1)?.did === "jaws")).toBe(true);
    });
});

/** Every one of the four balls is on the lawn, whatever the stroke (the user, 2026-12-28). */
describe("the balls lying about a stroke", () => {
    const place = { ...START, bearing: 30 * DEG };
    const start = { plan: textBook("single-ball"), extras: {}, power: canonicalPower("single-ball", WORLD) };
    const alone = played("single-ball", start, place);
    const among = (...points: { along: number; across: number }[]): FramedPlay =>
        played("single-ball", { ...start, extras: { others: points.map((p) => onCourt(place, p)) } }, place);

    it("leaves a stroke that meets none as it was, and them where they lie", () => {
        const framed = among({ along: 2, across: 1 }, { along: -1, across: 0 }, { along: 4, across: -2 });
        expect(framed.rejected).toBeNull();
        expect(framed.others.map(({ id }) => id)).toEqual(["red", "black", "yellow"]);
        expect(framed.others.map(({ travel }) => travel)).toEqual([0, 0, 0]);
        expect(framed.frames.at(-1)?.lawn).toEqual(alone.frames.at(-1)?.lawn);
        expect(framed.court).toHaveLength(4);
        for (const frame of [framed.frames[0], framed.frames.at(-1)]) {
            expect(frame?.others?.[0]?.along).toBeCloseTo(2, 3);
            expect(frame?.others?.[0]?.across).toBeCloseTo(1, 3);
        }
    });

    it("hits one in its way as the balls roll, and says how far that goes", () => {
        const framed = among({ along: 2, across: 1 }, { along: 3, across: 0 });
        const [missed, hit] = framed.others;
        expect(missed?.travel).toBe(0);
        expect(hit?.id).toBe("black");
        expect(hit?.travel).toBeGreaterThan(0.5);
        const end = (f: FramedPlay): number => f.frames.at(-1)?.lawn[0]?.along ?? NaN;
        expect(end(framed)).toBeLessThan(end(alone));
        expect(framed.frames.at(-1)?.others?.[1]?.along).toBeCloseTo(3 + (hit?.travel ?? NaN), 1);
    });

    it("refuses one lying where another does", () => {
        expect(among({ along: 0, across: R }).rejected).toMatch(/one place/);
    });

    it("lies about croquet strokes and cannons too", () => {
        const drive = { plan: textBook("drive"), extras: { others: [{ x: 3, y: 3 }] }, power: 0.5 };
        const third = { apart: 5e-5, turn: -90 * DEG };
        expect(played("drive", drive, START).others.map(({ id }) => id)).toEqual(["black"]);
        const cannon = { ...drive, extras: { ...drive.extras, third } };
        expect(played("drive", cannon, START).others.map(({ id }) => id)).toEqual(["yellow"]);
        const rush = { ...start, extras: { rush: { ahead: 1, cut: 0 }, others: [{ x: 3, y: 3 }] } };
        expect(played("single-ball", rush, START).others.map(({ id }) => id)).toEqual(["black"]);
    });
});
