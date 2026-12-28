/**
 * Where a croquet stroke's third ball lies: touching the croqueted ball for a cannon, or apart on the lawn for a
 * bombard; and where a cannon's fourth ball does, touching the croqueted ball, the third or both. Nothing about what
 * they do is scripted. Sources and measurements:
 * docs/superpowers/specs/2026-12-27-cannons-bombards-design.md.
 */
import { CROQUET_GAP_LIMIT } from "../engine/shot";
import { DEFAULT_CROQUET_GAP, croquetGapAt } from "./canonical";

/** A third ball at rest, placed from the croqueted ball. */
export interface ThirdBall {
    /** The gap (m, surface to surface) between it and the croqueted ball. */
    readonly apart: number;
    /** Its direction from the croqueted ball, off the line on from the striker's ball (rad): left positive, 0 in line. */
    readonly turn: number;
    /** A cannon's fourth ball, where it has one. */
    readonly fourth?: FourthBall;
}

/** A cannon's fourth ball at rest, touching the ball it is `on`: the croqueted where it touches both (Law 18.4.2). */
export interface FourthBall {
    readonly on: "croqueted" | "third";
    /** Its direction from that ball, as a third ball's from the croqueted. */
    readonly turn: number;
}

/** The gap (m) between a cannon's touching balls: the croquet stroke's own. */
export const TOUCHING = DEFAULT_CROQUET_GAP;

/** The nearest (m) a cannon's third or fourth ball is offered to the striker's, which it may not touch (Law 18.4). */
export const NEAR_LEAST = 0.0005;

/**
 * The nearest and furthest (m) a ball to bombard is offered, and the furthest off the line (rad): far enough round to
 * lie in the path of a split shot's striker's ball.
 */
export const BOMBARD_LEAST = 0.1;
export const BOMBARD_MOST = 10;
export const BOMBARD_TURN = Math.PI / 2;

/** Whether `third` touches the croqueted ball, as in a cannon. */
export const isCannon = (third: ThirdBall): boolean => third.apart < CROQUET_GAP_LIMIT;

/** `third`'s centre from the striker's ball's (m), along aim and across it (left positive), at split `split` (rad). */
export function thirdPlace(
    third: ThirdBall,
    split: number,
    radius: number,
    gap = croquetGapAt(split),
): { readonly along: number; readonly across: number } {
    const [first, second] = [2 * radius + gap, 2 * radius + third.apart];
    const line = split + third.turn;
    return {
        along: first * Math.cos(split) + second * Math.cos(line),
        across: first * Math.sin(split) + second * Math.sin(line),
    };
}

/** The gap (m) between `third` and the striker's ball. */
export function nearGap(third: ThirdBall, split: number, radius: number, gap = croquetGapAt(split)): number {
    const { along, across } = thirdPlace(third, split, radius, gap);
    return Math.hypot(along, across) - 2 * radius;
}

/** How far round (rad) a cannon's third ball turns to lie `near` (m) from the striker's ball. */
export function turnFor(near: number, split: number, radius: number): number {
    const [first, second] = [2 * radius + croquetGapAt(split), 2 * radius + TOUCHING];
    const across = 2 * radius + near;
    return Math.PI - Math.acos((first ** 2 + second ** 2 - across ** 2) / (2 * first * second));
}

interface Spot {
    readonly along: number;
    readonly across: number;
}

const gapFrom = (a: Spot, b: Spot, radius: number): number =>
    Math.hypot(a.along - b.along, a.across - b.across) - 2 * radius;

const beside = (from: Spot, angle: number, off: number): Spot => ({
    along: from.along + off * Math.cos(angle),
    across: from.across + off * Math.sin(angle),
});

const directionTo = (a: Spot, b: Spot): number => Math.atan2(b.across - a.across, b.along - a.along);

/** `angle` (rad) as a turn of at most half a circle either way. */
const wrapped = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

const STRIKER: Spot = { along: 0, across: 0 };

