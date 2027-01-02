/** Golf croquet turn by turn, without a screen (golf croquet design §3 to §5). */
import { describe, expect, it } from "vitest";
import type { FramedPlay } from "../../src/lab/frames";
import { COURT, YARD, fromAim, liesOf, mayLie, offCourt, type CourtPoint, type Laid } from "../../src/lab/index";
import {
    HOOPS,
    LENGTHS,
    asks,
    counts,
    facing,
    inHand,
    othersOn,
    placedAt,
    shotOf,
    sideOf,
    stateOf,
    turnDeclared,
    turnMissed,
    turnOf,
    withTurn,
    withoutLast,
    type Answer,
    type Game,
    type Length,
    type Run,
    type Shot,
} from "../../src/match/golf";

const { width: EAST } = COURT.lawn;
const R = COURT.ball.radius;
const NEW: Game = { length: 7, first: 0, turns: [] };
const QUIET: Shot = { runs: [], moved: [], met: [], fault: false, into: true };

/** Where ball `ball` is put by a shot that did something else of interest. */
const spot = (ball: number): CourtPoint => ({ x: 3 + 2 * ball, y: 12 });

/** `game` with its next ball played to its spot, the shot having done as `did` has it besides. */
function played(game: Game, did: Partial<Shot> = {}, answer: Answer | null = null): Game {
    const { ball, laid } = stateOf(game);
    const waiting = (laid.waiting ?? []).filter((w) => w.ball !== ball);
    const after: Laid = { ...laid, place: { ...laid.place, ...spot(ball) } };
    return withTurn(game, { ball, shot: { ...QUIET, moved: [ball], ...did }, answer, after: { ...after, waiting } });
}

/** Ball `ball` running the hoop that is next in `game`, or the one `on` from it. */
function runs(game: Game, ball: number, { on = 0, off = 1, at = 1 } = {}): Run {
    const hoop = HOOPS[game.length][stateOf(game).points.length + on];
    return { ...(hoop ?? { id: "", way: 1 }), ball, off, at };
}

describe("the hoops of a game", () => {
    const said = (length: Length): string =>
        HOOPS[length].map(({ id, way }) => `${id}${way === 1 ? "n" : "s"}`).join(" ");

    it("come in the Rules' order, each the way it is run, the last one again as Rule 1.4 has it", () => {
        const twelve = "1n 2n 3s 4s 5n 6n 2s 1s 4n 3n 6s 5s";
        expect(said(7)).toBe("1n 2n 3s 4s 5n 6n 1n");
        expect(said(13)).toBe(`${twelve} 3s`);
        expect(said(19)).toBe(`${twelve} 3s 4s 1n 2n 6s 5s 3s`);
    });

    it.each(LENGTHS)("are all contested in a game of %i points that goes to the last", (length) => {
        let game: Game = { ...NEW, length };
        for (let n = 0; n < length; n += 1) {
            const state = stateOf(game);
            expect(state.winner).toBeNull();
            expect(state.hoop).toEqual(HOOPS[length][n]);
            // The sides score in turn, whoever plays: the first has the odd one.
            game = played(game, { runs: [runs(game, n % 2)] });
        }
        expect(stateOf(game).winner).toBe(0);
        expect(stateOf(game).score).toEqual([(length + 1) / 2, (length - 1) / 2]);
        expect(stateOf(game).hoop).toEqual(HOOPS[length][length - 1]);
    });
});

