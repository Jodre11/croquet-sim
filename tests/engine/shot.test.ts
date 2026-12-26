import { describe, expect, it } from "vitest";
import { judgeFaults } from "../../src/engine/faults";
import { ballPairKey } from "../../src/engine/impact/contacts";
import {
    IMPACT_DT,
    TRACK_IMPACT_CAP,
    type FollowSnapshot,
    type ImpactProbe,
    type ImpactSnapshot,
} from "../../src/engine/impact/integrate";
import { IDENTITY, rotate } from "../../src/engine/impact/rigidBody";
import { simulateImpact, simulateStroke } from "../../src/engine/impact/simulateImpact";
import { GRIP_LIMIT, effectiveMass, swungBody } from "../../src/engine/impact/track";
import type { ContactInterval, FlexHold, HeadState, ImpactResult, TrackDrive } from "../../src/engine/impact/types";
import { ZERO, add, cross, dot, horizontal, length, scale, sub, vec3, type Vec3 } from "../../src/engine/math/vec3";
import { simulateShot, strokeContext, type ShotOutcome } from "../../src/engine/shot";
import { simulateFreeMotion } from "../../src/engine/simulate";
import { MAX_LEAD, buildContact, planStroke, swingApproach } from "../../src/engine/swing/buildContact";
import { ON_TIME, defaultProfile } from "../../src/engine/swing/profile";
import type { SwingTrajectory } from "../../src/engine/swing/trajectory";
import { STROKE_TYPES, type ShotSetup } from "../../src/engine/swing/types";
import { BALL_IDS, type BallId, type BallState, type Hoop, type World } from "../../src/engine/types";
import { defaultWorld, hoopHalfSpan, hoopLateral } from "../../src/engine/world";
import { TEST_GRIP_LIMIT, recorder } from "./support/impact";
import { CANONICAL_CLEARANCE, CANONICAL_STRIKER, GC_STOP_GAP, backswingFor, canonicalSetup } from "./support/shot";
import { boundaryJumps } from "./support/trajectory";

const WORLD = defaultWorld();
const R = WORLD.ball.radius;
const { x: X, y: Y } = CANONICAL_STRIKER;
const at = (x: number, y: number): BallState => ({ position: vec3(x, y, R), velocity: ZERO, angularVelocity: ZERO });

/**
 * The jabs (m) at which the canonical AC stop's box grounds its heel (P2b.2b.2b.3 design §6.1, §7.5): the shallowest
 * on time whose head meets the turf after the ball, and the shallowest whose dip 30 ms early met it before the ball
 * (plan Task 6 Step 5, 2026-10-16). They close the mallet's ruling B follow-up: the canonical AC stop clears the turf.
 * P2b.2b.2c.2d: the planner includes a croquet stroke's dip (was: J_EARLY's early dip met the turf before the ball),
 * so J_EARLY's early dip no longer meets the turf at all (gate 1, "Keep it planned (Recommended)").
 * P2b.2b.2c.3b gate stage 1 (user ruling 2026-11-05): the preset's 11 mm dip removed, so each jab is now the whole dip
 * (was 2 and 4 mm on top of the 11 mm); the same plays, the figures below unchanged.
 */
const J_ON = 0.013;
const J_EARLY = 0.015;

/**
 * The AC stop's jab variant as a shot's grip (the user's account 9): the bottom hand lowered to 0.45 m, both grips
 * relaxed to 0.1, the AC stop's default grip until P2b.2b.2c.3a gate stage 2.
 */
const JAB_GRIP = { bottom: 0.45, gripTension: 0.1, bottomGrip: 0.1 } as const;

/** A hand-built impact for strokeContext: only the pairs touching at the start matter. */
function started(touchingAtStart: readonly string[]): ImpactResult {
    return {
        balls: {},
        head: { position: ZERO, orientation: IDENTITY, velocity: ZERO, angularVelocity: ZERO },
        duration: 0,
        events: [],
        peakPenetration: {},
        steps: 0,
        timeline: {},
        touchingAtStart,
        handover: {},
        overlapCorrection: 0,
    };
}

/** A canonical single-ball setup with red, black and yellow in a row beside blue, along +x. */
function withOthers(over: Partial<ShotSetup> = {}): ShotSetup {
    return {
        ...canonicalSetup("single-ball"),
        balls: { blue: at(X, Y), red: at(X + 2 * R, Y), black: at(X + 4 * R, Y), yellow: at(X + 6 * R, Y) },
        ...over,
    };
}

/** The canonical drive with the croqueted ball touching the striker, its line of centres `degrees` left of aim. */
function croquetAt(degrees: number): ShotSetup {
    const base = canonicalSetup("drive");
    const line = Math.PI / 2 + (degrees * Math.PI) / 180;
    return { ...base, balls: { ...base.balls, red: at(X + 2 * R * Math.cos(line), Y + 2 * R * Math.sin(line)) } };
}

/** The face–ball intervals of the striker's ball: its hits, over every region of the head (design §4.5). */
const hits = (impact: ImpactResult): readonly ContactInterval[] => impact.timeline["face/blue"] ?? [];

/** The striker's ball's speed at the end of the impact (m/s). */
const strikerSpeed = (impact: ImpactResult): number => length((impact.handover.blue as BallState).velocity);

/** The head's velocity along aim (+y) at the end of the impact (m/s). */
const headSpeed = (impact: ImpactResult): number => dot(impact.head.velocity, vec3(0, 1, 0));

/** `setup` with its hands' grip limit at TEST_GRIP_LIMIT, far above any hand's force (P2b.2b.2b.3 plan decision 12). */
const unlimited = (setup: ShotSetup): ShotSetup => ({
    ...setup,
    profile: { ...setup.profile, body: { ...setup.profile.body, gripLimit: TEST_GRIP_LIMIT } },
});

/** The croqueted ball's distance to rest over the striker's (the coaching ratio, design §9). */
function ratio(setup: ShotSetup, outcome: ShotOutcome): number {
    const travelled = (id: BallId): number =>
        length(horizontal(sub(outcome.motion.rest[id] as Vec3, (setup.balls[id] as BallState).position)));
    return travelled("red") / travelled("blue");
}

/**
 * One stroke probed: the hands' and the turf's braking impulses along aim (design §3.7), from the end of the first
 * face–ball interval to the end of the impact, positive when they slow the head.
 */
function braking(setup: ShotSetup) {
    const probe = recorder();
    const impact = simulateImpact(buildContact(setup, WORLD), setup.balls, WORLD, { probe });
    const aim = vec3(0, 1, 0);
    const faceEnd = (hits(impact)[0] as ContactInterval).end;
    let hands = 0;
    let turf = 0;
    for (const s of probe.snapshots) {
        // A snapshot's t is its step's end; the step starting at faceEnd is the first after the interval.
        if (s.t <= faceEnd) {
            continue;
        }
        hands -= dot((s.hand as { force: Vec3 }).force, aim) * IMPACT_DT;
        turf -= dot(s.headTurf ?? ZERO, aim) * IMPACT_DT;
    }
    return { impact, hands, turf };
}

/** `setup`'s follow-through as the follow probe sees it: planStroke, then simulateStroke, every step's snapshot. */
function followSamples(setup: ShotSetup): FollowSnapshot[] {
    const samples: FollowSnapshot[] = [];
    const probe: ImpactProbe = {
        step(): void {},
        follow(s: FollowSnapshot): void {
            samples.push(s);
        },
    };
    simulateStroke(planStroke(setup, WORLD).contact, setup.balls, WORLD, { probe });
    expect(samples.length).toBeGreaterThan(0);
    return samples;
}

