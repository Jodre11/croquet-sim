import { describe, expect, it } from "vitest";
import { add, cross, dot, length, scale, sub, vec3, type Vec3 } from "../../../src/engine/math/vec3";
import { IDENTITY, multiply, rotate, type Quaternion } from "../../../src/engine/impact/rigidBody";
import {
    FREE_SPAN,
    FREE_STEP,
    aimRotation,
    carryBody,
    downswingAt,
    downswingHands,
    downswingSamples,
    downswingTime,
    effectiveMass,
    handsAt,
    headOnPath,
    holdPendulum,
    HOLD_EASE,
    inCheck,
    pathAt,
    pendulumOf,
    pitchAxis,
    prepareTrack,
    swingOrientation,
    swungBody,
    type FreePendulum,
    type PathPoint,
    type PreparedTrack,
    FINISH_SHARE_MIN,
    HAND_EASE,
    finishShare,
    handsApex,
    type Push,
} from "../../../src/engine/impact/track";
import { validateImpact } from "../../../src/engine/impact/simulateImpact";
import type { Downswing, Hands, SwingArc, TrackDrive } from "../../../src/engine/impact/types";
import { FOLLOW_CAP } from "../../../src/engine/impact/integrate";
import { buildContact, planStroke } from "../../../src/engine/swing/buildContact";
import { openWorld } from "../../../scripts/openLawn";
import { canonicalPower, mapSetup, textBook } from "../../../scripts/pushMapRun";
import { STANDARD_GRAVITY, defaultWorld } from "../../../src/engine/world";
import { testWorld } from "../support/fixtures";
import { canonicalSetup } from "../support/shot";
import {
    NO_DIP,
    TEST_COUPLING,
    TEST_HANDS,
    TEST_HEAD,
    integratePulse,
    levelArc,
    onArc,
    socketAt,
    trackDrive,
} from "../support/impact";

const AIM = vec3(0.6, 0.8, 0);
const N = pitchAxis(AIM);
const UP = vec3(0, 0, 1);

/** The test hands with an arm mass, so the swung body is not the head. */
const ARMED: Hands = { ...TEST_HANDS, armMass: 0.8 };

const conj = (q: Quaternion): Quaternion => ({ w: q.w, x: -q.x, y: -q.y, z: -q.z });
const dist = (a: Vec3, b: Vec3): number => length(sub(a, b));

/**
 * A power roll's path, the slope held: both arcs speeding up from t = 0, the face pitched 0.6 rad down. Its contact is
 * at 1 s, after every time read here, so the hands' arc after contact (P2b.2b.2b.2b design §4.1; its own describe)
 * leaves the windows and the dip on their closed forms.
 */
const ROLL: SwingArc = {
    pivot: vec3(2, 3, 1.5),
    pivotVelocity: scale(AIM, 2.5),
    pivotAcceleration: scale(AIM, 20),
    handStart: 0,
    handWindow: 0.03,
    aim: AIM,
    radius: 0.8,
    theta0: -0.6,
    omega0: 0.5,
    alpha: 4,
    arcStart: 0,
    window: 0.03,
    dip: NO_DIP,
    contactAt: 1,
    slopeHold: 1,
    followThrough: 0,
    holdFirmness: 1,
    handReach: 10,
    pendulumAt: 0.8,
    pendulumEffort: 0,
    handArcRadius: 11,
    handArcLow: 0.5,
};

/** The same, each action timed: the pendulum's window from 10 ms, the hands' from 20 ms, a 10 mm dip from 5 ms. */
const TIMED: SwingArc = {
    ...ROLL,
    arcStart: 0.01,
    handStart: 0.02,
    dip: { start: 0.005, duration: 0.02, depth: 0.01 },
};

const prepare = (arc: SwingArc, hands: Hands = TEST_HANDS): PreparedTrack =>
    prepareTrack(trackDrive(arc, TEST_COUPLING, hands), TEST_HEAD, STANDARD_GRAVITY);

/** How long the top hand's stop takes from pace V (flat push amendment 3): HAND_EASE, stretched below FINISH_REF_PACE. */
function easeOf(push: Push): number {
    return HAND_EASE * finishShare(push.finishSpeed);
}

/**
 * Where the top hand stops on `track`'s push (shapes design §8, ruling 14): travel along aim from the push's origin,
 * the push length plus V·ease/2, V the push's pace at its end and ease its stop's duration (easeOf).
 */
function apexTravel(track: PreparedTrack): number {
    const push = track.push as Push;
    return track.arc.handReach + 0.5 * push.finishSpeed * easeOf(push);
}

/** Time before, into and after a window starting at `start` lasting `window`. */
function phases(t: number, start: number, window: number) {
    return {
        before: Math.min(t, start),
        into: Math.min(Math.max(t - start, 0), window),
        after: Math.max(t - start - window, 0),
    };
}

/** The dip's downward displacement and speed (design §3.2). */
function dipAt(arc: SwingArc, t: number): { readonly z: number; readonly v: number } {
    const { start, duration: d, depth: D } = arc.dip;
    const e = t - start;
    const a = (4 * D) / (d * d);
    if (e <= 0) {
        return { z: 0, v: 0 };
    }
    if (e <= d / 2) {
        return { z: 0.5 * a * e * e, v: a * e };
    }
    if (e < d) {
        return { z: D - 0.5 * a * (d - e) * (d - e), v: a * (d - e) };
    }
    return { z: D, v: 0 };
}

/** The closed forms of design §3.2 for a held-slope arc before its contact, with Math.* (the engine: sinCos). */
function closedForm(arc: SwingArc, t: number) {
    const p = phases(t, arc.arcStart, arc.window);
    // P2b.2b.2c.2d: each window is the minimum-jerk pulse of the box's mean rate, s = τ/W: ω = ω₀ + α·W·(3s² − 2s³),
    // θ gains α·W²·(s³ − s⁴/2) (was the box, ω₀ + α·τ and ½·α·τ²). The held slope (gate round 5 ruling) starts from
    // the pulse's α = 0: x = u/W, ω = ω_e·(1 − 3x² + 2x³) (was plus α₀·W·(x − 9x²/2 + 6x³ − 5x⁴/2)).
    const W = arc.window;
    const s = p.into / W;
    const omegaEnd = arc.omega0 + arc.alpha * W;
    const u = Math.min(p.after, W);
    const x = u / W;
    const omega =
        p.after > 0 ? omegaEnd * (1 - 3 * x ** 2 + 2 * x ** 3) : arc.omega0 + arc.alpha * W * (3 * s ** 2 - 2 * s ** 3);
    const held = W * omegaEnd * (x - x ** 3 + 0.5 * x ** 4);
    const theta = arc.theta0 + arc.omega0 * (p.before + p.into) + arc.alpha * W * W * (s ** 3 - 0.5 * s ** 4) + held;
    const h = phases(t, arc.handStart, arc.handWindow);
    const Wh = arc.handWindow;
    const sh = h.into / Wh;
    const A = arc.pivotAcceleration;
    // P2b.2b.2c.2d: the hands' pulse likewise (was V₀ + A·τ and ½·A·τ²).
    const V = add(arc.pivotVelocity, scale(A, Wh * (3 * sh ** 2 - 2 * sh ** 3)));
    const dip = dipAt(arc, t);
    const P = add(
        add(add(arc.pivot, scale(arc.pivotVelocity, h.before + h.into)), scale(A, Wh * Wh * (sh ** 3 - 0.5 * sh ** 4))),
        add(scale(add(arc.pivotVelocity, scale(A, Wh)), h.after), vec3(0, 0, -dip.z)),
    );
    const radial = sub(scale(arc.aim, Math.sin(theta)), vec3(0, 0, Math.cos(theta)));
    const tangent = add(scale(arc.aim, Math.cos(theta)), vec3(0, 0, Math.sin(theta)));
    return {
        theta,
        omega,
        socket: add(P, scale(radial, arc.radius)),
        socketVelocity: add(add(V, vec3(0, 0, -dip.v)), scale(tangent, arc.radius * omega)),
    };
}

/** The top hand's place on the path, P = socket + r·s, and its velocity: the pivot with the reach and the dip. */
function pivotOf(p: PathPoint, radius: number): { readonly P: Vec3; readonly V: Vec3 } {
    const top = scale(rotate(p.orientation, UP), radius);
    return { P: add(p.socket, top), V: add(p.socketVelocity, cross(p.angularVelocity, top)) };
}

