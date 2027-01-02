/** A match kept between visits, and what it says of a turn (golf croquet design §3, §5 and §10). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    HOOPS,
    answered,
    stateOf,
    turnDeclared,
    withExtra,
    withSent,
    withTurn,
    type Answer,
    type Game,
    type Run,
    type Shot,
} from "../../src/match/golf";
import type { Holding } from "../../src/viewer/grips";
import { NAMES } from "../../src/viewer/balls";
import {
    keepMatch,
    matchText,
    playerOf,
    savedMatch,
    sideSays,
    withHolding,
    type Match,
} from "../../src/viewer/match/match";
import { marksOf } from "../../src/viewer/match/marks";
import { scoreSays, turnCame, turnSays } from "../../src/viewer/match/say";

const HELD: Holding = { grip: "standard", topHand: "left", style: "centre" };
const QUIET: Shot = { runs: [], moved: [], met: [], fault: false, into: true };
const player = (name: string, holding = HELD) => ({ name, holding });
const NEW: Match = {
    sides: [[player("Ann")], [player("Bob"), player("Cat", { ...HELD, topHand: "right" })]],
    lawn: 10,
    game: { length: 7, first: 0, turns: [] },
};

/** `game` with its next ball played out on to the lawn, the shot having done as `did` has it besides. */
function played(game: Game, did: Partial<Shot> = {}, answer: Answer | null = null): Game {
    const { ball, laid } = stateOf(game);
    const waiting = (laid.waiting ?? []).filter((w) => w.ball !== ball);
    const after = { ...laid, place: { ...laid.place, x: 3 + 2 * ball, y: 12 } };
    return withTurn(game, { ball, shot: { ...QUIET, moved: [ball], ...did }, answer, after: { ...after, waiting } });
}
const run = (ball: number, on = 0, way: 1 | -1 = 1): Run => ({
    ...(HOOPS[7][on] as { id: string }),
    way,
    ball,
    at: 1,
    off: 1 + ball,
});

let store: Map<string, string>;
beforeEach(() => {
    store = new Map();
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
    });
});
afterEach(() => vi.unstubAllGlobals());

describe("who plays", () => {
    it("is one player with both balls, or two with one each", () => {
        expect(NAMES.map((_, ball) => playerOf(NEW, ball).name)).toEqual(["Ann", "Bob", "Ann", "Cat"]);
        expect([sideSays(NEW, 0), sideSays(NEW, 1)]).toEqual(["Ann", "Bob and Cat"]);
    });

    it("changes how they alone hold the mallet", () => {
        const next = withHolding(NEW, 3, { ...HELD, grip: "irish" });
        expect(NAMES.map((_, ball) => playerOf(next, ball).holding.grip)).toEqual([
            "standard",
            "standard",
            "standard",
            "irish",
        ]);
    });
});

describe("a match kept and read back", () => {
    const back = (game: Game): Match | null => {
        keepMatch({ ...NEW, game });
        return savedMatch();
    };

    it("is as it was: new, half finished, with a fault to be answered, and won", () => {
        let game = NEW.game;
        expect(back(game)).toEqual(NEW);
        game = played(game, { runs: [run(0)], met: [[0, 1]] });
        game = withTurn(game, turnDeclared(stateOf(game).laid));
        expect(stateOf((back(game) as Match).game)).toEqual(stateOf(game));
        const asked = played(game, { fault: true });
        expect(back(asked)?.game.turns.at(-1)).toMatchObject({ answer: null, shot: { fault: true } });
        expect(back(answered(asked, "back"))?.game.turns.at(-1)?.answer).toBe("back");
        for (let on = 1; on < 4; on += 1) {
            game = played(game, { runs: [run(0, on, HOOPS[7][on]?.way)] });
        }
        expect(stateOf((back(game) as Match).game)).toMatchObject({ winner: 0, score: [4, 0] });
    });

    it("has the balls sent back as offside", () => {
        const game = played(played(NEW.game), { runs: [run(0)] });
        // Blue lies short of the line, so it is moved past it.
        const [blue, black] = game.turns;
        const up = { ...blue, after: { ...blue?.after, place: { x: 4, y: 25, bearing: 0 } } } as typeof blue;
        const past = {
            ...game,
            turns: [up, { ...black, after: { ...black?.after, others: [{ x: 4, y: 25 }] } }],
        } as Game;
        const sent = withSent(past, 0, "east");
        expect(sent.turns.at(-1)?.sent).toEqual([{ ball: 0, to: "east", again: false }]);
        expect(stateOf((back(sent) as Match).game)).toEqual(stateOf(sent));
    });

    it("has the extra strokes, and the one that is to be played", () => {
        const some = { ...NEW.game, receives: [[2], [0, 1]] } as const;
        const more = withExtra(played(some));
        expect((back(more) as Match).game.receives).toEqual(some.receives);
        expect(stateOf((back(more) as Match).game)).toEqual(stateOf(more));
        expect(stateOf((back(played(more)) as Match).game)).toMatchObject({ ball: 1, extra: false });
    });

    it("is none where there is none, or it was ended", () => {
        expect(savedMatch()).toBeNull();
        keepMatch(NEW);
        keepMatch(null);
        expect(savedMatch()).toBeNull();
    });

    it("is none where any part of it is damaged", () => {
        const game = played(played(NEW.game), { runs: [run(1)] });
        const text = matchText({ ...NEW, game });
        const read = (damaged: string): Match | null => {
            store.set("croquet-sim.match", damaged);
            return savedMatch();
        };
        expect(read(text)).not.toBeNull();
        const whole = JSON.parse(text) as Record<string, unknown> & { turns: Record<string, unknown>[] };
        const [one, two] = whole.turns;
        for (const damage of [
            { version: 2 },
            { length: 8 },
            { lawn: 11 },
            { first: 4 },
            { first: 1 },
            { sides: [whole["sides"]] },
            { sides: [[], [player("Bob")]] },
            { sides: [[player("")], [player("Bob")]] },
            { turns: [two, one] },
            { turns: [{ ...one, extra: true }, two] },
            { receives: [[1], [1]] },
            { receives: [[1], [1, -1]] },
            { turns: [{ ...one, after: null }] },
            { turns: [{ ...one, answer: "perhaps" }] },
            { turns: [{ ...one, shot: { ...QUIET, runs: [{ ...run(0), id: "7" }] } }] },
            // Only the last turn may have still to be answered.
            { turns: [{ ...one, shot: { ...QUIET, moved: [0], fault: true } }, two] },
        ]) {
            expect(read(JSON.stringify({ ...whole, ...damage })), JSON.stringify(damage)).toBeNull();
        }
        expect(read(text.slice(0, -5))).toBeNull();
    });
});

