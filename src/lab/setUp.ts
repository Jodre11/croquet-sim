/**
 * The player's set-up as a chain (set-up chain design, 2026-12-26; the user's order): the top hand, the bottom hand, the
 * lean, the feet, the height the ball is met at, then the swing. Each step's usual value and span follow from the steps
 * before it, and changing one sets all after it back to their usual values. The usual lean and swing are the filmed
 * strokes', by where the hands are, so a stroke's name is a preset and nothing more; a named shot starts the chain with
 * its own habits: how far its values stand off those its hands usually give.
 */
import { faceHalfHeight } from "../engine/impact/shape";
import { dot } from "../engine/math/vec3";
import {
    contactPose,
    downswingInputOf,
    handsAheadFor,
    handsOf,
    headShapeOf,
    START_GAP,
    type StanceGeometry,
} from "../engine/swing/buildContact";
import { planDownswing } from "../engine/swing/downswing";
import { HAND_BREADTH, HANDLE_CAP, RING_HEIGHT, ROLL_TOP } from "../engine/swing/hands";
import { DEFAULT_JAB, DEFAULT_TIMING, defaultProfile } from "../engine/swing/profile";
import { canonicalUp } from "./canonical";
import { openWorld } from "./lawn";
import type { ShotStart } from "./jump";
import {
    AWAY_BODY,
    bodyBackswing,
    canonicalPower,
    mapSetup,
    swingMakeOf,
    textBook,
    type MapPlan,
    type MapType,
    type StrokeExtras,
} from "./play";

const DEG = Math.PI / 180;
const WORLD = openWorld(10);
const { mallet } = defaultProfile;
const SHAFT = mallet.shaftLength;
const GEOMETRY: StanceGeometry = {
    ballRadius: WORLD.ball.radius,
    headLength: mallet.headLength,
    faceHalfHeight: faceHalfHeight(headShapeOf(mallet.head)),
};

/** The set-up's steps, in the order the player settles them. */
export const SET_UP_STEPS = ["top", "bottom", "lean", "feet", "up"] as const;
export type SetUpStep = (typeof SET_UP_STEPS)[number];

/** A set-up: the hands (m from the socket), the lean (rad), the feet and the height the ball is met at (m). */
export interface SetUp {
    readonly top: number;
    readonly bottom: number;
    /** The mallet's lean where the feet stand as usual; the feet moved, the ball is met at another (metAt). */
    readonly lean: number;
    /** How far forward of the usual place the feet are: the ball so much nearer the player in the swing. */
    readonly feet: number;
    /** How far above the face's centre the ball is met. */
    readonly up: number;
}

/** The swing's settings (s, m, 1 or 1/s), each with the span the player may move it over. */
export const SWING_SPANS = {
    /** MapSample's power: the backswing, then past 1 the effort. */
    power: { least: 0.2, most: 2 },
    /** MapPlan's: the push or the brake after contact, its length, its time and its start, and the arc's share of it. */
    drive: { least: -1, most: 1 },
    handReach: { least: 0, most: 0.4 },
    window: { least: 0.001, most: 0.1 },
    onset: { least: -0.03, most: 0.03 },
    speedGain: { least: 0, most: 1 },
    /** StrokeExtras's: the grips, the follow-through and the jab. */
    gripTension: { least: 0.05, most: 1 },
    bottomGrip: { least: 0.05, most: 1 },
    followThrough: { least: 0, most: 0.3 },
    jab: { least: 0, most: 0.02 },
    dip: { least: -0.03, most: 0.03 },
    /** SwingMake's. */
    carry: { least: 0, most: 0.9 },
    handArc: { least: 0.5, most: 2 },
    leanHeld: { least: 0, most: 1 },
    handGain: { least: 0, most: 0.5 },
    holdOn: { least: 0.005, most: 0.1 },
    dipTime: { least: 0.005, most: 0.04 },
    stopping: { least: 0, most: 10 },
    /** The hold's firmness. */
    firmness: { least: 0, most: 1 },
} as const;
export type SwingSetting = keyof typeof SWING_SPANS;
export const SWING_SETTINGS = Object.keys(SWING_SPANS) as SwingSetting[];

