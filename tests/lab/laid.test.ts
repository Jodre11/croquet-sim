import { describe, expect, it } from "vitest";
import {
    AC_FIRST,
    COURT,
    EAST_SPAN,
    GC_FIRST,
    GC_START,
    inGcYard,
    MATCH_START,
    NORTH_SPAN,
    YARD,
    beyondHoop,
    clearOfPosts,
    fromAim,
    onBaulk,
    staysOn,
    type CourtPoint,
} from "../../src/lab/court";
import {
    AC_WAITING,
    BROUGHT,
    GC_WAITING,
    SPLIT_MOST,
    aimedAt,
    ballTo,
    broughtOn,
    croquetFrom,
    draggedTo,
    goneRound,
    guidesOf,
    joinedIn,
    liesOf,
    lineOf,
    mayLie,
    offCourt,
    onBaulkBy,
    parted,
    playedOn,
    putOn,
    relaid,
    roomMade,
    struckBy,
    turnOf,
    turnedBySome,
    turns,
    waitsAt,
    withoutBall,
    type Guide,
    type Laid,
} from "../../src/lab/laid";
import { playFrames } from "../../src/lab/frames";
import { ownShot, playOf } from "../../src/lab/setUp";
import { shotOf } from "../../src/viewer/shots";
import { CUT_MOST, RUSH_LEAST } from "../../src/lab/rush";
import { BOMBARD_LEAST, NEAR_LEAST, TOUCHING, nearGap, type ThirdBall } from "../../src/lab/third";

const DEG = Math.PI / 180;
const R = COURT.ball.radius;
/** Balls "touching" in play lie up to 0.8 mm apart, by the split (croquetGapAt). */
const TOUCH = 1e-3;
const place = { x: 9, y: 12, bearing: 20 * DEG };

const PAIR: Laid = { place, aim: { type: "drive", split: 15 * DEG } };
const withThird = (third: ThirdBall): Laid => ({ place, aim: { ...PAIR.aim, third } });
const CANNON = withThird({ apart: TOUCHING, turn: -90 * DEG });
const BOMBARD = withThird({ apart: 3, turn: 10 * DEG });
const RUSH: Laid = { place, aim: { type: "single-ball", split: 0, rush: { ahead: 2, cut: 30 * DEG } } };
const SINGLE: Laid = { place, aim: { type: "single-ball", split: 0 } };

const apart = (a: CourtPoint | undefined, b: CourtPoint | undefined): number =>
    a === undefined || b === undefined ? NaN : Math.hypot(a.x - b.x, a.y - b.y);
/** How far each ball but the striker's moved from `a` to `b`. */
const moved = (a: Laid, b: Laid): number[] =>
    liesOf(a)
        .slice(1)
        .map((lie, i) => apart(lie, liesOf(b)[i + 1]));

