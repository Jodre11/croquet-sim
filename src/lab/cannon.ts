/**
 * Cannons and the bombard: croquet strokes with a third ball. These are only the set-up's start values, from Allen
 * Parker's articles; sources and measurements: docs/superpowers/specs/2026-12-27-cannons-bombards-design.md.
 */
import type { World } from "../engine/types";
import { croquetGapAt } from "./canonical";
import { COURT, YARD, bearingOf, type CourtPoint, type Place } from "./court";
import type { ShotStart } from "./jump";
import { canonicalPower, textBook } from "./play";
import { TOUCHING, turnFor } from "./third";

const DEG = Math.PI / 180;

/** The wafer cannon's gap (m) between the striker's ball and the third: a sixteenth of an inch. */
export const WAFER = 0.0254 / 16;

/**
 * The wafer cannon: the third ball a hair ahead of the striker's and rushed along the aim, the croqueted ball beside
 * them; played harder than a rush, for both balls move.
 */
export function waferStart(world: World): ShotStart {
    const { radius } = world.ball;
    // The third ball is dead ahead where the triangle's angle at the striker's ball is the split.
    const split = Math.acos((2 * radius + WAFER) / (2 * (2 * radius + TOUCHING)));
    const third = { apart: TOUCHING, turn: -turnFor(WAFER, split, radius) };
    return { plan: { ...textBook("drive"), split }, extras: { third }, power: 1.5 };
}

/**
 * The corner cannon for hoop 1: the third ball square to the line of the first two, the aim between the third ball's
 * hoop and the croqueted ball's, hard enough to send the croqueted ball to hoop 2.
 */
export function cornerCannonStart(world: World): ShotStart {
    return {
        plan: { ...textBook("drive"), split: 25 * DEG },
        extras: { third: { apart: TOUCHING, turn: -90 * DEG } },
        power: 1.75 * canonicalPower("drive", world),
    };
}

/** The spot of corner 1, the south-west, a yard in from both boundaries: where a cannon's croqueted ball lies. */
const SPOT: CourtPoint = { x: YARD, y: YARD };

/** The bearing (rad) from the corner spot to the point `east` and `north` (m) of the middle of hoop `id`. */
function fromSpot(id: string, east: number, north: number): number {
    const hoop = COURT.hoops.find((h) => h.id === id);
    if (hoop === undefined) {
        throw new Error(`no hoop ${id}`);
    }
    return bearingOf(Math.atan2(hoop.centre.x + east - SPOT.x, hoop.centre.y + north - SPOT.y));
}

/** Where the striker's ball lies with the croqueted on the corner spot, aimed at `bearing` at split `split` (rad). */
function inCorner(bearing: number, split: number): Place {
    const off = 2 * COURT.ball.radius + croquetGapAt(split);
    const line = bearing - split;
    return { x: SPOT.x - off * Math.sin(line), y: SPOT.y - off * Math.cos(line), bearing };
}

/** The corner cannon's place: the line of the first two balls a yard and a half left of hoop 2, as Parker points it. */
export const cornerCannonPlace = (split: number): Place =>
    inCorner(bearingOf(fromSpot("2", -1.5 * YARD, 0) + split), split);

/** The wafer cannon's place: the third ball rushed across the court to a yard before hoop 4. */
export const waferPlace = (split: number): Place => inCorner(fromSpot("4", 0, -YARD), split);

/** The bombard: a straight drive whose croqueted ball meets another 3 m on. */
export function bombardStart(world: World): ShotStart {
    return {
        plan: textBook("drive"),
        extras: { third: { apart: 3, turn: 0 } },
        power: canonicalPower("drive", world),
    };
}
