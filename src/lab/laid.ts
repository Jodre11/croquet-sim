/**
 * A stroke's balls laid on the court as a player lays them (the user, 2026-12-28): each lies still until it is itself
 * moved. In a croquet stroke the striker's ball goes round the croqueted, always touching it, and the aim is then taken
 * from the striker's ball. Design: docs/superpowers/specs/2026-12-28-three-stages-design.md §3.
 */
import { STILL } from "./among";
import { croquetGapAt } from "./canonical";
import {
    COURT,
    GC_START,
    GC_YARDS,
    MATCH_START,
    PUT_AT,
    bearingOf,
    besideCourt,
    broughtInTo,
    clearOfPosts,
    keptInYard,
    keptOn,
    mayComeFrom,
    offPosts,
    onBaulk,
    onCourt,
    staysInYard,
    staysOn,
    targetAt,
    type Code,
    type CourtPoint,
    type From,
    type GcYard,
    type Place,
    type Running,
} from "./court";
import type { FramedPlay, LawnPoint } from "./frames";
import { CUT_MOST, RUSH_LEAST } from "./rush";
import type { Aim } from "./setUp";
import {
    BOMBARD_LEAST,
    BOMBARD_MOST,
    BOMBARD_TURN,
    NEAR_LEAST,
    TOUCHING,
    exchanged,
    fourthPlace,
    fourthTo,
    fourthTurned,
    isCannon,
    nearGap,
    roomToTurn,
    thirdAt,
    thirdPlace,
    thirdTurned,
    turnFor,
    turnedBy,
    type ThirdBall,
} from "./third";

const RADIUS = COURT.ball.radius;

/** The widest split (rad): a take-off that barely moves the croqueted ball. Wider, the stroke would leave it. */
export const SPLIT_MOST = (89 * Math.PI) / 180;

/** A hoop that the ball lying here has started to run in an earlier stroke. */
export interface Partway extends Running, CourtPoint {}

/** A ball off the court until its turn, and where on it the ball is then put. */
export interface Waiting extends CourtPoint {
    /** Which of the four it is. */
    readonly ball: number;
    /** The yard or line it has still to be played in from, and from anywhere on it; null where it went off. */
    readonly yard: From | null;
}

/** The balls as a golf croquet match starts: each waiting to be played in from the corner (GC Rule 5.2.1). */
export const GC_WAITING: readonly Waiting[] = GC_START.map((lie, ball) => ({ ...lie, ball, yard: "corner" }));

/** The same as an association croquet game starts: from anywhere on either baulk-line (Laws 11.1 and 11.2). */
export const AC_WAITING: readonly Waiting[] = MATCH_START.map((lie, ball) => ({ ...lie, ball, yard: "baulk" }));

/** How far (m) from its yard's middle a ball of each side waits beside the lawn, its partner the other way. */
const WAITS_ASIDE = 0.3;

/** Where off the court `waiting` lies meanwhile, in nobody's way (GC Rules 6.4.1, 6.6.2 and 8.4.3). */
export function waitsAt({ ball, yard, x, y }: Waiting): CourtPoint {
    if (yard === null || yard === "baulk") {
        return besideCourt({ x, y });
    }
    const middle = GC_YARDS[yard];
    return besideCourt({
        x: middle.x,
        y: yard === "corner" ? y : middle.y + (ball < 2 ? -WAITS_ASIDE : WAITS_ASIDE),
    });
}

/**
 * The balls of `aim`, with the striker's lying, and aimed, at `place`; and where the balls not in the stroke lie. A ball
 * is told by its place among them all, the stroke's first; `order` has which of the four each is, else they are in turn.
 */
export interface Laid {
    readonly place: Place;
    readonly aim: Aim;
    readonly others?: readonly CourtPoint[];
    readonly order?: readonly number[];
    /** The balls left partway through a hoop. One moved by hand since lies there no more, and has its run to start again. */
    readonly partway?: readonly Partway[];
    /**
     * The balls off the court, which `others` and `order` are then without. The striker's may be among them, put back on
     * to be played: it goes off again if another ball is played in its place, unless it has been moved by hand since.
     */
    readonly waiting?: readonly Waiting[];
}

/** Which of the four balls lies `i`th in `laid`. */
export const ballOf = (laid: Laid, i: number): number => laid.order?.[i] ?? i;

const within = (value: number, most: number): number => Math.min(most, Math.max(-most, value));

/** `angle` (rad) as a turn of at most half a circle either way. */
export const turnOf = (angle: number): number => bearingOf(angle + Math.PI) - Math.PI;

/** The bearing (rad) from `a` to `b`. */
const bearingTo = (a: CourtPoint, b: CourtPoint): number => bearingOf(Math.atan2(b.x - a.x, b.y - a.y));

/** `aim`'s balls as it sees them, the striker's first. */
export function ballsAt({ type, split, rush, third }: Aim): LawnPoint[] {
    const striker = { along: 0, across: 0 };
    if (type === "single-ball") {
        return rush === undefined
            ? [striker]
            : [striker, { along: rush.ahead, across: 2 * RADIUS * Math.sin(rush.cut) }];
    }
    const off = 2 * RADIUS + croquetGapAt(split);
    const fourth = third === undefined ? null : fourthPlace(third, split, RADIUS);
    return [
        striker,
        { along: off * Math.cos(split), across: off * Math.sin(split) },
        ...(third === undefined ? [] : [thirdPlace(third, split, RADIUS)]),
        ...(fourth === null ? [] : [fourth]),
    ];
}