/** A swing: every setting at its value. */
export type Swing = Readonly<Record<SwingSetting, number>>;

/** What is settled before the set-up: the balls, the line, and whether the striker faces it. */
export type Aim = Pick<StrokeExtras, "away" | "jump" | "rush" | "third" | "goal"> & {
    readonly type: MapType;
    readonly split: number;
};

/**
 * A named shot as the chain starts from it: the aim, the set-up, where the player stands (m ahead of the ball) and the
 * swing.
 */
export interface OwnShot {
    readonly aim: Aim;
    readonly setUp: SetUp;
    readonly feet: number;
    readonly swing: Swing;
}

/** The set-up and the swing as the player has them. */
export interface Stroke {
    readonly setUp: SetUp;
    readonly swing: Swing;
}

/** One step's playable span and its usual value, given the steps before it. */
export interface StepSpan {
    readonly least: number;
    readonly most: number;
    readonly usual: number;
}

/** The highest the top hand goes: the top of the handle. */
export const TOP_MOST = SHAFT - HANDLE_CAP;
/** The lowest it goes: the filmed rolls' fit at no power, with the fist (hands.ts's ROLL_TOP). */
export const TOP_LEAST = (ROLL_TOP.still - ROLL_TOP.fist) * SHAFT;
/** The lowest the bottom hand goes: on the brass ring. Lower would touch the head, a fault (Law 29.1.1). */
export const BOTTOM_LEAST = RING_HEIGHT + HAND_BREADTH / 2;

/** How far behind and ahead of the hands' usual lean the mallet may lean (rad): assumptions, spanning every filmed shot. */
const LEAN_BEHIND = 25 * DEG;
const LEAN_AHEAD = 20 * DEG;
/** The leans (rad) at which a ball may be met, whatever the hands. */
const LEAN_LEAST = -10 * DEG;
const LEAN_MOST = 45 * DEG;
/** How far off the face's centre (m) the ball may be met: just inside the flat of the face. */
export const UP_MOST = 0.025;
/** The furthest (m) the feet are offered off their usual place, and the spacing at which their span is sought. */
const FEET_MOST = 0.45;
const FEET_STEP = 0.005;

/** `value` kept in [`least`, `most`]. */
const within = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

/** How far down the bottom hand is (0 to 1), from touching the top hand to the lowest it goes. */
function shareOf(top: number, bottom: number): number {
    const together = top - HAND_BREADTH;
    return (together - bottom) / (together - BOTTOM_LEAST);
}

/**
 * `start` of `type` with every value it leaves to its type given: the hands where they stand at its power, which is
 * then the one that takes those hands as high, for the rolls' top hand otherwise climbs with it.
 */
export function ownShot(type: MapType, start: ShotStart): OwnShot {
    const { plan, extras, power } = start;
    const { away, jump, rush, third, goal } = extras;
    const setup = mapSetup(type, plan, power, {}, 0, extras);
    const { top, bottom, gripTension, bottomGrip } = handsOf(setup);
    const aim: Aim = {
        type,
        split: plan.split,
        ...(away === undefined ? {} : { away }),
        ...(jump === undefined ? {} : { jump }),
        ...(rush === undefined ? {} : { rush }),
        ...(third === undefined ? {} : { third }),
        ...(goal === undefined ? {} : { goal }),
    };
    const setUp: SetUp = { top, bottom, lean: plan.lean, feet: 0, up: extras.up ?? canonicalUp(type) };
    const { drive, handReach, window, onset, speedGain } = plan;
    const swing: Swing = {
        power,
        drive,
        handReach,
        window,
        onset,
        speedGain,
        gripTension,
        bottomGrip,
        followThrough: extras.followThrough ?? defaultProfile.shape[type].followThrough,
        jab: extras.jab ?? DEFAULT_JAB[type] ?? 0,
        dip: extras.dip ?? DEFAULT_TIMING[type].dip,
        ...(extras.make ?? swingMakeOf(type)),
        firmness: defaultProfile.shape[type].holdFirmness,
    };
    const was = bodyBackswing(setup, WORLD);
    const held = played(aim, { lean: plan.lean, feet: plan.feet }, setUp, swing);
    const is = bodyBackswing(mapSetup(type, held.plan, power, {}, 0, held.extras), WORLD);
    return {
        aim,
        setUp,
        feet: plan.feet,
        swing: power <= 1 && was !== is ? { ...swing, power: (power * was) / is } : swing,
    };
}

