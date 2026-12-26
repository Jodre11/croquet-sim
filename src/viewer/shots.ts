/** The shot picker's shots: every stroke type at its text book, and the jump and hammer, single-ball strokes set up so. */
import {
    MAP_TYPES,
    canonicalPower,
    hammerStart,
    jumpStart,
    openWorld,
    textBook,
    type MapPlan,
    type MapType,
} from "../lab/index";
import type { StrokeExtras } from "../lab/play";
import { HOLD_NAMES } from "./defaults";

/** One shot to start from: the stroke type played, and the inputs a pick sets on a lawn of speed `lawn` (s). */
export interface Shot {
    readonly id: string;
    readonly name: string;
    readonly type: MapType;
    start(lawn: number): { readonly plan: MapPlan; readonly extras: StrokeExtras; readonly power: number };
}

export const SHOTS: readonly Shot[] = [
    ...MAP_TYPES.map((type) => ({
        id: type,
        name: HOLD_NAMES[type],
        type,
        start: (lawn: number) => ({ plan: textBook(type), extras: {}, power: canonicalPower(type, openWorld(lawn)) }),
    })),
    { id: "jump", name: "jump shot", type: "single-ball", start: () => jumpStart() },
    { id: "hammer", name: "hammer shot", type: "single-ball", start: () => hammerStart() },
];

/** The shot whose id is `id`; throws an Error where there is none. */
export function shotOf(id: string): Shot {
    const shot = SHOTS.find((s) => s.id === id);
    if (shot === undefined) {
        throw new Error(`no shot ${id}`);
    }
    return shot;
}