describe("the swing path", () => {
    const track = prepare(TIMED);

    it("follows the closed forms before, during and after each window, the dip included", () => {
        for (const t of [0, 0.004, 0.009, 0.012, 0.018, 0.024, 0.045, 0.06, 0.08, 0.12]) {
            const p = pathAt(track, t);
            const c = closedForm(TIMED, t);
            expect(dist(p.socket, c.socket), `socket at ${t}`).toBeLessThan(1e-12);
            expect(dist(p.socketVelocity, c.socketVelocity), `velocity at ${t}`).toBeLessThan(1e-12);
            expect(dot(p.angularVelocity, N), `ω at ${t}`).toBeCloseTo(c.omega, 12);
        }
    });

    it("is continuous at every window's and the dip's boundaries", () => {
        const { arcStart, window, handStart, handWindow, dip } = TIMED;
        const edges = [
            arcStart,
            arcStart + window,
            arcStart + 2 * window,
            handStart,
            handStart + handWindow,
            dip.start,
            dip.start + dip.duration / 2,
            dip.start + dip.duration,
        ];
        for (const t of edges) {
            const before = pathAt(track, t);
            const after = pathAt(track, t + 1e-12);
            expect(dist(before.socket, after.socket), `socket at ${t}`).toBeLessThan(1e-11);
            expect(dist(before.socketVelocity, after.socketVelocity), `velocity at ${t}`).toBeLessThan(1e-9);
            expect(dist(before.angularVelocity, after.angularVelocity), `ω at ${t}`).toBeLessThan(1e-9);
        }
    });

    it("differentiates consistently away from the edges: velocity, acceleration and spin", () => {
        // Central differences straddling a window's or the dip's edge see the step in acceleration (pre-flight D3.1).
        const h = 1e-6;
        for (const t of [0.003, 0.013, 0.022, 0.045, 0.06, 0.08]) {
            const lo = pathAt(track, t - h);
            const mid = pathAt(track, t);
            const hi = pathAt(track, t + h);
            expect(dist(scale(sub(hi.socket, lo.socket), 1 / (2 * h)), mid.socketVelocity)).toBeLessThan(1e-6);
            expect(
                dist(scale(sub(hi.socketVelocity, lo.socketVelocity), 1 / (2 * h)), mid.socketAcceleration),
            ).toBeLessThan(1e-4);
            // hi ⊗ conj(lo) turns by 2h·|ω| about ω: its vector part is sin(h·|ω|)·ω̂ ≈ h·ω.
            const turn = multiply(hi.orientation, conj(lo.orientation));
            const spin = scale(vec3(turn.x, turn.y, turn.z), Math.sign(turn.w) / h);
            expect(dist(spin, mid.angularVelocity)).toBeLessThan(1e-6);
            const rate = (dot(hi.angularVelocity, N) - dot(lo.angularVelocity, N)) / (2 * h);
            expect(mid.pendulumAcceleration).toBeCloseTo(rate, 6);
        }
    });

    it("reports the dip's part of the pivot's acceleration and the pendulum's α", () => {
        const a = (4 * TIMED.dip.depth) / (TIMED.dip.duration * TIMED.dip.duration);
        expect(pathAt(track, 0.004).dipAcceleration.z).toBe(0);
        expect(pathAt(track, 0.009).dipAcceleration.z).toBeCloseTo(-a, 9);
        expect(pathAt(track, 0.018).dipAcceleration.z).toBeCloseTo(a, 9);
        expect(pathAt(track, 0.009).pendulumAcceleration).toBe(0);
        // P2b.2b.2c.2d: the minimum-jerk pulse's α = 6·α·s(1 − s) at s = 2 ms/30 ms = 1/15 (was the box's α, 4).
        const s = 1 / 15;
        expect(pathAt(track, 0.012).pendulumAcceleration).toBeCloseTo(6 * TIMED.alpha * s * (1 - s), 12);
        // The held slope's α at x = u/W = 0.5: −6ω_e/W·x(1 − x) = −1.5·ω_e/W. P2b.2b.2c.2d: the hold starts from the
        // pulse's α = 0 (was −1.5·ω_e/W − α₀/4).
        const omegaEnd = TIMED.omega0 + TIMED.alpha * 0.03;
        expect(pathAt(track, 0.055).pendulumAcceleration).toBeCloseTo((-1.5 * omegaEnd) / 0.03, 9);
    });

    it("holds the head's tilt while the hands alone move: a straight line at a constant orientation", () => {
        const push = prepare({ ...ROLL, omega0: 0, alpha: 0 });
        const start = pathAt(push, 0);
        for (const t of [0.01, 0.03, 0.08]) {
            const p = pathAt(push, t);
            expect(p.orientation).toEqual(start.orientation);
            const moved = sub(p.socket, start.socket);
            expect(length(cross(moved, AIM))).toBeLessThan(1e-12);
            expect(dot(moved, AIM)).toBeGreaterThan(0);
        }
    });

    it("dips the hands by its depth from rest to rest, then holds them there", () => {
        const flat = prepare({ ...TIMED, dip: NO_DIP });
        const { start, duration, depth } = TIMED.dip;
        const below = (t: number): number => pathAt(flat, t).socket.z - pathAt(track, t).socket.z;
        const sinking = (t: number): number => pathAt(flat, t).socketVelocity.z - pathAt(track, t).socketVelocity.z;
        expect(below(start)).toBe(0);
        expect(sinking(start)).toBe(0);
        for (const t of [start + duration, 0.05, 0.12]) {
            expect(below(t), `at ${t}`).toBeCloseTo(depth, 12);
            expect(sinking(t), `at ${t}`).toBeCloseTo(0, 12);
        }
    });

    it("brings a full check to rest at its window's end; a held slope holds it there", () => {
        const still = vec3(0, 0, 0);
        const checked = { ...ROLL, omega0: 3.5, pivotVelocity: still, pivotAcceleration: still, alpha: -3.5 / 0.03 };
        const carried = dot(pathAt(prepare(checked), ROLL.window).angularVelocity, N);
        expect(Math.abs(carried)).toBeLessThan(1e-12);
        // P2b.2b.2c.2d: gravity through the pulse (was swing mode at rest too, |ω| < 1e-12). A free slope's pendulum,
        // at θ₀ = −0.6 rad, gains gravity's share over the window, about W·sin 0.6/I_P·0.03 ≈ 0.19 rad/s (the hand
        // integration's); without gravity, the pivot still, the table's check brings it to rest to O(FREE_STEP).
        const swing = { ...checked, slopeHold: 0 };
        const track = prepare(swing);
        const w = dot(pathAt(track, ROLL.window).angularVelocity, N);
        expect(w).toBeCloseTo(integratePulse(track, 1e-7).omega, 4);
        expect(w).toBeGreaterThan(0.18);
        const weightless = prepareTrack(trackDrive(swing), TEST_HEAD, 0);
        expect(Math.abs(dot(pathAt(weightless, ROLL.window).angularVelocity, N))).toBeLessThan(1e-6);
        // A held slope starts from the pulse's α = 0 (P2b.2b.2c.2d design §3.1) and, ω_e being 0, stays at
        // rest; from its end, 0.06 s, the head is held where the check left it, the slope's net travel ω_e·W/2 being 0.
        const carry = prepare(checked);
        for (const t of [0.065, 0.12]) {
            expect(Math.abs(dot(pathAt(carry, t).angularVelocity, N)), `at ${t}`).toBeLessThan(1e-12);
        }
        expect(dist(pathAt(carry, ROLL.window).socket, pathAt(carry, 0.12).socket)).toBeLessThan(1e-12);
        expect(dist(pathAt(carry, 0.065).socket, pathAt(carry, 0.12).socket)).toBeLessThan(1e-12);
    });

    it("holds θ on a held slope after the second window", () => {
        const held = pathAt(track, TIMED.arcStart + 2 * TIMED.window).orientation;
        for (const t of [0.075, 0.1, 0.2]) {
            expect(pathAt(track, t).orientation, `at ${t}`).toEqual(held);
        }
    });

    it("plans the held slope with a continuous α and a finite jerk (gate round 5 ruling, 2026-10-12)", () => {
        // The held slope runs from the window's end, α the pulse's 0 (P2b.2b.2c.2d design §3.1), to rest one window W
        // later, α 0. At both seams α must not step, and across the pulse's end and the slope its rate of change stays
        // within |j| ≤ 6·|ω_e|/W² + 9·|α₀|/W (ω_e the rate at the window's end), which bounds both the slope's own jerk
        // and the pulse's, 6·|α₀|/W at its end. Both rolls: α₀ > 0 and a check, α₀ < 0.
        for (const arc of [TIMED, { ...TIMED, alpha: -(TIMED.omega0 / TIMED.window) }]) {
            const path = prepare(arc);
            const w = arc.window;
            const alpha = (t: number): number => pathAt(path, t).pendulumAcceleration;
            const omegaEnd = arc.omega0 + arc.alpha * w;
            const tw = arc.arcStart + w;
            for (const seam of [tw, tw + w]) {
                expect(Math.abs(alpha(seam + 1e-9) - alpha(seam - 1e-9)), `α at ${seam}, α₀ ${arc.alpha}`).toBeLessThan(
                    1e-4,
                );
            }
            // The slope keeps the old linear fall's travel: θ at its end is θ_e + ω_e·W/2, and the rate is rest there.
            const thetaEnd = pathAt(path, tw).theta;
            expect(pathAt(path, tw + w).theta, `θ at the slope's end, α₀ ${arc.alpha}`).toBeCloseTo(
                thetaEnd + (omegaEnd * w) / 2,
                12,
            );
            expect(Math.abs(dot(pathAt(path, tw + w).angularVelocity, N))).toBeLessThan(1e-12);
            const bound = (6 * Math.abs(omegaEnd)) / (w * w) + (9 * Math.abs(arc.alpha)) / w;
            const h = w / 1000;
            for (let t = tw - 10 * h; t < tw + w + 10 * h; t += h) {
                expect(Math.abs(alpha(t + h) - alpha(t)) / h, `jerk at ${t}, α₀ ${arc.alpha}`).toBeLessThan(
                    1.01 * bound,
                );
            }
        }
    });

    it("turns the face with the arc: the head's forward axis is the tangent to the socket's circle", () => {
        for (const t of [0, 0.02, 0.06]) {
            const forward = rotate(pathAt(track, t).orientation, vec3(1, 0, 0));
            const theta = closedForm(TIMED, t).theta;
            expect(dist(forward, add(scale(AIM, Math.cos(theta)), vec3(0, 0, Math.sin(theta))))).toBeLessThan(1e-12);
        }
    });

    it("orients the path by swingOrientation, so the swing model can place a head on it", () => {
        expect(pathAt(track, 0).orientation).toEqual(swingOrientation(AIM, TIMED.theta0));
    });

    it("turns body x to any aim", () => {
        for (const angle of [0, 2, Math.PI, -Math.PI / 2, 7]) {
            const aim = vec3(Math.cos(angle), Math.sin(angle), 0);
            expect(dist(rotate(aimRotation(aim), vec3(1, 0, 0)), aim), `aim ${angle}`).toBeLessThan(1e-15);
        }
    });

    it("tabulates a free pendulum wherever λ < 1", () => {
        expect(track.free).toBeNull();
        const free = prepare({ ...TIMED, slopeHold: 0 }).free;
        // P2b.2b.2c.2d: gravity through the pulse (was from the window's end, FREE_SPAN / FREE_STEP + 1 samples). From
        // the window's start: through the window with one sample to spare, then FREE_SPAN.
        expect(free?.tw).toBe(TIMED.arcStart);
        expect(free?.theta).toHaveLength(Math.ceil(TIMED.window / FREE_STEP) + Math.round(FREE_SPAN / FREE_STEP) + 2);
    });

    it("tabulates through the pulse only on request: the same path to the window's end, a throw past it", () => {
        const arc: SwingArc = { ...TIMED, slopeHold: 0 };
        const drive = trackDrive(arc, TEST_COUPLING, TEST_HANDS);
        const full = prepareTrack(drive, TEST_HEAD, STANDARD_GRAVITY);
        const bare = prepareTrack(drive, TEST_HEAD, STANDARD_GRAVITY, false);
        const [bareFree, fullFree] = [bare.free as FreePendulum, full.free as FreePendulum];
        expect(bareFree.theta).toHaveLength(Math.ceil(arc.window / FREE_STEP) + 2);
        expect(bareFree.theta).toEqual(fullFree.theta.slice(0, bareFree.theta.length));
        expect(bareFree.omega).toEqual(fullFree.omega.slice(0, bareFree.omega.length));
        expect({ ...bare, free: full.free }).toEqual(full);
        const tw = arc.arcStart + arc.window;
        for (const t of [-0.01, 0, arc.arcStart, 0.02, tw]) {
            expect(pathAt(bare, t), `t ${t}`).toEqual(pathAt(full, t));
        }
        expect(() => pathAt(bare, tw + 1e-6)).toThrow(
            /past the window's end, but prepareTrack tabulated it through the pulse/,
        );
        // P2b.2b.2c.3a: the hold on the track (was a throw: the hold lived on the free table and read it past the
        // window). A hold from the window's end reads the table only there, and holds θ past it without the table:
        // since engine 0.55.0 its rate eased to rest over HOLD_EASE, θ running on half the rate times the ease.
        const held = holdPendulum(bare, tw);
        const omega = (held.held as { readonly omega: number }).omega;
        expect(pathAt(held, tw + HOLD_EASE).theta).toBeCloseTo(pathAt(full, tw).theta + 0.5 * omega * HOLD_EASE, 12);
    });

    it("gives each grip its gains: firm, the top hand's γ_T and the bottom hand's g_B", () => {
        // A carry's swung body is the head with the hands' skin at the grips, its hand–arm chains replacing the arm
        // mass (P2b.2b.2b.2b gate round 3 ruling, 2026-10-11). P2b.2b.2c.3a: the swung body on every stroke (was a
        // swing arc's head and 0.8 kg arm mass, M = 1.8 kg): the swing arc's body is the carry's too, the head and
        // both hands' skin, M = 1 + 2·0.03 kg; the skin on the shaft's axis leaves I_z the head's.
        const hands: Hands = { ...ARMED, gripTension: 0.1, bottomGrip: 0.25 };
        const t = prepare({ ...TIMED, slopeHold: 0 }, hands);
        const carried = prepare(TIMED, hands);
        expect(carried.body).toEqual(carryBody(TEST_HEAD, hands.chain, TIMED.radius, hands.bottom));
        expect(carried.released).toEqual(carryBody(TEST_HEAD, hands.chain, TIMED.radius, null));
        expect(t.body).toEqual(carried.body);
        const rate = (2 * Math.PI) / TEST_COUPLING.period;
        const zeta = TEST_COUPLING.dampingRatio;
        const M = TEST_HEAD.mass + 2 * (hands.chain.palmSkinMass + hands.chain.fingerSkinMass);
        const Iz = TEST_HEAD.inertia.z;
        for (const [gains, g] of [
            [t.firm, 1],
            [t.top, 0.1],
            [t.bottom, 0.25],
        ] as const) {
            const k = g * M * rate * rate;
            const K = g * Iz * rate * rate;
            expect(gains.stiffness).toBeCloseTo(k, 9);
            expect(gains.damping).toBeCloseTo(2 * zeta * Math.sqrt(k * M), 9);
            expect(gains.twistStiffness).toBeCloseTo(K, 12);
            expect(gains.twistDamping).toBeCloseTo(2 * zeta * Math.sqrt(K * Iz), 12);
        }
    });
});

