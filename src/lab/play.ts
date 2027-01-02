/**
 * One plan of the rolls' push map, played once (P2b.2b.2c.3b design §3.1, §3.5, §4, A2 items 1–2; plan
 * `docs/superpowers/plans/2026-10-29-p2b2b2c3b-push-map.md`, Task 3 and decisions 1, 4, 5, 6 and 11). A plan is the
 * set-up (lean, feet), the follow-through (drive, handReach, window), the hands' onset and, on the pass roll, the
 * split; how hard is one number, the power p in [0, 2]: the backswing p·h_body up to the body's limit, then the
 * intensity p − 1 at it. Each sample is classified by the first of §3.5's classes that applies, in decision 5's order,
 * and read on every lawn from one impact on the 10 s open lawn (decision 3, settled by Task 2 as a shared impact).
 * Every sample is played as a practised stroke (P2b.2b.2c.3b.1 design §4, §6; plan
 * `docs/superpowers/plans/2026-10-31-p2b2b2c3b1-level-head.md`, Task 7): it reads its last pass, records its passes,
 * and a push still out of the band after practice is `unpractised`. Not part of the engine.
 */
import {
    EFFECT_ANGLE,
    EFFECT_SPEED,
    judgeFaults,
    type FaultReport,
    type Finding,
    type StrikeTaps,
} from "../engine/faults";
import { offPointReason, type OnPoint } from "../engine/impact/band";
import { faceKey, outOfReach } from "../engine/impact/contacts";
import type { FollowThrough, ImpactProbe } from "../engine/impact/integrate";
import { PRACTICE_PASSES, practiseStroke, type PractisedStroke } from "../engine/impact/practice";
import { faceHalfHeight } from "../engine/impact/shape";
import { simulateStroke } from "../engine/impact/simulateImpact";
import { rotate } from "../engine/impact/rigidBody";
import { pitchAxis } from "../engine/impact/track";
import type { ContactInterval, ImpactResult, MalletHead, TrackDrive } from "../engine/impact/types";
import { atan2 } from "../engine/math/elementary";
import { ZERO, add, cross, dot, horizontal, length, scale, sub, vec3, type Vec3 } from "../engine/math/vec3";
import { strokeContext } from "../engine/shot";
import { simulateFreeMotion } from "../engine/simulate";
import {
    arcArrival,
    contactPose,
    downswingInputOf,
    handsOf,
    headShapeOf,
    planStroke,
    plannedSpeed,
    stanceLean,
    type StrokePlan,
} from "../engine/swing/buildContact";
import { requiredCouple } from "../engine/swing/downswing";
import { DEFAULT_DRIVE, DEFAULT_TIMING, DEFAULT_WINDOW, defaultProfile } from "../engine/swing/profile";
import type { ShotSetup } from "../engine/swing/types";
import {
    BALL_IDS,
    type BallId,
    type BallState,
    type BallStates,
    type Cylinder,
    type Hoop,
    type ShotResult,
    type World,
} from "../engine/types";
import type { CourtPoint, Place, Running } from "./court";
import type { Goal } from "./goal";
import { fourthPlace, leastGap, thirdPlace, type ThirdBall } from "./third";
import { swingReference } from "../reference/index";
import { CANONICAL_STRIKER, PASS_SPLIT, canonicalSetup, croquetGapAt, type CanonicalOptions } from "./canonical";
import { searchFirmness } from "./firmness";
import { openWorld, opened } from "./lawn";

/** The rolls (design §1): the types with their own axes, the full roll's speedGain and the pass roll's split. */
export const ROLL_TYPES = ["half-roll", "full-roll", "pass-roll"] as const;
export type RollType = (typeof ROLL_TYPES)[number];

/** The map's six types (design A7 item 1): every shot type but the GC stop, a stop to a target across a gap. */
export const MAP_TYPES = ["drive", "stop-ac", "half-roll", "full-roll", "pass-roll", "single-ball"] as const;
export type MapType = (typeof MAP_TYPES)[number];

/** One plan (spec §3.1, A4): rad, m, 1, m, s, s, rad, 1. */
export interface MapPlan {
    readonly lean: number;
    readonly feet: number;
    readonly drive: number;
    readonly handReach: number;
    readonly window: number;
    readonly onset: number;
    readonly split: number;
    /** The pendulum's push gain, profile.drive[type].speedGain (A4): swept on the full roll, else the preset's. */
    readonly speedGain: number;
}

/** Another ball at rest ahead of a single-ball stroke, to be rushed or roqueted. */
export interface RushTarget {
    /** How far ahead along the aim its centre lies (m). */
    readonly ahead: number;
    /** The line of centres off the aim when the balls meet (rad), left positive: 0 a full hit. */
    readonly cut: number;
}

/**
 * What a stroke's name otherwise sets of its swing (set-up chain design §4): each named stroke is a preset of these, so
 * giving them all plays any stroke under any other's name.
 */
export interface SwingMake {
    /** The share of the backswing the hands' travel makes (0 to 1), the pendulum making the rest. */
    readonly carry: number;
    /** The radius of the arc the hands travel (m), the profile's `handArcRadius`: the arms' reach where they swing. */
    readonly handArc: number;
    /** How far the hands hold the lean on the way down (0 to 1), the profile's `slopeHold`. */
    readonly leanHeld: number;
    /** The hands' gain in pace over their push, a share of the head's, the profile's `handGain`. */
    readonly handGain: number;
    /** How long the hands hold on after the push (s), the profile's `window`. */
    readonly holdOn: number;
    /** How long the dip takes (s), the profile's `dropTime`. */
    readonly dipTime: number;
    /** How sharply the hands stop the mallet after contact (1/s), one over the profile's `settle`; 0: they do not. */
    readonly stopping: number;
}

/** The hands' downswing time where they carry the mallet, the same for every filmed roll. */
const HAND_TEMPO = defaultProfile.shape["full-roll"].handTempo;

/** `type`'s own make of swing. */
export function swingMakeOf(type: MapType): SwingMake {
    const { pendulumShare, slopeHold, settle } = defaultProfile.shape[type];
    const { handGain, window, dropTime, handArcRadius } = defaultProfile.drive[type];
    return {
        carry: 1 - pendulumShare,
        handArc: handArcRadius,
        leanHeld: slopeHold,
        handGain,
        holdOn: window,
        dipTime: dropTime,
        stopping: settle === undefined ? 0 : 1 / settle,
    };
}

/** `profile` with `type`'s swing made as `make`. */
function withMake(profile: ShotSetup["profile"], type: MapType, make: SwingMake): ShotSetup["profile"] {
    const { settle: _, ...shape } = profile.shape[type];
    return {
        ...profile,
        shape: {
            ...profile.shape,
            [type]: {
                ...shape,
                pendulumShare: 1 - make.carry,
                handTempo: make.carry > 0 ? HAND_TEMPO : null,
                slopeHold: make.leanHeld,
                ...(make.stopping > 0 ? { settle: 1 / make.stopping } : {}),
            },
        },
        drive: {
            ...profile.drive,
            [type]: {
                ...profile.drive[type],
                handGain: make.handGain,
                window: make.holdOn,
                dropTime: make.dipTime,
                handArcRadius: make.handArc,
            },
        },
    };
}

/**
 * The viewer's inputs beyond the map's plan (hands-from-lean design §5.2): each given replaces the type's default in
 * the stroke; none given leaves the play bit-identical.
 */
