/** The balls a stroke is played with, the aim's first choice (set-up chain design §2). */
import type { Aim } from "../lab/setUp";
import { TOUCHING, isCannon, rushStart, type ThirdBall } from "../lab/index";

/** The balls' colours, the striker's first. */
export const NAMES = ["blue", "red", "black", "yellow"] as const;

/** The choices, each with its name. */
export const BALLS = {
    croquet: "Croquet stroke: two balls touching",
    cannon: "Cannon: three or four balls touching",
    bombard: "Bombard: a croquet stroke at a third ball",
    single: "Single ball, clear of the others",
    rush: "One ball at another",
} as const;
export type Balls = keyof typeof BALLS;

/** Where the third ball starts when it is chosen: square to the first two, or 3 m on in line with them. */
const THIRD: Partial<Record<Balls, ThirdBall>> = {
    cannon: { apart: TOUCHING, turn: -Math.PI / 2 },
    bombard: { apart: 3, turn: 0 },
};

/** The balls `aim` is played with. */
export function ballsOf(aim: Aim): Balls {
    if (aim.type === "single-ball") {
        return aim.rush === undefined ? "single" : "rush";
    }
    return aim.third === undefined ? "croquet" : isCannon(aim.third) ? "cannon" : "bombard";
}

/**
 * `aim` with `balls` in place of its own. The swing's settings are all given, so the stroke type says only whether it is
 * a croquet stroke, and a croquet stroke keeps the one it had.
 */
export function withBalls(aim: Aim, balls: Balls): Aim {
    if (balls === ballsOf(aim)) {
        return aim;
    }
    const { rush: _, third: __, ...rest } = aim;
    if (balls === "single" || balls === "rush") {
        const rush = balls === "rush" ? rushStart().extras.rush : undefined;
        return { ...rest, type: "single-ball", split: 0, ...(rush === undefined ? {} : { rush }) };
    }
    const third = THIRD[balls];
    return {
        ...rest,
        type: aim.type === "single-ball" ? "drive" : aim.type,
        ...(third === undefined ? {} : { third }),
    };
}