/** The fourth ball's centre from the striker's ball's (m), as thirdPlace has the third's; null where there is none. */
export function fourthPlace(
    third: ThirdBall,
    split: number,
    radius: number,
    gap = croquetGapAt(split),
): { readonly along: number; readonly across: number } | null {
    const { fourth } = third;
    if (fourth === undefined) {
        return null;
    }
    const from =
        fourth.on === "third" ? thirdPlace(third, split, radius, gap) : beside(STRIKER, split, 2 * radius + gap);
    return beside(from, split + fourth.turn, 2 * radius + TOUCHING);
}

/** The least gap (m) between two balls of a cannon that may not touch, or, touching, may not overlap. */
export function leastGap(third: ThirdBall, split: number, radius: number, gap = croquetGapAt(split)): number {
    const near = nearGap(third, split, radius, gap);
    const fourth = fourthPlace(third, split, radius, gap);
    if (fourth === null) {
        return near;
    }
    const others = [STRIKER, beside(STRIKER, split, 2 * radius + gap), thirdPlace(third, split, radius, gap)];
    return Math.min(near, ...others.map((other) => gapFrom(fourth, other, radius)));
}

/** A ball in the way of one going round another: its direction from that one, and how far (rad) either side it bars. */
interface Bar {
    readonly at: number;
    readonly half: number;
}

/** The bar `other` is to a ball going round `centre`, `off` (m) from it, that keeps `near` (m) clear; none out of reach. */
function barOf(centre: Spot, off: number, other: Spot, near: number, radius: number): Bar[] {
    const far = Math.hypot(other.along - centre.along, other.across - centre.across);
    const least = 2 * radius + near;
    return far >= off + least
        ? []
        : [
              {
                  at: directionTo(centre, other),
                  half: Math.acos(Math.max(-1, (off ** 2 + far ** 2 - least ** 2) / (2 * off * far))),
              },
          ];
}

/** Numerical: the slack (rad) within which a ball lies at the edge of a bar, and not in it. */
const EDGE = 1e-9;

/** The direction (rad) nearest `wanted` clear of `bars`. Two balls bar at most two thirds of the way round. */
function clearOf(bars: readonly Bar[], wanted: number): number {
    const free = (way: number): boolean => bars.every(({ at, half }) => Math.abs(wrapped(way - at)) >= half - EDGE);
    if (free(wanted)) {
        return wanted;
    }
    const edges = bars.flatMap(({ at, half }) => [at - half, at + half]).filter(free);
    return edges.sort((a, b) => Math.abs(wrapped(a - wanted)) - Math.abs(wrapped(b - wanted)))[0] ?? wanted;
}

/** `third` with its fourth ball on the ball `on`, as near the turn `turn` as is clear of the others. */
function withFourth(third: ThirdBall, split: number, radius: number, on: FourthBall["on"], turn: number): ThirdBall {
    const croqueted = beside(STRIKER, split, 2 * radius + croquetGapAt(split));
    const place = thirdPlace(third, split, radius);
    const [centre, other] = on === "third" ? [place, croqueted] : [croqueted, place];
    const off = 2 * radius + TOUCHING;
    const bars = [...barOf(centre, off, STRIKER, NEAR_LEAST, radius), ...barOf(centre, off, other, TOUCHING, radius)];
    return { ...third, fourth: { on, turn: wrapped(clearOf(bars, split + turn) - split) } };
}

/** How near (m) the nook between the croqueted ball and the third a fourth ball drops into it, to touch both. */
const NOOK = 0.01;

/** A cannon's `third` with the fourth ball at `point`, as thirdPlace has it, or as near it as it may lie. */
export function fourthTo(third: ThirdBall, split: number, point: Spot, radius: number): ThirdBall {
    const croqueted = beside(STRIKER, split, 2 * radius + croquetGapAt(split));
    const offBy = (next: ThirdBall): number => gapFrom(fourthPlace(next, split, radius) as Spot, point, 0);
    // The nooks lie a sixth of the way round the croqueted ball to either side of the third.
    const nook = [1, -1]
        .map((side) => withFourth(third, split, radius, "croqueted", third.turn + (side * Math.PI) / 3))
        .find((next) => offBy(next) < NOOK);
    if (nook !== undefined) {
        return nook;
    }
    const [first, second] = (["croqueted", "third"] as const).map((on) => {
        const centre = on === "third" ? thirdPlace(third, split, radius) : croqueted;
        const next = withFourth(third, split, radius, on, directionTo(centre, point) - split);
        return { next, off: offBy(next) };
    }) as [{ next: ThirdBall; off: number }, { next: ThirdBall; off: number }];
    return second.off < first.off - EDGE ? second.next : first.next;
}

