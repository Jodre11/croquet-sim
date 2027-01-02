/**
 * A play's frames for the side-on viewer (side-on viewer spec §3.1, §3.4; plan Task 4): the map's play at a given hold
 * with a watch recording, as the retired prototype (`scripts/sideOnExport.ts`) did, the head's pose, both hands, the
 * balls, the turf's and the face's force per frame, and the trajectory around them; then the balls' roll-out to rest on
 * the lawn read. Not part of the engine.
 */
import { faceKey, headLowestPoint } from "../engine/impact/contacts";
import type { ImpactProbe } from "../engine/impact/integrate";
import { rotate } from "../engine/impact/rigidBody";
import { faceHalfHeight } from "../engine/impact/shape";
import type { HeadState, TrackDrive } from "../engine/impact/types";
import { ZERO, add, dot, length, scale, sub, vec3, type Vec3 } from "../engine/math/vec3";
import { stateAtTime } from "../engine/sample";
import { simulateFreeMotion } from "../engine/simulate";
import { strokeTrajectory } from "../engine/swing/trajectory";
import { BALL_IDS, type BallId, type BallState, type BallStates, type ShotResult } from "../engine/types";
import { defaultWorld, obstaclesOf } from "../engine/world";
import {
    NOTHING,
    PEG,
    STILL,
    besideHit,
    liesIn,
    liesInOther,
    malletReaches,
    metInStrike,
    metOnTheWay,
    shookBall,
    toldFaults,
    touchesIn,
    withStrike,
    type Near,
    type ToldFault,
} from "./among";
import { allOn, courtFrame, courtRead, nameOf, targetAt, type CourtBall, type CourtPoint, type Running } from "./court";
import { stoppedShort } from "./finish";
import { GOAL_LEAST, HAMPERS_WITHIN, atGoal, goalWorld, type AtGoal, type Goal } from "./goal";
import { hitsOf, type BallHit } from "./hits";
import { kindOf, knocksInRoll, knocksInStrike, type KnockKind, type Met } from "./knocks";
import { openWorld } from "./lawn";
import {
    FOURTH_ID,
    THIRD_ID,
    playJudged,
    type Among,
    type MapPlan,
    type MapSample,
    type MapType,
    type PlayWatch,
    type StrokeExtras,
} from "./play";
import { RUSH_LEAST, rushBall, rushRead, type RushRead } from "./rush";
import { TOUCHING } from "./third";

const UP = vec3(0, 0, 1);

/** The world the play's impact is on (the map's: the 10 s open lawn). */
const WORLD = openWorld(10);

/** Numerical, not physical: the frames' spacing (s) before, through and after the impact (the prototype's). */
export const SWING_STEP = 4e-3;
export const IMPACT_STEP = 1e-4;
export const FOLLOW_STEP = 2e-3;

/** The least time (s) the play runs on after the impact, the mallet's finish permitting a longer one. */
export const DEPARTURE = 0.25;

/** Numerical, not physical: the frames' spacing (s) through the balls' roll-out to rest, the mallet held still. */
export const ROLL_STEP = 2e-2;

/** Numerical: how much further apart (m) than TOUCHING a stroke's balls may be worked out to lie, and still be joined. */
const JOINED = 1e-4;

/** How long (s) before and after the balls of a rush meet the frames stay FOLLOW_STEP apart: past the balls' hops. */
const RUSH_BEFORE = 0.05;
const RUSH_AFTER = 0.3;

/** A point in the aim's vertical plane (m): along aim from the striker's start, and up. */
export interface SidePoint {
    readonly x: number;
    readonly z: number;
}

/** A point on the lawn (m): along aim from the striker's start, and across it (left positive). */
export interface LawnPoint {
    readonly along: number;
    readonly across: number;
}

/**
 * The head's centre and its pitch (rad, the head's axis above horizontal); and seen from above, how far across the aim it
 * is (m) and points (rad), left positive.
 */
export interface HeadPose extends SidePoint {
    readonly pitch: number;
    readonly across: number;
    readonly yaw: number;
}