/** Where the stroke's balls of `laid` lie on the court, the striker's first. */
const playedAt = ({ place, aim }: Laid): CourtPoint[] => ballsAt(aim).map((p) => onCourt(place, p));

/** Where all `laid`'s balls lie on the court, the striker's first and those not in the stroke last. */
export const liesOf = (laid: Laid): CourtPoint[] => [...playedAt(laid), ...(laid.others ?? [])];

/** `aim` with the hoop or peg that `at` has ahead of it. */
export function aimedFrom(aim: Aim, at: Place): Aim {
    const { goal: _, ...rest } = aim;
    const target = targetAt(at);
    return target === null ? rest : { ...rest, goal: target.goal };
}

const apartBy = (a: CourtPoint, b: CourtPoint): number => Math.hypot(a.x - b.x, a.y - b.y);

/** `next` with the balls the same as in `laid`, and those not in the stroke lying as there. */
const amongOthers = (laid: Laid, next: Laid): Laid =>
    next === laid
        ? laid
        : {
              ...next,
              ...(laid.others === undefined ? {} : { others: laid.others }),
              ...(laid.order === undefined ? {} : { order: laid.order }),
              ...(laid.partway === undefined ? {} : { partway: laid.partway }),
              ...(laid.waiting === undefined ? {} : { waiting: laid.waiting }),
          };

/** The nearest (m) the middles of a ball in the stroke and one not in it are laid: clear of touching. */
const CLEAR = 2 * RADIUS + NEAR_LEAST;

/** amongOthers, or `laid` where a ball of the stroke would lie in one of those. */
function clearOfOthers(laid: Laid, next: Laid): Laid {
    const moved = amongOthers(laid, next);
    const met = (moved.others ?? []).some((o) => playedAt(moved).some((p) => apartBy(o, p) < CLEAR));
    return met ? laid : moved;
}

/** Numerical: the most balls a ball is moved clear of, one after another, and the slack (m) it is given. */
const NUDGES = 12;
const SLACK = 1e-6;

/** The point near `point`, on the court, where a ball lies clear of `balls`; null where none is found. */
function roomBy(point: CourtPoint, balls: readonly CourtPoint[]): CourtPoint | null {
    let { x, y } = keptOn({ ...point, bearing: 0 });
    for (let i = 0; i < NUDGES; i += 1) {
        const by = balls.find((b) => apartBy(b, { x, y }) < CLEAR);
        if (by === undefined) {
            return { x, y };
        }
        const way = apartBy(by, { x, y }) < SLACK ? 0 : Math.atan2(y - by.y, x - by.x);
        // Turned a little each time, so that it goes round where the boundary or a third ball sends it back.
        const turn = way + i / NUDGES;
        const off = CLEAR + SLACK;
        ({ x, y } = keptOn({ x: by.x + off * Math.cos(turn), y: by.y + off * Math.sin(turn), bearing: 0 }));
    }
    return null;
}

/** `laid` with each ball not in the stroke moved clear of the balls it lies in, if any. */
export function roomMade(laid: Laid): Laid {
    const taken = playedAt(laid);
    const others = (laid.others ?? []).map((other) => {
        const at = roomBy(other, taken) ?? other;
        taken.push(at);
        return at;
    });
    return { ...laid, others };
}

/** Whether ball `i` of a stroke of `aim`'s is the croqueted one. */
const isCroqueted = (aim: Aim, i: number): boolean => i === 1 && aim.type !== "single-ball";

/**
 * Whether the balls of `laid`'s stroke lie where they may: on the court, and a croqueted ball on the yard-line or inside
 * it, as Law 14.2 has it lie before the stroke. The others round it may lie nearer the boundary (Law 18.4.3).
 */
const liesWell = (laid: Laid): boolean =>
    playedAt(laid).every((lie, i) => (isCroqueted(laid.aim, i) ? staysInYard(lie) : staysOn(lie)));

/** The balls of `laid` off the court, the striker's not among them. */
export const offCourt = (laid: Laid): readonly Waiting[] =>
    (laid.waiting ?? []).filter(({ ball }) => ball !== ballOf(laid, 0));

/**
 * Whether the four balls of `laid` may all lie as it has them: on the court, a croqueted one within the yard-line, and
 * none in another, a hoop's wire or the peg; or waiting off it. `out`: how many of them have left the game.
 */
export function mayLie(laid: Laid, out = 0): boolean {
    const lies = liesOf(laid);
    return (
        lies.length + offCourt(laid).length + out === MATCH_START.length &&
        (laid.waiting ?? []).every(staysOn) &&
        liesWell(laid) &&
        lies.every(
            (a, i) => staysOn(a) && clearOfPosts(a) && lies.every((b, k) => k <= i || apartBy(a, b) >= 2 * RADIUS),
        )
    );
}

/** `laid` with the balls of its stroke moved together, no further than it takes, to lie where they may (liesWell). */
export function broughtOn(laid: Laid): Laid {
    const { place } = laid;
    if (liesWell(laid)) {
        return laid;
    }
    const by = playedAt(laid).map((lie, i) => {
        const kept = isCroqueted(laid.aim, i) ? keptInYard(lie) : keptOn({ ...lie, bearing: 0 });
        return { x: kept.x - lie.x, y: kept.y - lie.y };
    });
    const most = (key: "x" | "y"): number =>
        by.map((b) => b[key]).reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0);
    return { ...laid, place: { ...place, x: place.x + most("x"), y: place.y + most("y") } };
}

