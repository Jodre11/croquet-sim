/**
 * A game of association croquet by the Laws, 7th edition, with no screen in it: level singles. A game is its length and
 * the list of its strokes, and all else is worked out from those. Design:
 * docs/superpowers/specs/2027-01-02-association-croquet-design.md.
 */
import type { FramedPlay } from "../lab/frames";
import {
    AC_FIRST,
    AC_WAITING,
    COURT,
    PEG,
    aimedAt,
    ballOf,
    bearingOf,
    beyondHoop,
    croquetFrom,
    joinedIn,
    liesOf,
    playedOn,
    struckBy,
    withoutBall,
    type CourtPoint,
    type Laid,
} from "../lab/index";
import { TWELVE, facing, inHand, lineFrom, shotOf, sideOf, type Answer, type Hoop, type Run, type Side } from "./golf";

/** How many points a game may be for, its two balls a side together (Laws 2.5 and 51). */
export const LENGTHS = [14, 18, 22, 26] as const;
export type Length = (typeof LENGTHS)[number];

/** The hoops each ball has to make in a game for so many points, in order; then the peg. */
export const HOOPS: Readonly<Record<Length, readonly Hoop[]>> = {
    14: TWELVE.slice(0, 6),
    18: TWELVE.slice(4),
    22: TWELVE.slice(2),
    26: TWELVE,
};

/** What a ball has to make next: a hoop, the peg, or nothing once it has been pegged out. */
export type Next = Hoop | typeof PEG | null;

/** What a ball with so many points has to make next in a game for `length`. */
export const nextOf = (length: Length, points: number): Next =>
    HOOPS[length][points] ?? (points === HOOPS[length].length ? PEG : null);

/** Whether `hoop` is one of the last six, whose clips go on an upright (Law 5.4.2). */
export const isBack = (hoop: Hoop): boolean => TWELVE.findIndex((h) => h.id === hoop.id && h.way === hoop.way) >= 6;

/** A ball that met another ball or the peg in a stroke, and when (s). */
export interface Meeting {
    readonly ball: number;
    readonly at: number;
}

/** What a stroke did that the Laws ask about, its balls told by which of the four they are. */
export interface Did {
    readonly runs: readonly Run[];
    /** The balls that the striker's met, in order, but for any it lay touching. */
    readonly met: readonly Meeting[];
    /** The balls that met the peg. */
    readonly pegs: readonly Meeting[];
    /** The balls that left the court, and those that moved. */
    readonly off: readonly number[];
    readonly moved: readonly number[];
    readonly fault: boolean;
}

/** A stroke, or the word that the ball is left where it lies (Law 8.8). */
export interface Stroke {
    readonly ball: number;
    /** The balls as they were struck: in a croquet stroke, as the player had placed them. */
    readonly before: Laid;
    /** Null where the ball was left where it lay. */
    readonly did: Did | null;
    /** The balls as the stroke left them, whatever was then decided. */
    readonly after: Laid;
    /** Null where there was no fault, or the other side has yet to choose. */
    readonly answer: Answer | null;
    /** Whether the player has then said that the turn is over, as it was. */
    readonly over?: boolean;
}

/** What a game is worked out from. */
export interface Game {
    readonly length: Length;
    readonly first: Side;
    readonly strokes: readonly Stroke[];
}

/** A point, by the ball that scored it, and the hoop or the peg it was for. */
export interface Point {
    readonly ball: number;
    readonly id: string;
}

/** Why a turn ended. */
export type Ending =
    /** Neither a roquet nor its own hoop (Law 7.6.1). */
    | "nothing"
    /** The croqueted ball went off in a croquet stroke (Law 18.7.1), or the striker's own did (Law 18.7.2). */
    | "croquetedOff"
    | "strikerOff"
    /** The striker's ball, or one it roqueted, was pegged out (Law 7.6.3). */
    | "out"
    /** The ball was left where it lay (Law 7.6.4). */
    | "left"
    | "fault"
    /** Croquet was taken from a dead ball (Law 28.4). */
    | "dead";

