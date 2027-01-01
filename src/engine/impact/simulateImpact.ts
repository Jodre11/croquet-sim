/**
 * Phase 1 of a shot (P2b.1 design §3). Checks the ContactState and the balls. Solves every linear contact law once:
 * ball–ball once, and the head–turf law once for a tracked drive, from the surface under the head's lowest point
 * (headTurf.ts).
 * Each ball's turf is its bed's law, from the surface where it lies (turfBed.ts bedLawOf; P2b.2b.2b.2a design §4).
 * The face–ball law is the pair's reduced mass and the face's friction, from which each closure sets its own
 * (P2b.2b.2b.2a design §3.3). Prepares a tracked drive once (track.ts). Starts each ball at its static sink on the bed
 * (turfBed.ts staticSink, at its own position), so that the impact does not open with a spurious bounce. Each
 * obstacle's law is solved once: the ball's mass (the obstacle is immovable), the obstacle's material and its own
 * contact time. Integrates the impact and hands the balls over to phase 2.
 */
import { CONTACT_TOLERANCE } from "../detect";
import { add, dot, horizontal, length, scale, sub, vec3, type Vec3 } from "../math/vec3";
import { stateAtTime } from "../sample";
import { simulateFreeMotion } from "../simulate";
import {
    BALL_IDS,
    type BallId,
    type BallState,
    type BallStates,
    type Cylinder,
    type ShotResult,
    type World,
} from "../types";
import { obstaclesOf, rollingLawOf, validateWorld } from "../world";
import { lawFromContactTime } from "./contactLaw";
import { barLaw, hoopBars, pegBar } from "./malletBars";
import { headBottom, headLowestPoint, outsideObstacle } from "./contacts";
import { handover, type HandoverHead } from "./handover";
import { headTurfLawOf } from "./headTurf";
import { rotateInverse } from "./rigidBody";
import { boxDistance } from "./shape";
import {
    integrate,
    integrateStroke,
    TURF_PIT_DEPTH,
    type FollowThrough,
    type ImpactBall,
    type ImpactOptions,
    type ImpactSetup,
} from "./integrate";
import { FREE_STEP, pitchAxis, prepareTrack } from "./track";
import { bedLawOf, staticSink } from "./turfBed";
import type {
    HoopLeft,
    ContactState,
    DriveSample,
    Downswing,
    ForceDrive,
    HeadTurfLaw,
    ImpactResult,
    ImpactRun,
    Lift,
    MalletHead,
    TrackDrive,
} from "./types";

/**
 * Tolerance on |q|² − 1 for a ContactState's orientation, and on a tracked drive's aim and swing plane (P2b.2b.1
 * design §3.6). Numerical, not physical: a few ulps of a normalised vector.
 */
const UNIT_TOLERANCE = 1e-12;

/**
 * Fraction of FREE_STEP by which a downswing table's last full-step sample may miss its bounds. Numerical, not
 * physical: it absorbs rounding in the cut fraction (release + (count − 2)·FREE_STEP lands a few 1e-18 s off).
 */
const END_TOLERANCE = 1e-9;

/**
 * Bound on prepareImpact's placement passes over the obstacles. Numerical, not physical: the overlaps left are within
 * CONTACT_TOLERANCE, so the passes settle in a few; it matches the handover's HANDOVER_PASSES.
 */
const PLACEMENT_PASSES = 64;

/** A ball's static sink (m) on the bed at a position (turfBed.ts staticSink), as sinkSolver solves it. */
export type SinkSolver = (position: Vec3) => number;

/**
 * The head–turf law of a tracked drive, or null for a force table (P2b.2b.2b.3 design §2, §4): the turf under the
 * head's lowest point at t = 0, sampled once (headTurf.ts headTurfLawOf).
 */
function headTurfLaw(contact: ContactState, world: World): HeadTurfLaw | null {
    if (contact.drive.kind === "force") {
        return null;
    }
    return headTurfLawOf(world.lawn.surfaceAt(headBottom(contact, contact.head)));
}

function fail(message: string): never {
    throw new RangeError(message);
}

function positive(value: number, name: string): void {
    if (!(value > 0) || !Number.isFinite(value)) {
        fail(`${name} must be a positive finite number (got ${value})`);
    }
}

function restitution(value: number, name: string): void {
    if (!(value > 0 && value <= 1)) {
        fail(`${name} must lie in (0, 1] (got ${value})`);
    }
}

function friction(value: number, name: string): void {
    if (!(value >= 0) || !Number.isFinite(value)) {
        fail(`${name} must be non-negative (got ${value})`);
    }
}