/** The bearing (rad) of the line from the striker's ball to the croqueted. */
export const lineOf = ({ place, aim }: Laid): number => bearingOf(place.bearing - aim.split);

/** The striker's ball at `from` aimed at a ball to rush lying at `ball`, towards `bearing` as far as still hits it. */
function rushedFrom(laid: Laid, from: CourtPoint, ball: CourtPoint, bearing: number): Laid {
    const line = bearingTo(from, ball);
    const off = Math.hypot(ball.x - from.x, ball.y - from.y);
    const most = Math.asin(Math.min(1, (2 * RADIUS * Math.sin(CUT_MOST)) / off));
    const turn = within(turnOf(bearing - line), most);
    const ahead = off * Math.cos(turn);
    if (!(ahead >= RUSH_LEAST)) {
        return laid;
    }
    const cut = Math.asin((off * Math.sin(turn)) / (2 * RADIUS));
    return { place: { ...from, bearing: bearingOf(line + turn) }, aim: { ...laid.aim, rush: { ahead, cut } } };
}

/** `laid` aimed at `bearing` (rad), or as near it as still moves the ball played at: no ball is moved. */
export const aimedAt = (laid: Laid, bearing: number): Laid => amongOthers(laid, turnedAim(laid, bearing));

function turnedAim(laid: Laid, bearing: number): Laid {
    const { place, aim } = laid;
    if (aim.type !== "single-ball") {
        const line = lineOf(laid);
        const split = within(turnOf(bearing - line), SPLIT_MOST);
        const third = aim.third === undefined ? {} : { third: thirdAt(aim.third, split, RADIUS) };
        return { place: { ...place, bearing: bearingOf(line + split) }, aim: { ...aim, split, ...third } };
    }
    const [, other] = playedAt(laid);
    return other === undefined
        ? { place: { ...place, bearing: bearingOf(bearing) }, aim }
        : rushedFrom(laid, { x: place.x, y: place.y }, other, bearing);
}

/**
 * A croquet stroke's `laid` aimed straight through the croqueted ball, no ball moved: as it is once a ball of the group is
 * moved, for the player then to aim afresh (the user, 2026-12-30).
 */
export const inLine = (laid: Laid): Laid =>
    laid.aim.type === "single-ball" || laid.aim.split === 0 ? laid : aimedAt(laid, lineOf(laid));

/**
 * A croquet stroke's `laid` with the striker's ball gone round the croqueted by `angle` (rad, clockwise), its aim put
 * back in line. The other balls stay: a cannon's others stop it, and it is not moved into another ball, or off the court.
 */
export function goneRound(laid: Laid, angle: number): Laid {
    const from = inLine(laid);
    return clearOfOthers(from, wentRound(from, angle));
}

function wentRound(laid: Laid, angle: number): Laid {
    const { aim } = laid;
    const { split, third } = aim;
    const [, fixed] = playedAt(laid);
    if (aim.type === "single-ball" || fixed === undefined) {
        return laid;
    }
    let by = angle;
    let moved: ThirdBall | undefined;
    if (third !== undefined) {
        const [least, most] = isCannon(third) ? roomToTurn(third, split, RADIUS) : [-Infinity, Infinity];
        by = Math.min(most, Math.max(least, turnOf(angle)));
        moved = turnedBy(third, by);
        if (nearGap(moved, split, RADIUS) < NEAR_LEAST / 2) {
            return laid;
        }
    }
    const line = lineOf(laid) + by;
    const off = 2 * RADIUS + croquetGapAt(split);
    const next = {
        x: fixed.x - off * Math.sin(line),
        y: fixed.y - off * Math.cos(line),
        bearing: bearingOf(line + split),
    };
    return staysOn(next) ? { place: next, aim: moved === undefined ? aim : { ...aim, third: moved } } : laid;
}

/** Whether `held` of `laid`, a ball or the aim, turns: the aim does, and a ball that goes round one it touches. */
export const turns = (laid: Laid, held: "aim" | number): boolean =>
    held === "aim" || (held !== 1 && held < joinedIn(laid) && joinedIn(laid) > 1);

/**
 * `laid` with `held` turned by `angle` (rad, clockwise), as far as it may: the aim about the striker's ball, and a ball
 * about the one it touches. However small the turn, no ball changes places with another or is drawn in against one.
 */
export function turnedBySome(laid: Laid, held: "aim" | number, angle: number): Laid {
    const { place } = laid;
    if (!turns(laid, held)) {
        return laid;
    }
    if (held === "aim") {
        return aimedAt(laid, place.bearing + angle);
    }
    if (held === 0) {
        return goneRound(laid, angle);
    }
    const from = inLine(laid);
    const { split, third } = from.aim;
    if (third === undefined) {
        return laid;
    }
    // A turn is left positive.
    const next =
        held === 2
            ? thirdTurned(third, split, third.turn - angle, RADIUS)
            : fourthTurned(third, split, (third.fourth?.turn ?? 0) - angle, RADIUS);
    const moved = clearOfOthers(from, { ...from, aim: { ...from.aim, third: next } });
    return liesWell(moved) || !liesWell(from) ? moved : from;
}