export interface StrokeExtras {
    /** Where the top and the bottom hand hold the shaft (m from the socket), the stroke's `grip`; absent: by the lean. */
    readonly top?: number;
    readonly bottom?: number;
    readonly gripTension?: number;
    readonly bottomGrip?: number;
    readonly followThrough?: number;
    /** The fist (hands-from-lean design §2), the stroke's `fist`. */
    readonly fist?: boolean;
    /** The jab (m), the stroke's `jab`: the hands' dip deepened by it. */
    readonly jab?: number;
    /** The croquet gap (m) between the balls, replacing croquetGapAt's (a filmed stroke's, Table 5 row 2). */
    readonly gap?: number;
    /** The dip's timing from the pendulum's pulse (s), the stroke's `timing.dip`. */
    readonly dip?: number;
    /** How far above the face's centre the ball is met (m), the stroke's `contact.up`. */
    readonly up?: number;
    /** How far to the left of the face's middle, down the aim, the ball is met (m), the stroke's `contact.side`. */
    readonly side?: number;
    /** Whether the striker is trying to make the ball jump, the set-up's `jumpAttempt` (Law 29.2.3). */
    readonly jump?: boolean;
    /**
     * Whether the striker faces away from the aim, as for a hammer shot: AWAY_BODY's reach and AWAY_HOLD's hands, the
     * stroke hampered.
     */
    readonly away?: boolean;
    /** The make of the swing, in place of the type's. */
    readonly make?: SwingMake;
    /** The ball to rush: only playFrames reads it, for the impact is over before the balls meet. */
    readonly rush?: RushTarget;
    /** A croquet stroke's third ball: a cannon's, with any fourth, or one to bombard. */
    readonly third?: ThirdBall;
    /** A hoop or the peg ahead: only playFrames reads it, for the impact is over before a ball gets there. */
    readonly goal?: Goal;
    /**
     * Where on the real court the stroke is played, `goal` then being whatever stands ahead there; absent, on the open
     * lawn. Only playFrames reads it, likewise.
     */
    readonly court?: Place;
    /** Where on that court the balls not in the stroke lie, to be met as the balls roll. Only playFrames reads it. */
    readonly others?: readonly CourtPoint[];
    /**
     * The hoop each ball lies partway through and has started to run: the striker's first, then the stroke's others, then
     * `others`. Only playFrames reads it.
     */
    readonly running?: readonly (Running | null)[];
    /**
     * Whether the striker's ball may roquet another, which excuses what the mallet then does to it (Law 29.2.4.1);
     * absent, it may. Golf croquet has no roquet, and excuses nothing by one (GC Rules 11.2.4 and 11.2.6).
     */
    readonly roquets?: boolean;
}

/**
 * The reach of a striker facing away from the aim, from the filmed hammer shots E1–E6
 * (docs/superpowers/probes/compare/2026-12-26-hammers.md). The shaft comes up on the far side of the ball, clear of the
 * legs, so it may go back to horizontal and the head as high as that takes it; the steepest filmed strikes lean it 67°.
 */
export const AWAY_BODY = { backswingLimit: Math.PI / 2, headRiseLimit: 0.9, leanLimit: (70 * Math.PI) / 180 } as const;

/**
 * Where a striker facing away holds the shaft (m from the socket): the top hand at the handle's end and the bottom hand
 * 0.58 of the way up to it, the mean of the two filmed address frames that show both hands (0.65 and 0.51).
 */
export const AWAY_HOLD = { top: 0.805, bottom: 0.58 * 0.805 } as const;

/** The stroke fields `extras` gives, to spread over a stroke (none for none). */
function extrasStroke(extras: StrokeExtras, grip: ShotSetup["stroke"]["grip"]): Partial<ShotSetup["stroke"]> {
    const { top, bottom, gripTension, bottomGrip, followThrough, fist, jab } = extras;
    const gripped =
        [top, bottom, gripTension, bottomGrip].every((value) => value === undefined) && extras.away !== true
            ? {}
            : {
                  grip: {
                      ...grip,
                      ...(top === undefined ? {} : { top }),
                      ...(bottom === undefined ? {} : { bottom }),
                      ...(gripTension === undefined ? {} : { gripTension }),
                      ...(bottomGrip === undefined ? {} : { bottomGrip }),
                  },
              };
    return {
        ...gripped,
        ...(followThrough === undefined ? {} : { followThrough }),
        ...(fist === undefined ? {} : { fist }),
        ...(jab === undefined ? {} : { jab }),
    };
}

/**
 * §3.5's classes (A2 item 2 adds unreachable), in decision 5's order; `unpractised` (P2b.2b.2c.3b.1 design §4 item 3)
 * is a push still out of the band after practice, kept apart from mishit and turf, where either would otherwise read.
 */
export type MapClass = "unreachable" | "superhuman" | "mishit" | "turf" | "unpractised" | "unlawful" | "off-court";

/** One lawn's reading of a sample. */
export interface LawnRead {
    readonly range: number;
    readonly ratio: number;
    readonly splitAtRest: number;
}

/** One plan played at one power (decision 4). */
export interface MapSample {
    readonly power: number;
    readonly klass: MapClass | null;
    /** The first failing check's text (the event, flag, finding or message). */
    readonly reason: string | null;
    /** Per lawn speed (s): the range (m), the ratio and the split at rest (rad); NaN where unplayed. */
    readonly byLawn: Readonly<Record<number, LawnRead>>;
    /** %: plannedSpeed over its value at maxPower (decision 1). */
    readonly strokeEffort: number;
    /** %: the push intent's peak over pushForce. */
    readonly pushEffort: number;
    /** requiredCouple's peak over C; 0 at λ 0. */
    readonly coupleShare: number;
    /** N·s: the push intent's time integral. */
    readonly pushImpulse: number;
    readonly effectVerdicts: { readonly shipped: boolean; readonly contactOnly: boolean };
    readonly followCap: boolean;
    /**
     * Whether a hand slipped in the follow-through, after the balls have gone (`follow-grip-limit`; design A8 item 5):
     * the balls are unaffected and the shot is legal, so this is recorded beside the class, not as one.
     */
    readonly followSlip: boolean;
    /** The practice passes played (P2b.2b.2c.3b.1 design §4, §6): 1 to PRACTICE_PASSES; 0 where unplayed. */
    readonly passes: number;
    /**
     * The hold firmness played (firmness design §5): with the found hold, the least at which the plan plays admissibly
     * (findFirmness), null where none does (the sample is then its play at σ_max); with the preset hold, the preset's.
     * Null where unplayed.
     */
    readonly firmness: number | null;
    /** The hold's share σ of the grip's couple beside `firmness`, a diagnostic; null where `firmness` is. */
    readonly sigma: number | null;
}

/**
 * The hold a sample plays at: the firmness the player would anticipate (A7 item 4; the map's), or the preset's (the
 * text books as fitted, shapes design §8, ruling 15).
 */
export type MapHold = "found" | "preset";

/** The lawn the impact is played on (s): decision 3's shared impact, the normal lawn. */
const IMPACT_LAWN = 10;

/** The open world of the impact, and of the setup's geometry (the ball is the same on every lawn). */
const IMPACT_WORLD = openWorld(IMPACT_LAWN);

/** The third and fourth balls' ids: the canonical set-ups hold blue and red. */
export const THIRD_ID: BallId = "black";
export const FOURTH_ID: BallId = "yellow";