/** One frame (spec §3.4): times in s from the planned contact, positions in the aim's vertical plane. */
export interface Frame {
    readonly t: number;
    readonly head: HeadPose;
    /** The top and bottom hands on the shaft. */
    readonly top: SidePoint;
    readonly bottom: SidePoint;
    /** The head's lowest point's height (m), below 0 in the turf. */
    readonly low: number;
    /**
     * The striker's ball, then the croqueted or rushed ball where there is one, then the third and the fourth where there
     * are any; and the same balls on the lawn, seen from above.
     */
    readonly balls: readonly SidePoint[];
    readonly lawn: readonly LawnPoint[];
    /** The balls not in the stroke, on the lawn, where the play has any. */
    readonly others?: readonly LawnPoint[];
    /**
     * Each ball's angle turned (rad) about the axis across aim since the first frame, in `balls`' order: positive is
     * forward roll, the top moving along aim (comparison mode plan, task 4).
     */
    readonly spin: readonly number[];
    /** The turf's force on the head and the face's normal force on the striker's ball (N); 0 outside the impact. */
    readonly turf: number;
    readonly face: number;
}

/** A ball's departure from the handover (m/s), along aim, across it (left positive) and up. */
export interface Departure {
    readonly along: number;
    readonly across: number;
    readonly up: number;
}

/** One knock to be heard: when (s from the planned contact), of what, closing how fast (m/s), and where. */
export interface Knock {
    readonly t: number;
    readonly kind: KnockKind;
    readonly speed: number;
    readonly at: LawnPoint;
}

/** playFrames's result. */
export interface FramedPlay {
    readonly sample: MapSample;
    /** Where planning rejected the set-up: the planner's message, with no frames. */
    readonly rejected: string | null;
    readonly frames: readonly Frame[];
    readonly head: { readonly length: number; readonly halfHeight: number; readonly shaft: number };
    readonly radius: number;
    readonly flags: readonly string[];
    readonly events: readonly { readonly kind: string; readonly t: number }[];
    /** The judge's re-contacts after the parting (s from the planned contact), for the flags (decision 6). */
    readonly recontacts: readonly { readonly start: number; readonly end: number; readonly fault: boolean }[];
    /** When a hand first slipped in the follow-through (s), null where none did. */
    readonly slipAt: number | null;
    readonly release: number;
    readonly impactStart: number;
    readonly impactEnd: number;
    /** The mallet's finish (s from the planned contact), at least DEPARTURE after the impact. */
    readonly strokeEnd: number;
    /** When the striker's ball has settled to rolling (s from the planned contact), settledAt's. */
    readonly settled: number;
    /** The play's end (s from the planned contact): every ball at rest on the lawn read. */
    readonly finish: number;
    /** The balls' departures, striker's first. */
    readonly departures: readonly Departure[];
    /** The rush, its `at` in s from the planned contact; null where none was asked for or the balls never met. */
    readonly rush: PlayedRush | null;
    /** What a croquet stroke's third ball did; null where it has none. */
    readonly third: PlayedThird | null;
    /** What a cannon's fourth ball did, likewise. */
    readonly fourth: PlayedThird | null;
    /** What the balls did at a hoop or the peg; null where there is none. */
    readonly goal: PlayedGoal | null;
    /** The balls not in the stroke, in a frame's order, and how far (m) each finished from where it lay. */
    readonly others: readonly { readonly id: BallId; readonly travel: number }[];
    /** What each ball did on the real court, in a frame's order, `others` last; null on the open lawn. */
    readonly court: readonly CourtBall[] | null;
    /**
     * Which balls hit which, in order: each pair's first meeting, but not of two that lay touching as the stroke began, nor
     * once either has left the court or met the top of a hoop.
     */
    readonly hits: readonly BallHit[];
    /** Every knock, in order, however faint: the mallet's on a ball or a hoop, and the balls' (knocks.ts). */
    readonly knocks: readonly Knock[];
    /** The faults in what the mallet did to the ball. */
    readonly faults: readonly ToldFault[];
    /** Whether a hoop or the peg, met in the strike, or the stance hampers the stroke (Law 29.2.3). */
    readonly hampered: boolean;
    /**
     * Whether the striker's ball, sent back by a hoop or the peg once it is clear of the mallet, meets it again before the
     * stroke is over: a second hit, which is not played.
     */
    readonly ballReturns: boolean;
    /** The court's hoops, or its peg, that the mallet hits. */
    readonly malletMeets: readonly string[];
    /** Those of them it would have hit on its way to the ball, which is played as though it had not. */
    readonly malletEarly: readonly string[];
}

/** A hoop or the peg as played: `balls` as a frame lists them, and `at` (s) the first strike on it, Infinity for none. */
export interface PlayedGoal {
    readonly kind: Goal["kind"];
    /** Which of the court's it is; null on the open lawn. */
    readonly id: string | null;
    readonly at: number;
    readonly balls: readonly AtGoal[];
    /** Whether the mallet hits it. */
    readonly malletMeets: boolean;
    /**
     * Whether it hampers the stroke and the mallet marks the lawn: a fault if the mark could affect a later stroke (Law
     * 29.1.14).
     */
    readonly marksLawn: boolean;
}

