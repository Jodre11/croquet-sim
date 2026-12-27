/**
 * The tracked drive's path (P2b.2b.1 design §3.1, §3.2), as two arcs. The pendulum: the mallet swings about the top
 * hand (the pivot) in a vertical plane, the shaft at arc angle θ. The hands' path through space: the pivot moves in
 * that plane, without a push rests along aim from contact, and dips. Before contact the path follows the downswing
 * when the arc has one (P2b.2b.2a design §3.5); otherwise each arc runs at its initial rate until its window. Through
 * its window each changes rate by its mean rate times the window, delivered as a minimum-jerk pulse that starts and
 * ends at zero acceleration (Flash and Hogan 1985; P2b.2b.2c.2d design §3.1). After its window the pendulum swings
 * freely, slows to a held slope, or blends the two by λ (P2b.2b.2c.3a design §4.1). The dip lowers the pivot from rest
 * to rest. With a push, after contact the pivot travels the hands' arc at the plan's pace plus any advance's and stops
 * at the push length (P2b.2b.2b.2b design §4.1; P2b.2b.2c.3a A2 item 8). On every stroke after contact the hands
 * flex to an intended path that starts from the actual grips (carryLoad; P2b.2b.2b.2b design §3, §4; P2b.2b.2c.3a A2
 * item 5), and with a push swing the mallet through the pendulum phase.
 * Through the push they also press along aim at the arm's push while the face is on the striker's ball (pushIntent;
 * primed push design, amendment 1, 2026-11-18). From the flex's start each hand and arm is Dong et al. 2013's x_h 5-DOF
 * hand–arm chain, its flex driving the chain's forearm (gate round 3 ruling, 2026-10-11). The
 * model's elements map to the engine's as: M0 the forearm, M1 the hand (palm–hand dorsum), M2 the fingers, each a
 * point mass (ArmChain); M3 and M4, the skin on the handle, rigid at the grip in the swung body (carryBody); K1, C1
 * `wrist` (M0–M1), K2, C2 `knuckle` (M1–M2), K3, C3 `palm` (M1–grip), K4, C4 `finger` (M2–grip); K0, C0 (M0 to the
 * body) the arm's flex.
 * Everything is continuous in position and velocity.
 *
 * Frames. n = aim × ẑ is the pitch axis: a positive rotation about it tilts aim upward. The head is rigid on the shaft,
 * its up axis s: at arc angle θ its orientation is rot(n, θ) ⊗ q_aim, q_aim turning body x to aim, and the socket's
 * target is P + r·(sin θ·aim − cos θ·ẑ). The head and the hands' skin on the handle move as one swung body (design
 * §3.3; carryBody); the downswing's plan keeps the arm mass at the top grip (swungBody). Exact operations only (sinCos
 * and atan2 from elementary.ts), like the rest of the engine.
 */
import { contactReference } from "../../reference/index";
import { atan2, exp, sinCos } from "../math/elementary";
import { headBallContact } from "./contacts";
import { ZERO, add, cross, dot, length, scale, sub, vec3, type Vec3 } from "../math/vec3";
import { flexForce, flexGains, gripGains } from "./flex";
import { liftAt, type Lowering } from "./lift";
import { multiply, rotate, rotateInverse, type Quaternion } from "./rigidBody";
import type {
    Coupling,
    Downswing,
    FlexLaw,
    HandChain,
    HandName,
    Hands,
    HeadState,
    MalletHead,
    SwingArc,
    TrackDrive,
} from "./types";

const UP = vec3(0, 0, 1);
const FORWARD = vec3(1, 0, 0);

/**
 * The hands' coupling, period (s) and damping ratio of a firm grip (design §3.4). Provisional, a user decision
 * (reference/contact.json); P2b.2b.2 fits it. The push's pitch hold has its own period, strikePeriod (strike pitch
 * hold design §2.1).
 */
export const HAND_COUPLING = {
    period: contactReference.handCouplingPeriod.value,
    dampingRatio: contactReference.handCouplingDampingRatio.value,
    strikePeriod: contactReference.strikePitchPeriod.value,
} as const;

/**
 * How much of the grip's couple the hands bring to bear through the strike (reference/contact.json strikeGripFactor; gap
 * register G2, "the hold's limit", and "The hands let the ball go"): the push's pitch hold may reach this many times its
 * share of that couple. Below 1 the grip gives, above it the grip firms. Provisional.
 */
export const STRIKE_GRIP_FACTOR = contactReference.strikeGripFactor.value;

/** The arm's flex (P2b.2b.2b.2b design §3.1, §3.2), reference/contact.json's measured arm values. */
export const ARM_FLEX: FlexLaw = {
    stiffness: contactReference.armStiffness.value,
    stiffnessPerForce: contactReference.armStiffnessPerForce.value,
    dampingRatio: contactReference.armDampingRatio.value,
    endpointMass: contactReference.armEndpointMass.value,
    hold: { stiffness: contactReference.armHoldStiffness.value, damping: contactReference.armHoldDamping.value },
};

/** F_pendulum (N, design §4.2): the bottom hand's largest push in the pendulum phase (reference/contact.json). */
export const PENDULUM_FORCE = contactReference.pendulumForce.value;

/** F_push (N, gate ruling 2026-10-11): the hands' press along aim while on the ball (reference/contact.json). */
export const PUSH_FORCE = contactReference.pushForce.value;

/** M_b (kg, push body design §2.5): the body behind the push (reference/contact.json, Walilko et al. 2005). */
export const PUSH_BODY_MASS = contactReference.pushBodyMass.value;

/** F_max (N, P2b.2b.2b.3 design §5): the hands' grip limit (reference/contact.json, Young et al. 2009). */
export const GRIP_LIMIT = contactReference.gripLimit.value;

/**
 * Each hand and arm on every stroke (gate round 3 ruling, 2026-10-11): Dong et al. 2013's x_h 5-DOF hand–arm model
 * (reference/contact.json), less its boundary to the body (K0, C0), whose place the arm's flex takes.
 */
export const HAND_CHAIN: HandChain = {
    forearmMass: contactReference.forearmMass.value,
    handMass: contactReference.handMass.value,
    fingerMass: contactReference.fingerMass.value,
    palmSkinMass: contactReference.palmSkinMass.value,
    fingerSkinMass: contactReference.fingerSkinMass.value,
    wristStiffness: contactReference.wristStiffness.value,
    wristDamping: contactReference.wristDamping.value,
    knuckleStiffness: contactReference.knuckleStiffness.value,
    knuckleDamping: contactReference.knuckleDamping.value,
    palmStiffness: contactReference.palmStiffness.value,
    palmDamping: contactReference.palmDamping.value,
    fingerStiffness: contactReference.fingerStiffness.value,
    fingerDamping: contactReference.fingerDamping.value,
};

/**
 * Step (s) of the free pendulum's table (design §3.2): the impact's own step, so the table resolves the swing as
 * finely as the integrator does. Numerical, not physical.
 */
export const FREE_STEP = 5e-6;

/**
 * Span (s) of the free pendulum's table past the pendulum's window (design §3.2). Numerical: a tracked stroke runs at
 * most MAX_LEAD (0.15 s, the longest lead-in) plus REACH_SEARCH (0.5 s, the latest push's end) plus FOLLOW_CAP (1 s,
 * the follow-through's cap after the push's end; P2b.2b.2c.3b.1 design §5) from t = 0, and the table runs through the
 * window first, so 1.7 s past it covers every stroke with a 50 ms guard
 * (P2b.2b.2a design §4.4). simulateImpact is public and accepts any contactAt or cap: beyond the table θ and ω hold.
 */
export const FREE_SPAN = 1.7;

/**
 * How long after contactAt (s) the push may take to travel its length or reach its pendulum phase before it is taken
 * never to (design §3.2). A modelling bound, not physical: past it the impact has long ended.
 */
const REACH_SEARCH = 0.5;

/** Bisections of REACH_SEARCH for the reach's start: numerical, enough to reach a double's resolution. */
const REACH_BISECTIONS = 80;

/**
 * The pace along aim (m/s) at the push's end below which the finish has no length: the hands are at their apex there
 * (shapes design §2). A numerical floor, not physical, for a zero pace seen through rounding only: an advance whose
 * own ease ends at handReach reaches it at rest only to rounding, the bisection's end landing where the ease's travel
 * rounds to handReach with a pace of order 1e-8 m/s. Every planned pace is far above it.
 */
const FINISH_REST_PACE = 1e-6;

/**
 * The squared size of aim − (aim·s)s (that is sin² of the angle between aim and the shaft axis s) at or below which the
 * bottom hand's forward e has no defined direction. Not physical: a shaft within ~1e-9 rad of the aim, numerical.
 */
const FORWARD_UNDEFINED = 1e-18;

/** The pitch axis n = aim × ẑ of a horizontal unit `aim`: a positive rotation about it tilts aim upward. */
export function pitchAxis(aim: Vec3): Vec3 {
    return vec3(aim.y, 0 - aim.x, 0);
}

/** The rotation about ẑ that turns body x to the horizontal unit vector `aim`. */
export function aimRotation(aim: Vec3): Quaternion {
    const [s, c] = sinCos(atan2(aim.y, aim.x) / 2);
    return { w: c, x: 0, y: 0, z: s };
}

/** The rotation by `theta` about the horizontal unit `axis`. */
function pitch(axis: Vec3, theta: number): Quaternion {
    const [s, c] = sinCos(theta / 2);
    return { w: c, x: axis.x * s, y: axis.y * s, z: 0 };
}

/**
 * The head's orientation on the path at arc angle `theta`: rot(n, θ) ⊗ q_aim. pathAt computes it the same way, so a
 * head the swing model places with it starts exactly on the path.
 */
export function swingOrientation(aim: Vec3, theta: number): Quaternion {
    return multiply(pitch(pitchAxis(aim), theta), aimRotation(aim));
}

/**
 * The swung body (design §3.3): the mallet (malletBody) and the arm mass at the top grip, one rigid
 * body. Its centre lies `offset` (δ, m) along the head's up axis (body z) from the head's centre; `inertia` is its
 * principal inertia about that centre, body frame.
 */
export interface SwungBody {
    readonly mass: number;
    readonly inertia: Vec3;
    readonly offset: number;
}

/**
 * The mallet as one rigid body (P2b.2b.2b.2c design §4.2): `head` and its shaft, a thin uniform rod of mass m_s and
 * length ℓ from the socket (0, 0, h_z) up body z. M = m + m_s, δ = m_s·(h_z + ℓ/2)/M along body z, and
 * I' = (I_x + e, I_y + e, I_z), e = m·δ² + m_s·((h_z + ℓ/2 − δ)² + ℓ²/12). With no shaft mass it is the head itself:
 * its mass, its inertia and offset 0, with no added zero terms.
 */
export function malletBody(head: MalletHead): SwungBody {
    const { mass: rod, length } = head.shaft;
    if (rod === 0) {
        return { mass: head.mass, inertia: head.inertia, offset: 0 };
    }
    const mass = head.mass + rod;
    const rise = head.socket.z + length / 2;
    const offset = (rod * rise) / mass;
    const extra = head.mass * offset * offset + rod * ((rise - offset) * (rise - offset) + (length * length) / 12);
    const I = head.inertia;
    return { mass, inertia: vec3(I.x + extra, I.y + extra, I.z), offset };
}

/**
 * `base` with point masses rigid on its up axis, each `mass` (kg) at `height` (m) above the head's centre: the
 * combined mass, centre and principal inertia by the parallel-axis rule.
 */
function withPoints(base: SwungBody, points: readonly { readonly mass: number; readonly height: number }[]): SwungBody {
    let mass = base.mass;
    let moment = base.mass * base.offset;
    for (const p of points) {
        mass += p.mass;
        moment += p.mass * p.height;
    }
    const offset = moment / mass;
    let extra = base.mass * (base.offset - offset) * (base.offset - offset);
    for (const p of points) {
        extra += p.mass * (p.height - offset) * (p.height - offset);
    }
    const I = base.inertia;
    return { mass, inertia: vec3(I.x + extra, I.y + extra, I.z), offset };
}

/**
 * The swung body of `head` with `hands`' arm mass m_a at the top grip, `radius` from the socket (design §3.3):
 * M = m + m_a, δ = m_a·(ρ + r)/M, and I' = (I_x + e, I_y + e, I_z) with e = m·δ² + m_a·(ρ + r − δ)², ρ the socket's
 * height above the head's centre. With no arm mass it is the head. Built on the mallet (malletBody) when the shaft has
 * mass (P2b.2b.2b.2c design §4.2); with none, on the head alone, with no added zero terms.
 */
export function swungBody(head: MalletHead, hands: Hands, radius: number): SwungBody {
    if (head.shaft.mass !== 0) {
        return withPoints(malletBody(head), [{ mass: hands.armMass, height: head.socket.z + radius }]);
    }
    const arm = hands.armMass;
    const mass = head.mass + arm;
    const grip = head.socket.z + radius;
    const offset = (arm * grip) / mass;
    const extra = head.mass * offset * offset + arm * (grip - offset) * (grip - offset);
    const I = head.inertia;
    return { mass, inertia: vec3(I.x + extra, I.y + extra, I.z), offset };
}

/**
 * The swung body (gate round 3 ruling, 2026-10-11; P2b.2b.2c.3a A2 item 4): `head` with each holding hand's skin on
 * the handle, M3 + M4 of `chain`, rigid at its grip: the top grip `radius` from the socket and, unless `bottom` is
 * null, the bottom grip `bottom` from it. M = m + Σ s, δ = Σ s·z/M and I' = (I_x + e, I_y + e, I_z),
 * e = m·δ² + Σ s·(z − δ)², z each grip's height above the head's centre. The skin's weight is the hand's to carry
 * (carryLoad), so the body has inertia from it and no weight. Built on the mallet (malletBody) when the shaft has mass
 * (P2b.2b.2b.2c design §4.2); with none, on the head alone, with no added zero terms.
 */
export function carryBody(head: MalletHead, chain: HandChain, radius: number, bottom: number | null): SwungBody {
    const skin = chain.palmSkinMass + chain.fingerSkinMass;
    const top = head.socket.z + radius;
    const low = bottom === null ? 0 : head.socket.z + bottom;
    const bottomSkin = bottom === null ? 0 : skin;
    if (head.shaft.mass !== 0) {
        const grips = [{ mass: skin, height: top }];
        return withPoints(malletBody(head), bottom === null ? grips : [...grips, { mass: skin, height: low }]);
    }
    const mass = head.mass + skin + bottomSkin;
    const offset = (skin * top + bottomSkin * low) / mass;
    const extra =
        head.mass * offset * offset +
        skin * (top - offset) * (top - offset) +
        bottomSkin * (low - offset) * (low - offset);
    const I = head.inertia;
    return { mass, inertia: vec3(I.x + extra, I.y + extra, I.z), offset };
}

/**
 * The swung body's effective mass (kg) at the face centre along the world unit `direction`, the head at `orientation`
 * (design §3.4): 1/(1/M + (r_f × u)·I'⁻¹·(r_f × u)), r_f = (L/2, 0, −δ) the face centre from the swung body's centre
 * and u the direction, both in the body frame.
 */
export function effectiveMass(body: SwungBody, head: MalletHead, orientation: Quaternion, direction: Vec3): number {
    const u = rotateInverse(orientation, direction);
    const k = cross(vec3(head.length / 2, 0, 0 - body.offset), u);
    const I = body.inertia;
    return 1 / (1 / body.mass + (k.x * k.x) / I.x + (k.y * k.y) / I.y + (k.z * k.z) / I.z);
}

/** One grip's gains (design §3.3), for a grip g. */
export interface HandGains {
    /** k(g) = g·M·(2π/T)² and c(g) = 2ζ·√(k(g)·M) (N/m, N·s/m). */
    readonly stiffness: number;
    readonly damping: number;
    /** About the shaft: K_s(g) = g·I_z·(2π/T)² and C_s(g) = 2ζ·√(K_s(g)·I_z) (N·m/rad, N·m·s/rad). */
    readonly twistStiffness: number;
    readonly twistDamping: number;
}

function handGains(coupling: Coupling, grip: number, body: SwungBody): HandGains {
    const rate = (2 * Math.PI) / coupling.period;
    const gain = grip * rate * rate;
    const stiffness = gain * body.mass;
    const Iz = body.inertia.z;
    const twistStiffness = gain * Iz;
    const twice = 2 * coupling.dampingRatio;
    return {
        stiffness,
        damping: twice * Math.sqrt(stiffness * body.mass),
        twistStiffness,
        twistDamping: twice * Math.sqrt(twistStiffness * Iz),
    };
}

/**
 * The grip's couple C = min(γ_T, g_B)·F_max·(r − b) (N·m; P2b.2b.2c.3a design §4.1, Amendments item 3): `hands`' grip
 * limit F_max (Young et al. 2009) across their spread r − b, the top grip `radius` from the socket. The firmness factor
 * min(γ_T, g_B) is a placeholder: the weaker hand bounds the couple.
 */
export function gripCouple(hands: Hands, radius: number): number {
    return Math.min(hands.gripTension, hands.bottomGrip) * hands.gripLimit * (radius - hands.bottom);
}

/**
 * A stop's hold's pitch gains about n (P2b.2b.2c.3a gate stage 2, the hold's pitch impedance), for a swung body of
 * pitch inertia `inertia` (kg·m²) about the top hand: K_p = I_P·(2π/T)² and C_p = 2ζ·√(K_p·I_P) (N·m/rad,
 * N·m·s/rad), the firm grip's period T and damping ratio ζ (HAND_COUPLING) applied to the pitch, as handGains applies
 * them to the twist.
 */
function holdPitchGains(coupling: Coupling, inertia: number): { readonly stiffness: number; readonly damping: number } {
    const rate = (2 * Math.PI) / coupling.period;
    const stiffness = inertia * rate * rate;
    return { stiffness, damping: 2 * coupling.dampingRatio * Math.sqrt(stiffness * inertia) };
}

/**
 * The hands' pitch hold about n (N·m; a stop's hold, and the push's from shapes plan Task 5): holdPitchGains' spring
 * on the pitch `error` (rad) and damper on the pitch rate's `lag` (rad/s), for pitch inertia `inertia` about the top
 * hand, held to ±`bound` (gripCouple).
 */
export function heldPitch(coupling: Coupling, inertia: number, error: number, lag: number, bound: number): number {
    const gains = holdPitchGains(coupling, inertia);
    return Math.max(0 - bound, Math.min(bound, gains.stiffness * error + gains.damping * lag));
}

/**
 * The hands' reach (design §3.2): the planned pivot until t1 (where it is at p1, with speed v1 along aim); then its
 * along-aim component decelerates at `decel` to rest at tStop and stays there. Without a push the reach rests from
 * contactAt (restingReach); a reach forward is the push's (P2b.2b.2c.3a A2 item 8).
 */
export interface Reach {
    readonly t1: number;
    readonly p1: Vec3;
    readonly v1: number;
    readonly decel: number;
    readonly tStop: number;
}

/**
 * The hands' advance along aim (P2b.2b.2c.1 design §6): a ramp from rest to V, a cruise at V, then an ease to rest at
 * handReach, on a level path. Times are in s from t = 0.
 */
export interface Advance {
    /** When the hands start from rest (s). */
    readonly start: number;
    /** V, the cruise speed: the head's planned speed along aim at contact (m/s). */
    readonly speed: number;
    /** a, the body's peak hand acceleration over the ramp (m/s²). */
    readonly accel: number;
    /** When the ramp reaches V, start + V/a (s). */
    readonly ramp: number;
    /** When the hands have travelled 0.8·handReach and start to ease (s). */
    readonly cruise: number;
    /** The ease's deceleration, V²/(0.4·handReach) (m/s²). */
    readonly decel: number;
    /** When the hands come to rest, handReach (m) along aim from where they started (s). */
    readonly end: number;
}

/**
 * The hands' push through (P2b.2b.2b.2b design §4.1, §4.2; P2b.2b.2c.3a A2 item 8), on every stroke with a handReach
 * above 0: from `start` (contactAt), the planned pivot at `origin`, the intended path travels along aim at the plan's
 * pace plus any `advance`'s on the hands' arc. It reaches pendulumAt·handReach at `pendulum` and the push length
 * handReach at `end`, where the finish begins (s from t = 0; null where the hands do not travel that far within
 * REACH_SEARCH): the hands carry on up the arc from `finishSpeed` as a point pendulum under gravity to their apex,
 * and hold there (`finish`; shapes design §2, superseding P2b.2b.2c.3b.1 design §5's ease to rest). `low` is s_low
 * (m), the arc's lowPoint else handArcLow·handReach, and `level` √(ρ_h² − s_low²) (m), the arc's centre's height above
 * the hands at contact.
 */
export interface Push {
    readonly start: number;
    readonly origin: Vec3;
    readonly end: number | null;
    readonly pendulum: number | null;
    readonly low: number;
    readonly level: number;
    /** The hands' advance (P2b.2b.2c.1 design §6), its travel added to the plan's; null without one. */
    readonly advance: Advance | null;
    /**
     * V (m/s): the planned pivot's pace along aim at `end`, the plan's and any advance's together (P2b.2b.2c.3b.1
     * design §5); 0 when `end` is null, and below FINISH_REST_PACE, rounding.
     */
    readonly finishSpeed: number;
    /** The hands' finish from `end` (shapes design §8, ruling 14); null exactly when `end` is null. */
    readonly finish: HandsFinish | null;
    /**
     * When the bottom hand starts to bring the shaft's turn to rest (s; shapes design §8, ruling 14): followThrough
     * after the top hand has stopped (the finish's apex); null exactly when `end` is null.
     */
    readonly release: number | null;
    /** When the turn is at rest and the hands hold the mallet (s): HAND_EASE after `release`; null with `end`. */
    readonly freed: number | null;
    /** The top hand's rise through the finish (flat push design §3.1); null where it is 0 throughout. */
    readonly rise: FinishRise | null;
}

