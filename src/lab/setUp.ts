/**
 * The player's set-up as a chain (set-up chain design, 2026-12-26; the user's order): the top hand, the bottom hand, the
 * lean, the feet, the height the ball is met at, then the swing. Each step's usual value and span follow from the steps
 * before it, and changing one sets all after it back to their usual values, but for the feet, which leave the hands and the
 * lean alone (the user, 2026-12-29) and in a single ball set how far the arms swing (2026-12-31). The usual lean and
 * swing are the filmed strokes', by where the hands are, so a stroke's name is a preset and nothing more; a named shot
 * starts the chain with its own habits: how far its values stand off those its hands usually give.
 */
import { faceHalfHeight } from "../engine/impact/shape";
import { handsAheadFor, handsOf, headShapeOf, START_GAP, type StanceGeometry } from "../engine/swing/buildContact";
import { HAND_BREADTH, HANDLE_CAP, RING_HEIGHT, ROLL_TOP } from "../engine/swing/hands";
import { DEFAULT_JAB, DEFAULT_TIMING, defaultProfile } from "../engine/swing/profile";
import { canonicalUp } from "./canonical";
import { openWorld } from "./lawn";
import type { ShotStart } from "./jump";
import {
    AWAY_BODY,
    HARDEST,
    bodyBackswing,
    canonicalPower,
    mapSetup,
    swingMakeOf,
    textBook,
    type MapPlan,
    type MapType,
    type StrokeExtras,
} from "./play";
import { ARM, armsAt, liftAt, offFor } from "./topspin";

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
    readonly lean: number;
    /** How far forward of the usual place the feet are, the mallet as it was: the hands' arc is lowest so much further on. */
    readonly feet: number;
    /** How far above the face's centre the ball is met. */
    readonly up: number;
}

/** The swing's settings (s, m, 1 or 1/s), each with the span the player may move it over. */
export const SWING_SPANS = {
    /** MapSample's power: the backswing, then past 1 the effort, and past 2 both. */
    power: { least: 0.2, most: HARDEST },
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
/** The furthest (m) the feet are offered off their usual place, and the toes behind and ahead of the ball: assumptions. */
const FEET_MOST = 0.45;
const [STAND_BEHIND, STAND_AHEAD] = [0.5, 0.6];
/**
 * How far (m) the toes may be ahead of the top hand before the body is in its way, and behind it with the player reaching
 * out: assumptions (set-up stage design §2).
 */
const [TOES_PAST, TOES_SHORT] = [0.1, 0.4];
/** How near (m) the hands' arc's lowest point comes to where the engine no longer has an arc (buildContact's lowPointOf). */
const ARC_MARGIN = 0.05;

/** `value` kept in [`least`, `most`]. */
const within = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

/** `u` of the way from `a` to `b`. */
const between = (a: number, b: number, u: number): number => (u === 1 ? b : a + u * (b - a));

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
    return {
        lean: between(last.lean, next.lean, u),
        swing: eachSetting((key) => between(last.swing[key], next.swing[key], u)),
    };
}

/** A swing with each setting at `of` it. */
function eachSetting(of: (key: SwingSetting) => number): Swing {
    return Object.fromEntries(SWING_SETTINGS.map((key) => [key, of(key)])) as Record<SwingSetting, number>;
}

/** The swing `own` usually has with the hands at `top` and `bottom`: what they usually give, and `own`'s habits. */
function handsSwing(own: OwnShot, top: number, bottom: number): Swing {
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
    return handsAheadFor(lean, top, own.setUp.up, GEOMETRY) + ARC_LOW * handsSwing(own, top, bottom).handReach;
}

/** The share of the backswing from which the hands already go through with the mallet, as a full roll's do. */
const CARRIED = 0.5;

/**
 * Whether setting the feet back swings `own`'s arms: any stroke swung through, whatever it is called, but one braked,
 * jabbed or played facing away, or whose hands already go all the way through. "Putting the feet back kind of implies that
 * you're going to swing through the ball" (the user, 2026-12-31).
 */
export const feetSwingArms = ({ aim, swing }: OwnShot): boolean =>
    aim.away !== true && swing.drive >= 0 && swing.jab === 0 && swing.carry < CARRIED;

/** How far (m) ahead of where the swing is lowest at the ball `own`'s player stands with `setUp`'s hands and feet. */
const feetOff = (own: OwnShot, setUp: SetUp): number => (feetSwingArms(own) ? standsOff(own, setUp) : 0) + setUp.feet;

/** The arms' share of the backswing in `own` with `setUp`'s hands and feet. */
const armsOf = (own: OwnShot, setUp: SetUp): number => armsAt(feetSwingArms(own) ? -feetOff(own, setUp) : 0);