describe("strokeContext", () => {
    it("builds a croquet stroke's context: the croqueted ball, the swing and the line of centres", () => {
        const context = strokeContext(canonicalSetup("drive"), started(["blue/red"]));
        expect(context).toMatchObject({
            striker: "blue",
            kind: "croquet",
            croqueted: "red",
            live: [],
            hampered: false,
            jumpAttempt: false,
            group: false,
        });
        expect(length(sub(context.aim as Vec3, vec3(0, 1, 0)))).toBeLessThan(1e-12);
        expect(length(sub(context.lineOfCentres as Vec3, vec3(0, 1, 0)))).toBeLessThan(1e-12);
    });

    it("judges the GC stop as a single-ball stroke, its target live and GC_STOP_GAP ahead", () => {
        // User decision (2026-10-06): the GC stop is never a croquet stroke.
        const setup = canonicalSetup("stop-gc");
        const red = (setup.balls.red as BallState).position;
        expect(length(sub(red, vec3(X, Y + 2 * R + GC_STOP_GAP, R)))).toBeLessThan(1e-12);
        expect(setup.croqueted).toBeUndefined();
        const context = strokeContext(setup, started([]));
        expect(context).toMatchObject({ striker: "blue", kind: "single-ball", live: ["red"], group: false });
        expect(context.croqueted).toBeUndefined();
        expect(context.lineOfCentres).toBeUndefined();
    });

    it("tells a continuation while touching from a single-ball stroke", () => {
        expect(strokeContext(withOthers({ continuation: true }), started(["blue/red"])).kind).toBe(
            "continuation-touching",
        );
        expect(strokeContext(withOthers({ continuation: true }), started([])).kind).toBe("single-ball");
        expect(strokeContext(withOthers(), started(["blue/red"])).kind).toBe("single-ball");
    });

    it("finds the striker's ball in a 3-ball or 4-ball group, and not in a pair alone", () => {
        const s = withOthers();
        expect(strokeContext(s, started(["blue/red"])).group).toBe(false);
        expect(strokeContext(s, started(["blue/red", "red/black"])).group).toBe(true);
        expect(strokeContext(s, started(["blue/red", "blue/black"])).group).toBe(true);
        expect(strokeContext(s, started(["blue/red", "red/black", "black/yellow"])).group).toBe(true);
        expect(strokeContext(s, started(["red/black", "black/yellow"])).group).toBe(false);
        expect(strokeContext(s, started(["blue@1/a", "blue/red"])).group).toBe(false);
        expect(strokeContext(canonicalSetup("drive"), started(["blue/red"])).group).toBe(false);
    });

    it("copies live, hampered and jumpAttempt", () => {
        const setup = withOthers({ live: ["red", "yellow"], hampered: true, jumpAttempt: true });
        expect(strokeContext(setup, started([]))).toMatchObject({
            live: ["red", "yellow"],
            hampered: true,
            jumpAttempt: true,
        });
    });
});