describe("the turns", () => {
    it("are blue, red, black and yellow, whichever ball starts", () => {
        let game: Game = { ...NEW, first: 1 };
        const order = [];
        for (let i = 0; i < 6; i += 1) {
            order.push(stateOf(game).ball);
            game = played(game);
        }
        expect(order).toEqual([1, 2, 3, 0, 1, 2]);
        expect([0, 1, 2, 3].map(sideOf)).toEqual([0, 1, 0, 1]);
    });

    it("play each ball in from the corner, the others waiting", () => {
        let game = NEW;
        for (const on of [1, 2, 3, 4]) {
            const { laid } = stateOf(game);
            expect(inHand(laid)).toBe(true);
            expect(mayLie(laid)).toBe(true);
            expect([liesOf(laid).length, offCourt(laid).length]).toEqual([on, 4 - on]);
            expect(othersOn(laid)).toEqual([0, 1, 2, 3].slice(0, on - 1));
            game = played(game);
        }
        expect(inHand(stateOf(game).laid)).toBe(false);
        expect(stateOf(game).laid.place).toMatchObject(spot(0));
    });

    it("pass over a ball that is not played, which lies where it did", () => {
        const game = withTurn(NEW, turnDeclared(stateOf(NEW).laid));
        const { ball, laid } = stateOf(game);
        expect(ball).toBe(1);
        expect(offCourt(laid).map((w) => w.ball)).toEqual([0, 2, 3]);
        expect(offCourt(laid)[0]?.corner).toBe(true);
    });

    it("are taken back one at a time", () => {
        const one = played(NEW, { runs: [runs(NEW, 0)] });
        expect(stateOf(withoutLast(played(one)))).toEqual(stateOf(one));
        expect(stateOf(withoutLast(one))).toEqual(stateOf(NEW));
        expect(withoutLast(NEW).turns).toEqual([]);
    });
});

describe("a point", () => {
    it("is for the side whose ball runs the hoop, whoever hit it", () => {
        expect(stateOf(played(NEW, { runs: [runs(NEW, 3)] })).score).toEqual([0, 1]);
    });

    it("is not scored at another hoop, or the wrong way through", () => {
        expect(stateOf(played(NEW, { runs: [runs(NEW, 0, { on: 1 })] })).points).toEqual([]);
        expect(stateOf(played(NEW, { runs: [{ ...runs(NEW, 0), way: -1 }] })).points).toEqual([]);
    });

    it("is for the ball that was nearer, of two through in one shot", () => {
        const both = [runs(NEW, 0, { off: 2, at: 1 }), runs(NEW, 1, { off: 0.5, at: 3 })];
        expect(stateOf(played(NEW, { runs: both })).points).toMatchObject([{ id: "1", ball: 1 }]);
    });

    it("may be two in one shot, in the hoops' order", () => {
        const [one, two] = [runs(NEW, 0, { at: 1 }), runs(NEW, 2, { on: 1, at: 2 })];
        expect(stateOf(played(NEW, { runs: [one, two] })).score).toEqual([2, 0]);
        // The second was run before it was next.
        expect(stateOf(played(NEW, { runs: [{ ...one, at: 3 }, two] })).score).toEqual([1, 0]);
    });

    it("ends the game at more than half, and no more are then scored", () => {
        let game = NEW;
        for (let i = 0; i < 3; i += 1) {
            game = played(game, { runs: [runs(game, 0)] });
        }
        game = played(game, { runs: [runs(game, 2), runs(game, 1, { on: 1, at: 2 })] });
        expect(stateOf(game)).toMatchObject({ score: [4, 0], winner: 0, hoop: { id: "4" } });
    });
});