function finite(v: Vec3, name: string): void {
    if (!Number.isFinite(v.x) || !Number.isFinite(v.y) || !Number.isFinite(v.z)) {
        fail(`${name} must be finite`);
    }
}

function finiteNumber(value: number, name: string): void {
    if (!Number.isFinite(value)) {
        fail(`${name} must be finite (got ${value})`);
    }
}

/** A time (s from t = 0) that must be finite and not negative. */
function notBefore(value: number, name: string): void {
    if (!(value >= 0) || !Number.isFinite(value)) {
        fail(`${name} must be a non-negative finite time (got ${value})`);
    }
}

/** Checks a force table: not empty, starting at t = 0, times increasing strictly, every force finite. */
function validateForce(drive: ForceDrive): void {
    const { samples } = drive;
    if (samples.length === 0 || (samples[0] as DriveSample).t !== 0) {
        fail("drive must start at t = 0");
    }
    samples.forEach((s, i) => {
        finite(s.force, `drive[${i}].force`);
        if (!Number.isFinite(s.t) || (i > 0 && !(s.t > (samples[i - 1] as DriveSample).t))) {
            fail("drive times must increase strictly");
        }
    });
}

/**
 * Checks a tracked drive's downswing (P2b.2b.2a design §3): a negative release; a finite top, a non-negative span;
 * finite hands, Δ_h in the swing plane, Δ_z vertical and the Hermite term T vertical (P2b.2b.2b.2b design §4.1). Then
 * by its representation (P2b.2b.2c.3a design §4.1): with a tempo, the closed form, a positive tempo with release =
 * −tempo and no table; without one, a positive span and a finite table of θ, ω and α of one length, at least 2, whose
 * samples every FREE_STEP from the release end at contact, and the hands' progress, if given, finite and of the
 * table's length.
 */
function validateDownswing(down: Downswing, n: Vec3): void {
    finiteNumber(down.release, "arc.downswing.release");
    if (!(down.release < 0)) {
        fail(`arc.downswing.release must be negative (got ${down.release})`);
    }
    finiteNumber(down.thetaTop, "arc.downswing.thetaTop");
    finiteNumber(down.span, "arc.downswing.span");
    friction(down.span, "arc.downswing.span");
    finite(down.handsTop, "arc.downswing.handsTop");
    finite(down.across, "arc.downswing.across");
    finite(down.drop, "arc.downswing.drop");
    if (!(Math.abs(dot(down.across, n)) <= UNIT_TOLERANCE * length(down.across))) {
        fail("arc.downswing.across must lie in the swing plane");
    }
    if (!(down.drop.x === 0 && down.drop.y === 0)) {
        fail("arc.downswing.drop must be vertical");
    }
    finite(down.tangent, "arc.downswing.tangent");
    if (!(down.tangent.x === 0 && down.tangent.y === 0)) {
        fail("arc.downswing.tangent must be vertical");
    }
    const { tempo, handsProgress } = down;
    if (tempo !== null) {
        if (!(tempo > 0) || down.release !== 0 - tempo || down.theta.length > 0 || handsProgress !== undefined) {
            fail("arc.downswing with a tempo must be closed-form: a positive tempo, release = −tempo, no table");
        }
        return;
    }
    const count = down.theta.length;
    if (!(down.span > 0) || count < 2 || down.omega.length !== count || down.alpha.length !== count) {
        fail("arc.downswing without a tempo must be tabulated: a positive span, θ, ω and α of one length ≥ 2");
    }
    for (let i = 0; i < count; i++) {
        finiteNumber(down.theta[i] as number, `arc.downswing.theta[${i}]`);
        finiteNumber(down.omega[i] as number, `arc.downswing.omega[${i}]`);
        finiteNumber(down.alpha[i] as number, `arc.downswing.alpha[${i}]`);
    }
    if (handsProgress !== undefined) {
        for (const [key, values] of Object.entries(handsProgress)) {
            if (values.length !== count) {
                fail(
                    `arc.downswing.handsProgress.${key} must have the table's ${count} samples (got ${values.length})`,
                );
            }
            for (let i = 0; i < count; i++) {
                finiteNumber(values[i] as number, `arc.downswing.handsProgress.${key}[${i}]`);
            }
        }
    }
    // The last full step lies within one FREE_STEP before contact, give or take END_TOLERANCE of a step.
    const last = down.release + (count - 2) * FREE_STEP;
    if (!(last <= FREE_STEP * END_TOLERANCE && last + FREE_STEP * (1 + END_TOLERANCE) >= 0)) {
        fail("arc.downswing's table must end at contact: its samples every FREE_STEP from the release");
    }
}

