/**
 * The power for a head speed (comparison mode plan, task 2): moved from scripts/table6.ts so the browser can find the
 * power that plays a filmed stroke's U.
 */
import { plannedSpeed } from "../engine/swing/buildContact";
import type { World } from "../engine/types";
import { mapSetup, textBook, type MapPlan, type MapType, type StrokeExtras } from "./play";

/** The power below `type`'s top whose planned head speed for `plan` is `U`, or null beyond the top. */
export function powerFor(
    type: MapType,
    U: number,
    world: World,
    plan: MapPlan = textBook(type),
    extras: StrokeExtras = {},
): number | null {
    const speed = (p: number): number => {
        try {
            return plannedSpeed(mapSetup(type, plan, p, {}, 0, extras), world);
        } catch {
            return Infinity;
        }
    };
    let lo = 0.01;
    let hi = 4;
    for (let i = 0; i < 50; i++) {
        const m = (lo + hi) / 2;
        if (Number.isFinite(speed(m))) lo = m;
        else hi = m;
    }
    if (speed(lo) < U) return null;
    hi = lo;
    lo = 0.01;
    for (let i = 0; i < 50; i++) {
        const m = (lo + hi) / 2;
        if (speed(m) < U) lo = m;
        else hi = m;
    }
    return (lo + hi) / 2;
}