describe("a fault", () => {
    const fault = (answer: Answer | null, by: number): Game =>
        played(played(NEW), { fault: true, runs: [runs(NEW, by)] }, answer);

    it("has the other side's point alone count, where the balls are left", () => {
        // Red made it.
        expect(stateOf(fault("left", 1)).score).toEqual([0, 0]);
        expect(stateOf(fault("left", 2)).score).toEqual([1, 0]);
    });

    it("has no point count where they are put back, and the balls where they were", () => {
        const { score, ball, laid } = stateOf(fault("back", 2));
        expect([score, ball]).toEqual([[0, 0], 2]);
        // Red, played from the corner, is to be played from there again (Rule 5.4).
        expect(offCourt(laid).map((w) => [w.ball, w.corner])).toEqual([
            [1, true],
            [3, true],
        ]);
    });

    it("leaves the balls played on from where they stopped, and the next ball in order to be played", () => {
        const { ball, laid } = stateOf(fault("left", 1));
        expect(ball).toBe(2);
        expect(othersOn(laid)).toEqual([0, 1]);
        expect(liesOf(laid)).toContainEqual(spot(1));
    });

    it("asks the other side only where a ball has moved", () => {
        const { laid } = stateOf(NEW);
        expect(asks(turnMissed(laid))).toBe(false);
        const moved = { ball: 0, shot: { ...QUIET, fault: true, moved: [0] }, answer: null, after: laid };
        expect(asks(moved)).toBe(true);
        expect(asks({ ...moved, shot: { ...moved.shot, fault: false } })).toBe(false);
        expect(stateOf(withTurn(NEW, turnMissed(laid))).ball).toBe(1);
    });
});

/** A shot on `laid` whose balls go by way of `through` to `rests`, with what the court tells of each. */
function framed(
    laid: Laid,
    through: readonly (readonly CourtPoint[])[],
    court: readonly object[] = [],
    hits: readonly object[] = [],
) {
    const frames = through.map((balls) => {
        const seen = balls.map((p) => fromAim(laid.place, p));
        return { lawn: seen.slice(0, 1), others: seen.slice(1) };
    });
    const told = through[0]?.map((_, i) => ({ deeds: [], left: null, placed: null, partway: null, ...court[i] }));
    return { frames, court: told, hits, rejected: null } as unknown as FramedPlay;
}

describe("what a shot did", () => {
    const laid: Laid = {
        place: { x: 6.4, y: 4.4, bearing: 0 },
        aim: { type: "single-ball", split: 0 },
        others: [
            { x: 6.4, y: 5.4 },
            { x: 20, y: 20 },
            { x: 21, y: 21 },
        ],
        order: [2, 3, 0, 1],
    };
    const from = liesOf(laid);

    it("is told by which ball each is: the hoops run and how near each was, what moved and what hit what", () => {
        const to = [{ x: 6.4, y: 5.3 }, { x: 6.4, y: 8 }, ...from.slice(2)];
        const ran = {
            deeds: [
                { id: "1", did: "hit", at: 0.5 },
                { id: "1", did: "ran", way: 1, at: 2 },
            ],
        };
        const shot = shotOf(laid, framed(laid, [from, to], [{}, ran], [{ balls: [0, 1], at: 0.3 }]), false);
        expect(shot).toMatchObject({ moved: [2, 3], met: [[2, 3]], fault: false, into: true });
        expect(shot.runs).toEqual([{ id: "1", way: 1, at: 2, ball: 3, off: expect.closeTo(1.0008, 3) as number }]);
    });

    it("counts a ball that went off as moved, and has it wait where it left", () => {
        const to = [{ x: 6.4, y: 5.3 }, { x: 0, y: 7 }, ...from.slice(2)];
        const left = { left: { x: 0, y: 7, at: 1, side: "west" } };
        const turn = turnOf(laid, framed(laid, [from, to], [{}, left]), 0, true);
        expect(turn).toMatchObject({ ball: 2, answer: null, shot: { moved: [2, 3], fault: true } });
        expect(offCourt(turn.after)).toMatchObject([{ ball: 3, corner: false, y: 7 }]);
    });

    it("does not count where a ball met the top of a hoop, or the app could not play it", () => {
        const fine = framed(laid, [from, from]);
        expect(counts(fine)).toBe(true);
        expect(counts({ ...fine, rejected: "too near" })).toBe(false);
        expect(counts(framed(laid, [from, from], [{ deeds: [{ id: "1", did: "crown", at: 1 }] }]))).toBe(false);
    });

    /** Rule 6.7. */
    it("cancels a shot of a ball on the boundary that is not played into the court", () => {
        const edge: Laid = { ...laid, place: { x: EAST - R - 1e-3, y: 9, bearing: 0 }, order: [0, 1, 2, 3] };
        const lies = liesOf(edge);
        const off = [{ x: EAST, y: 9.4 }, { x: 6, y: 9 }, ...lies.slice(2)];
        const left = { left: { x: EAST, y: 9.4, at: 0.2, side: "east" } };
        const out = shotOf(edge, framed(edge, [lies, off], [left]), false);
        expect(out.into).toBe(false);
        const over = [
            [{ x: 10, y: 9 }, ...lies.slice(1)],
            [{ x: 0, y: 9 }, ...lies.slice(1)],
        ];
        expect(shotOf(edge, framed(edge, [lies, ...over], [left]), false).into).toBe(true);

        const game = played(NEW, { into: false, runs: [runs(NEW, 0)] });
        expect(stateOf(game).score).toEqual([0, 0]);
        expect(offCourt(stateOf(game).laid).map((w) => w.ball)).toEqual([0, 2, 3]);
        expect(asks({ ball: 0, shot: { ...out, fault: true }, answer: null, after: edge })).toBe(false);
    });
});