/**
 * Checks a tracked drive (P2b.2b.1 design §3.6), in this order: every vector and angle finite; a positive radius,
 * windows and dip duration; non-negative start times, contact time and dip start; a non-negative dip depth; a
 * non-negative reach; aim a horizontal unit vector within UNIT_TOLERANCE; a positive period, a
 * non-negative damping ratio and relaxation time; the bottom hand between the socket and the top hand, both grips in
 * (0, 1], a non-negative arm mass and reach slack, a guide effort in [0, 1]; a pendulumAt, pendulumEffort,
 * handArcLow and slopeHold in [0, 1]; a followThrough, and any settle, of at least 0; a handArcRadius above the reach; a lowPoint, if given, finite; the
 * arc's low point s_low (lowPoint, else handArcLow·handReach) within (2·handReach − handArcRadius, handArcRadius), so that the arc is defined
 * through the push and its finish to the hands' rest (P2b.2b.2c.3b.1 design §5); a flex whose values (its hold's too,
 * if any) are
 * positive, its damping ratio at most 1; a positive pendulumForce (P2b.2b.2b.2b design §6), pushForce,
 * a positive gripLimit (P2b.2b.2b.3 design §5) and every hand–arm chain value (its gate rulings,
 * 2026-10-11); the pivot's
 * velocity and acceleration in the swing plane, their component along the pitch axis within UNIT_TOLERANCE of their
 * size; and a downswing, if given, well formed (validateDownswing). The head need not start on the path.
 */
/** Checks a lift (P2b.2b.2c.3b.1 design §4): a finite start, a positive step, and at least one value, all finite. */
function validateLift(lift: Lift): void {
    finiteNumber(lift.from, "arc.lift.from");
    positive(lift.step, "arc.lift.step");
    if (lift.values.length === 0) {
        fail("arc.lift.values must not be empty");
    }
    lift.values.forEach((value, i) => finiteNumber(value, `arc.lift.values[${i}]`));
}