/**
 * The top hand's rise through the finish (flat push design §3.1, the user's ruling of 2026-11-14): the head's lowest
 * point lies d(θ) = k·cosθ + a·|sinθ| + e below the top hand at pitch θ, k = r + h + b, so the top hand rises
 * R(θ) = d(min(θ, θ*)) − d(θ₀) from the finish's start, θ₀ its pitch there, and holds from d's peak θ* = −atan(a/k).
 */
export interface FinishRise {
    readonly k: number;
    readonly a: number;
    readonly e: number;
    readonly theta0: number;
    readonly peak: number;
}

/**
 * The head's lowest point below the top hand (m) at pitch θ, and its first and second derivatives in θ (flat push
 * design §3.1): d = k·cosθ + a·|sinθ| + e, the head square to the shaft, in the swing plane.
 */
export function headDepth(
    rise: Pick<FinishRise, "k" | "a" | "e">,
    theta: number,
): { d: number; d1: number; d2: number } {
    const [s, c] = sinCos(theta);
    const sign = theta < 0 ? -1 : 1;
    return {
        d: rise.k * c + rise.a * sign * s + rise.e,
        d1: -rise.k * s + rise.a * sign * c,
        d2: -rise.k * c - rise.a * sign * s,
    };
}

/**
 * The head's depth terms (flat push design §3.1) for `head` on a shaft gripped `radius` (m) from the socket: k = r + h + b,
 * a and e, h the face's half-height, a box's core half-length L/2 − e and half-height h_z − e with e its edge radius, a
 * cylinder's L/2 and ρ with e = 0.
 */
export function headDepthTerms(head: MalletHead, radius: number): Pick<FinishRise, "k" | "a" | "e"> {
    const { shape } = head;
    if (shape.kind === "cylinder") {
        return { k: radius + 2 * shape.radius, a: head.length / 2, e: 0 };
    }
    const e = shape.edgeRadius;
    return { k: radius + shape.halfHeight + (shape.halfHeight - e), a: head.length / 2 - e, e };
}

/**
 * The time (s) over which a hand eases (shapes design §8, ruling 14): the top hand's stop from the push's pace to
 * rest, and the bottom hand's let-go at the carry's end. An assumption until the envelope phase tunes it.
 */
export const HAND_EASE = 0.1;

/**
 * The finish's reference pace (m/s; flat push design §3.1): at or above it the hands ease over HAND_EASE and the carry
 * runs the shape's followThrough; below it both shrink by V/FINISH_REF_PACE, down to FINISH_SHARE_MIN (soft
 * follow-through design §2.3, superseding flat push amendment 3's stretch): a soft stroke has little follow-through
 * ("If you're not hitting the ball hard, you don't need to follow through or push through", the user, 2026-11-20). An
 * assumption: about the finish pace of the text-book full roll at power 1.0–1.1, where the rise was verified.
 */
export const FINISH_REF_PACE = 4;

/**
 * The shortest a soft finish shrinks to, as a share of HAND_EASE and followThrough (soft follow-through design §2.3):
 * a 25 ms ease and let-go at least, so the let-go ramp, which divides by its span and the span squared, never turns a
 * very soft finish's brake into an impulse. An assumption, as its value is.
 */
export const FINISH_SHARE_MIN = 0.25;

/**
 * The share of HAND_EASE and of followThrough a finish from pace V (m/s) takes (soft follow-through design §2.3):
 * max(FINISH_SHARE_MIN, min(1, V/FINISH_REF_PACE)); 1 at rest, where nothing moves and the timings stay as they were.
 */
export function finishShare(V: number): number {
    return V > 0 ? Math.max(FINISH_SHARE_MIN, Math.min(1, V / FINISH_REF_PACE)) : 1;
}

/**
 * The hands' finish (shapes design §8, ruling 14, superseding §2's point pendulum): the top hand stops pushing. From
 * the push's end `from` its pace along aim falls from `pace` (the push's finishSpeed, V) to rest on a minimum-jerk
 * ease over `ease` (HAND_EASE·finishShare(V), soft follow-through design §2.3), travelling V·ease/2 on the hands' arc,
 * and it holds from `apex`: `from` itself when V is 0.
 */
export interface HandsFinish {
    readonly from: number;
    readonly pace: number;
    readonly apex: number;
    readonly ease: number;
}

/** When `push`'s top hand has stopped and holds (s; shapes design §8, ruling 14); null when the push has no end. */
export function handsApex(push: Push): number | null {
    return push.finish?.apex ?? null;
}

/** A share of the bottom hand's brake and its first and second time derivatives (/s, /s²). */
export interface LetGo {
    readonly share: number;
    readonly rate: number;
    readonly accel: number;
}

/**
 * The share of the bottom hand's carry braked at time t (shapes design §8, rulings 13 and 14): 0 to the release,
 * then a minimum-jerk ramp, g = u³(10 − 15u + 6u²) with u the time's share from the release to `freed`, so the
 * shaft's turn comes to rest with θ, ω and α unbroken, and 1 from `freed`; with no release, 0 always.
 */
export function letGo(push: Push, t: number): LetGo {
    const { release, freed } = push;
    if (release === null || freed === null || t <= release) {
        return { share: 0, rate: 0, accel: 0 };
    }
    const span = freed - release;
    if (t >= freed) {
        return { share: 1, rate: 0, accel: 0 };
    }
    const u = (t - release) / span;
    const v = 1 - u;
    return {
        share: u * u * u * (10 + u * (6 * u - 15)),
        rate: (30 * u * u * v * v) / span,
        accel: (60 * u * v * (1 - 2 * u)) / (span * span),
    };
}

/**
 * The free pendulum from the pendulum's window's start (design §3.2; P2b.2b.2c.2d design §3.1): θ and ω
 * tabulated every FREE_STEP from `tw`, arcStart, of I_P·θ̈ = −W·sin θ − M·d·(A·t̂), plus the pulse's I_P·6·ᾱ·s(1 − s)
 * within the window, so that gravity acts through it. `weight` is W, m·g·ℓ_h with the shaft's term (pendulumOf; N·m),
 * `inertial` M·d (kg·m) and `inertia` I_P (kg·m²). `pulseOnly` marks a table that runs through the window only.
 */
export interface FreePendulum {
    readonly tw: number;
    readonly theta: readonly number[];
    readonly omega: readonly number[];
    readonly weight: number;
    readonly inertial: number;
    readonly inertia: number;
    readonly pulseOnly: boolean;
}

/**
 * A tracked drive prepared once (design §3.2, §3.3): each arc's state where its window begins and ends, the dip's
 * acceleration, the reach, the free pendulum, the swung body and the grips' gains. Immutable: a run's grip state lives
 * in the integrator.
 */
export interface PreparedTrack {
    readonly kind: "track";
    readonly arc: SwingArc;
    readonly coupling: Coupling;
    readonly hands: Hands;
    /** The pitch axis n. */
    readonly axis: Vec3;
    /** q_aim. */
    readonly base: Quaternion;
    /** θ and ω where the pendulum's window begins; θ and ω where it ends. */
    readonly thetaArc: number;
    readonly omegaArc: number;
    readonly thetaEnd: number;
    readonly omegaEnd: number;
    /** The planned pivot and its velocity where the hands' window begins; the pivot and its velocity where it ends. */
    readonly pivotHand: Vec3;
    readonly pivotVelocityHand: Vec3;
    readonly pivotEnd: Vec3;
    readonly pivotVelocityEnd: Vec3;
    /** The dip's acceleration, 4·depth/duration² (m/s²). */
    readonly dipAccel: number;
    /** The resting reach where there is no push (restingReach, a handReach of 0); null with a push. */
    readonly reach: Reach | null;
    /** The push (P2b.2b.2c.3a A2 item 8): non-null exactly where handReach > 0. */
    readonly push: Push | null;
    /** The free pendulum; null on a fully held slope (λ = 1), or where prepareTrack skipped it. */
    readonly free: FreePendulum | null;
    /**
     * The finish's free pendulum (shapes design §2): from the slope's release (releaseOf) on, the shaft swings free
     * about the top hand, its table seeded with the planned θ and ω there; null where nothing is released.
     */
    readonly finish: FreePendulum | null;
    /**
     * A stop's hold (holdPendulum): from `from` (s) the pendulum's rate eases from `omega` (rad/s) to rest over
     * HOLD_EASE, from θ `theta` (rad); null otherwise. It lives on the track, not the free table, so a check on a fully
     * held slope, which has no table, holds too (P2b.2b.2c.3a A2 item 7).
     */
    readonly held: { readonly from: number; readonly theta: number; readonly omega: number } | null;
    /** The swung body: the mallet with both hands' skin at their grips (carryBody; P2b.2b.2c.3a A2 item 4). */
    readonly body: SwungBody;
    /** The swung body once the bottom hand has let go, with the top hand's skin alone. */
    readonly released: SwungBody;
    /** The head's weight m·g (N). */
    readonly headWeight: number;
    /**
     * The shaft's weight m_s·g (N), 0 with no shaft mass, and its centre's height h_z + ℓ/2 above the head's centre
     * along the shaft (m), where it acts (P2b.2b.2b.2c design §4.3).
     */
    readonly shaftWeight: number;
    readonly shaftRise: number;
    /** g (m/s²), for the weights of the hand–arm chains (gate round 3 ruling, 2026-10-11). */
    readonly gravity: number;
    /** Gains of a firm grip (g = 1, both hands before relaxAt), the top hand's (γ_T) and the bottom hand's (g_B). */
    readonly firm: HandGains;
    readonly top: HandGains;
    readonly bottom: HandGains;
    /**
     * The path re-anchored at the departure (flat push design, amendment 6; roll launch design §3.1): from `at` (s) on, the plan runs at `rate`
     * (≤ 1) of its own pace from `at`, moved by `by` (m), so the hands carry on from where the head is, no faster but
     * for a catch-up (CATCH_UP_SHARE).
     */
    readonly anchor?: Anchor;
}

/**
 * A re-anchored path (PreparedTrack's `anchor`): from `at` (s), starting at `rate` of the plan's pace, moved by `by`
 * (m), its time map `warp` (roll launch design §3.1c), or none for §3.1's fixed rate.
 */
export interface Anchor {
    readonly at: number;
    readonly rate: number;
    readonly by: Vec3;
    readonly warp: Warp | null;
    /** The re-timed finish's clock (retimeFinish; soft follow-through design §2.4); absent where it is not slowed. */
    readonly finish?: FinishClock;
    /** The hands' lift as they settle the mallet (settleHands): `height` (m) from real time `at` over `ease` (s). */
    readonly raise?: { readonly at: number; readonly ease: number; readonly height: number };
}

/** The settling hands' lift, its velocity and its acceleration (m, m/s, m/s²) at real time t: a minimum-jerk ramp. */
function raiseAt(anchor: Anchor, t: number): { readonly z: number; readonly v: number; readonly a: number } | null {
    const { raise } = anchor;
    if (raise === undefined || t <= raise.at) {
        return null;
    }
    const { height, ease } = raise;
    const x = (t - raise.at) / ease;
    if (x >= 1) {
        return { z: height, v: 0, a: 0 };
    }
    const u = 1 - x;
    return {
        z: height * x * x * x * (10 + x * (6 * x - 15)),
        v: (height * 30 * x * x * u * u) / ease,
        a: (height * 60 * x * u * (1 - 2 * x)) / (ease * ease),
    };
}

/**
 * The re-timed finish's clock (soft follow-through design §2.4): from `at` (s, the finish's start) the warped plan runs
 * at k(t) = k₀ + (k − k₀)·g(x) of its rate, x = (t − at)/ease and g the minimum-jerk ramp, and at `k` from at + ease.
 * k₀ is 1, or, after a `prior` clock (the departure's; hands after the strike design §2), that clock's rate at `at`,
 * the prior then reading the times before `at`. `departure` marks the departure's clock, which the finish's re-time
 * follows, and `catchUp` one whose hands speed the head back up after the strike (CATCH_UP_SHARE), or have done, so k
 * may pass 1.
 */
export interface FinishClock {
    readonly at: number;
    readonly k: number;
    readonly ease: number;
    readonly prior?: FinishClock;
    readonly departure?: boolean;
    readonly catchUp?: boolean;
}

/**
 * The speed-matched restart's time map (roll launch design §3.1c): on plan times u_i = at + i·WARP_STEP, g_i (≥ 1) is
 * the plan's fastest along-aim pace since `at` over the head's speed `speed` (m/s), and t_i the time (s) the restarted
 * plan reaches u_i; g is linear between samples, so dt/du = g and t is quadratic there. Past the last sample g holds.
 */
export interface Warp {
    readonly speed: number;
    readonly g: readonly number[];
    readonly t: readonly number[];
}

/** The warp's plan-time step (s) and how far past the restart (s of plan time) it looks for a faster pace. */
const WARP_STEP = 1e-4;
const WARP_HORIZON = 0.3;

/** A point's position, velocity and acceleration (world frame). */
export interface Motion {
    readonly P: Vec3;
    readonly V: Vec3;
    readonly A: Vec3;
}

/** The pendulum's θ (rad), ω (rad/s) and α (rad/s²). */
export interface Swing {
    readonly theta: number;
    readonly omega: number;
    readonly alpha: number;
}

/**
 * The pendulum about the top hand (design §3.2): I_P·θ̈ = −weight·sin θ − inertial·(A·t̂) + τ, with weight W = m·g·ℓ_h
 * plus the shaft's m_s·g·(ℓ_h − h_z − ℓ/2) (pendulumOf; N·m), inertial = M·d (kg·m) and inertia = I_P (kg·m²).
 */
export interface Pendulum {
    readonly weight: number;
    readonly inertial: number;
    readonly inertia: number;
}

/**
 * The pendulum of `body` swinging `head` about a top hand `radius` from the socket under `gravity`: ℓ_h = ρ + r,
 * d = ℓ_h − δ, I_P = I'_y + M·d² (design §3.2). Its weight term is m·g·ℓ_h, plus the shaft's m_s·g·(ℓ_h − h_z − ℓ/2) at
 * its own centre (P2b.2b.2b.2c design §4.3); the arm mass in the body has inertia but no weight.
 */
export function pendulumOf(head: MalletHead, body: SwungBody, radius: number, gravity: number): Pendulum {
    const lh = head.socket.z + radius;
    const d = lh - body.offset;
    const inertial = body.mass * d;
    const inertia = body.inertia.y + body.mass * d * d;
    const { mass: rod, length } = head.shaft;
    if (rod === 0) {
        return { weight: head.mass * gravity * lh, inertial, inertia };
    }
    const below = lh - head.socket.z - length / 2;
    return { weight: head.mass * gravity * lh + rod * gravity * below, inertial, inertia };
}

/** How many samples the downswing's scan visits (P2b.2b.2a design §3.4): its table's, or the closed form's like it. */
export function downswingSamples(down: Downswing): number {
    if (down.tempo === null) {
        return down.theta.length;
    }
    return Math.ceil((0 - down.release) / FREE_STEP) + 1;
}

/** The time (s from contact) of sample k: the release plus k·FREE_STEP, the last sample at contact. */
export function downswingTime(down: Downswing, k: number): number {
    return k === downswingSamples(down) - 1 ? 0 : down.release + k * FREE_STEP;
}

/**
 * The downswing's pendulum at time t (s from contact, at most 0; P2b.2b.2a design §3.3, §3.4): held at the top before
 * the release; for the closed form θ = θ_top + span·σ²; otherwise its table, interpolated linearly.
 */
export function downswingAt(down: Downswing, t: number): Swing {
    if (t < down.release) {
        return { theta: down.thetaTop, omega: 0, alpha: 0 };
    }
    if (down.tempo !== null) {
        const T = down.tempo;
        const sigma = Math.min(t - down.release, T) / T;
        return {
            theta: down.thetaTop + down.span * sigma * sigma,
            omega: (2 * down.span * sigma) / T,
            alpha: (2 * down.span) / (T * T),
        };
    }
    const lerp = tableLerp(down, t);
    return { theta: lerp(down.theta), omega: lerp(down.omega), alpha: lerp(down.alpha) };
}

/**
 * A reader of a column of `down`'s table at time t (s from contact, at or after the release), interpolated linearly
 * between its samples; at contact and after, the last sample.
 */
function tableLerp(down: Downswing, t: number): (values: readonly number[]) => number {
    const n = down.theta.length;
    if (t >= 0) {
        // Contact exactly: σ is then exactly 1 and the hands arrive on their path's end.
        const last = n - 1;
        return (values) => values[last] as number;
    }
    const i = Math.max(0, Math.min(Math.floor((t - down.release) / FREE_STEP), n - 2));
    const t0 = down.release + i * FREE_STEP;
    const t1 = i + 1 === n - 1 ? 0 : down.release + (i + 1) * FREE_STEP;
    const f = Math.min(Math.max((t - t0) / (t1 - t0), 0), 1);
    return (values) => {
        const a = values[i] as number;
        return a + f * ((values[i + 1] as number) - a);
    };
}

/**
 * The downswing's hands at time t (s from contact; P2b.2b.2a design §3.3), the pendulum at `swing`: P(σ) and its
 * derivatives. σ is led by time on the closed form, by the table's own hands' progress on a blend
 * (P2b.2b.2c.3a design §4.1), and otherwise by the pendulum, σ = (θ − θ_top)/span. At rest at the top before the
 * release.
 */
export function downswingHands(down: Downswing, t: number, swing: Swing): Motion {
    if (t < down.release) {
        return { P: down.handsTop, V: vec3(0, 0, 0), A: vec3(0, 0, 0) };
    }
    let sigma: number;
    let rate: number;
    let accel: number;
    const progress = down.handsProgress;
    if (down.tempo !== null) {
        sigma = Math.min(t - down.release, down.tempo) / down.tempo;
        rate = 1 / down.tempo;
        accel = 0;
    } else if (progress !== undefined) {
        const lerp = tableLerp(down, t);
        sigma = lerp(progress.sigma);
        rate = lerp(progress.rate);
        accel = lerp(progress.accel);
    } else {
        sigma = (swing.theta - down.thetaTop) / down.span;
        rate = swing.omega / down.span;
        accel = swing.alpha / down.span;
    }
    const slope = add(scale(down.across, 2 * sigma), scale(down.drop, 6 * sigma - 6 * sigma * sigma));
    const bend = add(scale(down.across, 2), scale(down.drop, 6 - 12 * sigma));
    const rise = (3 - 2 * sigma) * sigma * sigma;
    const P = add(add(down.handsTop, scale(down.across, sigma * sigma)), scale(down.drop, rise));
    // A table adds the Hermite term only where it is non-zero, so that a level arrival keeps today's bits.
    if (down.tempo === null && down.tangent.z === 0) {
        return { P, V: scale(slope, rate), A: add(scale(bend, rate * rate), scale(slope, accel)) };
    }
    // The Hermite term T·(σ³ − σ²) brings the hands onto the arc (P2b.2b.2b.2b design §4.1).
    const T = down.tangent;
    const arcSlope = add(slope, scale(T, 3 * sigma * sigma - 2 * sigma));
    const arcBend = add(bend, scale(T, 6 * sigma - 2));
    return {
        P: add(P, scale(T, sigma * sigma * sigma - sigma * sigma)),
        V: scale(arcSlope, rate),
        A: add(scale(arcBend, rate * rate), scale(arcSlope, accel)),
    };
}

/** The pendulum before its window: on the downswing before contactAt, if there is one, else coasting at ω₀. */
function beforeWindow(arc: SwingArc, t: number): Swing {
    if (arc.downswing !== undefined && t < arc.contactAt) {
        return downswingAt(arc.downswing, t - arc.contactAt);
    }
    return { theta: arc.theta0 + arc.omega0 * t, omega: arc.omega0, alpha: 0 };
}

/** The planned pivot before the hands' window: on the downswing before contactAt, if there is one, else P₀ + V₀·t. */
function beforeHands(arc: SwingArc, t: number): Motion {
    if (arc.downswing !== undefined && t < arc.contactAt) {
        const u = t - arc.contactAt;
        return downswingHands(arc.downswing, u, downswingAt(arc.downswing, u));
    }
    return { P: add(arc.pivot, scale(arc.pivotVelocity, t)), V: arc.pivotVelocity, A: vec3(0, 0, 0) };
}

const LEVEL: Lowering = { z: 0, v: 0, a: 0 };

/**
 * A lowering by `depth` over `duration` at time `e` from its start, rest to rest: constant acceleration `a`
 * (4·depth/duration²) for the first half, −a for the second.
 */
function lowering(depth: number, duration: number, a: number, e: number): Lowering {
    if (!(depth > 0 && duration > 0 && e > 0)) {
        return LEVEL;
    }
    if (e <= duration / 2) {
        return { z: 0.5 * a * e * e, v: a * e, a };
    }
    if (e < duration) {
        const left = duration - e;
        return { z: depth - 0.5 * a * left * left, v: a * left, a: 0 - a };
    }
    return { z: depth, v: 0, a: 0 };
}