describe("what is said", () => {
    const came = (did: Partial<Shot>, answer: Answer | null = null): string => {
        const game = played(NEW.game, did, answer);
        const turn = game.turns[0];
        return turn === undefined ? "" : turnCame(NEW, stateOf(NEW.game), turn, stateOf(game)).join(" ");
    };

    it("is whose turn it is, the hoop, and the score with the most first", () => {
        expect(turnSays(NEW, stateOf(NEW.game))).toBe("Ann plays blue. Hoop 1");
        expect(turnSays(NEW, stateOf(played(NEW.game, { runs: [run(0)] })))).toBe("Bob plays red. Hoop 2");
        expect(scoreSays([2, 4])).toBe("4–2");
        const more = withExtra(played({ ...NEW.game, receives: [[1], [0, 0]] }));
        expect(turnSays(NEW, stateOf(more))).toBe("Ann plays blue again. Hoop 1");
        const ran = played(more, { runs: [run(0)] });
        expect(turnCame(NEW, stateOf(more), ran.turns[1] as (typeof ran.turns)[number], stateOf(ran))).toEqual([
            "No point for blue: an extra stroke scores none for its own side (Rule 20.4).",
        ]);
    });

    it("is who a point is to, and why a hoop run was none", () => {
        expect(came({})).toBe("");
        expect(came({ runs: [run(3)] })).toBe("Hoop 1 to Bob and Cat, with yellow.");
        expect(came({ runs: [run(0, 1)] })).toBe("No point for blue at hoop 2: hoop 1 was next.");
        expect(came({ runs: [run(0, 0, -1)] })).toBe("No point for blue at hoop 1: that was the wrong way through.");
        expect(came({ runs: [run(0), run(1)] })).toBe(
            "Hoop 1 to Ann, with blue. No point for red: blue was nearer the hoop before the shot (Rule 7.5.1).",
        );
    });

    it("is what was chosen after a fault, and that a ball has to be played into the court", () => {
        expect(came({ fault: true, runs: [run(0)] }, "left")).toBe("The balls are left where they are.");
        expect(came({ fault: true, runs: [run(1)] }, "left")).toBe(
            "The balls are left where they are. Hoop 1 to Bob and Cat, with red.",
        );
        expect(came({ fault: true, runs: [run(1)] }, "back")).toBe("The balls go back to where they were.");
        expect(came({ into: false })).toContain("Blue was not played into the court");
    });
});

describe("what a match has on the lawn", () => {
    it("puts a peg on a hoop each time it is won, and marks the one that is next until the game is over", () => {
        const pegs = (game: Game) => marksOf(stateOf(game)).flatMap((m) => ("won" in m && m.won.length > 0 ? [m] : []));
        const next = (game: Game) => marksOf(stateOf(game)).flatMap((m) => ("next" in m ? [m] : []));
        const score = (game: Game) => marksOf(stateOf(game)).flatMap((m) => ("score" in m ? [m.score] : []));
        let game: Game = { length: 7, first: 0, turns: [] };
        expect(pegs(game)).toEqual([]);
        expect(next(game)).toEqual([{ next: "1", way: 1 }]);
        const win = (ball: number): void => {
            const { hoop } = stateOf(game);
            game = played(game, { runs: [{ ...hoop, ball, off: 1, at: 1 }] });
        };
        // Three to each side, and the deciding hoop, the first again, to red and yellow.
        [2, 0, 2, 3, 1, 3].forEach(win);
        expect(next(game)).toEqual([{ next: "1", way: 1 }]);
        win(3);
        expect(pegs(game)).toEqual([
            { hoop: "1", won: [0, 1] },
            { hoop: "2", won: [0] },
            { hoop: "3", won: [0] },
            { hoop: "4", won: [1] },
            { hoop: "5", won: [1] },
            { hoop: "6", won: [1] },
        ]);
        expect(next(game)).toEqual([]);
        expect(score(game)).toEqual([[3, 4]]);
    });
});