/** The user, 2026-12-28: the striker's ball goes round the croqueted, which stays, and the aim comes last. */
describe("laying a stroke's balls", () => {
    it("moves no ball while the aim turns", () => {
        for (const laid of [PAIR, CANNON, BOMBARD, RUSH, SINGLE]) {
            for (const by of [-4, 4]) {
                const aimed = aimedAt(laid, (20 + by) * DEG);
                expect(aimed.place.x).toBe(9);
                expect(aimed.place.y).toBe(12);
                expect(Math.max(0, ...moved(laid, aimed))).toBeLessThan(TOUCH);
            }
        }
        expect(aimedAt(SINGLE, 300 * DEG).place.bearing).toBeCloseTo(300 * DEG, 9);
        expect(aimedAt(PAIR, 60 * DEG).place.bearing).toBeCloseTo(60 * DEG, 9);
    });

    it("stops the aim where it would no longer move the ball played at", () => {
        const line = lineOf(PAIR);
        expect(line).toBeCloseTo(5 * DEG, 9);
        for (const side of [1, -1]) {
            const pair = aimedAt(PAIR, line + side * 120 * DEG);
            expect(pair.aim.split).toBeCloseTo(side * SPLIT_MOST, 9);
            expect(pair.place.bearing).toBeCloseTo((line + side * SPLIT_MOST + 2 * Math.PI) % (2 * Math.PI), 9);
            expect(aimedAt(RUSH, (20 + side * 120) * DEG).aim.rush?.cut).toBeCloseTo(side * CUT_MOST, 9);
        }
    });

    it("takes the striker's ball round the croqueted, touching it, and its aim with it", () => {
        const [, fixed] = liesOf(PAIR) as [CourtPoint, CourtPoint];
        for (const [x, y, line] of [
            [-1, 0, 90],
            [0, -3, 0],
            [2, 0, 270],
            [0, 1, 180],
        ] as const) {
            const round = ballTo(PAIR, 0, { x: fixed.x + x, y: fixed.y + y });
            expect(Math.cos(lineOf(round) - line * DEG)).toBeCloseTo(1, 9);
            expect(moved(PAIR, round)[0]).toBeLessThan(1e-9);
            expect(apart(round.place, fixed)).toBeGreaterThanOrEqual(2 * R);
            expect(apart(round.place, fixed)).toBeLessThan(2 * R + TOUCH);
            expect(round.aim.split).toBe(PAIR.aim.split);
        }
    });

    it("puts the aim back in line once a joined ball is moved, by however little (the user, 2026-12-30)", () => {
        const step = 0.02 * DEG;
        for (const laid of [PAIR, CANNON]) {
            const lies = liesOf(laid);
            const split = 20 * DEG;
            const wide = aimedAt(laid, lineOf(laid) + split);
            expect(wide.aim.split).toBeCloseTo(split, 9);
            for (const i of lies.keys()) {
                const lie = lies[i] as CourtPoint;
                const next = draggedTo(wide, wide, i, { x: lie.x + 0.02, y: lie.y + 0.01 }, BROUGHT);
                expect(next.aim.split).toBe(0);
                expect(next.place.bearing).toBeCloseTo(lineOf(next), 9);
                expect(turnedBySome(wide, i, step).aim.split).toBe(i === 1 ? wide.aim.split : 0);
            }
            expect(turnedBySome(wide, "aim", step).aim.split).toBeCloseTo(split + step, 9);
        }
        // A ball on its own does not touch it, but one that joins them does.
        const wide: Laid = { ...aimedAt(PAIR, lineOf(PAIR) + 20 * DEG), others: [{ x: 5, y: 20 }] };
        expect(draggedTo(wide, wide, 2, { x: 6, y: 21 }, BROUGHT).aim).toEqual(wide.aim);
        const [, red] = liesOf(wide) as [CourtPoint, CourtPoint];
        const joined = draggedTo(wide, wide, 2, { x: red.x + 0.12, y: red.y }, BROUGHT);
        expect([joinedIn(joined), joined.aim.split]).toEqual([3, 0]);
        // Taken on past in the same drag, it leaves the aim as it was.
        expect(draggedTo(wide, joined, 2, { x: 6, y: 21 }, BROUGHT).aim).toEqual(wide.aim);
    });

    it("leaves a third ball where it lies, and stops the striker's ball short of it", () => {
        for (const laid of [CANNON, BOMBARD]) {
            expect(Math.max(...moved(laid, goneRound(laid, 20 * DEG)))).toBeLessThan(1e-9);
        }
        const stopped = goneRound(CANNON, -60 * DEG);
        expect(Math.max(...moved(CANNON, stopped))).toBeLessThan(1e-9);
        expect(nearGap(stopped.aim.third as ThirdBall, stopped.aim.split, R)).toBeGreaterThan(0);
        expect(lineOf(stopped)).not.toBeCloseTo(lineOf(goneRound(PAIR, -60 * DEG)), 3);
    });

    it("keeps a cannon's third ball clear of the striker's however wide the aim", () => {
        const nearest = goneRound(CANNON, -60 * DEG);
        for (const split of [-89, -45, 0, 45, 89]) {
            const { third, split: wide } = aimedAt(nearest, lineOf(nearest) + split * DEG).aim;
            expect(wide).toBeCloseTo(split * DEG, 9);
            expect(nearGap(third as ThirdBall, wide, R)).toBeGreaterThan(NEAR_LEAST - 1e-9);
        }
    });

    it("moves the pair, and a cannon's third, by the croqueted ball, and leaves a ball to bombard", () => {
        const by = { x: 1.5, y: -2 };
        for (const laid of [PAIR, CANNON, BOMBARD]) {
            const [, other] = liesOf(laid) as [CourtPoint, CourtPoint];
            const next = ballTo(laid, 1, { x: other.x + by.x, y: other.y + by.y });
            expect(apart(next.place, { x: 10.5, y: 10 })).toBeLessThan(1e-9);
            expect(next.place.bearing).toBe(place.bearing);
            const steps = moved(laid, next);
            expect(steps[0]).toBeCloseTo(2.5, 9);
            if (laid === CANNON) {
                expect(steps[1]).toBeCloseTo(2.5, 9);
            }
            if (laid === BOMBARD) {
                expect(steps[1]).toBeLessThan(1e-9);
            }
        }
    });

    it("moves a third ball alone, touching still in a cannon, clear of the croqueted for a bombard", () => {
        const [, other, third] = liesOf(BOMBARD) as [CourtPoint, CourtPoint, CourtPoint];
        const to = { x: third.x + 0.4, y: third.y + 1 };
        const bombard = ballTo(BOMBARD, 2, to);
        expect(apart(liesOf(bombard)[2], to)).toBeLessThan(1e-9);
        expect(bombard.place).toBe(BOMBARD.place);
        expect(ballTo(BOMBARD, 2, other).aim.third?.apart).toBe(BOMBARD_LEAST);
        const cannon = ballTo(CANNON, 2, { x: other.x - 1, y: other.y });
        expect(cannon.aim.third?.apart).toBe(TOUCHING);
        expect(cannon.aim.third?.turn).toBeCloseTo(95 * DEG, 9);
    });

    it("moves either ball of a rush alone, still aimed at the same side of it", () => {
        const [, other] = liesOf(RUSH) as [CourtPoint, CourtPoint];
        const from = ballTo(RUSH, 0, { x: 7, y: 11 });
        expect(moved(RUSH, from)[0]).toBeLessThan(1e-9);
        expect(from.place).toMatchObject({ x: 7, y: 11 });
        expect(from.aim.rush?.cut).toBeCloseTo(30 * DEG, 9);
        const to = { x: other.x - 3, y: other.y + 1 };
        const at = ballTo(RUSH, 1, to);
        expect(apart(liesOf(at)[1], to)).toBeLessThan(1e-9);
        expect(at.place).toMatchObject({ x: 9, y: 12 });
        // Nearer than a rush is played from, it goes no further.
        expect(ballTo(RUSH, 1, { x: 9, y: 12 + RUSH_LEAST / 2 })).toBe(RUSH);
    });

    it("keeps the striker's ball on the court", () => {
        const edge: Laid = { place: { x: 5, y: 0.06, bearing: 90 * DEG }, aim: { type: "drive", split: 0 } };
        expect(goneRound(edge, -90 * DEG)).toBe(edge);
        expect(ballTo(SINGLE, 0, { x: -3, y: 50 }).place.x).toBeGreaterThan(0);
        expect(ballTo(SINGLE, 0, { x: -3, y: 50 }).place.y).toBeLessThan(COURT.lawn.length);
    });

    it("guides the eye down the aim, through the balls' centres, and where the notch points", () => {
        const of = (laid: Laid): unknown[] => guidesOf(laid).map((g) => [g.of, Math.round(g.bearing / DEG)]);
        expect(of(SINGLE)).toEqual([["aim", 20]]);
        expect(of(RUSH)).toEqual([
            ["aim", 20],
            [1, 350],
        ]);
        expect(of(PAIR)).toEqual([
            ["aim", 20],
            [1, 5],
            ["notch", 95],
        ]);
        // Aimed to the other side of the croqueted ball, the notch is the other one.
        expect(of(aimedAt(PAIR, 350 * DEG))).toEqual([
            ["aim", 350],
            [1, 5],
            ["notch", 275],
        ]);
        expect(of(CANNON)).toHaveLength(4);
        expect(of(BOMBARD)).toHaveLength(3);
    });
});