/** A ball at rest `place` from the canonical striker's, along `aim` (rad) and across it. */
function ballBy(place: ReturnType<typeof thirdPlace>, aim: number, radius: number): BallState {
    const [s, c] = [Math.sin(aim), Math.cos(aim)];
    const { along, across } = place;
    const x = CANONICAL_STRIKER.x + along * c - across * s;
    const y = CANONICAL_STRIKER.y + along * s + across * c;
    return { position: vec3(x, y, radius), velocity: vec3(0, 0, 0), angularVelocity: vec3(0, 0, 0) };
}

/** The push map's most power (decision 1), its efforts' 100%: the backswing at the body's limit and intensity 1. */
const POWER_LIMIT = 2;

/**
 * The most power a shot is played at (mallet topspin design §7): past POWER_LIMIT the player swings higher and puts in
 * more effort, both rising evenly to HIGHEST and MOST_EFFORT here.
 */
export const HARDEST = 3;

/**
 * The shaft's angle at the top of the hardest swing (rad): "slightly over waist is possible behind" (the user,
 * 2026-12-31), taken as a head 1 m up on the single ball's hands, 0.834 m above it. Lower hands take it less high.
 */
const HIGHEST = Math.acos(1 - 1 / 0.833575);

/**
 * The hardest swing's effort, times the body's fitted torque and arms' force, which still fall to nothing at the same
 * speeds. The user's "about 40% effort" from the knee took 0.58 of the fitted (gap register, 2026-12-06): 1.45 in all.
 */
const MOST_EFFORT = 1.5;

/** `body` as used at `power` with the top hand `lever` (m) above the head: as it is up to POWER_LIMIT, more past it. */
function bodyAt(body: ShotSetup["profile"]["body"], power: number, lever: number): ShotSetup["profile"]["body"] {
    if (power <= POWER_LIMIT) {
        return body;
    }
    const on = (power - POWER_LIMIT) / (HARDEST - POWER_LIMIT);
    const up = (from: number, to: number): number => from + on * Math.max(0, to - from);
    const more = up(1, MOST_EFFORT);
    return {
        ...body,
        backswingLimit: up(body.backswingLimit, HIGHEST),
        headRiseLimit: up(body.headRiseLimit, lever * (1 - Math.cos(HIGHEST))),
        effort: { ...body.effort, torque: more * body.effort.torque },
        assist: { ...body.assist, force: more * body.assist.force },
    };
}

/**
 * Numerical, not physical: the relative margin h_body keeps inside θ_max, as backswingBracket's reachOf keeps it, so
 * that round-off in the planner's cos θ_c − s·h/ℓ_h never takes the backswing at h_body past the body's limit.
 */
const BODY_MARGIN = 1e-9;

/** Numerical: the most passes bodyBackswing takes to settle; each shrinks the error about tenfold, so few are used. */
const BODY_HAND_PASSES = 40;

/** Numerical, not physical: maxPower's halvings of [1, 2] (decision 1), to about 1e-9 of the power. */
const POWER_BISECTIONS = 30;

/**
 * Numerical, not physical: the relative slack within which a probe step's end counts as at or before an interval's
 * time, for steps that are whole multiples of dt computed by a different product.
 */
const STEP_SLACK = 1e-9;

/**
 * The text book's plan of `type` (decision 8; spec §3.1): the preset's lean at its canonical contact (stanceLean), its
 * feet as feetReading reads the canonical setup on the open lawn, its default drive and window, its handReach, the hands
 * on time and, on the pass roll, canonicalSetup's split, PASS_SPLIT.
 */
export function textBook(type: MapType): MapPlan {
    const setup = opened(canonicalSetup(type));
    const stance = defaultProfile.stance[type];
    const { mallet } = defaultProfile;
    const lean = stanceLean(stance.handsAhead, handsOf(setup).top, setup.stroke.contact.up, {
        ballRadius: IMPACT_WORLD.ball.radius,
        headLength: mallet.headLength,
        faceHalfHeight: faceHalfHeight(headShapeOf(mallet.head)),
    });
    const push = defaultProfile.drive[type];
    return {
        lean,
        feet: feetReading(setup, IMPACT_WORLD).lowPoint,
        drive: DEFAULT_DRIVE[type],
        handReach: push.handReach,
        window: DEFAULT_WINDOW[type] ?? push.window,
        onset: DEFAULT_TIMING[type].hands,
        split: type === "pass-roll" ? (PASS_SPLIT * Math.PI) / 180 : 0,
        speedGain: push.speedGain,
    };
}

/**
 * `type`'s canonical setup with `over` (canonicalSetup), playing `plan` at power `power`, on the open lawn (decisions 1
 * and 6): the croqueted ball `split` to the left of aim at 2R + the croquet gap from the striker, as canonicalSetup
 * places the pass roll's at PASS_SPLIT; the plan's lean, feet, drive, handReach, window, the hands' onset and the profile's
 * speedGain for `type` (A4); the backswing
 * p·h_body for p ≤ 1, else h_body and the intensity p − 1 (bodyBackswing). `over` is for tests of another profile:
 * its profile and stance fields only (stance, drive, shape, mallet, body, croquetGap). The map's world is the open
 * lawn and its stroke the plan's, so an `over` giving `world` or `stroke` throws an Error. `early` (s, negative is
 * early) moves the follow-through's pulses together, the hands' and the pendulum's (and the dip, timed from it): the
 * timing sweep's brake or push mistimed (plan C-d5). `extras` (StrokeExtras) replace the type's grips' tensions and
 * follow-through where given.
 */
export function mapSetup(
    type: MapType,
    plan: MapPlan,
    power: number,
    over: CanonicalOptions = {},
    early = 0,
    extras: StrokeExtras = {},
): ShotSetup {
    if (over.world !== undefined || over.stroke !== undefined) {
        throw new Error("mapSetup: `over` gives the profile and stance only, not a world or a stroke");
    }
    const canonical = canonicalSetup(type, over);
    const base =
        extras.make === undefined
            ? canonical
            : { ...canonical, profile: withMake(canonical.profile, type, extras.make) };
    const R = IMPACT_WORLD.ball.radius;
    const line = base.stroke.aim + plan.split;
    const gap = extras.gap ?? over.croquetGap ?? croquetGapAt(plan.split);
    const reach = 2 * R + gap;
    const { croqueted } = base;
    const { x, y } = CANONICAL_STRIKER;
    const { third } = extras;
    if (third !== undefined && (croqueted === undefined || leastGap(third, plan.split, R, gap) <= 0)) {
        throw new RangeError("mapSetup: a third ball needs a croquet stroke, clear of the striker's ball");
    }
    const fourth = third === undefined ? null : fourthPlace(third, plan.split, R, gap);
    const placed: ShotSetup = {
        ...base,
        jumpAttempt: extras.jump ?? base.jumpAttempt,
        hampered: extras.away ?? base.hampered,
        profile: {
            ...base.profile,
            ...(extras.away === true ? { body: { ...base.profile.body, ...AWAY_BODY } } : {}),
            drive: { ...base.profile.drive, [type]: { ...base.profile.drive[type], speedGain: plan.speedGain } },
        },
        // The single-ball stroke has no croqueted ball to place (plan B-d2).
        balls:
            croqueted === undefined
                ? base.balls
                : {
                      ...base.balls,
                      [croqueted]: {
                          ...(base.balls[croqueted] as BallState),
                          position: vec3(x + reach * Math.cos(line), y + reach * Math.sin(line), R),
                      },
                      ...(third === undefined
                          ? {}
                          : { [THIRD_ID]: ballBy(thirdPlace(third, plan.split, R, gap), base.stroke.aim, R) }),
                      ...(fourth === null ? {} : { [FOURTH_ID]: ballBy(fourth, base.stroke.aim, R) }),
                  },
        stroke: {
            ...base.stroke,
            lean: plan.lean,
            feet: plan.feet,
            drive: plan.drive,
            handReach: plan.handReach,
            window: plan.window,
            timing: {
                ...base.stroke.timing,
                hands: plan.onset + early,
                arc: base.stroke.timing.arc + early,
                ...(extras.dip === undefined ? {} : { dip: extras.dip }),
            },
            contact: { up: extras.up ?? base.stroke.contact.up, side: extras.side ?? base.stroke.contact.side },
            ...extrasStroke(extras, extras.away === true ? { ...base.stroke.grip, ...AWAY_HOLD } : base.stroke.grip),
        },
    };
    const lever = faceHalfHeight(headShapeOf(placed.profile.mallet.head)) + handsOf(placed).top;
    const able: ShotSetup = {
        ...placed,
        profile: { ...placed.profile, body: bodyAt(placed.profile.body, power, lever) },
    };
    const body = bodyBackswing(able, IMPACT_WORLD);
    const stroke =
        power <= 1
            ? { ...able.stroke, backswing: power * body }
            : { ...able.stroke, backswing: body, intensity: Math.min(power, POWER_LIMIT) - 1 };
    return opened({ ...able, stroke });
}