/** A croquet stroke's third ball moved to `point`, or as near it as it may lie. */
function thirdTo(laid: Laid, third: ThirdBall, point: CourtPoint): Laid {
    const [, croqueted] = playedAt(laid);
    if (croqueted === undefined) {
        return laid;
    }
    // A turn is left positive, a bearing right.
    const turn = turnOf(lineOf(laid) - bearingTo(croqueted, point));
    const apart = Math.hypot(point.x - croqueted.x, point.y - croqueted.y) - 2 * RADIUS;
    const next = isCannon(third)
        ? thirdTurned(third, laid.aim.split, turn, RADIUS)
        : { apart: Math.min(BOMBARD_MOST, Math.max(BOMBARD_LEAST, apart)), turn: within(turn, BOMBARD_TURN) };
    return { ...laid, aim: { ...laid.aim, third: next } };
}

/** `point` of the court as a stroke played at `place` sees it: onCourt undone. */
function seenFrom(place: Place, { x, y }: CourtPoint): LawnPoint {
    const [east, north] = [Math.sin(place.bearing), Math.cos(place.bearing)];
    const [dx, dy] = [x - place.x, y - place.y];
    return { along: dx * east + dy * north, across: dy * east - dx * north };
}

/** A cannon's fourth ball moved to `point`, or as near it as it may lie, touching the croqueted ball, the third or both. */
function fourthPut(laid: Laid, third: ThirdBall, point: CourtPoint): Laid {
    const { place, aim } = laid;
    return { ...laid, aim: { ...aim, third: fourthTo(third, aim.split, seenFrom(place, point), RADIUS) } };
}

/**
 * `laid` with its ball `i` moved to `point`, or as near it as the stroke allows. The striker's ball goes round the
 * croqueted; the croqueted takes all that are joined with it; every other ball moves alone. Of a cannon's last two balls,
 * either is the fourth where both touch the croqueted: the one moved then is, to go round the other too. Where only one
 * does, it takes the other with it.
 */
export function ballTo(laid: Laid, i: number, point: CourtPoint): Laid {
    const next = putTo(laid, i, point);
    // No ball is taken where it may not lie; where one is there already, any may be moved.
    return liesWell(next) || !liesWell(laid) ? next : laid;
}

function putTo(laid: Laid, i: number, point: CourtPoint): Laid {
    const played = playedAt(laid);
    const { others, aim } = laid;
    const swapped = i === 2 && aim.third !== undefined ? exchanged(aim.third) : null;
    if (swapped !== null) {
        const order = [0, 1, 3, 2].map((k) => ballOf(laid, k));
        return fourthPut({ ...laid, order }, swapped, point);
    }
    if (i === 3 && aim.third?.fourth !== undefined) {
        return fourthPut(laid, aim.third, point);
    }
    if (others === undefined || i < played.length) {
        return clearOfOthers(laid, strokeBallTo(laid, i, point));
    }
    const own = i - played.length;
    const at = roomBy(point, [...played, ...others.filter((_, k) => k !== own)]);
    return at === null ? laid : { ...laid, others: others.map((other, k) => (k === own ? at : other)) };
}

function strokeBallTo(laid: Laid, i: number, point: CourtPoint): Laid {
    const { place, aim } = laid;
    const [, other, third] = playedAt(laid);
    if (other === undefined) {
        return { place: keptOn({ ...point, bearing: place.bearing }), aim };
    }
    if (aim.type === "single-ball") {
        const { x, y } = keptOn({ ...point, bearing: 0 });
        const [from, ball] =
            i === 0
                ? [{ x, y }, other]
                : [
                      { x: place.x, y: place.y },
                      { x, y },
                  ];
        // Aimed at the same side of it as before.
        const off = Math.hypot(ball.x - from.x, ball.y - from.y);
        const turn = Math.asin(Math.min(1, (2 * RADIUS * Math.sin(aim.rush?.cut ?? 0)) / off));
        return rushedFrom(laid, from, ball, bearingTo(from, ball) + turn);
    }
    if (i === 0) {
        return Math.hypot(point.x - other.x, point.y - other.y) < RADIUS
            ? laid
            : wentRound(laid, turnOf(bearingTo(point, other) - lineOf(laid)));
    }
    if (i === 2) {
        return aim.third === undefined ? laid : thirdTo(laid, aim.third, point);
    }
    const to = { ...place, x: place.x + point.x - other.x, y: place.y + point.y - other.y };
    if (aim.third === undefined || third === undefined || isCannon(aim.third)) {
        return broughtOn({ place: to, aim });
    }
    const { third: _, ...pair } = aim;
    return thirdTo({ place: broughtOn({ place: to, aim: pair }).place, aim }, aim.third, third);
}

/** Balls whose middles are this near (m) lie together: one that leaves the stroke is then put away. */
const TOGETHER = 2 * RADIUS + 0.05;

/**
 * `now` once it is played with `aim`'s balls, each keeping its place among them all. A lone striker's ball goes to the
 * ball it is to croquet, or is aimed at the one to rush, where that lies; a ball left out of the stroke lies where it was,
 * or, had it been touching, where a match starts one.
 */