describe("the free pendulum", () => {
    const CENTRE = vec3(0, 0, 1);

    it("stays at the lowest point from rest under a still pivot", () => {
        const track = prepare(levelArc(CENTRE), ARMED);
        const start = pathAt(track, 0);
        for (const t of [0.02, 0.1, 0.24]) {
            const p = pathAt(track, t);
            expect(p.orientation).toEqual(start.orientation);
            expect(p.socket).toEqual(start.socket);
            expect(dot(p.angularVelocity, track.axis)).toBe(0);
        }
    });

    it("swings released from a small angle at √(m·g·ℓ_h/I_P) over 0.25 s", () => {
        const theta0 = 0.01;
        const arc = levelArc(CENTRE, { theta0 });
        const track = prepare(arc, ARMED);
        // P2b.2b.2c.3a: the swung body on every stroke (was swungBody, the head and ARMED's arm mass): the head and
        // both hands' skin (carryBody).
        const body = track.body;
        const lh = TEST_HEAD.socket.z + arc.radius;
        const d = lh - body.offset;
        const rate = Math.sqrt((TEST_HEAD.mass * STANDARD_GRAVITY * lh) / (body.inertia.y + body.mass * d * d));
        const tw = arc.arcStart + arc.window;
        let worst = 0;
        for (let k = 0; k <= 250; k++) {
            const t = tw + k * 1e-3;
            const p = pathAt(track, t);
            const forward = rotate(p.orientation, vec3(1, 0, 0));
            const theta = Math.atan2(forward.z, forward.x);
            // P2b.2b.2c.2d: gravity through the pulse (was released at the window's end, cos(Ω·(t − tw))): gravity
            // acts through the window, so the release is its start.
            worst = Math.max(worst, Math.abs(theta - theta0 * Math.cos(rate * (t - arc.arcStart))));
        }
        // Two known errors bound it: semi-implicit Euler's half-step phase lead, Ω·FREE_STEP/2 ≈ 8.6e-6 of θ₀, and the
        // small-angle solution's frequency shift, θ₀²/16 of Ω, ≈ 5.3e-6 of θ₀ over the 0.25 s sampled. They partly
        // cancel: drafting measured 2.2e-6 of θ₀ (6.4e-6 at θ₀ = 0.001, 1.3e-5 at 0.02).
        expect(worst).toBeLessThan(1.5e-5 * theta0);
    });

    it("holds θ and ω at the table's last sample beyond it", () => {
        const track = prepare(levelArc(CENTRE, { theta0: 0.3 }), ARMED);
        const free = track.free as FreePendulum;
        const end = free.tw + (free.theta.length - 1) * FREE_STEP;
        const late = pathAt(track, end + 0.01);
        const later = pathAt(track, end + 0.1);
        expect(later.orientation).toEqual(late.orientation);
        expect(later.angularVelocity).toEqual(late.angularVelocity);
        expect(dot(late.angularVelocity, track.axis)).toBeCloseTo(free.omega[free.omega.length - 1] as number, 15);
    });
});