/** What the striker has to do by the Laws: nothing more, play on, or take croquet from a ball. */
export type Due =
    | { readonly is: "over"; readonly why: Ending }
    | { readonly is: "on" }
    | { readonly is: "croquet"; readonly from: number };

/** What came of a stroke. */
export interface Came {
    readonly points: readonly Point[];
    readonly due: Due;
    /** The hoop that the striker's ball ran without scoring it, for it hit a live ball there first (Law 21.3). */
    readonly lost: Hoop | null;
    /** The hoops that the striker's ball ran out of order. */
    readonly wrong: readonly Hoop[];
    /** The croqueted ball, if it was a croquet stroke. */
    readonly croqueted: number | null;
}

/** What is next in a game. */
export type Stage =
    /** A new turn: the side to play picks its ball. */
    | "start"
    /** The striker's ball is to be played again, for all to see. */
    | "on"
    /** It hit another ball, and the player says what follows: what the Laws have is in `came`, for the app to go by. */
    | "say"
    /** There was a fault, and the other side has to choose. */
    | "answer"
    | "won";

/** How a game stands. */
export interface State {
    readonly stage: Stage;
    /** How many points each ball has. */
    readonly points: readonly number[];
    readonly score: readonly [number, number];
    readonly winner: Side | null;
    /** The side whose turn it is; the winner's once the game is won. */
    readonly side: Side;
    /** The ball being played, or at the start of a turn the first of those that may be. */
    readonly ball: number;
    /** The balls that may be played at the start of a turn (Laws 11.2 and 12.1); else the one being played. */
    readonly choices: readonly number[];
    /** The balls that croquet has been taken from since the striker's last hoop (Law 9.5). */
    readonly dead: readonly number[];
    /** The balls that have been pegged out. */
    readonly out: readonly number[];
    /** The balls with `ball` taken up as the striker's, and aimed. */
    readonly laid: Laid;
    /** What came of the last stroke, if any. */
    readonly came: Came | null;
}

/** The balls of side `side`, in the order of play. */
export const ballsOf = (side: Side): readonly number[] => [side, side + 2];

const other = (side: Side): Side => (side === 0 ? 1 : 0);

/** The ball that croquet is taken from in a stroke played on `laid`; null where it is no croquet stroke. */
export const croquetedIn = (laid: Laid): number | null => (joinedIn(laid) > 1 ? ballOf(laid, 1) : null);

/** Whether the other side has something to choose after `stroke`: a fault that moved a ball. */
const asks = ({ did }: Stroke): boolean => did !== null && did.fault && did.moved.length > 0;

/** `laid` with its striker's ball in play, where it was put to be played in. */
const inPlay = (laid: Laid): Laid =>
    laid.waiting === undefined
        ? laid
        : { ...laid, waiting: laid.waiting.filter(({ ball }) => ball !== ballOf(laid, 0)) };

/** The hoops and the peg that `ball`, with `points`, scored of `runs` and `pegs`, and when: each once it was next. */
function scoredBy(length: Length, ball: number, points: number, did: Did, mayPeg: (at: number) => boolean): Meeting[] {
    const scored: Meeting[] = [];
    let since = -Infinity;
    for (;;) {
        const next = nextOf(length, points + scored.length);
        if (next === null) {
            return scored;
        }
        const at =
            next === PEG
                ? did.pegs.find((m) => m.ball === ball && m.at >= since && mayPeg(m.at))?.at
                : did.runs.find((r) => r.ball === ball && r.id === next.id && r.way === next.way && r.at >= since)?.at;
        if (at === undefined) {
            return scored;
        }
        scored.push({ ball, at });
        since = at;
    }
}

const none = (why: Ending, croqueted: number | null): Came => ({
    points: [],
    due: { is: "over", why },
    lost: null,
    wrong: [],
    croqueted,
});

