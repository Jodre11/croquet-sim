import { describe, expect, it } from "vitest";
import { ZERO, add, cross, dot, length, scale, sub, vec3, type Vec3 } from "../../../src/engine/math/vec3";
import {
    FOLLOW_CAP,
    IMPACT_DT,
    LOOK_AHEAD,
    RELEASE_STEPS,
    TRACK_IMPACT_CAP,
    finishKind,
    integrate,
    integrateStroke,
    type ImpactBall,
    type ImpactProbe,
    type ImpactSnapshot,
    type StrokeState,
} from "../../../src/engine/impact/integrate";
import { axisAngle, multiply, rotate, rotateInverse, type Quaternion } from "../../../src/engine/impact/rigidBody";
import {
    HAND_CHAIN,
    HAND_COUPLING,
    advanceChains,
    chainForces,
    handLoad,
    headOnPath,
    newGripState,
    heldPitch,
    pathAt,
    prepareTrack,
    swingOrientation,
    swungOf,
    type ArmChain,
    type ArmChainState,
    type ChainMass,
    type GripState,
    type HandLoad,
    type PreparedTrack,
    handsApex,
    type Push,
    holdPendulum,
} from "../../../src/engine/impact/track";
import { flexGains } from "../../../src/engine/impact/flex";
import type { Coupling, HandChain, Hands, HeadState, SwingArc } from "../../../src/engine/impact/types";
import { practiseStroke } from "../../../src/engine/impact/practice";
import { planStroke } from "../../../src/engine/swing/buildContact";
import type { BallState, BallStates } from "../../../src/engine/types";
import { STANDARD_GRAVITY } from "../../../src/engine/world";
import { openWorld } from "../../../scripts/openLawn";
import { canonicalPower, mapSetup, textBook } from "../../../scripts/pushMapRun";
import { contactReference } from "../../../src/reference/index";
import { TEST_BALL } from "../support/fixtures";
import {
    NO_DIP,
    TEST_CHAIN,
    TEST_COUPLING,
    TEST_FLEX,
    TEST_HANDS,
    TEST_HEAD,
    TEST_RHO,
    TEST_PENDULUM_FORCE,
    TEST_PUSH_FORCE,
    freeBall,
    integratePulse,
    isolated,
    levelArc,
    recorder,
    socketAt,
    testHeadTurf,
    trackDrive,
} from "../support/impact";

const R = TEST_BALL.radius;
const AIM = vec3(0.6, 0.8, 0);
const UP = vec3(0, 0, 1);

/** The test hands with an arm mass, so the integrator steps a swung body that is not the head. */
const ARMED: Hands = { ...TEST_HANDS, armMass: 0.8 };

/** The test coupling relaxing only after every run here: the whole run is before contact, the grips firm. */
const BEFORE: Coupling = { ...TEST_COUPLING, relaxAt: 1 };

/** The shaft's lean about the pitch axis (rad, forward positive), −θ for a head on a +x aim. */
const leanOf = (head: HeadState): number => {
    const s = rotate(head.orientation, UP);
    return Math.atan2(s.x, s.z);
};

const conj = (q: Quaternion): Quaternion => ({ w: q.w, x: -q.x, y: -q.y, z: -q.z });
const dist = (a: Vec3, b: Vec3): number => length(sub(a, b));

/** Rotation angle (rad) taking orientation b to a: twice the size of the vector part of a ⊗ conj(b). */
function angleBetween(a: Quaternion, b: Quaternion): number {
    const e = multiply(a, conj(b));
    return 2 * length(vec3(e.x, e.y, e.z));
}

/** A coasting swing, the face pitched 0.3 rad down at t = 0, the pivot still. */
const COAST: SwingArc = {
    pivot: vec3(2, 3, 1.5),
    pivotVelocity: ZERO,
    pivotAcceleration: ZERO,
    handStart: 0,
    handWindow: 0.01,
    aim: AIM,
    radius: 0.8,
    theta0: -0.3,
    omega0: 3.75,
    alpha: 0,
    arcStart: 0,
    window: 0.01,
    dip: NO_DIP,
    contactAt: 0,
    slopeHold: 0,
    followThrough: 0,
    holdFirmness: 1,
    handReach: 10,
    pendulumAt: 0.8,
    pendulumEffort: 0,
    handArcRadius: 11,
    handArcLow: 0.5,
};

/**
 * A power roll with the slope held, each action timed: the pendulum's window from 10 ms, the hands' from 20 ms, a dip.
 * Its hands arrive on their 11 m arc, lowest 5 m on, descending at its slope −5/√(11² − 5²) (P2b.2b.2b.2b design §4.1).
 */
const TIMED: SwingArc = {
    ...COAST,
    pivotVelocity: add(scale(AIM, 2.5), vec3(0, 0, (-2.5 * 5) / Math.sqrt(11 * 11 - 5 * 5))),
    pivotAcceleration: scale(AIM, 20),
    handStart: 0.02,
    handWindow: 0.03,
    theta0: -0.6,
    omega0: 0.5,
    alpha: 4,
    arcStart: 0.01,
    window: 0.03,
    dip: { start: 0.005, duration: 0.02, depth: 0.01 },
    slopeHold: 1,
};

const prepare = (arc: SwingArc, coupling: Coupling = TEST_COUPLING, hands: Hands = TEST_HANDS): PreparedTrack =>
    prepareTrack(trackDrive(arc, coupling, hands), TEST_HEAD, STANDARD_GRAVITY);

/** A still, level swing for the test head centred at (0, 0, 1); `o` overrides. */
const still = (o: Partial<SwingArc> = {}): SwingArc => levelArc(vec3(0, 0, 1), o);

interface TrackingOptions {
    readonly coupling?: Coupling;
    readonly hands?: Hands;
    readonly dt?: number;
    /** Absent: the integrator's own cap, contactAt + TRACK_IMPACT_CAP (pre-flight D4.1). */
    readonly cap?: number;
}

/** The largest socket (m) and orientation (rad) errors from the path over an isolated run with no ball. */
function tracking(arc: SwingArc, o: TrackingOptions = {}) {
    const track = prepare(arc, o.coupling ?? BEFORE, o.hands ?? ARMED);
    // The path the impact plays: a check's pendulum held from its window's end, or contact if later (integrate).
    const played =
        finishKind(track) === "check"
            ? holdPendulum(track, Math.max(track.arc.arcStart + track.arc.window, track.arc.contactAt))
            : track;
    let socket = 0;
    let angle = 0;
    const probe: ImpactProbe = {
        step(s) {
            const p = pathAt(played, s.t);
            socket = Math.max(socket, dist(socketAt(s.head, TEST_HEAD), p.socket));
            angle = Math.max(angle, angleBetween(p.orientation, s.head.orientation));
        },
    };
    const start = headOnPath(track, TEST_HEAD, 0);
    const run = integrate(isolated({ start, drive: track, gravity: STANDARD_GRAVITY }), {
        probe,
        ...(o.dt === undefined ? {} : { dt: o.dt }),
        ...(o.cap === undefined ? {} : { cap: o.cap }),
    });
    return { socket, angle, run };
}

describe("a tracked head with no ball", () => {
    it("reads its provisional coupling from the reference data", () => {
        expect(HAND_COUPLING).toEqual({
            period: contactReference.handCouplingPeriod.value,
            dampingRatio: contactReference.handCouplingDampingRatio.value,
            strikePeriod: contactReference.strikePitchPeriod.value,
        });
    });

    it("follows a coasting swing before contact, to the integrator's own error", () => {
        const { socket, angle } = tracking(COAST);
        // Drafting measured 1.71e-7 m and 1.15e-7 rad (pre-flight re-measures them).
        expect(socket).toBeLessThan(4e-7);
        expect(angle).toBeLessThan(3e-7);
    });

    it("follows a power roll's arcs and a timed dip before contact", () => {
        const { socket, angle } = tracking(TIMED);
        // Drafting measured 2.53e-6 m and 2.33e-6 rad, halving exactly at dt/2: the integrator's O(dt) error on the
        // dip's steps in acceleration (pre-flight D4.2; re-measured in pre-flight). P2b.2b.2b.2b: fast impedance (was
        // 5e-6 rad): a carry's swung body is now the head alone, ARMED's arm mass replaced by the hand masses from the
        // flex's start, and the lighter body tracks to 3.71e-6 m and 5.18e-6 rad, still halving exactly at dt/2.
        // P2b.2b.2b.2b: arm chain (was 3.71e-6 m and 5.18e-6 rad): the carry's body is the head and both hands' skin,
        // 3.63e-6 m and 4.97e-6 rad, halving exactly at dt/2.
        expect(socket).toBeLessThan(5e-6);
        expect(angle).toBeLessThan(6e-6);
    });

    it("converges on a full check as the step shrinks: the residual is the integrator's", () => {
        const check: SwingArc = { ...COAST, alpha: -COAST.omega0 / COAST.window };
        // Before contact over 60 ms. Drafting measured a ratio of 0.504: semi-implicit Euler's O(dt·a) lag. Engine
        // 0.55.0: the impact holds a check's pendulum from the window's end, its rate eased to rest (HOLD_EASE), and
        // the probe reads the path the impact plays (0.52.0–0.54.0 held it at once, a step in the path's pitch rate
        // that does not converge, and the test ran over the window only).
        const o = { coupling: BEFORE, cap: 0.06 };
        const coarse = tracking(check, { ...o, dt: 1e-5 });
        const fine = tracking(check, { ...o, dt: 5e-6 });
        expect(fine.socket).toBeLessThan(0.6 * coarse.socket);
        expect(fine.angle).toBeLessThan(0.6 * coarse.angle);
        // P2b.2b.2c.3a: one law after contact (was the same path errors from contact through the check's window, ratio
        // 0.500, the swing law's damper holding the head to the path): from contact the hands flex through their
        // chains, which hold the head off the path by the flex's own compliance, not the integrator's error. So the
        // run itself converges instead: its head at the window's end moves by half as much again at each halving
        // (4.31e-7 m, then 2.14e-7 m: a ratio of 0.497).
        const after = (dt: number) => tracking(check, { coupling: TEST_COUPLING, cap: COAST.window, dt }).run.head;
        const [a, b, c] = [after(1e-5), after(5e-6), after(2.5e-6)];
        expect(dist(b.position, c.position)).toBeLessThan(0.6 * dist(a.position, b.position));
    });

    it("checks a head the strike has slowed through the window's end, never past rest", () => {
        // User decision (2026-10-06): a check brakes the head to rest, not past it. A head pitching at half the path's
        // rate from contact gets half the planned deceleration.
        const check: SwingArc = { ...COAST, alpha: -COAST.omega0 / COAST.window };
        const track = prepare(check, TEST_COUPLING, ARMED);
        const slowed = prepare({ ...check, omega0: check.omega0 / 2, alpha: 0 }, TEST_COUPLING, ARMED);
        let lowest = Infinity;
        let last = Infinity;
        let rose = false;
        const probe: ImpactProbe = {
            step(s) {
                const rate = dot(s.head.angularVelocity, track.axis);
                rose = rose || rate > last;
                lowest = Math.min(lowest, rate);
                last = rate;
            },
        };
        const start = headOnPath(slowed, TEST_HEAD, 0);
        integrate(isolated({ start, drive: track, gravity: STANDARD_GRAVITY }), { probe, cap: check.window });
        // From 1.875 rad/s; the planned deceleration alone left it at −0.832 rad/s, past rest. P2b.2b.2c.2d: the
        // minimum-jerk pulse and gravity through it (was a drift of 2.5e-4 in the share and a last rate of +1.13e-8
        // rad/s, the lag leaving it short of rest): a drift of 1.37e-5, and the head never nearer rest than 0.016555
        // rad/s, its lowest rate, just before the window's end.
        // Numerical, not physical: an allowance below rest for the integrator's residual, from when the head ended at
        // rest; eight orders of magnitude below the start's 1.875 rad/s, so a braking past rest still fails.
        const RESIDUAL = 1e-8;
        expect(lowest).toBeGreaterThanOrEqual(0 - RESIDUAL);
        // P2b.2b.2c.2d: gravity through the pulse (was |last| < 3e-8, at rest with a path the check had brought to
        // rest). Gravity acts through the check, θ₀ = −0.3 rad, so the path ends the window at gravity's share,
        // 0.0331 rad/s, the hand integration's.
        const plannedEnd = dot(pathAt(track, check.window).angularVelocity, track.axis);
        expect(plannedEnd).toBeCloseTo(integratePulse(track, 1e-7).omega, 4);
        // P2b.2b.2c.3a: one law after contact (was a drift of 1.37e-5 from half the path's rate, under 5e-4, and a last
        // rate within 3e-6 of half the path's, 0.016562 rad/s). The hands now feed the check's share through their
        // hand–arm chains, whose masses ride on the wrist's and palm's springs (periods of about 30 ms and 10 ms): the
        // brake reaches the head late in a 10 ms pulse, so the head keeps 1.72 rad/s at mid-window (half the path's
        // would be 0.95) and ends at 0.3710 rad/s, slowing all the way and never past rest. The share itself is pinned
        // on the feed-forward ("the check's share", below).
        expect(rose).toBe(false);
        expect(last).toBeCloseTo(0.371, 3);
        expect(last).toBeLessThan(0.25 * check.omega0);
    });

    it("runs a whiff to TRACK_IMPACT_CAP after the planned contact", () => {
        for (const contactAt of [0, 0.02]) {
            const { run } = tracking({ ...COAST, contactAt }, { coupling: TEST_COUPLING });
            // P2b.2b.2c.2d: a stroke that reaches the cap with no face contact is reported (was ["impact-cap"]).
            expect(run.events.map((e) => e.kind)).toEqual(["impact-cap", "impact-no-strike"]);
            expect(run.duration).toBeGreaterThanOrEqual(contactAt + TRACK_IMPACT_CAP);
            expect(run.duration).toBeLessThan(contactAt + TRACK_IMPACT_CAP + 2 * IMPACT_DT);
        }
    });

    it("reports both hands' forces and their feed-forward, equal for a head on the path", () => {
        const track = prepare(COAST, BEFORE, ARMED);
        const probe = recorder();
        const start = headOnPath(track, TEST_HEAD, 0);
        integrate(isolated({ start, drive: track, gravity: STANDARD_GRAVITY }), { probe, cap: 1e-4 });
        const first = probe.snapshots[0] as ImpactSnapshot;
        const hand = first.hand as NonNullable<ImpactSnapshot["hand"]>;
        expect(dist(hand.force, hand.feedForward)).toBeLessThan(1e-9);
        expect(add(hand.top, hand.bottom)).toEqual(hand.force);
        expect(first.drive).toEqual(hand.force);
        const forced = recorder();
        integrate(isolated(), { probe: forced, cap: 1e-4 });
        expect(forced.snapshots[0]).not.toHaveProperty("hand");
    });
});