/** The user, 2026-12-28: a match starts with blue on the baulk line and the other three on the south boundary. */
describe("the balls not in the stroke", () => {
    const MATCH: Laid = {
        place: { ...(MATCH_START[0] as CourtPoint), bearing: 0 },
        aim: { type: "single-ball", split: 0 },
        others: MATCH_START.slice(1),
    };
    const nearest = (laid: Laid): number => {
        const lies = liesOf(laid);
        return Math.min(...lies.flatMap((a, i) => lies.slice(i + 1).map((b) => apart(a, b))));
    };

    it("lie apart on the south boundary as a match starts, the first ball on the baulk line", () => {
        expect(liesOf(MATCH).map(({ x, y }) => ({ x, y }))).toEqual(MATCH_START);
        expect(MATCH_START).toHaveLength(4);
        for (const [i, { x, y }] of MATCH_START.entries()) {
            expect(y).toBe(i === 0 ? YARD : NORTH_SPAN.least);
            expect(x).toBeGreaterThan(YARD);
            expect(x).toBeLessThan(COURT.lawn.width / 2);
        }
        expect(nearest(MATCH)).toBeGreaterThan(1);
    });

    /** The user, 2026-12-29: golf croquet starts another way; its Rule 5(b), within a yard of corner IV. */
    it("wait on the east boundary as a golf croquet match starts, the first ball in corner IV aimed before hoop 1", () => {
        const gc: Laid = { ...MATCH, place: GC_FIRST, others: GC_START.slice(1) };
        expect(liesOf(gc).map(({ x, y }) => ({ x, y }))).toEqual(GC_START);
        expect(GC_START).toHaveLength(4);
        expect(apart(GC_START[0], { x: COURT.lawn.width, y: 0 })).toBeLessThan(YARD);
        expect(nearest(gc)).toBeGreaterThan(1);
        for (const lie of GC_START.slice(1)) {
            expect(lie.x).toBe(EAST_SPAN.most);
            // Well to the right of the shot, and none of them in its way.
            expect(fromAim(GC_FIRST, lie).across).toBeLessThan(-1);
        }
        const hoop = COURT.hoops.find(({ id }) => id === "1")?.centre as CourtPoint;
        const before = fromAim(GC_FIRST, { x: hoop.x, y: hoop.y - 1 });
        expect(before.across).toBeCloseTo(0, 9);
        expect(before.along).toBeGreaterThan(15);
        // Every other hoop and the peg stands clear of that line.
        for (const { x, y } of [...COURT.hoops.map(({ centre }) => centre), COURT.peg.centre]) {
            expect(Math.abs(fromAim(GC_FIRST, { x, y }).across)).toBeGreaterThan(0.5);
        }
    });

    it("stay where they are as the stroke's balls and the aim move", () => {
        for (const next of [aimedAt(MATCH, 1), ballTo(MATCH, 0, { x: 3, y: 3 })]) {
            expect(next.others).toBe(MATCH.others);
        }
        const pair = relaid(MATCH, { type: "drive", split: 0 });
        expect(goneRound(pair, 1).others).toBe(pair.others);
        expect(ballTo(pair, 1, { x: 12, y: 12 }).others).toBe(pair.others);
    });

    it("are dragged alone, anywhere on the court but into another ball", () => {
        const moved = ballTo(MATCH, 3, { x: 20, y: 30 });
        expect(moved.others).toEqual([...MATCH_START.slice(1, 3), { x: 20, y: 30 }]);
        for (const target of MATCH_START.slice(0, 3)) {
            const onto = ballTo(MATCH, 3, target);
            expect(nearest(onto)).toBeGreaterThan(2 * R);
            expect(apart(liesOf(onto)[3], target)).toBeLessThan(2 * R + TOUCH);
        }
        const out = liesOf(ballTo(MATCH, 3, { x: -5, y: -5 }))[3] as CourtPoint;
        expect(Math.min(out.x, out.y)).toBeGreaterThan(0);
        // Nor is the striker's ball dragged into one of them.
        expect(ballTo(MATCH, 0, MATCH_START[2] as CourtPoint)).toBe(MATCH);
    });

    it("are croqueted and rushed from where they lie, the striker's ball going to them", () => {
        const pair = relaid(MATCH, { type: "drive", split: 0 });
        expect(pair.place.bearing).toBe(0);
        // The red ball is on the boundary: it comes straight in to the yard-line, the striker's behind it (Law 15.1.2).
        const [behind, croqueted] = liesOf(pair) as [CourtPoint, CourtPoint];
        expect(croqueted.y).toBeCloseTo(YARD, 9);
        expect(behind.y).toBeLessThan(YARD - 2 * R);
        expect(croqueted.x).toBeCloseTo(MATCH_START[1]?.x ?? NaN, 9);
        const inside = ballTo(MATCH, 1, { x: 15, y: 9 });
        expect(apart(liesOf(relaid(inside, pair.aim))[1], { x: 15, y: 9 })).toBeLessThan(TOUCH);
        const rush = relaid(MATCH, { type: "single-ball", split: 0, rush: { ahead: 1, cut: 0 } });
        expect(apart(liesOf(rush)[1], MATCH_START[1])).toBeLessThan(1e-9);
        expect(rush.place.x).toBe(MATCH.place.x);
        expect(rush.place.y).toBe(MATCH.place.y);
        for (const laid of [pair, rush]) {
            expect(liesOf(laid).slice(2)).toEqual(MATCH_START.slice(2));
        }
    });

    it("are four whatever the stroke, and none touches when it leaves one", () => {
        const pair = relaid(MATCH, { type: "drive", split: 0 });
        const cannon = relaid(pair, { ...pair.aim, third: { apart: TOUCHING, turn: -90 * DEG } });
        const back = relaid(cannon, { type: "single-ball", split: 0 });
        for (const laid of [pair, cannon, back]) {
            expect(liesOf(laid)).toHaveLength(4);
        }
        expect(nearest(back)).toBeGreaterThan(2 * R + 0.05);
        const heap = roomMade({ ...MATCH, others: [MATCH.place, MATCH.place, MATCH.place] });
        expect(nearest(heap)).toBeGreaterThan(2 * R);
    });
});

