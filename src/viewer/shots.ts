/**
 * The shots: every stroke type at its text book; the cannons, croquet strokes with a third ball; and the jump, hammer
 * and glancing shot, single-ball strokes set up so. The rest only lay out the lawn, for a rush or a roquet is what the
 * balls do and no shot of its own (the user, 2026-12-31). A shot's name is only where the set-up starts from (three
 * stages design §2).
 */
import {
    AC_FIRST,
    GC_FIRST,
    GC_START,
    MAP_TYPES,
    angledHoopStart,
    bombardStart,
    canonicalPower,
    cornerCannonPlace,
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
    waferPlace,
    waferStart,
    type CourtPoint,
    type MapPlan,
    type MapType,
    type Place,
} from "../lab/index";
import type { ShotStart } from "../lab/jump";
import type { StrokeExtras } from "../lab/play";
import { changeStep, ownShot, type Aim, type OwnShot, type Stroke } from "../lab/setUp";
import { HAMPERS_WITHIN } from "../lab/goal";
import { ballsOf, type Balls } from "./balls";
import { HOLD_NAMES } from "./defaults";

/** One shot to start from: the stroke type played, and the inputs a pick sets on a lawn of speed `lawn` (s). */
export interface Shot {
    readonly id: string;
    readonly name: string;
    readonly type: MapType;
    /** What the lawn it lays out is called; absent, it lays out none of its own. */
    readonly position?: string;
    /** Where the lawn it lays out is, given its split (rad), if anywhere in particular. */
    readonly place?: (split: number) => Place;
    /** Where the four balls lie on it before those in the stroke are put there; absent, as an association match starts. */
    readonly lies?: readonly CourtPoint[];
    /** The shot it is played as, by id, where only its lawn is its own; absent, it is a shot to choose. */
    readonly plays?: string;
    /** The balls it is played with; absent, any its type is. */
    readonly balls?: Balls;
    /** Whether it is for a hoop or the peg too near for a swing. */
    readonly hampered?: boolean;
    start(lawn: number): { readonly plan: MapPlan; readonly extras: StrokeExtras; readonly power: number };
}

/** The lawns the plain strokes lay out. */
const PLAIN: Partial<Record<MapType, string>> = { drive: "two balls touching", "single-ball": "start of an AC match" };

export const SHOTS: readonly Shot[] = [
    ...MAP_TYPES.map((type) => ({
        id: type,
        name: HOLD_NAMES[type],
        type,
        ...(PLAIN[type] === undefined ? {} : { position: PLAIN[type] }),
        ...(type === "single-ball" ? { place: () => AC_FIRST } : {}),
        start: (lawn: number) => ({ plan: textBook(type), extras: {}, power: canonicalPower(type, openWorld(lawn)) }),
    })),
    {
        id: "gc-start",
        name: "single ball",
        type: "single-ball",
        position: "start of a GC match",
        place: () => GC_FIRST,
        lies: GC_START,
        plays: "single-ball",
        start: (lawn) => shotOf("single-ball").start(lawn),
    },
    {
        id: "wafer",
        name: "wafer cannon",
        type: "drive",
        position: "wafer cannon for hoop 4",
        place: waferPlace,
        balls: "cannon",
        start: (lawn) => waferStart(openWorld(lawn)),
    },
    {
        id: "corner-cannon",
        name: "corner cannon",
        type: "drive",
        position: "corner cannon for hoop 1",
        place: cornerCannonPlace,
        balls: "cannon",
        start: (lawn) => cornerCannonStart(openWorld(lawn)),
    },
    {
        id: "bombard",
        name: "bombard",
        type: "drive",
        position: "bombard",
        plays: "drive",
        start: (lawn) => bombardStart(openWorld(lawn)),
    },
    {
        id: "topspin",
        name: "single ball with top",
        type: "single-ball",
        // No choice of its own: it is the single ball with the feet set back (the user, 2026-12-31).
        plays: "single-ball",
        start: (lawn) => topspinStart(openWorld(lawn)),
    },
    { id: "jump", name: "jump shot", type: "single-ball", start: () => jumpStart() },
    { id: "hammer", name: "hammer shot", type: "single-ball", start: () => hammerStart() },
    {
        id: "rush",
        name: "rush",
        type: "single-ball",
        position: "rush",
        plays: "single-ball",
        start: () => rushStart(),
    },
    {
        id: "roquet",
        name: "roquet",
        type: "single-ball",
        position: "roquet",
        plays: "single-ball",
        start: () => roquetStart(),
    },
    {
        id: "hoop",
        name: "hoop from 2 m, with top",
        type: "single-ball",
        position: "hoop from 2 m",
        plays: "single-ball",
        start: (lawn) => hoopStart(openWorld(lawn)),
    },
    {
        id: "angled-hoop",
        name: "angled hoop",
        type: "single-ball",
        position: "angled hoop",
        plays: "single-ball",
        start: (lawn) => angledHoopStart(openWorld(lawn)),
    },
    {
        id: "glance",
        name: "glancing shot",
        type: "single-ball",
        position: "hoop 15 cm on",
        hampered: true,
        start: () => glanceStart(),
    },
    {
        id: "peel",
        name: "straight peel",
        type: "drive",
        position: "straight peel",
        plays: "drive",
        start: (lawn) => peelStart(openWorld(lawn)),
    },
    {
        id: "peg",
        name: "hitting the peg",
        type: "single-ball",
        position: "peg from 5 m",
        plays: "single-ball",
        start: (lawn) => pegStart(openWorld(lawn)),
    },
];