/**
 * h_body (m; decision 1): the backswing whose shaft reaches the body's limit θ_max, ℓ_h·(cos lean − cos θ_max) /
 * pendulumShare·(1 − BODY_MARGIN), as followThrough.ts's backswingBracket reaches it, here for every λ. ℓ_h = ρ +
 * the shot's top hand; the lean is the shot's, else the preset's at its stance. 2 m with no pendulum share, as the
 * bracket. Past the half roll's leans the top hand climbs with the shot's power (handsForLean), so h_body is the one
 * whose own hands reach it.
 */
export function bodyBackswing(setup: ShotSetup, world: World): number {
    const { stroke, profile } = setup;
    const { type } = stroke;
    const stance = profile.stance[type];
    const shape = profile.shape[type];
    const rho = faceHalfHeight(headShapeOf(profile.mallet.head));
    const rise = profile.body.headRiseLimit * (1 - BODY_MARGIN);
    if (!(shape.pendulumShare > 0)) {
        return Math.min(2, rise);
    }
    const reach = (top: number): number => {
        const lean =
            stroke.lean ??
            stanceLean(stance.handsAhead, top, stroke.contact.up, {
                ballRadius: world.ball.radius,
                headLength: profile.mallet.headLength,
                faceHalfHeight: rho,
            });
        const fall = Math.cos(lean) - Math.cos(profile.body.backswingLimit);
        return Math.min((((rho + top) * fall) / shape.pendulumShare) * (1 - BODY_MARGIN), rise);
    };
    let body = reach(handsOf(setup).top);
    for (let i = 0; i < BODY_HAND_PASSES; i++) {
        const next = reach(handsOf({ ...setup, stroke: { ...stroke, backswing: body, intensity: 0 } }).top);
        if (next === body) {
            break;
        }
        body = next;
    }
    return body;
}

/**
 * The power at which `type`'s text book plays its preset's defaultBackswing on `world` (decision 1: p ≤ 1 is
 * p·h_body): the canonical stroke's backswing, whatever h_body the body's limits give (firmness design §3).
 */
export function canonicalPower(type: MapType, world: World): number {
    return swingReference[type].defaultBackswing.value / bodyBackswing(mapSetup(type, textBook(type), 1), world);
}

/** Whether `setup` plans on `world`: plannedSpeed returns a finite speed rather than a RangeError. */
function plans(setup: ShotSetup, world: World): boolean {
    try {
        return Number.isFinite(plannedSpeed(setup, world));
    } catch (error) {
        if (error instanceof RangeError) {
            return false;
        }
        throw error;
    }
}

/**
 * p_max of `plan` on `world` (decision 1): 2 where it plans; else, where p = 1 plans, the largest p in [1, 2] that
 * plans, by POWER_BISECTIONS halvings, as where the couple at p = 2 passes C; else the same bisection over [0, 1].
 * Below 1 the couple need not rise with p (a weak grip's peak couple dips before it climbs), so there the bisection
 * finds a power that plans with a failing one just above it, not necessarily the largest. NaN when no halving plans:
 * the plan has no power at all. Every power returned plans. `over` is mapSetup's: the profile and stance only, its
 * world and stroke rejected; `extras` are mapSetup's.
 */
export function maxPower(
    type: MapType,
    plan: MapPlan,
    world: World,
    over: CanonicalOptions = {},
    extras: StrokeExtras = {},
): number {
    const at = (p: number): boolean => plans(mapSetup(type, plan, p, over, 0, extras), world);
    if (at(POWER_LIMIT)) {
        return POWER_LIMIT;
    }
    const above = at(1);
    let lo = above ? 1 : 0;
    let hi = above ? POWER_LIMIT : 1;
    for (let i = 0; i < POWER_BISECTIONS; i++) {
        const mid = (lo + hi) / 2;
        if (at(mid)) {
            lo = mid;
        } else {
            hi = mid;
        }
    }
    return lo > 0 ? lo : NaN;
}

/**
 * The effect from velocity `before` to `after` (m/s), as faults.ts's effectOf measures it (restated, as
 * followThroughProbe.ts restates it): the speed's change as a fraction (+Infinity from rest) and the unsigned change in
 * horizontal direction (degrees; 0 when either horizontal speed is 0).
 */
function effectBetween(before: Vec3, after: Vec3): { readonly speedChange: number; readonly angleChange: number } {
    const from = length(before);
    const speedChange = from === 0 ? Infinity : (length(after) - from) / from;
    const a = horizontal(before);
    const b = horizontal(after);
    if (length(a) === 0 || length(b) === 0) {
        return { speedChange, angleChange: 0 };
    }
    return { speedChange, angleChange: (atan2(Math.abs(cross(a, b).z), dot(a, b)) * 180) / Math.PI };
}

/** The striker's ball's velocity per impact step's end, and before the first step. */
interface VelocityTrace {
    readonly initial: Vec3;
    readonly times: readonly number[];
    readonly velocities: readonly Vec3[];
}

/** The striker's ball's velocity at `t` (s): after the last step ending at or before it, else before the first. */
function velocityAt(trace: VelocityTrace, t: number): Vec3 {
    const { times, velocities } = trace;
    const limit = t + Math.abs(t) * STEP_SLACK;
    let lo = 0;
    let hi = times.length;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if ((times[mid] as number) <= limit) {
            lo = mid + 1;
        } else {
            hi = mid;
        }
    }
    return lo === 0 ? trace.initial : (velocities[lo - 1] as Vec3);
}

/**
 * The contact-only verdict (decision 11): for each re-contact the judge groups (its groupReContacts' groups, on its
 * non-exempt contacts), the striker's ball's velocity change summed over the face–striker intervals inside the group
 * alone, read from the probe's per-step velocities at each interval's start and end, judged against EFFECT_SPEED and
 * EFFECT_ANGLE from the velocity at the group's start. Unparted, it is the shipped verdict, as the judge reads no
 * effect there; with no strike, false.
 */