/** What came of `stroke`, played with each ball having its `points` and `dead` those that croquet had been taken from. */
function cameOf(length: Length, stroke: Stroke, points: readonly number[], dead: ReadonlySet<number>): Came {
    const { ball, before, did } = stroke;
    const croqueted = croquetedIn(before);
    if (did === null) {
        return none("left", croqueted);
    }
    if (croqueted !== null && dead.has(croqueted)) {
        return none("dead", croqueted);
    }
    if (did.fault) {
        return none("fault", croqueted);
    }
    const had = (b: number): number => points[b] ?? 0;
    const hoops = HOOPS[length].length;
    const lies = liesOf(before);
    const lieOf = (b: number): CourtPoint | undefined => lies.find((_, i) => ballOf(before, i) === b);
    const next = nextOf(length, had(ball));
    const ran =
        next === null || next === PEG
            ? undefined
            : did.runs.find((r) => r.ball === ball && r.id === next.id && r.way === next.way);
    /** A rover pegged out by another is dead from then on (Law 22.3.1). */
    const gone = ({ ball: b, at }: Meeting): boolean =>
        had(ball) === hoops && had(b) === hoops && did.pegs.some((m) => m.ball === b && m.at < at);
    /** Whether ball `b` lay clear beyond the hoop that was run: hitting it is a roquet as well as the hoop (Law 21.2). */
    const beyond = (b: number): boolean => {
        const lie = lieOf(b);
        return ran !== undefined && lie !== undefined && beyondHoop(lie, ran);
    };
    const roquet = did.met.find((m) => !gone(m) && (beyond(m.ball) || !(dead.has(m.ball) || m.ball === croqueted)));
    const lost = ran !== undefined && roquet !== undefined && !beyond(roquet.ball);
    // After a roquet the striker's ball scores no more but the hoop that Law 21.2 lets it have (Law 17.3).
    const all = scoredBy(length, ball, had(ball), did, (at) => roquet === undefined || at < roquet.at);
    const own = lost
        ? []
        : all.filter(({ at }, i) => roquet === undefined || at < roquet.at || (ran !== undefined && i === 0));
    const roverAt = had(ball) === hoops ? -Infinity : (own[hoops - 1 - had(ball)]?.at ?? Infinity);
    const others = [0, 1, 2, 3]
        .filter((b) => b !== ball)
        .flatMap((b) => scoredBy(length, b, had(b), did, (at) => at >= roverAt));
    const counted = new Map<number, number>();
    const scored = [...own, ...others].map(({ ball: b, at }) => {
        const nth = counted.get(b) ?? 0;
        counted.set(b, nth + 1);
        const made = nextOf(length, had(b) + nth);
        return { at, point: { ball: b, id: made === null || made === PEG ? PEG : made.id } };
    });
    const pegged = (b: number): boolean => scored.some(({ point }) => point.ball === b && point.id === PEG);
    const hooped = own.length > 0;
    const off = (b: number): boolean => did.off.includes(b);
    const due = ((): Due => {
        if (pegged(ball) || (roquet !== undefined && pegged(roquet.ball))) {
            return { is: "over", why: "out" };
        }
        if (croqueted !== null && off(croqueted) && !pegged(croqueted)) {
            return { is: "over", why: "croquetedOff" };
        }
        if (roquet !== undefined) {
            return { is: "croquet", from: roquet.ball };
        }
        if (hooped) {
            return { is: "on" };
        }
        return croqueted === null
            ? { is: "over", why: "nothing" }
            : off(ball)
              ? { is: "over", why: "strikerOff" }
              : { is: "on" };
    })();
    return {
        points: scored.sort((a, b) => a.at - b.at).map(({ point }) => point),
        due,
        lost: lost && ran !== undefined ? { id: ran.id, way: ran.way } : null,
        wrong: did.runs
            .filter((r) => r.ball === ball && r !== ran && !own.some(({ at }) => at === r.at))
            .map(({ id, way }) => ({ id, way })),
        croqueted,
    };
}

/** How near (m) its hoop or the peg a ball is aimed at it, before the nearest ball (design §3, assumed). */
const NEAR = 4;