/** A cannon's `third` with the two balls each in the other's place, both touching the croqueted; null where one is not. */
export function exchanged(third: ThirdBall): ThirdBall | null {
    const { fourth, turn } = third;
    return fourth?.on === "croqueted" ? { ...third, turn: fourth.turn, fourth: { on: "croqueted", turn } } : null;
}

/** A cannon's fourth ball turned to `turn`, or as near it as it may lie, on the ball it is on. */
export const fourthTurned = (third: ThirdBall, split: number, turn: number, radius: number): ThirdBall =>
    third.fourth === undefined ? third : withFourth(third, split, radius, third.fourth.on, turn);

/**
 * A cannon's third ball turned to `turn`, or as near it as it may lie. A fourth ball on it goes with it, and one on the
 * croqueted ball stays.
 */
export function thirdTurned(third: ThirdBall, split: number, turn: number, radius: number): ThirdBall {
    const most = turnFor(NEAR_LEAST, split, radius);
    const { fourth } = third;
    if (fourth === undefined) {
        return { ...third, turn: Math.min(most, Math.max(-most, turn)) };
    }
    const croqueted = beside(STRIKER, split, 2 * radius + croquetGapAt(split));
    const off = 2 * radius + TOUCHING;
    const place = fourthPlace(third, split, radius) as Spot;
    const bars = barOf(croqueted, off, STRIKER, NEAR_LEAST, radius);
    if (fourth.on === "croqueted") {
        const way = clearOf([...bars, ...barOf(croqueted, off, place, TOUCHING, radius)], split + turn);
        return { ...third, turn: wrapped(way - split) };
    }
    // The fourth keeps its place beside the third, so what bars it bars the third as much further round.
    const behind = directionTo(croqueted, place) - (split + third.turn);
    const bared = barOf(croqueted, gapFrom(place, croqueted, 0), STRIKER, NEAR_LEAST, radius);
    const way = clearOf([...bars, ...bared.map(({ at, half }) => ({ at: at - behind, half }))], split + turn);
    return turnedBy(third, way - split - third.turn);
}

/** `third`, and any fourth ball, turned by `by` (rad) about the croqueted ball. */
export const turnedBy = (third: ThirdBall, by: number): ThirdBall => ({
    ...third,
    turn: wrapped(third.turn + by),
    ...(third.fourth === undefined ? {} : { fourth: { ...third.fourth, turn: wrapped(third.fourth.turn + by) } }),
});

/** How far (rad) a cannon's others may turn about the croqueted ball, to the right and to the left, until one is stopped. */
export function roomToTurn(third: ThirdBall, split: number, radius: number): readonly [number, number] {
    const first = 2 * radius + croquetGapAt(split);
    const croqueted = beside(STRIKER, split, first);
    const fourth = fourthPlace(third, split, radius);
    const spans = [thirdPlace(third, split, radius), ...(fourth === null ? [] : [fourth])].flatMap((other) =>
        barOf(croqueted, first, other, NEAR_LEAST, radius).map(({ at, half }) => {
            const [turn, most] = [wrapped(at - split), Math.PI - half];
            return [-most - turn, most - turn] as const;
        }),
    );
    return [Math.max(...spans.map(([least]) => least)), Math.min(...spans.map(([, most]) => most))];
}

/** `third` at another split: a cannon's kept clear of the striker's ball, and any fourth ball clear of them all. */
export function thirdAt(third: ThirdBall, split: number, radius: number): ThirdBall {
    const most = turnFor(NEAR_LEAST, split, radius);
    const next =
        isCannon(third) && Math.abs(third.turn) > most ? { ...third, turn: Math.sign(third.turn) * most } : third;
    return next.fourth === undefined ? next : fourthTurned(next, split, next.fourth.turn, radius);
}