function validateTrack(drive: TrackDrive): void {
    const { arc, coupling, hands } = drive;
    finite(arc.pivot, "arc.pivot");
    finite(arc.pivotVelocity, "arc.pivotVelocity");
    finite(arc.pivotAcceleration, "arc.pivotAcceleration");
    finite(arc.aim, "arc.aim");
    finiteNumber(arc.theta0, "arc.theta0");
    finiteNumber(arc.omega0, "arc.omega0");
    finiteNumber(arc.alpha, "arc.alpha");
    positive(arc.radius, "arc.radius");
    positive(arc.window, "arc.window");
    positive(arc.handWindow, "arc.handWindow");
    if (arc.holdWindow !== undefined) {
        positive(arc.holdWindow, "arc.holdWindow");
    }
    positive(arc.dip.duration, "arc.dip.duration");
    notBefore(arc.arcStart, "arc.arcStart");
    notBefore(arc.handStart, "arc.handStart");
    notBefore(arc.contactAt, "arc.contactAt");
    notBefore(arc.dip.start, "arc.dip.start");
    friction(arc.dip.depth, "arc.dip.depth");
    friction(arc.handReach, "arc.handReach");
    const { aim } = arc;
    if (!(Math.abs(aim.z) <= UNIT_TOLERANCE && Math.abs(dot(aim, aim) - 1) <= UNIT_TOLERANCE)) {
        fail("arc.aim must be a horizontal unit vector");
    }
    positive(coupling.period, "coupling.period");
    friction(coupling.dampingRatio, "coupling.dampingRatio");
    notBefore(coupling.relaxAt, "coupling.relaxAt");
    positive(coupling.strikePeriod, "coupling.strikePeriod");
    if (!(hands.bottom > 0 && hands.bottom < arc.radius)) {
        fail(`hands.bottom must lie in (0, arc.radius) (got ${hands.bottom})`);
    }
    restitution(hands.gripTension, "hands.gripTension");
    restitution(hands.bottomGrip, "hands.bottomGrip");
    friction(hands.armMass, "hands.armMass");
    friction(hands.reachSlack, "hands.reachSlack");
    if (!(hands.guideEffort >= 0 && hands.guideEffort <= 1)) {
        fail(`hands.guideEffort must lie in [0, 1] (got ${hands.guideEffort})`);
    }
    for (const [name, value] of [
        ["arc.pendulumAt", arc.pendulumAt],
        ["arc.pendulumEffort", arc.pendulumEffort],
        ["arc.handArcLow", arc.handArcLow],
        ["arc.slopeHold", arc.slopeHold],
        ["arc.holdFirmness", arc.holdFirmness],
    ] as const) {
        finiteNumber(value, name);
        if (!(value >= 0 && value <= 1)) {
            fail(`${name} must lie in [0, 1] (got ${value})`);
        }
    }
    finiteNumber(arc.followThrough, "arc.followThrough");
    if (!(arc.followThrough >= 0)) {
        fail(`arc.followThrough must be at least 0 (got ${arc.followThrough})`);
    }
    if (arc.settle !== undefined) {
        finiteNumber(arc.settle, "arc.settle");
        if (!(arc.settle >= 0)) {
            fail(`arc.settle must be at least 0 (got ${arc.settle})`);
        }
    }
    finiteNumber(arc.handArcRadius, "arc.handArcRadius");
    // Checked for a push of no length too, where the arc is never read: a drive that fails it fails either way.
    // Changing that would be a behaviour change and needs its own ruling.
    if (!(arc.handArcRadius > arc.handReach)) {
        fail(`arc.handArcRadius must exceed arc.handReach (got ${arc.handArcRadius} and ${arc.handReach})`);
    }
    if (arc.lowPoint !== undefined) {
        finiteNumber(arc.lowPoint, "arc.lowPoint");
    }
    if (arc.lift !== undefined) {
        validateLift(arc.lift);
    }
    // The push and its finish read the arc from contact (s = 0) to the hands' rest (s = 2·handReach; P2b.2b.2c.3b.1
    // design §5), at s − s_low: the finish's travel must stay on the arc. s_low is lowPoint, else handArcLow·handReach.
    const low = arc.lowPoint ?? arc.handArcLow * arc.handReach;
    const lowest = 2 * arc.handReach - arc.handArcRadius;
    if (!(low > lowest && low < arc.handArcRadius)) {
        const name = arc.lowPoint === undefined ? "arc.handArcLow·handReach" : "arc.lowPoint";
        fail(
            `${name} must lie in (2·handReach − handArcRadius, handArcRadius) = ` +
                `(${lowest}, ${arc.handArcRadius}) m, so that the finish stays on the hands' arc (got ${low})`,
        );
    }
    const { hold, ...flexValues } = hands.flex;
    const held = hold === null ? [] : Object.entries(hold).map(([key, value]) => [`hold.${key}`, value] as const);
    for (const [key, value] of [...Object.entries(flexValues), ...held]) {
        finiteNumber(value, `hands.flex.${key}`);
        positive(value, `hands.flex.${key}`);
    }
    if (!(hands.flex.dampingRatio <= 1)) {
        fail(`hands.flex.dampingRatio must lie in (0, 1] (got ${hands.flex.dampingRatio})`);
    }
    finiteNumber(hands.pendulumForce, "hands.pendulumForce");
    positive(hands.pendulumForce, "hands.pendulumForce");
    finiteNumber(hands.pushForce, "hands.pushForce");
    positive(hands.pushForce, "hands.pushForce");
    positive(hands.pushBodyMass, "hands.pushBodyMass");
    finiteNumber(hands.gripLimit, "hands.gripLimit");
    positive(hands.gripLimit, "hands.gripLimit");
    for (const [key, value] of Object.entries(hands.chain)) {
        finiteNumber(value, `hands.chain.${key}`);
        positive(value, `hands.chain.${key}`);
    }
    const n = pitchAxis(aim);
    if (!(Math.abs(dot(arc.pivotVelocity, n)) <= UNIT_TOLERANCE * length(arc.pivotVelocity))) {
        fail("arc.pivotVelocity must lie in the swing plane");
    }
    if (!(Math.abs(dot(arc.pivotAcceleration, n)) <= UNIT_TOLERANCE * length(arc.pivotAcceleration))) {
        fail("arc.pivotAcceleration must lie in the swing plane");
    }
    if (arc.downswing !== undefined) {
        validateDownswing(arc.downswing, n);
    }
}

/**
 * Distance (m) from `centre` to the solid head, or 0 inside it (P2b.2b.2b.2c design §3.4): a cylinder's faces, rims and
 * barrel (axis = body x, half-length L/2, radius r), or a rounded box's whole surface. It covers what `faceContact`
 * does not (it misses the barrel and accepts a rim overlap as OFF_FACE).
 */