function contactOnlyFault(
    faults: FaultReport,
    faces: readonly ContactInterval[],
    trace: VelocityTrace,
    shipped: boolean,
): boolean {
    const { strike } = faults;
    if (strike === undefined) {
        return false;
    }
    if (strike.parted === null) {
        return shipped;
    }
    return strike.recontacts.some((r) => {
        let change = ZERO;
        for (const f of faces) {
            if (f.start >= r.start && f.end <= r.end) {
                change = add(change, sub(velocityAt(trace, f.end), velocityAt(trace, f.start)));
            }
        }
        const before = velocityAt(trace, r.start);
        const effect = effectBetween(before, add(before, change));
        return Math.abs(effect.speedChange) >= EFFECT_SPEED || effect.angleChange >= EFFECT_ANGLE;
    });
}

/**
 * The class of a plan planStroke rejects with `message` (decision 5, read with spec §3.5 and A2 item 2): a lean past
 * the on-point limit is a mishit (A2 item 2: "past the lean's 45° it is unplayable (mishit)"); a backswing past θ_max
 * or a couple past C is superhuman; the head in the turf at contact, or where the impact starts, damages the turf
 * (§3.5); any other rejection is unreachable.
 */
function rejectedClass(message: string): MapClass {
    if (message.includes("on-point limit")) {
        return "mishit";
    }
    if (message.includes("beyond the body's") || message.includes("the grip cannot hold")) {
        return "superhuman";
    }
    if (message.includes("the head is in the turf")) {
        return "turf";
    }
    return "unreachable";
}

/** A sample with no run: `klass` for `reason`, every reading NaN on every lawn. */
function unplayed(power: number, lawns: readonly number[], klass: MapClass, reason: string): MapSample {
    const byLawn: Record<number, LawnRead> = {};
    for (const lawn of lawns) {
        byLawn[lawn] = { range: NaN, ratio: NaN, splitAtRest: NaN };
    }
    return {
        power,
        klass,
        reason,
        byLawn,
        strokeEffort: NaN,
        pushEffort: NaN,
        coupleShare: NaN,
        pushImpulse: NaN,
        effectVerdicts: { shipped: false, contactOnly: false },
        followCap: false,
        followSlip: false,
        passes: 0,
        firmness: null,
        sigma: null,
    };
}

/**
 * The first of decision 5's classes after the run that applies, with its reason, or none; where that is mishit or turf
 * and practice reported `miss` (a push still out of the band after its passes, P2b.2b.2c.3b.1 design §4 item 3), it is
 * `unpractised` with the practice's miss as its reason. `miss` is null for a stroke in the band or without a push.
 * Exported for its unit test.
 */
export function runClass(
    setup: ShotSetup,
    run: { readonly result: ImpactResult; readonly follow: FollowThrough },
    faults: FaultReport,
    point: OnPoint,
    miss: string | null,
): { readonly klass: MapClass | null; readonly reason: string | null } {
    const own = ownClass(setup, run, faults, point);
    if (miss !== null && (own.klass === "mishit" || own.klass === "turf")) {
        return { klass: "unpractised", reason: miss };
    }
    return own;
}

/**
 * runClass before practice's reading: decision 5's first class after the run that applies, or none. A slip in the
 * follow-through is no class (design A8 item 5): the sample records it as `followSlip`.
 */
function ownClass(
    setup: ShotSetup,
    run: { readonly result: ImpactResult; readonly follow: FollowThrough },
    faults: FaultReport,
    point: OnPoint,
): { readonly klass: MapClass | null; readonly reason: string | null } {
    const { events } = run.result;
    const flags = run.follow.flags;
    const event = (kind: string): boolean => events.some((e) => e.kind === kind);
    // A grip limit reached inside the strike, before the first departure, is the strike's shock against the hand's
    // breakaway strength, a sustained pull (Young et al. 2009): the hold slips, and the stroke is played (the user's
    // ruling, gap register G2, 2026-11-17; Gugan 4 filmed C25P). Without a departure every grip limit counts.
    const { departure } = run.result;
    if (events.some((e) => e.kind === "grip-limit" && (departure === undefined || e.t >= departure))) {
        return { klass: "superhuman", reason: "grip-limit" };
    }
    for (const kind of ["impact-off-face", "impact-no-strike"]) {
        if (event(kind)) {
            return { klass: "mishit", reason: kind };
        }
    }
    if (!point.holds) {
        return { klass: "mishit", reason: offPointReason(point) };
    }
    // A jab digs its heel into the turf on purpose once the face is on the ball (jab heel friction design §5, ruling 4;
    // user 2026-11-27 "Allow the jab's dig", 2026-12-05): that yield and depth stay in the run's events and flags,
    // recorded, not a class. A dig before the face meets the ball is the early jab, the player's mistake: a turf fault
    // where it damages the lawn (§5, ruling 6; user 2026-12-05, "Yes, caveat, if it damages the lawn").
    const firstFace = run.result.timeline[faceKey(setup.striker)]?.[0]?.start ?? Infinity;
    const jabbed = (setup.stroke.jab ?? 0) > 0;
    for (const kind of ["impact-head-deep", "turf-yield"]) {
        if (events.some((e) => e.kind === kind && !(jabbed && e.t >= firstFace))) {
            return { klass: "turf", reason: kind };
        }
    }
    for (const flag of jabbed ? [] : (["follow-turf-yield", "follow-head-deep"] as const)) {
        if (flags.includes(flag)) {
            return { klass: "turf", reason: flag };
        }
    }
    if (events.some((e) => e.kind === "impact-mallet-grounded" && e.t <= firstFace)) {
        return { klass: "turf", reason: "impact-mallet-grounded" };
    }
    // A contact that never ends, the head wedged on the ball, is materially longer than the stroke's: Law 29.1.6.3
    // (design A9 item 1; plan C-d1). Classed so the found hold's search goes on to a firmer hold.
    if (event("impact-cap")) {
        return { klass: "unlawful", reason: "impact-cap" };
    }
    // A multiple contact: 29.1.6.1 in a croquet stroke, 29.1.6.2 in a single-ball stroke.
    const tap = faults.findings.find((f) => f.law === "29.1.6.1" || f.law === "29.1.6.2");
    if (tap !== undefined) {
        return { klass: "unlawful", reason: tap.law };
    }
    return { klass: null, reason: null };
}

/** maxPower per plan on the impact's world, memoised: a sweep plays one plan at many powers. */
const MAX_POWERS = new Map<string, number>();

function maxPowerOf(type: MapType, plan: MapPlan, stance: StrokeExtras): number {
    const key = JSON.stringify([type, plan, stance]);
    const known = MAX_POWERS.get(key);
    if (known !== undefined) {
        return known;
    }
    const most = maxPower(type, plan, IMPACT_WORLD, {}, stance);
    MAX_POWERS.set(key, most);
    return most;
}

/**
 * The stroke's effort (%; decision 1): plannedSpeed at `setup` over plannedSpeed at the plan's p_max; NaN where the
 * plan has no p_max. Of `extras` only the stance, the hands and the swing's make set the hardest stroke's limits.
 */
