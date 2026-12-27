/** The balls a stroke is played with, the aim's first choice (set-up chain design §2). */
import type { Aim } from "../lab/setUp";
import { rushStart } from "../lab/index";

/** The choices, each with its name. */
export const BALLS = {
    croquet: "Croquet stroke: two balls touching",
    single: "One ball",
    rush: "One ball at another",
} as const;
export type Balls = keyof typeof BALLS;

/** The balls `aim` is played with. */
export function ballsOf(aim: Aim): Balls {
    return aim.type !== "single-ball" ? "croquet" : aim.rush === undefined ? "single" : "rush";
}

/**
 * `aim` with `balls` in place of its own. The swing's settings are all given, so the stroke type says only whether it is
 * a croquet stroke.
 */
export function withBalls(aim: Aim, balls: Balls): Aim {
    if (balls === ballsOf(aim)) {
        return aim;
    }
    const { rush: _, ...rest } = aim;
    if (balls === "croquet") {
        return { ...rest, type: "drive" };
    }
    const rush = balls === "rush" ? rushStart().extras.rush : undefined;
    return { ...rest, type: "single-ball", split: 0, ...(rush === undefined ? {} : { rush }) };
}
