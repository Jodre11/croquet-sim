/**
 * The impact integrator (P2b.1 design §5): semi-implicit (symplectic) Euler at a fixed step over the mallet head, the
 * balls and the turf. Each step:
 * 1. computes every force from the current state: the hands' load (a force table at the socket, or a tracked drive's
 *    two hands, track.ts) and gravity, the shaft's at its own centre (P2b.2b.2b.2c design §4.3), then each closed pair
 *    in pair-list order, then the head–turf pair if the set-up has it (P2b.2b.2b.3 design §4: the turf's columns
 *    under the head, headTurf.ts); a face–ball pair closes with its own Hertzian law (contactLaw.ts closeFace;
 *    P2b.2b.2b.2a design §3.3);
 * 2. updates every velocity from those forces, the head's spin through Euler's equations in its body frame (for a
 *    tracked drive, the swung body's: the mallet (malletBody) and the arm mass, P2b.2b.1 design §3.3);
 * 3. updates every position, and the head's orientation, from the new velocities.
 *
 * Bodies and pairs are visited in a fixed order and forces summed in it, so repeated runs are bit-identical, and
 * set-ups mirrored across a vertical plane give exactly mirrored results. The peg, and a hoop given no make, are
 * immovable: a ball–obstacle pair's force acts on the ball alone. Any other hoop gives (wires that give design,
 * 2027-01-01): from the first touch on a wire of it, its two wires swing together (hoopSwing.ts) under what every ball
 * deals them, and each is met where it then is.
 *
 * The balls stand on the turf bed (turfBed.ts; P2b.2b.2b.2a design §4): each ball–turf pair is its ball's own cells,
 * stepped with the pair, and a ball is in the turf while it holds a cell. The impact ends once a face–ball contact has
 * closed, the drive window has closed, no face–ball, ball–ball or ball–obstacle contact has been closed, and no
 * head–turf contact has held the head other than at rest (P2b.2b.2b.3 design §4.6) while the ball was yet to be
 * struck or the drive yet to be done, for RELEASE_STEPS steps, and no ball in the turf is still bouncing (turfBed.ts
 * isBouncing: its vertical energy measured from rest at the surface on a fresh bed is positive), or at the cap. A head
 * at rest in the turf for RELEASE_STEPS steps before any face contact ends the impact with `impact-head-stopped`. A
 * column first yielding raises `turf-yield` (`follow-turf-yield` in the follow-through). At the end a ball still
 * pressed more than TURF_PIT_DEPTH into its pit raises `impact-turf-pit`. Two balls whose footprints come within a
 * cell of each other while both hold cells throw a RangeError (plan decision 1). Isolated set-ups (tests) may give
 * balls any state and leave the turf out; simulateImpact.ts prepares and validates real ones.
 *
 * A tracked drive (P2b.2b.1 design §3.5) ends on the same conditions, both arcs' windows and the dip (and, with a
 * push, the pendulum phase's start; P2b.2b.2b.2b design §4.2) standing for the drive window, and only once the head
 * is neither closing on any ball within reach (headClosing) nor would reach one ahead of its face within LOOK_AHEAD:
 * a re-contact is integrated, not flagged. With a push it also waits until the hands have started the pendulum
 * phase. Its cap is TRACK_IMPACT_CAP after the planned contact. Each tracked step, once its contacts are resolved,
 * records whether the striker's face–ball pair is closed, for the hands' push intent on the next step (track.ts; primed
 * push design, amendment 1, 2026-11-18).
 *
 * A tracked drive's face–ball pairs meet the whole head, a solid cylinder or a rounded box (contacts.ts
 * headBallContact; P2b.2b.1 design §4.5; P2b.2b.2b.2c design §3): each also records its intervals per region of its
 * head, and a contact off the face raises `impact-off-face` once per ball. A face–ball or head–turf interval that
 * opens deeper than one step's closing could make counts an entry jump (ImpactRun.entryJumps). A force table keeps
 * the face-only contact and neither record.
 *
 * Every step also records whether each pair is in contact (closed, or a face at the rim), building the contact
 * timeline (timeline.ts; P2b.2a design §5); the pairs touching at t = 0 are listed in `touchingAtStart`. Recording
 * only reads the state.
 *
 * A ball–obstacle pair is skipped while the ball cannot yet have reached the obstacle: each ball's horizontal path
 * length is summed, and a pair found open is not evaluated again until the ball has travelled its gap (less
 * WAKE_MARGIN). The filter is exact: a skipped pair is open, so evaluating it would add no force and change no state,
 * and the pairs evaluated are visited, and their forces summed, in the same order. A hoop once struck may come to the
 * ball, so its pairs are then evaluated at every step.
 *
 * With a follow-through (integrateStroke, P2b.2b.2a design §4.1) a tracked drive's loop continues once the impact has
 * ended, the balls removed: the hands and the head–turf pair act on the head until the stroke type's finish, or
 * FOLLOW_CAP after the push's release (the planned contact without a push, or for a push that finds no end). Once the
 * ball has been struck and the drive is done the head's turf contact is the follow-through's to carry, on the same bed (user ruling
 * 2026-10-16), so it does not hold the impact open. The impact's result is fixed before it starts. A hand first
 * reaching its grip's limit raises `grip-limit` in the impact and `follow-grip-limit` in the follow-through
 * (P2b.2b.2b.3 design §5).
 */
import { contactReference } from "../../reference/index";
import { MERGE_SEPARATION } from "../faults";
import {
    giveAt,
    stepSwing,
    strikeSwing,
    swingOf,
    swungTo,
    type Give,
    type HoopBlows,
    type HoopSwing,
} from "../hoopSwing";
import { ZERO, add, cross, dot, horizontal, length, scale, sub, vec3, type Vec3 } from "../math/vec3";
import { rollingDecelAt, type RollingLaw } from "../rollingLaw";
import type { BallId, BallParams, BallState, BallStates, Hoop } from "../types";
import { hoopLateral } from "../world";
import {
    carrySpring,
    closeFace,
    frictionStep,
    hertzEnergy,
    hertzForce,
    hertzTangent,
    normalForce,
    type HertzClosure,
    type PairLaw,
} from "./contactLaw";
import {
    HEAD_TURF_KEY,
    OFF_FACE,
    faceClearance,
    headBallContact,
    headClosing,
    headLowestPoint,
    obstacleContact,
    obstacleGap,
    outOfReach,
    pairContact,
    pairList,
    pairTouching,
    pointVelocity,
    regionsOf,
    type HeadRegion,
    type ObstacleGeometry,
    type Pair,
    type Penetration,
} from "./contacts";
import { HEAD_REST_SPEED, headTurfLoad, newHeadTurfBed, type HeadTurfBed, type HeadTurfLoad } from "./headTurf";
import { barClearance, barGaps, fastest, type Bar } from "./malletBars";
import { angularAcceleration, integrateOrientation, rotate, rotateInverse } from "./rigidBody";
import {
    closeTimeline,
    emptyTimeline,
    inGap,
    noteClearance,
    recordStep,
    type FaceStep,
    type PairTimeline,
} from "./timeline";
import {
    bedEnergy,
    bedLoad,
    bedRelax,
    freshBed,
    heldDepth,
    isBouncing,
    newBallBed,
    springEnergy,
    type BallBed,
    type FreshBed,
} from "./turfBed";
import {
    advanceChains,
    anchoredTime,
    handLoad,
    handsApex,
    handsAt,
    holdPendulum,
    reanchor,
    releaseLift,
    retimeFinish,
    brakedAt,
    CATCH_UP_END,
    endCatchUp,
    followBall,
    brakeLate,
    settleHands,
    type RestingBall,
    releaseOf,
    newGripState,
    pathAt,
    plannedTime,
    swungOf,
    type ArmChain,
    type ArmChainState,
    type ChainMassState,
    type GripState,
    type HandLoad,
    type PreparedTrack,
    type SwungBody,
} from "./track";
import type {
    BarHit,
    BedLaw,
    ContactInterval,
    DriveSample,
    FaceLaw,
    ForceDrive,
    HeadState,
    HeadTurfLaw,
    HoopLeft,
    ImpactEvent,
    ImpactRun,
    MalletHead,
} from "./types";

/**
 * Integration step (s): about 1/100 of the shortest sourced contact duration, 0.5 ms (the lower bound of the ball–ball
 * contact time, contact.json), confirmed by the convergence test. A constant of the engine version, never adapted to
 * the input, so the step count and results are identical across runs. Pre-flight: halving it moves the scenarios'
 * handovers by at most 1.5e-3 of the head speed (3.1e-3 at 1e-5 s); errors fall first-order with dt.
 */
export const IMPACT_DT = 5e-6;

/**
 * Consecutive steps without a closed face–ball, ball–ball or ball–obstacle contact, or a head–turf contact holding
 * the head other than at rest before the strike and the drive's end (see the file header), after which the impact
 * may end; also how long a head must rest in the turf before any face contact to end it. A numerical allowance for a
 * contact to re-close (a croquet stroke's balls part and meet again), not physical. Pre-flight: ×4 moves no ball's
 * state 50 ms after the strike by more than 2.8e-4 of the head speed.
 */
export const RELEASE_STEPS = 50;

/**
 * Longest impact (s); reaching it ends the impact with an `impact-cap` event rather than hanging. Pre-flight: 5× the
 * longest fuzz impact (11.6 ms); a head that never reaches the ball (a whiff) runs to it.
 */
export const IMPACT_CAP = 0.06;

/**
 * Longest impact (s) of a tracked drive after its planned contact (P2b.2b.1 design §3.5), a user decision
 * (2026-10-05). After the strike the bottom hand's rate guide steers the head back towards the planned arc, so a
 * drive's follow-through catches the striker's ball again (four hits in all at 2 m/s); the cap lets every re-hit be
 * integrated. In the preset sweep the longest impact that ends by itself is a drive's, 314.6 ms after contact
 * (pre-flight; 324.8 ms before the check to rest); 0.45 s is about 43 % over it. A force table keeps IMPACT_CAP.
 */
export const TRACK_IMPACT_CAP = 0.45;

/**
 * How long (s) the striker's face–ball pair stays open, in one interval, for its parting to be confirmed: a check's
 * hands' path then restarts from the head (roll launch design §3.1d, amendment 6; the user's "Confirmed parting",
 * 2026-11-16; other strokes' restart is YIELD_AFTER's), and a catch-up can end.
 * Numerical, not physical: it separates the partings the strike closes again (at the reference values Table 6's
 * longest, C3H's, 0.39 ms) from the gaps before Gugan's second contact (C25P's 0.76 ms the shortest), the restart
 * confirmation design (gap G2, 2026-11-17). Its first value, 1 ms, lay inside the second range and let the hands
 * drive C25's head and striker's ball for 40 ms.
 */
export const RESTART_HOLD = 0.0005;

/**
 * How long (s) after the striker's ball first starts to leave the face the hands give up a plan the strike has slowed
 * the head from, whether or not the face has parted (yielding hands, the user's ruling 2026-12-24): in every stroke but
 * a check, whose path restarts at its confirmed parting. Without it a face that stays on the ball never restarts the
 * path, and the arms haul the head back to its pace before the strike with the ball on it (C10F at the filmed descent,
 * up to 180 N). Until engine 0.66.0 a parting held for RESTART_HOLD restarted these strokes too, sooner: a gap that
 * lasts about that long made the full roll jump by a tenth between two powers. Unsourced; chosen by outcome, and any
 * value from 0.6 to 1.25 ms misses the filmed striker's speeds by much the same (gap register, 2026-12-24).
 */
export const YIELD_AFTER = 0.001;

/**
 * How far (m) clear of the striker's ball the face is once a confirmed parting ends the hands' catch-up early
 * (endCatchUp): hands that go on speeding up a head that is off the ball hit it again. Unsourced; chosen by outcome (gap
 * register, "The hands catch up after the strike").
 */
export const CATCH_UP_GAP = 0.001;

/**
 * Depth (m) below the turf plane past which a head with the head–turf pair raises `impact-head-deep` (P2b.2b.2b.3
 * design §4.4; reference/contact.json): a stroke gone beyond a graze, which has probably damaged the lawn.
 */
export const HEAD_DEEP_LIMIT = contactReference.headDeepLimit.value;

/**
 * Slack (m) of the re-entry guard (P2b.2b.1 design §4.5): a contact may open up to one step's closing |v_n|·dt deep,
 * plus this. Numerical, not physical: it covers the first step's second-order closing (a curved surface's or the
 * head's turn, about (v·dt)²/R, under 1e-7 m at 10 m/s) and rounding, and is 1/15,000 of the 15 mm at which the
 * catapult's contact opened.
 */
export const ENTRY_SLACK = 1e-6;

/**
 * Horizon (s) of the tracked end rule's look-ahead (design §3.5): the impact runs on while the front face would reach
 * a ball ahead of it within this time. A modelling bound, not physical: a head slowed below the striker's ball by the
 * strike, catching it again, is integrated.
 */
