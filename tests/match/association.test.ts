/** Association croquet stroke by stroke, without a screen (association croquet design §3 to §6). */
import { describe, expect, it } from "vitest";
import type { FramedPlay } from "../../src/lab/frames";
import { COURT, PEG, YARD, fromAim, joinedIn, liesOf, mayLie, type CourtPoint, type Laid } from "../../src/lab/index";
import {
    HOOPS,
    LENGTHS,
    aimedFirst,
    aimedFor,
    answered,
    croquetOn,
    didOf,
    isBack,
    mayLeave,
    nextOf,
    offered,
    startedWith,
    stateOf,
    stopsCroquet,
    stopsOn,
    stopsOver,
    strokeLeft,
    strokeMissed,
    strokeOf,
    withOver,
    withStroke,
    withoutLast,
    type Did,
    type Game,
    type State,
} from "../../src/match/association";
import type { Hoop, Run } from "../../src/match/golf";

const [BLUE, RED, BLACK, YELLOW] = [0, 1, 2, 3] as const;
const R = COURT.ball.radius;
const NEW: Game = { length: 14, first: 0, strokes: [] };
const QUIET: Did = { runs: [], met: [], pegs: [], off: [], moved: [], fault: false };
const met = (...balls: number[]): Pick<Did, "met"> => ({ met: balls.map((ball, i) => ({ ball, at: 1 + i })) });

/** Where ball `ball` lies to begin with: apart from the others, the hoops and the peg. */
const spot = (ball: number): CourtPoint => ({ x: 3 + 2 * ball, y: 12 });

/** `game` with a stroke played on `laid` that did `did`, its ball ending at `to`. */
function hit(game: Game, did: Partial<Did> = {}, laid: Laid = stateOf(game).laid, to?: CourtPoint): Game {
    const ball = laid.order?.[0] ?? 0;
    const waiting = (laid.waiting ?? []).filter((w) => w.ball !== ball);
    const lies = liesOf(laid);
    const after: Laid = {
        place: { ...(to ?? spot(ball)), bearing: 0 },
        aim: { type: "single-ball", split: 0 },
        others: lies.slice(1),
        ...(laid.order === undefined ? {} : { order: laid.order }),
        partway: [],
        waiting,
    };
    return withStroke(game, { ball, before: laid, did: { ...QUIET, moved: [ball], ...did }, after, answer: null });
}

/** `game` with croquet taken from `from`, doing `did`. */
function croquet(game: Game, from: number, did: Partial<Did> = {}): Game {
    const laid = croquetOn(stateOf(game), from);
    expect(laid).not.toBeNull();
    return hit(game, { moved: [0, from], ...did }, laid as Laid);
}

/** Ball `ball` running the hoop that is next for it in `game`, or the one `on` from that. */
function runs(game: Game, ball: number, { on = 0, at = 1 } = {}): Run {
    const hoop = nextOf(game.length, (stateOf(game).points[ball] ?? 0) + on) as Hoop;
    return { ...hoop, ball, at, off: 1 };
}

/** A game once all four balls have been played in, blue's side to play. */
const OPEN = [0, 1, 2, 3].reduce((game) => hit(game), NEW);

/** OPEN, or a game like it, with ball `ball` given all its hoops but `short`, by being peeled in blue's turns. */
function brought(ball: number, short = 0, game = OPEN): Game {
    let next = game;
    for (let i = 0; i < HOOPS[game.length].length - short; i += 1) {
        next = hit(hit(next, { runs: [runs(next, ball)] }));
        // The striker's own hoop goes on with the turn, which a quiet stroke then ends; a peel has ended it already.
        next = stateOf(next).side === 0 ? next : hit(next);
    }
    return next;
}

describe("the length of a game", () => {
    it.each(LENGTHS)("of %i points gives each of a side's balls half of them", (length) => {
        // Two balls a side, each with its hoops and the peg.
        expect(2 * (HOOPS[length].length + 1)).toBe(length);
        expect(nextOf(length, HOOPS[length].length)).toBe(PEG);
        expect(nextOf(length, HOOPS[length].length + 1)).toBeNull();
    });

    it("starts at hoop 3 for 22 points and hoop 5 for 18, with the last six on an upright", () => {
        expect(HOOPS[22][0]?.id).toBe("3");
        expect(HOOPS[18][0]?.id).toBe("5");
        expect(HOOPS[26].map(isBack)).toEqual([...Array<boolean>(6).fill(false), ...Array<boolean>(6).fill(true)]);
    });
});