/**
 * The dip's travel (m, downward) at time `e` (s) from its start: the rest-to-rest lowering by `depth` over `duration`,
 * its acceleration 4·depth/duration² as prepareTrack's (P2b.2b.2c.2d design §4.2).
 */
export function dipTravel(depth: number, duration: number, e: number): number {
    return lowering(depth, duration, (4 * depth) / (duration * duration), e).z;
}

/**
 * Whether the hands' pulse starts on the downswing, before contact (the pass roll's early push, 2026-11-23): its base is
 * then the downswing itself and its continuation (beforeHands), not the straight line from the pulse's start, so the
 * hands arrive at contact on the planned path with no step in their velocity.
 */
function earlyPulse(arc: SwingArc): boolean {
    return arc.downswing !== undefined && arc.handStart < arc.contactAt;
}

/**
 * An early pulse's along-aim term `v` tilted onto the hands' path at contact: its rise k·(v·aim), k the downswing's
 * slope there, which the push's arc takes on from (arcArrival), so the hands' velocity keeps its direction through
 * contact. Hands the downswing leaves still have no slope of their own: k is then that of the push's arc, and 0 with
 * no push.
 */
function onPath(arc: SwingArc, v: Vec3): Vec3 {
    const c = beforeHands(arc, arc.contactAt).V;
    const pace = Math.sqrt(c.x * c.x + c.y * c.y);
    const k = pace > 0 ? c.z / pace : arc.handReach > 0 ? 0 - lowOf(arc) / levelOf(arc) : 0;
    return add(v, vec3(0, 0, k * dot(v, arc.aim)));
}

/** Where the push's arc is lowest (m along aim from its origin): where a shot's feet place it, else today's fraction. */
function lowOf(arc: SwingArc): number {
    return arc.lowPoint ?? arc.handArcLow * arc.handReach;
}

/** The height (m) of the push's arc's centre above its origin. */
function levelOf(arc: SwingArc): number {
    const low = lowOf(arc);
    return Math.sqrt(arc.handArcRadius * arc.handArcRadius - low * low);
}

/**
 * The planned pivot at time t: before the hands' window (the downswing, or P₀ + V₀·t), then the minimum-jerk pulse of
 * mean A over the window T, s = τ/T: P_h + V_h·τ + A·T²·(s³ − s⁴/2), V_h + A·T·(3s² − 2s³), 6·A·s(1 − s), on the
 * downswing for a pulse begun before contact (earlyPulse); then P_e + V_e·u (no reach, no dip).
 */
function planPivot(track: PreparedTrack, t: number): Motion {
    const { arc } = track;
    if (t <= arc.handStart) {
        return beforeHands(arc, t);
    }
    if (t <= arc.handStart + arc.handWindow) {
        // As the pendulum's pulse: s clamped to 1 keeps every factor of A non-negative, so A = 0 gives the box's bits.
        const T = arc.handWindow;
        const tau = t - arc.handStart;
        const s = Math.min(tau / T, 1);
        const travel = scale(arc.pivotAcceleration, T * T * (s * s * s * (1 - 0.5 * s)));
        const gain = scale(arc.pivotAcceleration, T * (s * s * (3 - 2 * s)));
        const push = scale(arc.pivotAcceleration, 6 * (s * (1 - s)));
        if (earlyPulse(arc)) {
            const on = beforeHands(arc, t);
            return {
                P: add(on.P, onPath(arc, travel)),
                V: add(on.V, onPath(arc, gain)),
                A: add(on.A, onPath(arc, push)),
            };
        }
        return {
            P: add(add(track.pivotHand, scale(track.pivotVelocityHand, tau)), travel),
            V: add(track.pivotVelocityHand, gain),
            A: push,
        };
    }
    const u = t - (arc.handStart + arc.handWindow);
    return { P: add(track.pivotEnd, scale(track.pivotVelocityEnd, u)), V: track.pivotVelocityEnd, A: vec3(0, 0, 0) };
}

/**
 * The advance's travel along aim at time t, on a level path: `a` (m), `v` (m/s) and `acc` (m/s²); 0, 0, 0 before its
 * start, and handReach at rest from its end.
 */
export function advanceTravel(
    advance: Advance,
    t: number,
): { readonly a: number; readonly v: number; readonly acc: number } {
    const { start, speed, accel, ramp, cruise, decel, end } = advance;
    if (t < start) {
        return { a: 0, v: 0, acc: 0 };
    }
    if (t < ramp) {
        const tau = t - start;
        return { a: 0.5 * accel * tau * tau, v: accel * tau, acc: accel };
    }
    const ramped = 0.5 * accel * (ramp - start) * (ramp - start);
    if (t < cruise) {
        return { a: ramped + speed * (t - ramp), v: speed, acc: 0 };
    }
    const cruised = ramped + speed * (cruise - ramp);
    if (t < end) {
        const u = t - cruise;
        return { a: cruised + speed * u - 0.5 * decel * u * u, v: speed - decel * u, acc: 0 - decel };
    }
    const u = end - cruise;
    return { a: cruised + speed * u - 0.5 * decel * u * u, v: 0, acc: 0 };
}

/**
 * The pivot at time t, without the dip, planned so that the free table includes it: with a push after contactAt on
 * the hands' arc (carryPivot), and before it from an earlier advance's start the plan with the advance's travel on
 * that arc (earlyAdvance); without one, with the resting reach: after t1 the along-aim component eases to rest, and
 * any other component in the swing plane runs on as planned, so V stays continuous. With a push and a lift, the lift
 * is added to P, V and A's vertical components (P2b.2b.2c.3b.1 design §4, "The plan carries it"), so the free table
 * and the hands' feed-forward include it.
 */
function pivotAt(track: PreparedTrack, t: number): Motion {
    const planned = plannedPivot(track, t);
    const { lift } = track.arc;
    if (track.push === null || lift === undefined) {
        return planned;
    }
    const { z, v, a } = liftAt(lift, t);
    return {
        P: add(planned.P, vec3(0, 0, z)),
        V: add(planned.V, vec3(0, 0, v)),
        A: add(planned.A, vec3(0, 0, a)),
    };
}

/** The pivot at time t without the dip or the lift (pivotAt). */
function plannedPivot(track: PreparedTrack, t: number): Motion {
    const { push } = track;
    if (push !== null && t > push.start) {
        return carryPivot(track, push, t);
    }
    const plan = planPivot(track, t);
    if (push !== null) {
        const { advance } = push;
        return advance !== null && t > advance.start ? earlyAdvance(track, push, advance, plan, t) : plan;
    }
    const { reach } = track;
    if (reach === null || t <= reach.t1) {
        return plan;
    }
    const { aim } = track.arc;
    const tau = Math.min(t, reach.tStop) - reach.t1;
    const moving = t < reach.tStop;
    const along = dot(reach.p1, aim) + reach.v1 * tau - 0.5 * reach.decel * tau * tau;
    const speed = moving ? reach.v1 - reach.decel * tau : 0;
    const accel = moving ? 0 - reach.decel : 0;
    return {
        P: add(plan.P, scale(aim, along - dot(plan.P, aim))),
        V: add(plan.V, scale(aim, speed - dot(plan.V, aim))),
        A: add(plan.A, scale(aim, accel - dot(plan.A, aim))),
    };
}

/** The dip at time t (design §3.2). */
function dipAt(track: PreparedTrack, t: number): Lowering {
    const { dip } = track.arc;
    return lowering(dip.depth, dip.duration, track.dipAccel, t - dip.start);
}

/** The free pendulum's θ̈ at θ and t (design §3.2), the pivot's acceleration A including the reach and the dip. */
function freeAlpha(track: PreparedTrack, free: FreePendulum, theta: number, t: number): number {
    const [s, c] = sinCos(theta);
    const A = sub(pivotAt(track, t).A, vec3(0, 0, dipAt(track, t).a));
    const along = dot(A, add(scale(track.arc.aim, c), scale(UP, s)));
    return (0 - free.weight * s - free.inertial * along) / free.inertia;
}

/** A reach that rests the planned pivot's along-aim motion from contactAt: it travels no further along aim. */
function restingReach(track: PreparedTrack): Reach {
    const { contactAt } = track.arc;
    return { t1: contactAt, p1: planPivot(track, contactAt).P, v1: 0, decel: 0, tStop: contactAt };
}

/**
 * When the push has travelled `distance` (m) along aim from the planned pivot at contactAt (P2b.2b.2b.2b design §4.1,
 * §4.2): the plan's travel plus any `advance`'s (P2b.2b.2c.3a A2 item 8), by bisection (the plans and the advance
 * travel monotonically); contactAt for a distance of 0 or less; null if the hands do not travel that far within
 * REACH_SEARCH.
 */
function travelTime(track: PreparedTrack, distance: number, advance: Advance | null): number | null {
    const { aim, contactAt } = track.arc;
    if (!(distance > 0)) {
        return contactAt;
    }
    const p0 = planPivot(track, contactAt).P;
    // Without an advance the plan's travel alone, so a roll keeps its bits: no zero term added.
    const along =
        advance === null
            ? (t: number): number => dot(sub(planPivot(track, t).P, p0), aim)
            : (t: number): number => dot(sub(planPivot(track, t).P, p0), aim) + advanceTravel(advance, t).a;
    let lo = contactAt;
    let hi = contactAt + REACH_SEARCH;
    if (along(hi) < distance) {
        return null;
    }
    for (let i = 0; i < REACH_BISECTIONS; i++) {
        const mid = (lo + hi) / 2;
        if (along(mid) < distance) {
            lo = mid;
        } else {
            hi = mid;
        }
    }
    return hi;
}

/** The push for `track` (design §4.1, §4.2; P2b.2b.2c.3a A2 item 8), its advance from the arc's. */
function computePush(track: PreparedTrack, head: MalletHead): Push {
    const { arc } = track;
    const low = lowOf(arc);
    const advance = arc.advance === undefined ? null : advanceOf(arc, arc.advance);
    const origin = planPivot(track, arc.contactAt).P;
    const end = travelTime(track, arc.handReach, advance);
    // The finish (shapes design §8, ruling 14): from the pace at the push's end the top hand stops, and the bottom
    // hand carries the head on for followThrough before it brings the turn to rest.
    const pace = end === null ? 0 : pushTravel(track, origin, advance, end).v;
    const finishSpeed = pace < FINISH_REST_PACE ? 0 : pace;
    const finish = end === null ? null : handsFinishOf(track, low, end, finishSpeed);
    // Soft follow-through design §2.3 (superseding flat push amendment 3): a slower finish carries for less time.
    const release = finish === null ? null : finish.apex + arc.followThrough * finishShare(finishSpeed);
    return {
        start: arc.contactAt,
        origin,
        end,
        pendulum: travelTime(track, arc.pendulumAt * arc.handReach, advance),
        low,
        level: levelOf(arc),
        advance,
        finishSpeed,
        finish,
        release,
        freed: release === null || finish === null ? null : release + finish.ease,
        rise: finish === null ? null : finishRiseOf(track, head, finish.from),
    };
}

/**
 * The top hand's rise for `track`'s finish from `from` (flat push design §3.1), θ₀ the kinematic pitch there (the carry
 * is 0 at the finish's start); null where θ₀ is at or past d's peak, so the head never falls below its push-end height.
 */
function finishRiseOf(track: PreparedTrack, head: MalletHead, from: number): FinishRise | null {
    const terms = headDepthTerms(head, track.arc.radius);
    const peak = -atan2(terms.a, terms.k);
    const theta0 = kinematicPitch(track, from).theta;
    return theta0 < peak ? { ...terms, theta0, peak } : null;
}

/**
 * The pendulum's kinematic part at time t without the carry (flat push design §3.1): the held path, from the box's end
 * state where the slope is only partly held (λ < 1), as plannedPendulum blends it. It never reads the free table,
 * whose α reads the pivot, so the rise that reads it cannot recurse.
 */
function kinematicPitch(track: PreparedTrack, t: number): Swing {
    const { arc } = track;
    const tw = arc.arcStart + arc.window;
    if (arc.slopeHold === 1) {
        return heldPath(track, t, tw, track.thetaEnd, track.omegaEnd);
    }
    const w = arc.window;
    const thetaEnd = track.thetaArc + track.omegaArc * w + 0.5 * arc.alpha * w * w;
    return heldPath(track, t, tw, thetaEnd, track.omegaArc + arc.alpha * w);
}

/** Samples across the finish at which checkRiseMonotone reads the pitch. */
const RISE_CHECKS = 64;

/**
 * The fall (rad) checkRiseMonotone lets the finish's pitch take from its greatest: R then dips by d′·δθ, under 1 mm
 * at most. A braked stroke led by the hands eases back by up to 0.15 mrad in its finish (a half roll's check at pendulum
 * share 0.1, as it was from 2026-12-13 to 2026-12-26), which the closed form carries within a hair of its rise.
 */
const RISE_FALL_TOLERANCE = 1e-3;

/**
 * Throws where `track`'s rise reads a pitch that falls anywhere in its finish (flat push design §3.1): R's closed form
 * holds only while the kinematic pitch with the carry never decreases from the finish's start to the turn's rest, here
 * by more than RISE_FALL_TOLERANCE from its greatest.
 */
function checkRiseMonotone(track: PreparedTrack): void {
    const push = track.push;
    if (push === null || push.rise === null || push.finish === null || push.freed === null) {
        return;
    }
    const from = push.finish.from;
    const span = push.freed - from;
    let last = push.rise.theta0;
    for (let i = 1; i <= RISE_CHECKS; i++) {
        const t = from + (span * i) / RISE_CHECKS;
        const theta = kinematicPitch(track, t).theta + carryAt(track, t).theta;
        if (theta < last - RISE_FALL_TOLERANCE) {
            throw new RangeError(
                `the finish's pitch falls from ${last} to ${theta} rad at ${t} s, so the top hand's rise (flat push ` +
                    `design §3.1) has no closed form`,
            );
        }
        last = Math.max(last, theta);
    }
}

/**
 * The top hand's rise R (m) at time t with its rate and acceleration (flat push design §3.1): R(θ) = d(min(θ, θ*)) −
 * d(θ₀) on the kinematic pitch with the carry (kinematicPitch, carryAt), so Ṙ = d′·θ̇ and R̈ = d″·θ̇² + d′·θ̈ before
 * the peak θ* and 0 from it; 0 before the finish's start and with no rise.
 */
function riseAt(
    track: PreparedTrack,
    push: Push,
    t: number,
): { readonly z: number; readonly v: number; readonly a: number } {
    const { rise, finish } = push;
    if (rise === null || finish === null || !(t > finish.from)) {
        return { z: 0, v: 0, a: 0 };
    }
    const base = headDepth(rise, rise.theta0).d;
    const held = kinematicPitch(track, t);
    const carry = carryAt(track, t);
    const theta = held.theta + carry.theta;
    let full: { z: number; v: number; a: number };
    if (theta >= rise.peak) {
        full = { z: headDepth(rise, rise.peak).d - base, v: 0, a: 0 };
    } else {
        const omega = held.omega + carry.omega;
        const alpha = held.alpha + carry.alpha;
        const { d, d1, d2 } = headDepth(rise, theta);
        full = { z: d - base, v: d1 * omega, a: d2 * omega * omega + d1 * alpha };
    }
    // The held pitch still turns at the finish's start, so R's rate there is not 0: the rise comes in on the top hand's
    // own minimum-jerk stop (handsFinishAt), g = x³(10 − 15x + 6x²) over its ease, so the hands' place, velocity and
    // acceleration stay continuous (flat push design §3.1, amendment 1).
    if (t >= finish.apex) {
        return full;
    }
    const x = (t - finish.from) / (finish.apex - finish.from);
    const v = 1 - x;
    const g = x * x * x * (10 + x * (6 * x - 15));
    const T = finish.apex - finish.from;
    const dg = (30 * x * x * v * v) / T;
    const ddg = (60 * x * v * (1 - 2 * x)) / (T * T);
    return {
        z: g * full.z,
        v: dg * full.z + g * full.v,
        a: ddg * full.z + 2 * dg * full.v + g * full.a,
    };
}

/**
 * The hands' finish (HandsFinish; shapes design §8, ruling 14) of `track`'s push from `from`, its arc lowest `low` (m)
 * along aim from the push's origin, at along-aim pace V (m/s). Throws where the top hand's stop would carry it to or
 * past the arc's quarter turn, s − s_low ≥ ρ_h, where the arc's height has no value.
 */
function handsFinishOf(track: PreparedTrack, low: number, from: number, V: number): HandsFinish {
    const { handArcRadius: rho, handReach } = track.arc;
    const ease = HAND_EASE * finishShare(V);
    if (!(handReach + 0.5 * V * ease - low < rho)) {
        throw new RangeError(
            `the hands' finish from ${V} m/s would carry them past the top of the hands' arc ` +
                `(handArcRadius ${rho} m): their stop lies at or beyond a quarter turn`,
        );
    }
    return { from, pace: V, apex: V > 0 ? from + ease : from, ease };
}

/**
 * The top hand's travel along aim past the push length (m), its pace and its acceleration at time t, at or after the
 * finish's start: V·T·(x − G(x)), V·(1 − g(x)) and −V·g′(x)/T, x = τ/T, T = HAND_EASE, g the minimum-jerk ramp
 * x³(10 − 15x + 6x²) and G = ∫g = x⁴(5/2 − 3x + x²); from the apex at rest, V·T/2 on.
 */
function handsFinishAt(
    finish: HandsFinish,
    t: number,
): { readonly s: number; readonly ds: number; readonly dds: number } {
    const V = finish.pace;
    if (t >= finish.apex) {
        return { s: 0.5 * V * finish.ease, ds: 0, dds: 0 };
    }
    const T = finish.ease;
    const x = (t - finish.from) / T;
    const v = 1 - x;
    const g = x * x * x * (10 + x * (6 * x - 15));
    const G = x * x * x * x * (2.5 + x * (x - 3));
    return { s: V * T * (x - G), ds: V * (1 - g), dds: (0 - V * 30 * x * x * v * v) / T };
}

/**
 * The bottom hand's carry (shapes design §8, ruling 14): the shaft's extra turn about the top hand (rad) at time t,
 * with its rate and acceleration, r the pendulum's radius and V the push's pace. As the top hand stops the head keeps
 * the pace, c = (V·τ − Δs)/r with Δs the top hand's travel past the push length (handsFinishAt), so ċ = (V − ṡ)/r;
 * then ċ = V/r for followThrough; then from the release the bottom hand brings the turn to rest over HAND_EASE,
 * ċ = V·(1 − g)/r (letGo), and holds it: a turn of V·(HAND_EASE + followThrough)/r in all. 0 before the finish's
 * start and with no finish.
 */
function carryAt(track: PreparedTrack, t: number): Swing {
    const { push } = track;
    const finish = push?.finish ?? null;
    if (push === null || finish === null || push.release === null || !(t > finish.from)) {
        return { theta: 0, omega: 0, alpha: 0 };
    }
    const r = track.arc.radius;
    const V = finish.pace;
    if (t <= finish.apex) {
        const { s, ds, dds } = handsFinishAt(finish, t);
        return { theta: (V * (t - finish.from) - s) / r, omega: (V - ds) / r, alpha: (0 - dds) / r };
    }
    const T = finish.ease;
    const carried = V * (0.5 * (finish.apex - finish.from) + (Math.min(t, push.release) - finish.apex));
    if (t <= push.release) {
        return { theta: carried / r, omega: V / r, alpha: 0 };
    }
    // The brake's travel V·T·(u − G(u)), G = ∫g = u⁴(5/2 − 3u + u²), as the top hand's stop (handsFinishAt).
    const u = Math.min((t - push.release) / T, 1);
    const g = letGo(push, t);
    const braked = V * T * (u - u * u * u * u * (2.5 + u * (u - 3)));
    return { theta: (carried + braked) / r, omega: (V * (1 - g.share)) / r, alpha: (0 - V * g.rate) / r };
}

/**
 * The push's planned travel along aim at time t from `origin` (m), its pace (m/s) and its acceleration (m/s²): the
 * plan's plus any `advance`'s (design §4.1; P2b.2b.2c.3a A2 item 8).
 */
function pushTravel(
    track: PreparedTrack,
    origin: Vec3,
    advance: Advance | null,
    t: number,
): { readonly a: number; readonly v: number; readonly acc: number } {
    const { aim } = track.arc;
    const plan = planPivot(track, t);
    const a = dot(sub(plan.P, origin), aim);
    const v = dot(plan.V, aim);
    const acc = dot(plan.A, aim);
    // Without an advance the plan's pace alone, so a roll keeps its bits: no zero term added.
    if (advance === null) {
        return { a, v, acc };
    }
    const more = advanceTravel(advance, t);
    return { a: a + more.a, v: v + more.v, acc: acc + more.acc };
}

/**
 * The height on the push's arc of hands `s` (m) along aim from its origin, moving at ṡ = `ds` and s̈ = `dds`:
 * z(s) = level − √(ρ_h² − (s − s_low)²) above the origin, with ż = z′·ṡ and z̈ = z″·ṡ² + z′·s̈, z′ = u/√(ρ_h² − u²) and
 * z″ = ρ_h²/(ρ_h² − u²)^{3/2}, u = s − s_low.
 */