function strokeEffortOf(type: MapType, plan: MapPlan, setup: ShotSetup, extras: StrokeExtras): number {
    const { away, top, bottom, make } = extras;
    const stance: StrokeExtras = {
        ...(away === true ? { away } : {}),
        ...(top === undefined ? {} : { top }),
        ...(bottom === undefined ? {} : { bottom }),
        ...(make === undefined ? {} : { make }),
    };
    const pMax = maxPowerOf(type, plan, stance);
    if (Number.isNaN(pMax)) {
        return NaN;
    }
    try {
        const most = plannedSpeed(mapSetup(type, plan, pMax, {}, 0, stance), IMPACT_WORLD);
        return (100 * plannedSpeed(setup, IMPACT_WORLD)) / most;
    } catch (error) {
        if (error instanceof RangeError) {
            return NaN;
        }
        throw error;
    }
}

/** requiredCouple's peak over C for `setup`'s planned downswing (A2 item 1); 0 where λ is 0. */
function coupleShareOf(setup: ShotSetup, plan: StrokePlan): number {
    const { stroke, profile } = setup;
    const lambda = stroke.slopeHold ?? profile.shape[stroke.type].slopeHold;
    const { drive } = plan.contact;
    if (lambda === 0 || drive.kind !== "track" || drive.arc.downswing === undefined) {
        return 0;
    }
    const input = downswingInputOf(setup, IMPACT_WORLD);
    return requiredCouple(input, drive.arc.downswing).peak / input.couple;
}

/** The angle (rad, unsigned) between two balls' horizontal start-to-rest displacements (decision 6). */
function splitAtRestOf(a: Vec3, b: Vec3): number {
    return atan2(Math.abs(cross(horizontal(a), horizontal(b)).z), dot(horizontal(a), horizontal(b)));
}

/**
 * The class and reason of `setup` played on `world` as playJudged plays it, without its probes or lawn reads (firmness
 * design §5): planStroke, practiseStroke, strokeContext, judgeFaults and runClass; a contact with no tracked drive is
 * unreachable. A planning RangeError propagates, for the caller to class (rejectedClass).
 */
export function playedClass(
    setup: ShotSetup,
    world: World,
): { readonly klass: MapClass | null; readonly reason: string | null; readonly followSlip?: boolean } {
    const { contact } = planStroke(setup, world);
    const { drive } = contact;
    if (drive.kind !== "track") {
        return { klass: "unreachable", reason: "the planned contact has no tracked drive" };
    }
    const over = overBallWatch(setup, contact.head, drive.arc.aim, world.ball.radius);
    const run = practiseStroke(contact, setup.balls, world, setup.striker, over.probeFor, setup.profile.body.leanLimit);
    const faults = judgeFaults(strokeContext(setup, run.result), run.result);
    const played = runClass(setup, run, faults, run.point, drive.arc.handReach > 0 ? run.miss : null);
    const classed = withOverBall(played, drive.arc.handReach > 0 && over.passed());
    return run.follow.flags.includes("follow-grip-limit") ? { ...classed, followSlip: true } : classed;
}

/** The reason of a pushed stroke whose head passed over the striker's ball (plan B-d8). */
export const HEAD_OVER_BALL = "head-over-ball";

/**
 * A probe per practice pass reading whether the head rode over the striker's ball after the first face contact (plan
 * B-d8): on some step the ball is out of the face's reach (outOfReach) while the head has gained on it along aim since
 * that contact. A ball that has simply left the head is further away along aim, not nearer, and a head on the ball is
 * within reach. `passed` reads the last pass.
 */
function overBallWatch(
    setup: ShotSetup,
    head: MalletHead,
    aim: Vec3,
    radius: number,
): { readonly probeFor: () => ImpactProbe; readonly passed: () => boolean } {
    const striker = BALL_IDS.filter((id) => setup.balls[id] !== undefined).indexOf(setup.striker);
    const key = faceKey(setup.striker);
    let gapAtStrike: number | null = null;
    let over = false;
    return {
        probeFor() {
            gapAtStrike = null;
            over = false;
            return {
                step(s) {
                    const ball = (s.balls[striker] as BallState).position;
                    const gap = dot(sub(ball, s.head.position), aim);
                    if (gapAtStrike === null) {
                        if (s.contacts.some((c) => c.key === key && c.normalForce > 0)) {
                            gapAtStrike = gap;
                        }
                        return;
                    }
                    const f = rotate(s.head.orientation, vec3(1, 0, 0));
                    const offset = sub(ball, add(s.head.position, scale(f, head.length / 2)));
                    over ||= gap < gapAtStrike && outOfReach(s.head, head, offset, f, dot(offset, f), radius);
                },
            };
        },
        passed: () => over,
    };
}

/**
 * The class of a play with the head-over-ball rule (plan B-d8): an admissible pushed stroke whose head rode over the
 * ball is a mis-played shot, a mishit, whatever hold the search would otherwise take it at.
 */
function withOverBall(
    played: { readonly klass: MapClass | null; readonly reason: string | null },
    overBall: boolean,
): { readonly klass: MapClass | null; readonly reason: string | null } {
    return played.klass === null && overBall ? { klass: "mishit", reason: HEAD_OVER_BALL } : played;
}

/**
 * `plan` of `type` played at power `power` (decision 4): mapSetup, planStroke, then practiseStroke (P2b.2b.2c.3b.1
 * design §4) with a probe per pass (the push intent's peak and impulse and the striker's ball's velocity per step,
 * reset at each pass so the sample reads the last) on the 10 s open lawn, the on-point read practice's own,
 * strokeContext and judgeFaults as simulateShot runs them, then simulateFreeMotion from the one handover on each of
 * `lawns` (s). Classified by decision 5, with runClass's `unpractised` where a push's practice ends out of the band. Never throws for the plan's own failure: a power above 2 is superhuman
 * (intensity above 1); a planStroke rejection is classed by rejectedClass with the engine's message. An error of the
 * impact or the free motion is the engine's, not the plan's, and propagates (the shard runner reports it).
 */
export function playSample(
    type: MapType,
    plan: MapPlan,
    power: number,
    lawns: readonly number[],
    hold: MapHold | number = "found",
    early = 0,
): MapSample {
    return playJudged(type, plan, power, lawns, hold, early).sample;
}

/**
 * What a ball meets before the mallet has done with the stroke, in the stroke's own frame (strike among hoops design
 * §2): the hoops, the peg and the balls lying still, every one of which may be roqueted.
 */
export interface Among {
    readonly hoops: readonly Hoop[];
    readonly peg: Cylinder | null;
    readonly balls: BallStates;
    /** The same stroke as it was practised on the open lawn: a player has not practised the ball's way off a wire. */
    readonly learned: Pick<PractisedStroke, "lift" | "miss">;
}

/** `setup` with `among`'s balls lying by it, hampered by any hoop or the peg there (Law 29.2.3). */
function setAmong(setup: ShotSetup, among: Among | undefined): ShotSetup {
    return among === undefined
        ? setup
        : {
              ...setup,
              balls: { ...setup.balls, ...among.balls },
              live: [...setup.live, ...BALL_IDS.filter((id) => among.balls[id] !== undefined)],
              hampered: setup.hampered || among.hoops.length > 0 || among.peg !== null,
          };
}