describe("the hands' reach", () => {
    const CENTRE = vec3(0, 0, 1);
    const pivotAt = (track: PreparedTrack, t: number) => pivotOf(pathAt(track, t), track.arc.radius);

    it("pushes the pivot handReach along aim from contactAt on the hands' arc, at rest a push length further", () => {
        // P2b.2b.2c.3a: the reach forward is the push's (A2 item 8) (was the reach's ease to rest from t1 =
        // contactAt + 0.04 s, at rest from t_s = t1 + 0.02 s, the vertical speed 0.3 m/s running on): the plan's 2 m/s
        // along aim carries the hands 0.1 m by contactAt + 0.05 s. The path is the hands' arc, lowest halfway along
        // the push, so they are back at their height at contact there. P2b.2b.2c.3b.1 design §5 (was a stop at once
        // at the push's end; then P2b.2b.2c.3b.1 design §5's ease to rest over a further 0.1 m): shapes design §2, the
        // hands swing on from 2 m/s up the arc under gravity to their apex, and hold there.
        const arc = levelArc(CENTRE, { pivotVelocity: vec3(2, 0, 0.3), handReach: 0.1, contactAt: 0.01 });
        const track = prepare(arc);
        expect(track.reach).toBeNull();
        const push = track.push as Push;
        const from = pivotAt(track, arc.contactAt).P;
        const end = push.end as number;
        expect(end).toBeCloseTo(arc.contactAt + 0.05, 12);
        expect(handsApex(push) as number).toBeGreaterThan(end);
        const atEnd = pivotAt(track, end);
        expect(atEnd.P.x - from.x, "travel at the push's end").toBeCloseTo(0.1, 12);
        expect(atEnd.P.z - from.z, "height at the push's end").toBeCloseTo(0, 12);
        expect(atEnd.V.x, "along-aim speed at the push's end").toBeCloseTo(2, 9);
        const apex = handsApex(push) as number;
        for (const t of [apex, apex + 0.02, apex + 0.3]) {
            const p = pivotAt(track, t);
            expect(p.P.x - from.x, `travel at ${t}`).toBeCloseTo(apexTravel(track), 5);
            expect(p.P.z - from.z, `height at ${t}`).toBeGreaterThan(0);
            expect(p.V.x, `along-aim speed at ${t}`).toBeCloseTo(0, 12);
            expect(p.V.z, `vertical speed at ${t}`).toBeCloseTo(0, 12);
        }
        const before = pivotAt(track, arc.contactAt);
        const after = pivotAt(track, arc.contactAt + 1e-12);
        expect(dist(before.P, after.P), "position at contact").toBeLessThan(1e-11);
    });

    it("rests the along-aim motion from contactAt with a reach of 0", () => {
        const arc = levelArc(CENTRE, { pivotVelocity: vec3(2, 0, 0), handReach: 0, contactAt: 0.02 });
        const track = prepare(arc);
        const at = pivotAt(track, arc.contactAt).P;
        for (const t of [0.03, 0.1]) {
            expect(dist(pivotAt(track, t).P, at), `at ${t}`).toBeLessThan(1e-12);
        }
        expect(pivotAt(track, 0.01).V.x).toBe(2);
    });

    it("never ends the push, or starts its pendulum phase, if the plan does not travel that far within 0.5 s", () => {
        // P2b.2b.2c.3a: the reach forward is the push's (A2 item 8) (was the reach not binding below 0.8·handReach in
        // 0.5 s, and binding from t1 = 0.08/0.17 s above it): 0.15 m/s travels 0.075 m in 0.5 s, short of the
        // pendulum phase's 0.8·0.1 m, so neither is found and the hands run on along aim at the plan's pace; 0.17 m/s
        // reaches the pendulum phase at 0.08/0.17 s and falls short of the push's end.
        const slow = prepare(levelArc(CENTRE, { pivotVelocity: vec3(0.15, 0, 0), handReach: 0.1 }));
        const slowPush = slow.push as Push;
        expect([slowPush.end, slowPush.pendulum]).toEqual([null, null]);
        expect(pivotAt(slow, 0.2).V.x).toBe(0.15);
        const brisk = prepare(levelArc(CENTRE, { pivotVelocity: vec3(0.17, 0, 0), handReach: 0.1 }));
        const briskPush = brisk.push as Push;
        expect(briskPush.end).toBeNull();
        expect(briskPush.pendulum as number).toBeCloseTo(0.08 / 0.17, 12);
    });
});

describe("the hands' arc after contact (P2b.2b.2b.2b design §4.1)", () => {
    const AIM = vec3(1, 0, 0);
    /** A carry from contact at 2 m/s along aim, the hands arriving on a 1.5 m arc lowest halfway along a 0.3 m push. */
    const arrival = -0.15 / Math.sqrt(1.5 * 1.5 - 0.15 * 0.15);
    const ARC = levelArc(vec3(0, 0, 0.5), {
        slopeHold: 1,
        pivotVelocity: vec3(2, 0, 2 * arrival),
        handReach: 0.3,
        handArcRadius: 1.5,
        handArcLow: 0.5,
        pendulumAt: 0.8,
    });
    const track = prepareTrack(trackDrive(ARC), TEST_HEAD, STANDARD_GRAVITY);
    const push = track.push as Push;
    const start = handsAt(track, 0).position;

    it("has no reach on a held slope, and times the push and the pendulum phase along aim", () => {
        expect(track.reach).toBeNull();
        expect(push.end as number).toBeCloseTo(0.3 / 2, 12);
        expect(push.pendulum as number).toBeCloseTo(0.24 / 2, 12);
        expect(dot(sub(handsAt(track, push.end as number).position, start), AIM)).toBeCloseTo(0.3, 12);
    });

    it("descends at contact at asin(s_low/ρ_h), is lowest at s_low and back at contact height at its end", () => {
        // 1 ns after contact the hands are 2 nm along the arc, which has turned by 2e-9/(ρ_h·cos) ≈ 1.3e-9 rad.
        const v = handsAt(track, 1e-9).velocity;
        expect(Math.atan2(-v.z, v.x)).toBeCloseTo(Math.asin(0.15 / 1.5), 8);
        const low = handsAt(track, 0.15 / 2).position;
        expect(low.z - start.z).toBeCloseTo(-(1.5 - Math.sqrt(1.5 * 1.5 - 0.15 * 0.15)), 12);
        for (const t of [0.02, 0.05, 0.1, 0.13]) {
            expect(handsAt(track, t).position.z).toBeGreaterThanOrEqual(low.z);
        }
        expect(handsAt(track, push.end as number).position.z).toBeCloseTo(start.z, 12);
    });

    it("swings the intended path on up the arc past its end to the pendulum's apex, and holds it there", () => {
        // Shapes design §2 (was a stop at once at the push length, then P2b.2b.2c.3b.1 design §5's ease to rest at
        // end + 0.3 s, 0.6 m along aim): from 2 m/s up the arc under gravity, to rest at its apex.
        const apex = handsApex(push) as number;
        expect(apex).toBeGreaterThan(push.end as number);
        for (const t of [apex, apex + 0.1, apex + 0.5]) {
            const hands = handsAt(track, t);
            expect(hands.velocity).toEqual(vec3(0, 0, 0));
            expect(dot(sub(hands.position, start), AIM)).toBeCloseTo(apexTravel(track), 5);
        }
    });

    it("is continuous in position at contact, and in velocity for an arc that arrives on it", () => {
        const before = handsAt(track, -1e-9);
        const after = handsAt(track, 1e-9);
        expect(length(sub(before.position, after.position))).toBeLessThan(1e-8);
        expect(length(sub(before.velocity, after.velocity))).toBeLessThan(1e-6);
    });

    it("builds no push at length 0: the hands rest along aim from contact", () => {
        // Review focus 1. P2b.2b.2c.3a: a push of length 0 is none (A2 item 8) (was a push ending, and its pendulum
        // phase starting, at contact, the hands at rest there): the resting reach stops the plan's along-aim motion at
        // contact, and its descent off aim runs on.
        const none = prepareTrack(trackDrive({ ...ARC, handReach: 0 }), TEST_HEAD, STANDARD_GRAVITY);
        expect(none.push).toBeNull();
        expect(none.reach).not.toBeNull();
        const hands = handsAt(none, 0.1);
        expect(dot(hands.velocity, AIM)).toBe(0);
        expect(dot(sub(hands.position, start), AIM)).toBeCloseTo(0, 15);
        expect(Number.isFinite(hands.position.z)).toBe(true);
    });

    it("never starts the push's end or the pendulum phase for hands that never travel", () => {
        const idle = { ...ARC, pivotVelocity: vec3(0, 0, 0) };
        const never = prepareTrack(trackDrive(idle), TEST_HEAD, STANDARD_GRAVITY).push as Push;
        expect([never.end, never.pendulum]).toEqual([null, null]);
    });

    it("builds the same push whatever the slope's hold, and no reach", () => {
        // P2b.2b.2c.3a: a push wherever handReach > 0 (A2 item 8) (was a swing arc's reach and no push). The push
        // reads only the planned pivot, which the slope's hold does not move.
        const swing = prepareTrack(trackDrive({ ...ARC, slopeHold: 0 }), TEST_HEAD, STANDARD_GRAVITY);
        expect(swing.push).toEqual(push);
        expect(swing.reach).toBeNull();
    });

    // Contact moved to 0.03 s so that the hands' window [0.01, 0.02] lies wholly before it, where the planned pivot is
    // read directly (the push starts at contact); the pendulum's window is [0, 0.01].
    const carryArc: SwingArc = {
        ...ARC,
        alpha: 40,
        pivotAcceleration: vec3(0, 3, 0),
        contactAt: 0.03,
        handStart: 0.03 - 2 * ARC.window,
    };

    describe("the smooth pulse (P2b.2b.2c.2d design §3.1)", () => {
        const T = carryArc.window;
        const at = (track: PreparedTrack, s: number) => pathAt(track, carryArc.arcStart + s * T);
        it("keeps the box's change over the window, the pulse's mean rate", () => {
            const track = prepareTrack(trackDrive(carryArc), TEST_HEAD, 0);
            const w = (s: number) => dot(at(track, s).angularVelocity, track.axis);
            expect(w(1) - w(0)).toBeCloseTo(carryArc.alpha * T, 12);
            expect(track.thetaEnd).toBe(track.thetaArc + track.omegaArc * T + 0.5 * carryArc.alpha * T * T);
        });
        it("starts and ends at zero acceleration, peaking at 1.5 times the mean", () => {
            const track = prepareTrack(trackDrive(carryArc), TEST_HEAD, 0);
            expect(at(track, 1e-9).pendulumAcceleration).toBeCloseTo(0, 6);
            expect(at(track, 1).pendulumAcceleration).toBeCloseTo(0, 9);
            expect(at(track, 0.5).pendulumAcceleration).toBeCloseTo(1.5 * carryArc.alpha, 9);
        });
        it("has the jerk ±6·Δω/T² at the window's ends", () => {
            // dα/dτ = 6·mean/T·(1 − 2s): a finite difference over 1e-7 s at each end.
            const track = prepareTrack(trackDrive(carryArc), TEST_HEAD, 0);
            const h = 1e-7 / T;
            const jerk = (s: number) =>
                (at(track, s + h).pendulumAcceleration - at(track, s).pendulumAcceleration) / 1e-7;
            expect(jerk(0)).toBeCloseTo((6 * carryArc.alpha) / T, 0);
            expect(jerk(1 - h)).toBeCloseTo((-6 * carryArc.alpha) / T, 0);
        });
        it("shapes the hands' push the same way", () => {
            // A quarter into the window the box has given A·T/4; the minimum-jerk profile A·T·(3/16 − 2/64) =
            // 0.15625·A·T.
            const track = prepareTrack(trackDrive(carryArc), TEST_HEAD, 0);
            const v = (t: number) => handsAt(track, t).velocity;
            const gained = sub(v(carryArc.handStart + T / 4), v(carryArc.handStart));
            expect(length(gained)).toBeCloseTo(0.15625 * length(carryArc.pivotAcceleration) * T, 12);
        });
        it("starts the held slope's hold from rest acceleration, continuous at the window's end", () => {
            // 1 ps on: the hold's own jerk, −6·ω_e/W² ≈ −2.4e4 rad/s³ here, moves α by only ~2.4e-8 rad/s², where a
            // hold begun at the box's α₀ would step by the full 40 rad/s². 1 ns cannot work: that jerk alone moves α
            // by 2.4e-5 there, past toBeCloseTo(…, 6)'s 5e-7.
            const track = prepareTrack(trackDrive(carryArc), TEST_HEAD, 0);
            const end = carryArc.arcStart + T;
            expect(pathAt(track, end + 1e-12).pendulumAcceleration).toBeCloseTo(
                pathAt(track, end).pendulumAcceleration,
                6,
            );
        });
        it("runs the hold over holdWindow when given, the window otherwise", () => {
            // The hold's ω = ω_e·(1 − 3x² + 2x³), x = u/W: at u = T, rest for W = T, half of ω_e for W = 2T, and at
            // u = 2T rest for W = 2T.
            const end = carryArc.arcStart + T;
            const rate = (arc: SwingArc, t: number) => {
                const track = prepareTrack(trackDrive(arc), TEST_HEAD, 0);
                return [dot(pathAt(track, t).angularVelocity, track.axis), track.omegaEnd] as const;
            };
            const [plain] = rate(carryArc, end + T);
            expect(Math.abs(plain)).toBeLessThan(1e-12);
            const long: SwingArc = { ...carryArc, holdWindow: 2 * T };
            const [half, omegaEnd] = rate(long, end + T);
            expect(half).toBeCloseTo(0.5 * omegaEnd, 12);
            const [rest] = rate(long, end + 2 * T);
            expect(Math.abs(rest)).toBeLessThan(1e-12);
        });
    });

    describe("gravity through the pulse (P2b.2b.2c.2d design §3.1)", () => {
        // The carry's arc on a free slope with no reach, released at θ₀ = −0.6 rad so that gravity's share over the
        // window (about 6 rad/s², 0.06 rad/s of ω) is far past the tolerances below, and with the hands' pulse along
        // aim over the pendulum's window, so that the pivot's inertial term acts within it too.
        const swingArc: SwingArc = {
            ...carryArc,
            slopeHold: 0,
            handReach: 0,
            theta0: -0.6,
            handStart: 0,
            pivotAcceleration: vec3(3, 0, 0),
        };
        const WORLD = defaultWorld();

        it("adds gravity's share to the pulse on a free slope, against a hand integration", () => {
            // RK4 at 1e-7 s of θ̈ = (−W·sin θ − M·d·(A·t̂))/I_P + 6·alpha·s(1 − s) over the window, from thetaArc and
            // omegaArc; the table's semi-implicit Euler at FREE_STEP agrees to O(FREE_STEP).
            const track = prepareTrack(trackDrive(swingArc), TEST_HEAD, STANDARD_GRAVITY);
            const hand = integratePulse(track, 1e-7);
            expect(track.omegaEnd).toBeCloseTo(hand.omega, 4);
            expect(track.thetaEnd).toBeCloseTo(hand.theta, 6);
        });
        it("drops the player's effort from an early pulse's start, never gravity", () => {
            // A brake begun 10 ms before contact at intensity 0 on the GC stop (no dip, so the dip's coupling leaves
            // the case alone): before the pulse the downswing table, from it the free pendulum plus the pulse; θ is
            // continuous at arcStart.
            const early = { arc: -0.01, hands: 0, dip: 0 };
            const c = buildContact(canonicalSetup("stop-gc", { stroke: { timing: early } }), WORLD);
            const track = prepareTrack(c.drive as TrackDrive, c.head, WORLD.gravity);
            const { arcStart } = track.arc;
            // θ moves by ω·1 ns ≈ 3.6e-9 rad there, so a bare equality at precision 9 cannot hold; against the
            // first-order prediction a seam's jump past 5e-10 rad still shows.
            const p = pathAt(track, arcStart);
            const w = dot(p.angularVelocity, track.axis);
            expect(pathAt(track, arcStart + 1e-9).theta).toBeCloseTo(p.theta + 1e-9 * w, 9);
            expect(track.free?.tw).toBe(arcStart);
        });
        it.each(["single-ball", "drive"] as const)("starts a push early from the %s's still hands", (type) => {
            // The downswing leaves the hands still, so it has no slope for the pulse: it takes the push's arc's.
            const setup = canonicalSetup(type, {
                stroke: { drive: 1, handReach: 0.2, timing: { arc: 0, hands: -0.01, dip: 0 } },
                drive: { handGain: 0.1 },
            });
            const c = buildContact(setup, WORLD);
            const track = prepareTrack(c.drive as TrackDrive, c.head, WORLD.gravity);
            const at = track.arc.contactAt;
            const [before, after] = [handsAt(track, at - 1e-9), handsAt(track, at + 1e-9)];
            expect(dot(before.velocity, track.arc.aim)).toBeGreaterThan(0.01);
            expect(before.velocity.z).toBeLessThan(0);
            expect(dist(after.velocity, before.velocity)).toBeLessThan(1e-6);
            expect(dist(after.position, before.position)).toBeLessThan(1e-8);
        });
        it("is continuous in θ, ω and the socket at the window's end", () => {
            const track = prepareTrack(trackDrive(swingArc), TEST_HEAD, STANDARD_GRAVITY);
            const end = swingArc.arcStart + swingArc.window;
            const [a, b] = [pathAt(track, end - 1e-9), pathAt(track, end + 1e-9)];
            expect(b.theta).toBeCloseTo(a.theta, 8);
            expect(dot(b.angularVelocity, track.axis)).toBeCloseTo(dot(a.angularVelocity, track.axis), 6);
            expect(length(sub(b.socket, a.socket))).toBeLessThan(1e-8);
        });
        it("leaves the hold's window as the pulse alone", () => {
            const g = prepareTrack(trackDrive({ ...ARC, alpha: 5 }), TEST_HEAD, STANDARD_GRAVITY);
            const z = prepareTrack(trackDrive({ ...ARC, alpha: 5 }), TEST_HEAD, 0);
            expect(g.thetaEnd).toBe(z.thetaEnd);
        });
    });
});