/** The user, 2026-12-28: a ball brought to another sticks to it, and is the striker's; a third is the other ball. */
describe("joining balls", () => {
    const OPEN: Laid = {
        place: { x: 10, y: 10, bearing: 1 },
        aim: { type: "single-ball", split: 0 },
        others: [
            { x: 10, y: 14 },
            { x: 14, y: 10 },
            { x: 14, y: 14 },
        ],
        order: [0, 1, 2, 3],
    };
    const near = ({ x, y }: CourtPoint, east: number, north: number): CourtPoint => ({ x: x + east, y: y + north });
    const lie = (laid: Laid, ball: number): CourtPoint => liesOf(laid)[laid.order?.indexOf(ball) ?? -1] as CourtPoint;
    const drag = (laid: Laid, ball: number, to: CourtPoint): Laid =>
        draggedTo(laid, laid, laid.order?.indexOf(ball) ?? -1, to, BROUGHT);
    const PAIRED = drag(OPEN, 0, near(lie(OPEN, 1), 0, -0.12));

    it("makes the ball brought up the striker's, aimed straight at the one it meets, which lies still", () => {
        for (const [ball, other] of [
            [0, 1],
            [3, 2],
            [1, 0],
        ] as const) {
            const pair = drag(OPEN, ball, near(lie(OPEN, other), -0.12, 0));
            expect(joinedIn(pair)).toBe(2);
            expect(pair.order?.slice(0, 2)).toEqual([ball, other]);
            expect([...(pair.order ?? [])].sort()).toEqual([0, 1, 2, 3]);
            expect(pair.aim.split).toBe(0);
            expect(pair.place.bearing).toBeCloseTo(90 * DEG, 9);
            expect(apart(lie(pair, ball), lie(pair, other))).toBeLessThan(2 * R + TOUCH);
            for (const still of [0, 1, 2, 3].filter((b) => b !== ball)) {
                expect(apart(lie(pair, still), lie(OPEN, still))).toBeLessThan(1e-9);
            }
        }
    });

    it("joins none that is not brought near, or is only taken away", () => {
        expect(joinedIn(drag(OPEN, 0, near(lie(OPEN, 1), 0, -0.3)))).toBe(1);
        const close: Laid = { ...OPEN, place: { x: 10, y: 13.88, bearing: 0 } };
        expect(joinedIn(drag(close, 0, near(close.place, 0, -0.01)))).toBe(1);
    });

    it("lets a ball off again that is taken on past in the same drag, as all was", () => {
        const on = draggedTo(OPEN, PAIRED, 0, { x: 6, y: 20 }, BROUGHT);
        expect(joinedIn(on)).toBe(1);
        expect(on.order).toEqual(OPEN.order);
        expect(on.others).toEqual(OPEN.others);
        expect(on.place).toEqual({ x: 6, y: 20, bearing: 1 });
    });

    it("moves the two as one by the croqueted ball", () => {
        const next = drag(PAIRED, 1, { x: 5, y: 20 });
        expect(joinedIn(next)).toBe(2);
        expect(apart(lie(next, 1), { x: 5, y: 20 })).toBeLessThan(1e-9);
        expect(lineOf(next)).toBeCloseTo(lineOf(PAIRED), 9);
    });

    it("makes a third ball of one brought to the pair, or that the pair is brought to", () => {
        const brought = drag(PAIRED, 3, near(lie(PAIRED, 1), 0.12, 0.02));
        const met = drag(PAIRED, 1, near(lie(PAIRED, 3), -0.12, -0.02));
        const behind = drag(PAIRED, 3, near(lie(PAIRED, 0), -0.1, -0.05));
        for (const cannon of [brought, met, behind]) {
            expect(joinedIn(cannon)).toBe(3);
            expect(cannon.order).toEqual([0, 1, 3, 2]);
            expect(apart(lie(cannon, 1), lie(cannon, 3))).toBeLessThan(2 * R + TOUCH);
            expect(apart(lie(cannon, 0), lie(cannon, 3))).toBeGreaterThan(2 * R + NEAR_LEAST / 2);
            expect(apart(lie(cannon, 2), lie(OPEN, 2))).toBeLessThan(1e-9);
        }
        expect(apart(lie(brought, 1), lie(PAIRED, 1))).toBeLessThan(1e-9);
        expect(apart(lie(met, 3), lie(PAIRED, 3))).toBeLessThan(1e-9);
    });

    /** Blue the striker's on red, yellow the third to the east of red, and black the ball left. */
    const THREE = drag(PAIRED, 3, near(lie(PAIRED, 1), 0.12, 0));
    const FOUR = drag(THREE, 2, near(lie(THREE, 1), -0.02, 0.12));
    /** Which balls touch in `laid`, once no two are seen to overlap; the striker's comes near the last two at the most. */
    const touching = (laid: Laid): string[] => {
        const pairs = [0, 1, 2, 3].flatMap((a) => [0, 1, 2, 3].filter((b) => b > a).map((b) => [a, b] as const));
        const gaps = pairs.map(([a, b]) => ({ a, b, gap: apart(lie(laid, a), lie(laid, b)) - 2 * R }));
        // The first two lie as near as the split has them.
        expect(Math.min(...gaps.slice(1).map(({ gap }) => gap))).toBeGreaterThan(NEAR_LEAST / 2);
        expect(gaps[0]?.gap).toBeGreaterThan(0);
        const met = gaps.filter(({ a, b, gap }) => (a > 0 || b === 1) && gap < TOUCHING + 1e-4);
        return met.map(({ a, b }) => `${String(a)}${String(b)}`);
    };

    it("makes a fourth ball of the last one, brought to any of three or they to it (Law 18.4.2)", () => {
        const onThird = drag(THREE, 2, near(lie(THREE, 3), 0.12, 0.01));
        const met = drag(THREE, 1, near(lie(THREE, 2), -0.2, -0.02));
        const byStriker = drag(THREE, 2, near(lie(THREE, 0), -0.1, -0.03));
        for (const cannon of [FOUR, onThird, met, byStriker]) {
            expect(joinedIn(cannon)).toBe(4);
            expect(cannon.order).toEqual([0, 1, 3, 2]);
            expect(touching(cannon)).toContain("13");
            expect(liesOf(cannon)).toHaveLength(4);
        }
        expect(touching(FOUR)).toContain("12");
        expect(touching(onThird)).toEqual(expect.arrayContaining(["23"]));
        expect(touching(onThird)).not.toContain("12");
        expect(touching(byStriker)).toContain("12");
        expect(apart(lie(met, 2), lie(THREE, 2))).toBeLessThan(1e-9);
        for (const still of [0, 1, 3]) {
            expect(apart(lie(FOUR, still), lie(THREE, still))).toBeLessThan(1e-9);
        }
    });

    it("takes the fourth ball round the croqueted and the third, clear of the striker's, the others lying still", () => {
        const seen = new Set<string>();
        for (let i = 0; i < 72; i += 1) {
            const [east, north] = [Math.sin(5 * i * DEG), Math.cos(5 * i * DEG)];
            const next = drag(FOUR, 2, near(lie(FOUR, 1), 0.05 + 0.3 * east, 0.3 * north));
            expect(joinedIn(next)).toBe(4);
            const met = touching(next).filter((pair) => pair.includes("2"));
            expect(met.length).toBeGreaterThan(0);
            seen.add(met.join());
            for (const still of [0, 1, 3]) {
                expect(apart(lie(next, still), lie(FOUR, still))).toBeLessThan(1e-9);
            }
        }
        expect([...seen].sort()).toEqual(["12", "23"]);
        // Dragged close to the nook between the two, it drops in against both.
        const [red, yellow] = [lie(FOUR, 1), lie(FOUR, 3)];
        const nook = near(red, (yellow.x - red.x) / 2, ((yellow.x - red.x) * Math.sqrt(3)) / 2);
        for (const [east, north] of [
            [0, 0],
            [0.005, 0.004],
            [-0.006, 0.005],
        ] as const) {
            expect(touching(drag(FOUR, 2, near(nook, east, north)))).toEqual(["01", "12", "13", "23"]);
        }
    });

    it("lets the third and fourth change places by dragging alone, in one drag or more", () => {
        // Yellow, the third, is taken on round red to touch black beyond it, black lying still.
        let next = FOUR;
        for (const step of [0.05, 0, -0.05, -0.14]) {
            next = draggedTo(FOUR, next, FOUR.order?.indexOf(3) ?? -1, near(lie(FOUR, 1), step, 0.2), BROUGHT);
            expect(joinedIn(next)).toBe(4);
            expect(apart(lie(next, 2), lie(FOUR, 2))).toBeLessThan(1e-9);
        }
        expect(next.order).toEqual([0, 1, 2, 3]);
        expect(touching(next)).toContain("23");
        expect(lie(next, 3).x).toBeLessThan(lie(next, 2).x);
        expect(lie(FOUR, 3).x).toBeGreaterThan(lie(FOUR, 2).x);
    });

    it("takes a fourth ball on the third alone with it, and all four with the croqueted", () => {
        const chain = drag(THREE, 2, near(lie(THREE, 3), 0.12, 0.01));
        const turned = drag(chain, 3, near(lie(chain, 1), 0.08, 0.12));
        expect(joinedIn(turned)).toBe(4);
        expect(touching(turned)).toEqual(touching(chain));
        expect(apart(lie(turned, 3), lie(chain, 3))).toBeGreaterThan(0.02);
        const by = near(lie(chain, 1), 2, 3);
        const all = drag(chain, 1, by);
        for (const ball of [0, 1, 2, 3]) {
            expect(apart(lie(all, ball), near(lie(chain, ball), 2, 3))).toBeLessThan(1e-9);
        }
    });

    it("stops the striker's ball at either of the others, and keeps the four clear as the aim turns", () => {
        for (const cannon of [FOUR, drag(THREE, 2, near(lie(THREE, 3), 0.02, -0.12))]) {
            for (const angle of [-170, -90, -20, 20, 90, 170]) {
                const next = goneRound(cannon, angle * DEG);
                expect(touching(next)).toEqual(touching(cannon));
                for (const still of [1, 2, 3]) {
                    expect(apart(lie(next, still), lie(cannon, still))).toBeLessThan(1e-6);
                }
            }
            for (const split of [-80, -30, 30, 80]) {
                const aimed = aimedAt(cannon, lineOf(cannon) + split * DEG);
                expect(joinedIn(aimed)).toBe(4);
                touching(aimed);
            }
        }
    });

    it("turns by however little what is chosen, all else lying still (the user, 2026-12-30)", () => {
        const step = 0.02 * DEG;
        const chain = drag(THREE, 2, near(lie(THREE, 3), 0.12, 0.01));
        /** The bearing of the line that `held` is lined up by. */
        const lineTo = (laid: Laid, held: "aim" | number): number => {
            if (held === "aim") {
                return laid.place.bearing;
            }
            const of = held === 0 ? 1 : held;
            return (guidesOf(laid).find((g) => g.of === of) as Guide).bearing;
        };
        for (const laid of [PAIR, THREE, FOUR, chain]) {
            for (const held of ["aim", 0, 1, 2, 3] as const) {
                const joined = joinedIn(laid);
                expect(turns(laid, held)).toBe(held === "aim" || (held !== 1 && held < joined));
                if (!turns(laid, held)) {
                    expect(turnedBySome(laid, held, step)).toBe(laid);
                    continue;
                }
                const ways = [1, -1].map((way) => {
                    let next = laid;
                    for (let i = 0; i < 10; i += 1) {
                        next = turnedBySome(next, held, way * step);
                    }
                    expect(next.order).toEqual(laid.order);
                    const turned = turnOf(lineTo(next, held) - lineTo(laid, held)) / (10 * step);
                    for (const still of [0, 1, 2, 3].filter((k) => k < joined && k !== held)) {
                        // A cannon's third ball takes with it a fourth that touches only that; an aim, the gap (TOUCH).
                        if (!(laid === chain && held === 2 && still === 3)) {
                            expect(apart(liesOf(next)[still], liesOf(laid)[still])).toBeLessThan(1e-4);
                        }
                    }
                    return way * turned;
                });
                // One stopped by a ball it touches turns the other way.
                expect(Math.max(...ways)).toBeCloseTo(1, 3);
                expect(Math.min(...ways)).toBeGreaterThan(-1e-6);
            }
        }
        expect(turnedBySome(SINGLE, "aim", step).place.bearing).toBeCloseTo(place.bearing + step, 12);
        expect([0, 1, 2].map((held) => turns(BOMBARD, held))).toEqual([true, false, false]);
    });

    it("takes the fourth ball off first, and on again", () => {
        const three = parted(FOUR);
        expect([joinedIn(three), three.order]).toEqual([3, [0, 1, 3, 2]]);
        expect(apart(lie(three, 2), lie(three, 1))).toBeGreaterThan(1);
        for (const still of [0, 1, 3]) {
            expect(apart(lie(three, still), lie(FOUR, still))).toBeLessThan(1e-9);
        }
        const past = draggedTo(THREE, FOUR, 3, near(lie(THREE, 1), 0, 2), BROUGHT);
        expect(joinedIn(past)).toBe(3);
        expect(guidesOf(FOUR).map(({ of }) => of)).toEqual(["aim", 1, 2, 3, "notch"]);
    });

    it("parts them again, the last joined first, the others lying still", () => {
        const cannon = drag(PAIRED, 3, near(lie(PAIRED, 1), 0.12, 0.02));
        const pair = parted(cannon);
        expect([joinedIn(pair), pair.order]).toEqual([2, [0, 1, 3, 2]]);
        expect(apart(lie(pair, 3), lie(pair, 1))).toBeGreaterThan(1);
        const single = parted(pair);
        expect([joinedIn(single), single.order]).toEqual([1, [0, 1, 3, 2]]);
        expect(apart(lie(single, 0), lie(single, 1))).toBeGreaterThan(1);
        expect(apart(lie(single, 1), lie(cannon, 1))).toBeLessThan(1e-9);
        expect(parted(single)).toBe(single);
    });

    /** The user, 2026-12-29: joined balls are "on or inside the yard line". The Laws hold only the croqueted ball there. */
    it("brings a ball joined near the boundary in to the yard-line, and lets the striker's go all the way round it", () => {
        const { width, length } = COURT.lawn;
        for (const [x, y, east, north] of [
            [8, 0.05, 8, YARD],
            [0.05, 20, YARD, 20],
            [width - 0.3, length - 0.05, width - YARD, length - YARD],
            [12, 3, 12, 3],
        ] as const) {
            const start: Laid = { ...OPEN, others: [{ x, y }, ...(OPEN.others ?? []).slice(1)] };
            const pair = drag(start, 0, near({ x, y }, 0.05, 0.1));
            expect(joinedIn(pair)).toBe(2);
            expect(apart(lie(pair, 1), { x: east, y: north })).toBeLessThan(1e-9);
            for (let way = 0; way < 360; way += 15) {
                const [dx, dy] = [Math.sin(way * DEG), Math.cos(way * DEG)];
                const round = drag(pair, 0, near(lie(pair, 1), 0.3 * dx, 0.3 * dy));
                expect(apart(lie(round, 1), lie(pair, 1))).toBeLessThan(1e-9);
                expect(apart(lie(round, 0), near(lie(pair, 1), 2 * R * dx, 2 * R * dy))).toBeLessThan(TOUCH);
            }
        }
    });

    it("takes joined balls no nearer the boundary than the yard-line, but lets the others lie behind it", () => {
        const at = drag(PAIRED, 1, { x: 12, y: -3 });
        expect(apart(lie(at, 1), { x: 12, y: YARD })).toBeLessThan(1e-9);
        // A ball waiting on the boundary, that the pair is brought to, comes in with them (Law 18.4.3).
        const waiting: Laid = { ...PAIRED, others: [{ x: 18, y: 0.05 }, ...(PAIRED.others ?? []).slice(1)] };
        const cannon = drag(waiting, 1, { x: 18, y: 0.14 });
        expect(joinedIn(cannon)).toBe(3);
        expect(lie(cannon, 1).y).toBeCloseTo(YARD, 9);
        expect(lie(cannon, 2).y).toBeLessThan(YARD);
        expect(apart(lie(cannon, 1), lie(cannon, 2))).toBeLessThan(2 * R + TOUCH);
        // Turning the aim by its figures moves the balls round the striker's, and keeps to it too.
        const turned = relaid(at, { ...at.aim, split: 80 * DEG });
        expect(Math.min(lie(turned, 1).y, YARD)).toBeCloseTo(YARD, 9);
    });

    it("joins a fourth ball to a cannon on the yard-line however its aim has been turned", () => {
        const waiting: Laid = { ...PAIRED, others: [{ x: 18, y: 0.05 }, ...(PAIRED.others ?? []).slice(1)] };
        const cannon = drag(waiting, 1, { x: 18, y: 0.14 });
        expect(joinedIn(cannon)).toBe(3);
        for (const split of [-80, -40, 0, 40, 80]) {
            const turned = aimedAt(cannon, lineOf(cannon) + split * DEG);
            expect(Math.abs(lie(turned, 1).y - YARD)).toBeLessThan(1e-3);
            expect(joinedIn(drag(turned, 3, near(lie(turned, 2), 0.09, 0.03)))).toBe(4);
        }
    });

    it("moves a ball on its own out of the way of one brought in to the yard-line", () => {
        const start: Laid = {
            ...OPEN,
            others: [
                { x: 8, y: 0.05 },
                { x: 8, y: YARD },
                { x: 14, y: 14 },
            ],
        };
        const pair = drag(start, 0, { x: 8.02, y: 0.16 });
        expect(joinedIn(pair)).toBe(2);
        const [striker, croqueted, met] = [0, 1, 2].map((ball) => lie(pair, ball));
        expect(Math.min(apart(met, striker), apart(met, croqueted))).toBeGreaterThan(2 * R);
        expect(apart(met, { x: 8, y: YARD })).toBeLessThan(0.3);
    });

    it("makes a third ball of one brought to a pair whose croqueted ball lay on the boundary", () => {
        const match: Laid = {
            ...OPEN,
            place: { ...(MATCH_START[0] as CourtPoint), bearing: 0 },
            others: MATCH_START.slice(1),
        };
        for (let way = 5; way <= 175; way += 5) {
            const at = (degrees: number, laid = match): CourtPoint =>
                near(lie(laid, 1), 0.1 * Math.cos(degrees * DEG), 0.1 * Math.sin(degrees * DEG));
            const pair = drag(match, 0, at(way));
            for (const split of [0, 80]) {
                const aimed = aimedAt(pair, lineOf(pair) + split * DEG);
                expect(joinedIn(drag(aimed, 2, at(way < 90 ? way + 80 : way - 80, pair)))).toBe(3);
            }
        }
    });

    it("keeps joined balls at the yard-line as they are moved to the court's edge, or turned round there", () => {
        const { width, length } = COURT.lawn;
        for (const laid of [PAIRED, THREE, FOUR]) {
            for (const [x, y] of [
                [-1, 15],
                [width + 1, 15],
                [10, -1],
                [10, length + 1],
                [width + 1, length + 1],
            ] as const) {
                const edge = drag(laid, 1, { x, y });
                expect(joinedIn(edge)).toBe(joinedIn(laid));
                expect(liesOf(edge).every(staysOn)).toBe(true);
                // As near as they may be.
                const red = lie(edge, 1);
                expect(Math.min(red.x, red.y, width - red.x, length - red.y)).toBeCloseTo(YARD, 9);
                for (const ball of [0, 2, 3]) {
                    for (let way = 0; way < 360; way += 30) {
                        const by = [0.12 * Math.sin(way * DEG), 0.12 * Math.cos(way * DEG)] as const;
                        expect(liesOf(drag(edge, ball, near(lie(edge, 1), ...by))).every(staysOn)).toBe(true);
                    }
                }
            }
        }
        const over = { ...PAIRED, place: { ...PAIRED.place, y: length - 0.06 } };
        expect(liesOf(over).every(staysOn)).toBe(false);
        expect(liesOf(broughtOn(over)).every(staysOn)).toBe(true);
        expect(broughtOn(PAIRED)).toBe(PAIRED);
    });

    it("joins and parts at the boundary and in a corner without leaving the court", () => {
        const corner: Laid = { ...OPEN, others: [{ x: 0.06, y: 0.06 }, ...(OPEN.others ?? []).slice(1)] };
        const pair = drag(corner, 0, { x: 0.05, y: 0.05 });
        const apartAgain = parted(pair);
        expect([joinedIn(pair), joinedIn(apartAgain)]).toEqual([2, 1]);
        for (const { x, y } of [pair, apartAgain].flatMap(liesOf)) {
            expect(Math.min(x, y)).toBeGreaterThan(0);
        }
    });
});

