/** How far a small turn goes, and how it goes on while a button or key is held (the user, 2026-12-30). */

/** One small turn (rad): 0.02°, 1 cm to the side at 29 m, and a third of what a drag's least step is. */
export const FINE = (0.02 * Math.PI) / 180;

/** How long (ms) a press is held before it goes on turning, and how often it then turns. */
export const HOLD = 400;
export const REPEAT = 50;

/** After how many turns (1.5 s) a held press goes faster, and how much. */
const SLOW_TURNS = 24;
const FASTER = 5;

/** How far (rad) the next turn of a press goes once it has made `turns`. */
export const heldStep = (turns: number): number => (turns < SLOW_TURNS ? FINE : FASTER * FINE);