describe("a head on the path", () => {
    const track = prepare(TIMED);

    it("has its socket on the path", () => {
        for (const t of [0, 0.02, 0.06]) {
            const head = headOnPath(track, TEST_HEAD, t);
            expect(dist(socketAt(head, TEST_HEAD), pathAt(track, t).socket)).toBeLessThan(1e-14);
        }
    });

    it("moves with the path's rigid motion: its velocity is its position's derivative", () => {
        const h = 1e-6;
        for (const t of [0.013, 0.06]) {
            const lo = headOnPath(track, TEST_HEAD, t - h);
            const hi = headOnPath(track, TEST_HEAD, t + h);
            const mid = headOnPath(track, TEST_HEAD, t);
            expect(dist(scale(sub(hi.position, lo.position), 1 / (2 * h)), mid.velocity)).toBeLessThan(1e-6);
            expect(mid.angularVelocity).toEqual(pathAt(track, t).angularVelocity);
        }
    });

    it("is inside a check only through a window with α < 0", () => {
        const check = prepare({ ...TIMED, alpha: -4 });
        expect([0.005, 0.01, 0.025, 0.04, 0.045].map((t) => inCheck(check, t))).toEqual([
            false,
            true,
            true,
            true,
            false,
        ]);
        expect(inCheck(track, 0.025)).toBe(false);
    });
});

describe("the swung body", () => {
    it("is the head with no arm mass", () => {
        expect(swungBody(TEST_HEAD, TEST_HANDS, 0.8)).toEqual({ mass: 1, inertia: TEST_HEAD.inertia, offset: 0 });
    });

    it("puts the arm mass at the top grip: δ and I' by the parallel-axis theorem", () => {
        const body = swungBody(TEST_HEAD, ARMED, 0.8);
        // The top grip is ρ + r = 0.832 m above the head's centre.
        const delta = (0.8 * 0.832) / 1.8;
        const extra = 1 * delta * delta + 0.8 * (0.832 - delta) * (0.832 - delta);
        expect(body.mass).toBe(1.8);
        expect(body.offset).toBeCloseTo(delta, 15);
        expect(body.inertia.x).toBeCloseTo(TEST_HEAD.inertia.x + extra, 15);
        expect(body.inertia.y).toBeCloseTo(TEST_HEAD.inertia.y + extra, 15);
        expect(body.inertia.z).toBe(TEST_HEAD.inertia.z);
    });
});

describe("the effective mass at the face centre", () => {
    it("is the head's mass with no arm mass, along the head's axis", () => {
        const body = swungBody(TEST_HEAD, TEST_HANDS, 0.8);
        expect(effectiveMass(body, TEST_HEAD, IDENTITY, vec3(1, 0, 0))).toBe(1);
        const q = swingOrientation(AIM, 0.3);
        expect(effectiveMass(body, TEST_HEAD, q, rotate(q, vec3(1, 0, 0)))).toBeCloseTo(1, 12);
    });

    it("matches a hand computation with the arm mass: 1/(1/M + δ²/I'_y) along aim, level", () => {
        // ρ + r = 0.832 m; I_y = m·(3ρ² + L²)/12 = 0.055972/12 kg·m².
        const delta = (0.8 * 0.832) / 1.8;
        const Iy = 0.055972 / 12 + delta * delta + 0.8 * (0.832 - delta) * (0.832 - delta);
        const expected = 1 / (1 / 1.8 + (delta * delta) / Iy);
        const body = swungBody(TEST_HEAD, ARMED, 0.8);
        expect(effectiveMass(body, TEST_HEAD, IDENTITY, vec3(1, 0, 0))).toBeCloseTo(expected, 12);
        expect(expected).toBeCloseTo(1.00668, 5);
    });
});