/** A damped oscillator from x(0) = x0 at rest, settling to 0. */
function oscillator(x0: number, omega: number, zeta: number, t: number): number {
    const root = Math.sqrt(1 - zeta * zeta);
    const wd = omega * root;
    return x0 * Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + (zeta / root) * Math.sin(wd * t));
}

describe("the hands along the shaft", () => {
    it("return a head lifted 1 mm along the shaft before contact as the damped oscillator of period T", () => {
        // Along the vertical shaft only the top hand's spring and damper act, on the swung body's mass M.
        const track = prepare(still(), BEFORE, ARMED);
        const start = headOnPath(track, TEST_HEAD, 0);
        const lifted = { ...start, position: add(start.position, vec3(0, 0, 1e-3)) };
        const omega = (2 * Math.PI) / BEFORE.period;
        let worst = 0;
        let sideways = 0;
        const probe: ImpactProbe = {
            step(s) {
                const d = sub(socketAt(s.head, TEST_HEAD), pathAt(track, s.t).socket);
                worst = Math.max(worst, Math.abs(d.z - oscillator(1e-3, omega, BEFORE.dampingRatio, s.t)));
                sideways = Math.max(sideways, Math.hypot(d.x, d.y));
            },
        };
        integrate(isolated({ start: lifted, drive: track, gravity: STANDARD_GRAVITY }), { probe, cap: 0.06 });
        // Design §8.1: within 1 % of the amplitude. Drafting measured 2.9e-4 of it.
        expect(worst).toBeLessThan(0.01 * 1e-3);
        expect(sideways).toBeLessThan(1e-12);
    });

    it("let a loose top hand feed γ_T of the head's weight, and the head sink on the flex, with no turf", () => {
        // A still level path from contact, the shaft vertical: F_ff is the head's weight along the shaft, all of it the
        // top hand's share. P2b.2b.2c.3a: one law after contact (was the swing law's sink at (1 − γ_T)·m·g/c(γ_T), the
        // top hand carrying γ_T of the weight and its damper c(γ_T) the rest at a terminal rate). The top hand's chain
        // is now fed γ_T × its share and takes hold in equilibrium, so at the first step the loose hand holds up a
        // tenth of the weight and the firm hand all of it; the rest of the loose head's weight sinks it onto both
        // hands' flex, which holds it 17.5 mm down after 0.5 s, while the firm head stays on the path exactly.
        const weight = vec3(0, 0, TEST_HEAD.mass * STANDARD_GRAVITY);
        const loose = prepare(still(), TEST_COUPLING, { ...ARMED, gripTension: 0.1 });
        const firm = prepare(still(), TEST_COUPLING, ARMED);
        expect(dist(loadOnPath(loose, 0).top, scale(weight, 0.1))).toBeLessThan(1e-9);
        expect(dist(loadOnPath(firm, 0).top, weight)).toBeLessThan(1e-9);
        const sink = (track: PreparedTrack): number => {
            const start = headOnPath(track, TEST_HEAD, 0);
            const run = integrate(isolated({ start, drive: track, gravity: STANDARD_GRAVITY }), { cap: 0.5 });
            return start.position.z - run.head.position.z;
        };
        expect(sink(loose)).toBeCloseTo(0.0175, 4);
        expect(sink(firm)).toBe(0);
    });
});

/** The rigid-path wrench of design §3.3 at t: F_ff, and τ_ff about the swung body's centre. */
function rigidWrench(track: PreparedTrack, t: number): { readonly force: Vec3; readonly torque: Vec3 } {
    const p = pathAt(track, t);
    const { body } = track;
    const w = p.angularVelocity;
    const d = rotate(p.orientation, sub(vec3(0, 0, body.offset), TEST_HEAD.socket));
    const centre = add(add(p.socketAcceleration, cross(p.angularAcceleration, d)), cross(w, cross(w, d)));
    const weight = vec3(0, 0, TEST_HEAD.mass * STANDARD_GRAVITY);
    const I = body.inertia;
    const wb = rotateInverse(p.orientation, w);
    const ab = rotateInverse(p.orientation, p.angularAcceleration);
    const spin = add(vec3(I.x * ab.x, I.y * ab.y, I.z * ab.z), cross(wb, vec3(I.x * wb.x, I.y * wb.y, I.z * wb.z)));
    const head = scale(rotate(p.orientation, UP), -body.offset);
    return {
        force: add(scale(centre, body.mass), weight),
        torque: add(rotate(p.orientation, spin), cross(head, weight)),
    };
}

/** The hand load on a head on the path at t, with a fresh grip state unless one is given. */
function loadOnPath(track: PreparedTrack, t: number, grip: GripState = newGripState()): HandLoad {
    return handLoad(track, headOnPath(track, TEST_HEAD, t), TEST_HEAD, t, grip, IMPACT_DT);
}

/** The dip's force M·a_d at t. */
const dipForce = (track: PreparedTrack, t: number): Vec3 => scale(pathAt(track, t).dipAcceleration, track.body.mass);

describe("the feed-forward split", () => {
    it("sums both hands' shares and the couple to F_ff and τ_ff before contact", () => {
        const track = prepare(TIMED, BEFORE, ARMED);
        for (const t of [0.003, 0.012, 0.03]) {
            const load = loadOnPath(track, t);
            const { force, torque } = rigidWrench(track, t);
            // The torque about the swung body's centre, δ·s above the head's.
            const lever = scale(rotate(headOnPath(track, TEST_HEAD, t).orientation, UP), track.body.offset);
            expect(dist(load.force, force), `force at ${t}`).toBeLessThan(1e-9);
            expect(dist(load.feedForward, force), `feed-forward at ${t}`).toBeLessThan(1e-9);
            expect(dist(sub(load.torque, cross(lever, load.force)), torque), `torque at ${t}`).toBeLessThan(1e-9);
        }
    });

    it("splits F_s over both hands inside a check, the top hand's share scaled by γ_T", () => {
        const arc: SwingArc = { ...TIMED, slopeHold: 0, alpha: -4 };
        const t = 0.012;
        const track = prepare(arc, TEST_COUPLING, ARMED);
        const firm = loadOnPath(track, t);
        const soft = loadOnPath(prepare(arc, TEST_COUPLING, { ...ARMED, gripTension: 0.1 }), t);
        const dip = dipForce(track, t);
        expect(dist(add(firm.top, firm.bottom), rigidWrench(track, t).force)).toBeLessThan(1e-9);
        expect(dist(sub(soft.top, dip), scale(sub(firm.top, dip), 0.1))).toBeLessThan(1e-9);
        expect(length(firm.bottom)).toBeGreaterThan(1);
    });
});

/** The unit vector e: perpendicular to the head's shaft in the swing plane, forward. */
function forwardOf(head: HeadState, aim: Vec3): Vec3 {
    const s = rotate(head.orientation, UP);
    const raw = sub(aim, scale(s, dot(aim, s)));
    return scale(raw, 1 / length(raw));
}

// P2b.2b.2c.3a: one law after contact (was "the bottom hand's rate guide"). The swing law's rate guide is gone: its
// tests "never pulls outside a check" and the guide's parts of "acts both ways inside a check" and "returns one past
// rest" went with it, and "scales the push by guideEffort" is "scales the bottom hand's flex by guideEffort" below.
// The check's share, which now acts on every stroke, keeps its tests here.
describe("the check's share (design §3.3)", () => {
    /** A head on the path at t, its pitch rate `extra` faster than the path's. */
    function spun(track: PreparedTrack, t: number, extra: number): HeadState {
        const head = headOnPath(track, TEST_HEAD, t);
        return { ...head, angularVelocity: add(head.angularVelocity, scale(track.axis, extra)) };
    }

    it("carries g_B·F_B inside a check", () => {
        // The bottom hand's chain takes hold in equilibrium under g_B × its share, so the first step's force is it.
        const arc = still({ omega0: 3, alpha: -300 });
        const t = 0.005;
        const track = prepare(arc, TEST_COUPLING, TEST_HANDS);
        const light = prepare(arc, TEST_COUPLING, { ...TEST_HANDS, bottomGrip: 0.25 });
        const on = loadOnPath(track, t);
        expect(length(on.bottom)).toBeGreaterThan(1);
        expect(dist(loadOnPath(light, t).bottom, scale(on.bottom, 0.25))).toBeLessThan(1e-9);
    });

    it("inside a check gives a slowed head its share of the planned deceleration, and one past rest none", () => {
        // User decision (2026-10-06): a check brakes the head to rest, not past it (design §3.3).
        const arc = still({ omega0: 3, alpha: -300 });
        const t = 0.005;
        const track = prepare(arc, TEST_COUPLING, TEST_HANDS);
        const planned = dot(pathAt(track, t).angularVelocity, track.axis);
        const at = (share: number): HandLoad =>
            handLoad(track, spun(track, t, (share - 1) * planned), TEST_HEAD, t, newGripState(), IMPACT_DT);
        const [rest, half, full] = [at(0), at(0.5), at(1)];
        // Between rest and the path's rate the deceleration is in proportion, and with it each hand's feed.
        expect(length(sub(full.feedForward, rest.feedForward))).toBeGreaterThan(1);
        expect(dist(half.feedForward, scale(add(rest.feedForward, full.feedForward), 0.5))).toBeLessThan(1e-9);
        expect(dist(half.bottom, scale(add(rest.bottom, full.bottom), 0.5))).toBeLessThan(1e-9);
        // Past rest none of it.
        const behind = spun(track, t, -1.2 * planned);
        const back = handLoad(track, behind, TEST_HEAD, t, newGripState(), IMPACT_DT);
        expect(dist(back.feedForward, rest.feedForward)).toBeLessThan(1e-9);
    });

    it("inside a check past the path's rest, gives a forward-moving head share 1 and a stopped one 0", () => {
        // An early brake's window can outlast the path's rest (design §4.1): the planned rate is then negative. A head
        // still pitching forward gets the whole of the planned deceleration, however fast; a head at rest or pitching
        // back gets none, so the hands never drive it past rest.
        // The path rests at 5 ms (3 rad/s at −600 rad/s²) and runs on to 10 ms; 7.5 ms is −1.5 rad/s.
        const arc = still({ omega0: 3, alpha: -600 });
        const t = 0.0075;
        const track = prepare(arc, TEST_COUPLING, TEST_HANDS);
        expect(dot(pathAt(track, t).angularVelocity, track.axis)).toBeLessThan(0);
        const at = (rate: number): HandLoad =>
            handLoad(
                track,
                spun(track, t, rate - dot(pathAt(track, t).angularVelocity, track.axis)),
                TEST_HEAD,
                t,
                newGripState(),
                IMPACT_DT,
            );
        const [forward, faster, rest, back] = [at(0.5), at(2), at(0), at(-0.5)];
        expect(dist(forward.feedForward, faster.feedForward)).toBeLessThan(1e-9);
        expect(dist(rest.feedForward, back.feedForward)).toBeLessThan(1e-9);
        expect(dist(forward.feedForward, rest.feedForward)).toBeGreaterThan(1);
    });
});