/** How much higher (m) the mallet meets the ball for where `setUp`'s feet are. */
const liftOf = (own: OwnShot, setUp: SetUp): number => liftAt(feetOff(own, setUp));

/** Numerical: a share of the backswing no more than round-off, for hands that are still. */
const ROUND_OFF = 1e-9;

/** The usual swing of `own` with `setUp`'s hands and feet: what they usually give, and `own`'s habits. */
export function usualSwing(own: OwnShot, setUp: SetUp): Swing {
    const { setUp: start } = own;
    const hands = handsSwing(own, setUp.top, setUp.bottom);
    if (
        !feetSwingArms(own) ||
        (setUp.top === start.top && setUp.bottom === start.bottom && setUp.feet === start.feet)
    ) {
        return hands;
    }
    // The shot's own arms are its stance's, which `share` already has.
    const share = armsOf(own, setUp);
    const rest = hands.carry - armsOf(own, start);
    const others = rest > ROUND_OFF ? rest : 0;
    const handArc = share > 0 ? between(hands.handArc, ARM, share / (others + share)) : hands.handArc;
    return { ...hands, carry: Math.min(SWING_SPANS.carry.most, others + share), handArc };
}

/** Whether `stroke`'s feet are set back for the arms to swing up through the ball. */
export const armsThrough = (own: OwnShot, { setUp, swing }: Stroke): boolean =>
    swing.carry > ROUND_OFF && armsOf(own, setUp) > ROUND_OFF;

/** `stroke` with the arms its feet were set back to swing kept still, the feet where they are. */
export function armsStill(own: OwnShot, stroke: Stroke): Stroke {
    const { top, bottom } = stroke.setUp;
    const { handArc } = handsSwing(own, top, bottom);
    const left = stroke.swing.carry - armsOf(own, stroke.setUp);
    return { ...stroke, swing: { ...stroke.swing, carry: left > ROUND_OFF ? left : 0, handArc } };
}

/**
 * How much of `own`'s habit of where to stand is left with `setUp`'s hands, from 1. It goes with the shot's hold, and is
 * gone once the bottom hand is as much lower as the half roll's, for lower hands travel.
 */
function habitLeft(own: OwnShot, setUp: SetUp): number {
    const moved = Math.abs(shareOf(setUp.top, setUp.bottom) - shareOf(own.setUp.top, own.setUp.bottom));
    return Math.max(0, 1 - moved / HALF_ROLL_SHARE);
}

/** How far ahead of the usual place `own`'s player stands (m) with `setUp`'s hands: the shot's own habit. */
const standsOff = (own: OwnShot, setUp: SetUp): number => (own.feet - usualLow(own, own.setUp)) * habitLeft(own, setUp);

/** From the shaft to the ball's centre along the head (m), the ball against the face. */
const FACE_TO_BALL = GEOMETRY.ballRadius + START_GAP + GEOMETRY.headLength / 2;

/** How far the toes go for each metre the hands' arc's lowest point goes from over an upright shaft. */
const TOES_SHARE = 1 / 3;

/**
 * How far (m) the hands' arc's lowest point lies ahead of the toes: nothing in an upright stroke, whose toes are level
 * with the shaft, and more the further forward a leant mallet has the player reach (set-up stage design §2). A jump's
 * feet were read as the toes themselves, so theirs starts from none, while that habit lasts. A player facing away
 * has a mallet leant forward come to them, and goes with it.
 */