/**
 * A tabulated downswing of constant α from rest at θ_top to θ_c over T (s): θ = θ_top + ½·α·τ², τ from the release
 * −T, tabulated every FREE_STEP with its last sample at contact. The hands end at `pivot`, from `pivot` − across −
 * drop.
 */
function uniformDownswing(
    thetaTop: number,
    thetaC: number,
    T: number,
    pivot: Vec3,
    across: Vec3 = vec3(0, 0, 0),
    drop: Vec3 = vec3(0, 0, 0),
): Downswing {
    const alpha = (2 * (thetaC - thetaTop)) / (T * T);
    const theta: number[] = [];
    const omega: number[] = [];
    const accel: number[] = [];
    for (let k = 0; k * FREE_STEP < T; k++) {
        const tau = k * FREE_STEP;
        theta.push(thetaTop + 0.5 * alpha * tau * tau);
        omega.push(alpha * tau);
        accel.push(alpha);
    }
    theta.push(thetaC);
    omega.push(alpha * T);
    accel.push(alpha);
    return {
        release: -T,
        thetaTop,
        span: thetaC - thetaTop,
        handsTop: sub(sub(pivot, across), drop),
        across,
        drop,
        tangent: vec3(0, 0, 0),
        tempo: null,
        theta,
        omega,
        alpha: accel,
    };
}

/** Lead (s), the downswing's length T (s) and its angles: the head swung through 0.6 rad onto a level contact. */
const LEAD = 0.02;
const FALL = 0.05;
const TOP = -0.6;
const CONTACT = 0;
const OMEGA_C = (2 * (CONTACT - TOP)) / FALL;

/**
 * A level swing arc whose head reaches contact at LEAD on a uniform downswing, coasting on at ω₀ until windows at
 * LEAD, its hands moved by `across` and `drop` along it (and on at V_c = 2·across·ω₀/span after it).
 */
function downswingArc(o: Partial<SwingArc> = {}, across = vec3(0, 0, 0), drop = vec3(0, 0, 0)): SwingArc {
    const handsVelocity = scale(across, (2 * OMEGA_C) / (CONTACT - TOP));
    // levelArc's still pivot is where the hands arrive at contact.
    const base = levelArc(vec3(1, 2, 0.05), {
        theta0: CONTACT - OMEGA_C * LEAD,
        omega0: OMEGA_C,
        contactAt: LEAD,
        arcStart: LEAD,
        handStart: LEAD,
        ...o,
    });
    return {
        ...base,
        pivot: sub(base.pivot, scale(handsVelocity, LEAD)),
        pivotVelocity: handsVelocity,
        downswing: uniformDownswing(TOP, CONTACT, FALL, base.pivot, across, drop),
    };
}