function headDistance(contact: ContactState, centre: Vec3): number {
    const p = rotateInverse(contact.orientation, sub(centre, contact.position));
    const { shape } = contact.head;
    if (shape.kind === "box") {
        return Math.max(boxDistance(shape, contact.head.length, p).distance, 0);
    }
    const axial = Math.max(Math.abs(p.x) - contact.head.length / 2, 0);
    const radial = Math.max(Math.sqrt(p.y * p.y + p.z * p.z) - shape.radius, 0);
    return Math.sqrt(axial * axial + radial * radial);
}

/**
 * Checks the head's shape (P2b.2b.2b.2c design §3.1): a cylinder's positive radius; a box's positive half-extents and
 * an edge radius in [0, min(h_y, h_z, L/2)).
 */
function validateShape(head: MalletHead): void {
    const { shape } = head;
    if (shape.kind === "cylinder") {
        positive(shape.radius, "head.shape.radius");
        return;
    }
    positive(shape.halfWidth, "head.shape.halfWidth");
    positive(shape.halfHeight, "head.shape.halfHeight");
    friction(shape.edgeRadius, "head.shape.edgeRadius");
    const limit = Math.min(shape.halfWidth, shape.halfHeight, head.length / 2);
    if (!(shape.edgeRadius < limit)) {
        fail(`head.shape.edgeRadius must lie in [0, ${limit}) m (got ${shape.edgeRadius})`);
    }
}

/**
 * A SinkSolver for `world`'s ball on its lawn: solves the sink at a position once and remembers it. Call it only at a
 * position whose turf validateImpact checks (bedModulus, bedRecovery); elsewhere staticSink may throw or mislead.
 */
export function sinkSolver(world: World): SinkSolver {
    const { ball, gravity, lawn } = world;
    const solved = new Map<string, number>();
    return (p) => {
        const key = `${p.x} ${p.y}`;
        let sink = solved.get(key);
        if (sink === undefined) {
            sink = staticSink(p.x, p.y, ball.radius, ball.mass * gravity, bedLawOf(lawn.surfaceAt(p)));
            solved.set(key, sink);
        }
        return sink;
    };
}

/**
 * Throws a RangeError if the impact's input is invalid (design §3):
 * - a ball not at rest on the turf;
 * - two balls overlapping, or a ball overlapping an obstacle, by more than CONTACT_TOLERANCE (a ball touching one is
 *   accepted, and prepareImpact starts it at zero gap);
 * - turf under a ball with a non-positive or non-finite bedModulus or bedRecovery (the bed, P2b.2b.2b.2a design §4.6);
 * - the head (a cylinder's faces, rims or barrel, or a box's surface) in a ball at its static sink on the bed
 *   (turfBed.ts staticSink, at its own position), or in the turf, at t = 0;
 * - a force table that is empty, does not start at 0 or does not increase strictly;
 * - a tracked drive whose arc, coupling or hands are out of range (P2b.2b.1 design §3.6; the head need not start on
 *   its path);
 * - for a tracked drive, turf under the head's lowest point with a non-positive or non-finite bedModulus, bedRecovery,
 *   turfYield or turfMatStrength (the head–turf law, P2b.2b.2b.3 design §4);
 * - a non-positive mass, inertia, length, radius or ball–ball contact time; a box head's half-extents or edge radius
 *   out of range; a force table whose head is not a cylinder; a shaft of non-positive length or negative mass; a
 *   force table whose shaft has mass;
 * - a restitution outside (0, 1] (ball–ball, ball–upright, peg) or a negative friction;
 * - a non-unit orientation.
 * A ball's sink comes from `sink`, called only once its turf has been checked; pass prepareImpact the same solver
 * so that each ball's sink is solved once.
 */