/** The user, 2027-01-01: once a shot is over the player may go back to aiming from where it left the balls. */
describe("playing on", () => {
    /** `id`'s shot played at strength `power` by red, blue next to it in the stroke or lying first about it. */
    const after = (id: string, at: typeof place, power: number, others: readonly CourtPoint[]) => {
        const shot = ownShot(shotOf(id).type, shotOf(id).start(10));
        const { type, plan, extras, firmness } = playOf(shot, shot);
        const laid: Laid = { place: at, aim: shot.aim, others, order: [1, 0, 2, 3] };
        const framed = playFrames(type, plan, power, firmness, 10, { ...extras, court: at, others });
        return { laid, framed, next: playedOn(laid, framed, 1) };
    };
    const FAR = [
        { x: 20, y: 20 },
        { x: 22, y: 20 },
    ];

    it("leaves every ball where it stopped, the same ball the striker's, on its own and aimed as asked", () => {
        const { laid, framed, next } = after("drive", place, 0.3, FAR);
        expect(next.aim).toEqual({ type: "single-ball", split: 0 });
        expect(next.place.bearing).toBe(1);
        expect(next.order).toEqual(laid.order);
        const [was, is] = [liesOf(laid), liesOf(next)];
        expect(is).toHaveLength(4);
        const last = framed.frames.at(-1);
        for (const i of [0, 1]) {
            const { along, across } = last?.lawn[i] ?? { along: NaN, across: NaN };
            expect(apart(was[0], is[i])).toBeCloseTo(Math.hypot(along, across), 9);
        }
        expect(apart(is[0], is[1])).toBeGreaterThan(0.5);
        expect(is.slice(2)).toEqual(FAR);
    });

    it("brings a ball that left the court in to the yard-line", () => {
        const east = { x: COURT.lawn.width - 2, y: 15, bearing: 90 * DEG };
        const { framed, next } = after("single-ball", east, 1, [{ x: 5, y: 5 }, ...FAR]);
        expect(framed.court?.[0]?.left?.side).toBe("east");
        expect(next.place.x).toBeCloseTo(COURT.lawn.width - YARD, 9);
        expect(next.place.y).toBeCloseTo(15, 1);
    });
});