/** Law 11. */
describe("the first four turns", () => {
    it("bring in each side's two balls, either first, from a baulk-line", () => {
        let state = stateOf(NEW);
        expect(state).toMatchObject({ stage: "start", side: 0, ball: BLUE, choices: [BLUE, BLACK] });
        expect(state.laid.place.y).toBeCloseTo(YARD, 9);
        expect(mayLie(state.laid)).toBe(true);
        let game = hit(NEW, {}, startedWith(NEW, state, BLACK));
        expect(stateOf(game)).toMatchObject({ side: 1, choices: [RED, YELLOW] });
        game = hit(game);
        expect(stateOf(game)).toMatchObject({ side: 0, choices: [BLUE] });
        game = hit(game);
        state = stateOf(game);
        expect(state).toMatchObject({ side: 1, choices: [YELLOW] });
        expect(liesOf(state.laid)).toHaveLength(4);
        expect(stateOf(hit(game)).choices).toEqual([BLUE, BLACK]);
    });

    it("do not let a ball be left that is not in the game yet", () => {
        expect(mayLeave(stateOf(NEW).laid)).toBe(false);
        expect(mayLeave(stateOf(OPEN).laid)).toBe(true);
    });

    it("take a ball that was picked and not played off again", () => {
        const state = stateOf(NEW);
        const black = startedWith(NEW, state, BLACK);
        expect(black.order).toEqual([BLACK]);
        expect(mayLie(black)).toBe(true);
        expect(startedWith(NEW, state, RED)).toBe(state.laid);
    });
});

describe("a turn", () => {
    it("ends with a stroke that hits nothing and makes no hoop", () => {
        expect(stateOf(hit(OPEN))).toMatchObject({ stage: "start", side: 1, came: { due: { why: "nothing" } } });
    });

    it("goes on after the ball's own hoop, for one stroke", () => {
        const game = hit(OPEN, { runs: [runs(OPEN, BLUE)] });
        expect(stateOf(game)).toMatchObject({ stage: "on", side: 0, ball: BLUE, points: [1, 0, 0, 0], score: [1, 0] });
        expect(stateOf(hit(game)).stage).toBe("start");
    });

    it("does not go on for a hoop run out of order, or for another ball's", () => {
        const wrong = stateOf(hit(OPEN, { runs: [runs(OPEN, BLUE, { on: 1 })] }));
        expect(wrong).toMatchObject({ stage: "start", score: [0, 0], came: { wrong: [{ id: "2" }] } });
        const peel = stateOf(hit(OPEN, { runs: [runs(OPEN, BLACK)], ...met(BLACK) }));
        expect(peel).toMatchObject({ points: [0, 0, 1, 0], stage: "say", came: { due: { from: BLACK } } });
    });

    it("has croquet taken from the first live ball hit, and then a stroke more", () => {
        const roquet = hit(OPEN, met(RED, BLACK));
        const state = stateOf(roquet);
        expect(state).toMatchObject({ stage: "say", side: 0, came: { due: { is: "croquet", from: RED } } });
        expect(offered(roquet, state)).toEqual([RED, BLACK]);
        const taken = croquet(roquet, RED);
        expect(stateOf(taken)).toMatchObject({ stage: "on", dead: [RED], came: { croqueted: RED } });
        expect(stateOf(hit(taken))).toMatchObject({ stage: "start", side: 1, dead: [] });
    });

    it("has a roquet in a croquet stroke followed by croquet", () => {
        const game = croquet(hit(OPEN, met(RED)), RED, met(BLACK));
        expect(stateOf(game)).toMatchObject({ stage: "say", came: { due: { from: BLACK } } });
    });

    /** Law 18.7. */
    it("ends in a croquet stroke that sends a ball off, unless the striker's made a roquet or its hoop", () => {
        const from = hit(OPEN, met(RED));
        const due = (did: Partial<Did>) => stateOf(croquet(from, RED, did)).came?.due;
        expect(due({ off: [RED] })).toEqual({ is: "over", why: "croquetedOff" });
        expect(due({ off: [RED], ...met(BLACK) })).toEqual({ is: "over", why: "croquetedOff" });
        expect(due({ off: [BLUE] })).toEqual({ is: "over", why: "strikerOff" });
        expect(due({ off: [BLUE], ...met(BLACK) })).toEqual({ is: "croquet", from: BLACK });
        expect(due({ off: [BLUE], runs: [runs(from, BLUE)] })).toEqual({ is: "on" });
        expect(due({ off: [BLACK] })).toEqual({ is: "on" });
    });

    it("counts a roquet whose balls then go off", () => {
        expect(stateOf(hit(OPEN, { ...met(RED), off: [BLUE, RED] })).came?.due).toEqual({ is: "croquet", from: RED });
    });

    it("ends with a ball left where it lies, or a swing that missed it", () => {
        const { laid } = stateOf(OPEN);
        expect(stateOf(withStroke(OPEN, strokeLeft(laid)))).toMatchObject({ side: 1, came: { due: { why: "left" } } });
        const missed = stateOf(withStroke(OPEN, strokeMissed(laid, false)));
        expect(missed).toMatchObject({ side: 1, stage: "start", came: { due: { why: "nothing" } } });
        // Blue lies where it did.
        expect(liesOf(missed.laid)).toContainEqual(spot(BLUE));
    });

    it("is taken back a stroke at a time", () => {
        const roquet = hit(OPEN, met(RED));
        expect(stateOf(withoutLast(croquet(roquet, RED)))).toEqual(stateOf(roquet));
        expect(withoutLast(NEW).strokes).toEqual([]);
    });
});