/**
 * playSample's sample with the judge's strike beside it (plan Task 8's super pass roll reads 29.2.5 from it): the
 * parting, the taps and the re-contacts (judgeFaults's `strike`), null where the sample was not played (a power above
 * 2, a planStroke rejection) or the judge gives none. The sample is playSample's exactly. With `hold` "found" the
 * sample is played in searchFirmness, at the least admissible σ that doesn't slip, else the least admissible, else at
 * σ_max (A7 item 4, A8 item 5), up to 16 practised plays. With a number, it is played at that hold firmness (0–1; the
 * grip sweep, plan C-d4), once. `early` is mapSetup's. `viewer` watches a play at a given hold (the side-on viewer's
 * frames, its plan Task 4); the found hold's search plays no watched play. `among` is what stands and lies so near that
 * the strike is played among it, at a given hold only. `findings` are the judge's, none where unplayed.
 */
export function playJudged(
    type: MapType,
    plan: MapPlan,
    power: number,
    lawns: readonly number[],
    hold: MapHold | number = "found",
    early = 0,
    viewer?: PlayWatch,
    extras: StrokeExtras = {},
    among?: Among,
): { readonly sample: MapSample; readonly strike: StrikeTaps | null; readonly findings: readonly Finding[] } {
    const findings: readonly Finding[] = [];
    if (power > HARDEST) {
        const sample = unplayed(power, lawns, "superhuman", `power ${power} above ${HARDEST}`);
        return { sample, strike: null, findings };
    }
    const own = setAmong(mapSetup(type, plan, power, {}, early, extras), among);
    const setup = extras.roquets === false ? { ...own, live: [] } : own;
    let stroke: StrokePlan;
    try {
        stroke = planStroke(setup, IMPACT_WORLD);
    } catch (error) {
        if (error instanceof RangeError) {
            const sample = unplayed(power, lawns, rejectedClass(error.message), error.message);
            return { sample, strike: null, findings };
        }
        throw error;
    }
    const { drive } = stroke.contact;
    if (drive.kind !== "track") {
        return {
            sample: unplayed(power, lawns, "unreachable", "the planned contact has no tracked drive"),
            strike: null,
            findings,
        };
    }
    if (hold !== "found") {
        // A given firmness (the grip sweep, plan C-d4) is played as the preset's is, the stroke planned at it.
        const held = typeof hold === "number" ? { ...setup, stroke: { ...setup.stroke, holdFirmness: hold } } : setup;
        const heldStroke = held === setup ? stroke : planStroke(held, IMPACT_WORLD);
        const judged = judgedPlay(type, plan, power, held, heldStroke, extras, viewer, among);
        const { sample, strike, handover } = judged;
        const firmness = held.stroke.holdFirmness ?? held.profile.shape[type].holdFirmness;
        const byLawn = lawnReads(held, handover, lawns);
        const sigma = (heldStroke.contact.drive as TrackDrive).arc.holdFirmness;
        return { sample: { ...sample, byLawn, firmness, sigma }, strike, findings: judged.findings };
    }
    if (among !== undefined) {
        throw new RangeError("playJudged: a stroke among others is played at a given hold");
    }
    // The hold acts after planning, so the planner's rejection, checked above, does not depend on it (design §5). The
    // class needs no free motion, so the search plays none and the kept play's handover alone rolls (plan B-d6).
    const { found, played } = searchFirmness(setup, IMPACT_WORLD, (held) => {
        const judged = judgedPlay(type, plan, power, held, planStroke(held, IMPACT_WORLD), extras);
        const { klass, reason, followSlip } = judged.sample;
        return { klass, reason, followSlip, judged };
    });
    const byLawn = lawnReads(setup, played.judged.handover, lawns);
    return {
        sample: { ...played.judged.sample, byLawn, firmness: found.firmness, sigma: found.sigma },
        strike: played.judged.strike,
        findings: played.judged.findings,
    };
}

/**
 * Each lawn's read of the free motion from `handover` (s; IMPACT_LAWN on IMPACT_WORLD). The hold changes only the
 * stroke, so any of a search's setups gives the balls and ids it reads.
 */
function lawnReads(
    setup: ShotSetup,
    handover: ImpactResult["handover"],
    lawns: readonly number[],
): Record<number, LawnRead> {
    const { croqueted } = setup;
    const byLawn: Record<number, LawnRead> = {};
    for (const lawn of lawns) {
        const motion = simulateFreeMotion(handover, lawn === IMPACT_LAWN ? IMPACT_WORLD : openWorld(lawn));
        const range = travelOf(setup, motion, setup.striker);
        const from = (id: BallId): Vec3 => sub(motion.rest[id] as Vec3, (setup.balls[id] as BallState).position);
        // The single-ball stroke has no croqueted ball: its range alone (plan B-d2).
        const other = croqueted === undefined ? NaN : travelOf(setup, motion, croqueted);
        byLawn[lawn] = {
            range,
            ratio: range > 0 ? other / range : NaN,
            splitAtRest: croqueted === undefined ? NaN : splitAtRestOf(from(setup.striker), from(croqueted)),
        };
    }
    return byLawn;
}

/**
 * `plan` of `type` at power `power` played once, without practice (plan B-d7), and read on `lawn` (s): practiseStroke's
 * first pass at the hold `firmness`, null being σ_max, where the found hold's search ends with none admissible. Not
 * classed: a first pass out of the band still has a ratio, and the bound compares ratios. A planning RangeError
 * propagates, as does an engine error of the play.
 */
export function firstPassRead(
    type: MapType,
    plan: MapPlan,
    power: number,
    firmness: number | null,
    lawn: number,
): LawnRead {
    const base = mapSetup(type, plan, power);
    const setup = { ...base, stroke: { ...base.stroke, holdFirmness: firmness ?? 1 } };
    const { result } = simulateStroke(planStroke(setup, IMPACT_WORLD).contact, setup.balls, IMPACT_WORLD);
    return lawnReads(setup, result.handover, [lawn])[lawn] as LawnRead;
}

/**
 * A watch on one play at a given hold (side-on viewer spec §3.1): a probe per practice pass, riding beside the play's
 * own, and the practised run with its stroke and setup once played. It reads; it changes nothing the play computes.
 */
export interface PlayWatch {
    probeFor(): ImpactProbe;
    played(run: PractisedStroke, stroke: StrokePlan, setup: ShotSetup): void;
}

/**
 * playJudged's play of `setup`, planned as `stroke` with a tracked drive, without the lawns' reads or the hold's;
 * `viewer`'s probe rides along each pass and it is handed the run.
 */
