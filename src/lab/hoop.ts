/**
 * Shots at a hoop or the peg. These are only the set-up's start values: what the balls do there is the engine's.
 * Sources and measurements: docs/superpowers/specs/2026-12-27-hoop-peg-design.md.
 */
import type { World } from "../engine/types";
import { clearing, type Goal } from "./goal";
import type { ShotStart } from "./jump";
import { canonicalPower, swingMakeOf, textBook } from "./play";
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

/**
 * A glancing shot at a hoop 15 cm on, too near for a swing: "the mallet is driven towards the ground and glances the
 * striker's ball. Sort of cutting it forwards" (the user). The mallet leans on and the hands dip as the ball is met, so
 * that it stops in the turf where the ball lay. The account gives no numbers: every one here is an assumption
 * (docs/superpowers/specs/2026-12-27-glancing-shot-design.md).
 */
export function glanceStart(): ShotStart {
    return {
        plan: { ...textBook("single-ball"), lean: 20 * DEG },
        extras: {
            goal: straight("hoop", 0.15),
            up: 0.012,
            jab: 0.006,
            dip: -0.005,
            make: { ...swingMakeOf("single-ball"), dipTime: 0.03 },
        },
        power: 0.3,
    };
}

/** The peg, hit from 5 m. */
export function pegStart(world: World): ShotStart {
    return {
        plan: textBook("single-ball"),
        extras: { goal: straight("peg", 5) },
        power: canonicalPower("single-ball", world),
    };
}