describe("a dead ball", () => {
    /** Blue has taken croquet from red, and then hit it again. */
    const again = hit(croquet(hit(OPEN, met(RED)), RED), met(RED));

    it("is no roquet, and the player is asked what is next all the same", () => {
        const state = stateOf(again);
        expect(state).toMatchObject({ stage: "say", side: 0, dead: [RED], came: { due: { why: "nothing" } } });
        expect(offered(again, state)).toEqual([RED]);
        expect(stopsOver(state)).toBeNull();
        expect(stopsOn(state)).toMatchObject({ is: "over", why: "nothing" });
        expect(stateOf(withOver(again))).toMatchObject({ stage: "start", side: 1 });
    });

    /** Laws 23.3.3 and 28.4. */
    it("may have croquet taken from it with no word said, which scores nothing, ends the turn and puts the balls back", () => {
        const before = stateOf(again);
        expect(stopsCroquet(before, RED)).toBeNull();
        const game = croquet(again, RED, { runs: [runs(again, BLUE)], ...met(BLACK) });
        const state = stateOf(game);
        expect(state).toMatchObject({ stage: "start", side: 1, score: [0, 0], came: { due: { why: "dead" } } });
        expect(liesOf(state.laid)).toContainEqual({ x: before.laid.place.x, y: before.laid.place.y });
    });

    it("is live again after the ball's own hoop, and in the next turn", () => {
        const taken = croquet(hit(OPEN, met(RED)), RED);
        const hoop = hit(taken, { runs: [runs(taken, BLUE)] });
        expect(stateOf(hoop).dead).toEqual([]);
        expect(stateOf(hit(hoop, met(RED))).came?.due).toEqual({ is: "croquet", from: RED });
        const next = withOver(again);
        expect(stateOf(hit(next, met(BLUE))).came?.due).toEqual({ is: "croquet", from: BLUE });
    });

    it("lets a live ball hit after it be roqueted", () => {
        const game = hit(croquet(hit(OPEN, met(RED)), RED), met(RED, YELLOW));
        expect(stateOf(game).came?.due).toEqual({ is: "croquet", from: YELLOW });
    });
});

/** Laws 23.2, 28.5, 28.6 and 38.1. */
describe("what the player says is next", () => {
    const roquet = stateOf(hit(OPEN, met(RED, BLACK)));

    it("is stopped where croquet has still to be taken, or is asked for from another live ball", () => {
        const first = { is: "croquet", from: RED };
        expect(stopsOn(roquet)).toEqual(first);
        expect(stopsOver(roquet)).toEqual(first);
        expect(stopsCroquet(roquet, BLACK)).toEqual(first);
        expect(stopsCroquet(roquet, RED)).toBeNull();
    });

    it("does not end a turn that is not over", () => {
        const game = hit(OPEN, met(RED));
        expect(withOver(game)).toBe(game);
    });
});