export const LOOK_AHEAD = 0.03;

/**
 * How long after the push's release (s; shapes design §8, ruling 12; the planned contact without a push, or for a
 * push that finds no end) the follow-through may run before it ends with `follow-cap` (P2b.2b.2a design §4.2; P2b.2b.2c.3b.1 design §5). A
 * modelling bound, not physical: a safety net that must not cut a planned finish short, counted from where the finish
 * starts; a finish slower than that still caps, and is flagged.
 */
export const FOLLOW_CAP = 1;

/** Spacing (s) of the stroke's samples (P2b.2b.2a design §4.3). Numerical: 1 ms moves a 3 m/s head 3 mm. */
export const FOLLOW_SAMPLE = 1e-3;

/**
 * How long (s) a settled finish holds its mallet before the stroke ends, where it is not at rest sooner, its last
 * tremor (about 2 mm either way in its last 0.1 s, 5 mm at the hardest powers) not waited for. Numerical, not physical.
 */
export const SETTLE_HOLD = 0.4;

/** Speed (m/s) below which a check's head is at rest (P2b.2b.2a design §4.2). Numerical, not physical. */
export const FINISH_SPEED = 1e-3;

/**
 * Depth (m) of a held cell past which an impact's end raises `impact-turf-pit` (P2b.2b.2b.2a design §4.6). A
 * modelling bound, not physical: the handover discards a pit, and one deeper than this is a result to look at.
 */
export const TURF_PIT_DEPTH = 1e-3;

/**
 * Slack (m) subtracted from a ball–obstacle pair's gap before it is skipped (see the file header). Numerical, not
 * physical: it covers the drift between a ball's summed path length (the travel sum's own rounding included) and its
 * rounded position updates. A step rounds each horizontal coordinate by at most half an ulp (about 2e-15 m on a
 * full-size lawn), so the ball's distance from an obstacle by at most √2 times that per step. The drift accumulates
 * over the run's steps: at the default IMPACT_DT and IMPACT_CAP (12,000 steps) it stays near 1e-11 m, so the margin
 * keeps about 100× headroom. A tracked drive's longest impact, a 150 ms lead-in and TRACK_IMPACT_CAP (120,000 steps),
 * would reach about 1e-10 m at the same rate, 10× headroom; the probe measured 6.55e-12 m over a 120,000-step one
 * (P2b.2b.2a design §4.4). The follow-through has no balls to wake. A test's finer step, on coordinates under 1 m,
 * drifts less.
 */
const WAKE_MARGIN = 1e-9;

const UP = vec3(0, 0, 1);

/** A ball entering the integrator: its state and its turf bed's law (null: no turf under it, for isolated tests). */
export interface ImpactBall {
    readonly id: BallId;
    readonly state: BallState;
    readonly turf: BedLaw | null;
    /**
     * The lawn's rolling law under the ball, phase 2's (impact drag design §1): its couple slows a ball on the bed
     * through the impact as the lawn slows it after; absent (isolated set-ups), none.
     */
    readonly rolling?: RollingLaw;
}

/** An obstacle in the impact: its geometry at rest and its ball–obstacle law (P2b.2a design §4). */
export interface ImpactObstacle extends ObstacleGeometry {
    readonly law: PairLaw;
    /** The hoop it is a wire of, where that gives, and which wire: 1 for uprightsOf's first, −1 for its second. */
    readonly wire?: { readonly hoop: Hoop; readonly side: 1 | -1 };
}

/** Everything the integrator needs, every law already solved. */
export interface ImpactSetup {
    readonly head: MalletHead;
    readonly start: HeadState;
    /** The hands: a force table, or a tracked drive prepared once (track.ts). */
    readonly drive: ForceDrive | PreparedTrack;
    /** The face's law: each closure's k and c follow from it (P2b.2b.2b.2a design §3.3). */
    readonly face: FaceLaw;
    readonly ballBall: PairLaw;
    readonly ball: BallParams;
    readonly gravity: number;
    /** In BALL_IDS order. */
    readonly balls: readonly ImpactBall[];
    /**
     * Hoop uprights, then the peg (obstaclesOf order); every ball is paired with each; pairs a ball cannot yet reach
     * are skipped.
     */
    readonly obstacles: readonly ImpactObstacle[];
    /** The bars the mallet may meet, and its law against each; absent, it meets none. */
    readonly bars?: readonly { readonly bar: Bar; readonly law: PairLaw }[];
    /**
     * The head–turf law (P2b.2b.2b.3 design §4), or null to leave the pair out: prepareImpact gives a tracked drive
     * the law of the turf under its head and a force table none. Isolated set-ups (tests) may give any head the pair.
     */
    readonly headTurf: HeadTurfLaw | null;
    /**
     * The balls `dt` (s) after the impact's end, carried on from `balls` (the run's at its end) by phase 2's own motion
     * with no head (soft follow-through design §2.1); absent, they are carried on in a straight line at their velocity.
     * `hoops` are those the impact has set swinging, as they then are.
     */
    readonly project?: (balls: BallStates, dt: number, hoops?: readonly HoopLeft[]) => BallStates;
}

/** One closed pair in one step, as the probe sees it: forces applied during the step, on body B. */
export interface ContactSample {
    readonly key: string;
    readonly normal: Vec3;
    readonly depth: number;
    readonly normalForce: number;
    readonly tangentialForce: Vec3;
    readonly spring: Vec3;
    readonly law: PairLaw;
    /** The pair's stored normal energy (J): ½·k·δ², the face's (2/5)·k·δ^{5/2}, or the bed's Σ ½·A·k_w·w². */
    readonly storedEnergy: number;
    /** A face–ball pair's closing speed at its closure (m/s), which set its k and c; absent for other pairs. */
    readonly closingSpeed?: number;
}

/** The state after one step (t is its end), with the drive and contact forces applied during it. */
export interface ImpactSnapshot {
    readonly t: number;
    /** The hands' force: the force table's value, or a tracked drive's F. */
    readonly drive: Vec3;
    readonly head: HeadState;
    /** In setup order. */
    readonly balls: readonly BallState[];
    readonly contacts: readonly ContactSample[];
    /**
     * A tracked drive's F, its feed-forward parts and each hand's force (P2b.2b.1 design §3.7); absent otherwise. Once
     * the flex has taken hold, until a stop's hold, also each hand–arm chain's masses after the step (gate round 3
     * ruling, 2026-10-11; the bottom's null once it has let go). Through a push, also the push intent within the
     * feed-forward (HandLoad's `intent`), absent where it is nil. From contact, also the arms' hold weight in the
     * step (HandLoad's `hold`; P2b.2b.2c.3b.1 design §2).
     */
    readonly hand?: {
        readonly force: Vec3;
        readonly feedForward: Vec3;
        readonly top: Vec3;
        readonly bottom: Vec3;
        readonly intent?: Vec3;
        readonly hold?: number;
        readonly chains?: { readonly top: ArmChainState | null; readonly bottom: ArmChainState | null };
    };
    /** The turf's total force on the head (zero while the pair is open); absent without the head–turf pair. */
    readonly headTurf?: Vec3;
}

/**
 * A follow-through step's end state (t is its end), with the hands' feed-forward and each hand's force applied during
 * it, and each hand's slid offset after the step's hands (m, in the head's frame; null until the hand first saturates).
 * Also, as the impact's snapshot reports them, the arms' hold weight in the step where the hands flex (HandLoad's
 * `hold`) and the hand–arm chains after it until a stop's hold (P2b.2b.2c.3b.1 design §2).
 */
export interface FollowSnapshot {
    readonly t: number;
    readonly head: HeadState;
    readonly feedForward: Vec3;
    readonly top: Vec3;
    readonly bottom: Vec3;
    readonly offsets: { readonly top: Vec3 | null; readonly bottom: Vec3 | null };
    readonly hold?: number;
    readonly chains?: NonNullable<ImpactSnapshot["hand"]>["chains"];
}

/**
 * Measurement seam: `step` is called after every impact step (tests and scripts/impactProbe.ts), `follow`, where
 * given, after every follow-through step.
 */
export interface ImpactProbe {
    step(snapshot: ImpactSnapshot): void;
    follow?(snapshot: FollowSnapshot): void;
}

/** Options of an impact. `dt` and `cap` exist for tests (convergence, isolated cases). */
export interface ImpactOptions {
    readonly dt?: number;
    /** An absolute time (s) that overrides IMPACT_CAP or a tracked drive's contactAt + TRACK_IMPACT_CAP. */
    readonly cap?: number;
    readonly probe?: ImpactProbe;
}

/**
 * A follow-through's flags (P2b.2b.2a design §4.1): the cap reached, the head driven past HEAD_DEEP_LIMIT, or a hand
 * first reaching its grip's limit in the follow-through (P2b.2b.2b.3 design §4.6), or a column of the head's turf first
 * yielding in the follow-through.
 */
export type FollowFlag = "follow-cap" | "follow-head-deep" | "follow-grip-limit" | "follow-turf-yield";

/** The head at time t (s from t = 0). */
export interface StrokeState {
    readonly t: number;
    readonly head: HeadState;
}

/** A tracked stroke's impact and follow-through (P2b.2b.2a design §4.1); times in s from t = 0. */
export interface FollowThrough {
    /**
     * The head every FOLLOW_SAMPLE from t = 0, at the first step at or after the downswing's release when that falls
     * after t = 0 (a lead longer than the downswing), at the impact's end, after a stop's first held step, and at the
     * finish.
     */
    readonly samples: readonly StrokeState[];
    readonly impactEnd: number;
    readonly finish: number;
    readonly flags: readonly FollowFlag[];
    /**
     * The push's advance (P2b.2b.2c.1 design §6; P2b.2b.2c.3a A2 item 8): its start and end, where its own travel
     * ends. Present only when
     * it started before the finish, so every run without one keeps its shape to the bit.
     */
    readonly advanced?: { readonly start: number; readonly end: number };
    /** What the mallet first hit after the impact's end, besides the lawn; absent where there is nothing. */
    readonly barsHit?: readonly BarHit[];
    /** The blows it dealt the hoops that give after the impact's end; absent where there are none. */
    readonly blows?: readonly HoopBlows[];
}

/** integrateStroke's result: the impact as integrate returns it, and its follow-through if asked for. */
export interface StrokeRun {
    readonly run: ImpactRun;
    readonly follow: FollowThrough | null;
}

/**
 * The downswing's release (s from t = 0; P2b.2b.2a design §4.3), where the trace takes a sample off its grid when
 * the release falls after t = 0: −∞ for a path with no downswing.
 */
function releaseTime(plan: PreparedTrack): number {
    const down = plan.arc.downswing;
    return down === undefined ? 0 - Infinity : plan.arc.contactAt + down.release;
}

/** A stroke's finish (P2b.2b.2a design §4.2; P2b.2b.2c.3a A2 item 7; shapes design §2, which removed "carry"). */
export type FinishKind = "swing" | "check";

/** The finish of `plan` (P2b.2b.2c.3a A2 item 7; shapes design §2): a brake (α < 0) a check, else a swing. */
export function finishKind(plan: PreparedTrack): FinishKind {
    return plan.arc.alpha < 0 ? "check" : "swing";
}

/**
 * A swing's finish watch (shapes design §2): whether its pitch rate has risen above 0, gaining, since the release, and
 * the rate at the last step read.
 */
interface SwingWatch {
    risen: boolean;
    last: number | null;
    /** Whether the blow off a ball held against an obstacle threw the head back. */
    thrown: boolean;
}

/**
 * True once the head in `state` at time t has reached its finish (P2b.2b.2a design §4.2; shapes design §2), the plan's
 * instants read at `planned`, the instant its re-anchored plan plays at t (plannedTime; roll launch design §3.1).
 * - A swing with nothing released (no push, λ = 0): at the pendulum's apex, its pitch rate about n at or below zero.
 * - A push: once the bottom hand holds its carry at rest (push.freed; shapes design §8, ruling 14). A push whose plan
 *   never reaches its length has no release and never finishes: it runs to the cap.
 * - A swing released at releaseOf with no push: at the mallet's apex after it, the first step whose rate, having risen
 *   above 0 since the release (`watch`), is back at or below 0. A rise counts only while the rate gains: a rate
 *   carried positive through the release and dying away is not the swing's. If it never rises, at the release.
 * - A swing thrown back off a ball held against an obstacle (`watch.thrown`): once the hands have brought it to rest.
 * - A check: at rest relative to the hands once any push's hands are at their apex.
 */
