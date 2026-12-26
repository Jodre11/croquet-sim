/**
 * The swing model's inputs (P2b.2b.1 design §5.1): the stroke types, the physical swing profile and a shot's setup.
 * They follow how a player plays a stroke (user's account, 2026-10-05):
 * - the shot type, then the balls;
 * - a stance for that type: where the top hand is at contact and where the two hands sit on the mallet, which set the
 *   head's angle;
 * - where and how to hit the striker's ball;
 * - the rehearsed shape of the swing: the pendulum, the hands' path through space, the dip and the reach;
 * - and, per shot, how far back the player takes the mallet, how hard and quickly they swing it, and how they time each
 *   action (P2b.2b.2a).
 * The product spec's grip style, weighting and face material have no engine reader yet.
 */
import type { HoopTarget } from "../hoopRun";
import type { FlexLaw, HandChain } from "../impact/types";
import type { BallId, BallStates } from "../types";

/** The strokes the swing model plays. */
export type StrokeType = "single-ball" | "drive" | "stop-ac" | "stop-gc" | "half-roll" | "full-roll" | "pass-roll";

/**
 * The croquet strokes; the rest, the GC stop among them, are single-ball. The GC stop's striker's ball crosses a gap
 * to the target ball (user decision, 2026-10-06; design §5.4).
 */
export const CROQUET_STROKES: readonly StrokeType[] = ["drive", "stop-ac", "half-roll", "full-roll", "pass-roll"];

/** Every stroke type, in the presets' order. */
export const STROKE_TYPES: readonly StrokeType[] = [
    "single-ball",
    "drive",
    "stop-ac",
    "stop-gc",
    "half-roll",
    "full-roll",
    "pass-roll",
];

/**
 * How the player stands to a stroke type and holds the mallet: where the top hand is at contact, `handsAhead` (m), its
 * horizontal distance ahead of the striker's ball's centre along aim (negative behind); the top and bottom hands'
 * distances from the socket along the shaft (m, 0 < bottom < top); and the top hand's grip tension γ_T and the bottom
 * hand's grip g_B from contact on (in (0, 1]). The shaft's lean at contact follows (stanceLean, P2b.2b.2b.1 design §3).
 */
export interface SwingStance {
    readonly handsAhead: number;
    readonly top: number;
    readonly bottom: number;
    readonly gripTension: number;
    readonly bottomGrip: number;
    /**
     * Whether the hands follow the lean (hands-from-lean design §3): a shot's lean or fist places them by handsForLean,
     * and `top` and `bottom` are that law at the stance's own lean. Absent: the typed hands stand at any lean.
     */
    readonly followsLean?: boolean;
}

/**
 * The swing's shape (design §5.2 step 7), its changes measured against the planned contact speed (P2b.2b.2a design
 * §3.4). The pendulum: over `window` (s) at full `drive` its contribution changes by `speedGain`
 * times that speed. The hands: from their speed at contact (P2b.2b.2a design §3.3), changing by `handGain` times the
 * head's speed over `handWindow` (s) at full `drive`. The dip: whatever `drive`, the hands lower by `handDrop` (m)
 * over `dropTime` (s), rest to rest. The reach: the hands' path travels `handReach` (m) along aim after contact, the
 * default for the shot's own. The bottom hand's push after contact is `guideEffort` (in [0, 1]) of a full
 * restoration of the arc's speed, the default for the shot's own. `handReach` is the push's length. The pendulum
 * phase starts at `pendulumAt` of it, its effort `pendulumEffort`, and the hands travel their arc, `handArcRadius`
 * and `handArcLow` (P2b.2b.2b.2b design §4, §6). Every stroke carries all of these; a push of no length ignores the
 * four that shape it.
 */
export interface SwingDrive {
    readonly speedGain: number;
    readonly window: number;
    readonly handGain: number;
    readonly handWindow: number;
    readonly handDrop: number;
    readonly dropTime: number;
    readonly handReach: number;
    readonly guideEffort: number;
    /** The pendulum phase (P2b.2b.2b.2b design §4.2): its start, a fraction of the push, and its effort. */
    readonly pendulumAt: number;
    readonly pendulumEffort: number;
    /** The hands' arc (design §4.1, §6): its radius (m) and where it is lowest, a fraction of the push. */
    readonly handArcRadius: number;
    readonly handArcLow: number;
}