/** A stroke as the lab plays it (playFrames, mapSetup). */
export interface Played {
    readonly type: MapType;
    readonly plan: MapPlan;
    readonly extras: StrokeExtras;
    readonly power: number;
    readonly firmness: number;
}

/** `setUp` and `swing` on `aim` as the lab plays them, the ball met at `at`'s lean with the feet there. */
function played(aim: Aim, at: Pick<MapPlan, "lean" | "feet">, setUp: SetUp, swing: Swing): Played {
    const { type, split, ...faced } = aim;
    const { top, bottom, up } = setUp;
    const { power, firmness, drive, handReach, window, onset, speedGain } = swing;
    const { gripTension, bottomGrip, followThrough, jab, dip } = swing;
    const { carry, handArc, leanHeld, handGain, holdOn, dipTime, stopping } = swing;
    return {
        type,
        plan: { ...at, drive, handReach, window, onset, split, speedGain },
        extras: {
            top,
            bottom,
            gripTension,
            bottomGrip,
            followThrough,
            jab,
            dip,
            up,
            ...faced,
            make: { carry, handArc, leanHeld, handGain, holdOn, dipTime, stopping },
        },
        power,
        firmness,
    };
}

/** The strokes whose hands, lean and swing are known from film, and the usual ones between them. */
const ANCHORS = (["drive", "half-roll", "full-roll", "pass-roll"] as const).map((type) => {
    const { setUp, swing } = ownShot(type, { plan: textBook(type), extras: {}, power: canonicalPower(type, WORLD) });
    return { share: shareOf(setUp.top, setUp.bottom), lean: setUp.lean, swing };
});

/** How far down the half roll's bottom hand is (shareOf). */
const HALF_ROLL_SHARE = (ANCHORS[1] as (typeof ANCHORS)[number]).share;

/**
 * The lean (rad) and swing that hands so placed usually give: straight lines between the anchors, by how far down the
 * bottom hand is between the top hand and the ring. Hands together swing the mallet upright wherever they are on the
 * shaft, and the filmed rolls' top hand rises with their strength while their lean holds.
 */
export function usualFor(top: number, bottom: number): { readonly lean: number; readonly swing: Swing } {
    const share = shareOf(top, bottom);
    const above = ANCHORS.findIndex((a, i) => i > 0 && share <= a.share);
    const k = above < 0 ? ANCHORS.length - 1 : above;
    const [last, next] = [ANCHORS[k - 1], ANCHORS[k]] as [(typeof ANCHORS)[number], (typeof ANCHORS)[number]];
    const u = within((share - last.share) / (next.share - last.share), 0, 1);
    const between = (a: number, b: number): number => (u === 1 ? b : a + u * (b - a));
    return {
        lean: between(last.lean, next.lean),
        swing: eachSetting((key) => between(last.swing[key], next.swing[key])),
    };
}

/** A swing with each setting at `of` it. */
function eachSetting(of: (key: SwingSetting) => number): Swing {
    return Object.fromEntries(SWING_SETTINGS.map((key) => [key, of(key)])) as Record<SwingSetting, number>;
}