describe("a shaft along the aim", () => {
    it("has no defined forward, so the bottom hand's load stays finite", () => {
        const path = prepare(still(), TEST_COUPLING, TEST_HANDS);
        const t = 0.02;
        // An upright head under a vertical aim: the shaft is exactly along it, so the swing plane's forward is 0 / 0.
        const track: PreparedTrack = { ...path, arc: { ...path.arc, aim: UP } };
        const head: HeadState = { ...headOnPath(path, TEST_HEAD, t), orientation: { w: 1, x: 0, y: 0, z: 0 } };
        const load = handLoad(track, head, TEST_HEAD, t, newGripState(), IMPACT_DT);
        for (const v of [load.force, load.torque, load.top, load.bottom]) {
            expect(Number.isFinite(v.x + v.y + v.z)).toBe(true);
        }
    });
});

describe("release by reach", () => {
    const track = prepare(still(), TEST_COUPLING, TEST_HANDS);
    const lever = 0.8 - TEST_HANDS.bottom;

    /** The test head turned rigidly about the still pivot through `turn`, moving at `velocity`. */
    function turned(turn: number, velocity: Vec3 = ZERO): HeadState {
        const orientation = swingOrientation(track.arc.aim, turn);
        const s = rotate(orientation, UP);
        const position = sub(track.arc.pivot, scale(s, track.arc.radius + TEST_HEAD.socket.z));
        return { position, orientation, velocity, angularVelocity: ZERO };
    }

    it("opens the bottom hand once the shaft has turned through the slack, recording when and how far", () => {
        const grip = newGripState();
        handLoad(track, turned(0), TEST_HEAD, 0, grip, 1e-3);
        handLoad(track, turned((TEST_HANDS.reachSlack - 1e-3) / lever), TEST_HEAD, 1e-3, grip, 1e-3);
        expect(grip.releasedAt).toBeNull();
        const turn = (TEST_HANDS.reachSlack + 1e-3) / lever;
        handLoad(track, turned(turn), TEST_HEAD, 2e-3, grip, 1e-3);
        expect(grip.releasedAt).toBe(2e-3);
        expect(grip.releaseDelta).toBeCloseTo(turn, 12);
    });

    it("records the release in the run, and none for a force table or a shaft that never turns", () => {
        const omega0 = 3 / 0.832;
        const swing = prepare(still({ omega0 }), TEST_COUPLING, TEST_HANDS);
        const start = headOnPath(swing, TEST_HEAD, 0);
        const run = integrate(isolated({ start, drive: swing, gravity: STANDARD_GRAVITY }));
        const release = run.release as { t: number; deltaTheta: number };
        // It opens within one step's turn of the slack; drafting measured it 3.3e-6 m over at t = 20.82 ms.
        const over = lever * release.deltaTheta - TEST_HANDS.reachSlack;
        expect(over).toBeGreaterThan(0);
        expect(over).toBeLessThan(omega0 * IMPACT_DT * lever);
        const rest = headOnPath(track, TEST_HEAD, 0);
        const resting = integrate(isolated({ start: rest, drive: track, gravity: STANDARD_GRAVITY }));
        expect(resting).not.toHaveProperty("release");
        expect(integrate(isolated(), { cap: 1e-4 })).not.toHaveProperty("release");
    });
});

describe("the tracked end rule", () => {
    const BALL = vec3(0, 0, 1);
    const START = vec3(BALL.x - R - 1e-6 - TEST_HEAD.length / 2, 0, BALL.z);
    const RED = vec3(BALL.x + 2 * R, 0, BALL.z);

    /**
     * A level 3 m/s swing (gravity off) into the balls, its face 1 µm short of the ball at BALL. P2b.2b.2c.3a: a push
     * wherever handReach > 0 (A2 item 8), so the swing has a handReach of 0 (was the fixture's 10 m reach, which never
     * bound in swing mode); its hands are still, so the path is the same.
     */
    function strikeRun(balls: ImpactBall[], cap?: number) {
        const arc = levelArc(START, { omega0: 3 / (0.8 + TEST_HEAD.socket.z), handReach: 0 });
        const track = prepareTrack(trackDrive(arc), TEST_HEAD, 0);
        const probe = recorder();
        const setup = isolated({ start: headOnPath(track, TEST_HEAD, 0), drive: track, balls });
        const run = integrate(setup, { probe, ...(cap === undefined ? {} : { cap }) });
        return { arc, track, run, probe };
    }

    /** True while the front face would reach the ball within LOOK_AHEAD (design §3.5), as the snapshot stands. */
    function reaching(track: PreparedTrack, s: ImpactSnapshot): boolean {
        const p = pathAt(track, s.t);
        const onPath = add(
            p.socketVelocity,
            cross(p.angularVelocity, rotate(p.orientation, scale(TEST_HEAD.socket, -1))),
        );
        const f = rotate(s.head.orientation, vec3(1, 0, 0));
        const ball = s.balls[0] as (typeof s.balls)[number];
        const offset = sub(ball.position, add(s.head.position, scale(f, TEST_HEAD.length / 2)));
        const d = dot(offset, f);
        const ahead = d > 0 && length(sub(offset, scale(f, d))) < TEST_RHO + R;
        const closing = Math.max(dot(s.head.velocity, f), dot(onPath, f)) - dot(ball.velocity, f);
        return ahead && closing > 0 && d - R < closing * LOOK_AHEAD;
    }

    it("ends a clean single-ball strike within RELEASE_STEPS of the window's end or the look-ahead clearing", () => {
        const { arc, track, run, probe } = strikeRun([freeBall("blue", BALL)]);
        expect(run.timeline["face/blue"] ?? []).toHaveLength(1);
        const clear = Math.max(0, ...probe.snapshots.filter((s) => reaching(track, s)).map((s) => s.t));
        // Drafting: the look-ahead clears at 0.41 ms and the impact ends at the window's end, 10 ms.
        const settled = Math.max(arc.arcStart + arc.window, clear);
        expect(run.duration).toBeGreaterThanOrEqual(settled);
        expect(run.duration).toBeLessThanOrEqual(settled + (RELEASE_STEPS + 1) * IMPACT_DT);
        expect(run.events).toEqual([]);
    });

    it("integrates a straight croquet drive's re-contact rather than flagging it", () => {
        const { run } = strikeRun([freeBall("blue", BALL), freeBall("red", RED)]);
        // P2b.2b.2b.2a: Hertzian face (was five face–blue intervals, the second from 1.1 ms, the last a maintained push
        // until the face, pitching up with the gravity-free swing, left blue: impact-off-face at 74 ms; the impact
        // ended at 120.5 ms): three face–blue intervals, from 0.005, 18.65 and 44.29 ms, no event, and the impact
        // ends at 115.66 ms. P2b.2b.2c.2c: the face's T(U) re-set (was three intervals and no event): seventeen
        // face–blue intervals, from 0.005, 5.51 and 10.13 ms on, every 4–6 ms, until the face, pitching up, leaves blue
        // (impact-off-face at 74.56 ms); the impact ends at 121.11 ms. Roll launch design §3.1 (was at least two
        // face–blue intervals): the hands re-anchor at blue's departure, 1.875 ms, to the head's own pace, so the head
        // no longer closes on blue: one face–blue interval, [0.005, 1.875) ms, no event, and the impact ends at the
        // window's end, 10 ms. The test keeps its cover of the events.
        expect(run.timeline["face/blue"] ?? []).toHaveLength(1);
        const kinds = run.events.map((e) => e.kind);
        expect(kinds).not.toContain("impact-head-approaching");
        expect(kinds).not.toContain("impact-cap");
    });

    it("keeps running while the head closes on a ball, and flags it if the cap comes first", () => {
        // At the cap the head, slowed below blue by a tap, is closing on it again. P2b.2b.2b.2a: Hertzian face (was
        // 2.5 ms, closing 2.34–3.17 ms): the face's longer contact holds blue through its transfer to red, so the old
        // re-catch at 1.1 ms is now part of the first interval, and the head next closes 9.27–19.31 ms. P2b.2b.2c.2c:
        // the face's T(U) re-set (was a cap at 12 ms, inside 9.27–19.31 ms): the shorter face contact brings back a
        // series of short taps, face–blue [0.005, 1.880), [5.510, 6.695) and [10.125, 11.395) ms, the head closing
        // (headClosing) over 3.66–6.08, 8.38–10.73 and 12.99–15.28 ms. At 12 ms blue is pulling away after the third
        // tap; at 9 ms the head, slowed below blue by the second, is closing on it again. The cap moves to 9 ms, an
        // input change that keeps the test's cover of the cap and the head closing; the expectation is unchanged.
        // P2b.2b.2c.3a: one law after contact (was a cap at 9 ms, inside the third of a series of taps): the swing
        // law's damper no longer holds the head to the path; the hands' flex lets it slow below blue after the first
        // tap, face–blue [0.005, 1.875) ms, and it closes on blue again from 33.5 ms, within LOOK_AHEAD of it, until a
        // second tap at [55.315, 56.510) ms. The cap moves to 40 ms, an input change; the expectation is unchanged.
        // Roll launch design §3.1 (was a cap at 40 ms): the re-anchor at blue's departure keeps the head off blue after
        // the first tap, so the cap moves to 1 ms, inside that tap while the head still closes on blue; an input
        // change, the expectation unchanged.
        const { run } = strikeRun([freeBall("blue", BALL), freeBall("red", RED)], 1e-3);
        expect(run.events.map((e) => e.kind)).toEqual(["impact-cap", "impact-head-approaching"]);
    });
});