describe("the downswing (P2b.2b.2a design §3.5)", () => {
    const radial = (theta: number) => sub(scale(vec3(1, 0, 0), Math.sin(theta)), scale(UP, Math.cos(theta)));
    const alpha = (2 * (CONTACT - TOP)) / (FALL * FALL);

    it("samples every FREE_STEP from the release, the last sample at contact", () => {
        const down = uniformDownswing(TOP, CONTACT, FALL, vec3(0, 0, 1));
        const n = downswingSamples(down);
        expect(n).toBe(down.theta.length);
        expect(downswingTime(down, 0)).toBe(-FALL);
        expect(downswingTime(down, 3)).toBeCloseTo(-FALL + 3 * FREE_STEP, 15);
        expect(downswingTime(down, n - 1)).toBe(0);
        expect(downswingTime(down, n - 2)).toBeLessThan(0);
    });

    it("drives the path before contact: θ, ω and α from the table, the socket on its circle", () => {
        const arc = downswingArc();
        const track = prepare(arc);
        for (const t of [0, 0.005, 0.0123, 0.019, 0.0199999]) {
            const tau = t - LEAD + FALL;
            const p = pathAt(track, t);
            const theta = TOP + 0.5 * alpha * tau * tau;
            expect(dot(p.angularVelocity, vec3(0, -1, 0)), `ω at ${t}`).toBeCloseTo(alpha * tau, 9);
            expect(p.pendulumAcceleration, `α at ${t}`).toBeCloseTo(alpha, 9);
            const pivot = (arc.downswing as Downswing).handsTop;
            expect(dist(p.socket, add(pivot, scale(radial(theta), arc.radius))), `socket at ${t}`).toBeLessThan(1e-8);
        }
    });

    it("holds the top at rest before the release", () => {
        const late = { contactAt: 0.08, theta0: CONTACT - OMEGA_C * 0.08, arcStart: 0.08, handStart: 0.08 };
        const arc = downswingArc(late);
        const p = pathAt(prepare(arc), 0);
        expect(length(p.angularVelocity)).toBe(0);
        expect(length(p.socketVelocity)).toBe(0);
        expect(p.pendulumAcceleration).toBe(0);
        expect(dist(p.socket, add((arc.downswing as Downswing).handsTop, scale(radial(TOP), arc.radius)))).toBeLessThan(
            1e-12,
        );
    });

    it("coasts on from contact exactly as an arc with no downswing", () => {
        const arc = downswingArc();
        const a = prepare(arc);
        const b = prepare({ ...arc, downswing: undefined });
        for (const t of [LEAD, LEAD + 0.005, LEAD + 0.04, LEAD + 0.3]) {
            expect(pathAt(a, t), `t ${t}`).toEqual(pathAt(b, t));
        }
    });

    it("is continuous at contact and where an early window starts", () => {
        const onTime = prepare(downswingArc());
        const early = prepare(downswingArc({ arcStart: 0.01, alpha: -50 }));
        for (const [track, t] of [
            [onTime, LEAD],
            [early, 0.01],
            [early, LEAD],
        ] as const) {
            const before = pathAt(track, t - 1e-12);
            const after = pathAt(track, t + 1e-12);
            expect(dist(before.socket, after.socket), `socket at ${t}`).toBeLessThan(1e-9);
            expect(dist(before.socketVelocity, after.socketVelocity), `velocity at ${t}`).toBeLessThan(1e-6);
        }
    });

    it("starts an early window from the downswing's state there", () => {
        const track = prepare(downswingArc({ arcStart: 0.01, alpha: -50 }));
        const tau = 0.01 - LEAD + FALL;
        expect(track.thetaArc).toBeCloseTo(TOP + 0.5 * alpha * tau * tau, 9);
        expect(track.omegaArc).toBeCloseTo(alpha * tau, 9);
        // P2b.2b.2c.2d: gravity through the pulse (was alpha·tau − 50·0.01, the pulse alone): the window's end adds
        // the free pendulum's share over it, as the hand integration has it.
        expect(track.omegaEnd).toBeCloseTo(integratePulse(track, 1e-7).omega, 4);
        expect(track.omegaEnd - (alpha * tau - 50 * 0.01)).toBeGreaterThan(0.01);
    });

    it("moves the hands with the pendulum on a free slope, arriving level at V_c = 2·across·ω₀/span", () => {
        const across = vec3(0.05, 0, 0);
        const drop = vec3(0, 0, -0.02);
        const arc = downswingArc({}, across, drop);
        const track = prepare(arc);
        const down = arc.downswing as Downswing;
        expect(dist(handsAt(track, LEAD - FALL).position, down.handsTop)).toBeLessThan(1e-12);
        const atContact = handsAt(track, LEAD - 1e-9);
        expect(dist(atContact.position, add(add(down.handsTop, across), drop))).toBeLessThan(1e-8);
        expect(Math.abs(atContact.velocity.z)).toBeLessThan(1e-6);
        expect(atContact.velocity.x).toBeCloseTo((2 * 0.05 * OMEGA_C) / (CONTACT - TOP), 6);
        // Halfway in σ the vertical part has fallen half its drop, at its fastest. The table's linear interpolation of
        // the quadratic θ errs by up to α·FREE_STEP²/8, 1.5e-9 rad.
        const swing = downswingAt(down, -FALL + FALL / Math.SQRT2);
        expect((swing.theta - TOP) / (CONTACT - TOP)).toBeCloseTo(0.5, 7);
        const half = downswingHands(down, -FALL + FALL / Math.SQRT2, swing);
        expect(half.P.z - down.handsTop.z).toBeCloseTo(-0.01, 9);
    });

    it("evaluates a held slope in closed form: σ = (t − t_r)/T_h, θ = θ_top + span·σ²", () => {
        const across = vec3(0.1, 0, 0);
        const drop = vec3(0, 0, -0.03);
        const down: Downswing = {
            release: -0.4,
            thetaTop: -0.5,
            span: 0.3,
            handsTop: vec3(1, 2, 1),
            across,
            drop,
            tangent: vec3(0, 0, 0),
            tempo: 0.4,
            theta: [],
            omega: [],
            alpha: [],
        };
        expect(downswingSamples(down)).toBe(Math.ceil(0.4 / FREE_STEP) + 1);
        for (const t of [-0.4, -0.3, -0.1, 0]) {
            const sigma = (t + 0.4) / 0.4;
            const swing = downswingAt(down, t);
            expect(swing.theta, `θ at ${t}`).toBeCloseTo(-0.5 + 0.3 * sigma * sigma, 14);
            expect(swing.omega, `ω at ${t}`).toBeCloseTo((2 * 0.3 * sigma) / 0.4, 14);
            const hands = downswingHands(down, t, swing);
            const rise = 3 * sigma ** 2 - 2 * sigma ** 3;
            const P = add(add(vec3(1, 2, 1), scale(across, sigma * sigma)), scale(drop, rise));
            expect(dist(hands.P, P), `P at ${t}`).toBeLessThan(1e-14);
        }
        expect(dist(downswingHands(down, 0, downswingAt(down, 0)).V, scale(across, 2 / 0.4))).toBeLessThan(1e-14);
    });

    it("gives the pendulum's constants as the free pendulum uses them", () => {
        const body = swungBody(TEST_HEAD, ARMED, 0.8);
        const p = pendulumOf(TEST_HEAD, body, 0.8, STANDARD_GRAVITY);
        const lh = TEST_HEAD.socket.z + 0.8;
        const d = lh - body.offset;
        expect(p).toEqual({
            weight: TEST_HEAD.mass * STANDARD_GRAVITY * lh,
            inertial: body.mass * d,
            inertia: body.inertia.y + body.mass * d * d,
        });
    });

    it("tabulates the free pendulum for the longest stroke: past contact at 0.15 s by 0.6 s, and to 1.15 s", () => {
        // The longest lead-in puts contact 0.15 s after t = 0. The table, which starts where the pendulum's window
        // does, must then reach at least 0.6 s past contact (t = 0.75 s) and, as FREE_SPAN's design bound has it, the
        // longest lead plus the 1 s follow-through cap from t = 0 (1.15 s).
        const lead = 0.15;
        const track = prepare(levelArc(vec3(1, 2, 0.05), { contactAt: lead }));
        const free = track.free as FreePendulum;
        const reaches = free.tw + (free.theta.length - 1) * FREE_STEP;
        expect(reaches).toBeGreaterThanOrEqual(lead + 0.6);
        expect(reaches).toBeGreaterThanOrEqual(lead + 1);
    });

    it.each(["table", "closed form"] as const)("starts an early hands window from the downswing, %s", (form) => {
        // An early window starts the hands' pulse from where the downswing has them: pivotHand and pivotVelocityHand
        // are the downswing's there, not P₀ + V₀·t and V₀. Engine 0.46.0 (the pass roll's early push, 2026-11-23; was
        // the line from the window's start): the pulse rides the downswing and its continuation past contact, tilted
        // onto the hands' slope at contact, so its end is that path's plus the pulse's, and the hands keep their
        // velocity through contact.
        const across = vec3(0.05, 0, 0);
        const drop = vec3(0, 0, -0.02);
        const early = 0.01;
        const base = downswingArc(
            { slopeHold: form === "table" ? 0 : 1, handStart: early, pivotAcceleration: vec3(5, 0, 0) },
            across,
            drop,
        );
        const swingDown = base.downswing as Downswing;
        const downswing: Downswing =
            form === "table"
                ? swingDown
                : {
                      ...swingDown,
                      release: -FALL,
                      span: CONTACT - TOP,
                      tempo: FALL,
                      theta: [],
                      omega: [],
                      alpha: [],
                  };
        const arc: SwingArc = { ...base, downswing };
        const track = prepare(arc);
        const u = early - LEAD;
        const expected = downswingHands(downswing, u, downswingAt(downswing, u));
        expect(dist(track.pivotHand, expected.P)).toBeLessThan(1e-12);
        expect(dist(track.pivotVelocityHand, expected.V)).toBeLessThan(1e-12);
        // The test discriminates: the downswing's hand velocity there is not the contact velocity V₀.
        expect(dist(track.pivotVelocityHand, arc.pivotVelocity)).toBeGreaterThan(1e-3);
        const wh = arc.handWindow;
        const end = early + wh;
        const path =
            end < LEAD
                ? downswingHands(downswing, end - LEAD, downswingAt(downswing, end - LEAD))
                : { P: add(arc.pivot, scale(arc.pivotVelocity, end)), V: arc.pivotVelocity };
        const v0 = arc.pivotVelocity;
        const k = v0.z / Math.hypot(v0.x, v0.y);
        const tilt = (v: Vec3): Vec3 => add(v, vec3(0, 0, k * dot(v, arc.aim)));
        const accel = arc.pivotAcceleration;
        expect(dist(track.pivotVelocityEnd, add(path.V, tilt(scale(accel, wh))))).toBeLessThan(1e-12);
        expect(dist(track.pivotEnd, add(path.P, tilt(scale(accel, 0.5 * wh * wh))))).toBeLessThan(1e-12);
        // Through contact the push's own path takes over, planned for a pulse along aim; this arc's pulse is across it,
        // so continuity there is the roll's test (buildContact.test.ts, the hands arriving on their arc).
        const before = handsAt(track, early - 1e-12);
        const after = handsAt(track, early + 1e-12);
        expect(dist(before.position, after.position), "position").toBeLessThan(1e-9);
        expect(dist(before.velocity, after.velocity), "velocity").toBeLessThan(1e-6);
    });

    it("rejects a malformed downswing", () => {
        const good = downswingArc();
        const down = good.downswing as Downswing;
        // P2b.2b.2c.3a: checked by representation, a tempo meaning the closed form (was: by a stroke field, the
        // messages "tabulated" and "closed-form").
        const n = down.theta.length;
        const progress = { sigma: [...down.theta], rate: [...down.omega], accel: [...down.alpha] };
        const bad: readonly [string, Downswing, RegExp][] = [
            ["a release at or after contact", { ...down, release: 0 }, /release must be negative/],
            [
                "a table of one sample",
                { ...down, theta: [0], omega: [0], alpha: [0] },
                /without a tempo must be tabulated/,
            ],
            ["a table that stops short of contact", { ...down, release: -1 }, /must end at contact/],
            ["a tempo with a table", { ...down, tempo: 0.05 }, /with a tempo must be closed-form/],
            [
                "a hands' progress shorter than the table",
                { ...down, handsProgress: { ...progress, rate: progress.rate.slice(1) } },
                new RegExp(`handsProgress\\.rate must have the table's ${n} samples`),
            ],
            [
                "a non-finite hands' progress",
                { ...down, handsProgress: { ...progress, sigma: [Number.NaN, ...progress.sigma.slice(1)] } },
                /handsProgress\.sigma\[0\] must be finite/,
            ],
        ];
        // The head is placed on the good arc: a malformed table must fail validation, not the placement.
        const placed = onArc(trackDrive(good));
        for (const [name, downswing, pattern] of bad) {
            const contact = { ...placed, drive: trackDrive({ ...good, downswing }) };
            expect(() => validateImpact(contact, {}, testWorld()), name).toThrow(pattern);
        }
        const carry: SwingArc = {
            ...good,
            slopeHold: 1,
            downswing: { ...down, tempo: 0.3, release: -0.2 },
        };
        const carried = { ...placed, drive: trackDrive(carry) };
        expect(() => validateImpact(carried, {}, testWorld())).toThrow(/with a tempo must be closed-form/);
    });

    it("bounds the table's last full step to within FREE_STEP before contact, with a rounding margin", () => {
        // Three samples, so last = release + FREE_STEP is controlled to ~1e-21 s. The turf error means validation
        // passed.
        const good = downswingArc();
        const down = good.downswing as Downswing;
        const placed = onArc(trackDrive(good));
        const flat = (v: number): number[] => [v, v, v];
        const cases: readonly [string, number, RegExp][] = [
            ["1e-18 s past contact", 1e-18 - FREE_STEP, /head penetrates the turf/],
            ["1e-18 s past a full step before it", 0 - 2 * FREE_STEP - 1e-18, /head penetrates the turf/],
            ["half a step past contact", 0 - FREE_STEP / 2, /must end at contact/],
            ["half a step past a full step before it", 0 - 2.5 * FREE_STEP, /must end at contact/],
        ];
        for (const [name, release, pattern] of cases) {
            const edge: Downswing = { ...down, release, theta: flat(TOP), omega: flat(0), alpha: flat(0) };
            const contact = { ...placed, drive: trackDrive({ ...good, downswing: edge }) };
            expect(() => validateImpact(contact, {}, testWorld()), name).toThrow(pattern);
        }
    });

    it("accepts a table whose last sample time rounds a hair past contact", () => {
        // release + (count − 2)·FREE_STEP is mathematically 0 but rounds to +3.5e-18 s for T = 0.03 s and 6002
        // samples. A plain `last < 0` test would reject a table that does end at contact, so the check allows a
        // relative margin.
        const good = downswingArc();
        const down = good.downswing as Downswing;
        const count = 6002;
        const fill = (v: number): number[] => Array.from({ length: count }, () => v);
        const hair: Downswing = { ...down, release: -0.03, theta: fill(TOP), omega: fill(0), alpha: fill(0) };
        const last = hair.release + (count - 2) * FREE_STEP;
        expect(last).toBeGreaterThan(0);
        expect(last).toBeLessThan(1e-15);
        const placed = onArc(trackDrive(good));
        const contact = { ...placed, drive: trackDrive({ ...good, downswing: hair }) };
        // These contacts are not placed to start a real impact, so validateImpact ends on its later turf check:
        // reaching it, as the good arc does, means the downswing passed.
        expect(() => validateImpact(contact, {}, testWorld())).toThrow(/head penetrates the turf/);
    });
});