export function relaid(now: Laid, aim: Aim): Laid {
    // A stroke with more balls than are on the court has those waiting put on it.
    const short = ballsAt(aim).length > liesOf(now).length;
    const laid = short ? offCourt(now).reduce((next, { ball }) => putOn(next, ball), now) : now;
    const [before, lies] = [playedAt(laid), liesOf(laid)];
    const count = ballsAt(aim).length;
    const [striker, other] = lies as [CourtPoint, CourtPoint?];
    let next: Laid = { place: laid.place, aim };
    if (before.length === 1 && count > 1 && other !== undefined) {
        if (aim.type === "single-ball") {
            next = rushedFrom(next, striker, other, bearingTo(striker, other));
        } else {
            const line = lineOf(next);
            const off = 2 * RADIUS + croquetGapAt(aim.split);
            const { bearing } = laid.place;
            const at = { x: other.x - off * Math.sin(line), y: other.y - off * Math.cos(line), bearing };
            next = { place: keptOn(at), aim };
        }
    }
    if (before.length !== count || aim.type !== "single-ball") {
        next = broughtOn(next);
    }
    const kept = [...playedAt(next), ...lies.slice(count)];
    for (let i = count; i < before.length; i += 1) {
        const near = (p: CourtPoint): boolean => kept.some((q, j) => j !== i && apartBy(p, q) < TOGETHER);
        const lie = kept[i] as CourtPoint;
        kept[i] = near(lie) ? ([MATCH_START[i] ?? lie, ...MATCH_START].find((p) => !near(p)) ?? lie) : lie;
    }
    const others = kept.slice(count);
    return roomMade({
        ...next,
        others,
        ...(laid.order === undefined ? {} : { order: laid.order }),
        ...(laid.waiting === undefined ? {} : { waiting: laid.waiting }),
    });
}

/** `laid` with ball `ball` of the four, waiting off the court, put on it where it is to be played from. */
export function putOn(laid: Laid, ball: number): Laid {
    const found = offCourt(laid).find((w) => w.ball === ball);
    if (found === undefined) {
        return laid;
    }
    const lies = liesOf(laid);
    return {
        ...laid,
        others: [...(laid.others ?? []), roomBy(found, lies) ?? { x: found.x, y: found.y }],
        order: [...lies.map((_, i) => ballOf(laid, i)), ball],
        waiting: (laid.waiting ?? []).filter((w) => w.ball !== ball),
    };
}

/**
 * The hoop each of `laid`'s balls lies partway through and has started to run, in the order of liesOf. The striker's ball
 * has to start again once it has been taken up for a croquet stroke, even if it was not moved (Law 20.2.2.1).
 */
export const runningOf = (laid: Laid): (Running | null)[] =>
    liesOf(laid).map((lie, i) => {
        const found = (laid.partway ?? []).find((p) => apartBy(p, lie) < STILL);
        return found === undefined || (i === 0 && laid.aim.type !== "single-ball")
            ? null
            : { id: found.id, way: found.way };
    });

/**
 * `laid` once its stroke has been played as `framed`: each ball where it came to rest, or where `code` has it brought in
 * (broughtInTo), and the striker's on its own, aimed at `bearing` (rad). In golf croquet any other ball that went off
 * waits off the court for its turn.
 */
export function playedOn(
    laid: Laid,
    { frames, court }: Pick<FramedPlay, "frames" | "court">,
    bearing: number,
    code: Code = "association",
): Laid {
    const last = frames.at(-1);
    const rests = [...(last?.lawn ?? []), ...(last?.others ?? [])];
    const now = liesOf(laid).map((lie, i) => {
        const rest = rests[i];
        const did = court?.[i] ?? null;
        const at =
            (did === null ? null : broughtInTo(did, code)) ?? (rest === undefined ? lie : onCourt(laid.place, rest));
        return {
            i,
            ball: ballOf(laid, i),
            off: code === "golf" && did !== null && did.left !== null,
            // A frame's places are rounded: a ball never touched lies just where it did.
            lie: apartBy(at, lie) < STILL ? lie : offPosts(at),
        };
    });
    const [striker, ...rest] = now as [(typeof now)[number], ...typeof now];
    const on = rest.filter(({ off }) => !off);
    const others = on.map(({ lie }) => lie);
    // One put back on the boundary is put clear of a ball lying there, which is not moved for it.
    const own = (striker.off ? roomBy(striker.lie, others) : null) ?? striker.lie;
    const waiting = [
        ...offCourt(laid),
        ...now.flatMap(({ ball, off, lie }, i) => (off ? [{ ...(i === 0 ? own : lie), ball, yard: null }] : [])),
    ];
    const kept = [striker, ...on];
    const next = roomMade({
        place: keptOn({ ...own, bearing }),
        aim: { type: "single-ball", split: 0 },
        others,
        ...(laid.order === undefined && on.length === rest.length ? {} : { order: kept.map(({ ball }) => ball) }),
        ...(laid.waiting === undefined && waiting.length === 0 ? {} : { waiting }),
    });
    const partway = liesOf(next).flatMap((lie, k) => {
        const running = court?.[kept[k]?.i ?? -1]?.partway ?? null;
        return running === null ? [] : [{ ...running, ...lie }];
    });
    return { ...next, partway };
}

/** Whether `laid`'s striker's ball was put on the court to be played, as `put` has it, and has not been moved since. */
const justPutOn = ({ place, aim }: Laid, put: Waiting): boolean =>
    aim.type === "single-ball" && (put.yard === null ? apartBy(put, place) < STILL : mayComeFrom(place, put.yard));