/** Any ball may be the striker's, and croquet taken from any (rehearsal design §2 and §3). */
describe("taking up another ball", () => {
    const START: Laid = {
        place: { ...(MATCH_START[0] as CourtPoint), bearing: 0 },
        aim: { type: "single-ball", split: 0 },
        others: MATCH_START.slice(1),
        order: [0, 1, 2, 3],
    };
    const PEG = COURT.peg.centre;

    it("plays each in turn from the yard-line at a match's start, aimed at the peg, the others lying still", () => {
        for (const i of [1, 2, 3]) {
            const next = struckBy(START, i);
            expect(next.order?.[0]).toBe(i);
            expect([...(next.order ?? [])].sort()).toEqual([0, 1, 2, 3]);
            expect(next.aim).toEqual({ type: "single-ball", split: 0 });
            expect(next.place).toMatchObject({ x: MATCH_START[i]?.x, y: YARD });
            const { along, across } = fromAim(next.place, PEG);
            expect(along).toBeGreaterThan(0);
            expect(across).toBeCloseTo(0, 9);
            liesOf(next).forEach((lie, k) => {
                const ball = next.order?.[k] as number;
                if (ball !== i) {
                    expect(apart(lie, MATCH_START[ball])).toBe(0);
                }
            });
        }
    });

    it("brings the one before in to the yard-line, its turn being over, but no other", () => {
        const near: Laid = { ...START, place: { x: 20, y: 0.3, bearing: 0 } };
        const next = struckBy(near, 2);
        expect(next.order).toEqual([2, 0, 1, 3]);
        expect(liesOf(next)[1]).toEqual({ x: 20, y: YARD });
        expect(liesOf(next)[2]).toEqual(MATCH_START[1]);
    });

    it("leaves joined balls, each on its own and where it lay but for a hair, whichever is taken", () => {
        const others = [
            { x: 5, y: 20 },
            { x: 20, y: 25 },
        ];
        const pair: Laid = { ...PAIR, others, order: [2, 0, 1, 3] };
        for (const i of [1, 2, 3]) {
            const next = struckBy(pair, pair.order?.[i] ?? NaN);
            expect(joinedIn(next)).toBe(1);
            expect(next.order?.[0]).toBe(pair.order?.[i]);
            for (const [k, ball] of (next.order ?? []).entries()) {
                const was = liesOf(pair)[pair.order?.indexOf(ball) ?? 0];
                expect(apart(liesOf(next)[k], was)).toBeLessThan(TOUCH);
            }
        }
    });

    it("keeps what a ball has run of its hoop, for its next turn", () => {
        const partway = [{ id: "2", way: 1 as const, x: 5, y: 20 }];
        expect(struckBy({ ...START, partway }, 1).partway).toBe(partway);
    });

    it("takes croquet on the side it lies, straight through both, from any ball", () => {
        const laid: Laid = {
            ...START,
            place: { x: 12, y: 9, bearing: 1 },
            others: [{ x: 12, y: 15 }, ...MATCH_START.slice(2)],
        };
        const next = croquetFrom(laid, 1) as Laid;
        expect([joinedIn(next), next.aim.split, next.order]).toEqual([2, 0, [0, 1, 2, 3]]);
        expect(apart(liesOf(next)[1], { x: 12, y: 15 })).toBe(0);
        expect(next.place.y).toBeLessThan(15);
        expect(Math.sin(next.place.bearing)).toBeCloseTo(0, 6);
        // From one waiting at the boundary, which comes in to the yard-line.
        expect(liesOf(croquetFrom(laid, 3) as Laid)[1]?.y).toBeCloseTo(YARD, 6);
        expect(croquetFrom(laid, 0)).toBeNull();
        expect(croquetFrom(next, 2)).toBeNull();
    });

    it("puts the striker's ball clear of a wire that stands where it would lie", () => {
        const hoop = COURT.hoops[0] as (typeof COURT.hoops)[number];
        const wire = hoop.centre.x + hoop.innerWidth / 2 + hoop.uprightRadius;
        const red = { x: wire, y: hoop.centre.y + 0.1 };
        const laid: Laid = {
            ...START,
            place: { x: wire, y: hoop.centre.y - 2, bearing: 0 },
            others: [red, ...MATCH_START.slice(2)],
        };
        const next = croquetFrom(laid, 1) as Laid;
        expect(clearOfPosts(next.place)).toBe(true);
        expect(apart(next.place, red)).toBeLessThan(2 * R + TOUCH);
    });
});

