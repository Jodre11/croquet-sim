/**
 * The player's grip, which hand is on top (the user, 2026-12-29) and whether they stand astride the mallet or beside it
 * (the user, 2026-12-31): settings of the whole game, as the mallet's
 * dimensions are, and not of one shot. They are only drawn: where the hands and the toes are is the set-up's. The three grips are as
 * Oxford Croquet's coaching notes have them
 * (https://oxfordcroquet.org/coach/beginners/bcn1/, read 2026-12-29, SHA-256 3c578764…35bb25).
 */

/** How a hand holds the shaft: whether its knuckles point forward, the way the player faces, and its thumb up. */
export interface Hold {
    readonly forward: boolean;
    readonly thumbUp: boolean;
}

const OVER: Hold = { forward: true, thumbUp: true };
const UNDER: Hold = { forward: false, thumbUp: false };

export const GRIPS = {
    standard: {
        name: "Standard",
        note: "The top hand's knuckles point forward, the bottom hand's back.",
        top: OVER,
        bottom: UNDER,
    },
    solomon: { name: "Solomon", note: "The knuckles of both hands point forward.", top: OVER, bottom: OVER },
    irish: { name: "Irish", note: "The knuckles of both hands point back.", top: UNDER, bottom: UNDER },
} as const;
export type Grip = keyof typeof GRIPS;

/** Which hand is on top: the left, for most right-handed players. */
export const TOP_HANDS = {
    left: { name: "Left hand on top" },
    right: { name: "Right hand on top" },
} as const;
export type TopHand = keyof typeof TOP_HANDS;

/** Where the player stands to the mallet: it swings between the feet, or outside the leg on the bottom hand's side. */
export const STYLES = { centre: { name: "Centre" }, side: { name: "Side" } } as const;
export type Style = keyof typeof STYLES;

/** How the player holds a mallet, and stands to it. */
export interface Holding {
    readonly grip: Grip;
    readonly topHand: TopHand;
    readonly style: Style;
}

/** Where the player watches a full or a pass roll from: along the aim, or beside the balls (the user, 2026-12-31). */
const WATCHED = { along: true, beside: true } as const;
const WATCHED_KEY = "croquet-sim.rolls-watched";

const KEYS = { grip: "croquet-sim.grip", topHand: "croquet-sim.top-hand", style: "croquet-sim.style" } as const;

/** What is kept on this device under `key`; `usual` where that is none of `choices`, or none can be read. */
function saved<T extends string>(key: string, choices: Readonly<Record<T, unknown>>, usual: T): T {
    try {
        const value = localStorage.getItem(key);
        return value !== null && Object.hasOwn(choices, value) ? (value as T) : usual;
    } catch {
        return usual;
    }
}

/** How the player last chose to hold it on this device; the standard grip, the left hand on top, astride it, where none was. */
export const savedHolding = (): Holding => ({
    grip: saved(KEYS.grip, GRIPS, "standard"),
    topHand: saved(KEYS.topHand, TOP_HANDS, "left"),
    style: saved(KEYS.style, STYLES, "centre"),
});

export function saveHolding({ grip, topHand, style }: Holding): void {
    try {
        localStorage.setItem(KEYS.grip, grip);
        localStorage.setItem(KEYS.topHand, topHand);
        localStorage.setItem(KEYS.style, style);
    } catch {
        // The browser keeps nothing: it holds until the page is left.
    }
}

/** Whether the player last chose on this device to play rolls from beside the balls. */
export const savedBeside = (): boolean => saved<keyof typeof WATCHED>(WATCHED_KEY, WATCHED, "along") === "beside";

export function saveBeside(beside: boolean): void {
    try {
        localStorage.setItem(WATCHED_KEY, beside ? "beside" : "along");
    } catch {
        // As saveHolding.
    }
}