function arcHeight(
    track: PreparedTrack,
    push: Push,
    s: number,
    ds: number,
    dds: number,
): { readonly z: number; readonly v: number; readonly a: number } {
    const { handArcRadius } = track.arc;
    const u = s - push.low;
    const root = Math.sqrt(handArcRadius * handArcRadius - u * u);
    const slope = u / root;
    const curve = (handArcRadius * handArcRadius) / (root * root * root);
    return { z: push.level - root, v: slope * ds, a: curve * ds * ds + slope * dds };
}

/**
 * The push's planned pivot after contactAt (design §4.1; P2b.2b.2c.3a A2 item 8): s(t), the plan's travel along aim
 * from the push's origin plus any advance's, until the push's end; from there the top hand's stop (shapes design §8,
 * ruling 14), holding from its apex; its height on the hands' arc (arcHeight). Hands that run past the push length
 * without a found end (beyond REACH_SEARCH) rest there: no finish starts.
 */
function carryPivot(track: PreparedTrack, push: Push, t: number): Motion {
    const { aim, handReach } = track.arc;
    let s: number;
    let ds: number;
    let dds: number;
    if (push.finish !== null && t >= push.finish.from) {
        // The top hand's stop on the arc (shapes design §8, ruling 14).
        const stop = handsFinishAt(push.finish, t);
        s = handReach + stop.s;
        ds = stop.ds;
        dds = stop.dds;
    } else {
        // Before the end, or with none found, the hands never overshoot the push length: s = min(a, handReach).
        const { a, v, acc } = pushTravel(track, push.origin, push.advance, t);
        const stopped = a >= handReach;
        s = stopped ? handReach : a;
        ds = stopped ? 0 : v;
        dds = stopped ? 0 : acc;
    }
    const height = arcHeight(track, push, s, ds, dds);
    if (push.rise === null) {
        return {
            P: add(add(push.origin, scale(aim, s)), vec3(0, 0, height.z)),
            V: add(scale(aim, ds), vec3(0, 0, height.v)),
            A: add(scale(aim, dds), vec3(0, 0, height.a)),
        };
    }
    // The top hand rises as the head turns about it (flat push design §3.1), on top of the arc's own height.
    const up = riseAt(track, push, t);
    return {
        P: add(add(push.origin, scale(aim, s)), vec3(0, 0, height.z + up.z)),
        V: add(scale(aim, ds), vec3(0, 0, height.v + up.v)),
        A: add(scale(aim, dds), vec3(0, 0, height.a + up.a)),
    };
}

/**
 * The planned pivot `plan` at time t before contactAt, from the start of an advance timed earlier: the advance's travel
 * a along aim on the push's arc, so that the hands reach contact a along it, where the push's own path (carryPivot)
 * takes them on from: their place does not step there.
 */
function earlyAdvance(track: PreparedTrack, push: Push, advance: Advance, plan: Motion, t: number): Motion {
    const { aim } = track.arc;
    const { a, v, acc } = advanceTravel(advance, t);
    const height = arcHeight(track, push, a, v, acc);
    return {
        P: add(add(plan.P, scale(aim, a)), vec3(0, 0, height.z)),
        V: add(add(plan.V, scale(aim, v)), vec3(0, 0, height.v)),
        A: add(add(plan.A, scale(aim, acc)), vec3(0, 0, height.a)),
    };
}

/**
 * The advance of `arc` from `given`, its shape the reach's ease: with a the body's peak acceleration, V the speed and D
 * the handReach, the ramp ends W = V/a after the start, the ramp a body property, the cruise once the hands have
 * travelled 0.8·D, and the deceleration V²/(0.4·D) brings them to rest at D. planStroke has checked that the ramp's
 * travel V·W/2 is under 0.8·D.
 */
function advanceOf(arc: SwingArc, given: NonNullable<SwingArc["advance"]>): Advance {
    const { start, speed, accel } = given;
    const W = speed / accel;
    const D = arc.handReach;
    const ramp = start + W;
    const cruise = ramp + (0.8 * D - (speed * W) / 2) / speed;
    const ease = 0.4 * D;
    return { start, speed, accel, ramp, cruise, decel: (speed * speed) / ease, end: cruise + ease / speed };
}

/** The pendulum's minimum-jerk pulse at time t within its window, 6·ᾱ·s(1 − s), s = τ/T (P2b.2b.2c.2d design §3.1). */
function pulseAlpha(arc: SwingArc, t: number): number {
    const s = (t - arc.arcStart) / arc.window;
    return 6 * arc.alpha * (s * (1 - s));
}

/**
 * Tabulates the free pendulum by semi-implicit Euler every FREE_STEP from the window's start, at θ and ω
 * there (design §3.2; P2b.2b.2c.2d design §3.1): through the window with the pulse added to gravity's term (only for a
 * pulse, so that at drive 0 it is the bare free pendulum's), then FREE_SPAN on, unless `pulseOnly`. The player's effort
 * ends where the pulse starts.
 */
function computeFree(track: PreparedTrack, head: MalletHead, gravity: number, pulseOnly: boolean): FreePendulum {
    const { arc, body } = track;
    const theta: number[] = [];
    const omega: number[] = [];
    const free: FreePendulum = {
        tw: arc.arcStart,
        theta,
        omega,
        ...pendulumOf(head, body, arc.radius, gravity),
        pulseOnly,
    };
    const end = arc.arcStart + arc.window;
    const pulsed = arc.alpha !== 0;
    let th = track.thetaArc;
    let om = track.omegaArc;
    // One sample past the window's end, so that a read up to it interpolates inside the table, never at its clamp: a
    // table through the pulse alone then reads there as the full table does, to the bit.
    const through = Math.ceil(arc.window / FREE_STEP) + 1;
    const n = pulseOnly ? through : through + Math.round(FREE_SPAN / FREE_STEP);
    for (let i = 0; i <= n; i++) {
        theta.push(th);
        omega.push(om);
        const t = free.tw + i * FREE_STEP;
        const a = freeAlpha(track, free, th, t);
        om += (pulsed && t < end ? a + pulseAlpha(arc, t) : a) * FREE_STEP;
        th += om * FREE_STEP;
    }
    return free;
}

/**
 * `track` with its lift's push correction withdrawn from `at` (s; flat push design, amendment 4, 2026-11-14). The
 * correction answers the balls' load on the face, which lifts it, so once the load has gone the hands ease a lowering
 * off: its value there eases to 0 by the minimum-jerk ramp over the pendulum's window (liftAt), and the finish part
 * runs on. A raise answers no load from the balls and stays. The follow-through calls it from the impact's end, or the
 * push's end if later; practice's parts are each continuous there (nextLift). The free table is re-tabulated from
 * `at`, its samples before `at` kept as they are. Unchanged without a push, without a lift in parts (practice's),
 * with no lowering at `at`, or once released.
 */
export function releaseLift(track: PreparedTrack, at: number): PreparedTrack {
    const { lift, window } = track.arc;
    if (track.push === null || lift === undefined || lift.parts === undefined || lift.release !== undefined) {
        return track;
    }
    const finish = liftAt({ from: lift.from, step: lift.step, values: lift.parts.finish }, at).z;
    const held = liftAt(lift, at).z - finish;
    if (!(held < 0)) {
        return track;
    }
    const released: PreparedTrack = {
        ...track,
        arc: { ...track.arc, lift: { ...lift, release: { at, held, window } } },
    };
    return track.free === null ? released : { ...released, free: retabulate(released, track.free, at) };
}

/**
 * `track` re-anchored at `at` (s; flat push design, amendment 6, 2026-11-15), the ball's departure from the face on
 * every tracked stroke (roll launch design §3.1; the user's "Plan restarts", 2026-11-16): the push's added pace is for
 * the ball, before it leaves (the user, 2026-11-15), so once it has gone the hands neither recover the lag the impact
 * held the head to nor speed the head back up to the plan's pace, either of which ran the head onto the ball again.
 * From `at` the plan's time runs at the head's along-aim speed s (at most the planned head's there) over the fastest
 * along-aim pace the plan has reached since `at` (§3.1c, amendment 5): while the plan speeds up the path moves along
 * the aim at s, and once it slows the rate holds, as §3.1's fixed rate with the peak for the pace. The path moves back
 * along the aim by the socket's lag behind it; `state` is the head's. A head level with or ahead of its path keeps its
 * place, and one at or above the plan's pace keeps its pace. A track already re-anchored is unchanged. The lag across
 * the aim and the pitch's are kept (assumption): the surge runs along the aim, and the push's pitch hold ends here
 * (pushPitch). The time map is read off the plan as it is at `at`; a later releaseLift moves the plan's height, not its
 * time (assumption).
 */
export function reanchor(track: PreparedTrack, head: MalletHead, state: HeadState, at: number): PreparedTrack {
    if (track.anchor !== undefined) {
        return track;
    }
    const { aim } = track.arc;
    const planned = headOnPath(track, head, at);
    const pace = dot(planned.velocity, aim);
    const rate = pace > 0 ? Math.min(Math.max(dot(state.velocity, aim) / pace, 0), 1) : 1;
    const socket = add(state.position, rotate(state.orientation, head.socket));
    const lag = Math.min(dot(sub(socket, pathAt(track, at).socket), aim), 0);
    if (rate === 1 && lag === 0) {
        return track;
    }
    // A plan that never speeds past its pace at `at` keeps §3.1's fixed rate exactly.
    const warp = pace > 0 && rate > 0 ? warpOf(track, head, at, rate * pace) : null;
    const rising = warp !== null && warp.g.length > 1 ? warp : null;
    return { ...track, anchor: { at, rate, by: scale(aim, lag), warp: rising } };
}

/** The re-timed finish's sampling step (s of real time) over the warped finish (retimeFinish). */
const RETIME_STEP = 1e-3;

/**
 * The catch-up (gap register, "The hands catch up after the strike"): on Gugan's film the head slows for 6 to 8 ms
 * from the strike, then speeds up again behind the ball, winning back a share of the speed the strike took from it.
 * The share the hands aim to win back: the head wins back 0.17 to 0.53 of it on film, more the harder the stroke, and
 * 0.3 matches the filmed striker's balls best; the head lags the hands, so this is not the head's own share.
 */
export const CATCH_UP_SHARE = 0.3;

/** How long (s) the catch-up takes to reach its pace: with CATCH_UP_END, the head's peak on film. */
export const CATCH_UP_EASE = 0.02;

/** When the catch-up ends (s after the hands' path restarts): on film the head peaks 21 to 24 ms from the strike. */
export const CATCH_UP_END = 0.024;

/**
 * The share of the striker's ball's pace the head follows at once the catch-up has ended: the filmed head's from 30 ms
 * is 0.74 to 0.98 of its ball's, 0.83 on average over six rolls. At the ball's own pace a face still touching it rode it
 * for up to 67 ms, and the distance jumped by half between two powers (gap register, "The hands let the ball go").
 */
export const FOLLOW_SHARE = 0.85;

/**
 * The slowed head's pace (m/s) at and below which there is no catch-up, and at and above which it is whole: a soft
 * shot's player brakes (the user's ruling). The lower end is the soft-shot brake's speed (integrate.ts's
 * SOFT_BRAKE_SPEED); the upper is unsourced, chosen by outcome. The face of a caught-up head can ride the ball for tens of
 * milliseconds, and where the catch-up comes in quickly a hair's power decides whether it does: with 2.6 or 3 for the
 * upper end the pass roll jumps by a quarter near power 1.05, with 0.3 to 0.6 by 60 % near 0.31 (gap register, "The
 * hands let the ball go").
 */
const CATCH_UP_SOFT = [1.2, 4] as const;

/**
 * The largest pace c (m/s) with c ≤ ballPace(from + travel/c), at which the head covers `travel` (m) from `from` (s)
 * without outpacing the ball: found from `first`, the ball's pace at `from`, by fixed point (each step lowers it),
 * floored at half of it.
 */
function followingPace(ballPace: (t: number) => number, first: number, from: number, travel: number): number {
    let c = first;
    for (let i = 0; i < 100 && c > 0.5 * first; i++) {
        const next = Math.min(c, ballPace(from + travel / c));
        if (c - next < 1e-9) {
            break;
        }
        c = next;
    }
    return Math.max(c, 0.5 * first);
}

/** The head's travel (m) along aim on `track` over [from, to] (s), and its fastest pace (m/s), read every RETIME_STEP. */
function headRun(
    track: PreparedTrack,
    head: MalletHead,
    from: number,
    to: number,
): { readonly travel: number; readonly fastest: number } {
    const { aim } = track.arc;
    const along = (t: number): number => dot(headOnPath(track, head, t).position, aim);
    let fastest = 0;
    for (let t = from; t <= to; t += RETIME_STEP) {
        fastest = Math.max(fastest, dot(headOnPath(track, head, t).velocity, aim));
    }
    return { travel: along(to) - along(from), fastest };
}

/**
 * `track` with its catch-up ended at real time t: its clock eased, over CATCH_UP_EASE, from the rate it runs at to the
 * one that holds the head to FOLLOW_SHARE of the striker's ball's pace as it now is (`ballPace`, as retimeFinish's)
 * through the rest of the push, and no faster than the catch-up aimed at: a ball sent far ahead does not hurry the hands
 * on. Read again once it has ended, it only slows them. Unchanged where the hands are not catching up.
 */
export function endCatchUp(
    track: PreparedTrack,
    head: MalletHead,
    ballPace: (t: number) => number,
    t: number,
): PreparedTrack {
    const { anchor, push } = track;
    const prior = anchor?.finish;
    if (anchor === undefined || prior?.catchUp !== true || push === null || push.end === null) {
        return track;
    }
    const bare: PreparedTrack = { ...track, anchor: { ...anchor, finish: undefined } };
    const from = finishClockAt(prior, t).s;
    const to = Math.max(anchoredTime(bare, push.end), from + CATCH_UP_EASE);
    const rate = followingRate(bare, head, ballPace, t, from, to);
    if (rate === null) {
        return track;
    }
    // The first clock's rate is the one the catch-up aimed at; below 1 it was the ball's at that instant, not an aim.
    // Once it has ended, a graze that sped the ball up does not hurry the hands after it, or each would bring the next.
    const most = prior.prior === undefined ? Math.max(prior.k, 1) : prior.k;
    const k = Math.min(most, FOLLOW_SHARE * rate);
    const clock: FinishClock = { at: t, k, ease: CATCH_UP_EASE, departure: true, catchUp: true, prior };
    return { ...track, anchor: { ...anchor, finish: clock } };
}

/**
 * `track` with its departure's clock read afresh from the striker's ball's pace at real time t (`ballPace`, as
 * retimeFinish's), eased over the finish's ease to FOLLOW_SHARE of that pace, at most the plan's own rate: at the whole
 * of it a leaned half roll's face came up to the ball and rode it, sending it twice as far. The first reading falls
 * while the ball is still on the face, where a squeezed ball has yet to gain its pace: hands held to it all but stopped,
 * and hauled a soft half roll's mallet back (gap register, 2026-12-26). Unchanged without a departure's clock, for hands
 * that are catching up (endCatchUp reads theirs), for a check, whose brake is its own, and once the push is over.
 */
export function followBall(
    track: PreparedTrack,
    head: MalletHead,
    ballPace: (t: number) => number,
    t: number,
): PreparedTrack {
    const { anchor, push } = track;
    const prior = anchor?.finish;
    if (
        anchor === undefined ||
        prior?.departure !== true ||
        prior.catchUp === true ||
        track.arc.alpha < 0 ||
        push === null ||
        push.end === null
    ) {
        return track;
    }
    const bare: PreparedTrack = { ...track, anchor: { ...anchor, finish: undefined } };
    const from = finishClockAt(prior, t).s;
    const rate = followingRate(bare, head, ballPace, t, from, anchoredTime(bare, push.end));
    if (rate === null) {
        return track;
    }
    const ease = push.finish?.ease ?? CATCH_UP_EASE;
    const clock: FinishClock = { at: t, k: Math.min(1, FOLLOW_SHARE * rate), ease, departure: true, prior };
    return { ...track, anchor: { ...anchor, finish: clock } };
}

/**
 * The rate of `bare`'s plan (a track without its finish clock) at which the head keeps to the striker's ball's pace from
 * real time t over the plan's [from, to] (s), or null where there is no span left, or no pace to follow or to slow.
 */
function followingRate(
    bare: PreparedTrack,
    head: MalletHead,
    ballPace: (t: number) => number,
    t: number,
    from: number,
    to: number,
): number | null {
    const first = ballPace(t);
    if (!Number.isFinite(to) || !(to > from) || !(first > 0)) {
        return null;
    }
    const { travel, fastest } = headRun(bare, head, from, to);
    return fastest > 0 && travel > 0 ? followingPace(ballPace, first, t, travel) / fastest : null;
}

/**
 * The finish of a re-anchored `track` re-timed so that the head never outpaces the striker's ball (soft follow-through
 * design §2.4, the user's ruling of 2026-11-20). `ballPace(t)` is that ball's along-aim pace (m/s) at real time t, as
 * phase 2 carries it on. From the finish's start t_f (the warped plan's push end), the head travels D along aim to
 * `freed`; c is the largest pace with c ≤ ballPace(t_f + D/c), found from c₀ = ballPace(t_f) by fixed point (each
 * step lowers it), floored at c₀/2. The clock slows to k = c/w over the finish's ease, w the warped plan's fastest
 * along-aim head pace over the finish. Returns `track` itself where it has no anchor, no push end or finish, is already
 * re-timed, or where k would be 1. `start` (s of real time), where given and before the finish's start, moves t_f
 * back to it and reads the push alone, to its end (hands after the strike design §2): a departure's clock. A track
 * with a departure's clock is re-timed once more at the finish, the plan's pace read without that clock, the rate eased
 * from the departure's to the finish's own k (at most 1). With `catchUp`, a departure's hands also win back
 * CATCH_UP_SHARE of the pace the strike took, k = 1 + share·(1/rate − 1) over CATCH_UP_EASE, the ball outpaced or not
 * until endCatchUp; it fades out over CATCH_UP_SOFT.
 */
export function retimeFinish(
    track: PreparedTrack,
    head: MalletHead,
    ballPace: (t: number) => number,
    start?: number,
    ballRest?: RestingBall,
    catchUp = false,
): PreparedTrack {
    const { anchor, push } = track;
    if (
        anchor === undefined ||
        push === null ||
        push.end === null ||
        push.finish === null ||
        push.freed === null ||
        !(push.finish.ease > 0)
    ) {
        return track;
    }
    // A departure's clock is followed by the finish's own, once; any other clock is final.
    const prior = anchor.finish;
    if (prior !== undefined && (prior.departure !== true || start !== undefined)) {
        return track;
    }
    const pushEnd = anchoredTime(track, push.end);
    const early = prior === undefined && start !== undefined && start < pushEnd;
    const from = early ? (start as number) : pushEnd;
    // The plan's own pace is read without the departure's clock; the finish's times on the clock it runs on.
    const bare: PreparedTrack = prior === undefined ? track : { ...track, anchor: { ...anchor, finish: undefined } };
    // From the departure the push alone is read, so that the finish the player plans never changes the strike.
    const span = early
        ? { from, to: pushEnd }
        : { from: anchoredTime(bare, push.end), to: anchoredTime(bare, push.freed) };
    if (!Number.isFinite(span.from) || !Number.isFinite(span.to) || !(span.to > span.from)) {
        return track;
    }
    // The soft-shot brake: where the head would come up to the striker's ball at rest within the span, its clock
    // eases from the rate it runs at to rest, the plan advancing half that rate over the ease; such a clock is final.
    const brake = ballRest === undefined ? null : stopShort(bare, head, span, ballRest);
    if (brake !== null) {
        const k0 = prior === undefined ? 1 : finishClockAt(prior, from).ds;
        const ease = (2 * Math.max(brake - span.from, 0)) / k0;
        if (ease > 0) {
            const stop: FinishClock = prior === undefined ? { at: from, k: 0, ease } : { at: from, k: 0, ease, prior };
            return { ...track, anchor: { ...anchor, finish: stop } };
        }
    }
    const { travel, fastest } = headRun(bare, head, span.from, span.to);
    if (!(fastest > 0) || !(travel > 0)) {
        return track;
    }
    const first = ballPace(from);
    if (!(first > 0)) {
        return track;
    }
    // Hands that have caught up let the ball go through the finish as well (FOLLOW_SHARE).
    const share = prior?.catchUp === true ? FOLLOW_SHARE : 1;
    const held = Math.min(1, (share * followingPace(ballPace, first, from, travel)) / fastest);
    const [soft, hard] = CATCH_UP_SOFT;
    const x = catchUp && early && anchor.rate > 0 ? Math.min(Math.max((fastest - soft) / (hard - soft), 0), 1) : 0;
    if (x > 0) {
        const k = held + (1 + CATCH_UP_SHARE * (1 / anchor.rate - 1) - held) * x * x * (3 - 2 * x);
        const ease = k > 1 ? CATCH_UP_EASE : push.finish.ease;
        return { ...track, anchor: { ...anchor, finish: { at: from, k, ease, departure: true, catchUp: true } } };
    }
    const k = held;
    // A ball that has all but stopped leaves nothing to follow: the finish comes to rest, or its clock would crawl on.
    if (!early && k < CRAWL) {
        const rest: FinishClock = { at: from, k: 0, ease: push.finish.ease };
        return { ...track, anchor: { ...anchor, finish: prior === undefined ? rest : { ...rest, prior } } };
    }
    if (prior !== undefined) {
        // The finish eases from the departure's rate to its own, back towards the plan's where the ball allows.
        return { ...track, anchor: { ...anchor, finish: { at: from, k, ease: push.finish.ease, prior } } };
    }
    if (!(k < 1)) {
        return track;
    }
    const clock: FinishClock = early
        ? { at: from, k, ease: push.finish.ease, departure: true }
        : { at: from, k, ease: push.finish.ease };
    return { ...track, anchor: { ...anchor, finish: clock } };
}