/**
 * How a stroke type's whole stroke is shaped (P2b.2b.2a design §3, §5.1). `pendulumShare` (in [0, 1]) of the
 * backswing's height comes from the pendulum and the rest from the hands, which start back and up along `handAngle`
 * (rad above horizontal; read only when the share is below 1). `slopeHold` λ (in [0, 1]; P2b.2b.2c.3a design §4.1) is
 * how far the hands hold the shaft's slope against its free swing on the way down: 0 lets the pendulum swing under
 * gravity and the body's effort (`SwingProfile.body.effort`, P2b.2b.2c.1 design §4.4), 1 holds the hands-led slope
 * θ = θ_top + span·σ², and between them the plan blends the two. `handTempo.slow` is the hands' downswing time
 * (s) at intensity 0, which the arms' assist shortens above it (`SwingProfile.body.assist`; firmness design §4);
 * null takes the stroke's own free swing's fall, derived, not fitted. A
 * shot that gives no intensity swings at 0, by gravity alone: no preset carries a default intensity (P2b.2b.2c.1
 * design, Amendments). `followThrough` (s, at least 0; shapes design §8, ruling 14) is how long the bottom hand carries
 * the head on at the push's pace once the top hand stops, before it brings the turn to rest and holds it.
 * `settle` (s, at least 0; wide-shot finish, 2026-12-26), where given, is how long after contact, with
 * `followThrough` added, the hands have brought the whole mallet to rest, once the impact is over.
 * `holdFirmness` ([0, 1]; ruling 15) is how firmly the hands hold the shaft's lean through a push: the share of the
 * grip's couple that bounds the push's pitch hold, 1 the grip's whole couple and 0 no hold.
 */
export interface SwingShape {
    readonly pendulumShare: number;
    readonly handAngle: number;
    readonly handTempo: { readonly slow: number } | null;
    readonly slopeHold: number;
    readonly followThrough: number;
    readonly settle?: number;
    readonly holdFirmness: number;
}

/**
 * The player's swing effort (P2b.2b.2c.1 design §4.4), a torque–velocity law linear in ω, a simplification of
 * Hill's hyperbolic force–velocity relation (Hill 1938): at intensity i the player's torque on the shaft is
 * i·`torque`·max(0, 1 − ω/`speed`), `torque` τ_0 (N·m, ≥ 0) the isometric torque and `speed` ω_max (rad/s, > 0) the
 * shaft's angular speed at which the player can add no more.
 */
export interface SwingEffort {
    readonly torque: number;
    readonly speed: number;
}

/**
 * The arms' assist on a hands-led downswing (firmness design §4), a force–velocity law linear in the hands' speed v,
 * as the shaft's effort is: at intensity i the arms push the hands along their path with i·`force`·max(0, 1 −
 * v/`speed`), `force` F_0 (N, ≥ 0) the arms' isometric swing force and `speed` v_max (m/s, > 0) the hands' speed at
 * which they can add no more.
 */
export interface SwingAssist {
    readonly force: number;
    readonly speed: number;
}

/**
 * A profile's head (P2b.2b.2b.2c design §5.1): a round head of `diameter` (m), a uniform solid; or a rounded box, its
 * face `faceWidth` by `faceHeight` (m) with edges of `edgeRadius` (m), and its measured moment about the shaft
 * `inertiaAboutShaft` (kg·m², Russ's quantity).
 */
export type MalletHeadProfile =
    | { readonly kind: "round"; readonly diameter: number }
    | {
          readonly kind: "box";
          readonly faceWidth: number;
          readonly faceHeight: number;
          readonly edgeRadius: number;
          readonly inertiaAboutShaft: number;
      };

/** The physical part of a player's profile (design §5.1); P3 wraps it into the stored profile. */
export interface SwingProfile {
    readonly mallet: {
        readonly headMass: number;
        readonly headLength: number;
        readonly head: MalletHeadProfile;
        readonly shaftLength: number;
        /** The shaft's mass (kg, ≥ 0), a thin uniform rod (P2b.2b.2b.2c design §4.2). */
        readonly shaftMass: number;
    };
    /**
     * The player's body: the arm mass at the top grip (kg), the reach slack (m), the arm's flex, pendulum push and push
     * (the push intent's cap, N, and its response time constant, s), each hand's and arm's hand–arm chain, and the
     * grip's limit (N; P2b.2b.2b.3 design §5), the backswing's limit θ_max (rad from vertical, in (0, π/2]): the
     * shaft's greatest angle at the top of a backswing, where it meets the groin (P2b.2b.2c.1 design §5), the head's
     * greatest rise (m, > 0) above its contact height at the top of any backswing (firmness design §3),
     * the player's swing effort, shared by every preset (P2b.2b.2c.1 design §4.4), the arms' assist on a hands-led
     * downswing (firmness design §4), and the hands' peak
     * acceleration along aim (m/s², > 0), the advance's ramp W = V/a at the head's planned speed V along aim, a body
     * property the player never sets.
     */
    readonly body: {
        readonly armMass: number;
        readonly reachSlack: number;
        readonly flex: FlexLaw;
        readonly pendulumForce: number;
        readonly pushForce: number;
        readonly pushBodyMass: number;
        readonly chain: HandChain;
        readonly gripLimit: number;
        readonly backswingLimit: number;
        readonly headRiseLimit: number;
        /** The most a shot's lean may pitch the shaft forward (rad, below π/2); absent: π/4, the on-point limit. */
        readonly leanLimit?: number;
        readonly effort: SwingEffort;
        readonly assist: SwingAssist;
        readonly handAcceleration: number;
    };
    readonly stance: Readonly<Record<StrokeType, SwingStance>>;
    readonly drive: Readonly<Record<StrokeType, SwingDrive>>;
    readonly shape: Readonly<Record<StrokeType, SwingShape>>;
}