function finished(
    kind: FinishKind,
    plan: PreparedTrack,
    state: HeadState,
    t: number,
    planned: number,
    watch: SwingWatch,
): boolean {
    const { push } = plan;
    const braked = brakedAt(plan);
    if (braked !== null && t >= braked) {
        // The soft-shot brake's clock has stopped the plan short of the ball (soft brake design), or the hands have
        // settled it (settleHands): the held mallet's last tremor is then not waited for beyond SETTLE_HOLD.
        if (plan.arc.settle !== undefined && t >= braked + SETTLE_HOLD) {
            return true;
        }
        return length(sub(state.velocity, handsAt(plan, t).velocity)) < FINISH_SPEED;
    }
    if (kind === "check") {
        // Moving hands carry a held head with them, at rest relative to them at once: wait for the hands' apex, or,
        // where a full brake stops them short of the push's length (soft roll brake, 2026-12-07), their brake's end.
        const apex = push === null ? null : (handsApex(push) ?? (push.end === null ? brakeEnd(plan) : null));
        if (push !== null && (apex === null || planned < apex)) {
            return false;
        }
        return length(sub(state.velocity, handsAt(plan, t).velocity)) < FINISH_SPEED;
    }
    const rate = dot(state.angularVelocity, plan.axis);
    if (watch.thrown) {
        return rate > 0;
    }
    const release = releaseOf(plan);
    if (release === null) {
        return push === null && rate <= 0;
    }
    if (push !== null) {
        return planned >= (push.freed as number);
    }
    if (planned < release) {
        return false;
    }
    const gaining = watch.last !== null && rate > watch.last;
    watch.last = rate;
    if (rate > 0) {
        watch.risen ||= gaining;
        return false;
    }
    if (watch.risen) {
        return true;
    }
    return true;
}

/**
 * The probe's copy of `grip`'s hand–arm chains (gate round 3 ruling, 2026-10-11): nothing before the flex takes hold
 * or once a stop's hold has let them go.
 */
function chainsOf(grip: GripState): { readonly chains?: NonNullable<ImpactSnapshot["hand"]>["chains"] } {
    if (grip.topChain === null) {
        return {};
    }
    const mass = (m: ChainMassState): ChainMassState => ({ position: m.position, velocity: m.velocity });
    const copy = (arm: ArmChain | null): ArmChainState | null =>
        arm === null
            ? null
            : { forearm: mass(arm.forearm), hand: mass(arm.hand), fingers: mass(arm.fingers), preload: arm.preload };
    return { chains: { top: copy(grip.topChain), bottom: copy(grip.bottomChain) } };
}

/** The drive at time t: linear between samples, the last sample's force at its own time, and zero after it. */
export function driveAt(drive: readonly DriveSample[], t: number): Vec3 {
    const last = drive[drive.length - 1] as DriveSample;
    if (t > last.t) {
        return ZERO;
    }
    let i = 0;
    while (i + 1 < drive.length && (drive[i + 1] as DriveSample).t <= t) {
        i++;
    }
    const s = drive[i] as DriveSample;
    if (i + 1 === drive.length) {
        return s.force;
    }
    const next = drive[i + 1] as DriveSample;
    return add(s.force, scale(sub(next.force, s.force), (t - s.t) / (next.t - s.t)));
}

interface PairState {
    readonly pair: Pair;
    /**
     * The pair's linear law; null for a face–ball pair, whose law follows from its closure, and for a ball–turf pair,
     * the ball's bed.
     */
    readonly law: PairLaw | null;
    /** A face–ball pair's closure while it is closed (design §3.3); null while open, and for every other pair. */
    closure: HertzClosure | null;
    /** Elastic tangential displacement ξ; cleared whenever the pair is open. */
    spring: Vec3;
    /** The tangential stiffness ξ last carried (carrySpring); 0 while the pair is open. */
    tangent: number;
    /** Whether the pair slid on its last closed step (frictionStep); false while it is open. */
    slid: boolean;
    /** The contact normal (from A to B) at the pair's last closed step; ZERO until it first closes. */
    normal: Vec3;
    peak: number;
    /** The pair's contact timeline. */
    readonly line: PairTimeline;
    /** A ball–obstacle pair is skipped while ball B's path length is below this (m); 0 for every other pair. */
    wakeAt: number;
    /**
     * A tracked drive's face–ball pair: its timeline per head region, in its head's regions' order (regionsOf; design
     * §4.5); null for every other pair and for a force table.
     */
    readonly regions: readonly PairTimeline[] | null;
}

function lawOf(setup: ImpactSetup, pair: Pair): PairLaw | null {
    switch (pair.kind) {
        case "face-ball":
            return null;
        case "ball-ball":
            return setup.ballBall;
        case "ball-turf":
            return null;
        case "ball-obstacle":
            return (setup.obstacles[pair.a] as ImpactObstacle).law;
    }
}

/**
 * One step's forces and torques, summed in pair-list order: on the head (world frame) and on each ball.
 */
interface StepLoads {
    headForce: Vec3;
    headTorque: Vec3;
    readonly forces: Vec3[];
    readonly torques: Vec3[];
}

/** A hoop that gives, in the impact. */
interface LiveHoop {
    readonly hoop: Hoop;
    readonly swing: HoopSwing;
    /** Whether a ball has touched it: until then it stands still. */
    struck: boolean;
    /** How it gives at the height (m) last asked for. */
    height: number;
    give: Give | null;
}

/** A place on a hoop that gives: how many half spans out of its middle, 1 at its first wire and −1 at its second. */
interface Side {
    readonly of: LiveHoop;
    readonly side: number;
}

/** The live hoop `hoop` of `hoops`, put among them if it is not there; null where it is rigid. */
function liveHoop(hoops: LiveHoop[], hoop: Hoop | null | undefined): LiveHoop | null {
    if (hoop?.make === undefined) {
        return null;
    }
    let of = hoops.find((h) => h.hoop.id === hoop.id);
    if (of === undefined) {
        of = { hoop, swing: swingOf(hoop, hoop.make), struck: false, height: NaN, give: null };
        hoops.push(of);
    }
    return of;
}

/** The hoops of `obstacles` that give, each once, and for each obstacle its wire, null where it is rigid. */
function liveHoops(obstacles: readonly ImpactObstacle[]): { hoops: LiveHoop[]; wires: (Side | null)[] } {
    const hoops: LiveHoop[] = [];
    const wires = obstacles.map(({ wire }): Side | null => {
        const of = liveHoop(hoops, wire?.hoop);
        return wire === undefined || of === null ? null : { of, side: wire.side };
    });
    return { hoops, wires };
}

/** How `live` gives `height` (m) above the lawn. */
function giveOf(live: LiveHoop, height: number): Give {
    if (live.give === null || live.height !== height) {
        live.height = height;
        live.give = giveAt(live.swing.modes, height);
    }
    return live.give;
}

/** How far a hoop has moved at `side`, `height` (m) above the lawn, or (`rate` 1) how fast it is moving there. */
function wireMoved({ of, side }: Side, height: number, rate: 0 | 1): Vec3 {
    const give = giveOf(of, height);
    const read = (way: number): number => swungTo(of.swing, give, way, rate);
    const across = scale(hoopLateral(of.hoop), read(0) + side * read(1));
    return add(across, scale(of.hoop.normal, read(2) + side * read(3)));
}

/** Deals a hoop the blow `blow` (N·s) at `side`, `height` (m) above the lawn; returns its share of each of the Ways. */
function strikeWire({ of, side }: Side, height: number, blow: Vec3): readonly number[] {
    const give = giveOf(of, height);
    const [across, along] = [dot(blow, hoopLateral(of.hoop)), dot(blow, of.hoop.normal)];
    const shares = [across, side * across, along, side * along];
    of.struck = true;
    shares.forEach((share, way) => strikeSwing(of.swing, give, way, share));
    return shares;
}

/** No struck wire moves faster (m/s) than this. Numerical: it decides only how often the mallet is looked for. */
const WIRE_FASTEST = 30;

/** A bar about the mallet, as the stroke goes on. */
interface LiveBar {
    readonly bar: Bar;
    readonly law: PairLaw;
    /** Its hoop, null where it stands still. */
    readonly of: LiveHoop | null;
    /** The step before which the mallet cannot reach it. */
    wakeAt: number;
    /** How high (m) and how many half spans out the mallet was last nearest it. */
    height: number;
    side: number;
}

/** The mallet among the bars about it: what it has hit, and by hoop the blows it has dealt since step `noted`. */
interface MalletAmong {
    readonly bars: readonly LiveBar[];
    readonly hits: BarHit[];
    readonly blows: Map<string, number[]>;
    noted: number;
}

/**
 * The bars of `setup` about its mallet, their hoops put among `hoops`. A hoop or the peg the mallet is already in at the
 * start is left out: it would have met it on the way to the ball.
 */
function malletAmong(setup: ImpactSetup, hoops: LiveHoop[]): MalletAmong {
    const given = setup.bars ?? [];
    const inside = given.filter(({ bar }) => barClearance(setup.start, setup.head, bar) < 0).map(({ bar }) => bar.of);
    const bars = given
        .filter(({ bar }) => !inside.includes(bar.of))
        .map(({ bar, law }) => ({
            bar,
            law,
            of: liveHoop(hoops, bar.hoop),
            wakeAt: 0,
            height: setup.start.position.z,
            side: bar.sides[0],
        }));
    return { bars, hits: [], blows: new Map(), noted: Infinity };
}

/** Adds to `loads` what the mallet in `state` meets of the bars of `among` in step `step`, and deals them the same. */
function applyBars(
    among: MalletAmong,
    state: HeadState,
    head: MalletHead,
    dt: number,
    loads: StepLoads,
    step: number,
): void {
    for (const live of among.bars) {
        const { bar, law, of } = live;
        if (step < live.wakeAt) {
            continue;
        }
        const swinging = of !== null && of.struck;
        const moved = swinging ? wireMoved({ of, side: live.side }, live.height, 0) : ZERO;
        let least = Infinity;
        for (const { gap, normal, point, at } of barGaps(state, head, bar, moved)) {
            const side = bar.sides[0] + at * (bar.sides[1] - bar.sides[0]);
            const height = point.z;
            if (gap < least) {
                least = gap;
                live.height = height;
                live.side = side;
            }
            // Pressed where it is nearest, it is met as it has moved there, so that it gives back no more than it took.
            const there = swinging ? sub(wireMoved({ of, side }, height, 0), moved) : ZERO;
            const depth = dot(there, normal) - gap;
            if (depth <= 0) {
                continue;
            }
            const touch = add(point, scale(normal, bar.radius));
            const going = pointVelocity(state.position, state.velocity, state.angularVelocity, touch);
            const given = swinging ? wireMoved({ of, side }, height, 1) : ZERO;
            const load = normalForce(law, depth, 0 - dot(sub(going, given), normal));
            if (load === 0) {
                continue;
            }
            const force = scale(normal, load);
            loads.headForce = add(loads.headForce, force);
            loads.headTorque = add(loads.headTorque, cross(sub(touch, state.position), force));
            if (!among.hits.some(({ id }) => id === bar.of)) {
                among.hits.push({ id: bar.of, t: step * dt });
            }
            if (of !== null) {
                const shares = strikeWire({ of, side }, height, scale(force, 0 - dt));
                if (step >= among.noted) {
                    const noted = among.blows.get(bar.of) ?? [];
                    noted.push((step - among.noted) * dt, height, ...shares);
                    among.blows.set(bar.of, noted);
                }
            }
        }
        // Neither the mallet nor the wire goes faster than this before it is looked at again.
        const closing = 2 * fastest(state, head) + 1 + (swinging ? WIRE_FASTEST : 0);
        live.wakeAt = step + Math.max(1, Math.floor(least / (closing * dt)));
    }
}

/** The struck of `hoops`, as they now swing. */
function hoopsLeft(hoops: readonly LiveHoop[]): HoopLeft[] {
    return hoops
        .filter(({ struck }) => struck)
        .map(({ hoop, swing }) => ({ id: hoop.id, swing: Float64Array.from(swing.state) }));
}

/**
 * The normal and tangential force of one closed face–ball, ball–ball or ball–obstacle pair (the ball–turf pair is the
 * bed's, bedLoad), from the current state; returns the normal force (N). Advances the pair's tangential spring, adds
 * the force to body B and its reaction to body A (the head or the other ball; an obstacle's is the caller's), and
 * appends the pair as the probe sees it to `samples` (null without a probe). `wire` is an obstacle's velocity.
 */
