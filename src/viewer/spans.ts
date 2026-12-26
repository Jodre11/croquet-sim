/**
 * The inputs' spans (side-on viewer spec §2): each input continuous within the span the map graded for the hold, its
 * grid values as ticks; beyond the span the band is unknown and the control stops there.
 */
import { DEFAULT_JAB, defaultProfile } from "../engine/swing/profile";
import { canonicalUp } from "../lab/canonical";
import { CUT_MOST, RUSH_LEAST, type MapPlan, type MapType } from "../lab/index";
import type { BandTable } from "../lab/judge";
import { AWAY_BODY, type StrokeExtras } from "../lab/play";

/** The tuned inputs (spec §2): lean, feet, push length, after contact, push window. */
export const INPUTS = ["lean", "feet", "handReach", "drive", "window"] as const;
export type Input = (typeof INPUTS)[number];

/** One input's span: its least and most graded values, and every graded value as a tick. */
export interface Span {
    readonly least: number;
    readonly most: number;
    readonly ticks: readonly number[];
}

/** Each input's span over `table`'s graded values (spec §2). */
export function inputSpans(table: BandTable): Readonly<Record<Input, Span>> {
    const spanOf = (input: Input): Span => {
        const axis = table.axes[input];
        const ticks = axis.values.filter((_, i) => axis.graded[i]);
        return { least: Math.min(...ticks), most: Math.max(...ticks), ticks };
    };
    return Object.fromEntries(INPUTS.map((input) => [input, spanOf(input)])) as Record<Input, Span>;
}

/** `value` kept within `span`. */
export function clampTo(span: Span, value: number): number {
    return Math.min(span.most, Math.max(span.least, value));
}

/** The lean's playable most (rad): forward of every roll the map grades (hands-from-lean design §5.1). */
export const LEAN_MOST = Math.PI / 4;

/** The furthest on from the ball (m) a striker facing away stands, as the filmed hammer shots show. */
const AWAY_FEET = 0.55;

/**
 * The playable span (design §5.1): continuous over every shot type, the picked type's graded values as ticks. A striker
 * facing away (`extras`' `away`) may lean the mallet further and stand further on.
 */
export function playableSpans(
    tables: readonly BandTable[],
    picked: BandTable,
    extras: StrokeExtras = {},
): Readonly<Record<Input, Span>> {
    const own = inputSpans(picked);
    const every = (input: Input): number[] => tables.flatMap((t) => [...t.axes[input].values]);
    const span = (input: Input, least: number, most: number): Span => ({ least, most, ticks: own[input].ticks });
    // Feet and push length: the least to the most value any type's table tried.
    const swept = (input: Input): Span => span(input, Math.min(...every(input)), Math.max(...every(input)));
    const away = extras.away === true;
    const feet = swept("feet");
    return {
        lean: span("lean", Math.min(...every("lean")), away ? AWAY_BODY.leanLimit : LEAN_MOST),
        feet: away ? { ...feet, most: Math.max(feet.most, AWAY_FEET) } : feet,
        handReach: swept("handReach"),
        drive: span("drive", -1, 1),
        window: span("window", 0.001, 0.1),
    };
}

/**
 * The extras' playable spans (design §5.1): each hand's grip tension, the follow-through (s), the jab (m) and how far
 * above the face's centre the ball is met (m).
 */
export const EXTRA_SPANS = {
    gripTension: { least: 0.05, most: 1, step: 0.05 },
    bottomGrip: { least: 0.05, most: 1, step: 0.05 },
    followThrough: { least: 0, most: 0.3, step: 0.01 },
    jab: { least: 0, most: 0.02, step: 0.0005 },
    up: { least: -0.025, most: 0.025, step: 0.0005 },
} as const;

/** A rush's playable spans: how far ahead the other ball lies (m), and the cut (rad). */
export const RUSH_SPANS = {
    ahead: { least: RUSH_LEAST, most: 10, step: 0.01 },
    cut: { least: -CUT_MOST, most: CUT_MOST, step: Math.PI / 180 },
} as const;

/** The extras the viewer moves, each at its value. */
export type ExtraValues = Readonly<Record<keyof typeof EXTRA_SPANS, number>>;

/** `type`'s defaults for the extras: its stance's grip tensions, its shape's follow-through, its jab and its contact. */
export function extraDefaults(type: MapType): ExtraValues {
    const stance = defaultProfile.stance[type];
    return {
        gripTension: stance.gripTension,
        bottomGrip: stance.bottomGrip,
        followThrough: defaultProfile.shape[type].followThrough,
        jab: DEFAULT_JAB[type] ?? 0,
        up: canonicalUp(type),
    };
}

/** `plan` with each input clamped within `spans` (not snapped to their ticks). */
export function clampPlan(spans: Readonly<Record<Input, Span>>, plan: MapPlan): MapPlan {
    return { ...plan, ...Object.fromEntries(INPUTS.map((input) => [input, clampTo(spans[input], plan[input])])) };
}

/**
 * Whether `plan` with `extras` lies off `table`'s grid (design §5.1): an input beyond the type's graded span, or an
 * extra moved from `defaults`. Off the grid the record has no band and no power for the set-up.
 */
export function offGrid(table: BandTable, plan: MapPlan, extras: StrokeExtras, defaults: ExtraValues): boolean {
    const spans = inputSpans(table);
    const outside = INPUTS.some((input) => clampTo(spans[input], plan[input]) !== plan[input]);
    const moved = (Object.keys(defaults) as (keyof ExtraValues)[]).some(
        (key) => extras[key] !== undefined && extras[key] !== defaults[key],
    );
    return outside || moved;
}

/** Whether `a` and `b` play the same extras, each absent one read as its default in `defaults`, an absent stance or rush as none. */
export function sameExtras(a: StrokeExtras, b: StrokeExtras, defaults: ExtraValues): boolean {
    return (
        (a.away ?? false) === (b.away ?? false) &&
        (a.jump ?? false) === (b.jump ?? false) &&
        a.rush?.ahead === b.rush?.ahead &&
        a.rush?.cut === b.rush?.cut &&
        (Object.keys(defaults) as (keyof ExtraValues)[]).every(
            (key) => (a[key] ?? defaults[key]) === (b[key] ?? defaults[key]),
        )
    );
}