describe("the flex (P2b.2b.2b.2b design §3.1, §7.1)", () => {
    /** A still carry in a vertical swing plane: the hands never travel, so no pendulum phase. */
    const STILL = (o: Partial<SwingArc> = {}): SwingArc => still({ slopeHold: 1, handReach: 0.1, pendulumAt: 1, ...o });
    const prepareAt = (arc: SwingArc, gravity: number, hands: Hands = TEST_HANDS): PreparedTrack =>
        prepareTrack(trackDrive(arc, TEST_COUPLING, hands), TEST_HEAD, gravity);

    it("stiffens each hand by κ times its feed-forward: the top hand holds the weight, the bottom none", () => {
        // A vertical shaft at rest: F_ff is the weight, all along the shaft, so the top hand carries it and the bottom
        // hand's share is zero. Each arm also holds up its whole hand–arm chain's weight (gate round 3: the chain).
        const track = prepareAt(STILL(), STANDARD_GRAVITY);
        const grip = newGripState();
        handLoad(track, headOnPath(track, TEST_HEAD, 0), TEST_HEAD, 0, grip, IMPACT_DT);
        const c = TEST_CHAIN;
        const chain =
            (c.forearmMass + c.handMass + c.fingerMass + c.palmSkinMass + c.fingerSkinMass) * STANDARD_GRAVITY;
        expect(grip.topStiffness).toBeCloseTo(
            TEST_FLEX.stiffness + TEST_FLEX.stiffnessPerForce * (STANDARD_GRAVITY + chain),
            9,
        );
        expect(grip.bottomStiffness).toBeCloseTo(TEST_FLEX.stiffness + TEST_FLEX.stiffnessPerForce * chain, 9);
    });

    it("rings a head moving along the shaft as the damped oscillator of both grips' springs", () => {
        // Along a vertical shaft both grips' springs (2·k₀, no gravity, no feed-forward) act on the swung body M (the
        // head and both hands' skin) and both chains' moving masses, which the chains' elements hold to it, with both
        // dampers: ω = √(2k₀/M'), ζ = c/√(2k₀·M') = ζ_arm·√(2·m_arm/M'), M' = M + 2·(m₀ + m₁ + m₂). Chains 100 times
        // stiffer keep their own modes out of the slow one.
        const c = TEST_CHAIN;
        const chain: HandChain = {
            ...c,
            wristStiffness: 100 * c.wristStiffness,
            knuckleStiffness: 100 * c.knuckleStiffness,
            palmStiffness: 100 * c.palmStiffness,
            fingerStiffness: 100 * c.fingerStiffness,
        };
        const stiff: Hands = { ...TEST_HANDS, chain };
        const track = prepareAt(STILL(), 0, stiff);
        const start = headOnPath(track, TEST_HEAD, 0);
        const v0 = 0.01;
        const moving = { ...start, velocity: vec3(0, 0, v0) };
        const carried = track.body.mass + 2 * (c.forearmMass + c.handMass + c.fingerMass);
        const omega = Math.sqrt((2 * TEST_FLEX.stiffness) / carried);
        const zeta = TEST_FLEX.dampingRatio * Math.sqrt((2 * TEST_FLEX.endpointMass) / carried);
        const wd = omega * Math.sqrt(1 - zeta * zeta);
        let worst = 0;
        const probe: ImpactProbe = {
            step(s) {
                const x = s.head.position.z - start.position.z;
                const expected = (v0 / wd) * Math.exp(-zeta * omega * s.t) * Math.sin(wd * s.t);
                worst = Math.max(worst, Math.abs(x - expected));
            },
        };
        integrate(isolated({ start: moving, drive: track, gravity: 0 }), { probe, cap: 0.6 });
        expect(worst).toBeLessThan(0.01 * (v0 / omega));
    });

    it("resists a sudden small pitch with (K3 + K4)·(r_top² + r_bot²): the angle hold from the two grips", () => {
        // No gravity and a still path: F_ff is zero. A turn δθ about the head's centre, too sudden for the chains to
        // follow, moves each grip r·δθ against its palm's and fingers' springs and costs a moment (K3 + K4)·r² δθ
        // about the pitch axis (gate round 3: the hand–arm chain; was the flex's k₀·r² before the hand masses).
        // Shapes plan Task 5: with no push, so the push's pitch hold (holdPitchGains) leaves the grips' moment alone.
        const track = prepareAt(STILL({ theta0: -0.5, handReach: 0 }), 0);
        const grip = newGripState();
        const on = headOnPath(track, TEST_HEAD, 0);
        handLoad(track, on, TEST_HEAD, 0, grip, IMPACT_DT);
        const turn = 1e-5;
        const turned = { ...on, orientation: multiply(axisAngle(track.axis, turn), on.orientation) };
        const load = handLoad(track, turned, TEST_HEAD, 0, grip, IMPACT_DT);
        const rTop = TEST_HEAD.socket.z + track.arc.radius;
        const rBottom = TEST_HEAD.socket.z + TEST_HANDS.bottom;
        const grips = TEST_CHAIN.palmStiffness + TEST_CHAIN.fingerStiffness;
        const expected = 0 - grips * (rTop * rTop + rBottom * rBottom) * turn;
        expect(Math.abs(dot(load.torque, track.axis) / expected - 1)).toBeLessThan(0.01);
    });

    it("stiffens the shaft's pitch through a push (shapes plan Task 5)", () => {
        // The same sudden turn on a carry with and without a push. The push's other loads differ too, so the hold is
        // read as the extra stiffness against the turn, which is heldPitch's spring. Without a push nothing is added
        // (above). The bound is heldPitch's own (below).
        const pitchAbout = (handReach: number, turn: number): number => {
            const track = prepareAt(STILL({ theta0: -0.5, handReach }), 0);
            const grip = newGripState();
            const on = headOnPath(track, TEST_HEAD, 0);
            handLoad(track, on, TEST_HEAD, 0, grip, IMPACT_DT);
            const turned = { ...on, orientation: multiply(axisAngle(track.axis, turn), on.orientation) };
            return dot(handLoad(track, turned, TEST_HEAD, 0, grip, IMPACT_DT).torque, track.axis);
        };
        const step = 1e-6;
        const extra = (turn: number): number =>
            (pitchAbout(0.1, turn + step) -
                pitchAbout(0.1, turn) -
                (pitchAbout(0, turn + step) - pitchAbout(0, turn))) /
            step;
        expect(0 - extra(1e-5)).toBeGreaterThan(0);
    });

    it("holds the push's pitch at the strike period, and nothing else at it (strike pitch hold design §2.2)", () => {
        // The hold's spring is K_p = I_P·(2π/T)², so halving the strike period quadruples the push's extra stiffness.
        // Without a push the strike period changes nothing.
        const pitchAbout = (handReach: number, strikePeriod: number, turn: number): number => {
            const coupling = { ...TEST_COUPLING, strikePeriod };
            const arc = STILL({ theta0: -0.5, handReach });
            const track = prepareTrack(trackDrive(arc, coupling, TEST_HANDS), TEST_HEAD, 0);
            const grip = newGripState();
            const on = headOnPath(track, TEST_HEAD, 0);
            handLoad(track, on, TEST_HEAD, 0, grip, IMPACT_DT);
            const turned = { ...on, orientation: multiply(axisAngle(track.axis, turn), on.orientation) };
            return dot(handLoad(track, turned, TEST_HEAD, 0, grip, IMPACT_DT).torque, track.axis);
        };
        const step = 1e-6;
        const stiffness = (handReach: number, strikePeriod: number): number =>
            (pitchAbout(handReach, strikePeriod, 1e-5 + step) - pitchAbout(handReach, strikePeriod, 1e-5)) / step;
        const T = TEST_COUPLING.period;
        const extra = (strikePeriod: number): number => stiffness(0.1, strikePeriod) - stiffness(0, strikePeriod);
        expect(extra(T / 2) / extra(T)).toBeCloseTo(4, 3);
        expect(pitchAbout(0, T / 2, 1e-5)).toBe(pitchAbout(0, T, 1e-5));
    });

    it("holds heldPitch's couple to ±bound, linear within it", () => {
        const coupling = prepareAt(STILL(), 0).coupling;
        const linear = heldPitch(coupling, 0.2, 0.01, 0.3, Infinity);
        expect(heldPitch(coupling, 0.2, 0.02, 0.6, Infinity)).toBeCloseTo(2 * linear, 9);
        expect(heldPitch(coupling, 0.2, 0.01, 0.3, linear / 2)).toBeCloseTo(linear / 2, 12);
        expect(heldPitch(coupling, 0.2, -0.01, -0.3, linear / 2)).toBeCloseTo(0 - linear / 2, 12);
        expect(heldPitch(coupling, 0.2, 0, 0, 1)).toBe(0);
    });

    it("has no runaway: a head held off its intended point by d or 10·d feels exactly ten times the spring", () => {
        const track = prepareAt(STILL(), STANDARD_GRAVITY);
        const grip = newGripState();
        const on = headOnPath(track, TEST_HEAD, 0);
        const fed = handLoad(track, on, TEST_HEAD, 0, grip, IMPACT_DT).force;
        const shifted = (d: number): Vec3 =>
            sub(
                handLoad(track, { ...on, position: add(on.position, vec3(d, 0, 0)) }, TEST_HEAD, 0, grip, IMPACT_DT)
                    .force,
                fed,
            );
        expect(shifted(1e-2).x).toBeCloseTo(10 * shifted(1e-3).x, 9);
    });

    describe("held at the arm's posture-holding impedance through the push (gate round 11, 'Posture holding')", () => {
        /** A plausible, unsourced posture-holding impedance, well apart from TEST_FLEX's rhythmic values. */
        const HELD: Hands = { ...TEST_HANDS, flex: { ...TEST_FLEX, hold: { stiffness: 900, damping: 25 } } };
        const force = 40;

        it("blends the gains from the rhythmic flex to the held ones by the hold's weight", () => {
            // Held (weight 1): k = k_hold + κ·|F_ff|, c = c_hold, the grasp's measured viscosity. Weight 0 is the
            // rhythmic flex, k₀ + κ·|F_ff| with c = 2ζ√(k·m_arm); between them each gain is the weighted mean.
            const law = HELD.flex;
            const hold = law.hold as NonNullable<typeof law.hold>;
            const rhythmic = flexGains(law, force);
            expect(flexGains(law, force, 0)).toEqual(rhythmic);
            const held = flexGains(law, force, 1);
            expect(held.stiffness).toBeCloseTo(hold.stiffness + TEST_FLEX.stiffnessPerForce * force, 9);
            expect(held.damping).toBeCloseTo(hold.damping, 12);
            const half = flexGains(law, force, 0.25);
            expect(half.stiffness).toBeCloseTo(0.75 * rhythmic.stiffness + 0.25 * held.stiffness, 9);
            expect(half.damping).toBeCloseTo(0.75 * rhythmic.damping + 0.25 * held.damping, 9);
            // With no hold the weight changes nothing.
            expect(flexGains(TEST_FLEX, force, 1)).toEqual(flexGains(TEST_FLEX, force));
        });

        it("holds through the push and its pendulum phase, whether or not a ball departs", () => {
            // P2b.2b.2c.3b.1 design §2 (was gate round 13's "Relax from first departure", 2026-10-12: from t_d the
            // weight fell as exp(−(t − t_d)/τ_push)): a push's arms hold at full weight to the end, so the hold adds
            // (k_hold − k₀) to the rhythmic k₀ + κ·|F_ff| at every t, the departure latched but no longer read.
            // Hands travelling along aim reach the pendulum phase partway through a 5 cm push.
            const arc = STILL({
                theta0: -0.3,
                pivotVelocity: vec3(1, 0, 0),
                handReach: 0.05,
                pendulumAt: 0.5,
                pendulumEffort: 1,
                window: 0.005,
                handWindow: 0.005,
            });
            // The same hands without the hold give the rhythmic k₀ + κ·|F_ff| at the same state; the hold adds
            // (k_hold − k₀)·w on top, the κ·|F_ff| term common to both.
            const held = prepareAt(arc, STANDARD_GRAVITY, HELD);
            const plain = prepareAt(arc, STANDARD_GRAVITY);
            const pendulum = (held.push as Push).pendulum as number;
            // The retired τ_push (0.125 s), kept as the samples' spacing.
            const tau = 0.125;
            const departed = pendulum / 2;
            const topStiffness = (track: PreparedTrack, t: number, departedAt: number | null): number => {
                const grip = { ...newGripState(), departedAt };
                handLoad(track, headOnPath(track, TEST_HEAD, t), TEST_HEAD, t, grip, IMPACT_DT);
                return grip.topStiffness;
            };
            const excess = (t: number, departedAt: number | null): number =>
                topStiffness(held, t, departedAt) - topStiffness(plain, t, departedAt);
            const full = (HELD.flex.hold as NonNullable<typeof HELD.flex.hold>).stiffness - TEST_FLEX.stiffness;
            for (const t of [
                0.001,
                departed / 2,
                departed + 1e-9,
                departed + tau,
                departed + 10 * tau,
                pendulum + tau,
            ]) {
                expect(excess(t, departed), `departed, at ${t}`).toBeCloseTo(full, 9);
                expect(excess(t, null), `no departure, at ${t}`).toBeCloseTo(full, 9);
            }
        });

        it("latches the first departure: the first step the face–ball pair opens with the ball separating", () => {
            // A held 3 m/s carry into a free ball (gravity off): the run's departure is the end of the face's first
            // interval on the ball, to within a step, and it stays there through any later taps. A run that strikes no
            // ball never departs; a stroke with no push records one too (roll launch design §3.1; was never).
            const ball = vec3(0, 0, 1);
            const begin = vec3(ball.x - R - 1e-6 - TEST_HEAD.length / 2, 0, ball.z);
            const omega0 = 3 / (0.8 + TEST_HEAD.socket.z);
            const arc = levelArc(begin, { slopeHold: 1, handReach: 0.1, pendulumAt: 1, omega0 });
            const track = prepareAt(arc, 0, HELD);
            const head = headOnPath(track, TEST_HEAD, 0);
            const run = integrate(isolated({ start: head, drive: track, balls: [freeBall("blue", ball)] }), {
                cap: 0.03,
            });
            const first = (run.timeline["face/blue"] ?? [])[0] as { start: number; end: number };
            expect(first).toBeDefined();
            expect(run.departure).toBeDefined();
            expect(Math.abs((run.departure as number) - first.end)).toBeLessThanOrEqual(IMPACT_DT * 1.000001);
            const missed = integrate(isolated({ start: headOnPath(track, TEST_HEAD, 0), drive: track }), { cap: 0.03 });
            expect(missed.departure).toBeUndefined();
            // P2b.2b.2c.3a: a push wherever handReach > 0 (A2 item 8), so the arc without one has a handReach of 0 (was
            // the fixture's 10 m reach, which never bound in swing mode).
            const swing = prepareAt(levelArc(begin, { omega0, handReach: 0 }), 0, HELD);
            const swung = integrate(
                isolated({ start: headOnPath(swing, TEST_HEAD, 0), drive: swing, balls: [freeBall("blue", ball)] }),
                { cap: 0.03 },
            );
            // Roll launch design §3.1 (was none without a push): every tracked stroke latches it.
            const hit = (swung.timeline["face/blue"] ?? [])[0] as { start: number; end: number };
            expect(Math.abs((swung.departure as number) - hit.end)).toBeLessThanOrEqual(IMPACT_DT * 1.000001);
        });
    });

    it("pushes no harder along aim than its springs and dampers once the hands have come to rest: no brake", () => {
        // Design §7.1, P2b.2b.2c.3b.1 design §5 (was once the push had stopped at its end, at once): past the hands'
        // rest, 0.1 s after the push's end at 1 m/s, and the pendulum's held slope, the planned acceleration is zero
        // and the feed-forward has no deceleration term along aim. The mallet is held from the push's end, so that its
        // turn after the top hand stops (shapes design §8, ruling 14), which the hands rightly feed, stays out of it.
        const arc = STILL({ pivotVelocity: vec3(1, 0, 0), handReach: 0.05, window: 0.005, handWindow: 0.005 });
        const free = prepareAt(arc, 0);
        const track = holdPendulum(free, (free.push as Push).end as number);
        const rest = handsApex(track.push as Push) as number;
        const grip = newGripState();
        for (const t of [rest + 0.02, rest + 0.05]) {
            const load = handLoad(track, headOnPath(track, TEST_HEAD, t), TEST_HEAD, t, grip, IMPACT_DT);
            expect(Math.abs(dot(load.feedForward, arc.aim))).toBeLessThan(1e-9);
        }
    });
});

