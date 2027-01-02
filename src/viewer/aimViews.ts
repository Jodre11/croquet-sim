/** The aim's views, and the ways to look along the lawn in the large one (three stages design §3). */

export const AIM_VIEWS = { line: "Aim line", arrowhead: "Arrowhead", lawn: "Lawn" } as const;
export type AimView = keyof typeof AIM_VIEWS;

/**
 * How else than from close behind the balls the main view, along the lawn, may be had (the user, 2026-12-30): stood back,
 * of the target a little larger, or straight down on the balls. Looking ahead lasts until the balls or the aim are moved
 * in any way but by a small turn.
 */
export const LOOKS = {
    back: { says: "Stand back", tells: "See the balls and the target in one line" },
    ahead: { says: "Look ahead", tells: "See the target a little larger" },
    down: { says: "Look down", tells: "See the balls from above, close up" },
} as const;
export type Look = keyof typeof LOOKS;

/** Whether the player is stood back, only to look: no ball is moved then, nor the aim (the user, 2026-12-30). */
export const onlyLooking = (look: Look | null, enlarged: AimView): boolean => look === "back" && enlarged !== "lawn";
