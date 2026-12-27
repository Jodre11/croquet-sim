/**
 * Shots at a hoop or the peg. These are only the set-up's start values: what the balls do there is the engine's.
 * Sources and measurements: docs/superpowers/specs/2026-12-27-hoop-peg-design.md.
 */
import type { World } from "../engine/types";
import { clearing, type Goal } from "./goal";
import type { ShotStart } from "./jump";
import { canonicalPower, textBook } from "./play";
import { topspinStart } from "./topspin";

const DEG = Math.PI / 180;

const straight = (kind: Goal["kind"], ahead: number): Goal => ({ kind, ahead, across: 0, turn: 0 });

/** A straight hoop from 2 m, the ball hit with top: the user's distance. */
export function hoopStart(world: World): ShotStart {
    const { plan, extras, power } = topspinStart(world);
    return { plan, extras: { ...extras, goal: straight("hoop", 2) }, power };
}

/** A hoop 30° off straight from a yard, aimed to "just miss the near wire" (Oxford University Croquet Club). */
export function angledHoopStart(world: World): ShotStart {
    const goal = clearing({ ...straight("hoop", 0.9144), turn: 30 * DEG }, 0.001, world.ball.radius);
    return { plan: textBook("single-ball"), extras: { goal }, power: canonicalPower("single-ball", world) };
}

/** A straight peel: a drive sending the croqueted ball through a hoop half a metre on. */
export function peelStart(world: World): ShotStart {
    return { plan: textBook("drive"), extras: { goal: straight("hoop", 0.5) }, power: canonicalPower("drive", world) };
}

/** The peg, hit from 5 m. */
export function pegStart(world: World): ShotStart {
    return {
        plan: textBook("single-ball"),
        extras: { goal: straight("peg", 5) },
        power: canonicalPower("single-ball", world),
    };
}