function applyPair(
    p: PairState,
    face: FaceLaw,
    contact: Penetration,
    head: HeadState,
    balls: readonly BallState[],
    dt: number,
    loads: StepLoads,
    samples: ContactSample[] | null,
    wire: Vec3,
): number {
    const { pair } = p;
    const sb = balls[pair.b] as BallState;
    const sa = pair.kind === "ball-ball" ? (balls[pair.a] as BallState) : null;
    // u: velocity of B's material point at the contact relative to A's.
    const va =
        pair.kind === "face-ball"
            ? pointVelocity(head.position, head.velocity, head.angularVelocity, contact.point)
            : sa
              ? pointVelocity(sa.position, sa.velocity, sa.angularVelocity, contact.point)
              : wire;
    const u = sub(pointVelocity(sb.position, sb.velocity, sb.angularVelocity, contact.point), va);
    const along = dot(u, contact.normal);
    let law: PairLaw;
    let normal: number;
    let storedEnergy: number;
    if (pair.kind === "face-ball") {
        if (p.closure === null) {
            p.closure = closeFace(face, 0 - along);
        }
        law = hertzTangent(p.closure, contact.depth);
        normal = hertzForce(p.closure, contact.depth, 0 - along);
        storedEnergy = hertzEnergy(p.closure, contact.depth);
    } else {
        law = p.law as PairLaw;
        normal = normalForce(law, contact.depth, 0 - along);
        storedEnergy = 0.5 * law.stiffness * contact.depth * contact.depth;
    }
    const slip = sub(u, scale(contact.normal, along));
    // ξ carried over onto the current tangent plane (and held to its force if k_t grew), then advanced by the slip.
    const carried = carrySpring(p.spring, contact.normal, p.tangent, law.tangentialStiffness);
    const tangential = frictionStep(law, carried, slip, dt, normal, p.slid);
    p.spring = tangential.spring;
    p.tangent = law.tangentialStiffness;
    p.slid = tangential.sliding;
    p.normal = contact.normal;
    const force = add(scale(contact.normal, normal), tangential.force);
    loads.forces[pair.b] = add(loads.forces[pair.b] as Vec3, force);
    loads.torques[pair.b] = add(loads.torques[pair.b] as Vec3, cross(sub(contact.point, sb.position), force));
    if (pair.kind === "face-ball") {
        loads.headForce = sub(loads.headForce, force);
        loads.headTorque = sub(loads.headTorque, cross(sub(contact.point, head.position), force));
    } else if (sa) {
        loads.forces[pair.a] = sub(loads.forces[pair.a] as Vec3, force);
        loads.torques[pair.a] = sub(loads.torques[pair.a] as Vec3, cross(sub(contact.point, sa.position), force));
    }
    samples?.push({
        key: pair.key,
        normal: contact.normal,
        depth: contact.depth,
        normalForce: normal,
        tangentialForce: tangential.force,
        spring: tangential.spring,
        law,
        storedEnergy,
        ...(p.closure === null ? {} : { closingSpeed: p.closure.speed }),
    });
    return normal;
}

/** The head–turf pair while the impact runs (P2b.2b.2b.3 design §4). */
interface HeadTurfState {
    /** The law's state: the columns, their sets and entry floors, and the horizontal spring (headTurf.ts). */
    readonly bed: HeadTurfBed;
    peak: number;
    readonly line: PairTimeline;
    /** Slip distance (m) at the resistance's centre: the head's material's horizontal speed there·dt, summed. */
    slide: number;
}

/** A tracked impact's entry jumps (design §4.5), as ImpactRun.entryJumps reports them. */
interface EntryJumps {
    count: number;
    worst: number;
    readonly keys: string[];
}

/**
 * Counts an entry jump (design §4.5) when a contact opens `depth` deep, deeper than one step's closing at normal speed
 * `closing` could make, plus ENTRY_SLACK; `key` names the pair (and region), t is the step's start.
 */
function noteEntry(jumps: EntryJumps, depth: number, closing: number, dt: number, key: string, t: number): void {
    const excess = depth - (Math.abs(closing) * dt + ENTRY_SLACK);
    if (excess > 0) {
        jumps.count += 1;
        jumps.worst = Math.max(jumps.worst, excess);
        jumps.keys.push(`${key}@${t}`);
    }
}

/**
 * Records one step of a face–ball pair per head region (design §4.5): in contact on `region` with normal force
 * `force`, and out of contact on every other, each with the face's record of the step `face`; nothing for a pair
 * without regions.
 */
function recordRegions(
    lines: readonly PairTimeline[] | null,
    names: readonly HeadRegion[],
    region: HeadRegion | null,
    force: number,
    t: number,
    face: FaceStep | undefined,
): void {
    if (lines === null) {
        return;
    }
    for (let i = 0; i < names.length; i++) {
        const on = names[i] === region;
        recordStep(lines[i] as PairTimeline, on, on ? force : 0, t, face);
    }
}

/**
 * The head–turf pair in one step (P2b.2b.2b.3 design §4): the turf's columns under the head bear on it, and its
 * ploughing and the sole's friction resist through one spring (headTurf.ts headTurfLoad; the strips along `aim` while
 * that spring's trial is zero). Adds the load and its moment to the head's loads, records the step and the slide,
 * counts an entry jump if the pair opens too deep (`jumps`, a tracked drive's; plan decision 6), and returns the load,
 * or null while no column bears.
 */
function applyHeadTurf(
    p: HeadTurfState,
    state: HeadState,
    head: MalletHead,
    dt: number,
    loads: StepLoads,
    t: number,
    jumps: EntryJumps | null,
    aim: Vec3,
): HeadTurfLoad | null {
    const load = headTurfLoad(p.bed, state, head, dt, aim);
    if (load === null) {
        recordStep(p.line, false, 0, t);
        return null;
    }
    p.peak = Math.max(p.peak, load.depth);
    if (jumps !== null && p.line.start === null) {
        noteEntry(jumps, load.depth, load.closing, dt, HEAD_TURF_KEY, t);
    }
    loads.headForce = add(loads.headForce, load.force);
    loads.headTorque = add(loads.headTorque, load.torque);
    p.slide += length(load.slip) * dt;
    recordStep(p.line, true, load.bearing, t);
    return load;
}

/**
 * True when the head–turf `load` holds the head at rest (P2b.2b.2b.3 design §4.3; user ruling 2026-10-16): its spring
 * sticks and the head's centre moves at under HEAD_REST_SPEED, |v| over all three components, so that a head still
 * sinking into the turf is not at rest.
 */
function atRest(load: HeadTurfLoad, state: HeadState): boolean {
    return !load.sliding && length(state.velocity) < HEAD_REST_SPEED;
}

/** One semi-implicit Euler step of the head alone (a force table) under `loads`. */
function stepHead(state: HeadState, loads: StepLoads, head: MalletHead, dt: number): HeadState {
    const velocity = add(state.velocity, scale(loads.headForce, dt / head.mass));
    const bodyOmega = rotateInverse(state.orientation, state.angularVelocity);
    const bodyTorque = rotateInverse(state.orientation, loads.headTorque);
    const spun = add(bodyOmega, scale(angularAcceleration(head.inertia, bodyOmega, bodyTorque), dt));
    const angularVelocity = rotate(state.orientation, spun);
    return {
        position: add(state.position, scale(velocity, dt)),
        orientation: integrateOrientation(state.orientation, angularVelocity, dt),
        velocity,
        angularVelocity,
    };
}

/**
 * One semi-implicit Euler step of a tracked drive's swung body (P2b.2b.1 design §3.3) under `loads`, which act on the
 * head (forces, and torques about the head's centre c_h): its centre c_s = c_h + δ·s and its spin, the torque about
 * c_s being the torque about c_h plus (c_h − c_s) × F. Returns the head's state, which follows from the body's.
 */
function stepSwung(state: HeadState, loads: StepLoads, body: SwungBody, dt: number): HeadState {
    const offset = scale(rotate(state.orientation, UP), body.offset);
    const centreVelocity = add(state.velocity, cross(state.angularVelocity, offset));
    const torque = sub(loads.headTorque, cross(offset, loads.headForce));
    const velocity = add(centreVelocity, scale(loads.headForce, dt / body.mass));
    const bodyOmega = rotateInverse(state.orientation, state.angularVelocity);
    const bodyTorque = rotateInverse(state.orientation, torque);
    const spun = add(bodyOmega, scale(angularAcceleration(body.inertia, bodyOmega, bodyTorque), dt));
    const angularVelocity = rotate(state.orientation, spun);
    const centre = add(add(state.position, offset), scale(velocity, dt));
    const orientation = integrateOrientation(state.orientation, angularVelocity, dt);
    const next = scale(rotate(orientation, UP), body.offset);
    return {
        position: sub(centre, next),
        orientation,
        velocity: sub(velocity, cross(angularVelocity, next)),
        angularVelocity,
    };
}

/**
 * One semi-implicit Euler step of every body under `loads`: velocities from the forces, then positions (and the head's
 * orientation) from the new velocities. Returns the head's new state, replaces each ball's in `balls` and adds each
 * ball's horizontal path length this step to `travel`. A tracked drive's swung body is the one `grip` gives (swungOf).
 */
function advance(
    state: HeadState,
    balls: BallState[],
    travel: number[],
    loads: StepLoads,
    setup: ImpactSetup,
    ballInertia: number,
    dt: number,
    grip: GripState,
): HeadState {
    const { head, ball, drive } = setup;
    const next =
        drive.kind === "force" ? stepHead(state, loads, head, dt) : stepSwung(state, loads, swungOf(drive, grip), dt);
    for (let i = 0; i < balls.length; i++) {
        const s = balls[i] as BallState;
        const v = add(s.velocity, scale(loads.forces[i] as Vec3, dt / ball.mass));
        const w = add(s.angularVelocity, scale(loads.torques[i] as Vec3, dt / ballInertia));
        balls[i] = { position: add(s.position, scale(v, dt)), velocity: v, angularVelocity: w };
        // Horizontal speed suffices, and wakes no pair early for a ball bouncing in the turf: an obstacle is a vertical
        // cylinder, its gap horizontal.
        travel[i] = (travel[i] as number) + length(horizontal(v)) * dt;
    }
    return next;
}

function finiteVec(v: Vec3): boolean {
    return Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
}

/**
 * Throws a RangeError if the head's position, orientation, velocity or angular velocity, or any ball's position,
 * velocity or angular velocity, is not finite, naming the body, the time `t` from contact (s), the `step` and whether
 * it was the impact or the follow-through (P2b.2b.2c.1 design §3). Allocates nothing.
 */
export function assertFinite(
    head: HeadState,
    balls: readonly BallState[],
    ids: readonly BallId[],
    t: number,
    step: number,
    where: "impact" | "follow-through",
): void {
    const q = head.orientation;
    const headOk =
        finiteVec(head.position) &&
        Number.isFinite(q.w) &&
        Number.isFinite(q.x) &&
        Number.isFinite(q.y) &&
        Number.isFinite(q.z) &&
        finiteVec(head.velocity) &&
        finiteVec(head.angularVelocity);
    if (!headOk) {
        throw new RangeError(`the head state went non-finite ${t} s from contact, at step ${step} (${where})`);
    }
    for (let i = 0; i < balls.length; i++) {
        const b = balls[i] as BallState;
        if (!finiteVec(b.position) || !finiteVec(b.velocity) || !finiteVec(b.angularVelocity)) {
            throw new RangeError(
                `the ball ${ids[i] as BallId} state went non-finite ${t} s from contact, at step ${step} (${where})`,
            );
        }
    }
}

/**
 * Which balls hold cells of their bed, and which have let go of them once while rising; the latter raise `turf-lift`
 * (P2b.2b.2b.2a design §4.6).
 */
interface TurfTrack {
    readonly inTurf: boolean[];
    readonly lifted: boolean[];
}

/**
 * Throws a RangeError when two balls both hold cells and their footprints come within a cell of each other (plan
 * decision 1, amending design §4.1): centres closer horizontally than ρ_a + ρ_b + h, ρ = √(R² − z²) each ball's
 * footprint radius. A ball's cells are its own, so footprints that could reach one column are outside the model;
 * two balls touching at rest are far clear of it.
 */
function guardFootprints(
    balls: readonly BallState[],
    beds: readonly (BallBed | null)[],
    radius: number,
    ids: readonly BallId[],
): void {
    for (let a = 0; a < beds.length; a++) {
        const ba = beds[a];
        if (ba === null || ba === undefined || ba.held === 0) {
            continue;
        }
        for (let b = a + 1; b < beds.length; b++) {
            const bb = beds[b];
            if (bb === null || bb === undefined || bb.held === 0) {
                continue;
            }
            const pa = (balls[a] as BallState).position;
            const pb = (balls[b] as BallState).position;
            const reach =
                Math.sqrt(Math.max(0, radius * radius - pa.z * pa.z)) +
                Math.sqrt(Math.max(0, radius * radius - pb.z * pb.z)) +
                Math.max(ba.law.cell, bb.law.cell);
            if (length(horizontal(sub(pa, pb))) < reach) {
                throw new RangeError(`balls ${ids[a]} and ${ids[b]} press the turf within a cell of each other`);
            }
        }
    }
}

/**
 * Updates `track` after a step at time `now`, raising `turf-lift` for a ball that first lets go of its last cell while
 * rising, and returns whether any ball in the turf is still bouncing in it (turfBed.ts isBouncing, on the fresh bed
 * under its starting position; see the file header).
 */