/** The usual swing of `own` with the hands at `top` and `bottom`: what they usually give, and `own`'s habits. */
export function usualSwing(own: OwnShot, top: number, bottom: number): Swing {
    const { setUp: start, swing } = own;
    if (top === start.top && bottom === start.bottom) {
        return swing;
    }
    const there = usualFor(top, bottom).swing;
    const here = usualFor(start.top, start.bottom).swing;
    return eachSetting((key) => {
        const { least, most } = SWING_SPANS[key];
        return within(there[key] + (swing[key] - here[key]), least, most);
    });
}

/** Where the hands' arc is lowest, a fraction of the push: the same in every stroke. */
const ARC_LOW = defaultProfile.drive.drive.handArcLow;

/** Where the hands' arc is usually lowest (m ahead of the ball), `setUp`'s hands and lean settled: mid-push. */
function usualLow(own: OwnShot, setUp: SetUp): number {
    const { top, bottom, lean } = setUp;
    return handsAheadFor(lean, top, own.setUp.up, GEOMETRY) + ARC_LOW * usualSwing(own, top, bottom).handReach;
}

/** Whether `own`'s hands travel, so that the feet set the arc they follow; else they are only where the player stands. */
const armsSwing = (own: OwnShot): boolean => own.swing.carry > 0 || own.swing.handReach > 0;

/**
 * How far ahead of the usual place `own`'s player stands (m) with `setUp`'s hands: the shot's own habit. Where it sets
 * the hands' arc it goes with the shot's hold, and is gone once the bottom hand is as much lower as the half roll's.
 */
function standsOff(own: OwnShot, setUp: SetUp): number {
    const off = own.feet - usualLow(own, own.setUp);
    if (!armsSwing(own)) {
        return off;
    }
    const moved = Math.abs(shareOf(setUp.top, setUp.bottom) - shareOf(own.setUp.top, own.setUp.bottom));
    return off * Math.max(0, 1 - moved / HALF_ROLL_SHARE);
}

/** Where the hands' arc is lowest (m ahead of the ball) before the feet are moved: usualLow with the shot's habit. */
const arcLow = (own: OwnShot, setUp: SetUp): number =>
    usualLow(own, setUp) + (armsSwing(own) ? standsOff(own, setUp) : 0);

/** From the shaft to the ball's centre along the head (m), the ball against the face. */
const FACE_TO_BALL = GEOMETRY.ballRadius + START_GAP + GEOMETRY.headLength / 2;

/**
 * Where the mallet turns about as it meets the ball, seen from the ball's centre (m; along aim, up): the hands where
 * they are still, above them where they travel. Read from the plan of the stroke at power 1, so that the strength never
 * moves the set-up; the hands themselves where that plan is refused.
 */
function swingCentre(own: OwnShot, { setUp, swing }: Stroke): { readonly x: number; readonly z: number } {
    const { top, lean } = setUp;
    const { up } = own.setUp;
    const x = handsAheadFor(lean, top, up, GEOMETRY);
    const z = (GEOMETRY.faceHalfHeight + top - up) * Math.cos(lean) + FACE_TO_BALL * Math.sin(lean);
    try {
        const feet = arcLow(own, setUp);
        const { type, plan, extras } = played(own.aim, { lean, feet }, { ...setUp, up }, swing);
        const setup = mapSetup(type, plan, 1, {}, 0, extras);
        const { omega, handsVelocity: v } = planDownswing(downswingInputOf(setup, WORLD));
        if (!(omega > 0)) {
            return { x, z };
        }
        return { x: x - v.z / omega, z: z + dot(v, contactPose(setup, WORLD).aim) / omega };
    } catch (error) {
        if (error instanceof RangeError) {
            return { x, z };
        }
        throw error;
    }
}

/** How a ball is met: the lean (rad) and how far above the face's centre (m). */
interface Meeting {
    readonly lean: number;
    readonly up: number;
}

/**
 * How the ball is met with the feet at each of `feet` (m forward of usual), all else `stroke`'s: the same swing, turning
 * about the same point, reaches the ball that much sooner. Its lean then and its height on the face follow.
 */