describe("the push intent (primed push design, amendment 1, 2026-11-18: press while on the ball)", () => {
    /** A still carry in a vertical swing plane: the hands never travel, so the push never ends. */
    const PUSHING = (o: Partial<SwingArc> = {}): SwingArc =>
        still({ slopeHold: 1, handReach: 0.1, pendulumAt: 1, ...o });
    const prepareAt = (arc: SwingArc, gravity: number): PreparedTrack =>
        prepareTrack(trackDrive(arc, TEST_COUPLING, TEST_HANDS), TEST_HEAD, gravity);
    /** A fresh grip state whose striker's face–ball pair was closed (`onBall`) or open at the last step's end. */
    const gripOn = (onBall: boolean): GripState => ({ ...newGripState(), striker: 0, onBall });

    it("adds F_push along aim to the feed-forward, shared over both hands, while on the ball", () => {
        // A vertical shaft at rest on the path: the grips sit on their intended points and move with them, so each
        // hand's force is its feed-forward share. P along aim is perpendicular to the shaft and carries no moment
        // about the swung body's centre, so the sharing rule puts −P·b/(a − b) on the top hand and P·a/(a − b) on the
        // bottom, a and b the grips' distances from that centre (δ above the head's, the hands' skin in a carry's
        // body). The push begins 10 ms before the strike, so the arms are braced with the whole of it.
        const track = prepareAt(PUSHING({ handStart: -0.01 }), STANDARD_GRAVITY);
        const t = 0.002;
        const on = headOnPath(track, TEST_HEAD, t);
        const off = gripOn(false);
        const plain = handLoad(track, on, TEST_HEAD, t, off, IMPACT_DT);
        expect(plain.intent).toBeUndefined();
        const a = TEST_HEAD.socket.z + track.arc.radius - track.body.offset;
        const b = TEST_HEAD.socket.z + TEST_HANDS.bottom - track.body.offset;
        const P = TEST_PUSH_FORCE;
        const grip = gripOn(true);
        const load = handLoad(track, on, TEST_HEAD, t, grip, IMPACT_DT);
        expect(dist(load.intent as Vec3, scale(track.arc.aim, P))).toBeLessThan(1e-12);
        expect(dist(sub(load.feedForward, plain.feedForward), scale(track.arc.aim, P))).toBeLessThan(1e-9);
        expect(dist(sub(load.force, plain.force), scale(track.arc.aim, P))).toBeLessThan(1e-9);
        const topShare = scale(track.arc.aim, (0 - P * b) / (a - b));
        const bottomShare = scale(track.arc.aim, (P * a) / (a - b));
        expect(dist(sub(load.top, plain.top), topShare)).toBeLessThan(1e-9);
        expect(dist(sub(load.bottom, plain.bottom), bottomShare)).toBeLessThan(1e-9);
        // Each hand's stiffness follows its larger share: k = k₀ + κ·|F_ff,h|, F_ff,h with its chain's weight.
        const c = TEST_CHAIN;
        const all = c.forearmMass + c.handMass + c.fingerMass + c.palmSkinMass + c.fingerSkinMass;
        const chainWeight = vec3(0, 0, all * STANDARD_GRAVITY);
        const k = (share: Vec3): number =>
            TEST_FLEX.stiffness + TEST_FLEX.stiffnessPerForce * length(add(share, chainWeight));
        expect(grip.topStiffness).toBeCloseTo(k(load.top), 9);
        expect(grip.bottomStiffness).toBeCloseTo(k(load.bottom), 9);
        expect(grip.topStiffness).toBeGreaterThan(off.topStiffness);
        expect(grip.bottomStiffness).toBeGreaterThan(off.bottomStiffness);
    });

    it.each([
        [0, 0],
        [0.005, 0.5],
        [0.01, 1],
        [0.02, 1],
    ])("reaches the shaft at once by the share the arms are braced with: begun %d s early, %d of it", (lead, share) => {
        // Set-up chain design §5: the rest builds up through the arms.
        const track = prepareAt(PUSHING({ handStart: -lead }), STANDARD_GRAVITY);
        const t = 0.002;
        const on = headOnPath(track, TEST_HEAD, t);
        const plain = handLoad(track, on, TEST_HEAD, t, gripOn(false), IMPACT_DT);
        const pressed = scale(track.arc.aim, share * TEST_PUSH_FORCE);
        const met = handLoad(track, on, TEST_HEAD, t, gripOn(true), IMPACT_DT);
        expect(dist(sub(met.force, plain.force), pressed)).toBeLessThan(1e-9);
    });

    it("ends with the push: no intent in the pendulum phase", () => {
        const track = prepareAt(PUSHING({ pendulumAt: 0 }), STANDARD_GRAVITY);
        expect((track.push as Push).pendulum).toBe(0);
        const t = 0.002;
        const on = headOnPath(track, TEST_HEAD, t);
        expect(handLoad(track, on, TEST_HEAD, t, gripOn(true), IMPACT_DT)).toEqual(
            handLoad(track, on, TEST_HEAD, t, gripOn(false), IMPACT_DT),
        );
    });

    it("is never read without a push", () => {
        // P2b.2b.2c.3a A2 item 5: keyed on the push, not the mode. A push wherever handReach > 0 (A2 item 8).
        const track = prepareAt(still({ omega0: 3, handReach: 0 }), STANDARD_GRAVITY);
        expect(track.push).toBeNull();
        const t = 0.002;
        const on = headOnPath(track, TEST_HEAD, t);
        expect(handLoad(track, on, TEST_HEAD, t, gripOn(true), IMPACT_DT)).toEqual(
            handLoad(track, on, TEST_HEAD, t, gripOn(false), IMPACT_DT),
        );
    });

    /**
     * Replays `snapshots`' hands from `start` with a grip state whose striker is the first ball whose face pair closes
     * and whose `onBall` is whether that pair closed in the last step, its chains advanced after each step as the
     * integrator advances them. Returns the steps whose hands' force differs from the integrator's, and per step
     * whether its intent was on and whether the striker's face pair closed in it.
     */
    function replay(track: PreparedTrack, start: HeadState, snapshots: readonly ImpactSnapshot[], ids: string[]) {
        const grip = newGripState();
        let state = start;
        let t = 0;
        let differ = 0;
        const steps: { intent: Vec3 | undefined; closed: boolean }[] = [];
        for (const s of snapshots) {
            const load = handLoad(track, state, TEST_HEAD, t, grip, IMPACT_DT);
            const hand = s.hand as NonNullable<ImpactSnapshot["hand"]>;
            if (!same(load.force, hand.force) || !same(load.feedForward, hand.feedForward)) {
                differ++;
            }
            const faces = s.contacts.filter((c) => c.key.startsWith("face/")).map((c) => ids.indexOf(c.key.slice(5)));
            grip.striker ??= faces[0] ?? null;
            const closed = grip.striker !== null && faces.includes(grip.striker);
            grip.onBall = closed;
            steps.push({ intent: hand.intent, closed });
            advanceChains(grip, track.hands.chain, IMPACT_DT);
            state = s.head;
            t = s.t;
        }
        return { differ, steps };
    }
    const same = (a: Vec3, b: Vec3): boolean => Object.is(a.x, b.x) && Object.is(a.y, b.y) && Object.is(a.z, b.z);

    /** A 3 m/s level carry, gravity off, its face `gap` (m) short of a ball at (0, 0, 1). */
    const carry = (gap: number): { track: PreparedTrack; head: HeadState; ball: Vec3 } => {
        const ball = vec3(0, 0, 1);
        const begin = vec3(ball.x - R - gap - TEST_HEAD.length / 2, 0, ball.z);
        const omega0 = 3 / (0.8 + TEST_HEAD.socket.z);
        const track = prepareAt(levelArc(begin, { slopeHold: 1, handReach: 0.1, pendulumAt: 1, omega0 }), 0);
        return { track, head: headOnPath(track, TEST_HEAD, 0), ball };
    };

    it("presses at F_push from the step after the face first meets the ball, not from the plan's contact", () => {
        // A lead: the plan's contact (relaxAt 0) comes 2 mm, about 0.7 ms, before the face reaches the ball, and the
        // hands do not press across it (design §2.1). From the first contact step on, every step's hands match a
        // replay whose press follows the striker's face pair; the replay runs to the departure, after which the hands
        // re-anchor to the head.
        expect(TEST_COUPLING.relaxAt).toBe(0);
        const { track, head, ball } = carry(2e-3);
        const probe = recorder();
        const run = integrate(isolated({ start: head, drive: track, balls: [freeBall("blue", ball)] }), {
            probe,
            cap: 4e-3,
        });
        const departure = run.departure as number;
        const pushed = probe.snapshots.filter((s) => s.t <= departure);
        const { differ, steps } = replay(track, head, pushed, ["blue"]);
        expect(differ).toBe(0);
        const first = steps.findIndex((s) => s.closed);
        expect(first * IMPACT_DT).toBeGreaterThan(5e-4);
        expect(steps.slice(0, first + 1).every((s) => s.intent === undefined)).toBe(true);
        for (let i = first + 1; i < steps.length; i++) {
            const on = (steps[i - 1] as (typeof steps)[number]).closed;
            const intent = (steps[i] as (typeof steps)[number]).intent;
            expect(intent !== undefined, `step ${i}`).toBe(on);
            if (intent !== undefined) {
                expect(dist(intent, scale(track.arc.aim, TEST_PUSH_FORCE))).toBeLessThan(1e-12);
            }
        }
        expect(steps.filter((s) => s.intent !== undefined).length).toBeGreaterThan(0);
    });

    it("presses only while the face is on the striker's ball, the first it meets, on a croquet stroke", () => {
        // The striker's ball touching the croqueted ball ahead of it: the face meets the striker's alone, and the
        // press follows that pair.
        const { track, head, ball } = carry(1e-6);
        const ahead = vec3(ball.x + 2 * R + 1e-6, 0, ball.z);
        const probe = recorder();
        const run = integrate(
            isolated({ start: head, drive: track, balls: [freeBall("blue", ball), freeBall("red", ahead)] }),
            { probe, cap: 4e-3 },
        );
        const departure = run.departure as number;
        const pushed = probe.snapshots.filter((s) => s.t <= departure);
        expect(pushed.some((s) => s.contacts.some((c) => c.key === "blue/red"))).toBe(true);
        expect(pushed.some((s) => s.contacts.some((c) => c.key === "face/red"))).toBe(false);
        const { differ, steps } = replay(track, head, pushed, ["blue", "red"]);
        expect(differ).toBe(0);
        for (let i = 1; i < steps.length; i++) {
            const on = (steps[i - 1] as (typeof steps)[number]).closed;
            expect((steps[i] as (typeof steps)[number]).intent !== undefined, `step ${i}`).toBe(on);
        }
    });

    it("never presses without a ball: a head sliding in the turf", () => {
        // A carry head pressed 1 mm into the turf and sliding forward: the turf's friction pushes it back along aim,
        // yet the hands never press.
        const arc = levelArc(vec3(0, 0, TEST_RHO - 1e-3), { slopeHold: 1, handReach: 0.1, pendulumAt: 1 });
        const track = prepareAt(arc, STANDARD_GRAVITY);
        const turf = testHeadTurf();
        const on = headOnPath(track, TEST_HEAD, 0);
        const start = { ...on, velocity: add(on.velocity, scale(track.arc.aim, 0.5)) };
        const probe = recorder();
        integrate(isolated({ start, drive: track, gravity: STANDARD_GRAVITY, headTurf: turf }), { probe, cap: 5e-3 });
        const back = Math.min(...probe.snapshots.map((s) => dot(s.headTurf ?? ZERO, track.arc.aim)));
        expect(back).toBeLessThan(-1);
        expect(probe.snapshots.every((s) => s.hand?.intent === undefined)).toBe(true);
    });
});