function trackTurf(
    balls: readonly BallState[],
    setup: ImpactSetup,
    beds: readonly (BallBed | null)[],
    fresh: readonly (FreshBed | null)[],
    track: TurfTrack,
    now: number,
    events: ImpactEvent[],
): boolean {
    const R = setup.ball.radius;
    let turfMoving = false;
    for (let i = 0; i < balls.length; i++) {
        const bed = beds[i];
        if (bed === null || bed === undefined) {
            continue;
        }
        const s = balls[i] as BallState;
        const holding = bed.held > 0;
        if (track.inTurf[i] && !holding && s.velocity.z > 0 && !track.lifted[i]) {
            track.lifted[i] = true;
            events.push({ kind: "turf-lift", t: now, ball: (setup.balls[i] as ImpactBall).id });
        }
        track.inTurf[i] = holding;
        const base = fresh[i] as FreshBed;
        const spring = springEnergy(bed, true);
        if (holding && isBouncing(base, setup.ball.mass, setup.gravity, s.velocity.z, R - s.position.z, spring)) {
            turfMoving = true;
        }
    }
    return turfMoving;
}

/**
 * The run's result once the loop has ended at `duration`: each ball's final state, an `impact-head-approaching` event
 * for every ball the head is still closing on, every pair's peak penetration, the contact timeline, the pairs touching
 * at the start and, if the head–turf pair closed, its peak penetration, intervals and slide, and for a tracked drive
 * the head–ball intervals per region and the entry jumps.
 */
function finish(
    setup: ImpactSetup,
    state: HeadState,
    balls: readonly BallState[],
    pairs: readonly PairState[],
    turf: HeadTurfState | null,
    jumps: EntryJumps | null,
    events: ImpactEvent[],
    steps: number,
    duration: number,
    touchingAtStart: readonly string[],
    names: readonly HeadRegion[],
): ImpactRun {
    const final: BallStates = {};
    for (let i = 0; i < balls.length; i++) {
        const s = balls[i] as BallState;
        const id = (setup.balls[i] as ImpactBall).id;
        final[id] = s;
        if (headClosing(state, setup.head, s, setup.ball.radius)) {
            events.push({ kind: "impact-head-approaching", t: duration, ball: id });
        }
    }
    const peakPenetration: Record<string, number> = {};
    for (const p of pairs) {
        if (p.peak > 0) {
            peakPenetration[p.pair.key] = p.peak;
        }
    }
    const timeline: Record<string, readonly ContactInterval[]> = {};
    for (const p of pairs) {
        const end = p.pair.kind === "face-ball" ? (balls[p.pair.b] as BallState).velocity : undefined;
        const intervals = closeTimeline(p.line, duration, end);
        if (intervals.length > 0) {
            timeline[p.pair.key] = intervals;
        }
    }
    const turfIntervals = turf === null ? [] : closeTimeline(turf.line, duration);
    const turfClosed = turf !== null && turfIntervals.length > 0;
    if (turfClosed) {
        peakPenetration[HEAD_TURF_KEY] = turf.peak;
        timeline[HEAD_TURF_KEY] = turfIntervals;
    }
    const run: ImpactRun = {
        balls: final,
        head: state,
        duration,
        events,
        peakPenetration,
        steps,
        timeline,
        touchingAtStart,
        ...(turfClosed ? { headTurfSlide: turf.slide } : {}),
    };
    if (jumps === null) {
        return run;
    }
    const headRegions: Record<string, readonly ContactInterval[]> = {};
    for (const p of pairs) {
        const lines = p.regions;
        if (lines === null) {
            continue;
        }
        const end = (balls[p.pair.b] as BallState).velocity;
        for (let i = 0; i < names.length; i++) {
            const intervals = closeTimeline(lines[i] as PairTimeline, duration, end);
            if (intervals.length > 0) {
                headRegions[`${p.pair.key}#${names[i] as HeadRegion}`] = intervals;
            }
        }
    }
    return { ...run, headRegions, entryJumps: { count: jumps.count, worst: jumps.worst, keys: [...jumps.keys] } };
}

/** When a check's brake is over (s): both arcs' windows, after which the hands' plan is at rest along aim. */
function brakeEnd(plan: PreparedTrack): number {
    const { arc } = plan;
    return Math.max(arc.arcStart + arc.window, arc.handStart + arc.handWindow);
}

/**
 * When a tracked drive's actions are over: both arcs' windows, the dip if it has depth and, with a push, the
 * pendulum phase's start (P2b.2b.2b.2b design §4.2), so that its start and effort can act on the balls.
 */
function trackEnd(plan: PreparedTrack): number {
    const { arc, push } = plan;
    const dip = arc.dip.depth > 0 ? arc.dip.start + arc.dip.duration : 0;
    const pendulum = push === null || push.pendulum === null ? 0 : push.pendulum;
    return Math.max(arc.arcStart + arc.window, arc.handStart + arc.handWindow, dip, pendulum);
}

/**
 * True while a tracked head still reaches for a ball at time t (design §3.5): it is closing on one within reach
 * (headClosing), or its front face would reach one ahead of it within LOOK_AHEAD. A ball is ahead when its centre lies
 * a distance d > 0 in front of the face plane along the face normal f and within the face's lateral reach
 * (outOfReach); the face closes at max(v_head·f, v_path·f) − v_ball·f, v_path the head's velocity on the path, which
 * the hands still drive towards, and would reach it if that is positive and d − R < closing·LOOK_AHEAD.
 */
function stillReaching(
    state: HeadState,
    head: MalletHead,
    balls: readonly BallState[],
    radius: number,
    plan: PreparedTrack,
    t: number,
): boolean {
    if (balls.some((s) => headClosing(state, head, s, radius))) {
        return true;
    }
    const path = pathAt(plan, t);
    const onPath = add(
        path.socketVelocity,
        cross(path.angularVelocity, rotate(path.orientation, scale(head.socket, -1))),
    );
    const f = rotate(state.orientation, vec3(1, 0, 0));
    const face = add(state.position, scale(f, head.length / 2));
    const speed = Math.max(dot(state.velocity, f), dot(onPath, f));
    for (const s of balls) {
        const offset = sub(s.position, face);
        const d = dot(offset, f);
        if (!(d > 0) || outOfReach(state, head, offset, f, d, radius)) {
            continue;
        }
        const closing = speed - dot(s.velocity, f);
        if (closing > 0 && d - radius < closing * LOOK_AHEAD) {
            return true;
        }
    }
    return false;
}

/**
 * The shaft's weight (N, world frame) and its centre in the head's body frame, (0, 0, h_z + ℓ/2) (P2b.2b.2b.2c design
 * §4.3), for the loads; null with no shaft mass, so that a bare head's loads gain no zero terms.
 */
function shaftWeightOf(head: MalletHead, gravity: number): { readonly force: Vec3; readonly at: Vec3 } | null {
    if (head.shaft.mass === 0) {
        return null;
    }
    return {
        force: vec3(0, 0, 0 - head.shaft.mass * gravity),
        at: vec3(0, 0, head.socket.z + head.shaft.length / 2),
    };
}

/**
 * Integrates the impact from `setup` until it ends (see the file header) and, with `follow` and a tracked drive, the
 * follow-through (P2b.2b.2a design §4.1). The impact is the same either way: recording the samples only reads the
 * state, and the run is fixed before the follow-through starts.
 */
export function integrateStroke(setup: ImpactSetup, options: ImpactOptions = {}, follow = false): StrokeRun {
    const plan = setup.drive;
    if (plan.kind !== "track" || finishKind(plan) === "check") {
        return strokeOnce(setup, options, follow, 0);
    }
    // The follow-through can run the head back into a ball the impact has let go (flat push design, amendment 5): the
    // stroke is then played again with the impact held open to that catch. A probe sees only the play that is kept.
    // The follow-through is played to look for a catch even where it is not wanted, so the impact is the same either way:
    // then only up to the cap. A catch at or past the default cap moves it once (soft follow-through design §2.1).
    let cap = options.cap ?? plan.arc.contactAt + TRACK_IMPACT_CAP;
    let capMovable = options.cap === undefined;
    let openUntil = 0;
    for (;;) {
        const calls: (() => void)[] = [];
        const outer = options.probe;
        const probe: ImpactProbe | undefined =
            outer === undefined
                ? undefined
                : {
                      step: (s) => calls.push(() => outer.step(s)),
                      ...(outer.follow === undefined || !follow
                          ? {}
                          : { follow: (s: FollowSnapshot) => calls.push(() => outer.follow?.(s)) }),
                  };
        const played = { ...options, cap };
        const stroke = strokeOnce(
            setup,
            probe === undefined ? played : { ...played, probe },
            true,
            openUntil,
            follow ? Infinity : cap,
        );
        const next = nextReplay(catchAt(setup, stroke), openUntil, cap, capMovable);
        if (next === null) {
            for (const call of calls) {
                call();
            }
            return follow ? stroke : { run: stroke.run, follow: null };
        }
        ({ openUntil, cap, capMovable } = next);
    }
}

/**
 * The replay a follow-through catch at `caught` (s) calls for (flat push design amendment 5; soft follow-through design
 * §2.1), or null for none: a catch after `openUntil` and before `cap` is replayed with the impact held open to it; one
 * at or past a movable cap moves the cap, once, to the catch plus TRACK_IMPACT_CAP.
 */
export function nextReplay(
    caught: number | null,
    openUntil: number,
    cap: number,
    capMovable: boolean,
): { openUntil: number; cap: number; capMovable: boolean } | null {
    if (caught === null || caught <= openUntil) {
        return null;
    }
    if (caught < cap) {
        return { openUntil: caught, cap, capMovable };
    }
    if (!capMovable) {
        return null;
    }
    return { openUntil: caught, cap: caught + TRACK_IMPACT_CAP, capMovable: false };
}

/**
 * The first follow-through sample (s) at which the head touches a ball carried on from the impact's end: by
 * `setup.project` where given (soft follow-through design §2.1), else in a straight line at its velocity there (flat
 * push design, amendment 5); null where it touches none.
 */
function catchAt(setup: ImpactSetup, stroke: StrokeRun): number | null {
    const { follow, run } = stroke;
    if (follow === null) {
        return null;
    }
    const R = setup.ball.radius;
    const project = setup.project;
    const straight = (dt: number): BallState[] =>
        Object.values(run.balls)
            .filter((b): b is BallState => b !== undefined)
            .map((b) => ({ ...b, position: add(b.position, scale(b.velocity, dt)) }));
    for (const s of follow.samples) {
        if (s.t <= follow.impactEnd) {
            continue;
        }
        const dt = s.t - follow.impactEnd;
        const balls =
            project === undefined
                ? straight(dt)
                : Object.values(project(run.balls, dt, run.hoops)).filter((b): b is BallState => b !== undefined);
        for (const b of balls) {
            if (headBallContact(s.head, setup.head, b.position, R) !== null) {
                return s.t;
            }
        }
    }
    return null;
}

/**
 * Whether `ball` is leaving `head` at the contact last seen along `normal` (from the head to the ball's centre; roll
 * launch design §3.1): its material at the contact point, R behind its centre along the normal, moves away from the
 * head's along the normal. A pair that reopens without it is a flicker of the contact, not a departure.
 */
export function departing(ball: BallState, head: HeadState, normal: Vec3, R: number): boolean {
    const point = sub(ball.position, scale(normal, R));
    const away = sub(
        pointVelocity(ball.position, ball.velocity, ball.angularVelocity, point),
        pointVelocity(head.position, head.velocity, head.angularVelocity, point),
    );
    return dot(away, normal) > 0;
}

/**
 * `played` restarted from the head as the strike leaves it at `t` (roll launch design §3.1d), its clock then slowed so
 * that the head never outpaces the ball it has sent, whose along-aim `pace` this is, from there on and not only through
 * the finish (hands after the strike design §2); the finish's own re-time follows at the push's end. The ball's rest is
 * not read here: the push that follows drives it on (soft brake design §2). The hands first win back some of the pace the
 * strike took, until the catch-up ends (CATCH_UP_SHARE).
 */
function restartPath(
    played: PreparedTrack,
    head: MalletHead,
    state: HeadState,
    pace: ReturnType<typeof strikerPace>,
    t: number,
): PreparedTrack {
    return retimeFinish(reanchor(played, head, state, t), head, pace, t, undefined, true);
}

/**
 * integrateStroke's single play: the impact may not end before `openUntil` (s). An end the rule finds before it is the
 * parting, from which the push's correction is withdrawn as the follow-through withdraws it (amendment 4). The
 * follow-through runs no further than `until` (s).
 */