/** The real time (s) at which `track`'s braked finish (a clock eased to rest) has stopped, or null for none. */
export function brakedAt(track: PreparedTrack): number | null {
    const clock = track.anchor?.finish;
    return clock !== undefined && clock.k === 0 ? clock.at + clock.ease : null;
}

/** The shortest ease (s) over which settleHands stops the mallet, where the impact ends late (assumption). */
export const SETTLE_EASE = 0.04;

/**
 * How far the hands lift the mallet as they settle it, as a time (s) at the socket's planned pace along aim when they
 * start: more for a harder roll. It puts C25F's face 15 cm up (about 16 on film) and leaves C3F's low, as filmed; C25P's
 * rises higher on film, its head swinging up as well. Without it a low, leaning head dug into the turf as it stopped.
 */
export const SETTLE_LIFT = 0.025;

/**
 * The hands' settling once the impact is over (wide-shot finish, 2026-12-26): from real time `now` the finish's clock
 * eases to rest at the arc's settle + followThrough after contact, or over SETTLE_EASE where that is sooner, while
 * they lift it (SETTLE_LIFT). The impact is over, so it moves no ball on the open lawn; one that comes back off a hoop
 * or peg may meet the mallet elsewhere, or not at all. `track` itself without a settle or a push, or already braked.
 */
export function settleHands(track: PreparedTrack, now: number): PreparedTrack {
    const { arc, push } = track;
    if (arc.settle === undefined || push === null || brakedAt(track) !== null) {
        return track;
    }
    const anchor = track.anchor ?? { at: now, rate: 1, by: ZERO, warp: null };
    const ease = Math.max(arc.contactAt + arc.settle + arc.followThrough - now, SETTLE_EASE);
    const rest: FinishClock = { at: now, k: 0, ease };
    const prior = anchor.finish;
    const height = SETTLE_LIFT * Math.max(dot(pathAt(track, now).socketVelocity, arc.aim), 0);
    const finish = prior === undefined ? rest : { ...rest, prior };
    return { ...track, anchor: { ...anchor, finish, raise: { at: now, ease, height } } };
}

/**
 * The finish's clock rate below which it comes to rest instead (relaxing turf design §6): a finish of a few tenths of a
 * second would take over ten. Numerical, not physical.
 */
const CRAWL = 0.02;

/** The gap (m) the soft-shot brake leaves between the face and the striker's ball at rest (assumption). */
export const BRAKE_MARGIN = 0.01;

/** The striker's ball at rest, as the soft-shot brake reads it: its centre (m) and radius (m). */
export interface RestingBall {
    readonly centre: Vec3;
    readonly radius: number;
}

/** The shortest ease (s) over which the late brake stops its plan (impact drag design §3; assumption). */
export const BRAKE_EASE = 0.02;

/**
 * The late brake (impact drag design §3): read at real time `now`, every `look` s from the departure while the face is
 * off the ball, with the striker's ball as now projected along its path (`ballAt`, its centre `dt` s on). The plan runs
 * on until a brake begun at the next look over BRAKE_EASE would no longer stop the head short of the ball, at rest or
 * on its way; then its clock eases from the rate it runs at to rest where the head would first touch it, and the braked
 * track is returned; else null. The ball is re-read at each look, as the player watches it.
 */
export function brakeLate(
    track: PreparedTrack,
    head: MalletHead,
    ballAt: (dt: number) => RestingBall | undefined,
    now: number,
    look: number,
    apart = false,
): PreparedTrack | null {
    const { anchor, push } = track;
    if (anchor === undefined || push === null || push.freed === null || brakedAt(track) !== null) {
        return null;
    }
    const clock = anchor.finish;
    const bare: PreparedTrack = clock === undefined ? track : { ...track, anchor: { ...anchor, finish: undefined } };
    const reading = clock === undefined ? { s: now, ds: 1 } : finishClockAt(clock, now);
    const to = anchoredTime(bare, push.freed);
    if (!Number.isFinite(to) || !(to > reading.s) || !(reading.ds > 0)) {
        return null;
    }
    // A plan instant s is reached at about now + (s − s_now)/rate: the ball is read there.
    const rate = reading.ds;
    const touch = firstCatch(bare, head, { from: reading.s, to }, (s) => ballAt((s - reading.s) / rate), apart);
    if (touch === null) {
        return null;
    }
    // Braking at the next look, over BRAKE_EASE, the plan would reach this far: past the touch, the brake is due now.
    const reach = reading.s + reading.ds * (look + 0.5 * BRAKE_EASE);
    if (reach < touch) {
        return null;
    }
    // A plan already at the ball stops over BRAKE_EASE at the least, as the hands can (impact drag design §3).
    const ease = Math.max((2 * Math.max(touch - reading.s, 0)) / reading.ds, BRAKE_EASE);
    const stop: FinishClock = clock === undefined ? { at: now, k: 0, ease } : { at: now, k: 0, ease, prior: clock };
    return { ...track, anchor: { ...anchor, finish: stop } };
}

/**
 * The late brake's catch (impact drag design §3): the plan time (s) at which the head, travelling its path over `span`,
 * first comes within BRAKE_MARGIN of the striker's ball on its projected way (`ballAt`), or null where it never does.
 * A plan already at the ball where the span starts is a catch there only when the real face is `apart` from the ball
 * (beyond MERGE_SEPARATION): the hands are then taking the head into a ball that has run on more slowly than the plan.
 * Otherwise the face is still pushing, and only a gap that opens and then closes on the plan is a catch.
 */
function firstCatch(
    bare: PreparedTrack,
    head: MalletHead,
    span: { readonly from: number; readonly to: number },
    ballAt: (t: number) => RestingBall | undefined,
    apart: boolean,
): number | null {
    const touches = (t: number): boolean => {
        const ball = ballAt(t);
        if (ball === undefined) {
            return false;
        }
        const centre = sub(ball.centre, scale(bare.arc.aim, BRAKE_MARGIN));
        return headBallContact(headOnPath(bare, head, t), head, centre, ball.radius) !== null;
    };
    if (apart && touches(span.from)) {
        return span.from;
    }
    let open = false;
    let lo = span.from;
    let hi = Infinity;
    for (let t = span.from; hi === Infinity; t += RETIME_STEP) {
        const at = Math.min(t, span.to);
        if (!touches(at)) {
            open = true;
            lo = at;
        } else if (open) {
            hi = at;
        }
        if (hi === Infinity && at >= span.to) {
            return null;
        }
    }
    for (let i = 0; i < 40 && hi - lo > 1e-6; i++) {
        const mid = (lo + hi) / 2;
        if (touches(mid)) {
            hi = mid;
        } else {
            lo = mid;
        }
    }
    return lo;
}

/**
 * The soft-shot brake (soft brake design; the user's account of 2026-11-20, very soft shots braked against a double
 * hit): the plan time (s, on `bare`'s clock) by which the head, travelling its path over `span`, is to stop short of
 * the striker's ball at rest (`rest`), or null where it never reaches it. It stops where it would first touch the ball
 * drawn BRAKE_MARGIN back along aim; where it already would at the span's start, halfway to where it would first touch
 * the ball itself; where it touches that at the start, at once.
 */
function stopShort(
    bare: PreparedTrack,
    head: MalletHead,
    span: { readonly from: number; readonly to: number },
    rest: RestingBall,
): number | null {
    const firstTouch = (margin: number): number | null => {
        const centre = sub(rest.centre, scale(bare.arc.aim, margin));
        const touches = (t: number): boolean =>
            headBallContact(headOnPath(bare, head, t), head, centre, rest.radius) !== null;
        if (touches(span.from)) {
            return span.from;
        }
        let lo = span.from;
        let hi = span.from;
        for (let t = span.from + RETIME_STEP; hi === span.from; t += RETIME_STEP) {
            const at = Math.min(t, span.to);
            if (touches(at)) {
                hi = at;
            } else if (at >= span.to) {
                return null;
            } else {
                lo = at;
            }
        }
        for (let i = 0; i < 40 && hi - lo > 1e-6; i++) {
            const mid = (lo + hi) / 2;
            if (touches(mid)) {
                hi = mid;
            } else {
                lo = mid;
            }
        }
        return lo;
    };
    const short = firstTouch(BRAKE_MARGIN);
    if (short === null || short > span.from) {
        return short;
    }
    const touch = firstTouch(0);
    return touch === null ? null : span.from + Math.max((touch - span.from) / 2, RETIME_STEP);
}

/**
 * The speed-matched time map from `at` (s) for a head at `speed` (m/s, > 0, at most the plan's along-aim pace at `at`;
 * roll launch design §3.1c): the plan's running peak pace over `speed`, sampled to WARP_HORIZON and kept to the last
 * sample at which the peak rose, past which it holds.
 */
export function warpOf(track: PreparedTrack, head: MalletHead, at: number, speed: number): Warp {
    const plan: PreparedTrack = { ...track, anchor: undefined };
    const { aim } = track.arc;
    const n = Math.round(WARP_HORIZON / WARP_STEP);
    const g: number[] = [];
    let peak = 0;
    let last = 0;
    for (let i = 0; i <= n; i++) {
        const pace = dot(headOnPath(plan, head, at + i * WARP_STEP).velocity, aim);
        if (i === 0 || pace > peak) {
            peak = Math.max(pace, speed);
            last = i;
        }
        g.push(peak / speed);
    }
    const kept = g.slice(0, last + 1);
    const t = [at];
    for (let i = 1; i < kept.length; i++) {
        t.push((t[i - 1] as number) + 0.5 * ((kept[i - 1] as number) + (kept[i] as number)) * WARP_STEP);
    }
    return { speed, g: kept, t };
}

/** The plan's time τ, τ', τ'² and τ'' at t (s) under `anchor` (reanchor; roll launch design §3.1c). */
interface Warped {
    readonly t: number;
    readonly v: number;
    readonly a: number;
    readonly j: number;
}

function warped(anchor: Anchor | undefined, t: number): Warped {
    if (anchor?.finish === undefined) {
        return warpedBase(anchor, t);
    }
    // τ = W(σ(t)): τ' = W'·σ', τ'' = W''·σ'² + W'·σ''.
    const sigma = finishClockAt(anchor.finish, t);
    const w = warpedBase(anchor, sigma.s);
    const v = w.v * sigma.ds;
    return { t: w.t, v, a: v * v, j: w.j * sigma.ds * sigma.ds + w.v * sigma.dds };
}

/** The finish clock σ(t) (s), σ' and σ'' (FinishClock): t itself before its start. */
function finishClockAt(
    clock: FinishClock,
    t: number,
): { readonly s: number; readonly ds: number; readonly dds: number } {
    const { at, k, ease, prior } = clock;
    if (t <= at) {
        return prior === undefined ? { s: t, ds: 1, dds: 0 } : finishClockAt(prior, t);
    }
    const x = (t - at) / ease;
    if (prior !== undefined) {
        // After the departure's clock: from its reading and final rate at `at`, eased to k.
        // The departure's rate where it hands over, eased or not, so the rate runs on unbroken.
        const before = finishClockAt(prior, at);
        const s0 = before.s;
        const k0 = before.ds;
        if (x >= 1) {
            return { s: s0 + ease * (k0 + 0.5 * (k - k0)) + k * (t - at - ease), ds: k, dds: 0 };
        }
        const v = 1 - x;
        const g = x * x * x * (10 + x * (6 * x - 15));
        const G = x * x * x * x * (2.5 + x * (x - 3));
        return {
            s: s0 + k0 * (t - at) + (k - k0) * ease * G,
            ds: k0 + (k - k0) * g,
            dds: ((k - k0) * 30 * x * x * v * v) / ease,
        };
    }
    if (x >= 1) {
        return { s: at + ease * (1 - 0.5 * (1 - k)) + k * (t - at - ease), ds: k, dds: 0 };
    }
    const v = 1 - x;
    const g = x * x * x * (10 + x * (6 * x - 15));
    const G = x * x * x * x * (2.5 + x * (x - 3));
    return { s: t - (1 - k) * ease * G, ds: 1 - (1 - k) * g, dds: (0 - (1 - k) * 30 * x * x * v * v) / ease };
}

/** The real time t (s) at which the finish clock reads σ (finishClockAt's inverse; σ' ≥ k > 0, so it is monotone). */
function finishClockInverse(clock: FinishClock, sigma: number): number {
    const { at, k, ease, prior } = clock;
    if (prior !== undefined) {
        const s0 = finishClockAt(prior, at).s;
        if (sigma <= s0) {
            return finishClockInverse(prior, sigma);
        }
        const end = finishClockAt(clock, at + ease).s;
        if (sigma >= end) {
            return k > 0 ? at + ease + (sigma - end) / k : sigma > end ? Infinity : at + ease;
        }
        let lo = at;
        let hi = at + ease;
        for (let i = 0; i < 200 && hi - lo > 1e-15; i++) {
            const mid = (lo + hi) / 2;
            if (finishClockAt(clock, mid).s < sigma) {
                lo = mid;
            } else {
                hi = mid;
            }
        }
        return (lo + hi) / 2;
    }
    if (sigma <= at) {
        return sigma;
    }
    const top = at + ease * (1 - 0.5 * (1 - k));
    if (sigma >= top) {
        return k > 0 ? at + ease + (sigma - top) / k : sigma > top ? Infinity : at + ease;
    }
    let lo = at;
    let hi = at + ease;
    for (let i = 0; i < 200 && hi - lo > 1e-15; i++) {
        const mid = (lo + hi) / 2;
        if (finishClockAt(clock, mid).s < sigma) {
            lo = mid;
        } else {
            hi = mid;
        }
    }
    return (lo + hi) / 2;
}

function warpedBase(anchor: Anchor | undefined, t: number): Warped {
    if (anchor === undefined || t < anchor.at) {
        return { t, v: 1, a: 1, j: 0 };
    }
    const { warp } = anchor;
    if (warp === null) {
        const k = anchor.rate;
        return { t: anchor.at + k * (t - anchor.at), v: k, a: k * k, j: 0 };
    }
    const last = warp.t.length - 1;
    const i = sampleBefore(warp.t, t);
    const from = anchor.at + i * WARP_STEP;
    const gi = warp.g[i] as number;
    const elapsed = t - (warp.t[i] as number);
    if (i === last) {
        const v = 1 / gi;
        return { t: from + elapsed * v, v, a: v * v, j: 0 };
    }
    // dt/du = g_i + c·d on the sample: t − t_i = g_i·d + c·d²/2, solved for d in its cancellation-free form.
    const c = ((warp.g[i + 1] as number) - gi) / WARP_STEP;
    const d = (2 * elapsed) / (gi + Math.sqrt(gi * gi + 2 * c * elapsed));
    const g = gi + c * d;
    const v = 1 / g;
    return { t: from + d, v, a: v * v, j: (0 - c) * v * v * v };
}

/** The index of the last of the ascending `times` at or before t, at least 0. */
function sampleBefore(times: readonly number[], t: number): number {
    let lo = 0;
    let hi = times.length - 1;
    while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if ((times[mid] as number) <= t) {
            lo = mid;
        } else {
            hi = mid - 1;
        }
    }
    return lo;
}

/**
 * The time (s) at which `track`'s re-anchored plan reaches its planned instant `planned` (roll launch design §3.1,
 * §3.1c): `planned` itself before the anchor, or with none; past it, the warp's time there, or at + (planned − at)/k at
 * §3.1's fixed rate, or Infinity at a rate of 0.
 */
export function anchoredTime(track: PreparedTrack, planned: number): number {
    const { anchor } = track;
    const base = anchoredBase(track, planned);
    return anchor?.finish === undefined ? base : finishClockInverse(anchor.finish, base);
}

function anchoredBase(track: PreparedTrack, planned: number): number {
    const { anchor } = track;
    if (anchor === undefined || planned < anchor.at) {
        return planned;
    }
    const { warp } = anchor;
    if (warp === null) {
        return anchor.rate > 0 ? anchor.at + (planned - anchor.at) / anchor.rate : Infinity;
    }
    const last = warp.t.length - 1;
    const i = Math.min(Math.floor((planned - anchor.at) / WARP_STEP), last);
    const d = planned - (anchor.at + i * WARP_STEP);
    const gi = warp.g[i] as number;
    const c = i === last ? 0 : ((warp.g[i + 1] as number) - gi) / WARP_STEP;
    return (warp.t[i] as number) + gi * d + 0.5 * c * d * d;
}

/** The planned instant (s) that `track`'s re-anchored plan plays at time t: the inverse of anchoredTime. */
export function plannedTime(track: PreparedTrack, t: number): number {
    return warped(track.anchor, t).t;
}

/**
 * `free` re-tabulated for `track` from `at` (s) on, as computeFree steps it: the samples whose step reads the pivot
 * only before `at` are kept, so the table is unchanged there to the bit, and its length is kept.
 */
function retabulate(track: PreparedTrack, free: FreePendulum, at: number): FreePendulum {
    const { arc } = track;
    const n = free.theta.length - 1;
    const k = Math.min(Math.max(Math.ceil((at - free.tw) / FREE_STEP), 0), n);
    const theta = free.theta.slice(0, k + 1);
    const omega = free.omega.slice(0, k + 1);
    const table: FreePendulum = { ...free, theta, omega };
    const end = arc.arcStart + arc.window;
    const pulsed = arc.alpha !== 0;
    let th = theta[k] as number;
    let om = omega[k] as number;
    for (let i = k; i < n; i++) {
        const t = free.tw + i * FREE_STEP;
        const a = freeAlpha(track, table, th, t);
        om += (pulsed && t < end ? a + pulseAlpha(arc, t) : a) * FREE_STEP;
        th += om * FREE_STEP;
        theta.push(th);
        omega.push(om);
    }
    return table;
}

/** θ and ω interpolated in `free`'s table at t (s, from its start on), clamped to its last sample beyond it. */
function tableAt(free: FreePendulum, t: number): { readonly theta: number; readonly omega: number } {
    const x = (t - free.tw) / FREE_STEP;
    const last = free.theta.length - 1;
    const i = Math.min(Math.floor(x), last - 1);
    const f = Math.min(x - i, 1);
    const th0 = free.theta[i] as number;
    const om0 = free.omega[i] as number;
    return {
        theta: th0 + f * ((free.theta[i + 1] as number) - th0),
        omega: om0 + f * ((free.omega[i + 1] as number) - om0),
    };
}

/**
 * Prepares `drive` for `head` under `gravity` (design §3.2, §3.3): the windows' end states; with a handReach above 0
 * the push (P2b.2b.2b.2b design §4.1; P2b.2b.2c.3a A2 item 8), else the resting reach; wherever the slope is not
 * fully held (λ < 1, P2b.2b.2c.3a design §4.1) the free pendulum's table from the window's start, its θ and ω at the
 * window's end being the table's (P2b.2b.2c.2d design §3.1); the swung body and the gains. Without `withFree` the
 * table runs through the pulse only: a caller that reads the path only up to the pendulum's window's
 * end saves its cost, and a read past it throws.
 */
/**
 * `arc` with its held slope's fall lengthened, where it must be, so the bottom hand can brake it within its grip (flat
 * push design, amendment 7). The held fall's peak α is 1.5·ω_e/W (heldPath), and the bottom hand alone turns the
 * pendulum about the top hand, so its force is λ·1.5·I_P·|ω_e| / (W·(r − b)); W is at least the planned window and at
 * least the one that keeps that force at F_max. Unchanged with no held slope or no bottom hand.
 */
function gripBoundedHold(arc: SwingArc, hands: Hands, inertia: number, atArc: Swing): SwingArc {
    const lever = arc.radius - hands.bottom;
    if (arc.slopeHold === 0 || !(lever > 0)) {
        return arc;
    }
    const omegaEnd = atArc.omega + arc.alpha * arc.window;
    const planned = arc.holdWindow ?? arc.window;
    const held = (arc.slopeHold * 1.5 * inertia * Math.abs(omegaEnd)) / (lever * hands.gripLimit);
    return held > planned ? { ...arc, holdWindow: held } : arc;
}