function metAt(own: OwnShot, stroke: Stroke, feet: readonly number[]): readonly Meeting[] {
    const { lean } = stroke.setUp;
    const { up } = own.setUp;
    if (feet.every((f) => f === 0)) {
        return feet.map(() => ({ lean, up }));
    }
    const centre = swingCentre(own, stroke);
    const [s, c] = [Math.sin(lean), Math.cos(lean)];
    // The swing's centre in the mallet's frame: along the head to the ball's centre, and down the shaft to it.
    const along = centre.z * s - centre.x * c;
    const down = centre.z * c + centre.x * s;
    return feet.map((f) => {
        if (f === 0) {
            return { lean, up };
        }
        const x = centre.x + f;
        const now = Math.sqrt(Math.max(0, x * x + centre.z * centre.z - along * along));
        return {
            lean: Math.atan2(now * x + along * centre.z, now * centre.z - along * x),
            up: up + down - now,
        };
    });
}

/** The lean and the height on the face at which `stroke` meets the ball, before its own height is set. */
export function meeting(own: OwnShot, stroke: Stroke): Meeting {
    return metAt(own, stroke, [stroke.setUp.feet])[0] as Meeting;
}

/** The usual value of `step`, given `stroke`'s steps before it; the set-up's steps from it on are not read. */
function usualStep(own: OwnShot, stroke: Stroke, step: SetUpStep): number {
    const { setUp } = stroke;
    const { setUp: start } = own;
    switch (step) {
        case "top":
            return start.top;
        case "bottom": {
            // The hands keep how far down the shot's bottom hand is, as the filmed rolls' do while their top hand moves.
            const most = setUp.top - HAND_BREADTH;
            return setUp.top === start.top
                ? start.bottom
                : within(most - shareOf(start.top, start.bottom) * (most - BOTTOM_LEAST), BOTTOM_LEAST, most);
        }
        case "lean": {
            if (setUp.top === start.top && setUp.bottom === start.bottom) {
                return start.lean;
            }
            const habit = start.lean - usualFor(start.top, start.bottom).lean;
            const { least, most } = leanSpan(own, setUp);
            return within(usualFor(setUp.top, setUp.bottom).lean + habit, least, most);
        }
        case "feet":
            return 0;
        case "up":
            return within(meeting(own, stroke).up, -UP_MOST, UP_MOST);
    }
}

/** The most (rad) a ball may be met at, as the striker faces. */
const leanMost = (own: OwnShot): number => (own.aim.away === true ? AWAY_BODY.leanLimit : LEAN_MOST);

/** The leans (rad) `setUp`'s hands allow. */
function leanSpan(own: OwnShot, setUp: SetUp): { readonly least: number; readonly most: number } {
    const hands = usualFor(setUp.top, setUp.bottom).lean;
    return {
        least: Math.max(LEAN_LEAST, hands - LEAN_BEHIND),
        most: own.aim.away === true ? leanMost(own) : Math.min(LEAN_MOST, hands + LEAN_AHEAD),
    };
}

/** The feet's places (m forward of usual) that meet the ball at a playable lean. */
function feetSpan(own: OwnShot, stroke: Stroke): { readonly least: number; readonly most: number } {
    const steps = Array.from({ length: Math.round(FEET_MOST / FEET_STEP) }, (_, i) => (i + 1) * FEET_STEP);
    const feet = [...steps.map((d) => -d), ...steps];
    const met = metAt(own, stroke, feet);
    const reach = (side: -1 | 1): number => {
        const from = side < 0 ? 0 : steps.length;
        const out = met
            .slice(from, from + steps.length)
            .findIndex(({ lean }) => !(lean >= LEAN_LEAST && lean <= leanMost(own)));
        return side * (out < 0 ? FEET_MOST : out * FEET_STEP);
    };
    return { least: reach(-1), most: reach(1) };
}

