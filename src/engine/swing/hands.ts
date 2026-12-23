/**
 * Where the hands hold the shaft, by the mallet's lean and the shot's power (hands-from-lean design §2). Its own
 * module, with FIST, so that buildContact can read the law without importing the profile, which itself imports
 * buildContact.
 */

import type { StrokeType } from "./types";

const DEG = Math.PI / 180;

/**
 * Each type's default fist (design §2): the pass roll's bottom hand "fisted, lower, touching the brass ring" (the
 * user's account, 2026-11-12); every other type open. A shot's `stroke.fist` replaces it.
 */
export const FIST: Readonly<Record<StrokeType, boolean>> = {
    "single-ball": false,
    drive: false,
    "stop-ac": false,
    "stop-gc": false,
    "half-roll": false,
    "full-roll": false,
    "pass-roll": true,
};

/**
 * A hand's breadth (m): the men's 50th percentile, 3.46 in, of the 2012 US Army anthropometric survey (ANSUR II,
 * Gordon et al. 2014) as the NCSU Ergonomics Center tabulates it (reference/sources/README.md, P2b.2b.2c.3a; user
 * ruling 2026-10-28). It is the breadth across the palm, read here as the span one hand takes on the shaft: an
 * assumption.
 */
export const HAND_BREADTH = 3.46 * 0.0254;

/** The brass ring's height above the socket (m): a placeholder (user ruling 2026-11-12, "Use estimates"). */
export const RING_HEIGHT = 0.025;

/** A finger's reach (m), the full roll's bottom hand above the ring: a placeholder (user ruling 2026-11-12). */
export const FINGER_REACH = 0.075;

/**
 * The shaft above the top of the handle (m): the sourced 36 in shaft less the handle's top, 0.805 m from the socket
 * (profile.ts's header), so every shaft keeps the reference mallet's cap.
 */
export const HANDLE_CAP = 0.9144 - 0.805;

/** The drive's lean, at and behind which the drive's hands hold (Gugan 4 Table 6's presets). */
const DRIVE_LEAN = 0;
/** The leans between which the half roll's hands hold: C3H's and C10H's (Gugan 4 Table 6). */
const HALF_ROLL_LEAN = [23.5 * DEG, 25 * DEG] as const;
/** The lean at and beyond which the full roll's hands hold: C3F's, the least of the four filmed (Gugan 4 Table 6). */
const FULL_ROLL_LEAN = 29 * DEG;

/**
 * The half roll's bottom hand, a share of the shaft from the socket: the filmed C3H's and C10H's, 0.56 and 0.58 (Series
 * C's hands record, 2026-12-23; user ruling 2026-12-23, over 2026-11-23's halfway between the top hand and the head).
 */
export const HALF_ROLL_BOTTOM = 0.57;

/**
 * The full and pass rolls' top hand, a share of the shaft from the socket: `still` at no power, `climb` more per unit
 * of power, and `fist` less with the fist. Least squares over the seven filmed full and pass rolls, each within 0.024
 * (Series C's hands record; user ruling 2026-12-23).
 */
export const ROLL_TOP = { still: 0.505, climb: 0.098, fist: 0.055 } as const;

/** The hands' positions along the shaft (m from the socket). */
export interface HandsOnShaft {
    readonly top: number;
    readonly bottom: number;
}

/**
 * The path between two anchors, u on [0, 1] to [0, 1]: linear, a placeholder (design §2 assumption 3). The only
 * place that path is shaped, so a measured or ruled curve replaces it without touching the anchors.
 */
export function blend(u: number): number {
    return u;
}

/** u's fraction of the way from `from` to `to`, clamped to [0, 1], blended. */
function along(lean: number, from: number, to: number): number {
    return blend(Math.min(1, Math.max(0, (lean - from) / (to - from))));
}

/**
 * The hands' law (design §2, amended 2026-12-23): piecewise in the lean between the drive (≤ 0°), the half roll (23.5°
 * to 25°) and the full roll (≥ 29°), held flat outside them. Only the bottom hand moves up to the half roll; from there
 * each hand moves linearly to the full roll's, whose top hand climbs with the shot's `power` (powerOf). `fist` lowers
 * both hands, at any lean.
 */
export function handsForLean(
    lean: number,
    mallet: { readonly shaftLength: number },
    shot: { readonly fist: boolean; readonly power: number },
): HandsOnShaft {
    const shaft = mallet.shaftLength;
    const handle = shaft - HANDLE_CAP;
    const half = HALF_ROLL_BOTTOM * shaft;
    const finger = RING_HEIGHT + FINGER_REACH + HAND_BREADTH / 2;
    const drop = fistDrop(mallet, shot.fist);
    const [halfFrom, halfTo] = HALF_ROLL_LEAN;
    if (lean <= halfTo) {
        const driveBottom = handle - HAND_BREADTH;
        const bottom = driveBottom + along(lean, DRIVE_LEAN, halfFrom) * (half - driveBottom);
        return { top: handle - drop.top, bottom: bottom - drop.bottom };
    }
    const u = along(lean, halfTo, FULL_ROLL_LEAN);
    const rollTop = Math.min(handle, (ROLL_TOP.still + ROLL_TOP.climb * shot.power) * shaft);
    const bottom = half + u * (finger - half);
    const top = handle + u * (rollTop - handle);
    return { top: top - drop.top, bottom: bottom - drop.bottom };
}

/** How far the fist lowers each hand (m), 0 without it: the bottom by a finger's reach, the top as filmed. */
export function fistDrop(mallet: { readonly shaftLength: number }, fist: boolean): HandsOnShaft {
    return fist ? { top: ROLL_TOP.fist * mallet.shaftLength, bottom: FINGER_REACH } : { top: 0, bottom: 0 };
}

/**
 * A shot's power (the push map's, decision 1): its backswing as a share of the head's highest rise, plus its intensity;
 * 1 is the full backswing by gravity alone and 2 the player's most.
 */
export function powerOf(
    stroke: { readonly backswing: number; readonly intensity?: number },
    body: { readonly headRiseLimit: number },
): number {
    return stroke.backswing / body.headRiseLimit + (stroke.intensity ?? 0);
}