describe("simulateShot", () => {
    const ROLLS: readonly (typeof STROKE_TYPES)[number][] = ["half-roll", "full-roll", "pass-roll"];

    /** The canonical setup's highest centre over the impact and the flights: every ball's, or the croqueted ball's. */
    const lowFlight = (type: (typeof STROKE_TYPES)[number], only?: "croqueted"): void => {
        const setup = canonicalSetup(type);
        const outcome = simulateShot(setup);
        expect(outcome.impact.entryJumps?.count).toBe(0);
        expect(hits(outcome.impact).length).toBeGreaterThan(0);
        expect(outcome.motion.aborted).toBe(false);
        const ids = BALL_IDS.filter((id) => setup.balls[id] !== undefined);
        const counted = (id: BallId): boolean => only === undefined || id === setup.croqueted;
        let highest = 0;
        const probe: ImpactProbe = {
            step: (s) => {
                s.balls.forEach((ball, i) => {
                    if (counted(ids[i] as BallId)) highest = Math.max(highest, ball.position.z);
                });
            },
        };
        simulateImpact(outcome.contact, setup.balls, WORLD, { probe });
        for (const [id, segments] of Object.entries(outcome.motion.segments)) {
            if (!counted(id as BallId)) continue;
            for (const { start } of segments ?? []) {
                const vz = start.velocity.z;
                highest = Math.max(highest, start.position.z + (vz > 0 ? (vz * vz) / (2 * WORLD.gravity) : 0));
            }
        }
        expect(highest).toBeLessThanOrEqual(R + 0.005);
    };

    // Exit criterion 4. Prototype (pass 4, design §5.4 values), highest centre above R over the impact and the
    // flights: 0.85 mm single-ball, 0.93 drive, 4.17 stop-ac (the rising strike), 0.72 half roll, 0.82 full roll,
    // 2.92 pass roll; no entry jump anywhere (P2b.2b.1; Task 10 re-measures them). Pre-flight re-measures them, and
    // measures stop-gc on its target setup (its 0.81 mm was on the retired touching setup).
    it.each(STROKE_TYPES.filter((type) => !ROLLS.includes(type)))(
        "runs the %s canonical setup with no entry jump and no ball above R + 5 mm",
        (type) => lowFlight(type),
    );

    // P2b.2b.2b.2b: push intent (was skipped at the pre-flight gate: full 7.18 mm at 45 ms, pass 6.64 mm at 59 ms).
    // The hands push against the ball's resistance as they sense it, at the muscles' pace (τ_push 0.125 s): the blow
    // raises the sensed resistance to 15–19 N, which then eases off through the push, so the head keeps a small
    // forward push between taps. P2b.2b.2b.2b: fast impedance (was 4.89 mm at 38.9 ms): each hand's mass on its grip
    // tissue takes part of the blow (the top tissue peaks at 102 N at 1.2 ms), and the striker's ball rises at most
    // 1.88 mm above R at 32.4 ms (two face intervals). P2b.2b.2b.2b: arm chain (was 1.88 mm at 32.4 ms): 2.24 mm at
    // 31.3 ms, three face intervals. P2b.2b.2b.2b: posture-holding push (was 2.24 mm at 31.3 ms): 2.29 mm at 31.5 ms.
    // Shapes plan Task 5: the push's pitch hold (was passing). The striker's ball leaves the impact at its end (96.0 ms)
    // 3.58 mm above R and rising at 0.388 m/s, so its first hop peaks 11.27 mm above R, as the pass roll's does (below).
    // Kept skipped rather than loosened, as the pass roll is: R + 5 mm is exit criterion 6's bound. For the gate.
    // Gap register G4, the user's ruling (2026-11-18; was it.skip, the striker's ball 14.7 mm in the impact): the bound
    // is the croqueted ball's, whose hop is not seen in an ordinary roll; the striker's ball, seen to lift, is judged on
    // Gugan 4's Fig. 6 (the scorecard's look.c1f.striker). The croqueted ball: 4.1 mm in the impact, 1.8 in flight.
    it("runs the full-roll canonical setup with no entry jump and the croqueted ball below R + 5 mm", () => {
        lowFlight("full-roll", "croqueted");
    });

    // P2b.2b.2b.2b: arm chain (was skipped at the pre-flight gate: 5.78 mm at 45.9 ms with the hands' mass and grip
    // tissue, 7.28 mm with the push intent, 10.15 mm before it). With each hand–arm chain the half roll's face meets
    // the striker's ball three times (0.0–1.4, 7.3–8.8 and 25.0–26.7 ms), and the ball rises at most 3.74 mm above R
    // at 26.0 ms. P2b.2b.2b.2b: continuous α (was 3.74 mm at 26.0 ms): 3.67 mm at 25.6 ms, the third interval
    // 24.7–26.4 ms. P2b.2b.2b.2b: posture-holding push (was 3.67 mm at 25.6 ms): 3.72 mm at 25.7 ms, the third interval
    // 24.9–26.5 ms. P2b.2b.2c.2c: the face's re-set law (gate stage 2 to rule; was 3.72 mm at 25.7 ms): the quicker
    // face lets go at 0.64 ms, before the balls part (0.57–1.37 ms), and taps the striker's ball four times (0.01–0.64,
    // 1.94–2.85, 6.06–7.14 and 17.02–18.21 ms); it leaves the turf at 10.20 ms (turf-lift) and rises to 5.237 mm above
    // R at 37.92 ms, past exit criterion 6's R + 5 mm. The bound is kept; the case fails until the gate rules.
    // P2b.2b.2c.2c: the ball–ball contact time set from Table 1 (was it.fails, 5.237 mm at 37.92 ms): the balls part at
    // 1.16 ms, not 1.37 ms, the face's taps 0.01–0.64, 1.57–2.50, 6.29–7.40 and 18.37–19.55 ms, and the striker's ball
    // rises at most 3.938 mm above R at 30.01 ms.
    // Roll launch design §3.1 and amendment 1 (was passing): with the hands re-anchored at the departure and the bottom
    // hand guiding, the face taps the striker's ball five times (0.01–0.66, 1.24–2.20, 6.37–7.48, 25.62–26.81 and
    // 47.70–48.95 ms), and the ball rises 5.197 mm above R at 29.88 ms, in the impact, 0.2 mm past exit criterion 6's
    // R + 5 mm. The bound is kept; the case is marked for the user, as the rolls' were before it.
    // Roll launch design §3.1f, amendment 8 (was it.fails): with the face's friction fitted (0.38) and the balls'
    // (0.16), the face taps the striker's ball three times (0.01–0.67, 1.15–2.06 and 6.80–7.88 ms); the highest centre
    // is 2.125 mm above R in the impact and 4.813 mm in the flights.
    // Gap register, the third refit (engine 0.42.0; was every ball, 4.813 mm): the striker's ball rises 12.7 mm above R
    // in the impact and 14.4 mm in flight, the croqueted ball 2.3 and 1.7 mm. G4's ruling (2026-11-18) splits the lift
    // by ball, as for the full roll: the croqueted ball keeps R + 5 mm; the striker's ball, seen to lift in a roll, is
    // the scorecard's to judge.
    it("runs the half-roll canonical setup with no entry jump and the croqueted ball below R + 5 mm", () => {
        lowFlight("half-roll", "croqueted");
    });

    // P2b.2b.2b.2b: gate-ruled skip (round 14, 2026-10-12; arm chain, round 3). Un-skipped by the push intent (4.61
    // mm), re-skipped with the hands' mass and grip tissue (9.70 mm at 66.8 ms), the pass roll still fails with each
    // hand–arm chain: five face intervals (0.0–1.2, 5.6–7.0, 9.9–11.6, 13.3–15.4 and 15.7–26.5 ms), and the striker's
    // ball is 14.52 mm above R at the impact's end (83.1 ms), its highest. P2b.2b.2b.2b: continuous α (was 14.52 mm):
    // 18.82 mm at the impact's end (83.1 ms), the last interval 15.7–26.6 ms. P2b.2b.2b.2b: posture-holding push (was
    // 18.82 mm): the arms held at Patel's posture-holding stiffness and Tsuji's grasp viscosity through the push still
    // let the face leave the ball while the turf bed throws it up, at 0.620 m/s (was 0.622): 19.17 mm at 92.2 ms, six
    // face intervals (the last two 15.7–26.3 and 105.0–106.4 ms), the impact ending at 106.6 ms. P2b.2b.2b.2b: hold
    // relaxes from the first departure (was 19.17 mm, six face intervals): 19.17 mm at 92.3 ms, five face intervals,
    // the last 15.7–26.3 ms, the late re-contact gone; the turf bed still throws the ball up (a known gap).
    // P2b.2b.2b.2b: flex, gate ruling 2026-10-12 (the gate accepted at 7843e2b): 19.17 mm at 92.3 ms, the ball leaving
    // the bed at 0.620 m/s. The cause is the turf bed's elastic rebound (gate round 6): the leaning face presses the
    // ball about 3 mm into the bed and lets go faster than the bed unloads. Kept skipped rather than loosened: R + 5 mm
    // is exit criterion 6's bound, and the bed's missing rate-independent loss is a follow-up for the next phase.
    // P2b.2b.2b.2c: the mallet, gate ruling 2026-10-13 (was 19.17 mm): on the Pidcock 2000 11" box, 20.756 mm at 3
    // m/s (11.577 mm at 2 m/s), against the accepted 19.17 mm; kept skipped for the same cause.
    // P2b.2b.2b.3: the turf strike, gate ruling 2026-10-17: 20.756 mm at 3 m/s (11.577 mm at 2 m/s), unchanged
    // against the accepted 20.76 mm; the impact never grounds the head, so the turf law leaves it as it was. Kept
    // skipped for the same cause.
    // Gap register G4, the user's ruling (2026-11-18; was it.skip, the striker's ball 11.7 mm in the impact): the
    // croqueted ball's bound, as the full roll's. The croqueted ball: 4.1 mm in the impact, 1.8 in flight.
    it("runs the pass-roll canonical setup with no entry jump and the croqueted ball below R + 5 mm", () => {
        lowFlight("pass-roll", "croqueted");
    });

    it("runs each stage in turn, and hands phase 2 exactly the impact's handover", () => {
        const setup = canonicalSetup("half-roll");
        const outcome = simulateShot(setup);
        expect(outcome.contact).toEqual(buildContact(setup, WORLD));
        expect(outcome.approach).toEqual(swingApproach(outcome.contact));
        expect(outcome.impact).toEqual(simulateImpact(outcome.contact, setup.balls, WORLD));
        expect(outcome.context).toEqual(strokeContext(setup, outcome.impact));
        expect(outcome.faults).toEqual(judgeFaults(outcome.context, outcome.impact));
        expect(outcome.motion).toEqual(simulateFreeMotion(outcome.impact.handover, WORLD));
    });

    it("returns the plan's contact speed and approach", () => {
        const setup = canonicalSetup("half-roll");
        const outcome = simulateShot(setup);
        const plan = planStroke(setup, WORLD);
        expect(outcome.contactSpeed).toBe(plan.contactSpeed);
        expect(outcome.approach).toEqual(plan.approach);
    });

    it("returns the same impact with or without the trajectory (exit criterion 4)", () => {
        const setup = canonicalSetup("half-roll");
        const plain = simulateShot(setup);
        const traced = simulateShot(setup, undefined, { trajectory: true });
        expect(plain).not.toHaveProperty("trajectory");
        expect(traced.impact).toEqual(plain.impact);
        expect(traced.motion).toEqual(plain.motion);
        expect(traced.trajectory).toBeDefined();
    });

    it("lets a passed world win: lawnSpeed is then neither read nor checked", () => {
        // Spec §9 (user decision, 2026-10-06).
        const setup = { ...canonicalSetup("single-ball"), lawnSpeed: 0 };
        expect(() => simulateShot(setup)).toThrow(/lawnSpeed/);
        expect(simulateShot(setup, WORLD).motion.aborted).toBe(false);
    });

    it("raises grip-limit once in the strike, once after it, and follow-grip-limit once (P2b.2b.2b.3 §5)", () => {
        // A 20 N grip cannot carry the hands' share of the mallet's weight and the downswing's pull, so a hand
        // saturates in the impact and again in the follow-through: each is reported once, the first time.
        // Roll launch design §3.1 (was a 20 N grip): the hands re-anchor at the departure, so the slowed plan's
        // follow-through stays within 20 N; at 15 N a hand saturates in both again, an input change.
        // Gap register G2 (2026-11-17): the impact reports the first saturation before the departure and the first
        // after it, so that the judge can tell the strike's shock from a hold.
        const base = canonicalSetup("single-ball");
        const setup = { ...base, profile: { ...base.profile, body: { ...base.profile.body, gripLimit: 15 } } };
        const outcome = simulateShot(setup, WORLD, { trajectory: true });
        const limits = outcome.impact.events.filter((e) => e.kind === "grip-limit");
        const departure = outcome.impact.departure ?? NaN;
        expect(limits.map((e) => e.t < departure)).toEqual([true, false]);
        expect((outcome.trajectory as SwingTrajectory).flags.filter((f) => f === "follow-grip-limit")).toHaveLength(1);
    });

    const runsToFinish = (type: (typeof STROKE_TYPES)[number]): void => {
        const outcome = simulateShot(canonicalSetup(type), WORLD, { trajectory: true });
        const trajectory = outcome.trajectory as SwingTrajectory;
        // Exit criterion 4's identity, on every canonical setup.
        const plain = simulateShot(canonicalSetup(type), WORLD);
        expect(outcome.impact).toEqual(plain.impact);
        expect(outcome.motion).toEqual(plain.motion);
        expect(trajectory.flags).not.toContain("follow-cap");
        expect(outcome.impact.entryJumps?.count).toBe(0);
        expect(trajectory.finish).toBeGreaterThanOrEqual(trajectory.impactEnd);
        const jumps = boundaryJumps(trajectory, outcome.contact.drive as TrackDrive);
        // The release, the impact's start (every canonical downswing outlasts its lead) and end, and a stop's hold.
        // The hold is never a seam of its own: the impact cannot end before the drive's windows have (integrate's
        // `driveEnd`), so holdFrom = max(window end, impactEnd) is the impact's end unless the impact caps.
        // Flat push design, amendment 5: an impact held open to a catch that runs to its cap has no follow-through after
        // it, so no end seam (the unpractised full roll, off the face at 47 ms, rides its ball to the cap).
        // Roll launch design §3.1: the canonical pass roll, re-anchored at the departure, still rides its ball to the
        // impact's cap (0.45 s) but is no longer held open to a catch, so its follow-through runs on to 0.954 s and
        // the impact's end is a seam: only a cap with nothing after it drops the end seam.
        const capped =
            outcome.impact.events.some((e) => e.kind === "impact-cap") && trajectory.finish === trajectory.impactEnd
                ? 1
                : 0;
        expect(jumps).toHaveLength((type === "stop-ac" || type === "stop-gc" ? 4 : 3) - capped);
        for (const jump of jumps) {
            // P2b.2b.2c.3a gate stage 2: the hold's pitch impedance (was a fixed 1e-6 m): the position's slack scales
            // with the acceleration's change across the pair, as the velocity's bound scales with the acceleration
            // (positionBound; the trapezoid's error is O(Δa·Δt²)). The stops' holds now decelerate the head sharply
            // from the first held step: the GC stop's seam 3.12e-6 m against 4.52e-6 m, the AC stop's 9.33e-7 m against
            // 1.05e-5 m.
            // P2b.2b.2c.3a gate stage 2 (ruling 2026-10-28): the first held step's sample (was the 1 ms pair across the
            // hold's onset, whose trapezoid error at the AC stop's hands together was 1.853e-5 m against 1.304e-5 m).
            // A stop's impact-end and hold pair now spans that one step: the GC stop's 2.48e-10 m against 1.000e-6 m
            // (velocity 9.92e-5 against 5.89e-4 m/s), the AC stop's 8.98e-10 m against 1.001e-6 m (velocity 3.60e-4
            // against 1.71e-3 m/s).
            expect(jump.position, jump.name).toBeLessThanOrEqual(jump.positionBound);
            expect(jump.velocity, jump.name).toBeLessThanOrEqual(jump.bound);
        }
    };

    it.each(STROKE_TYPES.filter((type) => type !== "half-roll"))(
        "runs the %s canonical setup from the top to its finish (P2b.2b.2a design, exit criterion 3)",
        runsToFinish,
        60_000,
    );

    // P2b.2b.2b.2b: fast impedance (was skipped at the pre-flight gate). On the flex the half roll raised follow-cap:
    // from the strike the soft flex let the head pitch back, so at the pendulum phase's start it was still pitching
    // back; it swung back, then forward onto the turf, its pitch rate still positive at FOLLOW_CAP (with the push
    // intent, gate round 1, all but at its apex: θ +0.180 rad, rising at 0.007 rad/s). With the hands' mass and grip
    // tissue (gate round 2) it reaches its apex at 953.7 ms, 46 ms short of the cap. P2b.2b.2b.2b: arm chain (was
    // 953.7 ms): 894.4 ms, θ +0.298 rad. P2b.2b.2b.2b: continuous α (was 894.4 ms, θ +0.298 rad): 883.7 ms,
    // θ +0.295 rad. P2b.2b.2b.2b: posture-holding push (was 883.7 ms, θ +0.295 rad): 911.3 ms, θ +0.208 rad.
    // P2b.2b.2b.2b: hold relaxes from the first departure (was 911.3 ms, θ +0.208 rad): 904.6 ms, θ +0.243 rad.
    it("runs the half-roll canonical setup from the top to its finish (P2b.2b.2a design, exit criterion 3)", () => {
        runsToFinish("half-roll");
    });

    it("judges 'plays away from' on a whole croquet stroke at 90.1° from the line of centres, not at 89.9°", () => {
        // Prototype: at 89.9° no finding (the striker's ball grazes the croqueted ball 0.11 µm deep, past
        // CONTACT_TOLERANCE); at 90.1° both clauses, the croqueted ball behind the striker's never pressed, the angle
        // 1.5725 rad.
        const clauses = (degrees: number) =>
            simulateShot(croquetAt(degrees))
                .faults.findings.filter((f) => f.law === "29.1.13")
                .map((f) => Object.keys(f.evidence));
        expect(clauses(89.9)).toEqual([]);
        expect(clauses(90.1)).toEqual([["peakPenetration"], ["angle"]]);
    });

    it("finds 29.1.14 only in a stroke of Law 29.2.3: the canonical AC stop's head meets the turf", () => {
        // Prototype: the head on the turf from 12.70 ms, 1.73 mm deep, 1.71 mm of slide (pre-flight, with the check to
        // rest: 12.52 ms, 1.80 mm, 1.83 mm).
        // P2b.2b.2b.3: the turf strike, on the default box through the jab (was on the legacy round head): the head on
        // the turf from 18.34 ms, 0.32 mm deep.
        // P2b.2b.2c.2b: the croquet gap's default, 1 mm; pinned at gap 0, where the head's dig was measured: at 1 mm
        // the face double-taps the striker's ball (0.005–1.095 and 1.265–2.620 ms) and the head never meets the turf
        // by the impact's end at 20.000 ms, so no 29.1.14.
        // P2b.2b.2c.3a gate stage 2: the AC stop's grip retune (was the default grip): the stroke takes the jab
        // variant's grip. At the hands together and the firm top hand the 2 mm jab never meets the turf in the impact,
        // so no 29.1.14 at the default grip.
        const setup = canonicalSetup("stop-ac", { croquetGap: 0, stroke: { jab: J_ON, grip: JAB_GRIP } });
        const dug = simulateShot({ ...setup, hampered: true }).faults.findings.filter((f) => f.law === "29.1.14");
        expect(dug).toHaveLength(1);
        expect(dug[0]).toMatchObject({ tier: "possible-fault", ball: "blue" });
        expect(simulateShot(setup).faults.findings.map((f) => f.law)).not.toContain("29.1.14");
    });

    it("records the canonical AC stop's turf events, in its impact and its follow-through", () => {
        // User decision 2026-10-25: the stroke may rub the lawn and disturb the grass but must not damage the turf, so
        // neither the impact nor the follow-through raises head-deep or turf-yield. At 6° and 20 mm below the face's
        // centre the head went 3.6 mm deep and yielded the soil.
        // P2b.2b.2c.3a: one law after contact (was ["turf-lift"] alone and no follow-through flag). The AC stop's loose
        // hands (γ_T = g_B = 0.1) now feed a tenth of the head's weight through their chains and flex at a tenth of
        // the gain, where the swing law's top damper carried the rest at its sinking rate; the head sinks into the
        // turf at the impact's end, yielding it at 19.41 ms and passing the depth limit at 19.95 ms, and on into the
        // follow-through. This departs from the user's decision of 2026-10-25: for the gate (stage 2, where amendment
        // A1 allows the AC stop's grip a retune). Pinned as it now stands, so that the retune shows.
        // P2b.2b.2c.3a gate stage 2: the AC stop's grip retune (was impact events ["turf-lift", "turf-yield",
        // "impact-head-deep"] and follow-through flags ["follow-turf-yield", "follow-head-deep"]): with the hands
        // together (γ_T 1, g_B 0.1) the impact only lifts the turf (0.595 ms), the head never meeting it, and the
        // follow-through rubs it from about 178 ms, 0.19 mm in, without yielding it: the user's decision holds again.
        // The firm top hand's hold now reaches the default grip limit (follow-grip-limit), which is not turf damage.
        // Accepted as it stands (gate stage 2 ruling 2026-10-28): the hands are at their physical limit with one hand's
        // breadth of lever. The user's hypothesis that more leverage would keep them inside it is a P2b.2b.2c.3b item.
        // P2b.2b.2c.3b gate stage 1 (user ruling 2026-11-05): the 11 mm dip removed (was ["follow-grip-limit"]): the
        // hold's grip limit came with the dip, and the hands now hold the canonical stop inside it.
        // Jab heel friction design §10 (was ["turf-lift"] and no flag): the jab's dip from 5 ms early lifts the turf
        // twice and, still under way after the balls part, brings the hold to its grip limit in the follow-through
        // (follow-grip-limit: no class, the balls gone; design A8 item 5). The head never yields the turf.
        const outcome = simulateShot(canonicalSetup("stop-ac"), undefined, { trajectory: true });
        expect(outcome.impact.events.map((e) => e.kind)).toEqual(["turf-lift", "turf-lift"]);
        const flags = (outcome.trajectory as SwingTrajectory).flags;
        expect(flags).toEqual(["follow-grip-limit"]);
    });

    it("raises no 29.1.6.1 on the canonical drive: its follow-through does not catch the ball again", () => {
        // At the guide's full effort the head returns to the striker's ball 96.4 ms after contact (+49 % on its speed,
        // a possible 29.1.6.1); at 0.75 nothing re-contacts it after the parting.
        const outcome = simulateShot(canonicalSetup("drive"));
        expect(outcome.faults.findings.map((f) => f.law)).not.toContain("29.1.6.1");
    });

    it("ends a gentle tap before the cap", () => {
        // Review focus 1. Prototype: a 0.1 m/s tap ends at 10 ms, the pendulum's window.
        const kinds = simulateShot(
            canonicalSetup("single-ball", { stroke: { backswing: backswingFor(canonicalSetup("single-ball"), 0.1) } }),
        ).impact.events.map((e) => e.kind);
        expect(kinds).not.toContain("impact-cap");
        expect(kinds).not.toContain("impact-head-approaching");
    });

    it("finds a crush when the tracked head drives the ball into an upright", () => {
        // Review focus 5. Prototype: 29.1.8 and 29.1.9 (the ball touches the upright at the start); 57.8 ms.
        const hoop = WORLD.hoops[0] as Hoop;
        const upright = vec3(X, Y + R + hoop.uprightRadius, 0);
        const centre = add(upright, scale(hoopLateral(hoop), -hoopHalfSpan(hoop)));
        const world: World = { ...WORLD, hoops: [{ ...hoop, centre }] };
        const outcome = simulateShot(canonicalSetup("single-ball", { world }), world);
        expect(outcome.faults.findings.map((f) => f.law)).toContain("29.1.8");
        expect(outcome.motion.aborted).toBe(false);
    });

    const croquet = canonicalSetup("drive");
    const rejections: readonly [string, ShotSetup, RegExp][] = [
        ["an absent striker", { ...withOthers(), striker: "red", balls: { blue: at(X, Y) } }, /striker red is not in/],
        ["a live ball not in the setup", { ...canonicalSetup("single-ball"), live: ["black"] }, /live ball black/],
        ["the striker live", { ...withOthers(), live: ["blue"] }, /cannot be live/],
        ["a live ball listed twice", { ...withOthers(), live: ["red", "red"] }, /listed twice/],
        ["a croquet stroke without a croqueted ball", { ...withOthers(), stroke: croquet.stroke }, /needs a croqueted/],
        ["the striker croqueted", { ...croquet, croqueted: "blue" }, /cannot be the striker/],
        ["a croqueted ball not in the setup", { ...croquet, croqueted: "yellow" }, /croqueted ball yellow is not in/],
        [
            "a croqueted ball not touching",
            { ...croquet, balls: { ...croquet.balls, red: at(X, Y + 2 * R + 0.01) } },
            /within 2 mm of the striker/,
        ],
        [
            "a croqueted ball in a single-ball stroke",
            { ...withOthers(), croqueted: "red" },
            /only for a croquet stroke/,
        ],
        ["a non-positive lawn speed", { ...canonicalSetup("single-ball"), lawnSpeed: 0 }, /lawnSpeed/],
        [
            "a lawn speed the default world cannot use",
            { ...canonicalSetup("single-ball"), lawnSpeed: 1 },
            /rollingResist/,
        ],
    ];

    it.each(rejections)("rejects %s", (_name, setup, pattern) => {
        expect(() => simulateShot(setup)).toThrow(RangeError);
        expect(() => simulateShot(setup)).toThrow(pattern);
    });
});