/** Law 21. */
describe("a hoop and a ball hit in one stroke", () => {
    const hoop = COURT.hoops.find((h) => h.id === "1")?.centre as CourtPoint;
    /** Blue for hoop 1, with `ball` lying `beyond` (m) past the middle of it, and croquet already taken from `dead`. */
    function past(ball: number, beyond: number, dead = false, game = OPEN): State {
        const start = dead ? croquet(hit(game, met(ball)), ball) : game;
        const { laid } = stateOf(start);
        const others = (laid.others ?? []).map((lie, i) =>
            laid.order?.[i + 1] === ball ? { x: hoop.x, y: hoop.y + beyond } : lie,
        );
        return stateOf(hit(start, { runs: [runs(start, BLUE)], ...met(ball) }, { ...laid, others }));
    }

    it("are both had where the ball lay clear beyond it, dead or not", () => {
        for (const dead of [false, true]) {
            const state = past(RED, 1, dead);
            expect(state).toMatchObject({ points: [1, 0, 0, 0], dead: [], stage: "say" });
            expect(state.came).toMatchObject({ due: { is: "croquet", from: RED }, lost: null });
        }
    });

    it("are a roquet alone where a live ball lay in the hoop or before it", () => {
        for (const beyond of [0, -0.5, R]) {
            const state = past(RED, beyond);
            expect(state).toMatchObject({ points: [0, 0, 0, 0] });
            expect(state.came).toMatchObject({ due: { is: "croquet", from: RED }, lost: { id: "1" }, wrong: [] });
        }
    });

    it("are a hoop alone where a dead one did, and croquet may then not be taken from it", () => {
        const state = past(RED, 0, true);
        expect(state).toMatchObject({ points: [1, 0, 0, 0], stage: "say", came: { due: { is: "on" }, lost: null } });
        expect(stopsCroquet(state, RED)).toEqual({ is: "unmet" });
        expect(stopsOn(state)).toBeNull();
    });
});

/** Law 22. */
describe("the peg", () => {
    const pegs = (...balls: number[]): Pick<Did, "pegs"> => ({ pegs: balls.map((ball, i) => ({ ball, at: 2 + i })) });

    it("is scored by a rover alone, which then leaves the lawn and ends the turn", () => {
        expect(stateOf(hit(OPEN, pegs(BLUE))).score).toEqual([0, 0]);
        const game = hit(brought(BLUE), pegs(BLUE));
        const state = stateOf(game);
        expect(state).toMatchObject({ points: [7, 0, 0, 0], out: [BLUE], side: 1, stage: "start", winner: null });
        expect(liesOf(state.laid)).toHaveLength(3);
        expect(mayLie(state.laid, 1)).toBe(true);
        // Black is then the side's only ball.
        expect(stateOf(hit(game))).toMatchObject({ side: 0, choices: [BLACK], ball: BLACK });
    });

    it("is scored in the stroke that makes the ball a rover, if hit after the hoop", () => {
        const game = brought(BLUE, 1);
        const last = { runs: [runs(game, BLUE, { at: 1 })] };
        expect(stateOf(hit(game, { ...last, ...pegs(BLUE) })).out).toEqual([BLUE]);
        expect(stateOf(hit(game, { ...last, pegs: [{ ball: BLUE, at: 0.5 }] })).points[BLUE]).toBe(6);
    });

    it("is not scored by the striker's ball after a roquet", () => {
        const rover = brought(BLUE);
        const state = stateOf(hit(rover, { ...met(RED), ...pegs(BLUE) }));
        expect(state).toMatchObject({ out: [], came: { due: { is: "croquet", from: RED } } });
    });

    it("is scored for another rover only by a rover", () => {
        const one = brought(BLACK);
        expect(stateOf(hit(one, { ...met(BLACK), ...pegs(BLACK) })).out).toEqual([]);
        const both = brought(BLUE, 0, one);
        const state = stateOf(hit(both, { ...met(BLACK), ...pegs(BLACK) }));
        expect(state).toMatchObject({ out: [BLACK], side: 1, came: { due: { why: "out" } } });
    });

    it("wins the game once both of a side's balls are out", () => {
        const both = brought(BLUE, 0, brought(BLACK));
        const game = croquet(hit(both, met(BLACK)), BLACK, pegs(BLACK, BLUE));
        expect(stateOf(game)).toMatchObject({ stage: "won", winner: 0, score: [14, 0] });
    });

    it("does not end the turn for a croqueted ball that is pegged out, even if it would have gone off", () => {
        const both = brought(BLUE, 0, brought(BLACK));
        const game = croquet(hit(both, met(BLACK)), BLACK, { ...pegs(BLACK), off: [BLACK] });
        expect(stateOf(game)).toMatchObject({ stage: "on", side: 0, ball: BLUE, out: [BLACK] });
        expect(liesOf(stateOf(game).laid)).toHaveLength(3);
    });
});