/** The shot the app opens on: the first of an association match. */
export const FIRST = shotOf("single-ball");

/** The shots that lay out a lawn, the starts of a match shown first. */
const STARTS: readonly Shot[] = [FIRST, shotOf("gc-start")];
export const POSITIONS = [...STARTS, ...SHOTS.filter((s) => !STARTS.includes(s))].filter(
    (s): s is Shot & { readonly position: string } => s.position !== undefined,
);

/** Whether `shot` can be played with `aim`'s balls. */
export const playable = (shot: Shot, aim: Aim): boolean =>
    shot.balls === undefined
        ? (shot.type === "single-ball") === (aim.type === "single-ball")
        : shot.balls === ballsOf(aim);

/** The shots to choose from on `aim`'s lawn, the one `chosen` among them while it can be played. */
export const shotsOn = (aim: Aim, chosen: Shot): readonly Shot[] =>
    SHOTS.filter(
        (s) =>
            s.plays === undefined &&
            playable(s, aim) &&
            (s === chosen || s.hampered !== true || (aim.goal?.ahead ?? Infinity) < HAMPERS_WITHIN),
    );

/** The shot usually played with `aim`'s balls. */
export function usualShot(aim: Aim): Shot {
    return shotOf(aim.type === "single-ball" ? "single-ball" : "drive");
}

/** `shot`'s start on a lawn of speed `lawn` (s) laid out as `aim` has it: only the stroke is the shot's own. */
export function startOn(shot: Shot, aim: Aim, lawn: number): ShotStart {
    const { plan, extras, power } = shot.start(lawn);
    const { rush: _, third: __, goal: ___, ...stroke } = extras;
    const { split, rush, third, goal } = aim;
    return {
        plan: { ...plan, split },
        extras: {
            ...stroke,
            ...(rush === undefined ? {} : { rush }),
            ...(third === undefined ? {} : { third }),
            ...(goal === undefined ? {} : { goal }),
        },
        power,
    };
}

/** The shot whose id is `id`; throws an Error where there is none. */
export function shotOf(id: string): Shot {
    const shot = SHOTS.find((s) => s.id === id);
    if (shot === undefined) {
        throw new Error(`no shot ${id}`);
    }
    return shot;
}

/**
 * What `layout` starts with on a lawn of speed `lawn` (s): the shot played there, at its usual set-up, and the stroke,
 * which has the layout's own strength and feet.
 */
export function laidOut(
    layout: Shot,
    lawn: number,
): { readonly shot: Shot; readonly own: OwnShot; readonly stroke: Stroke } {
    const shot = shotOf(layout.plays ?? layout.id);
    const start = ownShot(layout.type, layout.start(lawn));
    if (shot === layout) {
        return { shot, own: start, stroke: start };
    }
    const own = ownShot(shot.type, startOn(shot, start.aim, lawn));
    const { setUp, swing } = start.feet === own.feet ? own : changeStep(own, own, "feet", start.feet - own.feet);
    return { shot, own, stroke: { setUp, swing: { ...swing, power: start.swing.power } } };
}
