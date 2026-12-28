/**
 * A stroke's balls laid on the court as a player lays them (the user, 2026-12-28): each lies still until it is itself
 * moved. In a croquet stroke the striker's ball goes round the croqueted, always touching it, and the aim is then taken
 * from the striker's ball. Design: docs/superpowers/specs/2026-12-28-three-stages-design.md §3.
 */
import { croquetGapAt } from "./canonical";
import { COURT, MATCH_START, bearingOf, keptOn, onCourt, staysOn, type CourtPoint, type Place } from "./court";
import type { LawnPoint } from "./frames";
import { CUT_MOST, RUSH_LEAST } from "./rush";
import type { Aim } from "./setUp";
import {
    BOMBARD_LEAST,
    BOMBARD_MOST,
    BOMBARD_TURN,
    NEAR_LEAST,
    isCannon,
    nearGap,
    thirdAt,
    thirdPlace,
    turnFor,
    type ThirdBall,
} from "./third";

const RADIUS = COURT.ball.radius;

/** The widest split (rad): a take-off that barely moves the croqueted ball. Wider, the stroke would leave it. */
export const SPLIT_MOST = (89 * Math.PI) / 180;

/**
 * The balls of `aim`, with the striker's lying, and aimed, at `place`; and where the balls not in the stroke lie. A ball
 * is told by its place among them all, the stroke's first.
 */
export interface Laid {
    readonly place: Place;
    readonly aim: Aim;
    readonly others?: readonly CourtPoint[];
}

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
    return [
        striker,
        { along: off * Math.cos(split), across: off * Math.sin(split) },
        ...(third === undefined ? [] : [thirdPlace(third, split, RADIUS)]),
    ];
}

/** Where the stroke's balls of `laid` lie on the court, the striker's first. */
const playedAt = ({ place, aim }: Laid): CourtPoint[] => ballsAt(aim).map((p) => onCourt(place, p));

/** Where all `laid`'s balls lie on the court, the striker's first and those not in the stroke last. */
export const liesOf = (laid: Laid): CourtPoint[] => [...playedAt(laid), ...(laid.others ?? [])];

const apartBy = (a: CourtPoint, b: CourtPoint): number => Math.hypot(a.x - b.x, a.y - b.y);

/** `next` with the balls not in the stroke lying as in `laid`. */
const amongOthers = (laid: Laid, next: Laid): Laid =>
    next === laid || laid.others === undefined ? next : { ...next, others: laid.others };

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
 * A croquet stroke's `laid` with the striker's ball gone round the croqueted by `angle` (rad, clockwise), taking its aim
 * with it. The other balls stay: a cannon's third stops it, and it is not moved into another ball, or off the court.
 */
export const goneRound = (laid: Laid, angle: number): Laid => clearOfOthers(laid, wentRound(laid, angle));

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
        const most = isCannon(third) ? turnFor(NEAR_LEAST, split, RADIUS) : Infinity;
        const turn = within(turnOf(angle) + third.turn, most);
        by = turn - third.turn;
        moved = { ...third, turn: isCannon(third) ? turn : turnOf(turn) };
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
        ? { ...third, turn: within(turn, turnFor(NEAR_LEAST, laid.aim.split, RADIUS)) }
        : { apart: Math.min(BOMBARD_MOST, Math.max(BOMBARD_LEAST, apart)), turn: within(turn, BOMBARD_TURN) };
    return { ...laid, aim: { ...laid.aim, third: next } };
}

/**
 * `laid` with its ball `i` moved to `point`, or as near it as the stroke allows. The striker's ball goes round the
 * croqueted; the croqueted takes the striker's, and a cannon's third, with it; every other ball moves alone.
 */
export function ballTo(laid: Laid, i: number, point: CourtPoint): Laid {
    const played = playedAt(laid);
    const { others } = laid;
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
    const next = {
        place: keptOn({ ...place, x: place.x + point.x - other.x, y: place.y + point.y - other.y }),
        aim,
    };
    return aim.third === undefined || third === undefined || isCannon(aim.third)
        ? next
        : thirdTo(next, aim.third, third);
}

/** Balls whose middles are this near (m) lie together: one that leaves the stroke is then put away. */
const TOGETHER = 2 * RADIUS + 0.05;

/**
 * `laid` once it is played with `aim`'s balls, each keeping its place among them all. A lone striker's ball goes to the
 * ball it is to croquet, or is aimed at the one to rush, where that lies; a ball left out of the stroke lies where it was,
 * or, had it been touching, where a match starts one.
 */
export function relaid(laid: Laid, aim: Aim): Laid {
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
    const kept = [...playedAt(next), ...lies.slice(count)];
    for (let i = count; i < before.length; i += 1) {
        const near = (p: CourtPoint): boolean => kept.some((q, j) => j !== i && apartBy(p, q) < TOGETHER);
        const lie = kept[i] as CourtPoint;
        kept[i] = near(lie) ? ([MATCH_START[i] ?? lie, ...MATCH_START].find((p) => !near(p)) ?? lie) : lie;
    }
    const others = kept.slice(count);
    return roomMade({ ...next, others });
}

/** A line over the lawn that a player reads the stroke by. */
export interface Guide {
    readonly from: CourtPoint;
    readonly bearing: number;
    /** The aim; the line another ball is struck along, by its place among the balls; or where the notch points. */
    readonly of: "aim" | "notch" | 1 | 2;
}

/**
 * `laid`'s guides: the aim; the line through the centres of the balls that meet; and for touching balls the notch
 * between them, an arrowhead square to that line, on the side the aim is. They are lines of the set-up and not of the
 * play, which draws the balls in from them.
 */
export function guidesOf(laid: Laid): Guide[] {
    const { place, aim } = laid;
    const [striker, other, third] = playedAt(laid) as [CourtPoint, CourtPoint?, CourtPoint?];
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
        { from: between, bearing: bearingOf(line + ((aim.split < 0 ? -1 : 1) * Math.PI) / 2), of: "notch" },
    ];
}