/** A third or fourth ball as played: how far it finished from where it lay (m), and in what direction off the aim (rad, left positive). */
export interface PlayedThird {
    readonly travel: number;
    readonly direction: number;
}

/** A rush as played: what the balls did, and whether the mallet's follow-through reached the striker's ball again. */
export interface PlayedRush extends RushRead {
    readonly malletMeets: boolean;
}

/** One recorded impact step. */
interface Step {
    readonly t: number;
    readonly head: HeadState;
    readonly balls: readonly BallState[];
    readonly turf: number;
    readonly face: number;
}

/** What the watch keeps of the run. */
interface Watched {
    readonly steps: readonly Step[];
    readonly slipAt: number | null;
    readonly run: Parameters<PlayWatch["played"]>[0];
    readonly stroke: Parameters<PlayWatch["played"]>[1];
    readonly setup: Parameters<PlayWatch["played"]>[2];
}

/**
 * `frames` with each `spin` read as a rate (rad/s) replaced by the angle turned since the first frame, by the
 * trapezium rule over the frames' steps.
 */
export function turned(frames: readonly Frame[]): Frame[] {
    let angles: number[] = [];
    return frames.map((f, k) => {
        const before = frames[k - 1];
        angles =
            before === undefined
                ? f.spin.map(() => 0)
                : f.spin.map(
                      (rate, i) => (angles[i] ?? 0) + ((rate + (before.spin[i] ?? rate)) / 2) * (f.t - before.t),
                  );
        return { ...f, spin: angles };
    });
}

/** How long (s) a ball rolls, or lies still, before it has settled: a meeting any sooner is still to be watched. */
const SETTLING = 0.5;

/**
 * When `ball` has settled to rolling, or to rest, in `events` (s): down on the lawn, done with skidding, and not about to
 * be sent skidding or hopping again by another ball, a hoop or the peg.
 */
export function settledAt(events: ShotResult["events"], ball: BallId): number {
    let since: number | null = null;
    for (const event of events) {
        if (event.kind !== "phase" || event.ball !== ball) {
            continue;
        }
        const settles = event.phase === "rolling" || event.phase === "stationary";
        if (settles) {
            since ??= event.t;
        } else if (since !== null) {
            if (event.t - since >= SETTLING) {
                return since;
            }
            since = null;
        }
    }
    return since ?? 0;
}

/** A watch recording each pass's impact steps every IMPACT_STEP, and the first slip; the last pass's are kept. */
function frameWatch(): { readonly watch: PlayWatch; readonly watched: () => Watched | null } {
    // The face's key is the striker's: every map set-up's striker is blue (canonicalSetup).
    const key = faceKey("blue");
    let steps: Step[] = [];
    let slipAt: number | null = null;
    let kept: Watched | null = null;
    const watch: PlayWatch = {
        probeFor(): ImpactProbe {
            steps = [];
            slipAt = null;
            let next = 0;
            return {
                step(s) {
                    if (s.t >= next) {
                        next = s.t + IMPACT_STEP;
                        const face = s.contacts.find((c) => c.key === key && c.normalForce > 0);
                        const turf =
                            s.headTurf === undefined ? 0 : Math.hypot(s.headTurf.x, s.headTurf.y, s.headTurf.z);
                        steps.push({ t: s.t, head: s.head, balls: s.balls, turf, face: face?.normalForce ?? 0 });
                    }
                },
                follow(s) {
                    if (slipAt === null && (s.offsets.top !== null || s.offsets.bottom !== null)) {
                        slipAt = s.t;
                    }
                },
            };
        },
        played(run, stroke, setup) {
            kept = { steps, slipAt, run, stroke, setup };
        },
    };
    return { watch, watched: () => kept };
}

/**
 * `plan` of `type` at power `power` played once at hold `firmness` as the map plays it (playJudged), with its frames
 * (spec §3.1): the swing every SWING_STEP up to the impact, the impact every IMPACT_STEP, the follow-through every
 * FOLLOW_STEP, and the balls' roll-out to rest every ROLL_STEP, the balls rolled from the handover on `lawn` throughout
 * (simulateFreeMotion, as the sample's read). The sample is
 * playSample(type, plan, power, [lawn], firmness)'s: the impact on the 10 s lawn, the roll read on `lawn` (s).
 * `extras` are mapSetup's (the viewer's inputs beyond the plan). With `extras.court` the balls roll out on the real court
 * from there, among its hoops, peg and boundary, and with `extras.others` the balls lying about it. Where a ball meets a
 * hoop, the peg or another ball before the strike is over, the strike is played again among them (among.ts); the sample is
 * then that play's, but for what it reads on the open lawn.
 */