export function prepareTrack(drive: TrackDrive, head: MalletHead, gravity: number, withFree = true): PreparedTrack {
    const { coupling, hands } = drive;
    const w = drive.arc.window;
    const wh = drive.arc.handWindow;
    const atArc = beforeWindow(drive.arc, drive.arc.arcStart);
    const atHands = beforeHands(drive.arc, drive.arc.handStart);
    // A pulse begun before contact ends on the downswing's continuation (earlyPulse), not the line from its start.
    const early = earlyPulse(drive.arc);
    const handsEnd = early
        ? beforeHands(drive.arc, drive.arc.handStart + wh)
        : { P: add(atHands.P, scale(atHands.V, wh)), V: atHands.V };
    const pulse = (v: Vec3): Vec3 => (early ? onPath(drive.arc, v) : v);
    // Every stroke's hands hold the mallet through their hand–arm chains (gate round 3 ruling, 2026-10-11; P2b.2b.2c.3a
    // A2 item 4), which replace the arm mass riding rigidly at the top grip: the swung body is the head with the hands'
    // skin at the grips. The downswing still plans on the arm mass (swungBody, downswingInput).
    const body = carryBody(head, hands.chain, drive.arc.radius, hands.bottom);
    const arc = gripBoundedHold(drive.arc, hands, pendulumOf(head, body, drive.arc.radius, gravity).inertia, atArc);
    const plain: PreparedTrack = {
        kind: "track",
        arc,
        coupling,
        hands,
        axis: pitchAxis(arc.aim),
        base: aimRotation(arc.aim),
        thetaArc: atArc.theta,
        omegaArc: atArc.omega,
        thetaEnd: atArc.theta + atArc.omega * w + 0.5 * arc.alpha * w * w,
        omegaEnd: atArc.omega + arc.alpha * w,
        pivotHand: atHands.P,
        pivotVelocityHand: atHands.V,
        pivotEnd: add(handsEnd.P, pulse(scale(arc.pivotAcceleration, 0.5 * wh * wh))),
        pivotVelocityEnd: add(handsEnd.V, pulse(scale(arc.pivotAcceleration, wh))),
        dipAccel: (4 * arc.dip.depth) / (arc.dip.duration * arc.dip.duration),
        reach: null,
        push: null,
        free: null,
        finish: null,
        held: null,
        body,
        released: carryBody(head, hands.chain, arc.radius, null),
        headWeight: head.mass * gravity,
        shaftWeight: head.shaft.mass * gravity,
        shaftRise: head.socket.z + head.shaft.length / 2,
        gravity,
        firm: handGains(coupling, 1, body),
        top: handGains(coupling, hands.gripTension, body),
        bottom: handGains(coupling, hands.bottomGrip, body),
    };
    // Hands that reach forward push through, at the plan's pace plus any advance's (P2b.2b.2c.3a A2 item 8); a push of
    // length 0 is none, and the planned pivot rests along aim from contact.
    const reached: PreparedTrack =
        arc.handReach > 0 ? { ...plain, push: computePush(plain, head) } : { ...plain, reach: restingReach(plain) };
    checkRiseMonotone(reached);
    // A fully held slope (λ = 1) has no free pendulum to tabulate (P2b.2b.2c.3a design §4.1).
    let free: PreparedTrack = reached;
    if (arc.slopeHold < 1) {
        // Gravity acts through the pulse (P2b.2b.2c.2d design §3.1), so the window's end is the table's, not the box's.
        const table = computeFree(reached, head, gravity, !withFree);
        const end = tableAt(table, arc.arcStart + w);
        free = { ...reached, free: table, thetaEnd: end.theta, omegaEnd: end.omega };
    }
    // The finish (shapes design §2): from the release the shaft swings free. Without withFree the callers read only
    // the push and the path up to the window's end, so no finish is tabulated. A push's mallet is carried and then
    // held, never freed (shapes design §8, ruling 14).
    const release = releaseOf(free);
    if (release === null || !withFree || reached.push !== null) {
        return free;
    }
    const seed = pendulumAt(free, release);
    return { ...free, finish: tabulate(free, head, gravity, release, seed.theta, seed.omega) };
}

/**
 * When `track`'s slope hold releases (shapes design §2): where there is a push, when the bottom hand starts to bring
 * its carry to rest (push.release; shapes design §8, ruling 14), the mallet held rather than freed from there, null
 * where the push has no end; else, wherever the slope is held (λ > 0), where the held path's rate has fallen to
 * rest, arcStart + window + holdWindow; else null, a free swing with nothing to release.
 */
export function releaseOf(track: PreparedTrack): number | null {
    const { arc, push } = track;
    if (push !== null) {
        return push.release;
    }
    if (arc.slopeHold > 0) {
        return arc.arcStart + arc.window + (arc.holdWindow ?? arc.window);
    }
    return null;
}

/**
 * The finish's free pendulum (shapes design §2): `track`'s free pendulum from `from` at θ and ω, by semi-implicit Euler
 * every FREE_STEP for FREE_SPAN, with no pulse: the player's effort has ended. Its α is freeAlpha's, the hands'
 * planned acceleration (the hands' finish) included.
 */
function tabulate(
    track: PreparedTrack,
    head: MalletHead,
    gravity: number,
    from: number,
    theta0: number,
    omega0: number,
): FreePendulum {
    const theta: number[] = [];
    const omega: number[] = [];
    const finish: FreePendulum = {
        tw: from,
        theta,
        omega,
        ...pendulumOf(head, track.body, track.arc.radius, gravity),
        pulseOnly: false,
    };
    let th = theta0;
    let om = omega0;
    const n = Math.round(FREE_SPAN / FREE_STEP);
    for (let i = 0; i <= n; i++) {
        theta.push(th);
        omega.push(om);
        om += freeAlpha(track, finish, th, from + i * FREE_STEP) * FREE_STEP;
        th += om * FREE_STEP;
    }
    return finish;
}

/**
 * A test-only seam (P2b.2b.2b.2c design §9; plan decision 7): `track` with its grips' twist gains as for a swung body
 * of twist inertia `inertiaZ` (kg·m²) about the shaft, every other gain and the body unchanged, so that the head's
 * inertia and the hands' stiffer twist are read apart. The engine never calls it.
 */
export function holdTwist(track: PreparedTrack, inertiaZ: number): PreparedTrack {
    const I = track.body.inertia;
    const body = { ...track.body, inertia: vec3(I.x, I.y, inertiaZ) };
    const { coupling, hands } = track;
    return {
        ...track,
        firm: handGains(coupling, 1, body),
        top: handGains(coupling, hands.gripTension, body),
        bottom: handGains(coupling, hands.bottomGrip, body),
    };
}

/** The path at one instant: the socket's target and its derivatives, and the head's target orientation and spin. */
export interface PathPoint {
    readonly socket: Vec3;
    readonly socketVelocity: Vec3;
    readonly socketAcceleration: Vec3;
    readonly orientation: Quaternion;
    readonly angularVelocity: Vec3;
    readonly angularAcceleration: Vec3;
    /** The dip's part of the pivot's acceleration, world frame. */
    readonly dipAcceleration: Vec3;
    /** The pendulum's current angular acceleration α (rad/s²). */
    readonly pendulumAcceleration: number;
    /** The pendulum's θ (rad) at this instant. */
    readonly theta: number;
}

/**
 * The free pendulum's table, tabulated wherever λ < 1; past the window (`past`), throws if prepareTrack tabulated it
 * through the pulse only, rather than read a table that is not there.
 */
function freeOf(track: PreparedTrack, past: boolean): FreePendulum {
    const { free } = track;
    if (free === null || (past && free.pulseOnly)) {
        throw new Error(
            "the free pendulum's table was read past the window's end, but prepareTrack tabulated it through the " +
                "pulse only (withFree false) or not at all (a fully held slope)",
        );
    }
    return free;
}

/**
 * The pendulum's θ, ω and α at time t (design §3.2; P2b.2b.2c.3a design §4.1): from the window's start the free
 * pendulum at λ = 0, the kinematic pulse and hold at λ = 1, and between them θ = (1 − λ)·θ_free + λ·θ_held, ω and α
 * likewise. A stop's hold (holdPendulum) holds the whole pendulum at any λ, past the window and from its start on.
 */
function pendulumAt(track: PreparedTrack, t: number): Swing {
    const { arc, held } = track;
    if (t <= arc.arcStart) {
        return beforeWindow(arc, t);
    }
    const tw = arc.arcStart + arc.window;
    if (held !== null && t > tw && t >= held.from) {
        return heldSwing(held, t);
    }
    // From the release the finish's free swing (shapes design §2), on a stroke with no push; before it, and throughout
    // a push, as planned and carried by the bottom hand (ruling 14).
    const { finish } = track;
    if (finish !== null && t >= finish.tw) {
        const { theta, omega } = tableAt(finish, t);
        return { theta, omega, alpha: freeAlpha(track, finish, theta, t) };
    }
    return carriedPendulum(track, t, tw);
}

/** The planned pendulum at time t with the bottom hand's carry after the push (carryAt) added. */
function carriedPendulum(track: PreparedTrack, t: number, tw: number): Swing {
    const planned = plannedPendulum(track, t, tw);
    const finish = track.push?.finish ?? null;
    if (finish === null || !(t > finish.from)) {
        return planned;
    }
    const carry = carryAt(track, t);
    return {
        theta: planned.theta + carry.theta,
        omega: planned.omega + carry.omega,
        alpha: planned.alpha + carry.alpha,
    };
}

/** The pendulum as planned at time t, after the window's start, with no finish: free, held or the blend of the two. */
function plannedPendulum(track: PreparedTrack, t: number, tw: number): Swing {
    const { arc } = track;
    const lambda = arc.slopeHold;
    if (lambda === 0) {
        return freePath(track, t, tw);
    }
    if (lambda === 1) {
        return heldPath(track, t, tw, track.thetaEnd, track.omegaEnd);
    }
    const free = freePath(track, t, tw);
    // The held part runs from the box's end state, as it does alone, not from the free table's.
    const w = arc.window;
    const thetaEnd = track.thetaArc + track.omegaArc * w + 0.5 * arc.alpha * w * w;
    const kinematic = heldPath(track, t, tw, thetaEnd, track.omegaArc + arc.alpha * w);
    const keep = 1 - lambda;
    return {
        theta: keep * free.theta + lambda * kinematic.theta,
        omega: keep * free.omega + lambda * kinematic.omega,
        alpha: keep * free.alpha + lambda * kinematic.alpha,
    };
}

/** The free pendulum at time t, after the window's start; `tw` is the window's end. */
function freePath(track: PreparedTrack, t: number, tw: number): Swing {
    const { arc } = track;
    // Gravity acts through the pulse (P2b.2b.2c.2d design §3.1): the table, from the window's start, its α the free
    // pendulum's plus the pulse's within the window.
    const free = freeOf(track, t > tw);
    const { theta, omega } = tableAt(free, t);
    const a = freeAlpha(track, free, theta, t);
    return { theta, omega, alpha: arc.alpha !== 0 && t < tw ? a + pulseAlpha(arc, t) : a };
}

/**
 * The held slope's kinematic pendulum at time t, after the window's start: its pulse, then the hold from θ and ω at
 * the window's end, `thetaEnd` and `omegaEnd`; `tw` is the window's end.
 */
function heldPath(track: PreparedTrack, t: number, tw: number, thetaEnd: number, omegaEnd: number): Swing {
    const { arc } = track;
    if (t <= tw) {
        // The held arc is kinematic, gravity never in its plan: the minimum-jerk pulse alone (P2b.2b.2c.2d design
        // §3.1), α = 6·ᾱ·s(1 − s), s = τ/T, so ω and θ end where the box's constant ᾱ would put them. s is clamped to 1
        // so that every factor of ᾱ stays non-negative: at ᾱ = ±0 each term is then the box's signed zero, and the path
        // is the box's to the bit.
        const T = arc.window;
        const tau = t - arc.arcStart;
        const s = Math.min(tau / T, 1);
        return {
            theta: track.thetaArc + track.omegaArc * tau + arc.alpha * T * T * (s * s * s * (1 - 0.5 * s)),
            omega: track.omegaArc + arc.alpha * T * (s * s * (3 - 2 * s)),
            alpha: 6 * arc.alpha * (s * (1 - s)),
        };
    }
    // The slope is held: over one more window W the rate falls from ω_e to rest, then θ holds. Its α runs on from the
    // pulse's end, α = 0, with no step (gate round 5 ruling, 2026-10-12; P2b.2b.2c.2d design §3.1): with x = u/W, ω is
    // the cubic with ω(0) = ω_e, ω′(0) = 0, ω(W) = ω′(W) = 0, whose travel ∫ω = ω_e·W/2 is the linear fall's, so the
    // seams' times, θ and ω there are the linear fall's:
    // ω = ω_e·(1 − 3x² + 2x³), α = 6·ω_e/W·(x² − x), θ = θ_e + W·ω_e·(x − x³ + x⁴/2).
    const W = arc.holdWindow ?? arc.window;
    const u = Math.min(t - tw, W);
    const x = u / W;
    const we = omegaEnd;
    const fall = x * (1 + x * x * (x * 0.5 - 1));
    return {
        theta: thetaEnd + W * (we * fall),
        omega: we * (1 + x * x * (2 * x - 3)),
        alpha: u < W ? ((6 * we) / W) * x * (x - 1) : 0,
    };
}

/**
 * `track` with its pendulum held from time `from` (s, at or after the pendulum's window) on, at any λ: θ fixed at its
 * value there, ω = α = 0. A stop's follow-through (P2b.2b.2a design §4.2), a user decision (2026-10-07): after the
 * check the mallet stays still relative to the hands, as Riches has the stop, "NO FOLLOW-THROUGH at all, or as little
 * as possible", rather than the free pendulum swinging back. Before `from` it reads as `track`. On a fully held slope
 * (λ = 1) θ is the held path's (P2b.2b.2c.3a A2 item 7).
 */
export function holdPendulum(track: PreparedTrack, from: number): PreparedTrack {
    const { theta, omega } = pendulumAt(track, from);
    return { ...track, held: { from, theta, omega } };
}

/**
 * The time (s) over which a stop's hold brings a still-turning pendulum to rest (hands after the strike follow-up,
 * 2026-12-12; assumption): its rate falls by the smoothstep, so the path's pitch rate never steps. A pendulum already
 * at rest, a full check's at its window's end, holds at once, its acceleration stepping to 0 as planned.
 */
export const HOLD_EASE = 0.01;

/** The held pendulum at time t ≥ held.from: its rate eased to rest over HOLD_EASE (holdPendulum). */
function heldSwing(held: { readonly from: number; readonly theta: number; readonly omega: number }, t: number): Swing {
    const x = Math.min((t - held.from) / HOLD_EASE, 1);
    if (held.omega === 0 || x >= 1) {
        return { theta: held.theta + 0.5 * held.omega * HOLD_EASE, omega: 0, alpha: 0 };
    }
    const x3 = x * x * x;
    const ease = x3 * (10 - 15 * x + 6 * x * x);
    const area = x3 * x * (2.5 - 3 * x + x * x);
    return {
        theta: held.theta + held.omega * HOLD_EASE * (x - area),
        omega: held.omega * (1 - ease),
        alpha: (0 - held.omega * 30 * x * x * (1 - x) * (1 - x)) / HOLD_EASE,
    };
}

/**
 * The path at time t (design §3.2): the pendulum's θ, ω and α, and the pivot with the reach and the dip, carried to
 * the socket and the head's orientation. Evaluates sinCos(θ) and sinCos(θ/2) (on a free table from the window's start,
 * freeAlpha evaluates sinCos(θ) and the pivot once more).
 */
export function pathAt(track: PreparedTrack, t: number): PathPoint {
    const { anchor } = track;
    if (anchor === undefined || t < anchor.at) {
        return plannedPath(track, t);
    }
    // A velocity is the plan's times τ', an acceleration the plan's times τ'² plus its velocity times τ'' (§3.1c).
    const w = warped(anchor, t);
    const p = plannedPath(track, w.t);
    const dipVelocity = w.j === 0 ? 0 : 0 - dipAt(track, w.t).v;
    const socket = add(p.socket, anchor.by);
    const socketVelocity = scale(p.socketVelocity, w.v);
    const socketAcceleration = add(scale(p.socketAcceleration, w.a), scale(p.socketVelocity, w.j));
    const raise = raiseAt(anchor, t);
    return {
        ...p,
        socket: raise === null ? socket : add(socket, vec3(0, 0, raise.z)),
        socketVelocity: raise === null ? socketVelocity : add(socketVelocity, vec3(0, 0, raise.v)),
        socketAcceleration: raise === null ? socketAcceleration : add(socketAcceleration, vec3(0, 0, raise.a)),
        angularVelocity: scale(p.angularVelocity, w.v),
        angularAcceleration: add(scale(p.angularAcceleration, w.a), scale(p.angularVelocity, w.j)),
        dipAcceleration: add(scale(p.dipAcceleration, w.a), vec3(0, 0, dipVelocity * w.j)),
        pendulumAcceleration: p.pendulumAcceleration * w.a + dot(p.angularVelocity, track.axis) * w.j,
    };
}

/** The path at time t as planned, before any re-anchoring (pathAt). */
function plannedPath(track: PreparedTrack, t: number): PathPoint {
    const { arc } = track;
    const { theta, omega, alpha } = pendulumAt(track, t);
    const pivot = pivotAt(track, t);
    const dip = dipAt(track, t);
    const P = sub(pivot.P, vec3(0, 0, dip.z));
    const V = sub(pivot.V, vec3(0, 0, dip.v));
    const A = sub(pivot.A, vec3(0, 0, dip.a));
    const [s, c] = sinCos(theta);
    const radial = sub(scale(arc.aim, s), scale(UP, c));
    const tangent = add(scale(arc.aim, c), scale(UP, s));
    const r = arc.radius;
    return {
        socket: add(P, scale(radial, r)),
        socketVelocity: add(V, scale(tangent, r * omega)),
        socketAcceleration: sub(add(A, scale(tangent, r * alpha)), scale(radial, r * omega * omega)),
        orientation: multiply(pitch(track.axis, theta), track.base),
        angularVelocity: scale(track.axis, omega),
        angularAcceleration: scale(track.axis, alpha),
        dipAcceleration: vec3(0, 0, 0 - dip.a),
        pendulumAcceleration: alpha,
        theta,
    };
}

/** The top hand's planned place and velocity at time t (design §3.2): the pivot with the reach and the dip. */
export function handsAt(track: PreparedTrack, t: number): { readonly position: Vec3; readonly velocity: Vec3 } {
    const { anchor } = track;
    const w = warped(anchor, t);
    const pivot = pivotAt(track, w.t);
    const dip = dipAt(track, w.t);
    const position = sub(pivot.P, vec3(0, 0, dip.z));
    const velocity = scale(sub(pivot.V, vec3(0, 0, dip.v)), w.v);
    if (anchor === undefined || t < anchor.at) {
        return { position, velocity };
    }
    const moved = add(position, anchor.by);
    const raise = raiseAt(anchor, t);
    return raise === null
        ? { position: moved, velocity }
        : { position: add(moved, vec3(0, 0, raise.z)), velocity: add(velocity, vec3(0, 0, raise.v)) };
}

/**
 * The head with its socket on the path at time t, moving with the path's rigid motion: its centre at p + d,
 * d = q_path(−socket), with velocity v_p + ω × d and the path's spin.
 */
export function headOnPath(track: PreparedTrack, head: MalletHead, t: number): HeadState {
    const p = pathAt(track, t);
    const d = rotate(p.orientation, sub(vec3(0, 0, 0), head.socket));
    return {
        position: add(p.socket, d),
        orientation: p.orientation,
        velocity: add(p.socketVelocity, cross(p.angularVelocity, d)),
        angularVelocity: p.angularVelocity,
    };
}

/** True inside a check: the pendulum's window with α < 0 (design §3.3). */
export function inCheck(track: PreparedTrack, t: number): boolean {
    const { arc } = track;
    return arc.alpha < 0 && t >= arc.arcStart && t <= arc.arcStart + arc.window;
}

/**
 * The share of a check's planned deceleration the hands apply to a head pitching at `rate` (rad/s) about n, the path
 * at `planned` (design §3.3): all of it at or above the path's rate, none at or below rest, and rate/planned between
 * them. A head the strike has slowed then keeps its fraction of the path's rate, so it comes to rest when the path
 * does (a full check's window's end) and never passes rest. The same holds for a brake begun before contact, whose
 * window can outlast the path's rest: once the path's rate is negative (past rest) a head still moving forward gets
 * share 1, and a head at rest or moving back gets 0, so the hands never drive it past rest. Before the grips relax
 * at the planned contact they are firm and follow the path, as the player's planned brake does.
 */
function checkShare(rate: number, planned: number): number {
    if (rate <= 0) {
        return 0;
    }
    if (rate >= planned) {
        return 1;
    }
    return rate / planned;
}

/**
 * Where the flex took hold (P2b.2b.2b.2b design §4.1): the top and bottom grips there, the planned pivot and
 * the planned pitch θ there, and the shaft's actual pitch. The intended path runs from the actual grips.
 */
export interface FlexStart {
    readonly top: Vec3;
    readonly bottom: Vec3;
    readonly pivot: Vec3;
    readonly theta: number;
    readonly pitch: number;
}

/**
 * One integrate run's grip state (design §3.3): the shaft's arc angle at relaxAt, and when the bottom hand opened (at
 * the forward reach, on a stroke without a push: a push's never opens; P2b.2b.2c.3a A2 item 6; P2b.2b.2c.3b.1 design
 * §2) and the shaft's turn since relaxAt then. Also where the flex took hold, each hand's last stiffness (N/m; the
 * bottom hand's 0 once it has let go), whether the shaft has passed vertical once the bottom hand has opened (it is
 * then off the mallet; P2b.2b.2b.2b design §4.2). The striker's ball, the ball of the first face–ball pair to close,
 * which the integrator latches once (null until then), and whether that pair was closed at the end of the last step
 * (`onBall`), which the integrator sets after each step's contacts, clears once the balls are removed, and the push
 * intent reads (primed push design, amendment 1, 2026-11-18). From where the flex takes hold, each hand's hand–arm chain (gate round 3 ruling, 2026-10-11):
 * null before then, the bottom hand's null once it has let go, and both null from a stop's hold. With a push also when
 * a ball first departed from the face (s; gate round 13 ruling, "Relax from first departure", 2026-10-12), which the
 * integrator latches once, null until then, and reports; the arms' hold no longer relaxes from it (carryLoad;
 * P2b.2b.2c.3b.1 design §2). Each hand's slid offset (m, in the head's frame; P2b.2b.2b.3 design §5): null until the
 * hand first saturates, then how far its anchor on the shaft has slid; it persists through the flex and, under the
 * limit, relaxes on the firm grip at the arm's rate (P2b.2b.2c.2 design §4.1).
 * Mutable; handLoad updates it, and the integrator moves the chains' masses each step (advanceChains).
 */
