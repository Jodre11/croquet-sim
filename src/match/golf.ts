/**
 * A game of golf croquet by the WCF Rules, 6th edition, with no screen in it: a match is its set-up and the list of its
 * turns, and all else is worked out from those. Design: docs/superpowers/specs/2027-01-02-golf-croquet-design.md.
 */
import type { FramedPlay } from "../lab/frames";
import {
    COURT,
    EAST_SPAN,
    GC_FIRST,
    GC_WAITING,
    YARD,
    aimedAt,
    ballOf,
    bearingOf,
    liesOf,
    offCourt,
    onCourt,
    playedOn,
    struckBy,
    type CourtPoint,
    type Laid,
} from "../lab/index";

/** How many points a game may be played for, the best of them winning (Rule 1.4.1). */
export const LENGTHS = [7, 13, 19] as const;
export type Length = (typeof LENGTHS)[number];

/** The side with blue and black, or the one with red and yellow (Rule 1.1.3). */
export type Side = 0 | 1;

/** The side that ball `ball` of the four, in the order of play, belongs to. */
export const sideOf = (ball: number): Side => (ball % 2 === 0 ? 0 : 1);

/** A hoop to be run, and which way along its normal. */
export interface Hoop {
    readonly id: string;
    readonly way: 1 | -1;
}

const [NORTH, SOUTH] = [1, -1] as const;
/** The first twelve hoops in order (Diagram 1), by the hoop's own number. */
const TWELVE: readonly Hoop[] = (
    [
        ["1", NORTH],
        ["2", NORTH],
        ["3", SOUTH],
        ["4", SOUTH],
        ["5", NORTH],
        ["6", NORTH],
        ["2", SOUTH],
        ["1", SOUTH],
        ["4", NORTH],
        ["3", NORTH],
        ["6", SOUTH],
        ["5", SOUTH],
    ] as const
).map(([id, way]) => ({ id, way }));
const nth = (...numbers: readonly number[]): Hoop[] => numbers.map((n) => TWELVE[n - 1] as Hoop);

/** The hoops of a game for so many points, in order (Rules 1.4.2 to 1.4.4). */
export const HOOPS: Readonly<Record<Length, readonly Hoop[]>> = {
    7: [...TWELVE.slice(0, 6), ...nth(1)],
    13: [...TWELVE, ...nth(3)],
    19: [...TWELVE, ...nth(3, 4, 1, 2, 11, 12), ...nth(3)],
};

/** A ball that ran a hoop in a shot. */
export interface Run extends Hoop {
    /** Which of the four it is. */
    readonly ball: number;
    /** When (s) it had run it. */
    readonly at: number;
    /** How far (m) it lay from the hoop before the shot. */
    readonly off: number;
}

/** What a shot did that the Rules ask about, its balls told by which of the four they are. */
export interface Shot {
    readonly runs: readonly Run[];
    /** The balls that moved. */
    readonly moved: readonly number[];
    /** Which balls hit which, in order, but not two that lay touching before it. */
    readonly met: readonly (readonly [number, number])[];
    readonly fault: boolean;
    /** Whether the ball was played into the court: one that lay on the boundary has to be (Rule 6.7). */
    readonly into: boolean;
}

/** What the other side has chosen after a fault: the balls left where they stopped, or put back (Rule 11.4.2). */
export type Answer = "left" | "back";

/** A turn: one shot, or the word that the ball is not played (Rule 6.3.1(c)). */
export interface Turn {
    readonly ball: number;
    /** Null where the ball was not played. */
    readonly shot: Shot | null;
    /** Null where there was no fault, or the other side has yet to choose. */
    readonly answer: Answer | null;
    /** The balls as the shot left them, whatever was then chosen. */
    readonly after: Laid;
}

/** What a game is worked out from. */
export interface Game {
    readonly length: Length;
    /** The ball that is played first. */
    readonly first: number;
    readonly turns: readonly Turn[];
}

/** A point, by the ball that scored it, at the hoop that was then next. */
export interface Point extends Hoop {
    readonly ball: number;
}

/** How a game stands. */
export interface State {
    /** The points in the order they were scored, which is the hoops' order. */
    readonly points: readonly Point[];
    readonly score: readonly [number, number];
    /** The side that has won; null while the game goes on. */
    readonly winner: Side | null;
    /** The hoop that is next, and the last one contested once the game is over. */
    readonly hoop: Hoop;
    /** The ball to be played, the balls with it taken up as the striker's, and aimed at the hoop. */
    readonly ball: number;
    readonly laid: Laid;
}

/** How many of `points` each side has. */
const scoreOf = (points: readonly Point[]): readonly [number, number] => [
    points.filter(({ ball }) => sideOf(ball) === 0).length,
    points.filter(({ ball }) => sideOf(ball) === 1).length,
];