function strokeOnce(
    given: ImpactSetup,
    options: ImpactOptions,
    follow: boolean,
    openUntil: number,
    until = Infinity,
): StrokeRun {
    const dt = options.dt ?? IMPACT_DT;
    const { hoops, wires } = liveHoops(given.obstacles);
    const among = malletAmong(given, hoops);
    const { project } = given;
    // The balls are carried on past the hoops as they then swing.
    const setup: ImpactSetup =
        project === undefined || hoops.length === 0
            ? given
            : { ...given, project: (ahead, after) => project(ahead, after, hoopsLeft(hoops)) };
    const { head, ball, drive: plan } = setup;
    // A check holds its pendulum from its window's end, or contact if later, in the impact as in the follow-through
    // (holdPendulum), a brake before contact planned as it was: free, the
    // braked half roll's mallet swung forward under the stopped hands and carried the ball metres (hands after the
    // strike design §2).
    let played: PreparedTrack | null =
        plan.kind !== "track"
            ? null
            : finishKind(plan) === "check"
              ? holdPendulum(plan, Math.max(plan.arc.arcStart + plan.arc.window, plan.arc.contactAt))
              : plan;
    let parted: number | null = null;
    // The striker's face–ball pair from its latest departing parting, and whether the path has restarted (§3.1d).
    let opened: { readonly p: PairState; readonly from: number } | null = null;
    let restarted = false;
    // Whether the finish has been re-timed against the striker's ball (soft follow-through design §2.4): once, at the
    // first step the re-anchored plan reaches its push's end, or at the impact's end if that comes first.
    let timed = false;
    let looked = -Infinity;
    // Whether the hands' catch-up has ended (endCatchUp), and the parting it last ended at, if at one.
    let caughtUp = false;
    let caughtAt: number | null = null;
    // The parting the hands last read the ball's pace at (followBall), if any.
    let readAt: number | null = null;
    const cap = options.cap ?? (plan.kind === "force" ? IMPACT_CAP : plan.arc.contactAt + TRACK_IMPACT_CAP);
    const R = ball.radius;
    const ballInertia = 0.4 * ball.mass * R * R;
    const driveEnd = plan.kind === "force" ? (plan.samples[plan.samples.length - 1] as DriveSample).t : trackEnd(plan);
    const grip = newGripState();
    const headWeight = vec3(0, 0, 0 - head.mass * setup.gravity);
    const shaft = shaftWeightOf(head, setup.gravity);
    const ballWeight = vec3(0, 0, 0 - ball.mass * setup.gravity);
    const ids = setup.balls.map((b) => b.id);
    const hasTurf = setup.balls.map((b) => b.turf !== null);
    const tracked = plan.kind === "track";
    const contactAt = plan.kind === "track" ? plan.arc.contactAt : 0;
    const names = regionsOf(head.shape);
    const pairs: PairState[] = pairList(
        ids,
        hasTurf,
        setup.obstacles.map((o) => o.id),
    ).map((pair) => ({
        pair,
        law: lawOf(setup, pair),
        closure: null,
        spring: ZERO,
        tangent: 0,
        slid: false,
        normal: ZERO,
        peak: 0,
        line: emptyTimeline(),
        wakeAt: 0,
        regions: tracked && pair.kind === "face-ball" ? names.map(() => emptyTimeline()) : null,
    }));
    const balls: BallState[] = setup.balls.map((b) => b.state);
    const travel = balls.map(() => 0);
    const beds: (BallBed | null)[] = setup.balls.map((b) => (b.turf === null ? null : newBallBed(b.turf, dt)));
    const fresh: (FreshBed | null)[] = setup.balls.map((b) =>
        b.turf === null ? null : freshBed(b.state.position.x, b.state.position.y, R, b.turf),
    );
    const touchingAtStart = pairs.filter((p) => pairTouching(p.pair, balls, R, setup.obstacles)).map((p) => p.pair.key);
    const events: ImpactEvent[] = [];
    // The first step's load sets each ball's hold.
    const track: TurfTrack = { inTurf: balls.map(() => false), lifted: balls.map(() => false) };
    const offFace = balls.map(() => false);
    const turf: HeadTurfState | null =
        setup.headTurf === null
            ? null
            : { bed: newHeadTurfBed(setup.headTurf), peak: 0, line: emptyTimeline(), slide: 0 };
    let deep = false;
    let yielded = false;
    let resting = 0;
    const limited = [false, false];
    let saturating = false;
    const jumps: EntryJumps | null = tracked ? { count: 0, worst: 0, keys: [] } : null;
    let state: HeadState = setup.start;
    let grounded = false;
    let struck = false;
    let quiet = 0;
    let steps = 0;
    const trace: StrokeState[] | null = follow && tracked ? [{ t: 0, head: setup.start }] : null;
    const every = Math.max(1, Math.round(FOLLOW_SAMPLE / dt));
    const releaseAt = plan.kind === "track" ? releaseTime(plan) : 0 - Infinity;
    const aim = plan.kind === "track" ? plan.arc.aim : vec3(1, 0, 0);

    for (;;) {
        const t = steps * dt;
        let drive: Vec3;
        let headTorque: Vec3;
        let hand: HandLoad | null = null;
        if (plan.kind === "force") {
            drive = driveAt(plan.samples, t);
            headTorque = cross(rotate(state.orientation, head.socket), drive);
        } else {
            // Held open past the parting, the impact withdraws the push's correction as the follow-through would.
            if (
                parted !== null &&
                played !== null &&
                played.push !== null &&
                played.push.end !== null &&
                t >= played.push.end &&
                played.arc.lift?.release === undefined
            ) {
                played = releaseLift(played, t);
            }
            if (
                !timed &&
                played?.anchor !== undefined &&
                played.push !== null &&
                played.push.end !== null &&
                plannedTime(played, t) >= played.push.end
            ) {
                timed = true;
                played = retimeFinish(
                    played,
                    head,
                    strikerPace(setup, balls, grip.striker, played.arc.aim, t),
                    undefined,
                    strikerRest(setup, balls, grip.striker),
                );
            }
            // The late brake: from the departure on, while a soft head is off the ball, the ball is watched at each
            // look along its projected path (impact drag design §3). A harder head follows through.
            if (
                restarted &&
                !grip.onBall &&
                played !== null &&
                t - looked >= BRAKE_LOOK - dt / 2 &&
                ballsParted(pairs, grip.striker) &&
                dot(state.velocity, played.arc.aim) < SOFT_BRAKE_SPEED
            ) {
                looked = t;
                const anchored: PreparedTrack =
                    played.anchor === undefined
                        ? { ...played, anchor: { at: t, rate: 1, by: ZERO, warp: null } }
                        : played;
                const striker = grip.striker === null ? undefined : balls[grip.striker];
                // The face is clearly apart beyond the judge's merge separation (29.2.5), its gap no push's, and
                // gaining on the ball: a ball still running away from it is caught by no lagging head.
                const apart =
                    striker !== undefined &&
                    dot(sub(state.velocity, striker.velocity), anchored.arc.aim) > 0 &&
                    headBallContact(
                        state,
                        head,
                        sub(striker.position, scale(anchored.arc.aim, MERGE_SEPARATION)),
                        R,
                    ) === null;
                const braked = brakeLate(
                    anchored,
                    head,
                    strikerAhead(setup, balls, grip.striker),
                    t,
                    BRAKE_LOOK,
                    apart,
                );
                if (braked !== null) {
                    played = braked;
                }
            }
            // Hands that yield (YIELD_AFTER): the path restarts from the head, parted from the ball or not. A check
            // keeps its plan (below).
            if (
                !restarted &&
                played !== null &&
                grip.departedAt !== null &&
                t - grip.departedAt >= YIELD_AFTER - dt / 2 &&
                finishKind(played) !== "check"
            ) {
                restarted = true;
                played = restartPath(
                    played,
                    head,
                    state,
                    strikerPace(setup, balls, grip.striker, played.arc.aim, t),
                    t,
                );
            }
            // The catch-up ends at CATCH_UP_END, the face on the ball or not, unless a parting ended it first (below).
            if (!caughtUp && played?.anchor?.finish?.catchUp === true && t >= played.anchor.at + CATCH_UP_END) {
                caughtUp = true;
                played = endCatchUp(played, head, strikerPace(setup, balls, grip.striker, played.arc.aim, t), t);
            }
            hand = handLoad(played ?? plan, state, head, t, grip, dt);
            drive = hand.force;
            headTorque = hand.torque;
            // The first saturation inside the strike and the first to begin after it are each recorded, so that the
            // judge can tell a strike's shock from a hold the hand cannot keep (gap register G2, the user's ruling
            // 2026-11-17). A saturation the strike began is the strike's while it runs on past the departure, and a
            // hold the hand cannot keep once it is still on when the hands' path restarts.
            const phase = grip.departedAt === null ? 0 : 1;
            if (
                hand.saturated !== null &&
                among.hits.length === 0 &&
                !limited[phase] &&
                (phase === 0 || !saturating || restarted)
            ) {
                limited[phase] = true;
                events.push({ kind: "grip-limit", t, hand: hand.saturated });
            }
            saturating = hand.saturated !== null;
        }
        const loads: StepLoads = {
            headForce: shaft === null ? add(drive, headWeight) : add(add(drive, headWeight), shaft.force),
            headTorque:
                shaft === null ? headTorque : add(headTorque, cross(rotate(state.orientation, shaft.at), shaft.force)),
            forces: balls.map(() => ballWeight),
            torques: balls.map(() => ZERO),
        };
        const samples: ContactSample[] = [];
        let hardClosed = false;

        for (const p of pairs) {
            const { pair } = p;
            if (pair.kind === "ball-turf") {
                const sb = balls[pair.b] as BallState;
                const bed = beds[pair.b] as BallBed;
                const load = bedLoad(bed, sb, R, dt);
                if (load === null) {
                    recordStep(p.line, false, 0, t);
                    continue;
                }
                p.peak = Math.max(p.peak, R - sb.position.z);
                loads.forces[pair.b] = add(loads.forces[pair.b] as Vec3, load.force);
                loads.torques[pair.b] = add(
                    add(loads.torques[pair.b] as Vec3, load.torque),
                    rollingCouple(setup, pair.b, sb, load.normalForce, dt),
                );
                if (options.probe) {
                    samples.push({
                        key: pair.key,
                        normal: load.normal,
                        depth: R - sb.position.z,
                        normalForce: load.normalForce,
                        tangentialForce: load.tangentialForce,
                        spring: load.spring,
                        law: load.law,
                        storedEnergy: bedEnergy(bed),
                    });
                }
                recordStep(p.line, true, load.normalForce, t);
                continue;
            }
            // A skipped pair was open when last evaluated: its spring is already ZERO and it has no open interval, so
            // evaluating it would change nothing.
            const wire = pair.kind === "ball-obstacle" ? (wires[pair.a] ?? null) : null;
            const swinging = wire !== null && wire.of.struck;
            if (pair.kind === "ball-obstacle" && !swinging && (travel[pair.b] as number) < p.wakeAt) {
                continue;
            }
            // A tracked drive's face–ball pair meets the whole head (design §4.5); a force table keeps the face alone.
            const hit =
                p.regions === null ? null : headBallContact(state, head, (balls[pair.b] as BallState).position, R);
            const height = (balls[pair.b] as BallState).position.z;
            let contact: Penetration | typeof OFF_FACE | null;
            if (swinging) {
                const { id, centre, radius } = setup.obstacles[pair.a] as ImpactObstacle;
                const moved = { id, centre: add(centre, wireMoved(wire, height, 0)), radius };
                contact = obstacleContact((balls[pair.b] as BallState).position, R, moved);
            } else {
                contact = p.regions === null ? pairContact(pair, state, head, balls, R, setup.obstacles) : hit;
            }
            if (contact === OFF_FACE || contact === null) {
                // A tracked stroke latches a ball's first departure from the face (gate round 13 ruling, "Relax from
                // first departure", 2026-10-12; on every tracked stroke, roll launch design §3.1): the first step a
                // face–ball pair closed at the last step is open, with the ball moving away (departing). Any ball's
                // counts; in every stroke the face meets the striker's first. From it the hands' path restarts from the
                // head (YIELD_AFTER, above); a check's once that pair has stayed open RESTART_HOLD (roll launch design
                // §3.1d, amendment 6), not at a parting the strike closes again. A replay re-latches at the same step,
                // so it and the play it replaces follow one path.
                if (
                    tracked &&
                    pair.kind === "face-ball" &&
                    p.closure !== null &&
                    (opened === null || opened.p === p) &&
                    departing(balls[pair.b] as BallState, state, p.normal, R)
                ) {
                    grip.departedAt ??= t;
                    opened = { p, from: t };
                } else if (
                    opened !== null &&
                    opened.p === p &&
                    !restarted &&
                    p.closure === null &&
                    t - opened.from >= RESTART_HOLD - dt / 2 &&
                    played !== null &&
                    finishKind(played) === "check"
                ) {
                    restarted = true;
                    // A check's share already fits its braking to the struck head (checkShare), so a check is not
                    // re-anchored (roll launch design, amendment 3). It keeps its plan, read through an anchor that
                    // changes nothing, so that it too never outpaces the ball (hands after the strike design §2): a
                    // part brake's hands keep their share of the pace through the push while the ball slows. Kept only
                    // where it slows the clock.
                    const neutral: PreparedTrack = { ...played, anchor: { at: t, rate: 1, by: ZERO, warp: null } };
                    // Its brake is late, read through the push (brakeLate above), not at the departure.
                    const paced = retimeFinish(
                        neutral,
                        head,
                        strikerPace(setup, balls, grip.striker, played.arc.aim, t),
                        t,
                    );
                    if (paced !== neutral) {
                        played = paced;
                    }
                } else if (
                    opened !== null &&
                    opened.p === p &&
                    opened.from !== caughtAt &&
                    p.closure === null &&
                    t - opened.from >= RESTART_HOLD - dt / 2 &&
                    played?.anchor?.finish?.catchUp === true
                ) {
                    // A confirmed parting ends the catch-up once the face is CATCH_UP_GAP clear or its time is up, and
                    // each later one reads the ball's pace afresh, to slow the hands with a slowed ball.
                    const { aim } = played.arc;
                    const ball = (balls[pair.b] as BallState).position;
                    const clear = headBallContact(state, head, sub(ball, scale(aim, CATCH_UP_GAP)), R) === null;
                    if (clear || t >= played.anchor.at + CATCH_UP_END) {
                        caughtUp = true;
                        caughtAt = opened.from;
                        played = endCatchUp(played, head, strikerPace(setup, balls, grip.striker, aim, t), t);
                    }
                } else if (
                    restarted &&
                    opened !== null &&
                    opened.p === p &&
                    (opened.from !== readAt || !grip.letGo) &&
                    p.closure === null &&
                    t - opened.from >= RESTART_HOLD - dt / 2 &&
                    played?.anchor?.finish?.departure === true
                ) {
                    // Hands that are not catching up read the ball's pace again at each confirmed parting: at the
                    // restart it had yet to leave the face. Once the balls are apart as well they press no more.
                    if (opened.from !== readAt) {
                        readAt = opened.from;
                        const { aim } = played.arc;
                        played = followBall(played, head, strikerPace(setup, balls, grip.striker, aim, t), t);
                    }
                    grip.letGo ||= ballsParted(pairs, grip.striker);
                }
                // Off the ball: the press stops from the next step (pushIntent).
                if (tracked && pair.kind === "face-ball" && pair.b === grip.striker) {
                    grip.onBall = false;
                }
                p.spring = ZERO;
                p.closure = null;
                p.tangent = 0;
                p.slid = false;
                if (pair.kind === "ball-obstacle") {
                    const gap = obstacleGap(
                        (balls[pair.b] as BallState).position,
                        R,
                        setup.obstacles[pair.a] as ImpactObstacle,
                    );
                    p.wakeAt = (travel[pair.b] as number) + gap - WAKE_MARGIN;
                }
                if (contact === OFF_FACE && !offFace[pair.b]) {
                    offFace[pair.b] = true;
                    events.push({ kind: "impact-off-face", t, ball: ids[pair.b] as BallId });
                }
                const ball = balls[pair.b] as BallState;
                // A rim step adds no impulse; a step out of contact gives the closing interval its end velocity.
                const face = pair.kind === "face-ball" ? { impulse: ZERO, velocity: ball.velocity } : undefined;
                recordStep(p.line, contact === OFF_FACE, 0, t, face);
                recordRegions(p.regions, names, null, 0, t, face);
                if (pair.kind === "face-ball" && contact === null && inGap(p.line)) {
                    noteClearance(p.line, faceClearance(state, head, ball.position, R));
                }
                continue;
            }
            hardClosed = true;
            if (pair.kind === "face-ball") {
                struck = true;
                // The strike closed the parting again: the restart waits for the next (§3.1d).
                if (opened !== null && opened.p === p) {
                    opened = { p, from: Infinity };
                }
                // The striker's ball is the first the face meets; on it, the hands press from the next step
                // (pushIntent; primed push design §2.1, amendment 1).
                if (tracked) {
                    grip.striker ??= pair.b;
                    grip.onBall ||= pair.b === grip.striker;
                }
            }
            // The re-entry guard reads the interval's first step, before the step is recorded.
            if (hit !== null && jumps !== null && p.line.start === null) {
                const sb = balls[pair.b] as BallState;
                const u = sub(
                    pointVelocity(sb.position, sb.velocity, sb.angularVelocity, hit.point),
                    pointVelocity(state.position, state.velocity, state.angularVelocity, hit.point),
                );
                noteEntry(jumps, hit.depth, dot(u, hit.normal), dt, `${pair.key}#${hit.region}`, t);
            }
            if (hit !== null && hit.region !== "face" && !offFace[pair.b]) {
                offFace[pair.b] = true;
                events.push({ kind: "impact-off-face", t, ball: ids[pair.b] as BallId });
            }
            p.peak = Math.max(p.peak, contact.depth);
            const prior = loads.forces[pair.b] as Vec3;
            const force = applyPair(
                p,
                setup.face,
                contact,
                state,
                balls,
                dt,
                loads,
                options.probe ? samples : null,
                swinging ? wireMoved(wire, height, 1) : ZERO,
            );
            if (wire !== null) {
                strikeWire(wire, height, scale(sub(prior, loads.forces[pair.b] as Vec3), dt));
            }
            // The face's impulse on the ball this step: the change applyPair made to the ball's force, times dt.
            const face =
                pair.kind === "face-ball"
                    ? {
                          impulse: scale(sub(loads.forces[pair.b] as Vec3, prior), dt),
                          velocity: (balls[pair.b] as BallState).velocity,
                      }
                    : undefined;
            recordStep(p.line, true, force, t, face);
            recordRegions(p.regions, names, hit === null ? null : hit.region, force, t, face);
        }

        // The head–turf pair comes after every other pair (design §4.1). A head at rest in the turf no longer holds
        // the impact open (P2b.2b.2b.3 design §4.6).
        const turfLoad = turf === null ? null : applyHeadTurf(turf, state, head, dt, loads, t, jumps, aim);
        if (turfLoad !== null) {
            if (turfLoad.yielded && !yielded) {
                yielded = true;
                events.push({ kind: "turf-yield", t });
            }
            // Once the ball has been struck and the drive is done (the end rule's own terms; a face–ball contact still
            // closed holds the impact open by itself), the follow-through takes the head's turf contact over on the
            // same bed, so the pair no longer holds the impact open (user ruling 2026-10-16). Before then, only a head
            // at rest in the turf lets it go.
            if (!atRest(turfLoad, state) && !(struck && (steps + 1) * dt >= driveEnd)) {
                hardClosed = true;
            }
        }
        resting = turfLoad !== null && atRest(turfLoad, state) ? resting + 1 : 0;
        applyBars(among, state, head, dt, loads, steps);
        guardFootprints(balls, beds, R, ids);

        state = advance(state, balls, travel, loads, setup, ballInertia, dt, grip);
        assertFinite(state, balls, ids, (steps + 1) * dt - contactAt, steps + 1, "impact");
        for (const { struck: moving, swing } of hoops) {
            if (moving) {
                stepSwing(swing, dt);
            }
        }
        // The hand–arm chains step with the head, under the forces handLoad gave them (gate round 3 ruling); every
        // stroke has them from contact (P2b.2b.2c.3a A2 item 5).
        if (plan.kind === "track") {
            advanceChains(grip, plan.hands.chain, dt);
        }
        for (const bed of beds) {
            if (bed !== null) {
                bedRelax(bed);
            }
        }
        steps++;
        const now = steps * dt;
        if (trace !== null && (steps % every === 0 || (t < releaseAt && releaseAt <= now))) {
            trace.push({ t: now, head: state });
        }
        const turfMoving = trackTurf(balls, setup, beds, fresh, track, now, events);
        if (turf === null) {
            if (!grounded && headLowestPoint(state, head) < 0) {
                grounded = true;
                events.push({ kind: "impact-mallet-grounded", t: now });
            }
        } else if (!deep && headLowestPoint(state, head) < 0 - HEAD_DEEP_LIMIT) {
            deep = true;
            events.push({ kind: "impact-head-deep", t: now });
        }
        if (options.probe) {
            const snapshot: ImpactSnapshot = { t: now, drive, head: state, balls: [...balls], contacts: samples };
            options.probe.step(
                hand === null && turf === null
                    ? snapshot
                    : {
                          ...snapshot,
                          ...(hand === null
                              ? {}
                              : {
                                    hand: {
                                        force: hand.force,
                                        feedForward: hand.feedForward,
                                        top: hand.top,
                                        bottom: hand.bottom,
                                        ...(hand.intent === undefined ? {} : { intent: hand.intent }),
                                        ...(hand.hold === undefined ? {} : { hold: hand.hold }),
                                        ...chainsOf(grip),
                                    },
                                }),
                          ...(turf === null ? {} : { headTurf: turfLoad?.force ?? ZERO }),
                      },
            );
        }

        quiet = hardClosed ? 0 : quiet + 1;
        const settled = struck && now >= driveEnd && quiet >= RELEASE_STEPS && !turfMoving;
        // A push waits for the pendulum phase (§4.2): trackEnd is not enough, as the end test runs at t + dt. It waits
        // for this step's hands to have reached it, not for the bottom hand's opening, which no push has
        // (P2b.2b.2c.3b.1 design §2): that step was the opening's on a push the reach had not opened earlier.
        const waiting =
            plan.kind === "track" && plan.push !== null && plan.push.pendulum !== null && t < plan.push.pendulum;
        if (
            settled &&
            !waiting &&
            (plan.kind === "force" || !stillReaching(state, head, balls, R, played ?? plan, now))
        ) {
            if (now >= openUntil) {
                break;
            }
            parted ??= now;
        }
        // A head stopped dead in the turf before any face contact ends the impact (P2b.2b.2b.3 design §4.6; plan
        // decision 13): the balls are handed over as they lie.
        if (!struck && resting >= RELEASE_STEPS) {
            events.push({ kind: "impact-head-stopped", t: now });
            break;
        }
        if (now >= cap) {
            events.push({ kind: "impact-cap", t: now });
            // A brake begun early can stop the head short of every ball: the cap then ends a stroke that never touched.
            if (plan.kind === "track" && !struck) {
                events.push({ kind: "impact-no-strike", t: now });
            }
            break;
        }
    }

    beds.forEach((bed, i) => {
        if (bed !== null && heldDepth(bed) > TURF_PIT_DEPTH) {
            events.push({ kind: "impact-turf-pit", t: steps * dt, ball: ids[i] as BallId });
        }
    });
    const ended = finish(setup, state, balls, pairs, turf, jumps, events, steps, steps * dt, touchingAtStart, names);
    const left = hoopsLeft(hoops);
    const run: ImpactRun = {
        ...ended,
        ...(left.length === 0 ? {} : { hoops: left }),
        ...(among.hits.length === 0 ? {} : { barsHit: [...among.hits] }),
    };
    const released =
        grip.releasedAt === null ? run : { ...run, release: { t: grip.releasedAt, deltaTheta: grip.releaseDelta } };
    const departed = grip.departedAt === null ? released : { ...released, departure: grip.departedAt };
    const anchor = played?.anchor;
    const done = anchor === undefined ? departed : { ...departed, anchor: { at: anchor.at, rate: anchor.rate } };
    if (trace === null || plan.kind !== "track") {
        return { run: done, follow: null };
    }
    if (!timed && played?.anchor !== undefined) {
        played = retimeFinish(
            played,
            head,
            strikerPace(setup, balls, grip.striker, played.arc.aim, steps * dt),
            undefined,
            strikerRest(setup, balls, grip.striker),
        );
    }
    const path = played ?? plan;
    const finishing = struck && finishKind(path) !== "check" ? settleHands(path, steps * dt) : path;
    const blocked = pairs.some(({ pair, peak }) => pair.kind === "ball-obstacle" && peak > 0);
    return {
        run: done,
        follow: continueStroke(
            setup,
            finishing,
            state,
            grip,
            turf,
            steps,
            dt,
            trace,
            options.probe,
            blocked,
            { among, hoops },
            until,
        ),
    };
}