/** Golf croquet's balls are off the lawn until their turns (golf croquet design §4). */
describe("golf croquet's corner and boundary", () => {
    const { width: EAST, length: NORTH } = COURT.lawn;
    const START: Laid = {
        place: GC_FIRST,
        aim: { type: "single-ball", split: 0 },
        others: [],
        order: [0],
        partway: [],
        waiting: GC_WAITING,
    };
    const isOff = ({ x, y }: CourtPoint): boolean => x < -R || y < -R || x > EAST + R || y > NORTH + R;
    /** `laid` once its balls have gone to `rests`, those of `left` having left the court there. */
    const gone = (laid: Laid, rests: readonly CourtPoint[], left: readonly number[] = []): Laid => {
        const played = {
            frames: [{ lawn: [fromAim(laid.place, rests[0] as CourtPoint)], others: rests.slice(1) }],
            court: rests.map((at, i) => ({
                deeds: [],
                left: left.includes(i) ? { ...at, at: 1, side: "east" } : null,
                placed: { x: 1, y: 1 },
                partway: null,
            })),
        };
        const lawn = played.frames[0]?.others.map((p) => fromAim(laid.place, p)) ?? [];
        const frames = [{ ...played.frames[0], others: lawn }];
        return playedOn(laid, { ...played, frames } as unknown as Parameters<typeof playedOn>[1], 1, "golf");
    };

    it("has one ball on the lawn as a match starts, and the rest waiting outside it", () => {
        expect(mayLie(START)).toBe(true);
        expect(liesOf(START)).toHaveLength(1);
        expect(offCourt(START).map(({ ball }) => ball)).toEqual([1, 2, 3]);
        for (const waiting of GC_WAITING) {
            expect(isOff(waitsAt(waiting))).toBe(true);
        }
    });

    it("plays each ball in from the corner in turn, the ones before lying where they stopped", () => {
        const first = gone(START, [{ x: 7, y: 5.2 }]);
        const red = struckBy(first, 1, "golf");
        expect(inGcYard(red.place, "corner")).toBe(true);
        expect(red.place.bearing).toBe(GC_FIRST.bearing);
        expect(red.order).toEqual([1, 0]);
        expect(apart(liesOf(red)[1], { x: 7, y: 5.2 })).toBeLessThan(1e-9);
        expect(offCourt(red).map(({ ball }) => ball)).toEqual([2, 3]);
        expect(mayLie(red)).toBe(true);
        const black = struckBy(
            gone(red, [
                { x: 9, y: 6 },
                { x: 7, y: 5.2 },
            ]),
            2,
            "golf",
        );
        expect(black.order).toEqual([2, 1, 0]);
        expect(offCourt(black).map(({ ball }) => ball)).toEqual([3]);
    });

    it("takes a ball off the corner again that was not played from it", () => {
        const red = struckBy(START, 1, "golf");
        expect(red.order).toEqual([1]);
        expect(offCourt(red).map(({ ball }) => ball)).toEqual([0, 2, 3]);
        const moved: Laid = { ...START, place: { x: 12, y: 12, bearing: 0 } };
        expect(struckBy(moved, 1, "golf").order).toEqual([1, 0]);
    });

    it("leaves a ball in the yard-line area where it stopped", () => {
        const red = struckBy(gone(START, [{ x: 20, y: 0.2 }]), 1, "golf");
        expect(liesOf(red)[1]?.y).toBeCloseTo(0.2, 9);
        const blue = struckBy(
            gone(red, [
                { x: 9, y: 6 },
                { x: 20, y: 0.2 },
            ]),
            0,
            "golf",
        );
        expect(blue.place.y).toBeCloseTo(0.2, 9);
    });

    it("keeps a ball that went off outside until its turn, then puts it back touching the boundary there", () => {
        const both: Laid = { ...START, order: [0, 1], others: [{ x: 20, y: 9 }], waiting: GC_WAITING.slice(2) };
        const off = { x: EAST, y: 9.5 };
        const next = gone(both, [{ x: 20, y: 9.2 }, off], [1]);
        expect(next.order).toEqual([0]);
        expect(mayLie(next)).toBe(true);
        const red = offCourt(next).find(({ ball }) => ball === 1);
        expect(red?.yard).toBeNull();
        expect(isOff(waitsAt(red as NonNullable<typeof red>))).toBe(true);
        const back = struckBy(next, 1, "golf");
        expect(back.place.y).toBeCloseTo(9.5, 9);
        expect(EAST - back.place.x).toBeGreaterThanOrEqual(R);
        expect(EAST - back.place.x).toBeLessThan(R + 2e-3);
    });

    it("has the striker's ball play on from the boundary, or go off again while another is played", () => {
        const next = gone({ ...START, waiting: GC_WAITING.slice(1) }, [{ x: 10, y: NORTH }], [0]);
        expect(next.place.x).toBeCloseTo(10, 9);
        expect(NORTH - next.place.y).toBeLessThan(R + 2e-3);
        const red = struckBy(next, 1, "golf");
        expect(red.order).toEqual([1]);
        expect(offCourt(red).find(({ ball }) => ball === 0)).toMatchObject({ x: 10, yard: null });
    });

    it("puts a ball back clear of one lying on its spot, which is not moved", () => {
        const both: Laid = { ...START, order: [0, 1], others: [{ x: 20, y: 9 }], waiting: GC_WAITING.slice(2) };
        const lies = { x: EAST - R - 1e-3, y: 9.51 };
        const red = struckBy(gone(both, [lies, { x: EAST, y: 9.5 }], [1]), 1, "golf");
        expect(liesOf(red)[1]?.y).toBeCloseTo(9.51, 9);
        expect(apart(red.place, lies)).toBeGreaterThanOrEqual(2 * R);
        expect(apart(red.place, lies)).toBeLessThan(2 * R + 0.02);
        expect(red.place.y).toBeLessThan(9.5);
    });

    it("puts a waiting ball on the lawn when asked, or when the stroke is to have it", () => {
        const on = putOn(START, 2);
        expect([on.order, mayLie(on)]).toEqual([[0, 2], true]);
        expect(putOn(on, 2)).toBe(on);
        const pair = relaid(START, { type: "drive", split: 0 });
        expect([liesOf(pair).length, offCourt(pair).length]).toEqual([4, 0]);
        expect(pair.order).toEqual([0, 1, 2, 3]);
    });
});