export function validateImpact(
    contact: ContactState,
    balls: BallStates,
    world: World,
    sink: SinkSolver = sinkSolver(world),
): void {
    const { head, face } = contact;
    const R = world.ball.radius;
    positive(head.mass, "head.mass");
    positive(head.inertia.x, "head.inertia.x");
    positive(head.inertia.y, "head.inertia.y");
    positive(head.inertia.z, "head.inertia.z");
    positive(head.length, "head.length");
    validateShape(head);
    finite(head.socket, "head.socket");
    positive(head.shaft.length, "head.shaft.length");
    friction(head.shaft.mass, "head.shaft.mass");
    friction(face.friction, "face.friction");
    positive(world.ballBallContactTime, "ballBallContactTime");
    restitution(world.ballBall.restitution, "ballBall.restitution");
    restitution(world.ballUpright.restitution, "ballUpright.restitution");
    restitution(world.peg.material.restitution, "peg.material.restitution");
    finite(contact.position, "position");
    finite(contact.velocity, "velocity");
    finite(contact.angularVelocity, "angularVelocity");
    const q = contact.orientation;
    if (!(Math.abs(q.w * q.w + q.x * q.x + q.y * q.y + q.z * q.z - 1) <= UNIT_TOLERANCE)) {
        fail("orientation must be a unit quaternion");
    }
    if (contact.drive.kind === "force") {
        validateForce(contact.drive);
        if (head.shape.kind !== "cylinder") {
            fail("a force table's head must be a cylinder, the bare round head (P2b.2b.2b.2c design §4.2)");
        }
        if (head.shaft.mass !== 0) {
            fail("a force table's shaft must have no mass: force tables step the bare head (P2b.2b.2b.2c design §4.2)");
        }
    } else {
        validateTrack(contact.drive);
        const surface = world.lawn.surfaceAt(headBottom(contact, head));
        positive(surface.bedModulus, "bedModulus under the head");
        positive(surface.bedRecovery, "bedRecovery under the head");
        positive(surface.headBed?.modulus ?? surface.bedModulus, "headBed.modulus under the head");
        positive(surface.headBed?.recovery ?? surface.bedRecovery, "headBed.recovery under the head");
        positive(surface.turfYield, "turfYield under the head");
        positive(surface.turfMatStrength, "turfMatStrength under the head");
    }
    if (headLowestPoint(contact, head) < 0) {
        fail("head penetrates the turf");
    }
    const present = BALL_IDS.filter((id) => balls[id]);
    const obstacles = obstaclesOf(world);
    present.forEach((id, i) => {
        const { position: p, velocity: v, angularVelocity: w } = balls[id] as BallState;
        const still = v.x === 0 && v.y === 0 && v.z === 0 && w.x === 0 && w.y === 0 && w.z === 0;
        if (!still || p.z !== R || !Number.isFinite(p.x) || !Number.isFinite(p.y)) {
            fail(`ball ${id} is not at rest on the turf`);
        }
        const surface = world.lawn.surfaceAt(p);
        positive(surface.bedModulus, `bedModulus at ball ${id}`);
        positive(surface.bedRecovery, `bedRecovery at ball ${id}`);
        if (surface.bedRelaxation !== undefined) {
            positive(surface.bedRelaxation.share, `bedRelaxation.share at ball ${id}`);
            positive(1 - surface.bedRelaxation.share, `1 - bedRelaxation.share at ball ${id}`);
            positive(surface.bedRelaxation.time, `bedRelaxation.time at ball ${id}`);
        }
        friction(surface.slidingFriction, `slidingFriction at ball ${id}`);
        for (const o of obstacles) {
            if (length(horizontal(sub(p, o.centre))) - R - o.radius < 0 - CONTACT_TOLERANCE) {
                fail(`ball ${id} overlaps ${o.id}`);
            }
        }
        for (const other of present.slice(i + 1)) {
            if (length(sub(p, (balls[other] as BallState).position)) - 2 * R < 0 - CONTACT_TOLERANCE) {
                fail(`balls ${id} and ${other} overlap`);
            }
        }
        // The whole head, with CONTACT_TOLERANCE: a face exactly touching the ball is valid at any orientation.
        // Checked where the impact starts the ball, at its static sink (prepareImpact): a face tilted upwards that
        // touches the ball at z = R would otherwise start pressed sink·n_z into it.
        if (headDistance(contact, vec3(p.x, p.y, R - sink(p))) < R - CONTACT_TOLERANCE) {
            fail(`head penetrates ball ${id}`);
        }
    });
}

/**
 * Solves every law and places each ball at its static sink on the bed (turfBed.ts staticSink, at its own position),
 * where a fresh bed's cells carry exactly its weight; each ball's entry carries its bed's law. A tracked drive is
 * prepared once (prepareTrack): its windows' end states, its reach, its swung body and, wherever the slope is not fully
 * held (λ < 1), its free pendulum's table. Touching balls stay touching: their sinks differ only with their offsets
 * on the lattice, by up to about 8 µm on the default lawn, so they part by at most Δz²/(4R), about 3e-10 m. Input
 * must have passed validateImpact. A ball touching an obstacle, which validateImpact accepts within
 * CONTACT_TOLERANCE, is moved horizontally outward until its penetration is at most zero (at most CONTACT_TOLERANCE):
 * a closed pair from t = 0 would hold the impact open against turf friction and fake a crush on a legal stroke
 * (P2b.2a design §4). Correcting for one obstacle can push the ball back into another, so the ordered pass over the
 * obstacles repeats until a pass moves nothing, at most PLACEMENT_PASSES times; a ball clear after the first pass is
 * not moved again. Throws an Error if the last pass still moved a ball, i.e. the placement did not settle. A ball's
 * sink comes from `sink` (validateImpact's solver, so that it is solved once).
 */