/**
 * The striker's ball's along-aim pace (m/s) at real time t ≥ `now`, carried on from `balls` (setup order, at `now`)
 * by phase 2's motion (`setup.project`), or held where there is none (soft follow-through design §2.4). 0 with no
 * striker.
 */
function strikerPace(
    setup: ImpactSetup,
    balls: readonly BallState[],
    striker: number | null,
    aim: Vec3,
    now: number,
): (t: number) => number {
    const ball = striker === null ? undefined : balls[striker];
    if (striker === null || ball === undefined) {
        return () => 0;
    }
    const { project } = setup;
    if (project === undefined) {
        return () => dot(ball.velocity, aim);
    }
    const states: BallStates = {};
    balls.forEach((b, i) => {
        states[(setup.balls[i] as ImpactBall).id] = b;
    });
    const id = (setup.balls[striker] as ImpactBall).id;
    return (t) => {
        const projected = project(states, Math.max(t - now, 0))[id];
        return projected === undefined ? 0 : dot(projected.velocity, aim);
    };
}

/** How often (s) the late brake reads the striker's ball (impact drag design §3). */
const BRAKE_LOOK = 0.002;

/**
 * Whether the striker's ball has parted from the balls it met (impact drag design §3): it has touched at least one, and
 * every such pair is now open; a single-ball stroke's striker, touching none, from its departure. Before it, the face's
 * re-catches are the strike's own (29.1.6.1 judges the contacts after the parting).
 */