describe("the aim to begin with", () => {
    const hoop = COURT.hoops.find((h) => h.id === "1")?.centre as CourtPoint;
    const north = { id: "1", way: 1 } as const;

    it("is at the hoop's middle from the side it is run from, within 45° of straight", () => {
        expect(facing({ x: hoop.x, y: hoop.y - 3 }, north)).toBeCloseTo(0, 9);
        expect(facing({ x: hoop.x - 1, y: hoop.y - 1.01 }, north)).toBeCloseTo(Math.atan2(1, 1.01), 9);
        expect(facing({ x: hoop.x, y: hoop.y + 3 }, { id: "1", way: -1 })).toBeCloseTo(Math.PI, 9);
    });

    it("is at a spot 1 m in front of it from anywhere else", () => {
        expect(facing({ x: hoop.x - 4, y: hoop.y - 1 }, north)).toBeCloseTo(Math.PI / 2, 9);
        expect(facing({ x: hoop.x + 2, y: hoop.y + 1 }, north)).toBeCloseTo(Math.PI + Math.PI / 4, 9);
    });

    it("is straight through for a ball in its jaws", () => {
        expect(facing({ x: hoop.x + 2e-3, y: hoop.y + 0.02 }, north)).toBeCloseTo(0, 9);
        expect(facing({ x: hoop.x, y: hoop.y - 0.02 }, { id: "1", way: -1 })).toBeCloseTo(Math.PI, 9);
    });
});

describe("a ball in the corner", () => {
    const { laid } = stateOf(played(NEW));

    it("is put anywhere within a yard of it, and no further", () => {
        const near = placedAt(laid, { x: EAST - 0.2, y: 0.3 });
        expect(near.place).toMatchObject({ x: expect.closeTo(EAST - 0.2, 9) as number, y: 0.3 });
        for (const point of [
            { x: 10, y: 10 },
            { x: EAST + 1, y: 5 },
            { x: 3, y: -2 },
        ]) {
            const { place } = placedAt(laid, point);
            expect(Math.hypot(EAST - place.x, place.y)).toBeLessThanOrEqual(YARD);
            expect(mayLie(placedAt(laid, point))).toBe(true);
        }
    });

    it("keeps clear of a ball lying there, and no other ball is moved by hand", () => {
        const taken: Laid = { ...laid, others: [{ x: EAST - 0.3, y: 0.3 }] };
        expect(placedAt(taken, { x: EAST - 0.31, y: 0.3 })).toBe(taken);
        const out: Laid = { ...laid, waiting: (laid.waiting ?? []).filter((w) => w.ball !== 1) };
        expect(placedAt(out, { x: EAST - 0.5, y: 0.5 })).toBe(out);
    });
});
