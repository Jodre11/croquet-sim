/**
 * Cannons and the bombard: croquet strokes with a third ball. These are only the set-up's start values, from Allen
 * Parker's articles; sources and measurements: docs/superpowers/specs/2026-12-27-cannons-bombards-design.md.
 */
import type { World } from "../engine/types";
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

/** The bombard: a straight drive whose croqueted ball meets another 3 m on. */
export function bombardStart(world: World): ShotStart {
    return {
        plan: textBook("drive"),
        extras: { third: { apart: 3, turn: 0 } },
        power: canonicalPower("drive", world),
    };
}