function ballsParted(pairs: readonly PairState[], striker: number | null): boolean {
    if (striker === null) {
        return false;
    }
    let met = false;
    for (const p of pairs) {
        const { pair } = p;
        if (pair.kind !== "ball-ball" || (pair.a !== striker && pair.b !== striker) || p.line.intervals.length === 0) {
            if (pair.kind === "ball-ball" && (pair.a === striker || pair.b === striker) && p.line.start !== null) {
                return false;
            }
            continue;
        }
        if (p.line.start !== null) {
            return false;
        }
        met = true;
    }
    return met || !pairs.some((p) => p.pair.kind === "ball-ball");
}

/**
 * The head's speed (m/s) along the aim below which the late brake reads the ball (impact drag design §3; assumption):
 * the soft press's reference speed (buildContact's PRESS_REF_SPEED), the soft shots a player brakes. A harder head
 * follows through: stopping it at once reached the grip's limit, and a braked swing's free pendulum never settled.
 */
const SOFT_BRAKE_SPEED = 1.2;

/** The step (s) at which strikerAhead reads the striker's ball's projected path, interpolating between. */
const AHEAD_STEP = 0.005;

/**
 * The striker's ball `dt` s on, carried on by `setup.project` (the late brake's ball; impact drag design §3), read
 * every AHEAD_STEP and interpolated, at most REST_HORIZON on; undefined without a projection or a striker's ball.
 */
function strikerAhead(
    setup: ImpactSetup,
    balls: readonly BallState[],
    striker: number | null,
): (dt: number) => RestingBall | undefined {
    const ball = striker === null ? undefined : balls[striker];
    const { project } = setup;
    if (striker === null || ball === undefined || project === undefined) {
        return () => undefined;
    }
    const states: BallStates = {};
    balls.forEach((b, i) => {
        states[(setup.balls[i] as ImpactBall).id] = b;
    });
    const id = (setup.balls[striker] as ImpactBall).id;
    const radius = setup.ball.radius;
    const cache = new Map<number, Vec3 | undefined>();
    const at = (k: number): Vec3 | undefined => {
        if (!cache.has(k)) {
            cache.set(k, k === 0 ? ball.position : project(states, k * AHEAD_STEP)[id]?.position);
        }
        return cache.get(k);
    };
    return (dt) => {
        const x = Math.min(Math.max(dt, 0), REST_HORIZON) / AHEAD_STEP;
        const k = Math.floor(x);
        const a = at(k);
        const b = at(k + 1);
        if (a === undefined || b === undefined) {
            return undefined;
        }
        return { centre: add(a, scale(sub(b, a), x - k)), radius };
    };
}

/** How far ahead (s) the striker's ball is projected to find where it rests. */
const REST_HORIZON = 10;

/**
 * The centre of the striker's ball at rest, carried on by `setup.project` (the soft-shot brake's rest point; soft brake
 * design), or undefined where there is no projection or no striker's ball.
 */
function strikerRest(setup: ImpactSetup, balls: readonly BallState[], striker: number | null): RestingBall | undefined {
    const ball = striker === null ? undefined : balls[striker];
    const { project } = setup;
    if (striker === null || ball === undefined || project === undefined) {
        return undefined;
    }
    const states: BallStates = {};
    balls.forEach((b, i) => {
        states[(setup.balls[i] as ImpactBall).id] = b;
    });
    const rest = project(states, REST_HORIZON)[(setup.balls[striker] as ImpactBall).id];
    return rest === undefined ? undefined : { centre: rest.position, radius: setup.ball.radius };
}

/**
 * The lawn's rolling resistance on a ball borne by the bed (impact drag design §1): a couple about the
 * horizontal axis across its travel, sized so that a rolling ball slows at phase 2's rate, a(u) of its lawn's law at
 * its horizontal speed u: M = a·(I + m·R²)/R = (7/5)·m·R·a, scaled by the bed's share of the ball's weight (at most 1)
 * and never more than stops it in one step. Without the couple a ball the head held on the bed for long (a soft shot's
 * impact) ran on at its departure's pace.
 */
function rollingCouple(setup: ImpactSetup, index: number, s: BallState, normalForce: number, dt: number): Vec3 {
    const law = (setup.balls[index] as ImpactBall).rolling;
    const flat = horizontal(s.velocity);
    const u = length(flat);
    if (law === undefined || !(u > 0)) {
        return ZERO;
    }
    const { mass, radius } = setup.ball;
    const share = Math.min(1, normalForce / (mass * setup.gravity));
    const a = Math.min(rollingDecelAt(law, u) * share, u / dt);
    const across = scale(cross(vec3(0, 0, 1), flat), 1 / u);
    return scale(across, 0 - 1.4 * mass * radius * a);
}

/** Integrates the impact from `setup` until it ends (see the file header). */
export function integrate(setup: ImpactSetup, options: ImpactOptions = {}): ImpactRun {
    return integrateStroke(setup, options).run;
}

/**
 * The follow-through (P2b.2b.2a design §4.1): the impact's loop continued from `start` at step `first`, with the balls
 * removed. The hands keep `grip`; the head–turf pair keeps the impact's bed (its sets, entry floors and spring) on a
 * fresh timeline, so the run's timeline is never touched. A stop holds its pendulum from the check's window's end (or
 * the impact's end, if later), and the hands grip the head firmly from then on (holdPendulum, handLoad's `gripped`).
 * Appends to `trace` the head at the impact's end, every FOLLOW_SAMPLE, at the first step at or after the release
 * (releaseTime) if it falls here, after a stop's first held step, and at the finish: the stroke type's, or FOLLOW_CAP
 * after the push's end (contact without one) with `follow-cap`.
 * Flags `follow-head-deep` once, as the impact flags `impact-head-deep`, and `follow-turf-yield` once, as it raises
 * `turf-yield`.
 */
function continueStroke(
    setup: ImpactSetup,
    plan: PreparedTrack,
    start: HeadState,
    grip: GripState,
    turf: HeadTurfState | null,
    first: number,
    dt: number,
    trace: StrokeState[],
    probe: ImpactProbe | undefined,
    blocked: boolean,
    { among, hoops }: { readonly among: MalletAmong; readonly hoops: readonly LiveHoop[] },
    until = Infinity,
): FollowThrough {
    const { head } = setup;
    const before = among.hits.length;
    among.noted = first;
    const every = Math.max(1, Math.round(FOLLOW_SAMPLE / dt));
    const kind = finishKind(plan);
    // The balls are removed, so the face is on no ball and the hands' press is nil (pushIntent; primed push design
    // §2.1).
    grip.onBall = false;
    // A stop holds its mallet still after the check (user decision 2026-10-07; Riches: "NO FOLLOW-THROUGH"): from the
    // check's window's end, or the impact's end if later, the pendulum is held and the hands grip the head firmly.
    const holdFrom = kind === "check" ? Math.max(plan.arc.arcStart + plan.arc.window, first * dt) : Infinity;
    // A check the impact already holds keeps that hold, on the plan's own clock (hands after the strike design §2):
    // holding it afresh from the impact's end, a real time, let the pendulum run on between the two.
    const holding = (track: PreparedTrack): PreparedTrack =>
        kind !== "check" ? track : track.held !== null ? track : holdPendulum(track, holdFrom);
    let path = holding(plan);
    // The cap counts from the push's release, where the finish starts (P2b.2b.2c.3b.1 design §5; shapes design §8,
    // ruling 12), so that it never cuts a planned finish short; from contact without a push, or for one with no end.
    // The plan's instants are read through the re-anchor's warp, where the warped plan reaches them (roll launch design
    // §3.1): a slowed plan reaches its release, its push's end and its finish later.
    const capFrom = plan.push !== null && plan.push.release !== null ? plan.push.release : plan.arc.contactAt;
    const cap = Math.min(anchoredTime(plan, capFrom), brakedAt(plan) ?? Infinity) + FOLLOW_CAP;
    const releaseAt = anchoredTime(plan, releaseTime(plan));
    const headWeight = vec3(0, 0, 0 - head.mass * setup.gravity);
    const shaft = shaftWeightOf(head, setup.gravity);
    const ground: HeadTurfState | null =
        turf === null ? null : { bed: turf.bed, peak: 0, line: emptyTimeline(), slide: 0 };
    const flags: FollowFlag[] = [];
    const none: BallState[] = [];
    if ((trace[trace.length - 1] as StrokeState).t !== first * dt) {
        trace.push({ t: first * dt, head: start });
    }
    let state = start;
    let steps = first;
    let deep = false;
    let held = false;
    const watch: SwingWatch = {
        risen: false,
        last: null,
        thrown: blocked && dot(start.angularVelocity, plan.axis) <= 0,
    };
    for (;;) {
        const t = steps * dt;
        const planned = plannedTime(plan, t);
        if (finished(kind, plan, state, t, planned, watch) || t >= until) {
            break;
        }
        if (t >= cap) {
            flags.push("follow-cap");
            break;
        }
        // The push's correction of the lift answers the balls' load on the face (flat push design, amendment 4,
        // 2026-11-14). The impact's end is the integrator's judgement that the balls are done with the face (a gap
        // between taps is not), so from it, or from the push's end if later, the correction is withdrawn, once.
        if (
            plan.push !== null &&
            plan.push.end !== null &&
            planned >= plan.push.end &&
            plan.arc.lift?.release === undefined
        ) {
            const released = releaseLift(plan, planned);
            if (released !== plan) {
                plan = released;
                path = holding(plan);
            }
        }
        // The impact loop's hands, head–turf and advance, kept apart: sharing them would reorder the impact's sums.
        const hand = handLoad(path, state, head, t, grip, dt, t >= holdFrom);
        // A hand that slips as a hoop stops the mallet is no fault of the swing.
        if (hand.saturated !== null && among.hits.length === 0 && !flags.includes("follow-grip-limit")) {
            flags.push("follow-grip-limit");
        }
        const loads: StepLoads = {
            headForce: shaft === null ? add(hand.force, headWeight) : add(add(hand.force, headWeight), shaft.force),
            headTorque:
                shaft === null
                    ? hand.torque
                    : add(hand.torque, cross(rotate(state.orientation, shaft.at), shaft.force)),
            forces: [],
            torques: [],
        };
        if (ground !== null) {
            const load = applyHeadTurf(ground, state, head, dt, loads, t, null, plan.arc.aim);
            if (load !== null && load.yielded && !flags.includes("follow-turf-yield")) {
                flags.push("follow-turf-yield");
            }
        }
        applyBars(among, state, head, dt, loads, steps);
        // A mallet stopped by a hoop or the peg is brought to rest where it is, as one stopped by its ball.
        if (among.hits.length > 0 && dot(state.angularVelocity, plan.axis) <= 0) {
            watch.thrown = true;
        }
        state = advance(state, none, [], loads, setup, 0, dt, grip);
        assertFinite(state, none, [], (steps + 1) * dt - plan.arc.contactAt, steps + 1, "follow-through");
        for (const { struck, swing } of hoops) {
            if (struck) {
                stepSwing(swing, dt);
            }
        }
        // Every stroke's chains step until a stop's hold lets them go (advanceChains skips a null chain).
        advanceChains(grip, plan.hands.chain, dt);
        steps++;
        // The offsets are immutable vectors, so the snapshot keeps this step's offsets: handLoad replaces them, never
        // mutates them.
        probe?.follow?.({
            t: steps * dt,
            head: state,
            feedForward: hand.feedForward,
            top: hand.top,
            bottom: hand.bottom,
            offsets: { top: grip.topOffset, bottom: grip.bottomOffset },
            ...(hand.hold === undefined ? {} : { hold: hand.hold }),
            ...chainsOf(grip),
        });
        if (ground !== null && !deep && headLowestPoint(state, head) < 0 - HEAD_DEEP_LIMIT) {
            deep = true;
            flags.push("follow-head-deep");
        }
        // The first held step's sample is for exit criterion 3's seam check (P2b.2b.2c.3a gate stage 2 ruling
        // 2026-10-28): a pair spanning one step, where a 1 ms pair across the hold's onset reads the trapezoid's error.
        const firstHeld = !held && t >= holdFrom;
        if (firstHeld) {
            held = true;
        }
        if (steps % every === 0 || (t < releaseAt && releaseAt <= steps * dt) || firstHeld) {
            trace.push({ t: steps * dt, head: state });
        }
    }
    const end = steps * dt;
    if ((trace[trace.length - 1] as StrokeState).t !== end) {
        trace.push({ t: end, head: state });
    }
    const pushed = plan.push === null ? null : plan.push.advance;
    const hits = among.hits.slice(before);
    return {
        samples: trace,
        impactEnd: first * dt,
        finish: end,
        flags,
        ...(pushed !== null && pushed.start < end ? { advanced: { start: pushed.start, end: pushed.end } } : {}),
        ...(hits.length === 0 ? {} : { barsHit: hits }),
        ...(among.blows.size === 0
            ? {}
            : { blows: [...among.blows].map(([id, noted]) => ({ id, blows: Float64Array.from(noted) })) }),
    };
}