export function prepareImpact(
    contact: ContactState,
    balls: BallStates,
    world: World,
    sink: SinkSolver = sinkSolver(world),
): ImpactSetup {
    const { ball, gravity } = world;
    const obstacles = obstaclesOf(world);
    const entries: ImpactBall[] = [];
    for (const id of BALL_IDS) {
        const s = balls[id];
        if (!s) {
            continue;
        }
        const surface = world.lawn.surfaceAt(s.position);
        const law = bedLawOf(surface);
        let position = vec3(s.position.x, s.position.y, s.position.z - sink(s.position));
        let settled = false;
        for (let pass = 0; pass < PLACEMENT_PASSES && !settled; pass++) {
            settled = true;
            for (const o of obstacles) {
                const next = outsideObstacle(position, ball.radius, o);
                if (next !== position) {
                    position = next;
                    settled = false;
                }
            }
        }
        if (!settled) {
            throw new Error(`placing ball ${id} clear of the obstacles did not settle in ${PLACEMENT_PASSES} passes`);
        }
        entries.push({
            id,
            state: { ...s, position },
            turf: law,
            rolling: rollingLawOf(world, surface),
        });
    }
    const faceMass = (contact.head.mass * ball.mass) / (contact.head.mass + ball.mass);
    return {
        head: contact.head,
        start: {
            position: contact.position,
            orientation: contact.orientation,
            velocity: contact.velocity,
            angularVelocity: contact.angularVelocity,
        },
        drive: contact.drive.kind === "force" ? contact.drive : prepareTrack(contact.drive, contact.head, gravity),
        face: { mass: faceMass, friction: contact.face.friction },
        ballBall: lawFromContactTime(
            ball.mass / 2,
            world.ballBall.restitution,
            world.ballBallContactTime,
            world.ballBall.friction,
        ),
        ball,
        gravity,
        balls: entries,
        obstacles: obstacles.map((o, i) => {
            // Each hoop's two wires come first, in hoop order (obstaclesOf).
            const hoop = world.hoops[i >> 1];
            return {
                id: o.id,
                centre: o.centre,
                radius: o.radius,
                law: lawFromContactTime(ball.mass, o.material.restitution, o.contactTime, o.material.friction),
                ...(hoop?.make === undefined ? {} : { wire: { hoop, side: i % 2 === 0 ? 1 : -1 } }),
            };
        }),
        headTurf: headTurfLaw(contact, world),
        ...(contact.drive.kind === "force" ? {} : { bars: barsOf(contact, world) }),
    };
}

/** What the mallet of `contact` may hit in `world`: every hoop's wires and crown, and the peg. */
function barsOf({ head }: ContactState, { hoops, peg, ballUpright }: World): NonNullable<ImpactSetup["bars"]> {
    return [
        ...hoops.flatMap((hoop) => {
            const law = barLaw(head, ballUpright.restitution, hoop.contactTime);
            return hoopBars(hoop).map((bar) => ({ bar, law }));
        }),
        { bar: pegBar(peg), law: barLaw(head, peg.material.restitution, peg.contactTime) },
    ];
}

/**
 * The deepest head overlap (m) the handover may clear from a ball (P2b.2b.2b.2b design §5), the lift it was given. The
 * handover sets a ball in the turf on the lawn (z = R), lifting it by its depth R − z at the impact's end, and the head
 * over it then overlaps by up to that lift: `depth` (m, zero or negative for a ball at or above R). A ball that ended
 * deeper than its static sink `sink` (m) is lifted by that depth, capped at TURF_PIT_DEPTH, the depth past which the
 * integrator flags a pit as a result to look at; one at or above the lawn, or shallower than its static sink, keeps
 * the static sink. Plus CONTACT_TOLERANCE.
 */
export function handoverLimit(depth: number, sink: number): number {
    return Math.max(sink, Math.min(depth, TURF_PIT_DEPTH)) + CONTACT_TOLERANCE;
}

/**
 * What the handover clears the balls from: every obstacle but the wires of `hoops`. A ball may end the impact where such
 * a wire stands at rest, the wire being bent away from it: phase 2 plays it on from there.
 */
function standingStill(world: World, hoops: readonly HoopLeft[]): readonly Cylinder[] {
    return obstaclesOf(world).filter((o) => !hoops.some(({ id }) => o.id.startsWith(`${id}/`)));
}