function lowAheadOfToes(own: OwnShot, setUp: SetUp): number {
    if (own.aim.away === true) {
        return 0;
    }
    const low = usualLow(own, own.setUp);
    const read = !feetSwingArms(own) && Math.abs(own.feet - low) > 0.001;
    const ahead = usualLow(own, setUp) + FACE_TO_BALL;
    return (1 - TOES_SHARE) * (ahead - (read ? (low + FACE_TO_BALL) * habitLeft(own, setUp) : 0));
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
            return start.up + liftOf(own, start) - liftOf(own, setUp);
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

/**
 * The feet's places (m forward of usual) from which the mallet still meets the ball, rising until at the furthest the ball
 * is on the face's lower edge; the hands not behind the body; and the hands' arc spanning the ball and the push after it.
 */
function feetSpan(own: OwnShot, stroke: Stroke): { readonly least: number; readonly most: number } {
    const { setUp, swing } = stroke;
    const { handArc, handReach } = swing;
    const usual = standing(own, stroke) - setUp.feet;
    const toes = usual - lowAheadOfToes(own, setUp);
    const hands = handsAheadFor(setUp.lean, setUp.top, setUp.up, GEOMETRY);
    // The height as the player has set it is kept as the feet move, but for the lift.
    const thin = offFor(UP_MOST + setUp.up + liftOf(own, setUp));
    const off = feetOff(own, { ...setUp, feet: 0 });
    const held = handsAheadFor(setUp.lean, setUp.top, own.setUp.up, GEOMETRY);
    const [behind, ahead] =
        own.aim.away === true ? [held - TOES_PAST, held + TOES_SHORT] : [held - TOES_SHORT, held + TOES_PAST];
    return {
        least: Math.min(
            0,
            Math.max(
                -FEET_MOST,
                -thin - off,
                Math.max(-STAND_BEHIND, behind) - toes,
                hands + handReach - handArc + ARC_MARGIN - usual,
            ),
        ),
        most: Math.max(
            0,
            Math.min(FEET_MOST, thin - off, Math.min(STAND_AHEAD, ahead) - toes, hands + handArc - ARC_MARGIN - usual),
        ),
    };
}

/** The span and usual value of `step`, given `stroke`'s steps before it, and for the feet all the rest. */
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

/**
 * `stroke` with `step` at `value`, kept within its span, and all after it, the swing included, at its usual value. The
 * feet move nothing else but how high the mallet meets the ball and, where they swing the arms, the arms' part.
 */
export function changeStep(own: OwnShot, stroke: Stroke, step: SetUpStep, value: number): Stroke {
    const { least, most } = stepSpan(own, stroke, step);
    let next: Stroke = { ...stroke, setUp: { ...stroke.setUp, [step]: within(value, least, most) } };
    if (step === "feet") {
        const higher = liftOf(own, next.setUp) - liftOf(own, stroke.setUp);
        const setUp = { ...next.setUp, up: within(next.setUp.up - higher, -UP_MOST, UP_MOST) };
        if (!feetSwingArms(own)) {
            return { ...next, setUp };
        }
        const { carry, handArc } = usualSwing(own, setUp);
        return { setUp, swing: { ...next.swing, carry, handArc } };
    }
    next = { ...next, swing: usualSwing(own, next.setUp) };
    for (const after of SET_UP_STEPS.slice(SET_UP_STEPS.indexOf(step) + 1)) {
        const setUp: SetUp = { ...next.setUp, [after]: usualStep(own, next, after) };
        next = { setUp, swing: usualSwing(own, setUp) };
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

/** Where the hands' arc is lowest (m ahead of the ball) where they travel: what the stroke takes for the feet. */
export function standing(own: OwnShot, stroke: Stroke): number {
    return usualLow(own, stroke.setUp) + stroke.setUp.feet + standsOff(own, stroke.setUp);
}

/** Where the player's toes are (m ahead of the ball). */
const toesOf = (own: OwnShot, stroke: Stroke): number => standing(own, stroke) - lowAheadOfToes(own, stroke.setUp);

/**
 * Where the toes are as a standard for `own` with `stroke`'s hands and lean (m ahead of the ball): their usual place, but
 * that a shot whose feet are set back to swing the arms is measured from where they would be otherwise.
 */
export const standardFeet = (own: OwnShot, { setUp }: Stroke): number =>
    usualLow(own, setUp) + (feetSwingArms(own) ? 0 : standsOff(own, setUp)) - lowAheadOfToes(own, setUp);

/**
 * Whether the player stands tall enough to look down on the ball and the toes: both hands on the top half of the mallet,
 * facing the aim (the user, 2026-12-31).
 */
export const looksDown = ({ aim }: OwnShot, { setUp }: Stroke): boolean =>
    aim.away !== true && setUp.bottom >= SHAFT / 2;

/** `stroke` as the lab plays it. */
export function playOf(own: OwnShot, stroke: Stroke): Played {
    const { setUp, swing } = stroke;
    return played(own.aim, { lean: setUp.lean, feet: standing(own, stroke) }, setUp, swing);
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
    /** Where the player's toes are (m ahead of the ball). */
    readonly feet: number;
}

/** How `stroke`'s mallet lies as it meets the ball: by the set-up alone, so there is one though it cannot be played. */
export function stanceOf(own: OwnShot, stroke: Stroke): Stance {
    const { top, bottom, lean, up } = stroke.setUp;
    const [s, c] = [Math.sin(lean), Math.cos(lean)];
    const head = { x: -FACE_TO_BALL * c - up * s, z: GEOMETRY.ballRadius + FACE_TO_BALL * s - up * c };
    const onShaft = (above: number): StancePoint => {
        const off = GEOMETRY.faceHalfHeight + above;
        return { x: head.x + off * s, z: head.z + off * c };
    };
    return { lean, head, top: onShaft(top), bottom: onShaft(bottom), feet: toesOf(own, stroke) };
}