const bearingTo = (a: CourtPoint, b: CourtPoint): number => bearingOf(Math.atan2(b.x - a.x, b.y - a.y));
const apart = (a: CourtPoint, b: CourtPoint): number => Math.hypot(a.x - b.x, a.y - b.y);

/** What a ball may be aimed at: what it has to make next, the peg, or ball `n` of the four. */
export type Mark = "next" | typeof PEG | number;

/** `laid` with its striker's ball, on its own, aimed at `mark`, where it has `next` to make. */
export function aimedFor(laid: Laid, next: Next, mark: Mark): Laid {
    const { place } = laid;
    if (typeof mark === "number") {
        const lie = liesOf(laid).find((_, i) => i > 0 && ballOf(laid, i) === mark);
        return lie === undefined ? laid : aimedAt(laid, bearingTo(place, lie));
    }
    return mark === PEG || next === null || next === PEG
        ? aimedAt(laid, bearingTo(place, COURT.peg.centre))
        : aimedAt(laid, facing(place, next));
}

/**
 * `laid` aimed as a stroke begins: at what its ball has to make next where that is near and can be made, and else at the
 * nearest ball but `passed`, which croquet was just taken from. It never goes by which are live: that would tell.
 */
export function aimedFirst(laid: Laid, next: Next, passed: number | null): Laid {
    const { place } = laid;
    const off = next === null || next === PEG ? apart(place, COURT.peg.centre) : lineFrom(place, next).off;
    if (off !== null && off <= NEAR) {
        return aimedFor(laid, next, "next");
    }
    const [nearest] = liesOf(laid)
        .map((lie, i) => ({ ball: ballOf(laid, i), off: apart(lie, place) }))
        .slice(1)
        .filter(({ ball }) => ball !== passed)
        .sort((a, b) => a.off - b.off);
    return aimedFor(laid, next, nearest?.ball ?? "next");
}

/** The balls before the first stroke: all to be played in from a baulk-line (Law 11.1). */
const startOf = (first: Side): Laid =>
    struckBy(
        {
            place: AC_FIRST,
            aim: { type: "single-ball", split: 0 },
            others: [],
            order: [first],
            partway: [],
            waiting: AC_WAITING,
        },
        first,
    );

/** How `game` stands after its strokes. */
export function stateOf({ length, first, strokes }: Game): State {
    let points: readonly number[] = [0, 0, 0, 0];
    let out: readonly number[] = [];
    let dead = new Set<number>();
    let side: Side = first;
    let laid = startOf(first);
    let ball: number | null = null;
    let came: Came | null = null;
    let stage: Stage = "start";
    const isOut = (b: number): boolean => (points[b] ?? 0) > HOOPS[length].length;
    const rest = (balls: readonly number[]): Laid =>
        balls.reduce((now, b) => (b === ballOf(now, 0) ? now : withoutBall(now, b)), laid);
    for (const stroke of strokes) {
        const { did, before, after, answer, over } = stroke;
        const now = cameOf(length, stroke, points, dead);
        const { due, croqueted } = now;
        came = now;
        ball = stroke.ball;
        if (did !== null && !(due.is === "over" && due.why === "dead")) {
            laid = inPlay(did.fault && answer === "back" ? before : after);
        }
        points = points.map((had, b) => had + now.points.filter((point) => point.ball === b).length);
        out = [0, 1, 2, 3].filter(isOut);
        const hooped = now.points.some((point) => point.ball === stroke.ball);
        dead = new Set(hooped ? [] : croqueted === null ? dead : [...dead, croqueted]);
        if (ballsOf(0).every(isOut) || ballsOf(1).every(isOut)) {
            stage = "won";
            break;
        }
        laid = rest(out);
        if (due.is === "over") {
            stage =
                due.why === "fault" && answer === null && asks(stroke)
                    ? "answer"
                    : over !== true && saysNext(stroke, now)
                      ? "say"
                      : "start";
        } else {
            stage = saysNext(stroke, now) ? "say" : "on";
        }
        if (stage === "start") {
            side = other(sideOf(stroke.ball));
            dead = new Set();
            const [next] = choicesOf(laid, side, out);
            laid = struckBy(laid, next ?? ball);
            laid = rest(out);
            ball = null;
        }
    }
    const winner = stage !== "won" ? null : ballsOf(0).every(isOut) ? 0 : 1;
    const choices = stage === "start" ? choicesOf(laid, side, out) : [ball ?? ballOf(laid, 0)];
    const own = choices[0] ?? ballOf(laid, 0);
    const scoreOf = (s: Side): number => ballsOf(s).reduce((sum, b) => sum + (points[b] ?? 0), 0);
    return {
        stage,
        points,
        score: [scoreOf(0), scoreOf(1)],
        winner,
        side: winner ?? side,
        ball: own,
        choices,
        dead: [...dead],
        out,
        laid:
            stage === "won"
                ? laid
                : aimedFirst(
                      laid,
                      nextOf(length, points[own] ?? 0),
                      stage === "start" ? null : (came?.croqueted ?? null),
                  ),
        came,
    };
}