/**
 * The impact's result: `run` with its balls handed over to phase 2 (design §6). A tracked drive's head is cleared from
 * the balls too (P2b.2b.2b.2b design §5), each ball's limit handoverLimit, its actual lift (its depth R − z at the
 * impact's end, at least its static sink at its starting position), and an impact stopped at its cap leaves a ball the
 * head still bears on beyond the rule; a force table's head is its face alone, so it is not.
 */
function handedOver(
    run: ImpactRun,
    world: World,
    contact: ContactState,
    balls: BallStates,
    sink: SinkSolver,
): ImpactResult {
    let mallet: HandoverHead | null = null;
    if (contact.drive.kind === "track") {
        const limits: Partial<Record<BallId, number>> = {};
        for (const id of BALL_IDS) {
            const b = balls[id];
            const ended = run.balls[id];
            if (b !== undefined && ended !== undefined) {
                limits[id] = handoverLimit(world.ball.radius - ended.position.z, sink(b.position));
            }
        }
        const capped = run.events.some((e) => e.kind === "impact-cap");
        mallet = { state: run.head, head: contact.head, limits, capped };
    }
    const handed = handover(run.balls, world.ball.radius, standingStill(world, run.hoops ?? []), undefined, mallet);
    return { ...run, handover: handed.balls, overlapCorrection: handed.overlapCorrection };
}

/** The halt margin (m) of followProjection's phase 2: far past any lawn, so that no ball halts in a follow-through. */
export const PROJECTION_HALT_MARGIN = 1e3;

/**
 * The follow-through's catch projection on `world` (soft follow-through design §2.1): the balls `dt` after the impact's
 * end, placed by the handover and carried on by phase 2 with no head. Phase 2 is run once per set of balls. Where the
 * handover or phase 2 rejects them, the balls are carried on in a straight line at their velocity. The boundary does
 * not halt them (PROJECTION_HALT_MARGIN): a halted ball would stand where it crossed, for the head to catch.
 */
export function followProjection(world: World): NonNullable<ImpactSetup["project"]> {
    const runs = new WeakMap<BallStates, ShotResult | null>();
    const R = world.ball.radius;
    const unbounded: World = { ...world, haltMargin: PROJECTION_HALT_MARGIN };
    return (balls, dt, hoops = []) => {
        let result = runs.get(balls);
        if (result === undefined) {
            try {
                const placed = handover(balls, R, standingStill(world, hoops)).balls;
                result = simulateFreeMotion(placed, unbounded, undefined, { hoops });
            } catch {
                result = null;
            }
            runs.set(balls, result);
        }
        const out: Partial<Record<BallId, BallState>> = {};
        for (const id of BALL_IDS) {
            const b = balls[id];
            if (b !== undefined) {
                out[id] =
                    result === null
                        ? { ...b, position: add(b.position, scale(b.velocity, dt)) }
                        : stateAtTime(result, id, dt);
            }
        }
        return out;
    };
}

/**
 * Simulates the impact of `contact` on the balls at rest (design §3): validates, prepares, integrates and hands over.
 * Throws a RangeError on invalid input (validateImpact). Wiring into a whole shot is P2b.2's `simulateShot`.
 */
export function simulateImpact(
    contact: ContactState,
    balls: BallStates,
    world: World,
    options: ImpactOptions = {},
): ImpactResult {
    validateWorld(world);
    const sink = sinkSolver(world);
    validateImpact(contact, balls, world, sink);
    return handedOver(
        integrate({ ...prepareImpact(contact, balls, world, sink), project: followProjection(world) }, options),
        world,
        contact,
        balls,
        sink,
    );
}

/**
 * Simulates a tracked stroke's impact, as simulateImpact, and its follow-through (P2b.2b.2a design §4.1). Throws a
 * RangeError for a force table, or on invalid input.
 */
export function simulateStroke(
    contact: ContactState,
    balls: BallStates,
    world: World,
    options: ImpactOptions = {},
): { readonly result: ImpactResult; readonly follow: FollowThrough } {
    if (contact.drive.kind !== "track") {
        fail("simulateStroke needs a tracked drive");
    }
    validateWorld(world);
    const sink = sinkSolver(world);
    validateImpact(contact, balls, world, sink);
    const { run, follow } = integrateStroke(
        { ...prepareImpact(contact, balls, world, sink), project: followProjection(world) },
        options,
        true,
    );
    return { result: handedOver(run, world, contact, balls, sink), follow: follow as FollowThrough };
}