export function playFrames(
    type: MapType,
    plan: MapPlan,
    power: number,
    firmness: number,
    lawn = 10,
    extras: StrokeExtras = {},
): FramedPlay {
    if (extras.rush !== undefined && (type !== "single-ball" || extras.rush.ahead < RUSH_LEAST)) {
        throw new RangeError(`playFrames: a rush is a single-ball stroke on a ball at least ${RUSH_LEAST} m ahead`);
    }
    const { court } = extras;
    const aimedAt = court === undefined ? null : targetAt(court);
    const goal = court === undefined ? extras.goal : aimedAt?.goal;
    if (court === undefined && goal !== undefined && goal.ahead < GOAL_LEAST) {
        throw new RangeError(`playFrames: a hoop or the peg stands at least ${GOAL_LEAST} m ahead`);
    }
    const { watch, watched } = frameWatch();
    const open = playJudged(type, plan, power, [lawn], firmness, 0, watch, extras);
    const first = watched();
    const empty = {
        sample: open.sample,
        frames: [],
        head: { length: 0, halfHeight: 0, shaft: 0 },
        radius: WORLD.ball.radius,
        flags: [],
        events: [],
        recontacts: [],
        slipAt: null,
        release: 0,
        impactStart: 0,
        impactEnd: 0,
        strokeEnd: 0,
        settled: 0,
        finish: 0,
        departures: [],
        rush: null,
        third: null,
        fourth: null,
        goal: null,
        others: [],
        court: null,
        hits: [],
        knocks: [],
        faults: [],
        hampered: false,
        ballReturns: false,
        malletMeets: [],
        malletEarly: [],
    };
    if (first === null) {
        return { ...empty, rejected: open.sample.reason ?? "not played" };
    }
    // The stroke as set up, whatever lies about it.
    const own = first.setup;
    const { aim } = (first.stroke.contact.drive as TrackDrive).arc;
    const left = vec3(-aim.y, aim.x, 0);
    const start = (own.balls[own.striker] as BallState).position;
    const thirdId = extras.third === undefined ? undefined : THIRD_ID;
    const fourthId = extras.third?.fourth === undefined ? undefined : FOURTH_ID;
    const further = [thirdId, fourthId].filter((id) => id !== undefined);
    const target = extras.rush === undefined ? undefined : rushBall(extras.rush, start, aim, WORLD.ball.radius);
    const targetId = BALL_IDS.find((id) => own.balls[id] === undefined) as BallId;
    const frame = court === undefined ? null : courtFrame(court, start, aim);
    // The balls not in the stroke take the ids it leaves, and lie on the court itself.
    const ownIds = BALL_IDS.filter((id) => own.balls[id] !== undefined);
    const strokeIds = target === undefined ? ownIds : [...ownIds, targetId];
    const otherIds = BALL_IDS.filter((id) => !strokeIds.includes(id)).slice(
        0,
        frame === null ? 0 : (extras.others ?? []).length,
    );
    const lying = Object.fromEntries(
        otherIds.map((id, i) => {
            const { x, y } = (extras.others ?? [])[i] as CourtPoint;
            return [id, { position: vec3(x, y, WORLD.ball.radius), velocity: ZERO, angularVelocity: ZERO }];
        }),
    ) as BallStates;
    const world =
        frame !== null
            ? defaultWorld(lawn)
            : goal === undefined
              ? openWorld(lawn)
              : goalWorld(openWorld(lawn), goal, start, aim);
    // The balls carried to where they roll, and back to the stroke's own frame.
    const placedBall = (b: BallState): BallState => (frame === null ? b : frame.to(b));
    const placed = (states: BallStates): BallStates =>
        Object.fromEntries(Object.entries(states).map(([id, b]) => [id, placedBall(b)]));
    const unplaced = (b: BallState): BallState => (frame === null ? b : frame.back(b));
    const still: BallStates = { ...(target === undefined ? {} : placed({ [targetId]: target })), ...lying };
    const from: BallStates = { ...placed(own.balls), ...still };
    const inThing = liesIn(world, from);
    const misplaced =
        frame !== null && !allOn(world, from)
            ? "a ball lies off the court"
            : inThing !== null
              ? `a ball lies where ${frame === null ? `the ${goal?.kind ?? "hoop"}` : nameOf(inThing)} stands`
              : liesInOther(world, placed(own.balls), lying)
                ? "two balls lie in one place"
                : null;
    if (misplaced !== null) {
        return { ...empty, rejected: misplaced };
    }
    // The hoops and the peg in the stroke's own frame.
    const unplacedThings = {
        hoops: world.hoops.map((hoop) => {
            const at = unplaced({ position: hoop.centre, velocity: hoop.normal, angularVelocity: ZERO });
            return { ...hoop, centre: at.position, normal: at.velocity };
        }),
        peg: {
            ...world.peg,
            centre: unplaced({ position: world.peg.centre, velocity: ZERO, angularVelocity: ZERO }).position,
        },
    };
    const amongOf = ({ things, balls }: Near): Among => ({
        hoops: unplacedThings.hoops.filter(({ id }) => things.includes(id)),
        peg: things.includes(PEG) ? unplacedThings.peg : null,
        balls: Object.fromEntries(balls.map((id) => [id, unplaced(still[id] as BallState)])),
        learned: first.run,
    });
    // What a ball meets before the strike is over is put into it, and it is played again: then it may meet more.
    let [judged, kept, near] = [open, first, NOTHING];
    for (;;) {
        // So is what the mallet comes to, whose blow on a hoop may reach a ball lying by it.
        const reached = malletReaches(
            unplacedThings,
            kept.stroke.contact.head,
            kept.run.follow.samples.map((s) => s.head),
        ).filter((id) => !near.things.includes(id));
        const about = reached.length === 0 ? near : { ...near, things: [...near.things, ...reached] };
        const hit = (kept.run.result.barsHit ?? []).map(({ id }) => id);
        const met = besideHit(
            world,
            hit,
            still,
            metOnTheWay(world, from, { ...still, ...placed(kept.run.result.handover) }, still, about),
        );
        if (met === near) {
            break;
        }
        near = met;
        judged = playJudged(type, plan, power, [], firmness, 0, watch, extras, amongOf(near));
        kept = watched() as Watched;
    }
    const sample = { ...judged.sample, byLawn: open.sample.byLawn };
    const { strike } = judged;
    const { run, stroke, setup, steps, slipAt } = kept;
    const contact = stroke.contact;
    const drive = contact.drive as TrackDrive;
    const fine = (x: number): number => Math.round(x * 1e4) / 1e4;
    const along = (p: Vec3): number => fine(dot(sub(p, start), aim));
    const ids = BALL_IDS.filter((id) => setup.balls[id] !== undefined);
    const striker = ids.indexOf(setup.striker);
    const other = setup.croqueted === undefined ? -1 : ids.indexOf(setup.croqueted);
    const { head } = contact;

    const pose = (state: HeadState): Omit<Frame, "t" | "balls" | "lawn" | "spin" | "turf" | "face"> => {
        const axis = rotate(state.orientation, vec3(1, 0, 0));
        const shaft = rotate(state.orientation, UP);
        const socket = add(state.position, rotate(state.orientation, head.socket));
        const top = add(socket, scale(shaft, drive.arc.radius));
        const bottom = add(socket, scale(shaft, drive.hands.bottom));
        return {
            head: {
                x: along(state.position),
                z: fine(state.position.z),
                pitch: Math.atan2(axis.z, dot(axis, aim)),
                across: fine(dot(sub(state.position, start), left)),
                yaw: Math.atan2(dot(axis, left), dot(axis, aim)),
            },
            top: { x: along(top), z: fine(top.z) },
            bottom: { x: along(bottom), z: fine(bottom.z) },
            low: headLowestPoint(state, head),
        };
    };
    const ballAt = (b: BallState | undefined): SidePoint[] =>
        b === undefined ? [] : [{ x: along(b.position), z: fine(b.position.z) }];
    const lawnAt = (b: BallState | undefined): LawnPoint[] =>
        b === undefined ? [] : [{ along: along(b.position), across: fine(dot(sub(b.position, start), left)) }];
    // Each ball's spin rate (rad/s) about the axis across aim, held in `spin` until the frames are integrated below.
    const rateAt = (b: BallState | undefined): number[] => (b === undefined ? [] : [dot(b.angularVelocity, left)]);
    const othersAt = (at: (id: BallId) => BallState | undefined): Pick<Frame, "others"> =>
        otherIds.length === 0 ? {} : { others: otherIds.flatMap((id) => lawnAt(at(id))) };
    const lay = Object.fromEntries(otherIds.map((id) => [id, unplaced(lying[id] as BallState)])) as BallStates;
    const both = (
        balls: readonly (BallState | undefined)[],
        rushed = target,
        others = othersAt((id) => (ids.includes(id) ? balls[ids.indexOf(id)] : lay[id])),
    ): Pick<Frame, "balls" | "lawn" | "spin" | "others"> => {
        // A rushed ball met in the strike is among its balls.
        const second = balls[other < 0 && target !== undefined ? ids.indexOf(targetId) : other] ?? rushed;
        const listed = [balls[striker], second, ...further.map((id) => balls[ids.indexOf(id)])];
        return {
            balls: listed.flatMap(ballAt),
            lawn: listed.flatMap(lawnAt),
            spin: listed.flatMap(rateAt),
            ...others,
        };
    };

    const practised =
        run.lift === null ? contact : { ...contact, drive: { ...drive, arc: { ...drive.arc, lift: run.lift } } };
    const whole = stoppedShort(strokeTrajectory(practised, run.follow, WORLD.gravity), aim);
    const at = drive.arc.contactAt;
    const headState = (s: (typeof whole.samples)[number]): HeadState =>
        ({ position: s.head, orientation: s.orientation, velocity: s.velocity }) as HeadState;

    const startBalls = ids.map((id) => setup.balls[id] as BallState);
    const frames: Frame[] = [];
    let last = -Infinity;
    for (const s of whole.samples) {
        if (s.t < whole.impactStart && s.t - last >= SWING_STEP) {
            last = s.t;
            frames.push({ t: s.t, ...pose(headState(s)), ...both(startBalls), turf: 0, face: 0 });
        }
    }
    for (const s of steps) {
        frames.push({ t: s.t - at, ...pose(s.head), ...both(s.balls), turf: s.turf, face: s.face });
    }
    const handover = run.result.handover;
    const end = whole.impactEnd;
    const hStriker = handover[setup.striker] as BallState;
    const hOther = setup.croqueted === undefined ? undefined : (handover[setup.croqueted] as BallState);
    // The balls from the handover on the lawn read, as the sample reads them (lawnReads), every ball to rest.
    const rolling = { ...still, ...placed(handover) };
    // The aim, and across it to the left, in the world the balls roll in.
    const on = frame?.aim ?? aim;
    const across = vec3(-on.y, on.x, 0);
    const rolled = simulateFreeMotion(rolling, world, undefined, {
        hoops: run.result.hoops ?? [],
        blows: run.follow.blows ?? [],
    });
    // What the balls did, in the strike too: a ball in the jaws may go through there without meeting a wire.
    const passable = frame === null ? near : { ...near, things: world.hoops.map(({ id }) => id) };
    const motion =
        near === NOTHING && frame === null
            ? rolled
            : withStrike(rolled, world, from, { result: run.result, steps, hoops: amongOf(passable).hoops });
    const rolledIds = ids.filter((id) => handover[id] !== undefined);
    const rolledAt = (id: BallId, dt: number): BallState => unplaced(stateAtTime(rolled, id, dt));
    const rollAt = (dt: number): Pick<Frame, "balls" | "lawn" | "spin"> =>
        both(
            ids.map((id) => (rolledIds.includes(id) ? rolledAt(id, dt) : undefined)),
            target === undefined ? undefined : rolledAt(targetId, dt),
            othersAt((id) => rolledAt(id, dt)),
        );
    const soon = target === undefined ? null : metInStrike(run.result, setup.striker, targetId);
    const asMet = soon === null ? undefined : steps.filter((s) => s.t <= soon).at(-1);
    const met =
        target === undefined
            ? null
            : rushRead(
                  rolled,
                  setup.striker,
                  targetId,
                  on,
                  WORLD.ball.radius,
                  WORLD.gravity,
                  soon === null || asMet === undefined
                      ? null
                      : {
                            at: soon - run.result.duration,
                            striker: placedBall(asMet.balls[striker] as BallState),
                            other: placedBall(asMet.balls[ids.indexOf(targetId)] as BallState),
                        },
              );
    const metAt = met === null ? Infinity : end + met.at;
    const listed = [setup.striker, target === undefined ? setup.croqueted : targetId, ...further].filter(
        (id) => id !== undefined,
    );
    const hoop = aimedAt === null ? undefined : world.hoops.find((h) => h.id === aimedAt.id);
    const running = (i: number): Running | null => extras.running?.[i] ?? null;
    const played = listed.map((id, i) => {
        const started = running(i)?.id === hoop?.id ? running(i)?.way : undefined;
        return goal === undefined ? null : atGoal(motion, id, goal, world, on, hoop, started);
    });
    const others = otherIds.map((id) => {
        const [a, b] = [(lying[id] as BallState).position, rolled.rest[id] as Vec3];
        return { id, travel: Math.hypot(b.x - a.x, b.y - a.y) };
    });
    const onCourt =
        frame === null
            ? null
            : [
                  ...listed.map((id, i) => courtRead(motion, id, world, id === setup.striker, running(i))),
                  // One never touched is not brought in.
                  ...others.map(({ id, travel }, i) => {
                      const partway = running(listed.length + i);
                      return travel > STILL
                          ? courtRead(motion, id, world, false, partway)
                          : { deeds: [], left: null, placed: null, partway };
                  }),
              ];
    /** Whether two of the stroke's balls lay joined. A cannon's third is close to the striker's too, but is for it to hit. */
    const joined = (a: BallId, b: BallId): boolean => {
        const besides = [a, b].filter((id) => id !== setup.striker);
        const [p, q] = [own.balls[a]?.position, own.balls[b]?.position];
        return (
            p !== undefined &&
            q !== undefined &&
            (besides.length === 2 || besides[0] === setup.croqueted) &&
            Math.hypot(p.x - q.x, p.y - q.y) < 2 * WORLD.ball.radius + TOUCHING + JOINED
        );
    };
    const until = (onCourt ?? []).map(({ deeds, left }) =>
        Math.min(left?.at ?? Infinity, ...deeds.filter((d) => d.did === "crown").map((d) => d.at)),
    );
    const hits = hitsOf(run.result, rolled, [...listed, ...otherIds], joined, until);
    const deeds = (onCourt ?? []).flatMap((ball) => ball.deeds.map((deed) => end + deed.at));
    const meetings = [metAt, ...played.map((p) => end + Math.min(p?.struck ?? Infinity, p?.crown ?? Infinity))];
    const rollStep = (t: number): number =>
        [...meetings, ...deeds].some((at) => t + ROLL_STEP > at - RUSH_BEFORE && t < at + RUSH_AFTER)
            ? FOLLOW_STEP
            : ROLL_STEP;
    const after = whole.samples.filter((s) => s.t > end);
    last = end;
    for (const s of after) {
        if (s.t - last >= FOLLOW_STEP) {
            last = s.t;
            frames.push({ t: s.t, ...pose(headState(s)), ...rollAt(s.t - end), turf: 0, face: 0 });
        }
    }
    const final = after[after.length - 1];
    const strokeEnd = Math.max(whole.finish, end + DEPARTURE);
    const finish = Math.max(strokeEnd, end + rolled.duration);
    if (final !== undefined) {
        const still = pose(headState(final));
        for (let t = last + FOLLOW_STEP; t < strokeEnd; t += FOLLOW_STEP) {
            last = t;
            frames.push({ t, ...still, ...rollAt(t - end), turf: 0, face: 0 });
        }
        for (let t = last + rollStep(last); t < finish + ROLL_STEP; t += rollStep(t)) {
            const at = Math.min(t, finish);
            // A step summed to a hair under the finish would clamp the next to the same instant.
            if (at <= last) {
                break;
            }
            last = at;
            frames.push({ t: at, ...still, ...rollAt(at - end), turf: 0, face: 0 });
        }
    }
    const spun = turned(frames);
    const half = faceHalfHeight(head.shape);
    // The follow-through is planned clear of the ball as struck, not as the rush or the hoop checks it at `from`.
    const meets = (f: Frame, from: number): boolean => {
        const [ball, seen] = [f.balls[0], f.lawn[0]];
        if (f.t <= from || ball === undefined || seen === undefined) {
            return false;
        }
        const ahead = (ball.x - f.head.x) * Math.cos(f.head.pitch) + (ball.z - f.head.z) * Math.sin(f.head.pitch);
        const above = (ball.z - f.head.z) * Math.cos(f.head.pitch) - (ball.x - f.head.x) * Math.sin(f.head.pitch);
        const past = (d: number, half: number): number => Math.max(Math.abs(d) - half, 0);
        return Math.hypot(past(ahead, head.length / 2), past(above, half), past(seen.across, half)) < WORLD.ball.radius;
    };
    const barHits = [...(run.result.barsHit ?? []), ...(run.follow.barsHit ?? [])];
    // What the mallet would have hit on its way to the ball, which is played as though it had not.
    const early = malletReaches(
        unplacedThings,
        head,
        whole.samples.filter((s) => s.t <= whole.impactStart).map(headState),
        0,
    );
    const struckOff = run.result.duration;
    const ballAtTime = (id: BallId, t: number): BallState | undefined => {
        if (t >= 0) {
            return rolled.segments[id] === undefined ? undefined : stateAtTime(rolled, id, t);
        }
        const index = ids.indexOf(id);
        const step = steps.filter((s) => s.t <= t + struckOff).at(-1);
        return index < 0 || step === undefined ? from[id] : placedBall(step.balls[index] as BallState);
    };
    const touches = touchesIn(motion, run.result);
    const shook = [
        // One met on the way to the ball is not played: only a ball leaning on it is known to have been shaken.
        ...early.filter((id) => shookBall(world, { id, t: -Infinity }, [], ballAtTime)),
        ...barHits
            .filter(({ id, t }) => shookBall(world, { id, t: t - struckOff }, touches, ballAtTime))
            .map(({ id }) => id),
    ];
    const malletHits = [...new Set([...early, ...barHits.map(({ id }) => id)])];
    const knockOf = ({ t, kind, speed, where }: Met): Knock => {
        const off = sub(where, start);
        return { t, kind, speed, at: { along: dot(off, aim), across: dot(off, left) } };
    };
    const unplacedAt = (where: Vec3): Vec3 =>
        unplaced({ position: where, velocity: ZERO, angularVelocity: ZERO }).position;
    const knocks = [
        ...knocksInStrike(run.result, steps, ids, obstaclesOf({ ...world, ...unplacedThings })).map((k) =>
            knockOf({ ...k, t: k.t - at }),
        ),
        ...barHits.flatMap(({ id, t }) => {
            const mallet = whole.samples.filter((s) => s.t <= t - at).at(-1);
            return mallet === undefined
                ? []
                : [knockOf({ t: t - at, kind: kindOf(id), speed: length(mallet.velocity), where: mallet.head })];
        }),
        ...knocksInRoll(rolled, obstaclesOf(world)).map((k) =>
            knockOf({ ...k, t: end + k.t, where: unplacedAt(k.where) }),
        ),
    ].sort((a, b) => a.t - b.t);
    const goalAt = Math.min(...meetings.slice(1));
    // One sent back in the strike is played there: after it, only one sent back again is told of.
    const sentBack = rolled.events.find((e) => e.kind === "ball-obstacle" && e.ball === setup.striker)?.t ?? Infinity;
    const sent = (id: BallId | undefined): PlayedThird | null => {
        if (id === undefined) {
            return null;
        }
        const by = sub(rolled.rest[id] as Vec3, (from[id] as BallState).position);
        return { travel: Math.hypot(by.x, by.y), direction: Math.atan2(dot(by, across), dot(by, on)) };
    };
    const departure = (b: BallState): Departure => ({
        along: dot(b.velocity, aim),
        across: dot(b.velocity, left),
        up: b.velocity.z,
    });
    return {
        sample,
        rejected: null,
        frames: spun,
        head: { length: head.length, halfHeight: faceHalfHeight(head.shape), shaft: head.shaft.length },
        radius: WORLD.ball.radius,
        flags: whole.flags,
        events: run.result.events.map((e) => ({ kind: e.kind, t: e.t - at })),
        recontacts: (strike?.recontacts ?? []).map((r) => ({ start: r.start - at, end: r.end - at, fault: r.fault })),
        slipAt: slipAt === null ? null : slipAt - at,
        release: whole.release,
        impactStart: whole.impactStart,
        impactEnd: end,
        strokeEnd,
        settled: end + settledAt(rolled.events, setup.striker),
        finish,
        departures: [hStriker, hOther, ...further.map((id) => handover[id])]
            .filter((b) => b !== undefined)
            .map(departure),
        rush: met === null ? null : { ...met, at: metAt, malletMeets: spun.some((f) => meets(f, metAt)) },
        third: sent(thirdId),
        fourth: sent(fourthId),
        goal:
            goal === undefined
                ? null
                : {
                      kind: goal.kind,
                      id: aimedAt?.id ?? null,
                      at: goalAt,
                      balls: played.filter((p) => p !== null),
                      malletMeets: malletHits.includes(
                          aimedAt?.id ?? (goal.kind === "peg" ? PEG : (world.hoops[0]?.id ?? "")),
                      ),
                      marksLawn:
                          goal.ahead < HAMPERS_WITHIN &&
                          (whole.flags.includes("follow-turf-yield") ||
                              run.result.events.some((e) => e.kind === "turf-yield")),
                  },
        others,
        court: onCourt,
        hits,
        knocks,
        faults: [
            ...toldFaults(judged.findings, run.result, setup.striker),
            ...shook.map((id) => ({ law: "29.1.10" as const, id, ifSeen: false })),
        ],
        hampered: setup.hampered,
        ballReturns: spun.some((f) => f.t <= strokeEnd && meets(f, end + sentBack)),
        malletMeets: court === undefined ? [] : malletHits,
        malletEarly: court === undefined ? [] : early,
    };
}