/**
 * `laid` with ball `ball` of the four taken up as the striker's, on its own and aimed at the peg, the others lying where
 * they did. In association croquet the balls just played come in to the yard-line, for their turn is over (Law 14.1), and
 * so does `ball`, which has to lie there already (Law 14.2). One waiting off the court is put on it: in the yard it is
 * played from, aimed as PUT_AT has it, or where it went off. The ball before it, put on so and not played, goes off
 * again.
 */
export function struckBy(laid: Laid, ball: number, code: Code = "association"): Laid {
    const lies = liesOf(laid).map((lie, i) => ({ lie, i, ball: ballOf(laid, i) }));
    const before = ballOf(laid, 0);
    const played = joinedIn(laid);
    const put = (laid.waiting ?? []).filter((w) => w.ball !== before || justPutOn(laid, w));
    const found = put.find((w) => w.ball === ball);
    const broughtIn = (lie: CourtPoint): CourtPoint => (code === "association" ? keptInYard(lie) : lie);
    const rest = lies.filter((b) => b.ball !== ball && !(b.i === 0 && put.some((w) => w.ball === before)));
    const others = rest.map(({ lie, i }) => (i < played ? broughtIn(lie) : lie));
    const from = found === undefined || found.yard === null ? null : PUT_AT[found.yard];
    const at = from ?? broughtIn(found ?? lies.find((b) => b.ball === ball)?.lie ?? laid.place);
    // A ball put on the court is put clear of those lying there, which are not moved for it.
    const room = found?.yard === "baulk" ? onBaulk(at, others, CLEAR) : roomBy(at, others);
    const own = found === undefined ? at : (room ?? at);
    const bearing = from?.bearing ?? bearingTo(own, COURT.peg.centre);
    return roomMade({
        place: { x: own.x, y: own.y, bearing },
        aim: { type: "single-ball", split: 0 },
        others,
        order: [ball, ...rest.map((b) => b.ball)],
        ...(laid.partway === undefined ? {} : { partway: laid.partway }),
        ...(laid.waiting === undefined
            ? {}
            : { waiting: put.map((w) => (w !== found || w.yard !== null ? w : { ...w, x: own.x, y: own.y })) }),
    });
}

/**
 * `laid`, its striker's ball on its own, with ball `ball` of the four sent off the lawn to be played in from `yard`: where
 * it is the striker's, it is put there for that.
 */
export function sentTo(laid: Laid, ball: number, yard: GcYard): Laid {
    const from = PUT_AT[yard];
    const sent: Waiting = { x: from.x, y: from.y, ball, yard };
    const waiting = [...(laid.waiting ?? []).filter((w) => w.ball !== ball), sent];
    if (ball === ballOf(laid, 0)) {
        return struckBy({ ...laid, place: from, waiting }, ball, "golf");
    }
    const order = liesOf(laid).map((_, i) => ballOf(laid, i));
    return {
        ...laid,
        others: (laid.others ?? []).filter((_, i) => order[i + 1] !== ball),
        order: order.filter((other) => other !== ball),
        waiting,
    };
}

/** `laid` without ball `ball` of the four, which has left the game: not the striker's, another being taken up first. */
export function withoutBall(laid: Laid, ball: number): Laid {
    const order = liesOf(laid).map((_, i) => ballOf(laid, i));
    const played = joinedIn(laid);
    return {
        ...laid,
        others: (laid.others ?? []).filter((_, i) => order[i + played] !== ball),
        order: order.filter((other) => other !== ball),
    };
}

/**
 * `laid` with its striker's ball, in hand to be played from a baulk-line, put as near to `point` as it may be on either of
 * them, facing as it was.
 */
export function onBaulkBy(laid: Laid, point: CourtPoint): Laid {
    const at = onBaulk(point, laid.others, CLEAR);
    return at === null ? laid : { ...laid, place: { ...laid.place, ...at } };
}

/**
 * `laid` with its striker's ball put against ball `i` for croquet, on the side it lies, aimed straight through both, as if
 * it had been dragged there (broughtTo); null where balls are joined already, or there is no room.
 */
export function croquetFrom(laid: Laid, i: number): Laid | null {
    const at = liesOf(laid)[i];
    const taken = at === undefined || i === 0 || joinedIn(laid) > 1 ? null : broughtTo(laid, 0, at, BROUGHT);
    return taken === null
        ? null
        : {
              ...taken,
              ...(laid.partway === undefined ? {} : { partway: laid.partway }),
              ...(laid.waiting === undefined ? {} : { waiting: laid.waiting }),
          };
}

/** How near (m) their middles a ball is brought to another to be joined to it. */
export const BROUGHT = 2 * RADIUS + 0.05;

/** How far apart (m) the middles of balls lie once parted: seen to be apart on the smallest map. */
const PARTED = 1.2;

/** How many of `laid`'s balls lie joined, touching: 1 where none is. */
export function joinedIn({ aim }: Laid): 1 | 2 | 3 | 4 {
    if (aim.type === "single-ball") {
        return 1;
    }
    return aim.third === undefined || !isCannon(aim.third) ? 2 : aim.third.fourth === undefined ? 3 : 4;
}

/** The point `off` (m) from `from` along `bearing`. */
const beyond = (from: CourtPoint, bearing: number, off: number): CourtPoint => ({
    x: from.x + off * Math.sin(bearing),
    y: from.y + off * Math.cos(bearing),
});

/** Numerical: how far (rad) each step looks further round for room. */
const STEP = (5 * Math.PI) / 180;