/** Law 29.3. */
describe("a fault", () => {
    const made = hit(OPEN, { fault: true, runs: [runs(OPEN, BLUE)] }, undefined, { x: 15, y: 20 });

    it("has the other side choose, scores nothing and ends the turn", () => {
        expect(stateOf(made)).toMatchObject({ stage: "answer", side: 0, score: [0, 0] });
        const left = stateOf(answered(made, "left"));
        expect(left).toMatchObject({ stage: "start", side: 1, score: [0, 0] });
        expect(liesOf(left.laid)).toContainEqual({ x: 15, y: 20 });
        expect(liesOf(stateOf(answered(made, "back")).laid)).toContainEqual(spot(BLUE));
    });

    it("keeps a ball in the game that was played in with one", () => {
        const first = answered(hit(NEW, { fault: true }), "back");
        const { laid, choices } = stateOf(hit(first));
        expect(choices).toEqual([BLACK]);
        expect(mayLie(laid)).toBe(true);
        expect(liesOf(laid).some((lie) => Math.abs(lie.y - YARD) < 1e-9)).toBe(true);
    });

    it("has nothing to choose where no ball moved, as in a croquet stroke that missed", () => {
        const roquet = hit(OPEN, met(RED));
        const laid = croquetOn(stateOf(roquet), RED) as Laid;
        const state = stateOf(withStroke(roquet, strokeMissed(laid, false)));
        expect(state).toMatchObject({ stage: "start", side: 1, came: { due: { why: "fault" } } });
        expect(joinedIn(state.laid)).toBe(1);
        expect(mayLie(state.laid)).toBe(true);
    });
});

describe("the aim as a stroke begins", () => {
    const laid: Laid = {
        place: { x: 6.4, y: 3.4, bearing: 1 },
        aim: { type: "single-ball", split: 0 },
        others: [
            { x: 8.4, y: 3.4 },
            { x: 6.4, y: 1.4 },
            { x: 20, y: 20 },
        ],
        order: [BLUE, RED, BLACK, YELLOW],
    };
    const [hoop] = HOOPS[14] as [Hoop];

    it("is at the hoop where it is near and can be run, and else at the nearest ball but the one just croqueted", () => {
        expect(aimedFirst(laid, hoop, null).place.bearing).toBeCloseTo(0, 2);
        const beside = { ...laid, place: { x: 10, y: 6.4, bearing: 1 } };
        expect(aimedFirst(beside, hoop, null)).toEqual(aimedFor(beside, hoop, RED));
        expect(aimedFirst(beside, hoop, RED)).toEqual(aimedFor(beside, hoop, BLACK));
    });

    it("is at the peg for a rover near it", () => {
        const { x, y } = COURT.peg.centre;
        const by = { ...laid, place: { x: x - 2, y, bearing: 0 } };
        expect(aimedFirst(by, PEG, null).place.bearing).toBeCloseTo(Math.PI / 2, 9);
        expect(aimedFor(by, hoop, PEG).place.bearing).toBeCloseTo(Math.PI / 2, 9);
    });
});

describe("what a stroke did", () => {
    it("is told by which ball each is", () => {
        const laid: Laid = {
            place: { x: 12, y: 16, bearing: 0 },
            aim: { type: "single-ball", split: 0 },
            others: [
                { x: 12, y: 17 },
                { x: 20, y: 20 },
                { x: 21, y: 21 },
            ],
            order: [BLACK, YELLOW, BLUE, RED],
        };
        const from = liesOf(laid);
        const to = [{ x: 12, y: 16.9 }, { x: 0.3, y: 20 }, ...from.slice(2)];
        const frames = [from, to].map((balls) => {
            const seen = balls.map((p) => fromAim(laid.place, p));
            return { lawn: seen.slice(0, 1), others: seen.slice(1) };
        });
        const still = { deeds: [], left: null, placed: null, partway: null };
        const court = [
            { ...still, deeds: [{ id: PEG, did: "hit", at: 2 }] },
            { ...still, left: { x: 0, y: 20, at: 3, side: "west" }, placed: { x: YARD, y: 20 } },
            still,
            still,
        ];
        const hits = [
            { balls: [0, 1], at: 0.5 },
            { balls: [1, 2], at: 0.7 },
        ];
        const framed = { frames, court, hits } as unknown as FramedPlay;
        expect(didOf(laid, framed, false)).toEqual({
            runs: [],
            met: [{ ball: YELLOW, at: 0.5 }],
            pegs: [{ ball: BLACK, at: 2 }],
            off: [YELLOW],
            moved: [BLACK, YELLOW],
            fault: false,
        });
        const { after } = strokeOf(laid, framed, 0, false);
        expect(liesOf(after)[1]).toEqual({ x: YARD, y: 20 });
    });
});