/** The side with more than half of `length`'s points; null where neither has. */
function winnerOf(points: readonly Point[], length: Length): Side | null {
    const [first, second] = scoreOf(points);
    return first > length / 2 ? 0 : second > length / 2 ? 1 : null;
}

/** Whether `turn`'s balls go back to where they were before it: after a fault, or not being played into the court. */
const goesBack = ({ shot, answer }: Turn): boolean => shot !== null && (answer === "back" || !shot.into);

/**
 * `points` with those that `turn` scored: for each hoop as it came to be next, the ball that lay nearest to it of those
 * that ran it (Rules 7.5.1 and 7.5.2). After a fault only the other side's count, if the balls are left (Rule 11.4.3).
 */
function withPoints(points: readonly Point[], turn: Turn, length: Length): readonly Point[] {
    const { shot, answer, ball } = turn;
    if (shot === null || goesBack(turn) || (shot.fault && answer !== "left")) {
        return points;
    }
    let scored = points;
    let since = -Infinity;
    while (winnerOf(scored, length) === null) {
        const hoop = HOOPS[length][scored.length] as Hoop;
        const [nearest] = shot.runs
            .filter((run) => run.id === hoop.id && run.way === hoop.way && run.at >= since)
            .sort((a, b) => a.off - b.off);
        if (nearest === undefined || (shot.fault && sideOf(nearest.ball) === sideOf(ball))) {
            break;
        }
        scored = [...scored, { ...hoop, ball: nearest.ball }];
        since = nearest.at;
    }
    return scored;
}

/** How far short of a hoop (m) a ball that cannot be sent through it is aimed. */
const BEFORE = 1;
/** How far (m) either side of a hoop's middle a ball in its jaws lies. */
const JAWS = 0.06;

/**
 * The bearing (rad) a player at `at` faces to begin with, for `hoop`: its middle, from the side it is run from and within
 * 45° of straight, and else a spot in front of it (design §3, assumed).
 */
export function facing(at: CourtPoint, { id, way }: Hoop): number {
    const { centre, normal, innerWidth } = COURT.hoops.find((h) => h.id === id) as (typeof COURT.hoops)[number];
    const [x, y] = [centre.x - at.x, centre.y - at.y];
    const [nx, ny] = [way * normal.x, way * normal.y];
    const short = x * nx + y * ny;
    const aside = Math.abs(x * ny - y * nx);
    if (Math.abs(short) <= JAWS && aside < innerWidth / 2) {
        return bearingOf(Math.atan2(nx, ny));
    }
    return short > 0 && aside <= short
        ? bearingOf(Math.atan2(x, y))
        : bearingOf(Math.atan2(x - BEFORE * nx, y - BEFORE * ny));
}

/** The balls before the first turn, `first` in the corner to be played and the others waiting (Rule 5.2.1). */
const startOf = (first: number): Laid =>
    struckBy(
        {
            place: GC_FIRST,
            aim: { type: "single-ball", split: 0 },
            others: [],
            order: [first],
            partway: [],
            waiting: GC_WAITING,
        },
        first,
        "golf",
    );

/** How `game` stands after its turns. */
export function stateOf({ length, first, turns }: Game): State {
    const hoops = HOOPS[length];
    let points: readonly Point[] = [];
    let ball = first;
    let laid = startOf(first);
    for (const turn of turns) {
        points = withPoints(points, turn, length);
        ball = (turn.ball + 1) % 4;
        laid = struckBy(turn.shot === null || goesBack(turn) ? laid : turn.after, ball, "golf");
    }
    const winner = winnerOf(points, length);
    const hoop = hoops[winner === null ? points.length : points.length - 1] as Hoop;
    return {
        points,
        score: scoreOf(points),
        winner,
        hoop,
        ball,
        laid: aimedAt(laid, facing(laid.place, hoop)),
    };
}

/** `game` with `turn` taken. */
export const withTurn = (game: Game, turn: Turn): Game => ({ ...game, turns: [...game.turns, turn] });

/** `game` with what the other side has chosen after the fault in its last turn. */
export const answered = (game: Game, answer: Answer): Game => ({
    ...game,
    turns: game.turns.map((turn, i) => (i === game.turns.length - 1 ? { ...turn, answer } : turn)),
});

/** `game` with its last turn taken back. */
export const withoutLast = (game: Game): Game => ({ ...game, turns: game.turns.slice(0, -1) });

/** Numerical: how far (m) a ball moves to have moved, a frame's places being rounded. */
const MOVED = 1e-3;
/** Numerical: how much further in than touching the boundary (m) a ball is once it has been played into the court. */
const INTO = 2e-3;

/** How far (m) `point` is in from the nearest boundary. */
const inFrom = ({ x, y }: CourtPoint): number => Math.min(x, COURT.lawn.width - x, y, COURT.lawn.length - y);

