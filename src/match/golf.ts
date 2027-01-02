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
    GC_YARDS,
    YARD,
    aimedAt,
    ballOf,
    bearingOf,
    keptOn,
    liesOf,
    offCourt,
    onBaulkBy,
    onCourt,
    playedOn,
    sentTo,
    struckBy,
    type CourtPoint,
    type From,
    type GcYard,
    type Laid,
} from "../lab/index";
import type { ByPlayer } from "./extras";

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
export const TWELVE: readonly Hoop[] = (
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
    /** Which balls touched which; two that lay touching before it only where both moved, as Rule 8.3.3 has it. */
    readonly met: readonly (readonly [number, number])[];
    readonly fault: boolean;
    /** Whether the ball was played into the court: one that lay on the boundary has to be (Rule 6.7). */
    readonly into: boolean;
}

/** What the other side has chosen after a fault: the balls left where they stopped, or put back (Rule 11.4.2). */
export type Answer = "left" | "back";

/** A ball sent back as offside, to be played in from the side of the lawn that the other side chose (Rule 8.4). */
export interface Sent {
    readonly ball: number;
    readonly to: Exclude<GcYard, "corner">;
    /** Whether it had been played meanwhile, that shot being taken back. */
    readonly again: boolean;
}

/** A turn: one shot, or the word that the ball is not played (Rule 6.3.1(c)). */
export interface Turn {
    readonly ball: number;
    /** Null where the ball was not played. */
    readonly shot: Shot | null;
    /** Null where there was no fault, or the other side has yet to choose. */
    readonly answer: Answer | null;
    /** The balls as the shot left them, whatever was then chosen. */
    readonly after: Laid;
    /** The balls then sent back as offside. */
    readonly sent?: readonly Sent[];
    /** Whether its player then went on to an extra stroke, the next turn being with the same ball (Rule 20.5). */
    readonly extra?: boolean;
}