/** Laws 11.1 and 11.2. */
describe("an association match's balls, played in from the baulk-lines", () => {
    const { width: EAST, length: NORTH } = COURT.lawn;
    const START = struckBy(
        { place: AC_FIRST, aim: SINGLE.aim, others: [], order: [0], partway: [], waiting: AC_WAITING },
        0,
    );

    it("lie at the point of either line nearest to where they are put", () => {
        // A is the west half of the south yard-line, and B the east half of the north one.
        expect(onBaulk({ x: 8, y: 9 })).toEqual({ x: 8, y: YARD });
        expect(onBaulk({ x: 0, y: 0 })).toEqual({ x: YARD, y: YARD });
        expect(onBaulk({ x: EAST, y: 0 })).toEqual({ x: EAST / 2, y: YARD });
        expect(onBaulk({ x: 20, y: NORTH })).toEqual({ x: 20, y: NORTH - YARD });
        expect(onBaulk({ x: 0, y: NORTH })?.x).toBeCloseTo(EAST / 2, 9);
    });

    it("are put clear of a ball that lies on the line", () => {
        const on = { ...START, others: [{ x: 8, y: YARD }], order: [0, 1], waiting: AC_WAITING.slice(2) };
        const put = onBaulkBy(on, { x: 8.01, y: 3 });
        expect(put.place.y).toBe(YARD);
        expect(apart(put.place, { x: 8, y: YARD })).toBeGreaterThan(2 * R);
        expect(apart(put.place, { x: 8, y: YARD })).toBeLessThan(2 * R + 0.02);
        expect(mayLie(put)).toBe(true);
    });

    it("wait outside the lawn, and go off again where another is picked before they are played", () => {
        expect(offCourt(START).map(({ ball }) => ball)).toEqual([1, 2, 3]);
        for (const waiting of AC_WAITING) {
            expect(waitsAt(waiting).y).toBeLessThan(0);
        }
        const moved = onBaulkBy(START, { x: 20, y: NORTH });
        const black = struckBy(moved, 2);
        expect(black.order).toEqual([2]);
        expect(black.place).toEqual(AC_FIRST);
        expect(offCourt(black).map(({ ball }) => ball)).toEqual([0, 1, 3]);
    });

    it("are three once one has left the game, which mayLie has to be told", () => {
        const four: Laid = {
            place: { x: 9, y: 9, bearing: 0 },
            aim: SINGLE.aim,
            others: [1, 2, 3].map((i) => ({ x: 9 + i, y: 12 })),
            order: [2, 3, 0, 1],
        };
        const three = withoutBall(four, 0);
        expect(three.order).toEqual([2, 3, 1]);
        expect(liesOf(three).map(({ x }) => x)).toEqual([9, 10, 12]);
        expect([mayLie(three), mayLie(three, 1)]).toEqual([false, true]);
    });
});

/** Laws 21.2 and 21.5. */
describe("a ball beyond a hoop", () => {
    const hoop = COURT.hoops[0] as (typeof COURT.hoops)[number];
    const at = (beyond: number): CourtPoint => ({
        x: hoop.centre.x + beyond * hoop.normal.x,
        y: hoop.centre.y + beyond * hoop.normal.y,
    });
    const clear = R + hoop.uprightRadius;

    it("is so once it is wholly out of the jaws, on the side the hoop is run to", () => {
        expect(beyondHoop(at(clear + 1e-4), { id: hoop.id, way: 1 })).toBe(true);
        expect(beyondHoop(at(clear - 1e-4), { id: hoop.id, way: 1 })).toBe(false);
        expect(beyondHoop(at(clear + 1e-4), { id: hoop.id, way: -1 })).toBe(false);
        expect(beyondHoop(at(-clear - 1e-4), { id: hoop.id, way: -1 })).toBe(true);
    });
});
