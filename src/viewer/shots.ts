/**
 * The shot picker's shots: every stroke type at its text book; the cannons and the bombard, croquet strokes with a third
 * ball; the topspin shot, jump, hammer, rush and roquet, single-ball strokes set up so; and shots at a hoop or the peg.
 */
import {
    MAP_TYPES,
    angledHoopStart,
    bombardStart,
    canonicalPower,
    cornerCannonStart,
    glanceStart,
    hammerStart,
    hoopStart,
    jumpStart,
    openWorld,
    peelStart,
    pegStart,
    roquetStart,
    rushStart,
    textBook,
    topspinStart,
    waferStart,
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
    { id: "wafer", name: "wafer cannon", type: "drive", start: (lawn) => waferStart(openWorld(lawn)) },
    {
        id: "corner-cannon",
        name: "corner cannon for hoop 1",
        type: "drive",
        start: (lawn) => cornerCannonStart(openWorld(lawn)),
    },
    { id: "bombard", name: "bombard", type: "drive", start: (lawn) => bombardStart(openWorld(lawn)) },
    {
        id: "topspin",
        name: "single ball with top",
        type: "single-ball",
        start: (lawn) => topspinStart(openWorld(lawn)),
    },
    { id: "jump", name: "jump shot", type: "single-ball", start: () => jumpStart() },
    { id: "hammer", name: "hammer shot", type: "single-ball", start: () => hammerStart() },
    { id: "rush", name: "rush", type: "single-ball", start: () => rushStart() },
    { id: "roquet", name: "roquet", type: "single-ball", start: () => roquetStart() },
    { id: "hoop", name: "hoop from 2 m, with top", type: "single-ball", start: (lawn) => hoopStart(openWorld(lawn)) },
    {
        id: "angled-hoop",
        name: "angled hoop",
        type: "single-ball",
        start: (lawn) => angledHoopStart(openWorld(lawn)),
    },
    { id: "glance", name: "glancing shot at a hoop", type: "single-ball", start: () => glanceStart() },
    { id: "peel", name: "straight peel", type: "drive", start: (lawn) => peelStart(openWorld(lawn)) },
    { id: "peg", name: "hitting the peg", type: "single-ball", start: (lawn) => pegStart(openWorld(lawn)) },
];

/** The shot whose id is `id`; throws an Error where there is none. */
export function shotOf(id: string): Shot {
    const shot = SHOTS.find((s) => s.id === id);
    if (shot === undefined) {
        throw new Error(`no shot ${id}`);
    }
    return shot;
}