/**
 * When each action begins, s from contact: negative early, positive late, 0 on time (design §5.2 step 8). The dip is
 * the exception: it is timed from the pendulum's pulse, so it begins arc + dip s from contact, 0 coupled to the pulse
 * (P2b.2b.2c.2d design §4.2).
 */
export interface StrokeTiming {
    readonly arc: number;
    readonly hands: number;
    /** The dip's start, s from the pendulum's pulse (`arc`): negative before it, 0 coupled to it. */
    readonly dip: number;
    /**
     * When the hands' advance begins (P2b.2b.2c.1 design §6), its travel added to the push's over the stroke's
     * handReach (P2b.2b.2c.3a A2 item 8); absent: no advance.
     */
    readonly advance?: number;
}

/** A shot to simulate (design §5.1, product spec §3). */
export interface ShotSetup {
    readonly balls: BallStates;
    readonly striker: BallId;
    readonly croqueted?: BallId;
    readonly stroke: {
        readonly type: StrokeType;
        /** Swing direction, rad from +x, horizontal. */
        readonly aim: number;
        /** The head centre's height at the backswing's top above its height at contact, m (P2b.2b.2a design §3.2). */
        readonly backswing: number;
        /** Effort and tempo, one control in [0, 1] (P2b.2b.2a design §3.1); absent: 0. */
        readonly intensity?: number;
        /**
         * −1 stopped short (the brake) … 0 natural … +1 pushed through, scaling both follow-through pulses. The push
         * goes where the preset puts it: on a swing stroke the pendulum's (force the arc), on a roll the hands' and the
         * push's reach (push the hands along the line). The four follow-throughs are named by it: the brake (a
         * negative drive), the natural (0), the pushed arc (positive on a swing stroke) and the pushed hands
         * (positive on a roll). The engine reads the number only.
         */
        readonly drive: number;
        /**
         * The duration (s) of both follow-through pulses, the pendulum's and the hands' (P2b.2b.2c.2d design §3.2);
         * absent: the preset's `window`. Within [MIN_WINDOW, MAX_WINDOW]. Shorter is sharper: the same change in rate
         * over a shorter time, a higher peak acceleration and jerk. The hold after the pulse keeps the
         * preset's `window`.
         */
        readonly window?: number;
        /** The ball's centre from the face's centre (m): `up` along its upward axis, `side` to the left of aim. */
        readonly contact: { readonly up: number; readonly side: number };
        readonly timing: StrokeTiming;
        /** The hands' travel along aim after contact, m; absent: the preset's `handReach`. */
        readonly handReach?: number;
        /** The bottom hand's push after contact, in [0, 1]; absent: the preset's `guideEffort`. */
        readonly guideEffort?: number;
        /** The pendulum phase's start, a fraction of the push in [0, 1]; absent: the preset's. */
        readonly pendulumAt?: number;
        /** The bottom hand's push in the pendulum phase, in [0, 1]; absent: the preset's. */
        readonly pendulumEffort?: number;
        /**
         * The jab (m, ≥ 0; P2b.2b.2b.3 design §6.1): the hands' planned dip deepens by it on top of the preset's
         * handDrop, on the dip's own timing, to ground the head deliberately; absent: 0.
         */
        readonly jab?: number;
        /**
         * The shot's grip (P2b.2b.2c.3a design §2): each of the stance's top, bottom, gripTension and bottomGrip
         * given here replaces the preset's alone; absent: the preset's.
         */
        readonly grip?: Partial<Omit<SwingStance, "handsAhead" | "followsLean">>;
        /**
         * The fist (hands-from-lean design §2): both hands lowered by FINGER_REACH, on a stance that follows the lean;
         * absent: the type's default, FIST.
         */
        readonly fist?: boolean;
        /**
         * The shaft's lean at contact (rad, forward positive, at most the body's leanLimit; design §2): given, it
         * places the top hand (handsAheadFor at the shot's top and contact); absent: the preset's handsAhead, which a
         * shot moving its top hand or its contact keeps.
         */
        readonly lean?: number;
        /**
         * The feet (m; design §3, A2 item 1): the hands' arc's lowest point along aim from the striker's ball's centre.
         * The toe's offset behind that point varies by player and is taken as zero, not modelled. Absent: the arc is
         * lowest the preset's handArcLow of the push ahead of the hands at contact.
         */
        readonly feet?: number;
        /** The planned slope λ in [0, 1] (design §4.1); absent: the preset's shape's. */
        readonly slopeHold?: number;
        /** The bottom hand's carry after the push (s, at least 0; shapes design §8, ruling 14); absent: the preset's. */
        readonly followThrough?: number;
        /** The hands' hold on the shaft's lean through a push, in [0, 1] (ruling 15); absent: the preset's. */
        readonly holdFirmness?: number;
    };
    readonly live: readonly BallId[];
    readonly continuation: boolean;
    readonly hampered: boolean;
    readonly jumpAttempt: boolean;
    readonly targetHoop?: HoopTarget;
    readonly lawnSpeed: number;
    readonly profile: SwingProfile;
}