describe("the croquet stroke's gap (P2b.2b.2c.2b design §3, §8.1)", () => {
    const gapped = (g: number): ShotSetup => {
        const setup = canonicalSetup("drive");
        return { ...setup, balls: { ...setup.balls, red: at(X, Y + 2 * R + g) } };
    };

    it("accepts a croqueted ball 0, 1 and just under 2 mm from the striker", () => {
        for (const g of [0, 0.001, 0.002 - 1e-9]) {
            expect(() => simulateShot(gapped(g), WORLD)).not.toThrow();
        }
    });
    it("rejects one at 2 mm and beyond, with the gap in its message", () => {
        for (const g of [0.002 + 1e-12, 0.0025, 0.01]) {
            expect(() => simulateShot(gapped(g), WORLD)).toThrow(/within 2 mm of the striker \(gap 0\.0/);
        }
    });
    it("still accepts a croqueted ball overlapping within CONTACT_TOLERANCE", () => {
        // Review focus 2: overlap is validateImpact's, as before.
        expect(() => simulateShot(gapped(-5e-10), WORLD)).not.toThrow();
    });
    it("plays a gapped drive end to end", () => {
        const outcome = simulateShot(canonicalSetup("drive", { croquetGap: 0.0015 }), WORLD);
        expect(outcome.impact.touchingAtStart).not.toContain(ballPairKey("blue", "red"));
        expect(outcome.impact.timeline[ballPairKey("blue", "red")]?.length).toBeGreaterThan(0);
    });
});

describe("the effective mass (P2b.2b.1 design, exit criterion 3)", () => {
    it("presents between 0.9·m and M at the face on the canonical drive, and the strike measures it", () => {
        const setup = canonicalSetup("drive");
        const contact = buildContact(setup, WORLD);
        const { arc, hands } = contact.drive as TrackDrive;
        const { head } = contact;
        // P2b.2b.2b.2c: the mallet (was 1.0066): 1.1095 kg against the head's 1.0 kg.
        const body = swungBody(head, hands, arc.radius);
        const closed = effectiveMass(body, head, contact.orientation, arc.aim);
        // A rigid body's effective mass at any point is at most its mass, 1/m_eff ≥ 1/M; the shaft raises it past m
        // (P2b.2b.2b.2c design §4.4).
        expect(closed).toBeGreaterThanOrEqual(0.9 * head.mass);
        expect(closed).toBeLessThanOrEqual(body.mass);

        // The strike's own measure: the balls' momentum along aim gained over the first face–ball interval, over the
        // face centre's loss of speed along aim. Both balls count: in a croquet stroke the croqueted ball takes its
        // share through the striker's during the interval. Prototype (the round head): 1.00655 kg, within 3.3e-5 of
        // the closed form.
        const probe = recorder();
        const impact = simulateImpact(contact, setup.balls, WORLD, { probe });
        const strike = hits(impact)[0] as ContactInterval;
        expect(strike.start).toBeGreaterThan(0);
        // Snapshot i holds the state at the end of step i, t = (i + 1)·IMPACT_DT.
        const state = (t: number) => probe.snapshots[Math.round(t / IMPACT_DT) - 1] as ImpactSnapshot;
        const before = state(strike.start);
        const after = state(strike.end);
        expect(before.t).toBeCloseTo(strike.start, 12);
        expect(after.t).toBeCloseTo(strike.end, 12);
        const faceCentre = vec3(head.length / 2, 0, 0);
        const faceSpeed = (s: HeadState): number =>
            dot(add(s.velocity, cross(s.angularVelocity, rotate(s.orientation, faceCentre))), arc.aim);
        const momentum = (s: ImpactSnapshot): number =>
            s.balls.reduce((p, ball) => p + WORLD.ball.mass * dot(ball.velocity, arc.aim), 0);
        const measured = (momentum(after) - momentum(before)) / (faceSpeed(before.head) - faceSpeed(after.head));
        // 1 %: the hands draw 0.40 % of the single-ball strike's transfer (design §3.4) and the turf's friction on the
        // balls over the 1.2 ms interval less; the prototype's (the round head) agreement is 300 times closer.
        expect(Math.abs(measured / closed - 1)).toBeLessThanOrEqual(0.01);
    });
});

describe("the mechanisms (design §8.1), on the canonical setups", () => {
    // Every figure below is the prototype's (pass 4 at aeadd4c, with design §5.4's values); pre-flight re-measures.
    it("the drive's follow-through strikes the striker's ball again, and the impact then ends by itself", () => {
        // Prototype: hits at 0.01–1.20 ms and 91.76–92.61 ms. Planning, at the 0.45 s cap: the impact ends by itself
        // 181.4 ms after contactAt, with no impact-cap and no impact-head-approaching.
        const { contact, impact } = simulateShot(canonicalSetup("drive"));
        const [first, second] = hits(impact);
        expect(hits(impact).length).toBeGreaterThanOrEqual(2);
        expect((second as ContactInterval).start).toBeGreaterThan((first as ContactInterval).end);
        expect((second as ContactInterval).end).toBeLessThanOrEqual(impact.duration);
        const kinds = impact.events.map((e) => e.kind);
        expect(kinds).not.toContain("impact-cap");
        expect(kinds).not.toContain("impact-head-approaching");
        expect(impact.duration).toBeLessThan((contact.drive as TrackDrive).arc.contactAt + TRACK_IMPACT_CAP);
    });

    it("no extra push: at guideEffort 0 or 1 the 2 m/s drive strikes twice and ends by itself", () => {
        // Planning: at 0 one hit (0.01–1.20 ms), the impact ending by itself 110.6 ms after contactAt with no
        // impact-cap and no impact-head-approaching; at 1 four hits (from 0.01, 81.94, 126.77 and 159.11 ms), 268.9 ms.
        // P2b.2b.2c.2b: the croquet gap's default, 1 mm (was one hit at 0 and more than one at 1): at 0 two hits
        // (0.005–1.095 and 1.640–3.045 ms), the strike's double tap across the gap, the impact ending by itself
        // 118.7 ms long; at 1 three, the push's re-hit from 82.52 ms after the double tap.
        // P2b.2b.2c.3a: one law after contact (was more than two hits at 1: the double tap and the re-hit at 82.45 ms,
        // the impact 211.2 ms long). The swing law's push after the release, guideEffort × max(0, c_B·lag), is gone:
        // guideEffort now scales only the bottom hand's flex, which holds the head to its path both ways. At 1 the
        // drive strikes twice too, 0.005–0.700 and 1.315–2.230 ms, and ends by itself at 124.6 ms (119.4 ms at 0).
        const at = (guideEffort: number) =>
            simulateShot(
                canonicalSetup("drive", {
                    stroke: { backswing: backswingFor(canonicalSetup("drive"), 2), guideEffort },
                }),
            );
        const none = at(0);
        expect(hits(none.impact)).toHaveLength(2);
        const kinds = none.impact.events.map((e) => e.kind);
        expect(kinds).not.toContain("impact-cap");
        expect(kinds).not.toContain("impact-head-approaching");
        expect(none.impact.duration).toBeLessThan((none.contact.drive as TrackDrive).arc.contactAt + TRACK_IMPACT_CAP);
        expect(hits(at(1).impact)).toHaveLength(2);
    });

    it("a firm, lower bottom hand lowers the drive's ratio", () => {
        // Prototype: bottom hand at 0.30 m, grip 1: five hits and ratio 1.24, against two hits and 3.32.
        // P2b.2b.2c.3a: one law after contact (was "an accelerating bottom hand turns the drive's double hit into a
        // triple and lowers its ratio": four hits, re-hits at 17.5 and 41.5 ms, ratio 1.122 against the canonical
        // 3.753). The swing law's rate guide and its push after the release drove the re-hits; the unified law's
        // bottom hand feeds g_B × its share and flexes to its path. The firm, lower hand still lowers the ratio, 3.543
        // against the canonical 3.924, with the double tap alone (0.005–0.675 and 0.995–1.830 ms).
        const canonical = canonicalSetup("drive");
        const strong = canonicalSetup("drive", { stance: { bottom: 0.3, bottomGrip: 1 } });
        const guided = simulateShot(canonical);
        const pushed = simulateShot(strong);
        expect(hits(pushed.impact)).toHaveLength(2);
        expect(ratio(strong, pushed)).toBeLessThan(ratio(canonical, guided));
    });

    it("the GC stop strikes once, the AC stop twice, and the AC stop's coaching ratio exceeds the drive's", () => {
        // User decision (2026-10-06): the AC stop is told from the drive by its ratio, not by the striker's ball's
        // speed at the impact's end (1.3800 against 1.3919 m/s, taken 21.6 and 181 ms after contact). Pre-flight: one
        // hit each; ratios 6.464 (AC stop) and 3.316 (drive).
        // P2b.2b.2c.2b: the croquet gap's default, 1 mm (was one hit each): the AC stop two (0.005–1.095 and
        // 1.265–2.620 ms), the double tap: the striker's ball leaves the face, meets the croqueted ball 0.685 ms in
        // and, slowed by it, is caught by the face again. The GC stop, a single-ball stroke, one.
        const drive = canonicalSetup("drive");
        const acStop = canonicalSetup("stop-ac");
        expect(hits(simulateShot(acStop).impact)).toHaveLength(2);
        expect(hits(simulateShot(canonicalSetup("stop-gc")).impact)).toHaveLength(1);
        expect(ratio(acStop, simulateShot(acStop))).toBeGreaterThan(ratio(drive, simulateShot(drive)));
    });

    it("the GC stop's check slows its head, never back, where a single-ball stroke's follows through", () => {
        // User decision (2026-10-06): a check brakes the head to rest, not past it. The GC stop is a single-ball
        // stroke, its ball leaving at much the same speed as the single-ball stroke's, so the check shows in the head.
        // Pre-flight: the GC stop's head ends the impact at −3.2e-4 m/s along aim, its lowest after the strike (its
        // pitch rate −5.5e-7 rad/s); the single-ball stroke's at 1.3151 m/s. The planned deceleration alone, sized for
        // the unstruck head, left it at −1.0928 m/s, moving back.
        // The hands at TEST_GRIP_LIMIT, so that the check alone is pinned; the default limit's case follows.
        const probe = recorder();
        const setup = unlimited(canonicalSetup("stop-gc"));
        const gcStop = simulateImpact(buildContact(setup, WORLD), setup.balls, WORLD, { probe });
        const strikeEnd = (hits(gcStop)[0] as ContactInterval).end;
        const lowest = Math.min(
            ...probe.snapshots.filter((s) => s.t > strikeEnd).map((s) => dot(s.head.velocity, vec3(0, 1, 0))),
        );
        const plain = simulateShot(canonicalSetup("single-ball", { targetGap: GC_STOP_GAP })).impact;
        // P2b.2b.2c.3a: one law after contact (was the head at rest, |v| < 0.01 m/s, at the impact's end). The check's
        // share now reaches the head through the hand–arm chains, late in the 10 ms pulse, and the bottom hand flexes
        // the struck head towards its planned path where the swing law's guide steered its rate into [0, ω_path]. The
        // head slows all the way, never back, and ends the impact at 0.7419 m/s along aim, about half the single-ball
        // stroke's 1.4150 m/s; the stop's hold takes it from there. It no longer reaches rest by the window's end, as
        // the user's decision of 2026-10-06 has it: unpredicted in size, for the gate (stage 2). Hands-from-lean gate
        // (user ruling 2026-11-14): the half roll's hands, the bottom at 0.4572 m (was 0.45 m); 0.7399 m/s (was 0.7419).
        // User ruling 2026-11-23: the half roll's bottom hand halfway to the head, 0.4025 m; 0.7553 m/s (was 0.7399).
        // Hands from the film (engine 0.60.0): the half roll's bottom hand at 0.57 of the shaft, 0.5212 m; 0.7251 m/s (was 0.7553).
        // Measured friction (engine 0.67.0): 0.7252 m/s (was 0.7251).
        // The turf's grip damped harder (engine 0.69.0): 0.7251 m/s (was 0.7252).
        expect(headSpeed(gcStop)).toBeCloseTo(0.7251, 4);
        expect(lowest).toBeGreaterThan(-0.01);
        expect(headSpeed(plain)).toBeGreaterThan(1);
        expect(headSpeed(gcStop)).toBeLessThan(0.6 * headSpeed(plain));
    });

    it("the GC stop's check reaches the default grip limit, and says so (P2b.2b.2b.3 design §5)", () => {
        // At F_max = 435 N (Young et al. 2009) a hand saturates in the GC stop's check: the impact records grip-limit.
        const setup = canonicalSetup("stop-gc");
        const gcStop = simulateImpact(buildContact(setup, WORLD), setup.balls, WORLD);
        expect(gcStop.events.filter((e) => e.kind === "grip-limit")).toHaveLength(1);
    });

    it("never lets a hand exceed F_max in the GC stop's canonical follow-through", () => {
        // §8.1.4: every follow probe sample's hand forces.
        for (const s of followSamples(canonicalSetup("stop-gc"))) {
            expect(length(s.top)).toBeLessThanOrEqual(GRIP_LIMIT * (1 + 1e-9));
            expect(length(s.bottom)).toBeLessThanOrEqual(GRIP_LIMIT * (1 + 1e-9));
        }
    });

    it("gives the default body an arm that returns a slid anchor in 27.8 ms", () => {
        const hold = defaultProfile.body.flex.hold as FlexHold;
        expect(hold.damping / hold.stiffness).toBeCloseTo(20.7 / 744, 15);
    });

    it("the GC stop's check brakes the head through the hands: firmly at drive −1, all but nil at 0", () => {
        // D9.2, restated as the design's total hand impulse. On the touching setup the prototype gave +1.697 N·s
        // checked and −2.465 N·s coasting; pre-flight, on the target setup with the check to rest, +1.187 N·s and
        // −0.789 N·s. Roll launch design §3.1 and amendment 3 (was negative at drive 0): the coasting stroke, not a
        // check, re-anchors its hands at the departure to the head's pace, so they no longer drive it on: +0.049 N·s,
        // against the check's +0.681 N·s.
        const checked = braking(canonicalSetup("stop-gc")).hands;
        const coasting = braking(canonicalSetup("stop-gc", { stroke: { drive: 0 } })).hands;
        expect(checked).toBeGreaterThan(0);
        expect(Math.abs(coasting)).toBeLessThan(0.1);
        expect(checked).toBeGreaterThan(10 * Math.abs(coasting));
    });

    it("the AC stop's relaxed head meets the turf after the ball and the turf brakes it, not too deep", () => {
        // D9.1, on the canonical stop. Prototype (11 mm dip): the first face interval ends at 1.17 ms, the head on
        // the turf 12.70–21.48 ms, 1.73 mm deep (10 mm: 1.32; 12 mm: 2.11 and impact-head-deep), turf +0.376 N·s.
        // Pre-flight, with the check to rest: 12.52–21.38 ms, 1.80 mm (10 mm: 1.40; 12 mm: 2.19 and deep), +0.401 N·s.
        // P2b.2b.2b.3: the turf strike, on the default box through the jab (was on the legacy round head): the head on
        // the turf from 18.34 ms, 0.32 mm deep, the striker leaving at 1.5660 m/s, no turf-yield or impact-head-deep.
        // P2b.2b.2c.2b: the croquet gap's default, 1 mm; pinned at gap 0, where the turf's braking was measured: at
        // 1 mm the face double-taps the striker's ball (0.005–1.095 and 1.265–2.620 ms), the head never meets the
        // turf by the impact's end at 20.000 ms, and the striker's ball leaves at 1.4863 m/s.
        // P2b.2b.2c.3a gate stage 2: the AC stop's grip retune (was the default grip): the stroke takes the jab
        // variant's grip. At the hands together and the firm top hand the 2 mm jab never meets the turf in the impact
        // (events ["turf-lift"] alone), so the default grip no longer shows the turf's braking.
        // Engine 0.47.0: the dip on time, as measured (the AC stop's default jab dips 10 ms early).
        const jabbed = canonicalSetup("stop-ac", {
            croquetGap: 0,
            stroke: { jab: J_ON, grip: JAB_GRIP, timing: ON_TIME },
        });
        const { impact, turf } = braking(jabbed);
        const dug = impact.timeline["head/turf"]?.[0] as ContactInterval;
        expect(dug).toBeDefined();
        expect(dug.start).toBeGreaterThanOrEqual((hits(impact)[0] as ContactInterval).end);
        expect(turf).toBeGreaterThan(0);
        // P2b.2b.2c.2d: the canonical stance, 5° back at 22.5 mm below the face's centre (was 4° at 20 mm, events
        // ["turf-lift"]): with this deliberate 2 mm jab the head yields the turf at 15.46 ms and reaches the depth
        // limit at 16.57 ms. The user's rule that the stroke must not damage the turf applies to the default stroke
        // (the next test); a jab with the dip uses the ground to slow the mallet, so its dig is a recorded consequence.
        // P2b.2b.2c.3a: one law after contact (was the yield at 15.46 ms and the depth limit at 16.57 ms): the loose
        // hands' flex replaces the swing law's damper, and the head, on the turf from 16.47 ms, yields it at 17.49 ms
        // and reaches the depth limit at 17.92 ms.
        // P2b.2b.2c.3a gate stage 2: the jab variant's grip gives these figures unchanged.
        // Shapes design §8, ruling 19: the stance 6° back (was the yield at 17.49 ms and the depth limit at 17.92 ms):
        // the head, lower behind, lifts off the turf twice before the dig, meets it from 12.79 ms, yields it at
        // 13.89 ms and reaches the depth limit at 14.25 ms.
        // Roll launch design §3.1f, amendment 8 (was the yield at 13.885 ms and the depth limit at 14.25 ms): the
        // face's friction 0.38 and the balls' 0.16; the head meets the turf from 12.76 ms, yields it at 13.86 ms and
        // reaches the depth limit at 14.225 ms.
        // Gap register, the third refit (engine 0.42.0; was the yield at 13.86 ms and the depth limit at 14.225 ms): the
        // yield at 13.875 ms and the depth limit at 14.24 ms. Relaxing turf (engine 0.61.0): 13.835 and 14.195 ms.
        expect(impact.events.map((e) => e.kind)).toEqual(["turf-lift", "turf-lift", "turf-yield", "impact-head-deep"]);
        const times = impact.events.map((e) => ("t" in e ? e.t : NaN));
        expect(times[2]).toBeCloseTo(0.013835, 5);
        expect(times[3]).toBeCloseTo(0.014195, 5);
    });

    // Spec exit criterion 2 (P2b.2b.2b.2b). On the bed (P2b.2b.2b.2a) the canonical pass roll's follow-through kept its
    // face on the striker's ball and pinned it in its pit; the roll's stroke (the flex, the push with no brake and the
    // pendulum phase) lets it go. The test is unchanged: drive +1 against 0, at the canonical pendulum phase.
    // Roll launch design §3.1c–e (was 1.8882 and 1.3607 m/s at the last note): with the path restarted from the head
    // once the parting has held and the push's pitch hold ended there, the punch acts only before the ball leaves;
    // 1.6605 against 1.6668 m/s. A known gap with the rolls' topspin (amendment 8), for the user.
    // Amendment 8 (was it.fails): with the face's friction fitted (0.38) and the balls' (0.16), 1.5443 against 1.5436
    // m/s, a margin of 0.7 mm/s.
    // Restart confirmation design (was passing by 0.7 mm/s): with the 0.5 ms hold the hands no longer drive the striker's
    // ball on after the face's re-catch, punch or not; 1.4971 against 1.5034 m/s. The push acts only through the
    // strike, where its 0.6 ms leaves no margin. A known gap, for the refit and the user (gap register G2).
    // Prototype: 1.226 m/s at drive +1, 1.099 m/s at drive 0. P2b.2b.2b.2a: Hertzian face (was 1.099 at drive 0): 1.894
    // m/s at drive +1, 0.29 m/s at drive 0, the coasted ball already pinned under the face. P2b.2b.2b.2a: turf bed (was
    // 1.894 and 0.29): 0.038 m/s at drive +1, 0.088 m/s at drive 0, both pinned. P2b.2b.2b.2b: hands' arc (was
    // it.fails): 1.2170 and 1.1300 m/s. P2b.2b.2b.2b: flex (was 1.2170 and 1.1300): 1.8786 and 1.6386 m/s. P2b.2b.2b.2b:
    // push intent and fast impedance (was 1.8786 and 1.6386): 1.7016 and 1.2624 m/s. P2b.2b.2b.2b: arm chain (was 1.7016
    // and 1.2624): 1.8493 and 1.2824 m/s. P2b.2b.2b.2b: continuous α (was 1.8493 and 1.2824): 1.8412 and 1.2824 m/s.
    // P2b.2b.2b.2b: posture-holding push (was 1.8412 and 1.2824): 2.1111 and 1.3187 m/s. P2b.2b.2b.2b: hold relaxes from
    // the first departure (was 2.1111 and 1.3187): 1.8882 and 1.3607 m/s.
    // Engine 0.46.0 (was it.fails): the pass roll's hands push from 10 ms before contact, at 36° over a 30 ms window;
    // 1.7733 against 1.6505 m/s.
    it("the pass roll's punch leaves the striker's ball faster than a coasting pass roll", () => {
        const punched = simulateShot(canonicalSetup("pass-roll")).impact;
        const coasted = simulateShot(canonicalSetup("pass-roll", { stroke: { drive: 0 } })).impact;
        expect(strikerSpeed(punched)).toBeGreaterThan(strikerSpeed(coasted));
    }, 60_000);

    // Prototype: the impact starts 30 ms before contact; the head on the turf from 20.72 ms, the ball struck from
    // 31.05 ms; the striker's ball at 1.214 m/s against 1.380 on time.
    // P2b.2b.2b.3: the turf strike, on the default box through the jab (was on the legacy round head): the head
    // on the turf from 28.55 ms, 0.73 mm deep, the ball struck from 30.36 ms; the striker's ball at 1.5540 m/s
    // against 1.5666 on time.
    // P2b.2b.2c.2b: the croquet gap's default, 1 mm; pinned at gap 0, where the early dip's slowing was measured:
    // at 1 mm both runs double-tap the striker's ball (on time 0.005–1.095 and 1.265–2.620 ms, early 30.355–31.450
    // and 31.635–32.985 ms), and along the lawn the early one leaves faster, 1.5050 against 1.4661 m/s.
    const onTimeDip = () =>
        simulateShot(canonicalSetup("stop-ac", { croquetGap: 0, stroke: { jab: J_EARLY, timing: ON_TIME } })).impact;
    const earlyOutcome = () =>
        simulateShot(
            canonicalSetup("stop-ac", {
                croquetGap: 0,
                stroke: { jab: J_EARLY, timing: { arc: 0, hands: 0, dip: -0.03 } },
            }),
        );
    const earlyDip = () => earlyOutcome().impact;

    it("a dip 30 ms early on a croquet stroke is planned into the downswing", () => {
        // P2b.2b.2c.2d: the planner includes a croquet stroke's dip (was: the head on the turf before the ball): the
        // pivot raised 15.000 mm, approach 14.5473 mm at contact. The deliberate graze remains a single-ball play
        // (turfStrike.test.ts).
        const early = earlyOutcome();
        expect(early.impact.timeline["head/turf"]).toBeUndefined();
        expect(early.approach.clearance).toBeCloseTo(CANONICAL_CLEARANCE["stop-ac"], 6);
        expect(early.approach.before).toBe(0);
    });

    it("a dip 30 ms early sends the striker's ball slower along the lawn", () => {
        // Along the lawn (user ruling 2026-10-17): full speed is not slower, because the heel's touch also lifts the
        // ball (vertical 0.238 m/s against 0.059 on time), which the full speed counts as faster (1.5721 against
        // 1.5677 m/s).
        // P2b.2b.2c.2d: the minimum-jerk pulse and the planner including a croquet stroke's dip (was 1.34257 against
        // 1.34340 m/s, slower): early 1.34586 against 1.34934 m/s, slower, with no turf strike; the vertical 0.2142
        // against 0.0751 m/s; the cause of the ordering is untraced. Gate 1 ruled "Keep it planned (Recommended)": a
        // mistimed early dip on a croquet stroke shows in the speed, not by grounding.
        const along = (impact: ImpactResult): number => {
            const { x, y } = (impact.handover.blue as BallState).velocity;
            return Math.hypot(x, y);
        };
        expect(along(earlyDip())).toBeLessThan(along(onTimeDip()));
    });

    it.each(["single-ball", "half-roll"] as const)(
        "a depthless dip MAX_LEAD early on the %s leaves the head on its planned path at contact",
        (type) => {
            // Without the position spring on a downswing the impact starts MAX_LEAD early (the dip, handDrop 0, leaves
            // the path unchanged) and the head must still arrive at the contact pose at the planned speed. The
            // reviewer measured 2.0-3.24 µm of path error and 3.00000-3.00001 m/s, hence the bounds below.
            const setup = canonicalSetup(type, { stroke: { timing: { arc: 0, hands: 0, dip: -MAX_LEAD } } });
            const planned = simulateShot(canonicalSetup(type), WORLD);
            const contact = simulateShot(setup, WORLD).contact;
            let atContact: HeadState | undefined;
            const probe: ImpactProbe = {
                step: (s) => {
                    if (atContact === undefined && s.t >= MAX_LEAD - IMPACT_DT / 2) {
                        atContact = s.head;
                    }
                },
            };
            simulateImpact(contact, setup.balls, WORLD, { probe });
            const head = atContact as HeadState;
            expect(head).toBeDefined();
            expect(length(sub(head.position, planned.contact.position))).toBeLessThan(5e-6);
            expect(Math.abs(length(head.velocity) - planned.contactSpeed)).toBeLessThan(1e-4);
        },
    );
});

describe("the head's turf contact after the strike (P2b.2b.2b.3; user ruling 2026-10-16)", () => {
    it("hands a stop whose head rests on the turf over to the follow-through, not to the cap", () => {
        // The preset stop-ac 2 m/s, drive 0, at the canonical contact (−0.0225 m), side 0. After the check its relaxed
        // hands follow the pendulum, which drags the head back and forth on the turf, carrying its weight about 0.5 mm
        // deep; the pair held the impact open to TRACK_IMPACT_CAP (impact-cap at 450 ms). Once the ball has gone and
        // the drive is done, the follow-through takes the head's turf contact over: the impact ends by itself (now at
        // 209 ms, on its other terms; was 262 ms) and the follow-through's head is in the turf.
        // P2b.2b.2c.2d: the canonical stance is 5° back at 22.5 mm below the face's centre (was 4° at 20 mm), and the
        // case strikes at that canonical contact (was 3 mm above the canonical one, −0.017 m). 3 mm above it, at
        // −0.0195 m, the head yields the soil and goes 2.1 mm deep (turf-yield, impact-head-deep). At the canonical
        // contact the head rests on the turf from 17.9 ms to 178 ms at up to 21 N.
        // P2b.2b.2c.3b gate stage 1 (user ruling 2026-11-05): the preset's 11 mm dip removed, so the case asks for it as
        // a jab (was the preset's): without it the head never meets the turf.
        const base = canonicalSetup("stop-ac", { world: WORLD });
        // Engine 0.47.0: the dip on time, as measured (the AC stop's default jab dips 10 ms early).
        const preset = { ...base.stroke, drive: 0, jab: 0.011, timing: ON_TIME };
        const setup = { ...base, stroke: preset };
        const shot = { ...setup, stroke: { ...preset, backswing: backswingFor(setup, 2, WORLD) } };
        const { impact, trajectory } = simulateShot(shot, WORLD, { trajectory: true });
        expect(impact.events.map((e) => e.kind)).not.toContain("impact-cap");
        expect(impact.duration).toBeLessThan(TRACK_IMPACT_CAP);
        expect(impact.handover.blue).toBeDefined();
        // P2b.2b.2c.3a: one law after contact (was the head on the turf 18.89–152.71 ms and in taps to 192.3 ms, where
        // the impact ended by itself, and the follow-through dragging it through the turf, 0.40 mm deep, to its finish
        // at 480 ms). The AC stop's loose hands (γ_T = g_B = 0.1) now feed a tenth of the head's weight and flex at a
        // tenth of the gain, so the head strikes the turf at 18.17 ms, yields it at 18.92 ms (turf-yield), reaches
        // 1.71 mm deep at 21 ms and rebounds clear at 24.44 ms. The impact still ends by itself, at 46.1 ms, and its
        // pitch rate is already at or below zero there, so the follow-through finishes at once: this setup no longer
        // reaches the turf's handover to the follow-through. Unpredicted, for the gate (stage 2's AC stop, amendment
        // A1).
        // P2b.2b.2c.3a gate stage 2: the AC stop's grip retune (was on the turf 18.17–24.44 ms, turf-yield at 18.92 ms,
        // the impact ending at 46.1 ms): with the hands together (γ_T 1, g_B 0.1) the head is on the turf 18.92–26.95
        // ms and yields it at 21.26 ms, and the impact ends by itself at 52.4 ms with the follow-through finishing at
        // once. The retune does not restore the turf's handover to the follow-through.
        // Roll launch design §3.1 (was on the turf 18.92–26.95 ms in the impact, the follow-through finishing at once):
        // at drive 0 the stroke is no check, so its hands re-anchor at the departure (0.69 ms, rate 0.446) to the
        // head's pace. The impact ends by itself at 20.0 ms before the head meets the turf, and the follow-through takes
        // the turf over, the jab's dip yielding it and passing the depth limit (follow-turf-yield, follow-head-deep),
        // to a finish at 30.27 ms: the handover this case was written for, back.
        // Roll launch design §3.1d (was the re-anchor at the departure, 0.69 ms, and no head–turf contact in the
        // impact): the path restarts once the parting has held, after the strike's second touch (1.39–2.33 ms), at
        // 3.33 ms, rate 0.307. The head now meets the turf in the impact, 16.68–20.25 ms, yielding it (turf-yield,
        // impact-head-deep); the impact still ends by itself there and the follow-through takes the turf over, to a
        // finish at 24.53 ms.
        // Restart confirmation design (was the restart at 3.33 ms and the head on the turf 16.68–20.25 ms): the strike's
        // two touches part for 0.70 ms, more than the 0.5 ms hold, so the path restarts at 1.19 ms, rate 0.446. As at
        // the departure's re-anchor, the impact ends by itself at 20.0 ms before the head meets the turf, and the
        // follow-through takes the turf over, yielding it and passing the depth limit, to a finish at 27.54 ms.
        // The hands let the ball go (engine 0.66.0; was no head–turf contact in the impact): the path restarts 1 ms from
        // the departure, as every stroke's but a check's, so the head reaches the turf at 19.53 ms, in the impact's last
        // millisecond (it ends at 20.25 ms), and the follow-through takes it over from there.
        const stroke = trajectory as SwingTrajectory;
        const met = impact.timeline["head/turf"] ?? [];
        expect(met).toHaveLength(1);
        expect((met[0] as { start: number }).start).toBeGreaterThan(impact.duration - 1e-3);
        expect(stroke.finish).toBeGreaterThan(stroke.impactEnd);
        expect(stroke.flags).toEqual(["follow-turf-yield", "follow-head-deep"]);
    }, 60_000);
});
