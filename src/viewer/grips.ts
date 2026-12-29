/**
 * The player's grip (the user, 2026-12-29): a setting of the whole game, as the mallet's dimensions are, and not of one
 * shot. It is only drawn: where the hands are is the set-up's. The three are as Oxford Croquet's coaching notes have them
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

const KEY = "croquet-sim.grip";

/** The grip last chosen on this device; the standard one where none was, or none can be read. */
export function savedGrip(): Grip {
    try {
        const saved = localStorage.getItem(KEY);
        return saved !== null && Object.hasOwn(GRIPS, saved) ? (saved as Grip) : "standard";
    } catch {
        return "standard";
    }
}

export function saveGrip(grip: Grip): void {
    try {
        localStorage.setItem(KEY, grip);
    } catch {
        // The browser keeps nothing: it holds until the page is left.
    }
}