/**
 * The bearing nearest `bearing` where a ball `off` (m) from `from` lies on the court and clear of `balls`, the hoops' wires
 * and the peg, or null.
 */
function roomRound(from: CourtPoint, bearing: number, off: number, balls: readonly CourtPoint[]): number | null {
    for (let turn = 0; turn <= Math.PI; turn += STEP) {
        for (const way of [bearing + turn, bearing - turn]) {
            const at = beyond(from, way, off);
            if (staysOn(at) && clearOfPosts(at) && balls.every((b) => apartBy(b, at) >= CLEAR)) {
                return bearingOf(way);
            }
        }
    }
    return null;
}

/** `laid`'s balls in another order: those at `first`, then the rest as they were. */
function ordered(laid: Laid, first: readonly number[]): { readonly rest: CourtPoint[]; readonly order: number[] } {
    const lies = liesOf(laid);
    const rest = [...lies.keys()].filter((k) => !first.includes(k));
    return { rest: rest.map((k) => lies[k] as CourtPoint), order: [...first, ...rest].map((k) => ballOf(laid, k)) };
}

/**
 * Ball `i` of `laid`, brought to `point`, joined to ball `j` as the striker's, aimed straight at it. Ball `j` lies still,
 * or where it is nearer the boundary comes in to the yard-line, and any ball lying there makes room.
 */
function coupled(laid: Laid, i: number, j: number, point: CourtPoint): Laid | null {
    const lies = liesOf(laid);
    const [own, other] = [lies[i], lies[j]] as [CourtPoint, CourtPoint];
    const { rest, order } = ordered(laid, [i, j]);
    const off = 2 * RADIUS + croquetGapAt(0);
    // Brought right onto it, the ball lies on the side it came from.
    const from = bearingTo(other, apartBy(point, other) < RADIUS ? own : point);
    const croqueted = keptInYard(other);
    const way = roomRound(croqueted, from, off, rest);
    if (way === null) {
        return null;
    }
    const { rush: _, third: __, ...aim } = laid.aim;
    return roomMade({
        place: { ...beyond(croqueted, way, off), bearing: bearingOf(way + Math.PI) },
        aim: { ...aim, type: "drive", split: 0 },
        others: rest,
        order,
    });
}

/**
 * Ball `k` of `laid` joined to its pair as the third, on the bearing `way` from the croqueted ball or as near it as is
 * clear of the striker's. The pair lies still, or where `moves` goes to the third ball, and all three then come in where
 * that takes the croqueted ball over the yard-line.
 */
function withThird(laid: Laid, k: number, way: number, moves: boolean): Laid | null {
    const { aim } = laid;
    const third = liesOf(laid)[k] as CourtPoint;
    const line = lineOf(laid);
    const turn = within(turnOf(line - way), turnFor(NEAR_LEAST, aim.split, RADIUS));
    const croqueted = beyond(third, line - turn, -(2 * RADIUS + TOUCHING));
    const at = moves ? beyond(croqueted, line, -(2 * RADIUS + croquetGapAt(aim.split))) : laid.place;
    const { rest, order } = ordered(laid, [0, 1, k]);
    const next = broughtOn({
        place: { ...at, bearing: laid.place.bearing },
        aim: { ...aim, third: { apart: TOUCHING, turn } },
        others: rest,
        order,
    });
    const fits = liesWell(next) && playedAt(next).every((p) => rest.every((o) => apartBy(o, p) >= CLEAR));
    return fits ? next : null;
}

/**
 * A cannon's `laid` with the ball not in it joined as its fourth, brought to `point`; or, where the cannon `moves`, lying
 * still as the croqueted ball is brought to `point`, and all with it, as withThird's.
 */
function withFourth(laid: Laid, third: ThirdBall, point: CourtPoint, moves: boolean): Laid | null {
    const { place } = laid;
    const [, croqueted, , own] = liesOf(laid) as [CourtPoint, CourtPoint, CourtPoint, CourtPoint];
    const others = (laid.others ?? []).slice(1);
    let next: Laid;
    if (moves) {
        const at = { ...place, x: place.x + point.x - croqueted.x, y: place.y + point.y - croqueted.y };
        const met = fourthPut({ ...laid, place: at, others }, third, own);
        const lie = playedAt(met)[3] as CourtPoint;
        next = broughtOn({ ...met, place: { ...at, x: at.x + own.x - lie.x, y: at.y + own.y - lie.y } });
    } else {
        next = fourthPut({ ...laid, others }, third, point);
    }
    return liesWell(next) ? next : null;
}

/**
 * `laid` with its ball `i`, brought to `point`, joined to one it is then within `reach` (m) of, or null where it is
 * brought to none (the user, 2026-12-28). A ball brought to another is the striker's and the other the croqueted; once
 * two are joined, a ball brought to them, or they to it, is the third, and then the fourth.
 */