export interface GripState {
    contactPitch: number | null;
    releasedAt: number | null;
    releaseDelta: number;
    flex: FlexStart | null;
    topStiffness: number;
    bottomStiffness: number;
    vertical: boolean;
    striker: number | null;
    onBall: boolean;
    /**
     * Whether the strike is over for hands that are not catching up: the striker's ball has parted from the balls it met
     * and from the face. They press no more (pushIntent), whatever the face touches after it.
     */
    letGo: boolean;
    /** Whether the arms have taken up their share of the push's brace (bracedShare), once, as the ball is met. */
    braced: boolean;
    topChain: ArmChain | null;
    bottomChain: ArmChain | null;
    departedAt: number | null;
    topOffset: Vec3 | null;
    bottomOffset: Vec3 | null;
}

/**
 * A grip state for a new run: no contact yet, the bottom hand closed, no flex, no striker, no chains, no departure.
 */
export function newGripState(): GripState {
    return {
        contactPitch: null,
        releasedAt: null,
        releaseDelta: 0,
        flex: null,
        topStiffness: 0,
        bottomStiffness: 0,
        vertical: false,
        striker: null,
        onBall: false,
        letGo: false,
        braced: false,
        topChain: null,
        bottomChain: null,
        departedAt: null,
        topOffset: null,
        bottomOffset: null,
    };
}

/**
 * The swung body `track` steps with `grip`: the released body once the bottom hand has let go. handLoad sets
 * releasedAt before it chooses its own body by this, in the step the hand opens, so the integrator's advance and
 * handLoad agree at every step, whichever cause opened it (P2b.2b.2c.3a A2 item 6).
 */
export function swungOf(track: PreparedTrack, grip: GripState): SwungBody {
    return grip.releasedAt !== null ? track.released : track.body;
}

/** A chain mass's position and velocity (world frame). */
export interface ChainMassState {
    readonly position: Vec3;
    readonly velocity: Vec3;
}

/** One point mass of a hand–arm chain: its position, its velocity and the net force (N) on it from handLoad. */
export interface ChainMass {
    position: Vec3;
    velocity: Vec3;
    force: Vec3;
}

/**
 * One hand's hand–arm chain (gate round 3 ruling, 2026-10-11), Dong et al. 2013's x_h 5-DOF model:
 * - `forearm` is the model's M0, the wrist and forearm, which the arm's flex drives in the model's K0, C0's place;
 * - `hand` is M1, the palm–hand dorsum, joined to M0 by K1, C1 and to the grip by the palm's K3, C3;
 * - `fingers` is M2, joined to M1 by K2, C2 and to the grip by the fingers' K4, C4;
 * - the skin on the handle, M3 and M4, rides rigidly at the grip in the swung body (carryBody).
 * `preload` is where M0 started less the grip there (m): the flex's intended point for M0 sits off the grip's by it.
 * Mutable.
 */
export interface ArmChain {
    readonly forearm: ChainMass;
    readonly hand: ChainMass;
    readonly fingers: ChainMass;
    readonly preload: Vec3;
}

/** A hand–arm chain's masses and preload as the probe records them. */
export interface ArmChainState {
    readonly forearm: ChainMassState;
    readonly hand: ChainMassState;
    readonly fingers: ChainMassState;
    readonly preload: Vec3;
}

/** The force (N) on a body at `a` moving at `u` from a spring k and damper c to one at `b` moving at `v`. */
function element(k: number, c: number, a: Vec3, u: Vec3, b: Vec3, v: Vec3): Vec3 {
    return add(scale(sub(b, a), k), scale(sub(v, u), c));
}

/**
 * One chain's forces in a step (gate round 3 ruling, 2026-10-11), `drive` (N) the arm's flex on the forearm M0 and
 * `gravity` g: sets each mass's net force, its elements', the drive's and its weight, for advanceChains, and returns
 * the chain's force on the mallet at the grip `at`, moving at `velocity`: the palm's (K3, C3) and the fingers'
 * (K4, C4), less the weight of the skin on the handle (M3 + M4), which the hand carries.
 */
export function chainForces(
    chain: HandChain,
    arm: ArmChain,
    at: Vec3,
    velocity: Vec3,
    drive: Vec3,
    gravity: number,
): Vec3 {
    const { forearm, hand, fingers } = arm;
    const wrist = element(
        chain.wristStiffness,
        chain.wristDamping,
        forearm.position,
        forearm.velocity,
        hand.position,
        hand.velocity,
    );
    const knuckle = element(
        chain.knuckleStiffness,
        chain.knuckleDamping,
        hand.position,
        hand.velocity,
        fingers.position,
        fingers.velocity,
    );
    const palm = element(chain.palmStiffness, chain.palmDamping, hand.position, hand.velocity, at, velocity);
    const finger = element(
        chain.fingerStiffness,
        chain.fingerDamping,
        fingers.position,
        fingers.velocity,
        at,
        velocity,
    );
    forearm.force = sub(add(drive, wrist), vec3(0, 0, chain.forearmMass * gravity));
    hand.force = sub(sub(add(palm, knuckle), wrist), vec3(0, 0, chain.handMass * gravity));
    fingers.force = sub(sub(finger, knuckle), vec3(0, 0, chain.fingerMass * gravity));
    const skin = (chain.palmSkinMass + chain.fingerSkinMass) * gravity;
    return sub(sub(vec3(0, 0, 0 - skin), palm), finger);
}

/**
 * Moves each chain of `grip` by one semi-implicit Euler step of `dt` (s) under its forces from the last handLoad:
 * every mass's velocity u ← u + F/m·dt, then its position y ← y + u·dt, as the integrator moves the head.
 */
export function advanceChains(grip: GripState, chain: HandChain, dt: number): void {
    for (const arm of [grip.topChain, grip.bottomChain]) {
        if (arm === null) {
            continue;
        }
        for (const [body, mass] of [
            [arm.forearm, chain.forearmMass],
            [arm.hand, chain.handMass],
            [arm.fingers, chain.fingerMass],
        ] as const) {
            body.velocity = add(body.velocity, scale(body.force, dt / mass));
            body.position = add(body.position, scale(body.velocity, dt));
        }
    }
}

/** The arm's feed-forward on a chain (N): `share` of F_ff plus the chain's own m·a (M0–M2) and weight (M0–M4). */
function chainFed(chain: HandChain, share: Vec3, acceleration: Vec3, gravity: number): Vec3 {
    const moving = chain.forearmMass + chain.handMass + chain.fingerMass;
    const all = moving + chain.palmSkinMass + chain.fingerSkinMass;
    return add(add(share, scale(acceleration, moving)), vec3(0, 0, all * gravity));
}

/**
 * A chain taking hold of a grip at `at` moving at `velocity`, which accelerates at `acceleration` on the path: every
 * mass moves with the grip, each placed where the chain is in equilibrium as its arm feeds it (chainFed) with `share`
 * (N), so that the mallet feels exactly `share` from the first step. With u_i = y_i − x_g the static balance is
 * K·u = b, K = [[k₁, −k₁, 0], [−k₁, k₁ + k₂ + k₃, −k₂], [0, −k₂, k₂ + k₄]], b = (F_arm − m₀A, −m₁A, −m₂A), A = a + g·ẑ,
 * solved by elimination.
 */
function holdChain(
    chain: HandChain,
    at: Vec3,
    velocity: Vec3,
    share: Vec3,
    acceleration: Vec3,
    gravity: number,
): ArmChain {
    const k1 = chain.wristStiffness;
    const k2 = chain.knuckleStiffness;
    const k3 = chain.palmStiffness;
    const k4 = chain.fingerStiffness;
    const A = add(acceleration, vec3(0, 0, gravity));
    const b0 = sub(chainFed(chain, share, acceleration, gravity), scale(A, chain.forearmMass));
    const b1 = scale(A, 0 - chain.handMass);
    const b2 = scale(A, 0 - chain.fingerMass);
    const d2 = k2 + k4;
    const u1 = scale(add(add(b0, b1), scale(b2, k2 / d2)), 1 / (k2 + k3 - (k2 * k2) / d2));
    const u2 = scale(add(b2, scale(u1, k2)), 1 / d2);
    const u0 = add(u1, scale(b0, 1 / k1));
    const mass = (u: Vec3): ChainMass => ({ position: add(at, u), velocity, force: ZERO });
    // The preload is frozen here, in the world frame: it does not turn with the shaft or follow later shares. That is
    // acceptable because the feed-forward carries each step's share itself; a share changed by ΔF moves the chain's
    // static offset by about ΔF/k₁, so the stale preload costs the flex k·ΔF/k₁, at most about 4 % of ΔF (k ≤ 400 N/m
    // against the wrist's 9988 N/m), and the shaft's turn over the push moves its millimetres by less still.
    return { forearm: mass(u0), hand: mass(u1), fingers: mass(u2), preload: u0 };
}

/**
 * How early (s) a push begun before the strike has the arms braced with the whole of it as the ball is met: the full and
 * pass rolls' 10 ms (DEFAULT_TIMING).
 */
const BRACE_LEAD = 0.01;

/**
 * The share of the push the arms already bear as the ball is met (set-up chain design §5): none for a push begun with
 * the strike or after it, which builds up through the arms, all of it for one begun BRACE_LEAD before, and in proportion
 * between (assumption). Until engine 0.72.0 it was all or none by whether the ball was met a step before the planned
 * contact, so that strokes a hair apart could differ by 5 % in ratio.
 */
function bracedShare(track: PreparedTrack): number {
    return Math.min(1, Math.max(0, (track.coupling.relaxAt - track.arc.handStart) / BRACE_LEAD));
}

/** `held` with its rest moved to bear `share` (N) more, as holdChain would have set it. */
function braceChain(chain: HandChain, held: ArmChain, share: Vec3): ArmChain {
    const by = holdChain(chain, ZERO, ZERO, share, ZERO, 0);
    const moved = (m: ChainMass, d: ChainMass): ChainMass => ({ ...m, position: add(m.position, d.position) });
    return {
        forearm: moved(held.forearm, by.forearm),
        hand: moved(held.hand, by.hand),
        fingers: moved(held.fingers, by.fingers),
        preload: add(held.preload, by.preload),
    };
}

/**
 * The push intent at time t (primed push design, amendment 1, 2026-11-18, the user's ruling "Press while on the ball"):
 * through the push, until the pendulum phase starts, the hands press along aim at the arm's push, P = F_push·aim, while
 * the striker's face–ball pair was closed at the start of the step. Null where it is nil: off the ball (before the
 * first contact, across a gap between contacts, once the balls are removed), or in the pendulum phase. Nothing presses
 * across a gap, so the head never chases the ball. A check (α < 0, finishKind's) presses nothing: a braking player
 * does not push (soft roll brake, 2026-12-07; the user's soft shots, braked against a double hit). Hands that have let
 * the ball go press no more: a graze 12 ms after a soft split half roll's strike brought the whole press back, and the
 * face rode the ball to twice its distance (gap register, 2026-12-26).
 */
function pushIntent(track: PreparedTrack, t: number, grip: GripState): Vec3 | null {
    const push = track.push as Push;
    if (!grip.onBall || grip.letGo || (push.pendulum !== null && t >= push.pendulum) || track.arc.alpha < 0) {
        return null;
    }
    return scale(track.arc.aim, track.hands.pushForce);
}

/** The hands' load in one step (design §3.3, §3.7), world frame. */
export interface HandLoad {
    /** F: both hands' forces. */
    readonly force: Vec3;
    /** F's feed-forward parts. */
    readonly feedForward: Vec3;
    /** About the head's centre: each hand's force's moment at its grip, and the bottom hand's couple. */
    readonly torque: Vec3;
    /** Each hand's force. */
    readonly top: Vec3;
    readonly bottom: Vec3;
    /** The first hand whose force reached the grip's limit in this step, the top if both did; null if neither. */
    readonly saturated: HandName | null;
    /**
     * The push intent P in this step (pushIntent), already within `feedForward`; absent where it is nil. For
     * the impact's probe only: nothing in the engine reads it.
     */
    readonly intent?: Vec3;
    /**
     * The weight in [0, 1] with which the arms held their posture in this step (1 with a push, 0 without), where
     * the hands flex from contact (carryLoad); absent otherwise. For the probes only (P2b.2b.2c.3b.1 design §2):
     * nothing in the engine reads it.
     */
    readonly hold?: number;
}

/** θ_err = 2·sign(w)·vec(target ⊗ q̄), w the product's scalar part: the rotation taking q to `target` (world frame). */
function rotationError(target: Quaternion, q: Quaternion): Vec3 {
    const e = multiply(target, { w: q.w, x: 0 - q.x, y: 0 - q.y, z: 0 - q.z });
    const k = e.w < 0 ? -2 : 2;
    return vec3(k * e.x, k * e.y, k * e.z);
}

/** π(s) = atan2(−s·aim, s·ẑ): the arc angle of a shaft along `s`. */
function shaftPitch(s: Vec3, aim: Vec3): number {
    return atan2(0 - dot(s, aim), s.z);
}

/** The part of `v` perpendicular to the unit `s`. */
function across(v: Vec3, s: Vec3): Vec3 {
    return sub(v, scale(s, dot(v, s)));
}

/** e: perpendicular to the shaft `s` in the swing plane, forward; 0 where the shaft lies along the aim. */
function forwardOf(aim: Vec3, s: Vec3): Vec3 {
    const raw = across(aim, s);
    const rawSquared = dot(raw, raw);
    return rawSquared > FORWARD_UNDEFINED ? scale(raw, 1 / Math.sqrt(rawSquared)) : ZERO;
}

/**
 * `trial` held to the grip's limit F_max (P2b.2b.2b.3 design §5): null while |trial| ≤ F_max, so that a hand below
 * the limit keeps its arithmetic; otherwise `trial` scaled onto F_max.
 */
function heldTo(trial: Vec3, limit: number): Vec3 | null {
    const squared = dot(trial, trial);
    if (!(squared > limit * limit)) {
        return null;
    }
    return scale(trial, limit / Math.sqrt(squared));
}

/**
 * A hand's offset (m, in the head's frame; plan decision 10) after its anchor slides by `slide` (m, world frame) with
 * the head at orientation `q` (design §5): the first slide, or the sum.
 */
function slid(offset: Vec3 | null, slide: Vec3, q: Quaternion): Vec3 {
    const body = rotateInverse(q, slide);
    return offset === null ? body : add(offset, body);
}

/**
 * The guiding bottom hand's slide (roll launch design, amendment 1): `force`'s forward excess over `share` along
 * `aim` (a unit vector), as a vector along `aim`; zero where the force is at or below its share there.
 */
export function guideExcess(force: Vec3, share: Vec3, aim: Vec3): Vec3 {
    const over = dot(sub(force, share), aim);
    return over > 0 ? scale(aim, over) : ZERO;
}

/** What carryLoad needs from handLoad's step: the feed-forward's shares, the shaft and the grips' arms. */
interface CarryStep {
    /** The top hand's share without the dip, the dip's F_d, the bottom hand's share, and the whole F_ff (N). */
    readonly top: Vec3;
    readonly dip: Vec3;
    readonly bottom: Vec3;
    readonly whole: Vec3;
    /** The push intent's part of the top and bottom hands' shares (N); null where it is nil. */
    readonly press: { readonly top: Vec3; readonly bottom: Vec3 } | null;
    /** True inside a check (inCheck), where the bottom hand flexes in full whatever its guideEffort. */
    readonly checking: boolean;
    /** The feed-forward's twist about the shaft (N·m). */
    readonly twist: number;
    /** I_P, the swung body's pitch inertia about the top hand (kg·m²), for the push's pitch hold (pushPitch). */
    readonly pitchInertia: number;
    /** The shaft's pitch (rad). */
    readonly pitch: number;
    readonly topArm: Vec3;
    readonly bottomArm: Vec3;
    readonly spinLag: Vec3;
    /** The shaft's axis. */
    readonly s: Vec3;
    /** The top and bottom grips' accelerations on the path (m/s²), which the chains' feed-forward carries. */
    readonly topAcceleration: Vec3;
    readonly bottomAcceleration: Vec3;
}

/**
 * The push's pitch hold (shapes plan Task 5, amended at gate 1): while a push runs (to its end, or throughout if its end
 * is never found) the hands hold the shaft's pitch as a stop's hold does, M_p = K_p·e + C_p·ė about the pitch axis n,
 * e the pitch error from the head to the path and ė its rate's lag, the gains holdPitchGains's for the swung body's
 * I_P about the top hand, M_p held to the arc's holdFirmness share of the grip's couple (gripCouple; shapes design §8,
 * ruling 15). The balls' impulse at the face turns the shaft
 * back about the top hand, and without this nothing but the grips' spread resists it (the 2026-11-01 diagnosis).
 * It ends at the path's restart (roll launch design §3.1e, amendment 7; the user's "End the hold at restart",
 * 2026-11-16, superseding shapes design §8, ruling 14's run on through the carry and the hold after it): the ball has
 * gone, and the strike leaves the head's pitch rate so far behind the path's that the hold, at its limit, swung the head
 * forward onto the ball again. Zero with no push and inside a check.
 */
function pushPitch(track: PreparedTrack, state: HeadState, t: number, path: PathPoint, step: CarryStep): number {
    const { push, anchor } = track;
    // A check brakes the pitch to rest (checkShare), and the hold would drive it on along the unbraked path.
    if (push === null || step.checking || (anchor !== undefined && t >= anchor.at)) {
        return 0;
    }
    // The hold firms through the strike at its own period (strike pitch hold design §2.2); a stop's hold keeps the
    // grip's.
    return heldPitch(
        { ...track.coupling, period: track.coupling.strikePeriod },
        step.pitchInertia,
        dot(rotationError(path.orientation, state.orientation), track.axis),
        dot(step.spinLag, track.axis),
        STRIKE_GRIP_FACTOR * track.arc.holdFirmness * gripCouple(track.hands, track.arc.radius),
    );
}

/**
 * Every stroke's hands from contact (P2b.2b.2b.2b design §3.1, §4; P2b.2b.2c.3a A2 item 5): each hand's feed-forward
 * plus its flex to its point on the intended path. The path runs from the actual grips where the flex took hold
 * (`grip.flex`), moved by the planned pivot since then; the bottom grip also turns with the planned pitch. Each grip
 * scales its hand: the top hand feeds γ_T times its share plus the dip's F_d, the bottom hand g_B times its share, and
 * each hand's flex gains are k·γ and c·√γ (gripGains), the bottom hand's at g_B·guideEffort outside a check and g_B
 * inside one. Once the bottom hand has opened (handLoad; never on a push, P2b.2b.2c.3b.1 design §2) the top hand alone
 * feeds γ_T times the whole F_ff and flexes, and the bottom hand pushes forward along e with
 * pendulumEffort·pendulumForce until the shaft passes vertical, then is off the mallet; no twist acts. Each holding
 * hand's flex drives its hand–arm chain's forearm, not the grip, and the chain holds the grip through the palm and the
 * fingers (chainForces; gate round 3 ruling, 2026-10-11); the bottom hand's chain leaves with it. Through a push each
 * arm holds its posture: its flex takes the arm's posture-holding impedance in full through the push and the finish
 * (gate round 11, "Posture holding in the push", 2026-10-12; P2b.2b.2c.3b.1 design §2, superseding round
 * 13's relax from first departure); with no push the flex is the rhythmic one throughout. Updates `grip`: where the
 * flex took hold, the chains, the hands' stiffnesses, and the vertical latch.
 */
