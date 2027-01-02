/**
 * A match as it is played on one device, handed round: who plays, and the game; kept on the device after each turn
 * (golf croquet design §2 and §10).
 */
import { COURT } from "../../lab/index";
import {
    LENGTHS,
    asks,
    ballAfter,
    partOf,
    sideOf,
    type Answer,
    type Game,
    type Run,
    type Sent,
    type Shot,
    type Side,
    type Turn,
} from "../../match/golf";
import { NAMES } from "../balls";
import type { Holding } from "../grips";
import { keep, read } from "../kept";
import { laidFrom, lawnSpeed, writtenOf } from "../keptLawn";
import { list, number, oneOf, readBack, refuse, thing, truth, type Found } from "../readBack";
import { playerFrom, type Player } from "./players";

/** One player, or two partners, the first with the side's blue or red ball. */
export type Players = readonly [Player] | readonly [Player, Player];

export interface Match {
    /** The side with blue and black, and the one with red and yellow. */
    readonly sides: readonly [Players, Players];
    /** The lawn's speed (s). */
    readonly lawn: number;
    readonly game: Game;
}

/** Who plays ball `ball`. */
export function playerOf({ sides }: Pick<Match, "sides">, ball: number): Player {
    const players = sides[sideOf(ball)];
    return players[partOf(ball, players.length)] ?? players[0];
}

/** `match` with whoever plays ball `ball` holding the mallet so. */
export function withHolding(match: Match, ball: number, holding: Holding): Match {
    const side = sideOf(ball);
    const part = partOf(ball, match.sides[side].length);
    const held = (players: Players): Players =>
        players.map((player, i) => (i === part ? { ...player, holding } : player)) as unknown as Players;
    const [first, second] = match.sides;
    return { ...match, sides: side === 0 ? [held(first), second] : [first, held(second)] };
}

/** What a side is called. */
export const sideSays = ({ sides }: Pick<Match, "sides">, side: Side): string =>
    sides[side].map(({ name }) => name).join(" and ");

const KEY = "croquet-sim.match";
const VERSION = 1;

/** `match` as text. */
export const matchText = ({ sides, lawn, game: { turns, ...game } }: Match): string =>
    JSON.stringify({
        ...{ version: VERSION, sides, lawn, ...game },
        turns: turns.map((turn) => ({ ...turn, after: writtenOf(turn.after) })),
    });

/** Keeps `match` on this device, unless it could not be gone on with; null for none. */
export function keepMatch(match: Match | null): void {
    const text = match === null ? "" : matchText(match);
    if (match === null || matchOf(text) !== null) {
        keep(KEY, text);
    }
}

/** The match kept on this device; null where there is none, or none that can be gone on with. */
export function savedMatch(): Match | null {
    const text = read(KEY);
    return text === null ? null : matchOf(text);
}

function playersFrom(value: unknown): Players {
    const [first, second, ...more] = list(value).map(playerFrom);
    if (first === undefined || more.length > 0) {
        return refuse("not one player or two");
    }
    return second === undefined ? [first] : [first, second];
}

const ballFrom = (value: unknown): number =>
    oneOf(
        value,
        NAMES.map((_, i) => i),
    );

function runFrom(value: unknown): Run {
    const { id, way, ball, at, off } = thing(value);
    return {
        id: oneOf(
            id,
            COURT.hoops.map((hoop) => hoop.id),
        ),
        way: oneOf<1 | -1>(way, [1, -1]),
        ball: ballFrom(ball),
        at: number(at),
        off: number(off, 0),
    };
}

function shotFrom(value: unknown): Shot {
    const { runs, moved, met, fault, into } = thing(value);
    return {
        runs: list(runs).map(runFrom),
        moved: list(moved).map(ballFrom),
        met: list(met).map((pair) => {
            const [a, b] = list(pair);
            return [ballFrom(a), ballFrom(b)];
        }),
        fault: truth(fault),
        into: truth(into),
    };
}

function sentFrom(value: unknown): Sent {
    const { ball, to, again } = thing(value);
    return { ball: ballFrom(ball), to: oneOf<Sent["to"]>(to, ["west", "east"]), again: truth(again) };
}

/** The extra strokes that each of `sides`' players has, one number for each. */
const receivesFrom = (value: unknown, sides: Match["sides"]): NonNullable<Game["receives"]> => {
    const [first, second] = list(value).map((side) => list(side).map((strokes) => number(strokes, 0)));
    return first?.length === sides[0].length && second?.length === sides[1].length
        ? [first, second]
        : refuse("not each player's strokes");
};

/** The turn `value`, that of `ball`; only the `last` may have still to be answered. */
function turnFrom(value: unknown, ball: number, last: boolean): Turn {
    const found = thing(value);
    const turn: Turn = {
        ball: found["ball"] === ball ? ball : refuse("out of turn"),
        shot: found["shot"] === null ? null : shotFrom(found["shot"]),
        answer: found["answer"] === null ? null : oneOf<Answer>(found["answer"], ["left", "back"]),
        after: laidFrom(found["after"]),
        ...(found["sent"] === undefined ? {} : { sent: list(found["sent"]).map(sentFrom) }),
        ...(found["extra"] === undefined ? {} : { extra: truth(found["extra"]) }),
    };
    const waits = turn.shot?.fault === true && turn.answer === null;
    return waits && !(last && asks(turn)) ? refuse("a fault not answered") : turn;
}

function matchFrom(found: Found): Match {
    if (found["version"] !== VERSION) {
        return refuse("another version");
    }
    const [one, two, ...more] = list(found["sides"]).map(playersFrom);
    if (one === undefined || two === undefined || more.length > 0) {
        return refuse("not two sides");
    }
    const first = ballFrom(found["first"]);
    const written = list(found["turns"]);
    const turns = written.reduce<readonly Turn[]>((so, turn, i) => {
        const before = so.at(-1);
        return [...so, turnFrom(turn, before === undefined ? first : ballAfter(before), i === written.length - 1)];
    }, []);
    return {
        sides: [one, two],
        lawn: lawnSpeed(found["lawn"]),
        game: {
            length: oneOf(found["length"], LENGTHS),
            first,
            turns,
            ...(found["receives"] === undefined ? {} : { receives: receivesFrom(found["receives"], [one, two]) }),
        },
    };
}

const matchOf = (text: string): Match | null => readBack(text, matchFrom);