function judgedPlay(
    type: MapType,
    plan: MapPlan,
    power: number,
    setup: ShotSetup,
    stroke: StrokePlan,
    extras: StrokeExtras,
    viewer?: PlayWatch,
    among?: Among,
): {
    readonly sample: Omit<MapSample, "byLawn" | "firmness" | "sigma">;
    readonly strike: StrikeTaps | null;
    readonly findings: readonly Finding[];
    readonly handover: ImpactResult["handover"];
} {
    const drive = stroke.contact.drive as TrackDrive;
    const ids = BALL_IDS.filter((id) => setup.balls[id] !== undefined);
    const striker = ids.indexOf(setup.striker);
    let times: number[] = [];
    let velocities: Vec3[] = [];
    let peak = 0;
    let impulse = 0;
    // Each step closes at s.t, having begun at the previous step's end (the first at the impact's start, 0).
    let previous = 0;
    const probeFor = (): ImpactProbe => {
        // A new pass: the sample reads the last pass alone.
        times = [];
        velocities = [];
        peak = 0;
        impulse = 0;
        previous = 0;
        return {
            step(s) {
                const intent = s.hand?.intent === undefined ? 0 : length(s.hand.intent);
                peak = Math.max(peak, intent);
                impulse += intent * (s.t - previous);
                previous = s.t;
                times.push(s.t);
                velocities.push((s.balls[striker] as BallState).velocity);
            },
        };
    };
    const over = overBallWatch(setup, stroke.contact.head, drive.arc.aim, IMPACT_WORLD.ball.radius);
    const learned = among?.learned.lift ?? null;
    const run = practiseStroke(
        learned === null
            ? stroke.contact
            : { ...stroke.contact, drive: { ...drive, arc: { ...drive.arc, lift: learned } } },
        setup.balls,
        among === undefined
            ? IMPACT_WORLD
            : { ...IMPACT_WORLD, hoops: among.hoops, peg: among.peg ?? IMPACT_WORLD.peg },
        setup.striker,
        () => {
            const watch = over.probeFor();
            const own = probeFor();
            if (viewer !== undefined) {
                const extra = viewer.probeFor();
                return {
                    step(s) {
                        watch.step(s);
                        own.step(s);
                        extra.step(s);
                    },
                    follow(s) {
                        extra.follow?.(s);
                    },
                };
            }
            return {
                step(s) {
                    watch.step(s);
                    own.step(s);
                },
            };
        },
        setup.profile.body.leanLimit,
        among === undefined ? PRACTICE_PASSES : 1,
    );
    viewer?.played(run, stroke, setup);
    const impact = run.result;
    const faults = judgeFaults(strokeContext(setup, impact), impact);
    // A stroke without a push is not practised (design §4; the plan's Global Constraints): its class is today's.
    const miss = drive.arc.handReach > 0 ? (among === undefined ? run.miss : among.learned.miss) : null;
    // Among others a ball sent back onto the mallet is a fault before it is a mishit.
    const fault = among === undefined ? undefined : faults.findings.find(({ tier }) => tier === "fault");
    const { klass, reason } =
        fault === undefined
            ? withOverBall(runClass(setup, run, faults, run.point, miss), drive.arc.handReach > 0 && over.passed())
            : { klass: "unlawful" as const, reason: fault.law };
    const shipped = faults.findings.some((f) => f.law === "29.1.6.1");
    const trace: VelocityTrace = {
        initial: (setup.balls[setup.striker] as BallState).velocity,
        times,
        velocities,
    };
    const faces = impact.timeline[faceKey(setup.striker)] ?? [];
    const sample: Omit<MapSample, "byLawn" | "firmness" | "sigma"> = {
        power,
        klass,
        reason,
        strokeEffort: strokeEffortOf(type, plan, setup, extras),
        pushEffort: (100 * peak) / setup.profile.body.pushForce,
        coupleShare: coupleShareOf(setup, stroke),
        pushImpulse: impulse,
        effectVerdicts: { shipped, contactOnly: contactOnlyFault(faults, faces, trace, shipped) },
        followCap: run.follow.flags.includes("follow-cap"),
        followSlip: run.follow.flags.includes("follow-grip-limit"),
        passes: run.passes,
    };
    return { sample, strike: faults.strike ?? null, findings: faults.findings, handover: impact.handover };
}

/** A ball's travel (m) on the turf from `setup`'s start to its rest in `motion`. */
export function travelOf(setup: ShotSetup, motion: ShotResult, id: keyof ShotResult["rest"]): number {
    const start = (setup.balls[id] as BallState).position;
    return length(horizontal(sub(motion.rest[id] as Vec3, start)));
}

/** The feet's reading of one set-up (design §3). */
export interface FeetReading {
    /** x_c (m): the top hand at contact, along aim from the striker's ball's centre. */
    readonly handsAt: number;
    /** The hands' arc's lowest point (m) along aim from the ball's centre: feet, or x_c + handArcLow·handReach. */
    readonly lowPoint: number;
    /** The arc's slope dz/ds at contact (arcArrival). */
    readonly arrival: number;
    /** The head's planned velocity's angle above horizontal at contact (rad): V_c + ω₀·n × (c − P_c). */
    readonly attack: number;
    /** The shaft's lean at contact (rad), −θ_c. */
    readonly lean: number;
}

/**
 * Reads where `setup`'s hands and the arc they follow sit relative to the striker's ball at contact (design §3): the
 * hands' position and the arc's lowest point along aim from the ball's centre, the arc's slope, the planned head's
 * attack angle and the lean. Throws planStroke's checks.
 */
export function feetReading(setup: ShotSetup, world: World): FeetReading {
    const { stroke, profile } = setup;
    const push = profile.drive[stroke.type];
    const reach = stroke.handReach ?? push.handReach;
    const pose = contactPose(setup, world);
    const striker = setup.balls[setup.striker] as BallState;
    const handsAt = dot(sub(pose.pivot, striker.position), pose.aim);
    const { drive } = planStroke(setup, world).contact;
    if (drive.kind !== "track") {
        throw new Error("feetReading needs a tracked stroke");
    }
    const { arc } = drive;
    const low = arc.lowPoint ?? push.handArcLow * reach;
    const lever = cross(pitchAxis(pose.aim), sub(pose.headCentre, pose.pivot));
    const velocity: Vec3 = add(arc.pivotVelocity, scale(lever, arc.omega0));
    return {
        handsAt,
        lowPoint: handsAt + low,
        arrival: arcArrival(push.handArcRadius, low),
        attack: atan2(velocity.z, dot(velocity, pose.aim)),
        lean: 0 - pose.thetaContact,
    };
}

/**
 * The bands on one continuum, in ascending ratio (design A7 item 2): the rolls' (design §2), the drive's 3.0–4.0 and
 * the AC stop's 4.1–6.2 (the CA's, in `reference/swing.json`'s ratioTargets notes); edges included, the pass roll's
 * open at 1.
 */
const LABELS: readonly { readonly name: string; readonly most: number; readonly openAbove: boolean }[] = [
    { name: "pass roll", most: 1, openAbove: true },
    { name: "full roll", most: 1.2, openAbove: false },
    { name: "half roll", most: 2.5, openAbove: false },
    { name: "drive", most: 4, openAbove: false },
    { name: "AC stop", most: 6.2, openAbove: false },
];

/** Each band's least ratio (inclusive), in LABELS' order: the pass roll's runs from 0. */
const LABEL_LEAST = [0, 1, 1.4, 3, 4.1];

/**
 * The label of `ratio` on the continuum (plan B-d3; design A7 item 2): its band's name, else "between <band> and
 * <band>" for a gap between two, else "beyond AC stop" above the last; "" where there is no ratio (the single-ball
 * stroke's).
 */
export function labelOf(ratio: number): string {
    if (!Number.isFinite(ratio)) {
        return "";
    }
    for (let i = 0; i < LABELS.length; i++) {
        const band = LABELS[i] as (typeof LABELS)[number];
        const least = LABEL_LEAST[i] as number;
        if (ratio < least) {
            return `between ${(LABELS[i - 1] as (typeof LABELS)[number]).name} and ${band.name}`;
        }
        if (band.openAbove ? ratio < band.most : ratio <= band.most) {
            return band.name;
        }
    }
    return `beyond ${(LABELS[LABELS.length - 1] as (typeof LABELS)[number]).name}`;
}