/**
 * The balls that `side` may play as a turn starts: one still to be played in, until both are (Law 11.2), and then either
 * that is in the game.
 */
function choicesOf(laid: Laid, side: Side, out: readonly number[]): readonly number[] {
    const left = ballsOf(side).filter((b) => !out.includes(b));
    const waiting = left.filter((b) => (laid.waiting ?? []).some((w) => w.ball === b && w.yard !== null));
    return waiting.length > 0 ? waiting : left;
}

/**
 * Whether the player has to say what follows `stroke`: its ball hit another that is still in the game, and nothing that
 * all can see has ended the turn. Whether that ball was live is for the player to know.
 */
function saysNext({ did }: Stroke, came: Came): boolean {
    const { due, points } = came;
    const ended = due.is === "over" && due.why !== "nothing" && due.why !== "strikerOff";
    return did !== null && !ended && metOf(did, points).length > 0;
}

const metOf = (did: Did, points: readonly Point[]): readonly number[] =>
    did.met.map(({ ball }) => ball).filter((b) => !points.some((point) => point.ball === b && point.id === PEG));

/** The balls that croquet may be asked for from, as the player says what is next: each that the last stroke hit. */
export function offered({ strokes }: Game, { stage, came }: State): readonly number[] {
    const did = strokes.at(-1)?.did ?? null;
    return stage !== "say" || did === null || came === null ? [] : metOf(did, came.points);
}

/** Why the player may not do what they say, for the other side has to stop them (Laws 23.2 and 38.1). */
export type Stop =
    /** The turn is over. */
    | { readonly is: "over"; readonly why: Ending }
    /** Croquet has to be taken from ball `from` (Law 28.6, or 28.5 where it is asked for from another live ball). */
    | { readonly is: "croquet"; readonly from: number }
    /** That ball was not roqueted: the striker's ball is to be played where it lies (Law 28.5). */
    | { readonly is: "unmet" }
    /** The turn is not over (Law 38.1). */
    | { readonly is: "on" };

/** What stops the player from playing on with the ball where it lies; null where nothing does. */
export function stopsOn({ came }: State): Stop | null {
    const due = came?.due ?? { is: "on" };
    return due.is === "on" ? null : due;
}

/** What stops the player from saying that the turn is over; null where it is. */
export function stopsOver({ came }: State): Stop | null {
    const due = came?.due ?? { is: "on" };
    return due.is === "over" ? null : due;
}

/**
 * What stops the player from taking croquet from ball `ball`; null where nothing does. Nothing stops them, or is said,
 * where the ball is dead: the other side may not (Law 23.3.3).
 */
export function stopsCroquet({ came, dead }: State, ball: number): Stop | null {
    const due = came?.due ?? { is: "on" };
    if (dead.includes(ball) || (due.is === "croquet" && due.from === ball)) {
        return null;
    }
    // A ball hit that is not dead now and was not roqueted was made live by the hoop, or was the second of two.
    return due.is === "on" ? { is: "unmet" } : due;
}