export function broughtTo(laid: Laid, i: number, point: CourtPoint, reach: number): Laid | null {
    const lies = liesOf(laid);
    const own = lies[i];
    const joined = joinedIn(laid);
    if (own === undefined || joined === 4 || (joined > 1 && i !== 1 && i < joined)) {
        return null;
    }
    /** How near a ball moved from `from` to `to` is brought to ball `k`: Infinity where not within reach, or no nearer. */
    const near = (from: CourtPoint, to: CourtPoint, k: number): number => {
        const [was, is] = [from, to].map((p) => apartBy(p, lies[k] as CourtPoint)) as [number, number];
        return is <= reach && is < was ? is : Infinity;
    };
    const nearest = (balls: readonly number[], off: (k: number) => number): number | undefined =>
        balls.filter((k) => off(k) < Infinity).sort((a, b) => off(a) - off(b))[0];
    if (joined === 1) {
        const other = nearest(
            [...lies.keys()].filter((k) => k !== i),
            (k) => near(own, point, k),
        );
        return other === undefined ? null : coupled(laid, i, other, point);
    }
    const { third } = laid.aim;
    if (i === 1) {
        const met = nearest([...lies.keys()].slice(joined), (k) =>
            Math.min(
                ...lies
                    .slice(0, joined)
                    .map((from) => near(from, { x: from.x + point.x - own.x, y: from.y + point.y - own.y }, k)),
            ),
        );
        if (met === undefined) {
            return null;
        }
        return joined === 3 && third !== undefined
            ? withFourth(laid, third, point, true)
            : withThird(laid, met, bearingTo(point, lies[met] as CourtPoint), true);
    }
    if (nearest([...lies.keys()].slice(0, joined), (k) => near(own, point, k)) === undefined) {
        return null;
    }
    return joined === 3 && third !== undefined
        ? withFourth(laid, third, point, false)
        : withThird(laid, i, bearingTo(lies[1] as CourtPoint, point), false);
}

/**
 * `laid` as a drag that began at `start` moves ball `i` of it to `point`: joined to a ball it is brought within `reach`
 * (m) of, and off it again if taken on past before it is let go. A joined ball moved, or one more joined, puts the aim
 * back in line.
 */
export function draggedTo(start: Laid, laid: Laid, i: number, point: CourtPoint, reach: number): Laid {
    const lined = i < joinedIn(start) ? inLine : (same: Laid): Laid => same;
    const brought = broughtTo(lined(start), i, point, reach);
    if (brought !== null) {
        return inLine(brought);
    }
    const from = lined(joinedIn(laid) === joinedIn(start) ? laid : start);
    // A cannon's third and fourth balls may have changed places since.
    const ball = ballOf(start, i);
    return ballTo(from, from.order?.indexOf(ball) ?? ball, point);
}

/** `laid` with the ball last joined taken off: a cannon's fourth or third, or else the striker's, back along its line. */
export function parted(laid: Laid): Laid {
    const lies = liesOf(laid);
    const croqueted = lies[1] as CourtPoint;
    const joined = joinedIn(laid);
    if (joined === 1) {
        return laid;
    }
    const { rush: __, third, ...aim } = laid.aim;
    if (joined > 2 && third !== undefined) {
        const last = joined - 1;
        const staying = lies.filter((_, k) => k !== last);
        const way = roomRound(croqueted, bearingTo(croqueted, lies[last] as CourtPoint), PARTED, staying);
        const { fourth: _, ...alone } = third;
        const left = joined === 4 ? { ...aim, third: alone } : aim;
        return way === null
            ? laid
            : { ...laid, aim: left, others: [beyond(croqueted, way, PARTED), ...(laid.others ?? [])] };
    }
    const way = roomRound(croqueted, lineOf(laid) + Math.PI, PARTED, lies.slice(1));
    return way === null
        ? laid
        : {
              ...laid,
              place: { ...beyond(croqueted, way, PARTED), bearing: bearingOf(way + Math.PI) },
              aim: { ...aim, type: "single-ball", split: 0 },
              others: lies.slice(1),
          };
}

/** A line over the lawn that a player reads the stroke by. */
export interface Guide {
    readonly from: CourtPoint;
    readonly bearing: number;
    /** The aim; the line another ball is struck along, by its place among the balls; or where the notch points. */
    readonly of: "aim" | "notch" | 1 | 2 | 3;
}

/**
 * `laid`'s guides: the aim; the line through the centres of the balls that meet; and for touching balls the notch
 * between them, an arrowhead square to that line, on the side the aim is. They are lines of the set-up and not of the
 * play, which draws the balls in from them.
 */
export function guidesOf(laid: Laid): Guide[] {
    const { place, aim } = laid;
    const [striker, other, third, fourth] = playedAt(laid) as [CourtPoint, CourtPoint?, CourtPoint?, CourtPoint?];
    const guides: Guide[] = [{ from: striker, bearing: place.bearing, of: "aim" }];
    if (other === undefined) {
        return guides;
    }
    if (aim.type === "single-ball") {
        return [...guides, { from: other, bearing: bearingOf(place.bearing - (aim.rush?.cut ?? 0)), of: 1 }];
    }
    const line = lineOf(laid);
    const between = { x: (striker.x + other.x) / 2, y: (striker.y + other.y) / 2 };
    return [
        ...guides,
        { from: other, bearing: line, of: 1 },
        ...(aim.third === undefined || third === undefined || !isCannon(aim.third)
            ? []
            : [{ from: third, bearing: bearingTo(other, third), of: 2 as const }]),
        ...(fourth === undefined || third === undefined
            ? []
            : [
                  {
                      from: fourth,
                      bearing: bearingTo(aim.third?.fourth?.on === "third" ? third : other, fourth),
                      of: 3 as const,
                  },
              ]),
        { from: between, bearing: bearingOf(line + ((aim.split < 0 ? -1 : 1) * Math.PI) / 2), of: "notch" },
    ];
}