describe("the hand–arm chain (P2b.2b.2b.2b gate round 3 ruling, 2026-10-11)", () => {
    /** A still carry in a vertical swing plane: the hands never travel, so no pendulum phase. */
    const HOLDING = (o: Partial<SwingArc> = {}): SwingArc =>
        still({ slopeHold: 1, handReach: 0.1, pendulumAt: 1, ...o });
    const prepareAt = (arc: SwingArc, gravity: number, hands: Hands = TEST_HANDS): PreparedTrack =>
        prepareTrack(trackDrive(arc, TEST_COUPLING, hands), TEST_HEAD, gravity);
    const shaftOf = (head: HeadState): Vec3 => rotate(head.orientation, UP);
    const gripOf = (head: HeadState, along: number): Vec3 => add(head.position, scale(shaftOf(head), along));
    const gripVelocityOf = (head: HeadState, along: number): Vec3 =>
        add(head.velocity, cross(head.angularVelocity, scale(shaftOf(head), along)));
    const chainsOf = (s: ImpactSnapshot): { top: ArmChainState | null; bottom: ArmChainState | null } =>
        (s.hand as NonNullable<ImpactSnapshot["hand"]>).chains as { top: ArmChainState; bottom: ArmChainState | null };
    const half = (v: Vec3): number => 0.5 * dot(v, v);

    /** The eigenvalues of a symmetric 3×3 matrix, ascending (Jacobi rotations). */
    function eigenvalues(matrix: readonly (readonly number[])[]): number[] {
        const a = matrix.map((row) => [...row]);
        for (let sweep = 0; sweep < 50; sweep++) {
            for (let p = 0; p < 3; p++) {
                for (let q = p + 1; q < 3; q++) {
                    const apq = (a[p] as number[])[q] as number;
                    if (Math.abs(apq) < 1e-14) {
                        continue;
                    }
                    const app = (a[p] as number[])[p] as number;
                    const aqq = (a[q] as number[])[q] as number;
                    const theta = (aqq - app) / (2 * apq);
                    const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
                    const c = 1 / Math.sqrt(t * t + 1);
                    const s = t * c;
                    for (const row of a) {
                        const kp = row[p] as number;
                        const kq = row[q] as number;
                        row[p] = c * kp - s * kq;
                        row[q] = s * kp + c * kq;
                    }
                    const rp = [...(a[p] as number[])];
                    const rq = [...(a[q] as number[])];
                    for (let k = 0; k < 3; k++) {
                        (a[p] as number[])[k] = c * (rp[k] as number) - s * (rq[k] as number);
                        (a[q] as number[])[k] = s * (rp[k] as number) + c * (rq[k] as number);
                    }
                }
            }
        }
        return a.map((row, i) => row[i] as number).sort((x, y) => x - y);
    }

    it("transcribes Dong et al.'s x_h model: with the handle held, its natural frequencies are the paper's", () => {
        // Table 2, the mean property-based 5-DOF model in x_h: f0 26.7, f1 90.9, f2 188.5 Hz. With the grip held
        // still, the model's boundary K0 to the body standing in for the arm's flex at M0, chainForces' stiffness on
        // M0–M2 (unit nudges of each mass, gravity 0) over their masses must give those undamped frequencies.
        const chain = HAND_CHAIN;
        const k0 = contactReference.shoulderStiffness.value;
        const masses = [chain.forearmMass, chain.handMass, chain.fingerMass];
        const at = ZERO;
        const nudge = 1e-6;
        const column = (j: number): number[] => {
            const place = (i: number): Vec3 => vec3(i === j ? nudge : 0, 0, 0);
            const body = (i: number) => ({ position: place(i), velocity: ZERO, force: ZERO });
            const arm: ArmChain = { forearm: body(0), hand: body(1), fingers: body(2), preload: ZERO };
            chainForces(chain, arm, at, ZERO, scale(arm.forearm.position, 0 - k0), 0);
            return [arm.forearm, arm.hand, arm.fingers].map((m) => (0 - m.force.x) / nudge);
        };
        const K = [column(0), column(1), column(2)];
        const scaled = K.map((row, i) =>
            row.map((k, j) => k / Math.sqrt((masses[i] as number) * (masses[j] as number))),
        );
        const frequencies = eigenvalues(scaled).map((w2) => Math.sqrt(w2) / (2 * Math.PI));
        [26.7, 90.9, 188.5].forEach((f, i) => {
            expect(Math.abs((frequencies[i] as number) / f - 1), `f${i}`).toBeLessThan(5e-3);
        });
        // The grip carries the palm's and the fingers' springs: nudging the grip pulls M1 by K3 and M2 by K4.
        const still0 = (): ChainMass => ({ position: ZERO, velocity: ZERO, force: ZERO });
        const arm: ArmChain = { forearm: still0(), hand: still0(), fingers: still0(), preload: ZERO };
        const onMallet = chainForces(chain, arm, vec3(nudge, 0, 0), ZERO, ZERO, 0);
        expect(arm.hand.force.x / nudge).toBeCloseTo(chain.palmStiffness, 3);
        expect(arm.fingers.force.x / nudge).toBeCloseTo(chain.fingerStiffness, 3);
        expect(arm.forearm.force.x).toBe(0);
        expect((0 - onMallet.x) / nudge).toBeCloseTo(chain.palmStiffness + chain.fingerStiffness, 3);
    });

    it("hangs a still head on the flex with every chain in equilibrium: the grips carry their shares", () => {
        // A vertical shaft at rest under gravity: the top hand's share is the head's weight, the bottom hand's none.
        // Each chain starts in its static balance, its arm feeding it its share and the chain's weight, so nothing
        // moves.
        const track = prepareAt(HOLDING(), STANDARD_GRAVITY);
        const start = headOnPath(track, TEST_HEAD, 0);
        const weight = vec3(0, 0, TEST_HEAD.mass * STANDARD_GRAVITY);
        let force = 0;
        let drift = 0;
        let moved = 0;
        let first: readonly ArmChainState[] | null = null;
        const probe: ImpactProbe = {
            step(s) {
                const hand = s.hand as NonNullable<ImpactSnapshot["hand"]>;
                force = Math.max(force, dist(hand.top, weight), length(hand.bottom));
                drift = Math.max(drift, dist(s.head.position, start.position));
                const { top, bottom } = chainsOf(s) as { top: ArmChainState; bottom: ArmChainState };
                first ??= [top, bottom];
                [top, bottom].forEach((arm, i) => {
                    const then = (first as readonly ArmChainState[])[i] as ArmChainState;
                    for (const key of ["forearm", "hand", "fingers"] as const) {
                        moved = Math.max(moved, dist(arm[key].position, then[key].position));
                    }
                });
            },
        };
        integrate(isolated({ start, drive: track, gravity: STANDARD_GRAVITY }), { probe, cap: 0.2 });
        expect(force).toBeLessThan(1e-9);
        expect(drift).toBeLessThan(1e-12);
        expect(moved).toBeLessThan(1e-12);
    });

    it("conserves the energy of the head, the chains and every spring with no damper and no feed-forward", () => {
        // No gravity on a still path: F_ff is zero, so k = k₀ and nothing feeds the arms. The head is pushed along aim
        // and swings in the plane, on the flex and both chains, every damper 0. The energy is the swung body's (the
        // head and both skins) and the chains' kinetic energy, each flex's ½k₀|y₀ − x̂₀|² and each chain element's
        // ½k|Δ|².
        const chain: HandChain = {
            ...TEST_CHAIN,
            wristDamping: 0,
            knuckleDamping: 0,
            palmDamping: 0,
            fingerDamping: 0,
        };
        const undamped: Hands = { ...TEST_HANDS, flex: { ...TEST_FLEX, dampingRatio: 0 }, chain };
        const track = prepareAt(HOLDING(), 0, undamped);
        const on = headOnPath(track, TEST_HEAD, 0);
        const start = { ...on, velocity: scale(track.arc.aim, 0.05) };
        const a = TEST_HEAD.socket.z + track.arc.radius;
        const b = TEST_HEAD.socket.z + undamped.bottom;
        const homes = [gripOf(on, a), gripOf(on, b)];
        const k = undamped.flex.stiffness;
        const body = track.body;
        const energy = (s: ImpactSnapshot): number => {
            const { head } = s;
            const centre = add(head.velocity, cross(head.angularVelocity, scale(shaftOf(head), body.offset)));
            const w = rotateInverse(head.orientation, head.angularVelocity);
            const I = body.inertia;
            const { top, bottom } = chainsOf(s) as { top: ArmChainState; bottom: ArmChainState };
            let total = body.mass * half(centre) + 0.5 * (I.x * w.x * w.x + I.y * w.y * w.y + I.z * w.z * w.z);
            [top, bottom].forEach((arm, i) => {
                const grip = gripOf(head, i === 0 ? a : b);
                total +=
                    chain.forearmMass * half(arm.forearm.velocity) +
                    chain.handMass * half(arm.hand.velocity) +
                    chain.fingerMass * half(arm.fingers.velocity) +
                    k * half(sub(arm.forearm.position, homes[i] as Vec3)) +
                    chain.wristStiffness * half(sub(arm.forearm.position, arm.hand.position)) +
                    chain.knuckleStiffness * half(sub(arm.hand.position, arm.fingers.position)) +
                    chain.palmStiffness * half(sub(arm.hand.position, grip)) +
                    chain.fingerStiffness * half(sub(arm.fingers.position, grip));
            });
            return total;
        };
        let lowest = Infinity;
        let highest = 0 - Infinity;
        const probe: ImpactProbe = {
            step(s) {
                const e = energy(s);
                lowest = Math.min(lowest, e);
                highest = Math.max(highest, e);
            },
        };
        integrate(isolated({ start, drive: track, gravity: 0 }), { probe, cap: 0.3 });
        const moving = chain.forearmMass + chain.handMass + chain.fingerMass;
        const initial = (body.mass + 2 * moving) * half(start.velocity);
        // Every mass starts at the head's velocity with every spring unstretched, so the start's energy is `initial`.
        // Semi-implicit Euler holds it to O(ω·dt), ω the chain's fastest mode.
        expect(Math.max(highest - initial, initial - lowest)).toBeLessThan(1e-2 * initial);
    });

    it("keeps the bottom hand's chain and skin through a push's pendulum phase", () => {
        // P2b.2b.2c.3b.1 design §2 (was: from the pendulum phase the bottom hand's chain left the model, the swung
        // body kept only the top hand's skin, and the bottom push along e acted at the grip): a push's bottom hand
        // never opens. Hands travelling along aim reach half the 5 cm push at 25 ms, the shaft leaning back 0.3 rad;
        // past it both chains still hold the mallet and the swung body keeps both skins.
        const arc = HOLDING({
            theta0: -0.3,
            pivotVelocity: vec3(1, 0, 0),
            handReach: 0.05,
            pendulumAt: 0.5,
            pendulumEffort: 1,
            window: 0.005,
            handWindow: 0.005,
        });
        const track = prepareAt(arc, STANDARD_GRAVITY);
        const pendulum = (track.push as Push).pendulum as number;
        const grip = newGripState();
        handLoad(track, headOnPath(track, TEST_HEAD, 0), TEST_HEAD, 0, grip, IMPACT_DT);
        const t = pendulum + 1e-3;
        handLoad(track, headOnPath(track, TEST_HEAD, t), TEST_HEAD, t, grip, IMPACT_DT);
        expect(grip.releasedAt).toBeNull();
        expect(grip.topChain).not.toBeNull();
        expect(grip.bottomChain).not.toBeNull();
        expect(swungOf(track, grip)).toBe(track.body);
        const skin = TEST_CHAIN.palmSkinMass + TEST_CHAIN.fingerSkinMass;
        expect(track.body.mass).toBeCloseTo(TEST_HEAD.mass + 2 * skin, 12);
        // Integrated: every step past the pendulum phase's start still carries a bottom chain.
        let after = 0;
        let carried = 0;
        const probe: ImpactProbe = {
            step(snap) {
                if (snap.t > pendulum + 1e-4) {
                    after++;
                    if (chainsOf(snap).bottom !== null) {
                        carried++;
                    }
                }
            },
        };
        const start = headOnPath(track, TEST_HEAD, 0);
        integrate(isolated({ start, drive: track, gravity: STANDARD_GRAVITY }), { probe, cap: pendulum + 0.01 });
        expect(after).toBeGreaterThan(0);
        expect(carried).toBe(after);
    });

    it("holds a swing arc through the chains too", () => {
        // P2b.2b.2c.3a A2 item 4: the chains on every stroke (was "is never read in swing mode": a swing arc had no
        // released body, and a grip holding chains gave the same load as one without, the chains untouched). A swing
        // arc's contact step takes hold of both chains, and its released body is the top hand's skin alone.
        const track = prepareAt(still({ omega0: 3 }), STANDARD_GRAVITY);
        const skin = TEST_CHAIN.palmSkinMass + TEST_CHAIN.fingerSkinMass;
        expect(track.released.mass).toBeCloseTo(TEST_HEAD.mass + skin, 12);
        const grip = newGripState();
        const t = 0.002;
        handLoad(track, headOnPath(track, TEST_HEAD, t), TEST_HEAD, t, grip, IMPACT_DT);
        expect(grip.topChain).not.toBeNull();
        expect(grip.bottomChain).not.toBeNull();
    });

    it("holds the mallet through the palm and the fingers in a carry run: the chain law at every step", () => {
        // The hands' force on the mallet is the chain's, K3·(y₁ − x) + C3·(u₁ − v) + K4·(y₂ − x) + C4·(u₂ − v) at each
        // grip, at every step of a 3 m/s carry into a free ball (gravity off, so no skin weight).
        const ball = vec3(0, 0, 1);
        const begin = vec3(ball.x - R - 1e-6 - TEST_HEAD.length / 2, 0, ball.z);
        const omega0 = 3 / (0.8 + TEST_HEAD.socket.z);
        const track = prepareAt(levelArc(begin, { slopeHold: 1, handReach: 0.1, pendulumAt: 1, omega0 }), 0);
        const a = TEST_HEAD.socket.z + track.arc.radius;
        const probe = recorder();
        const head = headOnPath(track, TEST_HEAD, 0);
        integrate(isolated({ start: head, drive: track, balls: [freeBall("blue", ball)] }), { probe, cap: 3e-3 });
        const c = TEST_CHAIN;
        let previous = head;
        let worst = 0;
        let largest = 0;
        let prior: ArmChainState | null = null;
        for (const s of probe.snapshots) {
            const top = chainsOf(s).top as ArmChainState;
            if (prior !== null) {
                const x = gripOf(previous, a);
                const v = gripVelocityOf(previous, a);
                const expected = add(
                    add(
                        scale(sub(prior.hand.position, x), c.palmStiffness),
                        scale(sub(prior.hand.velocity, v), c.palmDamping),
                    ),
                    add(
                        scale(sub(prior.fingers.position, x), c.fingerStiffness),
                        scale(sub(prior.fingers.velocity, v), c.fingerDamping),
                    ),
                );
                const hand = s.hand as NonNullable<ImpactSnapshot["hand"]>;
                worst = Math.max(worst, dist(hand.top, expected));
                largest = Math.max(largest, length(hand.top));
            }
            prior = top;
            previous = s.head;
        }
        expect(largest).toBeGreaterThan(1);
        expect(worst).toBeLessThan(1e-9 * largest);
    });
});