/** `state`'s balls with the striker's put against ball `ball` for croquet; null where there is no room. */
export function croquetOn({ laid }: State, ball: number): Laid | null {
    return croquetFrom(
        laid,
        liesOf(laid).findIndex((_, i) => i > 0 && ballOf(laid, i) === ball),
    );
}

/** `state`'s balls with `ball`, one of its choices, taken up to start the turn, and aimed. */
export function startedWith({ length }: Game, { laid, points, choices }: State, ball: number): Laid {
    return choices.includes(ball) ? aimedFirst(struckBy(laid, ball), nextOf(length, points[ball] ?? 0), null) : laid;
}

/** What the stroke `framed`, played on `laid`, did that the Laws ask about; `fault` is whether it was a fault. */
export function didOf(laid: Laid, framed: Pick<FramedPlay, "frames" | "court" | "hits">, fault: boolean): Did {
    const { runs, moved } = shotOf(laid, framed, fault);
    const court = framed.court ?? [];
    return {
        runs,
        met: framed.hits.flatMap(({ balls: [a, b], at }) =>
            a === 0 || b === 0 ? [{ ball: ballOf(laid, a === 0 ? b : a), at }] : [],
        ),
        pegs: court.flatMap(({ deeds }, i) =>
            deeds.flatMap(({ id, did, at }) => (id === PEG && did === "hit" ? [{ ball: ballOf(laid, i), at }] : [])),
        ),
        off: court.flatMap(({ left }, i) => (left === null ? [] : [ballOf(laid, i)])),
        moved,
        fault,
    };
}

/** The stroke in which `laid`'s striker's ball was played as `framed`, with `aimed` (rad) the way it was faced. */
export const strokeOf = (
    laid: Laid,
    framed: Pick<FramedPlay, "frames" | "court" | "hits">,
    aimed: number,
    fault: boolean,
): Stroke => ({
    ball: ballOf(laid, 0),
    before: laid,
    did: didOf(laid, framed, fault),
    after: playedOn(laid, framed, aimed),
    answer: null,
});

/** `laid` with its striker's ball on its own again, lying where it was put. */
const alone = (laid: Laid): Laid => playedOn(laid, { frames: [], court: null }, laid.place.bearing);

/**
 * The stroke in which the mallet did not get to the ball, which is played all the same (Law 8.3.3). Of a croquet stroke it
 * is a fault, for the croqueted ball was not moved (Law 29.1.13).
 */
export const strokeMissed = (laid: Laid, fault: boolean): Stroke => ({
    ball: ballOf(laid, 0),
    before: laid,
    did: { runs: [], met: [], pegs: [], off: [], moved: [], fault: fault || joinedIn(laid) > 1 },
    after: alone(laid),
    answer: null,
});

/** Whether `laid`'s striker's ball may be left where it lies: not one that has still to be played in. */
export const mayLeave = (laid: Laid): boolean => inHand(laid) === null;

/** The stroke played by leaving `laid`'s striker's ball where it lies (Law 8.8). */
export const strokeLeft = (laid: Laid): Stroke => ({
    ball: ballOf(laid, 0),
    before: laid,
    did: null,
    after: laid,
    answer: null,
});

/** `game` with `stroke` played. */
export const withStroke = (game: Game, stroke: Stroke): Game => ({ ...game, strokes: [...game.strokes, stroke] });

/** `game` with its last stroke taken back. */
export const withoutLast = (game: Game): Game => ({ ...game, strokes: game.strokes.slice(0, -1) });

const withLast = (game: Game, change: Partial<Stroke>): Game => ({
    ...game,
    strokes: game.strokes.map((stroke, i) => (i === game.strokes.length - 1 ? { ...stroke, ...change } : stroke)),
});

/** `game` with what the other side has chosen after the fault in its last stroke. */
export const answered = (game: Game, answer: Answer): Game => withLast(game, { answer });

/** `game` once the player has said that the turn is over, where it is (stopsOver). */
export const withOver = (game: Game): Game =>
    stopsOver(stateOf(game)) === null ? withLast(game, { over: true }) : game;