describe("the slope after contact follows λ (P2b.2b.2c.3a design §4.1, decision 4)", () => {
    it("blends the free and held paths", () => {
        // TIMED's pendulum window ends at 40 ms. Past it the free pendulum and the held slope's hold each run on their
        // own; at λ = 0.5 the path's θ is their mean, the free table being tabulated whenever λ < 1.
        const at = (slopeHold: number) => prepare({ ...TIMED, slopeHold });
        const free = at(0);
        const blend = at(0.5);
        const held = at(1);
        const end = TIMED.arcStart + TIMED.window;
        for (const t of [end + 0.005, end + 0.02, end + 0.05]) {
            const expected = 0.5 * pathAt(free, t).theta + 0.5 * pathAt(held, t).theta;
            expect(Math.abs(pathAt(blend, t).theta - expected), `t ${t}`).toBeLessThanOrEqual(1e-12);
        }
        expect(held.free).toBeNull();
        expect(blend.free).not.toBeNull();
    });
});

describe("the swung body on every stroke (P2b.2b.2c.3a A2 item 4)", () => {
    it("holds a swing arc's mallet by both hands' skin, and by the top's alone once released", () => {
        // A2 item 4: the hand–arm chains hold every stroke, so a swing arc's body is the carry's, the arm mass gone.
        const arc: SwingArc = { ...TIMED, slopeHold: 0 };
        const track = prepare(arc, ARMED);
        expect(track.body).toEqual(carryBody(TEST_HEAD, ARMED.chain, arc.radius, ARMED.bottom));
        expect(track.released).toEqual(carryBody(TEST_HEAD, ARMED.chain, arc.radius, null));
    });

    it("holds a checked stroke on its held path at λ = 1", () => {
        // A2 item 7: the hold lives on the track, not on the free table, so a check on a fully held slope (which has
        // no table) holds its held path's θ from the window's end on.
        const track = prepare(levelArc(vec3(0, 0, 1), { slopeHold: 1, omega0: 3, alpha: -300 }));
        const from = track.arc.arcStart + track.arc.window;
        expect(() => holdPendulum(track, from)).not.toThrow();
        const held = holdPendulum(track, from);
        const theta = pathAt(track, from).theta;
        expect(pathAt(held, from + 0.01).theta).toBe(theta);
        expect(pathAt(held, from + 0.05).theta).toBe(theta);
    });

    it("holds a free table's pendulum, its rate eased to rest", () => {
        // At λ = 0 the hold starts from the table's θ and rate, as the free table's own hold did, and (engine 0.55.0)
        // eases the rate to rest over HOLD_EASE, so the path's pitch rate never steps: θ comes to rest half the rate
        // times the ease further on, and stays there.
        const track = prepare(levelArc(vec3(0, 0, 1), { slopeHold: 0, omega0: 3, alpha: -300 }));
        const from = track.arc.arcStart + track.arc.window;
        const held = holdPendulum(track, from);
        const start = pathAt(track, from);
        const omega = (held.held as { readonly omega: number }).omega;
        const rest = start.theta + 0.5 * omega * HOLD_EASE;
        expect(dot(pathAt(held, from).angularVelocity, track.axis)).toBeCloseTo(omega, 9);
        expect(pathAt(held, from + HOLD_EASE).theta).toBeCloseTo(rest, 12);
        expect(pathAt(held, from + 0.05).theta).toBeCloseTo(rest, 12);
        expect(dot(pathAt(held, from + 0.05).angularVelocity, track.axis)).toBe(0);
    });
});

describe("the hands' finish (shapes design §8, ruling 14)", () => {
    /** The hands' along-aim position (from the push's origin) and speed on `track` at t. */
    const along = (track: PreparedTrack, t: number): { readonly s: number; readonly v: number } => {
        const hands = handsAt(track, t);
        const { aim } = track.arc;
        return { s: dot(sub(hands.position, (track.push as Push).origin), aim), v: dot(hands.velocity, aim) };
    };

    /** The along-aim speed's left and right limits at t agree within 1e-9. */
    const continuousAt = (track: PreparedTrack, t: number): void => {
        expect(Math.abs(along(track, t - 1e-12).v - along(track, t).v)).toBeLessThan(1e-9);
    };

    it("the hands carry on up the arc past the push", () => {
        // Today's full roll (the push map's text book at its canonical power, as scripts/pathTrace.ts builds it).
        const lawn = openWorld(10);
        const { contact } = planStroke(
            mapSetup("full-roll", textBook("full-roll"), canonicalPower("full-roll", lawn)),
            lawn,
        );
        const track = prepareTrack(contact.drive as TrackDrive, contact.head, lawn.gravity);
        // Shapes design §2 (was P2b.2b.2c.3b.1 design §5's ease to rest 2·handReach along aim): to the pendulum's apex.
        const push = track.push as Push;
        const end = push.end as number;
        const rest = handsApex(push) as number;
        expect(push.finishSpeed).toBeGreaterThan(0);
        expect(Math.abs(along(track, rest).s - apexTravel(track))).toBeLessThan(1e-5);
        expect(Math.abs(along(track, end).v - push.finishSpeed)).toBeLessThan(1e-9);
        continuousAt(track, end);
        for (const t of [rest, rest + 0.1, rest + 0.5]) {
            expect(along(track, t).v, `at ${t}`).toBe(0);
        }
        let previous = handsAt(track, end).position.z;
        for (let i = 1; i <= 20; i++) {
            const z = handsAt(track, end + ((rest - end) * i) / 20).position.z;
            expect(z, `step ${i}`).toBeGreaterThan(previous);
            previous = z;
        }
    });

    it("starts the finish from the plan's pace and the advance's together (review focus 5)", () => {
        // An advance easing to rest at handReach on its own, the plan adding 0.5 m/s: the push's end comes before
        // the advance's, and the finish takes on the total pace there with no step.
        const arc = levelArc(vec3(0, 0, 1), {
            pivotVelocity: vec3(0.5, 0, 0),
            handReach: 0.1,
            advance: { start: 0, speed: 1, accel: 50 },
        });
        const track = prepareTrack(trackDrive(arc), TEST_HEAD, STANDARD_GRAVITY);
        const push = track.push as Push;
        const end = push.end as number;
        expect(push.advance).not.toBeNull();
        expect(push.finishSpeed).toBeGreaterThan(0.5);
        expect(Math.abs(along(track, end).v - push.finishSpeed)).toBeLessThan(1e-9);
        continuousAt(track, end);
        expect(Math.abs(along(track, handsApex(push) as number).s - apexTravel(track))).toBeLessThan(1e-5);
    });

    it("never starts a finish on a push that never reaches its length (review focus 2)", () => {
        // 0.15 m/s travels 0.075 m within REACH_SEARCH, short of the 0.1 m push: no end and no rest, and the hands
        // run on, finite, to the follow-through's cap.
        const track = prepare(levelArc(vec3(0, 0, 1), { pivotVelocity: vec3(0.15, 0, 0), handReach: 0.1 }));
        const push = track.push as Push;
        expect([push.end, handsApex(push), push.finishSpeed, push.finish]).toEqual([null, null, 0, null]);
        for (let t = 0; t <= FOLLOW_CAP; t += 0.05) {
            const hands = handsAt(track, t);
            const values = [hands.position, hands.velocity].flatMap((v) => [v.x, v.y, v.z]);
            expect(values.every(Number.isFinite), `at ${t}`).toBe(true);
        }
    });

    /** A level push of `handReach` at 2 m/s along aim on a 1.5 m arc, lowest halfway along it. */
    const pushed = (handReach: number, o: Partial<SwingArc> = {}): PreparedTrack =>
        prepare(levelArc(vec3(0, 0, 1), { pivotVelocity: vec3(2, 0, 0), handReach, handArcRadius: 1.5, ...o }));

    it("stops the top hand from the push's pace to rest over HAND_EASE (ruling 14)", () => {
        const track = pushed(0.3);
        const push = track.push as Push;
        const end = push.end as number;
        // Soft follow-through design §2.3 (was stretched by FINISH_REF_PACE/V, flat push amendment 3): at 2 m/s the stop
        // shrinks to V/FINISH_REF_PACE of HAND_EASE.
        const ease = easeOf(push);
        expect(ease).toBeCloseTo(HAND_EASE * 0.5, 12);
        expect(handsApex(push)).toBe(end + ease);
        let previous = along(track, end).v;
        for (let i = 1; i <= 20; i++) {
            const v = along(track, end + (ease * i) / 20).v;
            expect(v, `step ${i}`).toBeLessThanOrEqual(previous);
            previous = v;
        }
        expect(Math.abs(along(track, end + ease).s - apexTravel(track))).toBeLessThan(1e-12);
    });

    it("fails a finish that would carry the hands past the arc's quarter turn", () => {
        // Soft follow-through design §2.3 (was a 0.18 m arc, the stop stretched): 3 m/s eases over 75 ms and stops
        // 0.1125 m on, 0.1625 m past the low point, past a 0.15 m arc's quarter turn.
        expect(() => pushed(0.1, { pivotVelocity: vec3(3, 0, 0), handArcRadius: 0.15 })).toThrow(
            "past the top of the hands' arc",
        );
    });
});

describe("finishShare: the finish shrinks with pace (soft follow-through design §2.3)", () => {
    it("is 1 at and above FINISH_REF_PACE and V/FINISH_REF_PACE below it", () => {
        expect(finishShare(8)).toBe(1);
        expect(finishShare(4)).toBe(1);
        expect(finishShare(2)).toBe(0.5);
    });
    it("holds at the FINISH_SHARE_MIN floor for a very soft finish", () => {
        expect(FINISH_SHARE_MIN).toBe(0.25);
        expect(finishShare(0.5)).toBe(0.25);
        expect(finishShare(1e-5)).toBe(0.25);
    });
    it("stays 1 at rest", () => {
        expect(finishShare(0)).toBe(1);
    });
});