/** What a game is worked out from. */
export interface Game {
    readonly length: Length;
    /** The ball that is played first. */
    readonly first: number;
    readonly turns: readonly Turn[];
    /** The extra strokes that each player of each side has for the game (extrasFor); none where it is left out. */
    readonly receives?: readonly [ByPlayer, ByPlayer];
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
    /** Whether the turn to be played is an extra stroke. */
    readonly extra: boolean;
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
 * that ran it (Rules 7.5.1 and 7.5.2). After a fault only the other side's count, if the balls are left (Rule 11.4.3),
 * and of an `extra` stroke (Rule 20.4).
 */
function withPoints(points: readonly Point[], turn: Turn, length: Length, extra: boolean): readonly Point[] {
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
        if (nearest === undefined || ((shot.fault || extra) && sideOf(nearest.ball) === sideOf(ball))) {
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
export const facing = (at: CourtPoint, hoop: Hoop): number => lineFrom(at, hoop).bearing;

/** facing, and how far (m) short of the hoop `at` is where that is at its middle, to run it; null where it is not. */
export function lineFrom(at: CourtPoint, { id, way }: Hoop): { readonly bearing: number; readonly off: number | null } {
    const { centre, normal, innerWidth } = COURT.hoops.find((h) => h.id === id) as (typeof COURT.hoops)[number];
    const [x, y] = [centre.x - at.x, centre.y - at.y];
    const [nx, ny] = [way * normal.x, way * normal.y];
    const short = x * nx + y * ny;
    const aside = Math.abs(x * ny - y * nx);
    if (Math.abs(short) <= JAWS && aside < innerWidth / 2) {
        return { bearing: bearingOf(Math.atan2(nx, ny)), off: 0 };
    }
    return short > 0 && aside <= short
        ? { bearing: bearingOf(Math.atan2(x, y)), off: Math.hypot(x, y) }
        : { bearing: bearingOf(Math.atan2(x - BEFORE * nx, y - BEFORE * ny)), off: null };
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
    let extra = false;
    for (const turn of turns) {
        points = withPoints(points, turn, length, extra);
        extra = turn.extra === true;
        ball = ballAfter(turn);
        laid = struckBy(turn.shot === null || goesBack(turn) ? laid : turn.after, ball, "golf");
        laid = (turn.sent ?? []).reduce((now, sent) => sentTo(now, sent.ball, sent.to), laid);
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
        extra,
    };
}

/** The ball that is played after `turn`: the next in order, or the same one again for an extra stroke. */
export const ballAfter = ({ ball, extra }: Pick<Turn, "ball" | "extra">): number =>
    extra === true ? ball : (ball + 1) % 4;

/** Which of their side's players has ball `ball`, where the side has so many. */
export const partOf = (ball: number, players: number): 0 | 1 => (players === 2 && ball >= 2 ? 1 : 0);

/** How many extra strokes the player of ball `ball` has left. */
export function extrasLeft({ receives, turns }: Game, ball: number): number {
    const strokes = receives?.[sideOf(ball)] ?? [];
    const theirs = (other: number): boolean =>
        sideOf(other) === sideOf(ball) && partOf(other, strokes.length) === partOf(ball, strokes.length);
    const used = turns.filter((turn) => turn.extra === true && theirs(turn.ball)).length;
    return Math.max(0, (strokes[partOf(ball, strokes.length)] ?? 0) - used);
}

/** Whether the last turn's player may go on to an extra stroke: not after a ball that was not played. */
export function mayGoOn(game: Game): boolean {
    const last = game.turns.at(-1);
    const answered = last !== undefined && last.shot !== null && !(last.answer === null && asks(last));
    return answered && last.extra !== true && extrasLeft(game, last.ball) > 0 && stateOf(game).winner === null;
}

const withLast = (game: Game, change: (turn: Turn) => Turn): Game => ({
    ...game,
    turns: game.turns.map((turn, i) => (i === game.turns.length - 1 ? change(turn) : turn)),
});

/** `game` with its last turn's player going on to an extra stroke, where they may (mayGoOn). */
export const withExtra = (game: Game): Game =>
    mayGoOn(game) ? withLast(game, (turn) => ({ ...turn, extra: true })) : game;

/** `game` with the extra stroke that was to be played given up, and not used (Rule 20.6.4). */
export const withoutExtra = (game: Game): Game => withLast(game, ({ extra: _, ...turn }) => turn);

/** `game` with `turn` taken. */
export const withTurn = (game: Game, turn: Turn): Game => ({ ...game, turns: [...game.turns, turn] });

/** `game` with what the other side has chosen after the fault in its last turn. */
export const answered = (game: Game, answer: Answer): Game => withLast(game, (turn) => ({ ...turn, answer }));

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
    const onEdge = inFrom(laid.place) < EAST_SPAN.least + INTO;
    const moved = (i: number): boolean => {
        const [lie, rest] = [before[i], rests[i]];
        const left = (framed.court?.[i]?.left ?? null) !== null;
        return left || (lie !== undefined && rest !== undefined && apart(rest, lie) > MOVED);
    };
    const touched = before.flatMap((a, i) =>
        before.flatMap((b, j) => (j > i && apart(a, b) < CLEAR && moved(i) && moved(j) ? [[i, j] as const] : [])),
    );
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
        moved: before.flatMap((_, i) => (moved(i) ? [ballOf(laid, i)] : [])),
        met: [...touched, ...framed.hits.map(({ balls }) => balls)].map(
            ([a, b]) => [ballOf(laid, a), ballOf(laid, b)] as const,
        ),
        fault,
        into: !onEdge || inside > EAST_SPAN.least + INTO,
    };
}

/** The nearest (m) two balls are put: clear of touching. */
const CLEAR = 2 * COURT.ball.radius + 1e-3;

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

/** What ball `ball` has still to be played in from; null where it is in play. */
const yardOf = (laid: Laid, ball: number): From | null =>
    (laid.waiting ?? []).find((waiting) => waiting.ball === ball)?.yard ?? null;

/** What `laid`'s striker's ball is to be played from, and may be put anywhere on; null for where it lies. */
export const inHand = (laid: Laid): From | null => yardOf(laid, ballOf(laid, 0));

/**
 * `laid` with the ball that is in hand (inHand) brought as near to `point` as it may lie, facing as it was; as it is where
 * another ball lies there.
 */
export function placedAt(laid: Laid, point: CourtPoint): Laid {
    const yard = inHand(laid);
    if (yard === null) {
        return laid;
    }
    if (yard === "baulk") {
        return onBaulkBy(laid, point);
    }
    const middle = GC_YARDS[yard];
    const near = keptOn({ ...point, bearing: 0 });
    // A hair inside the yard, for the boundary's own hair to be added again.
    const share = Math.min(1, (YARD - INTO) / Math.max(INTO, apart(near, middle)));
    const { x, y } = keptOn({
        x: middle.x + share * (near.x - middle.x),
        y: middle.y + share * (near.y - middle.y),
        bearing: 0,
    });
    const at = { x, y };
    return (laid.others ?? []).some((other) => apart(other, at) < CLEAR)
        ? laid
        : { ...laid, place: { ...laid.place, ...at } };
}

/** The balls of `laid` on the lawn but the striker's, by which of the four they are, in the order of play. */
export const othersOn = (laid: Laid): readonly number[] =>
    liesOf(laid)
        .map((_, i) => ballOf(laid, i))
        .slice(1)
        .sort((a, b) => a - b);

const hoopAt = (id: string): CourtPoint =>
    (COURT.hoops.find((h) => h.id === id) as (typeof COURT.hoops)[number]).centre;
const between = (a: number, b: number): number => (a + b) / 2;
const MIDDLE = hoopAt("5").x;
/** The halfway lines (Rule 8.1.2 and Diagram 3): how far (m) east, or north, each lies. */
const LINES = {
    AF: { axis: "x", at: between(MIDDLE, hoopAt("1").x) },
    BG: { axis: "x", at: MIDDLE },
    CH: { axis: "x", at: between(MIDDLE, hoopAt("3").x) },
    DE: { axis: "y", at: COURT.peg.centre.y },
} as const;

/** The halfway line for the `n`th hoop, from 1, of a game of `length` points (Rule 8.1.3). */
function lineFor(length: Length, n: number): (typeof LINES)[keyof typeof LINES] {
    if (n === length) {
        return LINES.DE;
    }
    return n === 7 || n === 17
        ? LINES.AF
        : n === 3 || n === 9 || n === 15
          ? LINES.BG
          : n === 5 || n === 11
            ? LINES.CH
            : LINES.DE;
}

/** How far (m) past a halfway line the whole of a ball is for all to see: "clearly beyond" it (Rule 8.2.1, assumed). */
const CLEARLY = 5e-3;

/** Whether a ball at `point` is past the halfway line for the `n`th hoop, from 1: on that hoop's side of it. */
export function pastHalfway(point: CourtPoint, length: Length, n: number): boolean {
    const { axis, at } = lineFor(length, n);
    const way = Math.sign(hoopAt((HOOPS[length][n - 1] as Hoop).id)[axis] - at);
    return way * (point[axis] - at) > COURT.ball.radius + CLEARLY;
}

/** Why a ball that was called is not offside, or may not be called. */
export type NotOffside =
    /** The game is over. */
    | "over"
    /** No point has been scored since the side calling last played (Rules 8.2.1 and 8.4.1). */
    | "none"
    /** The side calling had to play its own offside ball again, and no point has been scored since (Rule 8.4.5). */
    | "barred"
    /** It is not on the lawn, waiting to be played in. */
    | "away"
    /** It was not past the halfway line. */
    | "line"
    /** The shot that scored took it there (Rule 8.3.1(a)). */
    | "shot"
    /** The side calling sent it there (Rule 8.3.1(b)). */
    | "theirs"
    /** It touched a ball of the side calling on its way there (Rule 8.3.1(c)). */
    | "met";

/** What comes of calling a ball offside. */
export type Call =
    | { readonly offside: false; readonly why: NotOffside }
    /**
     * `again` is the turn, by its place in the game, that it has been played in meanwhile, if any: sent back, that and any
     * extra stroke after it are taken back, and it is played again (Rule 8.4.4).
     */
    | { readonly offside: true; readonly again: number | null };

/** Why ball `ball` is not offside wherever it lay after the last of `turns` (Rule 8.3); null where nothing excuses it. */
function excused(turns: readonly Turn[], ball: number): NotOffside | null {
    for (let i = turns.length - 1; i >= 0; i -= 1) {
        const turn = turns[i] as Turn;
        const { shot } = turn;
        const own = sideOf(turn.ball) === sideOf(ball);
        if (turn.ball !== ball && shot?.moved.includes(ball) !== true) {
            continue;
        }
        // Its side declared it played, or made a fault with it (Rule 8.3.2).
        if (shot === null || (own && shot.fault)) {
            return null;
        }
        if (goesBack(turn)) {
            continue;
        }
        if (i === turns.length - 1) {
            return "shot";
        }
        if (!own) {
            return "theirs";
        }
        const met = shot.met.some((pair) => pair.includes(ball) && pair.some((b) => sideOf(b) !== sideOf(ball)));
        return met ? "met" : null;
    }
    return null;
}

/** What comes of the other side's calling ball `ball` offside as `game` stands (Rule 8). */
export function callOf(game: Game, ball: number): Call {
    const { turns, length } = game;
    const not = (why: NotOffside): Call => ({ offside: false, why });
    const now = stateOf(game);
    if (now.winner !== null) {
        return not("over");
    }
    if (yardOf(now.laid, ball) !== null) {
        return not("away");
    }
    const mine = ({ ball: played }: Pick<Turn, "ball">): boolean => sideOf(played) !== sideOf(ball);
    let why: NotOffside = "none";
    // A call is open until the side calling plays again (Rule 8.4.1): on its own last turn, and the other side's since.
    const since = turns.reduce((last, turn, i) => (mine(turn) ? i : last), 0);
    for (let i = since; i < turns.length; i += 1) {
        const before = stateOf({ ...game, turns: turns.slice(0, i) });
        const then = stateOf({ ...game, turns: turns.slice(0, i + 1) });
        if (then.points.length === before.points.length) {
            continue;
        }
        const at = lieOf(then.laid, ball);
        if ((turns[i]?.sent ?? []).some((sent) => sent.again && mine(sent))) {
            why = "barred";
        } else if (at === null) {
            why = "away";
        } else if (!pastHalfway(at, length, then.points.length + 1)) {
            why = "line";
        } else {
            const excuse = excused(turns.slice(0, i + 1), ball);
            if (excuse === null) {
                const again = turns.findIndex((turn, j) => j > i && turn.ball === ball);
                return { offside: true, again: again < 0 ? null : again };
            }
            why = excuse;
        }
    }
    return not(why);
}

/** Where ball `ball` lies, or where it went off; null where it has still to be played in. */
function lieOf(laid: Laid, ball: number): CourtPoint | null {
    const on = liesOf(laid).find((_, i) => ballOf(laid, i) === ball);
    return yardOf(laid, ball) !== null ? null : (on ?? offCourt(laid).find((off) => off.ball === ball) ?? null);
}

/** `game` with ball `ball`, which is offside (callOf), sent back to the side `to`; a shot since played with it is taken back. */
export function withSent(game: Game, ball: number, to: Sent["to"]): Game {
    const call = callOf(game, ball);
    if (!call.offside) {
        return game;
    }
    const kept = call.again === null ? game : { ...game, turns: game.turns.slice(0, call.again) };
    const sent: Sent = { ball, to, again: call.again !== null };
    return withLast(kept, (turn) => ({ ...turn, sent: [...(turn.sent ?? []), sent] }));
}