describe("the pendulum phase (P2b.2b.2b.2b design §4.2, §4.3, §7.1)", () => {
    /**
     * Hands with an undamped flex and chain, a short pendulum: a 0.5 m top grip, the bottom grip 0.25 m from the
     * socket.
     */
    const FREE: Hands = {
        ...TEST_HANDS,
        bottom: 0.25,
        flex: { ...TEST_FLEX, dampingRatio: 0 },
        chain: { ...TEST_CHAIN, wristDamping: 0, knuckleDamping: 0, palmDamping: 0, fingerDamping: 0 },
    };
    /** Leaning 0.5 rad, still, the pendulum phase from contact (pendulumAt 0 on still hands). */
    const SWUNG = (effort: number): SwingArc =>
        still({ slopeHold: 1, radius: 0.5, theta0: -0.5, handReach: 0.1, pendulumAt: 0, pendulumEffort: effort });
    const prepared = (effort: number, gravity = STANDARD_GRAVITY): PreparedTrack =>
        prepareTrack(trackDrive(SWUNG(effort), TEST_COUPLING, FREE), TEST_HEAD, gravity);
    const UP_AXIS = vec3(0, 0, 1);

    /**
     * The energy of the swung body (the head and the top hand's skin, the bottom hand gone) and the top hand–arm
     * chain (gate round 3: the chain): their kinetic energy and weight (the skin's at the top grip), the top arm's
     * feed-forward potential −F_ff·y₀ (the head's and the whole chain's weight, on the forearm at y₀), its flex's
     * energy from the forearm's start and each chain element's.
     */
    function energy(track: PreparedTrack, s: ImpactSnapshot, topStart: Vec3): number {
        const { head } = s;
        const c = FREE.chain;
        const body = track.released;
        const shaft = rotate(head.orientation, UP_AXIS);
        const top = add(head.position, scale(shaft, TEST_HEAD.socket.z + track.arc.radius));
        const arm = (s.hand as NonNullable<ImpactSnapshot["hand"]>).chains?.top as ArmChainState;
        const w = rotateInverse(head.orientation, head.angularVelocity);
        const I = body.inertia;
        const centre = add(head.velocity, cross(head.angularVelocity, scale(shaft, body.offset)));
        const half = (v: Vec3): number => 0.5 * dot(v, v);
        const kinetic =
            body.mass * half(centre) +
            0.5 * (I.x * w.x * w.x + I.y * w.y * w.y + I.z * w.z * w.z) +
            c.forearmMass * half(arm.forearm.velocity) +
            c.handMass * half(arm.hand.velocity) +
            c.fingerMass * half(arm.fingers.velocity);
        const g = STANDARD_GRAVITY;
        const skin = c.palmSkinMass + c.fingerSkinMass;
        const fed = (TEST_HEAD.mass + c.forearmMass + c.handMass + c.fingerMass + skin) * g;
        const k = FREE.flex.stiffness + FREE.flex.stiffnessPerForce * fed;
        const potential =
            TEST_HEAD.mass * g * head.position.z +
            skin * g * top.z +
            g * (c.forearmMass * arm.forearm.position.z + c.handMass * arm.hand.position.z) +
            c.fingerMass * g * arm.fingers.position.z -
            fed * arm.forearm.position.z;
        const springs =
            k * half(sub(arm.forearm.position, add(topStart, arm.preload))) +
            c.wristStiffness * half(sub(arm.forearm.position, arm.hand.position)) +
            c.knuckleStiffness * half(sub(arm.hand.position, arm.fingers.position)) +
            c.palmStiffness * half(sub(arm.hand.position, top)) +
            c.fingerStiffness * half(sub(arm.fingers.position, top));
        return kinetic + potential + springs;
    }

    /** The top grip of the head on `track`'s path at t = 0, where the flex takes hold. */
    const topAtStart = (track: PreparedTrack): Vec3 => {
        const start = headOnPath(track, TEST_HEAD, 0);
        return add(start.position, scale(rotate(start.orientation, UP_AXIS), TEST_HEAD.socket.z + track.arc.radius));
    };

    /**
     * P2b.2b.2c.3b.1 design §2: a push's bottom hand never opens, so its pendulumEffort has no effect. The bottom hand
     * opens only at the forward reach on a stroke without a push: here SWUNG's lean without a push (handReach 0), the
     * reach slack 0, so that the shaft's first forward turn opens it.
     */
    const OPENING: Hands = { ...FREE, reachSlack: 0 };
    // Shapes design §2: the held slope now releases into the finish's free swing, whose planned motion the hands feed
    // forward into the head. These tests need a still plan, so they drop the finish and keep the hold.
    const opening = (effort: number, hands: Hands = OPENING): PreparedTrack => ({
        ...prepareTrack(
            trackDrive(
                still({ slopeHold: 1, radius: 0.5, theta0: -0.5, handReach: 0, pendulumEffort: effort }),
                TEST_COUPLING,
                hands,
            ),
            TEST_HEAD,
            STANDARD_GRAVITY,
        ),
        finish: null,
    });
    /** The head on `track`'s path at t = 0, turning forward about the top grip at 0.5 rad/s: the reach opens it. */
    const nudged = (track: PreparedTrack): HeadState => {
        const on = headOnPath(track, TEST_HEAD, 0);
        const spin = scale(track.axis, 0.5);
        return { ...on, velocity: cross(spin, sub(on.position, topAtStart(track))), angularVelocity: spin };
    };
    /** True once the bottom hand has let go in the snapshot `s`: its chain has left the model. */
    const isOpen = (s: ImpactSnapshot): boolean => s.hand?.chains?.bottom === null;

    it("at effort 0 is a free pendulum about the top hand once the reach opens: an undamped flex conserves it", () => {
        // P2b.2b.2c.3b.1 design §2 (was a push opened at its pendulum phase from contact, pendulumAt 0; a push's bottom
        // hand never opens now): without a push the reach opens it at the first forward turn, and from there the head
        // swings freely about the top hand. The run is 140,000 steps, so the probe keeps running extremes rather than
        // every snapshot.
        const track = opening(0);
        expect(track.push).toBeNull();
        const topStart = topAtStart(track);
        let lowest = Infinity;
        let highest = 0 - Infinity;
        let pitch = 0 - Infinity;
        let opened = 0;
        const probe: ImpactProbe = {
            step(s) {
                if (!isOpen(s)) {
                    return;
                }
                opened++;
                const e = energy(track, s, topStart);
                lowest = Math.min(lowest, e);
                highest = Math.max(highest, e);
                pitch = Math.max(pitch, 0 - leanOf(s.head));
            },
        };
        integrate(isolated({ start: nudged(track), drive: track, gravity: STANDARD_GRAVITY }), { probe, cap: 0.7 });
        expect(opened).toBeGreaterThan(0);
        // The swing's potential range, m·g·ℓ_h·(1 − cos 0.5) with ℓ_h = ρ + r = 0.532 m, sets the scale;
        // semi-implicit Euler's error is O(dt) of it.
        const range = TEST_HEAD.mass * STANDARD_GRAVITY * 0.532 * (1 - Math.cos(0.5));
        expect(highest - lowest).toBeLessThan(1e-3 * range);
        expect(pitch).toBeGreaterThan(0.4);
    });

    it("once open, pushes the bottom grip up to vertical and not after, adding F_pendulum's work within 1 %", () => {
        // Review focus 3 at full effort, on a stroke without a push (P2b.2b.2c.3b.1 design §2; was a push opened at its
        // pendulum phase). The work is F_pendulum·(e·v_B)·dt summed from the kinematics, not from the reported force,
        // from the opening up to the first step past vertical.
        const track = opening(1);
        const topStart = topAtStart(track);
        const aim = track.arc.aim;
        let work = 0;
        let previous = NaN;
        let before = NaN;
        let atVertical = NaN;
        let past = false;
        let pushedAfter = 0;
        const probe: ImpactProbe = {
            step(s) {
                if (!isOpen(s)) {
                    return;
                }
                if (Number.isNaN(before)) {
                    before = energy(track, s, topStart);
                    previous = s.t;
                    return;
                }
                if (past) {
                    pushedAfter = Math.max(pushedAfter, length((s.hand as NonNullable<ImpactSnapshot["hand"]>).bottom));
                    return;
                }
                if (0 - leanOf(s.head) >= 0) {
                    past = true;
                    return;
                }
                const shaft = rotate(s.head.orientation, UP_AXIS);
                const arm = scale(shaft, TEST_HEAD.socket.z + FREE.bottom);
                const v = add(s.head.velocity, cross(s.head.angularVelocity, arm));
                const forward = sub(aim, scale(shaft, dot(aim, shaft)));
                work += TEST_PENDULUM_FORCE * dot(scale(forward, 1 / length(forward)), v) * (s.t - previous);
                previous = s.t;
                atVertical = energy(track, s, topStart);
            },
        };
        integrate(isolated({ start: nudged(track), drive: track, gravity: STANDARD_GRAVITY }), { probe, cap: 0.7 });
        expect(past).toBe(true);
        expect(Math.abs((atVertical - before) / work - 1)).toBeLessThan(0.01);
        // One step past vertical the latch is set; every later step's bottom hand is off the mallet.
        expect(pushedAfter).toBe(0);
    });

    it("finishes a swing at its first apex once the reach opens, past vertical, never at the cap", () => {
        // P2b.2b.2c.3b.1 design §5 (was a carry's finish at the first apex after its pendulum phase; a carry now
        // ends at its hands' rest, and these still hands never travel): without a push the stroke is a swing, which
        // finishes at its apex. With TEST_FLEX's damping (ζ 0.3), not FREE's: the undamped flex rings the head's fast
        // pitch mode (the head turning about its own centre against the soft top spring), which reverses the pitch
        // rate early and would fire the finish there. Damped, the rate stays positive to the swing's top.
        const track = opening(0, { ...TEST_HANDS, bottom: 0.25, reachSlack: 0 });
        expect(finishKind(track)).toBe("swing");
        const { follow } = integrateStroke(
            isolated({ start: nudged(track), drive: track, gravity: STANDARD_GRAVITY }),
            { cap: 0.01 },
            true,
        );
        const done = follow as NonNullable<typeof follow>;
        expect(done.flags).not.toContain("follow-cap");
        expect(done.finish).toBeLessThan(FOLLOW_CAP);
        const last = done.samples[done.samples.length - 1] as StrokeState;
        // Released 0.5 rad back, it tops out past 0.4 rad forward (the flex barely moves the pivot).
        expect(-leanOf(last.head)).toBeGreaterThan(0.4);
    });

    it("caps a head that never swings forward", () => {
        // No gravity and still hands: the pendulum phase starts with the head turning back about the top grip at
        // 1 rad/s, and nothing turns it forward. (A head at rest is no test: its pitch rate is rounding, ±1e-14 rad/s.)
        const track = prepared(0, 0);
        const on = headOnPath(track, TEST_HEAD, 0);
        const top = add(on.position, scale(rotate(on.orientation, UP_AXIS), TEST_HEAD.socket.z + track.arc.radius));
        const spin = scale(track.axis, -1);
        const start = { ...on, velocity: cross(spin, sub(on.position, top)), angularVelocity: spin };
        const { follow } = integrateStroke(isolated({ start, drive: track, gravity: 0 }), { cap: 0.01 }, true);
        expect((follow as NonNullable<typeof follow>).flags).toContain("follow-cap");
    });

    it("caps a carry whose hands never reach the pendulum point", () => {
        // Review focus 2: still hands and pendulumAt 1 never start the pendulum phase, so the follow-through runs on.
        const arc = still({ slopeHold: 1, radius: 0.5, theta0: -0.5, handReach: 0.1, pendulumAt: 1 });
        const track = prepareTrack(trackDrive(arc, TEST_COUPLING, FREE), TEST_HEAD, STANDARD_GRAVITY);
        expect((track.push as Push).pendulum).toBeNull();
        const start = headOnPath(track, TEST_HEAD, 0);
        const { follow } = integrateStroke(
            isolated({ start, drive: track, gravity: STANDARD_GRAVITY }),
            { cap: 0.01 },
            true,
        );
        expect((follow as NonNullable<typeof follow>).flags).toContain("follow-cap");
    });
});