function carryLoad(
    track: PreparedTrack,
    state: HeadState,
    t: number,
    grip: GripState,
    path: PathPoint,
    step: CarryStep,
): HandLoad {
    const { arc, hands } = track;
    const planned = handsAt(track, t);
    const topAt = add(state.position, step.topArm);
    const bottomAt = add(state.position, step.bottomArm);
    if (grip.flex === null) {
        grip.flex = { top: topAt, bottom: bottomAt, pivot: planned.position, theta: path.theta, pitch: step.pitch };
    }
    const from = grip.flex;
    const moved = sub(planned.position, from.pivot);
    const topVelocity = add(state.velocity, cross(state.angularVelocity, step.topArm));
    // Through a push the arms hold their posture in full, through the push and the finish (gate round 11, "Posture
    // holding in the push", 2026-10-12; P2b.2b.2c.3b.1 design §2; push-map spec A6, superseding gate round 13's relax
    // from first departure, which grip.departedAt still records); with none the weight is 0, the rhythmic flex.
    const hold = track.push === null ? 0 : 1;
    const held = scale(track.axis, pushPitch(track, state, t, path, step));
    const load = (top: Vec3, bottom: Vec3, twist: number, fed: Vec3, saturated: HandName | null): HandLoad => ({
        force: add(top, bottom),
        feedForward: fed,
        torque: add(add(add(cross(step.topArm, top), cross(step.bottomArm, bottom)), scale(step.s, twist)), held),
        top,
        bottom,
        saturated,
        hold,
    });
    const opened = grip.releasedAt !== null;
    // Each hand's grip scales its feed (A2 item 4): a multiplier, so the rolls' grips of 1 keep their bits.
    const topGrip = hands.gripTension;
    const topFed = opened ? scale(step.whole, topGrip) : add(scale(step.top, topGrip), step.dip);
    const bottomFed = scale(step.bottom, hands.bottomGrip);
    const { chain, flex } = hands;
    const g = track.gravity;
    const bottomVelocity = add(state.velocity, cross(state.angularVelocity, step.bottomArm));
    // Each hand's anchor on the shaft, slid by its offset once it has saturated (design §5), the offset held in the
    // head's frame (plan decision 10).
    const q = state.orientation;
    const topAnchor = grip.topOffset === null ? topAt : add(topAt, rotate(q, grip.topOffset));
    const bottomAnchor = grip.bottomOffset === null ? bottomAt : add(bottomAt, rotate(q, grip.bottomOffset));
    if (grip.topChain === null) {
        // A ball already met brings its push with it: the arms start with their braced share of it, no more.
        const unbraced = step.press === null ? 0 : 1 - bracedShare(track);
        const start = (fed: Vec3, press: Vec3, by: number): Vec3 =>
            unbraced > 0 ? sub(fed, scale(press, unbraced * by)) : fed;
        const topStart = start(topFed, step.press?.top ?? ZERO, topGrip);
        grip.topChain = holdChain(chain, topAnchor, topVelocity, topStart, step.topAcceleration, g);
        if (!opened) {
            const bottomStart = start(bottomFed, step.press?.bottom ?? ZERO, hands.bottomGrip);
            grip.bottomChain = holdChain(chain, bottomAnchor, bottomVelocity, bottomStart, step.bottomAcceleration, g);
        }
        grip.braced = step.press !== null;
    } else if (!grip.braced && step.press !== null) {
        grip.braced = true;
        const braced = bracedShare(track);
        if (braced > 0) {
            grip.topChain = braceChain(chain, grip.topChain, scale(step.press.top, braced * topGrip));
            if (grip.bottomChain !== null) {
                const share = scale(step.press.bottom, braced * hands.bottomGrip);
                grip.bottomChain = braceChain(chain, grip.bottomChain, share);
            }
        }
    }
    // Each arm's flex drives its chain's forearm, feeding it its share and the chain's own m·a and weight in full, so
    // a loose hand does not hang on the mallet; its stiffness follows that whole feed-forward, scaled by its grip.
    const topArm = grip.topChain;
    const topArmFed = chainFed(chain, topFed, step.topAcceleration, g);
    const topGains = gripGains(flexGains(flex, length(topArmFed), hold), topGrip);
    grip.topStiffness = topGains.stiffness;
    const topDrive = flexForce(
        topArmFed,
        topGains,
        sub(topArm.forearm.position, add(add(from.top, moved), topArm.preload)),
        sub(topArm.forearm.velocity, planned.velocity),
    );
    const limit = hands.gripLimit;
    const spring = chain.palmStiffness + chain.fingerStiffness;
    let saturated: HandName | null = null;
    let top = chainForces(chain, topArm, topAnchor, topVelocity, topDrive, g);
    const topHeld = heldTo(top, limit);
    if (topHeld !== null) {
        // The hand transmits only F_max: its hold slides until the palm and fingers carry exactly that, and the
        // chain feels what the hand transmits (design §5). The force falls by the palm's and fingers' stiffness times
        // the slide (plan decision 24: the slip lies at the skin, in series with the palm's and fingers' elements).
        grip.topOffset = slid(grip.topOffset, scale(sub(top, topHeld), 1 / spring), q);
        // chainForces is linear in the anchor, so this lands on F_max to rounding (gripLimit.test bounds it at 1e-9);
        // it is not re-clipped.
        top = chainForces(chain, topArm, add(topAt, rotate(q, grip.topOffset)), topVelocity, topDrive, g);
        saturated = "top";
    }
    if (!opened) {
        // The bottom grip's intended point turns with the planned pitch about the intended top grip:
        // x̂_B = x_B(0) + ΔP + (r − b)·(radial(θ̂) − radial(θ̂₀)), θ̂ = pitch₀ + θ − θ₀.
        const lever = arc.radius - hands.bottom;
        const [si, ci] = sinCos(from.pitch + (path.theta - from.theta));
        const [s0, c0] = sinCos(from.pitch);
        const radial = sub(scale(arc.aim, si), scale(UP, ci));
        const radialFrom = sub(scale(arc.aim, s0), scale(UP, c0));
        const tangent = add(scale(arc.aim, ci), scale(UP, si));
        const bottomTarget = add(add(from.bottom, moved), scale(sub(radial, radialFrom), lever));
        const turning = lever * dot(path.angularVelocity, track.axis);
        const bottomTargetVelocity = add(planned.velocity, scale(tangent, turning));
        const bottomArm = grip.bottomChain as ArmChain;
        const bottomArmFed = chainFed(chain, bottomFed, step.bottomAcceleration, g);
        // The player's effort on the bottom hand's guide (design §3.3) scales its flex outside a check; a check
        // brakes in full (A2 item 5).
        const effort = step.checking ? 1 : hands.guideEffort;
        const bottomGains = gripGains(flexGains(flex, length(bottomArmFed), hold), hands.bottomGrip * effort);
        grip.bottomStiffness = bottomGains.stiffness;
        const bottomDrive = flexForce(
            bottomArmFed,
            bottomGains,
            sub(bottomArm.forearm.position, add(bottomTarget, bottomArm.preload)),
            sub(bottomArm.forearm.velocity, bottomTargetVelocity),
        );
        let bottom = chainForces(chain, bottomArm, bottomAnchor, bottomVelocity, bottomDrive, g);
        const bottomHeld = heldTo(bottom, limit);
        if (bottomHeld !== null) {
            grip.bottomOffset = slid(grip.bottomOffset, scale(sub(bottom, bottomHeld), 1 / spring), q);
            const anchor = add(bottomAt, rotate(q, grip.bottomOffset));
            // On F_max to rounding, as the top hand's; not re-clipped.
            bottom = chainForces(chain, bottomArm, anchor, bottomVelocity, bottomDrive, g);
            saturated = saturated ?? "bottom";
        }
        // From the departure the bottom hand guides (roll launch design, amendment 1): its hold slides by any forward
        // excess over its share along the aim, as the grip limit slides, so its arm's momentum is not passed on. Not on
        // a check (α < 0, finishKind), whose share already fits the struck head (checkShare; amendment 3).
        const guiding = grip.departedAt !== null && !(arc.alpha < 0);
        const excess = guiding ? guideExcess(bottom, bottomFed, arc.aim) : ZERO;
        if (excess !== ZERO) {
            grip.bottomOffset = slid(grip.bottomOffset, scale(excess, 1 / spring), q);
            const anchor = add(bottomAt, rotate(q, grip.bottomOffset));
            bottom = chainForces(chain, bottomArm, anchor, bottomVelocity, bottomDrive, g);
        }
        const twist = hands.bottomGrip * step.twist + track.bottom.twistDamping * dot(step.spinLag, step.s);
        return load(top, bottom, twist, add(topFed, bottomFed), saturated);
    }
    grip.bottomStiffness = 0;
    grip.bottomChain = null;
    if (step.pitch >= 0) {
        grip.vertical = true;
    }
    const pushed = grip.vertical ? ZERO : scale(forwardOf(arc.aim, step.s), arc.pendulumEffort * hands.pendulumForce);
    const pushedHeld = heldTo(pushed, limit);
    return load(top, pushedHeld ?? pushed, 0, topFed, pushedHeld === null ? saturated : (saturated ?? "bottom"));
}

/**
 * Opens `grip`'s bottom hand for good at time t, once, at the forward reach (P2b.2b.2c.3a A2 item 6), recording when
 * and the shaft's turn since relaxAt; returns the shaft's pitch π(s) for the shaft `s`, and records the pitch at
 * relaxAt on its first call. The reach is signed, the shaft turned forward through the slack,
 * (r − b)·(π − π_c) > reachSlack: a shaft turning back drives into the bottom hand's palm and never opens it. On a push
 * the bottom hand stays on through the push and the finish and nothing opens it, neither the reach nor the pendulum
 * phase, so pendulumEffort has no effect there (P2b.2b.2c.3b.1 design §2; push-map spec A6, user 2026-10-31). This
 * supersedes A2 item 6 on a push, where the hand opened at the earlier of the reach and the pendulum phase's start.
 */
function openBottom(track: PreparedTrack, grip: GripState, s: Vec3, t: number): number {
    const { arc, hands } = track;
    const pitch = shaftPitch(s, arc.aim);
    const contactPitch = grip.contactPitch ?? pitch;
    grip.contactPitch = contactPitch;
    if (grip.releasedAt === null && track.push === null) {
        const reached = (arc.radius - hands.bottom) * (pitch - contactPitch) > hands.reachSlack;
        if (reached) {
            grip.releasedAt = t;
            grip.releaseDelta = pitch - contactPitch;
        }
    }
    return pitch;
}

/**
 * The hands' load on the head in `state` at time t (design §3.3), updating `grip`. The feed-forward is the wrench
 * that makes the path's rigid motion exact for the swung body: F_ff = M·a_c + m·g·ẑ + m_s·g·ẑ and, about its centre,
 * τ_ff = I'·α_path + ω_path × (I'·ω_path) + r_h × m·g·ẑ + r_s × m_s·g·ẑ, r_s the shaft's centre from the swung body's
 * (P2b.2b.2b.2c design §4.3). From relaxAt the dip's part F_d = M·a_d is set aside and
 * the rest, F_s, split over the hands so that their moments give τ_ff: the top hand F_∥ + F_T⊥, the bottom hand F_B
 * and the couple τ_ff·s. Before relaxAt both hands grip firmly with springs and dampers; on a downswing, dampers and
 * feed-forward only, with no position spring (P2b.2b.2a user decision 2026-10-07). From it, on every stroke, both
 * hands flex through their hand–arm chains, each scaled by its grip (carryLoad; P2b.2b.2b.2b design §3, §4; gate round
 * 3 ruling; P2b.2b.2c.3a A2 item 5). On a stroke without a push the bottom hand opens at the forward reach, the shaft
 * turned forward through the reach slack since relaxAt (A2 item 6); the swung body then loses its skin (swungOf). On a
 * push it stays on through the push and the finish (P2b.2b.2c.3b.1 design §2). Through a push F_ff gains the push
 * intent before it is shared (pushIntent; gate ruling 2026-10-11). A check brakes the head to rest, not past it: the
 * hands apply the head's share of the planned deceleration (checkShare). With `gripped`, the hands grip firmly with
 * springs and dampers at any t, as before relaxAt but with no downswing gate, and the chains let go: a stop's
 * follow-through (P2b.2b.2a design §4.2; A2 item 7), with its own pitch spring and damper (holdPitchGains; P2b.2b.2c.3a
 * gate stage 2), held to the grip's couple (gripCouple). Each hand's force is held to the grip's limit F_max
 * (P2b.2b.2b.3 design §5): a position spring's anchor slides at it, by an offset kept in `grip` in the head's frame; a
 * damper alone is capped. Under its limit on the firm grip a slid anchor returns towards the hands' planned path at the
 * arm's rate τ_arm = c_hold/k_hold, over the step `dt` (P2b.2b.2c.2 design §4.1), the force reaching the head only
 * through the grip.
 */
export function handLoad(
    track: PreparedTrack,
    state: HeadState,
    head: MalletHead,
    t: number,
    grip: GripState,
    dt: number,
    gripped = false,
): HandLoad {
    const { arc, hands } = track;
    const path = pathAt(track, t);
    const w = path.angularVelocity;
    const q = state.orientation;
    const s = rotate(q, UP);
    const rho = head.socket.z;
    const contact = !gripped && t >= track.coupling.relaxAt;
    // The bottom hand opens before the body is chosen, so this step and the integrator's advance agree (swungOf). The
    // shaft's pitch is read only after contact.
    const pitchNow = contact ? openBottom(track, grip, s, t) : 0;
    const body = swungOf(track, grip);
    // A check after contact brakes the head to rest, not past it: the pitch rates about n.
    const checking = contact && inCheck(track, t);
    const rate = dot(state.angularVelocity, track.axis);
    const planned = dot(w, track.axis);
    const share = checking ? checkShare(rate, planned) : 1;
    let socketAcceleration = path.socketAcceleration;
    let angularAcceleration = path.angularAcceleration;
    if (share < 1) {
        // The planned deceleration's parts, r·α along the path's tangent at the socket and α_path, scaled.
        const shed = (1 - share) * arc.radius * path.pendulumAcceleration;
        socketAcceleration = sub(socketAcceleration, scale(rotate(path.orientation, FORWARD), shed));
        angularAcceleration = scale(angularAcceleration, share);
    }
    // The swung body's centre on the path, from the socket: body point δ·ẑ − socket.
    const d = rotate(path.orientation, sub(vec3(0, 0, body.offset), head.socket));
    const centre = add(add(socketAcceleration, cross(angularAcceleration, d)), cross(w, cross(w, d)));
    const weight = vec3(0, 0, track.headWeight);
    let feedForward = add(scale(centre, body.mass), weight);
    const I = body.inertia;
    const wb = rotateInverse(q, w);
    const ab = rotateInverse(q, angularAcceleration);
    const spin = add(vec3(I.x * ab.x, I.y * ab.y, I.z * ab.z), cross(wb, vec3(I.x * wb.x, I.y * wb.y, I.z * wb.z)));
    // The hands hold the head's weight, which acts at the head's centre, r_h = −δ·s from the swung body's.
    let tau = add(rotate(q, spin), cross(scale(s, 0 - body.offset), weight));
    if (track.shaftWeight !== 0) {
        // And the shaft's, at its own centre, shaftRise up the shaft from the head's (P2b.2b.2b.2c design §4.3).
        const shaftWeight = vec3(0, 0, track.shaftWeight);
        feedForward = add(feedForward, shaftWeight);
        tau = add(tau, cross(scale(s, track.shaftRise - body.offset), shaftWeight));
    }
    const dip = contact ? scale(path.dipAcceleration, body.mass) : ZERO;
    // The push intent joins F_ff before the sharing, so both hands' shares and stiffnesses carry it. A stroke with no
    // push never reads it (A2 item 5).
    const intent = contact && track.push !== null ? pushIntent(track, t, grip) : null;
    const fed = intent === null ? feedForward : add(feedForward, intent);
    const shared = sub(fed, dip);
    const along = scale(s, dot(shared, s));
    const perpendicular = sub(shared, along);
    const G = cross(tau, s);
    const a = rho + arc.radius - body.offset;
    const b = rho + hands.bottom - body.offset;
    const topShare = add(along, scale(sub(G, scale(perpendicular, b)), 1 / (a - b)));
    const bottomShare = scale(sub(scale(perpendicular, a), G), 1 / (a - b));
    const twistShare = dot(tau, s);
    // The grips and their targets on the path.
    const topArm = scale(s, rho + arc.radius);
    const bottomArm = scale(s, rho + hands.bottom);
    const shaft = rotate(path.orientation, UP);
    const topLever = scale(shaft, arc.radius);
    const bottomLever = scale(shaft, hands.bottom);
    const topLag = sub(
        add(path.socketVelocity, cross(w, topLever)),
        add(state.velocity, cross(state.angularVelocity, topArm)),
    );
    const bottomLag = sub(
        add(path.socketVelocity, cross(w, bottomLever)),
        add(state.velocity, cross(state.angularVelocity, bottomArm)),
    );
    const spinLag = sub(w, state.angularVelocity);
    const load = (top: Vec3, bottom: Vec3, twist: number, fed: Vec3, saturated: HandName | null): HandLoad => ({
        force: add(top, bottom),
        feedForward: fed,
        torque: add(add(cross(topArm, top), cross(bottomArm, bottom)), scale(s, twist)),
        top,
        bottom,
        saturated,
    });

    if (!contact) {
        if (gripped) {
            // A stop's hold is the firm grip, not the chains: they let go at it (A2 item 7).
            grip.topChain = null;
            grip.bottomChain = null;
        }
        const g = track.firm;
        const limit = hands.gripLimit;
        // The gaps to the path, less each hand's slid offset once it has saturated (design §5), the offset held in
        // the head's frame (plan decision 10).
        const topReach = sub(add(path.socket, topLever), add(state.position, topArm));
        const bottomReach = sub(add(path.socket, bottomLever), add(state.position, bottomArm));
        const topGap = grip.topOffset === null ? topReach : sub(topReach, rotate(q, grip.topOffset));
        const bottomGap = grip.bottomOffset === null ? bottomReach : sub(bottomReach, rotate(q, grip.bottomOffset));
        // On a downswing the firm grip keeps the hands' planned pace (feed-forward and damper) but has no position
        // spring (P2b.2b.2a user decision 2026-10-07): a head the turf holds back stays where it is put, so a graze
        // costs the head speed instead of the grip refunding it. A gripped stop keeps the spring: it holds the mallet
        // still.
        const spring = gripped || arc.downswing === undefined;
        let top = spring
            ? add(add(topShare, scale(topGap, g.stiffness)), scale(topLag, g.damping))
            : add(topShare, scale(topLag, g.damping));
        const pull = spring
            ? add(scale(bottomGap, g.stiffness), scale(bottomLag, g.damping))
            : scale(bottomLag, g.damping);
        let bottom = add(bottomShare, across(pull, s));
        const twist =
            twistShare +
            g.twistStiffness * dot(rotationError(path.orientation, q), s) +
            g.twistDamping * dot(spinLag, s);
        // At the limit the hand transmits F_max, and a spring's anchor slides as tangentialForce resets its spring
        // (plan decision 24): the spring alone then carries F_max less the hand's share, and never a stretch that
        // only cancels the damper. A damper alone is capped (design §5).
        let saturated: HandName | null = null;
        const topHeld = heldTo(top, limit);
        if (topHeld !== null) {
            if (spring) {
                const slide = sub(topGap, scale(sub(topHeld, topShare), 1 / g.stiffness));
                grip.topOffset = slid(grip.topOffset, slide, q);
            }
            top = topHeld;
            saturated = "top";
        }
        const bottomHeld = heldTo(bottom, limit);
        if (bottomHeld !== null) {
            if (spring) {
                const slide = sub(across(bottomGap, s), scale(sub(bottomHeld, bottomShare), 1 / g.stiffness));
                grip.bottomOffset = slid(grip.bottomOffset, slide, q);
            }
            bottom = bottomHeld;
            saturated = saturated ?? "bottom";
        }
        // The arm returns a slid anchor under its limit (P2b.2b.2c.2 design §4.1): after this step's force, so a decay
        // never tips a hand over F_max within its own step, and exact for any dt. A hand at its limit slides instead.
        // A held stroke's anchor returns too, as a swung one's does; with no hold every offset is kept as it was.
        const arm = hands.flex.hold;
        if (spring && arm !== null) {
            const decay = exp(0 - dt / (arm.damping / arm.stiffness));
            if (topHeld === null && grip.topOffset !== null) {
                grip.topOffset = scale(grip.topOffset, decay);
            }
            if (bottomHeld === null && grip.bottomOffset !== null) {
                grip.bottomOffset = scale(grip.bottomOffset, decay);
            }
        }
        const firm = load(top, bottom, twist, add(topShare, bottomShare), saturated);
        if (!gripped) {
            return firm;
        }
        // A stop's hold has its own pitch spring and damper (P2b.2b.2c.3a gate stage 2, the hold's pitch impedance).
        // The grip springs alone resist pitch only through their lever r − b: with the drive's hands one hand breadth
        // apart (88 mm) the held head swung about them at a 0.9 s period and a damping ratio near 0.08. This couple
        // gives the hold the firm grip's period and damping ratio in pitch at any spacing, added to the springs, which
        // still place the grips: their pitch share is not separable from that. It acts on the pitch error from the
        // held path (holdPendulum's θ, the planned pivot's ω = 0), as the twist term acts about the shaft, and is
        // sized on I_P about the top hand (pendulumOf), the pivot the held θ is measured about, for the body now
        // held (swungOf). Its magnitude, spring and damper together, is held to the grip's couple (gripCouple;
        // Amendments item 3, ruling 2026-10-28): the most a grip of this firmness and spread can apply, so hands one
        // breadth apart hold the pitch weakly, as they must. The twist couple is not bounded.
        const pitch = heldPitch(
            track.coupling,
            body.inertia.y + body.mass * a * a,
            dot(rotationError(path.orientation, q), track.axis),
            dot(spinLag, track.axis),
            gripCouple(hands, arc.radius),
        );
        return { ...firm, torque: add(firm.torque, scale(track.axis, pitch)) };
    }

    const carried = carryLoad(track, state, t, grip, path, {
        top: topShare,
        dip,
        bottom: bottomShare,
        whole: fed,
        press:
            intent === null
                ? null
                : {
                      top: sub(intent, scale(across(intent, s), a / (a - b))),
                      bottom: scale(across(intent, s), a / (a - b)),
                  },
        checking,
        twist: twistShare,
        pitchInertia: body.inertia.y + body.mass * a * a,
        pitch: pitchNow,
        topArm,
        bottomArm,
        spinLag,
        s,
        topAcceleration: add(
            add(socketAcceleration, cross(angularAcceleration, topLever)),
            cross(w, cross(w, topLever)),
        ),
        bottomAcceleration: add(
            add(socketAcceleration, cross(angularAcceleration, bottomLever)),
            cross(w, cross(w, bottomLever)),
        ),
    });
    return intent === null ? carried : { ...carried, intent };
}