/** The span and usual value of `step`, given `stroke`'s steps before it; the set-up's steps from it on are not read. */
export function stepSpan(own: OwnShot, stroke: Stroke, step: SetUpStep): StepSpan {
    const { setUp } = stroke;
    const span = {
        top: () => ({ least: TOP_LEAST, most: TOP_MOST }),
        bottom: () => ({ least: BOTTOM_LEAST, most: setUp.top - HAND_BREADTH }),
        lean: () => leanSpan(own, setUp),
        feet: () => feetSpan(own, stroke),
        up: () => ({ least: -UP_MOST, most: UP_MOST }),
    }[step]();
    return { ...span, usual: usualStep(own, stroke, step) };
}

/** `stroke` with `step` at `value`, kept within its span, and all after it, the swing included, at its usual value. */
export function changeStep(own: OwnShot, stroke: Stroke, step: SetUpStep, value: number): Stroke {
    const { least, most } = stepSpan(own, stroke, step);
    let next: Stroke = { ...stroke, setUp: { ...stroke.setUp, [step]: within(value, least, most) } };
    next = { ...next, swing: usualSwing(own, next.setUp.top, next.setUp.bottom) };
    for (const after of SET_UP_STEPS.slice(SET_UP_STEPS.indexOf(step) + 1)) {
        const setUp: SetUp = { ...next.setUp, [after]: usualStep(own, next, after) };
        next = { setUp, swing: usualSwing(own, setUp.top, setUp.bottom) };
    }
    return next;
}

/**
 * `own` and `stroke` on another aim: nothing settled after the aim moves, but for a lean or feet the player can no
 * longer take, brought back within reach.
 */
export function changeAim(own: OwnShot, stroke: Stroke, aim: Aim): { readonly own: OwnShot; readonly stroke: Stroke } {
    const next = { ...own, aim };
    let kept = stroke;
    for (const step of ["lean", "feet"] as const) {
        const value = kept.setUp[step];
        const { least, most } = stepSpan(next, kept, step);
        if (value < least || value > most) {
            kept = changeStep(next, kept, step, value);
        }
    }
    return { own: next, stroke: kept };
}

/** Where the player stands (m ahead of the ball): under the hands' arc's lowest point, but for the shot's own habit. */
export function standing(own: OwnShot, stroke: Stroke): number {
    return usualLow(own, stroke.setUp) + stroke.setUp.feet + standsOff(own, stroke.setUp);
}

/** `stroke` as the lab plays it. */
export function playOf(own: OwnShot, stroke: Stroke): Played {
    const { setUp, swing } = stroke;
    const at = { lean: meeting(own, stroke).lean, feet: arcLow(own, setUp) + setUp.feet };
    return played(own.aim, at, setUp, swing);
}

/** A point of the aim's vertical plane (m): along the aim from the striker's ball's centre, and up from the lawn. */
export interface StancePoint {
    readonly x: number;
    readonly z: number;
}

/** The mallet at the ball, as the player stands to it. */
export interface Stance {
    /** The shaft's lean as the ball is met (rad), forward positive. */
    readonly lean: number;
    /** The head's middle, and the hands' on the shaft. */
    readonly head: StancePoint;
    readonly top: StancePoint;
    readonly bottom: StancePoint;
    /** Where the player stands (m ahead of the ball). */
    readonly feet: number;
}

/** How `stroke`'s mallet lies as it meets the ball: by the set-up alone, so there is one though it cannot be played. */
export function stanceOf(own: OwnShot, stroke: Stroke): Stance {
    const { lean } = meeting(own, stroke);
    const { top, bottom, up } = stroke.setUp;
    const [s, c] = [Math.sin(lean), Math.cos(lean)];
    const head = { x: -FACE_TO_BALL * c - up * s, z: GEOMETRY.ballRadius + FACE_TO_BALL * s - up * c };
    const onShaft = (above: number): StancePoint => {
        const off = GEOMETRY.faceHalfHeight + above;
        return { x: head.x + off * s, z: head.z + off * c };
    };
    return { lean, head, top: onShaft(top), bottom: onShaft(bottom), feet: standing(own, stroke) };
}