describe("one law after contact (P2b.2b.2c.3a A2 item 5)", () => {
    /** A plausible, unsourced posture-holding impedance, well apart from TEST_FLEX's rhythmic values. */
    const HELD: Hands = { ...TEST_HANDS, flex: { ...TEST_FLEX, hold: { stiffness: 900, damping: 25 } } };

    /** One handLoad step on `arc` at t, the head on the path, with `grip` (a fresh one by default). */
    function stepOn(arc: SwingArc, hands: Hands, t: number, grip: GripState = newGripState()): HandLoad {
        const track = prepare(arc, TEST_COUPLING, hands);
        return handLoad(track, headOnPath(track, TEST_HEAD, t), TEST_HEAD, t, grip, IMPACT_DT);
    }

    it("feeds each hand its grip times its moment share, the dip in full", () => {
        // A2 item 4: the top hand's chain is fed γ_T × its share plus F_d, the bottom's g_B × its share. The chains
        // take hold in equilibrium under their feeds (holdChain), so the first step's grip forces are the feeds.
        const arc: SwingArc = { ...TIMED, slopeHold: 0 };
        const t = 0.009;
        const dip = dipForce(prepare(arc), t);
        const firm = stepOn(arc, TEST_HANDS, t);
        // The swing law fed the bottom hand nothing outside a check; its share here is 11.4 N.
        expect(length(firm.bottom)).toBeGreaterThan(1);
        for (const gripTension of [0.1, 1]) {
            const load = stepOn(arc, { ...TEST_HANDS, gripTension }, t);
            const expected = scale(sub(firm.top, dip), gripTension);
            expect(dist(sub(load.top, dip), expected), `γ_T ${gripTension}`).toBeLessThan(1e-9);
        }
        for (const bottomGrip of [0.25, 1]) {
            const load = stepOn(arc, { ...TEST_HANDS, bottomGrip }, t);
            expect(dist(load.bottom, scale(firm.bottom, bottomGrip)), `g_B ${bottomGrip}`).toBeLessThan(1e-9);
        }
    });

    it("scales the bottom hand's flex by guideEffort outside a check, and leaves a check in full", () => {
        // A2 item 5: the bottom hand flexes at gripGains(·, g_B·e), e = guideEffort outside a check and 1 inside one.
        const bottomStiffness = (arc: SwingArc, guideEffort: number, t: number): number => {
            const grip = newGripState();
            stepOn(arc, { ...TEST_HANDS, guideEffort }, t, grip);
            return grip.bottomStiffness;
        };
        const full = bottomStiffness(still(), 1, 0.02);
        expect(full).toBeGreaterThan(0);
        expect(Math.abs(bottomStiffness(still(), 0.5, 0.02) / full - 0.5)).toBeLessThan(1e-12);
        expect(bottomStiffness(still(), 0, 0.02)).toBe(0);
        const check = still({ omega0: 3, alpha: -300 });
        expect(bottomStiffness(check, 0, 0.005)).toBe(bottomStiffness(check, 1, 0.005));
    });

    it("holds the posture only with a push", () => {
        // A2 item 5: the posture hold acts only through a push. With none the weight is 0, so the departure changes
        // nothing; with one the arms hold at full weight whatever the departure (P2b.2b.2c.3b.1 design §2; was held
        // and relaxed, long departed, differing), the hold adding k_hold − k₀ to the rhythmic flex.
        const topStiffness = (arc: SwingArc, departedAt: number | null, hands: Hands = HELD): number => {
            const grip = { ...newGripState(), departedAt };
            stepOn(arc, hands, 0.002, grip);
            return grip.topStiffness;
        };
        // P2b.2b.2c.3a: a push wherever handReach > 0 (A2 item 8), so the arc without one has a handReach of 0 (was
        // the fixture's 10 m reach, which never bound in swing mode).
        const swing = still({ omega0: 3, handReach: 0 });
        expect(prepare(swing).push).toBeNull();
        expect(topStiffness(swing, null)).toBe(topStiffness(swing, -1e9));
        const carry = still({ slopeHold: 1, handReach: 0.1, pendulumAt: 1 });
        expect(prepare(carry).push).not.toBeNull();
        expect(topStiffness(carry, null)).toBe(topStiffness(carry, -1e9));
        const full = (HELD.flex.hold as NonNullable<typeof HELD.flex.hold>).stiffness - TEST_FLEX.stiffness;
        expect(topStiffness(carry, -1e9) - topStiffness(carry, -1e9, TEST_HANDS)).toBeCloseTo(full, 9);
        expect(topStiffness(swing, -1e9) - topStiffness(swing, -1e9, TEST_HANDS)).toBeCloseTo(0, 9);
    });

    it("lets go of the chains at a stop's hold", () => {
        // A2 item 7: a stop's hold is the firm grip, not the chains, so the gripped step drops both.
        const track = prepare(still({ omega0: 3, alpha: -300 }));
        const t = 0.02;
        const mass = (x: number): ChainMass => ({ position: vec3(x, 2, 3), velocity: vec3(4, x, 6), force: ZERO });
        const arm = (): ArmChain => ({ forearm: mass(1), hand: mass(2), fingers: mass(3), preload: ZERO });
        const grip: GripState = { ...newGripState(), topChain: arm(), bottomChain: arm() };
        handLoad(track, headOnPath(track, TEST_HEAD, t), TEST_HEAD, t, grip, IMPACT_DT, true);
        expect(grip.topChain).toBeNull();
        expect(grip.bottomChain).toBeNull();
    });

    it("records a ball's first departure on a stroke with no push", () => {
        // A2 item 5: the first-departure latch feeds the posture hold, which acts only with a push, so a swing arc
        // striking a free ball (gravity off) records none. The carry's case is the latch's own test above.
        // P2b.2b.2c.3a: a push wherever handReach > 0 (A2 item 8), so the arc without one has a handReach of 0 (was
        // the fixture's 10 m reach, which never bound in swing mode). Roll launch design §3.1 (was none recorded
        // without a push): every tracked stroke latches the departure, where its hands re-anchor, at the first face
        // interval's end to within a step.
        const ball = vec3(0, 0, 1);
        const begin = vec3(ball.x - R - 1e-6 - TEST_HEAD.length / 2, 0, ball.z);
        const swing = prepareTrack(
            trackDrive(levelArc(begin, { omega0: 3 / (0.8 + TEST_HEAD.socket.z), handReach: 0 }), TEST_COUPLING, HELD),
            TEST_HEAD,
            0,
        );
        const run = integrate(
            isolated({ start: headOnPath(swing, TEST_HEAD, 0), drive: swing, balls: [freeBall("blue", ball)] }),
            { cap: 0.03 },
        );
        const first = (run.timeline["face/blue"] ?? [])[0] as { start: number; end: number };
        expect(first).toBeDefined();
        expect(Math.abs((run.departure as number) - first.end)).toBeLessThanOrEqual(IMPACT_DT * 1.000001);
    });
});

describe("the bottom hand's opening (P2b.2b.2c.3a A2 item 6)", () => {
    const lever = 0.8 - TEST_HANDS.bottom;

    /** The test head on `track` turned rigidly about its still pivot through `turn`, at rest. */
    function turned(track: PreparedTrack, turn: number): HeadState {
        const orientation = swingOrientation(track.arc.aim, turn);
        const s = rotate(orientation, UP);
        const position = sub(track.arc.pivot, scale(s, track.arc.radius + TEST_HEAD.socket.z));
        return { position, orientation, velocity: ZERO, angularVelocity: ZERO };
    }

    it("never opens on a shaft turning back through the slack", () => {
        // A2 item 6: the reach is signed: a shaft turning back drives into the bottom hand's palm, which stays shut.
        const track = prepare(still(), TEST_COUPLING, TEST_HANDS);
        const grip = newGripState();
        handLoad(track, turned(track, 0), TEST_HEAD, 0, grip, 1e-3);
        handLoad(track, turned(track, (0 - (TEST_HANDS.reachSlack + 1e-3)) / lever), TEST_HEAD, 1e-3, grip, 1e-3);
        expect(grip.releasedAt).toBeNull();
    });

    it("then pushes forward along e with pendulumEffort·F_pendulum until vertical", () => {
        // A2 item 6: once open, on every stroke, the bottom hand pushes along e with pendulumEffort × F_pendulum until
        // the shaft passes vertical. The head leans 0.08 rad back, short of vertical.
        const opened = (pendulumEffort: number, vertical = false): Vec3 => {
            const track = prepare(still({ pendulumEffort }), TEST_COUPLING, TEST_HANDS);
            const grip: GripState = { ...newGripState(), contactPitch: 0, releasedAt: 1e-3, vertical };
            return handLoad(track, turned(track, -0.08), TEST_HEAD, 2e-3, grip, IMPACT_DT).bottom;
        };
        const e = forwardOf(turned(prepare(still()), -0.08), vec3(1, 0, 0));
        expect(dist(opened(0.5), scale(e, 0.5 * TEST_PENDULUM_FORCE))).toBeLessThan(1e-9);
        expect(length(opened(0))).toBe(0);
        expect(length(opened(0.5, true))).toBe(0);
    });
});

describe("the level head's hold (P2b.2b.2c.3b.1 design §2; push-map spec A6)", () => {
    /** Today's full roll on the 10 s open lawn, as scripts/pathTrace.ts builds it: the text book at its canonical power. */
    const FULL_ROLL = mapSetup("full-roll", textBook("full-roll"), canonicalPower("full-roll", openWorld(10)));
    const LAWN = openWorld(10);

    /**
     * Every hold weight the probe reports from contact, impact and follow-through, and the bottom hand's chains, on the
     * practised stroke's last pass. Flat push design, amendment 5: unpractised, the stroke is off the face and its head
     * catches the ball and rides it to the cap, leaving no follow-through to probe.
     */
    function heldThrough(balls: BallStates): {
        readonly holds: readonly number[];
        readonly opened: number;
        readonly departed: boolean;
        readonly follows: number;
    } {
        const stroke = planStroke(FULL_ROLL, LAWN);
        let holds: number[] = [];
        let opened = 0;
        let follows = 0;
        const probe: ImpactProbe = {
            step(s) {
                if (s.hand?.hold !== undefined) {
                    holds.push(s.hand.hold);
                    if (s.hand.chains?.bottom === null) {
                        opened++;
                    }
                }
            },
            follow(s) {
                follows++;
                if (s.hold !== undefined) {
                    holds.push(s.hold);
                }
                if (s.chains?.bottom === null) {
                    opened++;
                }
            },
        };
        const run = practiseStroke(stroke.contact, balls, LAWN, FULL_ROLL.striker, () => {
            holds = [];
            opened = 0;
            follows = 0;
            return probe;
        });
        return { holds, opened, departed: run.result.departure !== undefined, follows };
    }

    it("a push's hold never relaxes and its bottom hand never opens", () => {
        const { holds, opened, departed, follows } = heldThrough(FULL_ROLL.balls);
        // A ball departs, so today's rule relaxed the hold from there and opened the bottom hand at the pendulum.
        expect(departed).toBe(true);
        expect(follows).toBeGreaterThan(0);
        expect(holds.length).toBeGreaterThan(follows);
        expect(holds.every((w) => w === 1)).toBe(true);
        expect(opened).toBe(0);
    }, 60_000);

    it("holds the same on a push that strikes nothing (review focus 1)", () => {
        // Every ball moved 2 m across the aim, off the head's path.
        const drive = planStroke(FULL_ROLL, LAWN).contact.drive;
        if (drive.kind !== "track") {
            throw new Error("the full roll plans a tracked drive");
        }
        const { aim } = drive.arc;
        const across = vec3(0 - 2 * aim.y, 2 * aim.x, 0);
        const aside: BallStates = Object.fromEntries(
            Object.entries(FULL_ROLL.balls).map(([id, b]) => [
                id,
                { ...(b as BallState), position: add((b as BallState).position, across) },
            ]),
        );
        const { holds, opened, departed } = heldThrough(aside);
        expect(departed).toBe(false);
        expect(holds.length).toBeGreaterThan(0);
        expect(holds.every((w) => w === 1)).toBe(true);
        expect(opened).toBe(0);
    });
});
