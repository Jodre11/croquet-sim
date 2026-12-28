/**
 * Where a croquet stroke's third ball lies: touching the croqueted ball for a cannon, or apart on the lawn for a
 * bombard. Nothing about what it does is scripted. Sources and measurements:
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
}

/** The gap (m) between a cannon's touching balls: the croquet stroke's own. */
export const TOUCHING = DEFAULT_CROQUET_GAP;

/** The nearest (m) a cannon's third ball is offered to the striker's, which it may not touch (Law 18.4.1). */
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

/** `third` at another split: a cannon's kept clear of the striker's ball. */
export function thirdAt(third: ThirdBall, split: number, radius: number): ThirdBall {
    const most = turnFor(NEAR_LEAST, split, radius);
    return isCannon(third) && Math.abs(third.turn) > most ? { ...third, turn: Math.sign(third.turn) * most } : third;
}