/** Whether the app can say what came of `framed`: not one that met the top of a hoop, which it does not play. */
export const counts = ({ rejected, court }: Pick<FramedPlay, "rejected" | "court">): boolean =>
    rejected === null && !(court ?? []).some(({ deeds }) => deeds.some(({ did }) => did === "crown"));

/** What the shot `framed`, played on `laid`, did that the Rules ask about; `fault` is whether it was a fault. */
export function shotOf(laid: Laid, framed: Pick<FramedPlay, "frames" | "court" | "hits">, fault: boolean): Shot {
    const before = liesOf(laid);
    const last = framed.frames.at(-1);
    const rests = [...(last?.lawn ?? []), ...(last?.others ?? [])].map((rest) => onCourt(laid.place, rest));
    const inside = Math.max(
        ...framed.frames.map(({ lawn: [striker] }) =>
            striker === undefined ? -Infinity : inFrom(onCourt(laid.place, striker)),
        ),
    );
    const touching = inFrom(laid.place) < EAST_SPAN.least + INTO;
    return {
        runs: (framed.court ?? []).flatMap(({ deeds }, i) =>
            deeds.flatMap(({ id, way, at }) => {
                const hoop = COURT.hoops.find((h) => h.id === id);
                const from = before[i];
                return way === undefined || hoop === undefined || from === undefined
                    ? []
                    : [{ id, way, at, ball: ballOf(laid, i), off: apart(from, hoop.centre) }];
            }),
        ),
        moved: before.flatMap((lie, i) => {
            const rest = rests[i];
            const left = (framed.court?.[i]?.left ?? null) !== null;
            return left || (rest !== undefined && apart(rest, lie) > MOVED) ? [ballOf(laid, i)] : [];
        }),
        met: framed.hits.map(({ balls: [a, b] }) => [ballOf(laid, a), ballOf(laid, b)] as const),
        fault,
        into: !touching || inside > EAST_SPAN.least + INTO,
    };
}

const apart = (a: CourtPoint, b: CourtPoint): number => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * The turn in which `laid`'s striker's ball was played as `framed`, with `aimed` (rad) the way it was faced. Where the other
 * side has to choose (asks), it has yet to.
 */
export const turnOf = (
    laid: Laid,
    framed: Pick<FramedPlay, "frames" | "court" | "hits">,
    aimed: number,
    fault: boolean,
): Turn => {
    const shot = shotOf(laid, framed, fault);
    const turn = { ball: ballOf(laid, 0), shot, answer: null, after: playedOn(laid, framed, aimed, "golf") };
    return fault && !asks(turn) ? { ...turn, answer: "left" } : turn;
};

/** The turn in which a fault was made that moved no ball, on the mallet's way back. */
export const turnMissed = (laid: Laid): Turn => ({
    ball: ballOf(laid, 0),
    shot: { runs: [], moved: [], met: [], fault: true, into: true },
    answer: "left",
    after: laid,
});

/** The turn in which `laid`'s striker's ball is not played (Rule 6.3.1(c)). */
export const turnDeclared = (laid: Laid): Turn => ({ ball: ballOf(laid, 0), shot: null, answer: null, after: laid });

/** Whether the other side has something to choose after `turn`: a fault that moved a ball. */
export const asks = ({ shot }: Turn): boolean => shot !== null && shot.fault && shot.into && shot.moved.length > 0;

/** Whether `laid`'s striker's ball is to be played from the corner, and may be put anywhere within a yard of it. */
export const inHand = (laid: Laid): boolean =>
    (laid.waiting ?? []).some(({ ball, corner }) => corner && ball === ballOf(laid, 0));

/** The nearest (m) two balls are put: clear of touching. */
const CLEAR = 2 * COURT.ball.radius + 1e-3;

/**
 * `laid` with the ball that is in hand (inHand) brought as near to `point` as it may lie, facing as it was; as it is where
 * another ball lies there.
 */
export function placedAt(laid: Laid, point: CourtPoint): Laid {
    if (!inHand(laid)) {
        return laid;
    }
    const { least } = EAST_SPAN;
    const { width } = COURT.lawn;
    const [west, north] = [Math.max(least, width - point.x), Math.max(least, point.y)];
    // A hair inside the yard, for the boundary's own hair to be added again.
    const share = Math.min(1, (YARD - INTO) / Math.hypot(west, north));
    const at = { x: width - Math.max(least, west * share), y: Math.max(least, north * share) };
    return (laid.others ?? []).some((other) => apart(other, at) < CLEAR)
        ? laid
        : { ...laid, place: { ...laid.place, ...at } };
}

/** The balls of `laid` on the lawn but the striker's, by which of the four they are, in the order of play. */
export const othersOn = (laid: Laid): readonly number[] => {
    const off = offCourt(laid).map(({ ball }) => ball);
    return [0, 1, 2, 3].filter((ball) => ball !== ballOf(laid, 0) && !off.includes(ball));
};
