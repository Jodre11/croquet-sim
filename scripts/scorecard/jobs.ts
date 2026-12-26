/**
 * The scorecard's jobs (reality scorecard design §3.4): each measures a set of targets (scripts/scorecard/targets.ts)
 * in one play, reusing the probes' measuring code. A worker imports this only after its parameter override, so every
 * engine constant reads the overridden reference.
 */
import { lawFromContactTime } from "../../src/engine/impact/contactLaw";
import type { ImpactProbe } from "../../src/engine/impact/integrate";
import { simulateImpact } from "../../src/engine/impact/simulateImpact";
import { land } from "../../src/engine/impact/landing";
import { BED_CELL } from "../../src/engine/impact/turfBed";
import { horizontal, length, sub, vec3, type Vec3 } from "../../src/engine/math/vec3";
import { simulateFreeMotion } from "../../src/engine/simulate";
import { simulateShot } from "../../src/engine/shot";
import { DEFAULT_DRIVE, DEFAULT_JAB, DEFAULT_TIMING } from "../../src/engine/swing/profile";
import { BALL_IDS, type BallId, type BallState, type World } from "../../src/engine/types";
import { defaultWorld, STANDARD_GRAVITY } from "../../src/engine/world";
import { canonicalSetup, DEFAULT_CROQUET_GAP } from "../../src/lab/canonical";
import {
    canonicalPower,
    HEAD_OVER_BALL,
    MAP_TYPES,
    playJudged,
    textBook,
    travelOf,
    type MapType,
} from "../../src/lab/play";
import { contactReference, frictionReference } from "../../src/reference/index";
import { bodyTop } from "../effortFit";
import { FILMED_STROKES, FREE_COLLISIONS, TABLE2_FACE } from "../filmedStrokes";
import { playRoutes } from "../followThrough";
import { openWorld, opened } from "../openLawn";
import {
    asFilmed,
    CA_STROKES,
    effectiveMassOf,
    figuresOf,
    fitSetup,
    fitWorld,
    gugan5World,
    guganSetup,
    leanOf,
    readOut,
    releaseSpeedFor,
    runFit,
    TODAY,
} from "../ratioFit";
import { freeCollision, freeFace } from "../squeeze";
import { LAWN, playRoll, powerFor, ROLLS, rollFigures } from "../table6";
import type { Measured } from "./score";
import { USER_CHECKS } from "./targets";

type Job = () => Record<string, Measured>;

const YARD = 0.9144;
const finite = (x: number | null | undefined): number | null =>
    x === null || x === undefined || !Number.isFinite(x) ? null : x;

/**
 * The gap (m) the card plays a Table 5 stroke at: its recorded gap, but the game's DEFAULT_CROQUET_GAP for a touching
 * one (row 2's 0), as the game plays every croquet stroke (the user's ruling, gap register G5, 2026-11-17). At gap 0
 * the model's three-body push misplays them (contact laws design, gate B); `t5-<name>-touching` keeps that as a check.
 */
function cardGap(stroke: (typeof FILMED_STROKES)[number]): number {
    return stroke.gap === 0 ? DEFAULT_CROQUET_GAP : stroke.gap;
}

/** A touching Table 5 stroke played at gap 0, its v₂/U, w₁/W and Ω₁ as checks (`t5.<name>.touching.*`). */
function table5Touching(name: string): Record<string, Measured> {
    const stroke = FILMED_STROKES.find((s) => s.name === name) as (typeof FILMED_STROKES)[number];
    const world = openWorld(LAWN);
    const setup = opened(guganSetup(stroke.preset, stroke.malletSpeed, 0, { world, ...asFilmed(stroke.preset) }));
    const read = readOut(setup, world);
    const figures = figuresOf(read, effectiveMassOf(setup, world) / world.ball.mass);
    const at = read.samples.find((s) => s.t >= read.time) ?? read.samples[read.samples.length - 1];
    return {
        [`t5.${name}.touching.v2U`]: read.open ? null : finite(figures.v2U),
        [`t5.${name}.touching.w1W`]: read.open ? null : finite(figures.w1W),
        [`t5.${name}.touching.o1`]: read.open ? null : finite(100 * (at?.roll1 ?? NaN)),
    };
}

/** A Table 5 stroke on its preset at its U and card gap, default mallet, on Gugan's 13 s open lawn (design §3.1). */
function table5(name: string): Record<string, Measured> {
    const stroke = FILMED_STROKES.find((s) => s.name === name) as (typeof FILMED_STROKES)[number];
    const world = openWorld(LAWN);
    const setup = opened(
        guganSetup(stroke.preset, stroke.malletSpeed, cardGap(stroke), { world, ...asFilmed(stroke.preset) }),
    );
    const read = readOut(setup, world);
    const figures = figuresOf(read, effectiveMassOf(setup, world) / world.ball.mass);
    const at = read.samples.find((s) => s.t >= read.time) ?? read.samples[read.samples.length - 1];
    const motion = simulateFreeMotion(read.impact.handover, world);
    const other = setup.croqueted ?? setup.live[0];
    const l1 = travelOf(setup, motion, setup.striker);
    const l2 = other === undefined ? NaN : travelOf(setup, motion, other);
    const out: Record<string, Measured> = {
        [`t5.${name}.v2U`]: read.open ? null : finite(figures.v2U),
        [`t5.${name}.w1W`]: read.open ? null : finite(figures.w1W),
        [`t5.${name}.o1`]: read.open ? null : finite(100 * (at?.roll1 ?? NaN)),
        [`t5.${name}.L2L1`]: l1 > 0 ? finite(l2 / l1) : null,
        [`lawn.t5.${name}.L1`]: finite(l1),
        [`lawn.t5.${name}.L2`]: finite(l2),
        // Carried for the derived mean of v₂/w₁ (targets.ts deriveMeans), not a target itself.
        [`_t5.${name}.v2w1`]: read.open ? null : finite(figures.v2w1),
    };
    return out;
}

/**
 * Gugan 5's ratio for `type` at 3 m/s on his mallet, as the slow suite plays the stop (followThroughHarness), on
 * `world` (the standard court on Gugan 5's balls and lawn by default, gugan5World). The stop takes its default jab
 * (engine 0.47.0): Gugan 5's twelve stops are jab stops.
 */
export function gugan5(type: "drive" | "stop-ac", world: World = gugan5World()): number {
    const canonical = canonicalSetup(type, { world });
    const setup = guganSetup(type, 3, DEFAULT_CROQUET_GAP, {
        world,
        gugan: true,
        ...(type === "drive" ? { guideEffort: 0 } : { jab: DEFAULT_JAB[type] ?? 0 }),
        lean: leanOf(canonical, world),
        up: canonical.stroke.contact.up,
        grips: type,
        timing: DEFAULT_TIMING[type],
        drive: DEFAULT_DRIVE[type],
        contactSpeed: true,
    });
    return playRoutes(setup, world).routes.ratio;
}

/** The canonical stroke at canonical power on the 10 s open lawn at the preset hold (design §3.1's playability). */
function canonical(type: MapType): Record<string, Measured> {
    const world = openWorld(10);
    const { sample } = playJudged(type, textBook(type), canonicalPower(type, world), [10], "preset");
    const ratio = sample.byLawn?.[10]?.ratio;
    return {
        [`play.canon.${type}`]: sample.klass === null,
        [`look.ride.${type}`]: sample.reason !== HEAD_OVER_BALL,
        [`coach.${type}`]: finite(ratio),
    };
}

/**
 * The croqueted ball's highest centre above R (mm) over the canonical roll's impact and flights (shot.test.ts's
 * lowFlight, by ball: gap register G4, the user's ruling 2026-11-18). The striker's ball's lift is judged on C1F
 * (c1fRise) instead: no source bounds it at the canonical strength.
 */
function lift(type: "half-roll" | "full-roll" | "pass-roll"): Record<string, Measured> {
    const world = defaultWorld();
    const setup = canonicalSetup(type, { world });
    const outcome = simulateShot(setup, world);
    const croqueted = setup.croqueted as BallId;
    const index = BALL_IDS.filter((id) => setup.balls[id] !== undefined).indexOf(croqueted);
    let highest = 0;
    const probe: ImpactProbe = {
        step: (s) => {
            const ball = s.balls[index];
            if (ball !== undefined) highest = Math.max(highest, ball.position.z);
        },
    };
    simulateImpact(outcome.contact, setup.balls, world, { probe });
    for (const { start } of outcome.motion.segments[croqueted] ?? []) {
        const vz = start.velocity.z;
        highest = Math.max(highest, start.position.z + (vz > 0 ? (vz * vz) / (2 * world.gravity) : 0));
    }
    return { [`look.lift.${type}`]: (highest - world.ball.radius) * 1e3 };
}

/** The window (s) over which Gugan 4's Fig. 6 follows C1F's striker's ball. */
const FIG6_WINDOW = 0.05;

/**
 * Table 6's C1F as played: the striker's ball's deepest dip and highest rise of its centre (mm, from rest) over
 * FIG6_WINDOW from the strike, against Gugan 4's Fig. 6.
 */
function c1fRise(): Record<string, Measured> {
    const none = { "look.c1f.striker.dip": null, "look.c1f.striker.rise": null };
    const world = openWorld(LAWN);
    const roll = ROLLS.find((r) => r.name === "C1F");
    if (roll === undefined) return none;
    const power = powerFor(roll.type, roll.U, world);
    if (power === null) return none;
    const { setup, contact } = playRoll(roll, power);
    if (setup === null || contact === null) return none;
    const index = BALL_IDS.filter((id) => setup.balls[id] !== undefined).indexOf(setup.striker);
    const rest = setup.balls[setup.striker]?.position.z ?? world.ball.radius;
    let low = Infinity;
    let high = -Infinity;
    let start: number | null = null;
    const probe: ImpactProbe = {
        step: (s) => {
            const ball = s.balls[index];
            if (ball === undefined) return;
            start ??= s.t;
            if (s.t - start > FIG6_WINDOW) return;
            low = Math.min(low, ball.position.z);
            high = Math.max(high, ball.position.z);
        },
    };
    simulateImpact(contact, setup.balls, world, { probe });
    return {
        "look.c1f.striker.dip": finite((rest - low) * 1e3),
        "look.c1f.striker.rise": finite((high - rest) * 1e3),
    };
}

/** Table 4(b)'s free impacts on a fresh bed, moving along as filmed (turfFit.ts): e and peak depth (mm). */
function turfBed(): Record<string, Measured> {
    const ball = { radius: defaultWorld().ball.radius, mass: defaultWorld().ball.mass };
    const law = {
        modulus: contactReference.bedModulus.value,
        recovery: contactReference.bedRecovery.value,
        friction: frictionReference.ballTurfSliding.value,
        cell: BED_CELL,
        ...(contactReference.bedRelaxShare.value === 0
            ? {}
            : {
                  relaxation: {
                      share: contactReference.bedRelaxShare.value,
                      time: contactReference.bedRelaxTime.value,
                  },
              }),
    };
    const impact = (speed: number, forward: number): { e: number; depth: number } => {
        const l = land(
            {
                position: vec3(0.0007, 0.0011, ball.radius),
                velocity: vec3(forward, 0, 0 - speed),
                angularVelocity: vec3(0, 0, 0),
            },
            ball,
            STANDARD_GRAVITY,
            law,
        );
        return { e: l.outcome === "left" ? l.state.velocity.z / speed : 0, depth: l.peakDepth * 1e3 };
    };
    const a4 = impact(5, 7.2);
    return {
        "turf.A4R.e": a4.e,
        "turf.A4R.depth": a4.depth,
        "turf.A2R.depth": impact(1.52 / 0.5, 3.12).depth,
        "turf.A3R.depth": impact(1.76 / 0.5, 4.64).depth,
    };
}

/** Table 1's free collisions under today's ball–ball law (squeeze.test.ts). */
function strikeBallBall(): Record<string, Measured> {
    const world = defaultWorld();
    const law = lawFromContactTime(world.ball.mass / 2, world.ballBall.restitution, world.ballBallContactTime, 0);
    const out: Record<string, Measured> = {};
    for (const c of FREE_COLLISIONS) {
        const r = freeCollision(c.speed, law, { dt: 1e-7, start: "arrival" });
        out[`strike.t1.e@${c.speed.toFixed(2)}`] = r.restitution;
        out[`strike.t1.video@${c.speed.toFixed(2)}`] = r.videoTime * 1e3;
    }
    return out;
}

/** Table 2's face contact as the video times it, at each column's U (squeeze.test.ts). */
function strikeFace(): Record<string, Measured> {
    const out: Record<string, Measured> = {};
    for (const c of TABLE2_FACE) {
        out[`strike.t2.${c.name}.video`] = freeFace(c.speed, { dt: 1e-8, start: "arrival" }).videoTime * 1e3;
    }
    return out;
}

/** A CA single-ball drive (croquetFitProbe's singleBallOf): the strike's share and the lawn's share. */
function ca(name: string): Record<string, Measured> {
    const c = CA_STROKES.find((s) => s.name === name) as (typeof CA_STROKES)[number];
    const world = fitWorld(TODAY, openWorld());
    const single = (speed: number) => opened(fitSetup("single-ball", TODAY, speed, world));
    const release = length(runFit(single(c.malletSpeed), TODAY, world).release.velocity);
    const rolled = single(releaseSpeedFor(c.ballSpeed));
    const travel = travelOf(rolled, runFit(rolled, TODAY, world).motion, rolled.striker);
    return { [`ca.${name}.strike`]: release / c.ballSpeed, [`ca.${name}.lawn`]: travel / c.travel };
}

/** Bisection steps on the intensity: 2^-12 of [0, 1], far below the check's σ of 0.1. */
const USER_STEPS = 12;

/**
 * The user's yardages like for like (singleBallProbe's userChecks), on the 10 s open lawn: for each, the intensity
 * that plays it from the 0.45 m backswing (a calibration record, USER_CHECKS), null where no intensity in [0, 1] does.
 */
function user(): Record<string, Measured> {
    const world = openWorld();
    const out: Record<string, Measured> = {};
    const yardsAt = (intensity: number): number => {
        const setup = opened(canonicalSetup("single-ball", { world, stroke: { backswing: 0.45, intensity } }));
        const shot = simulateShot(setup, world);
        const start = (setup.balls.blue as BallState).position;
        return length(horizontal(sub(shot.motion.rest.blue as Vec3, start))) / YARD;
    };
    for (const u of USER_CHECKS) {
        try {
            if (yardsAt(0) > u.yards || yardsAt(1) < u.yards) {
                out[u.id] = null;
                continue;
            }
            let lo = 0;
            let hi = 1;
            for (let i = 0; i < USER_STEPS; i++) {
                const mid = (lo + hi) / 2;
                if (yardsAt(mid) < u.yards) {
                    lo = mid;
                } else {
                    hi = mid;
                }
            }
            out[u.id] = (lo + hi) / 2;
        } catch {
            out[u.id] = null;
        }
    }
    const setup = opened(canonicalSetup("drive", { world, stroke: { backswing: bodyTop("drive"), intensity: 1 } }));
    try {
        const shot = simulateShot(setup, world);
        const red = setup.balls.red as BallState;
        out["user.drive.top.croqueted"] = length(horizontal(sub(shot.motion.rest.red as Vec3, red.position))) / YARD;
    } catch {
        out["user.drive.top.croqueted"] = null;
    }
    return out;
}

/** Every job by name. */
export const JOBS: Readonly<Record<string, Job>> = {
    "strike-ballball": strikeBallBall,
    "strike-face": strikeFace,
    "gugan5-drive": () => ({ "gugan5.drive": finite(gugan5("drive")) }),
    "gugan5-stop": () => ({ "gugan5.stop": finite(gugan5("stop-ac")) }),
    "turf-bed": turfBed,
    user: user,
    ...Object.fromEntries(FILMED_STROKES.map((s) => [`t5-${s.name}`, () => table5(s.name)])),
    ...Object.fromEntries(
        FILMED_STROKES.filter((s) => s.gap === 0).map((s) => [`t5-${s.name}-touching`, () => table5Touching(s.name)]),
    ),
    ...Object.fromEntries(
        ROLLS.map((r) => [
            `t6-${r.name}`,
            () => {
                const f = rollFigures(r, openWorld(LAWN));
                return {
                    [`t6.${r.name}.w1U`]: f.w1U,
                    [`t6.${r.name}.v2U`]: f.v2U,
                    [`t6.${r.name}.o1`]: finite(f.o1),
                    [`t6.${r.name}.o2`]: finite(f.o2),
                    [`t6.${r.name}.L2L1`]: f.l1 === null || f.l2 === null ? null : f.l2 / f.l1,
                    [`lawn.t6.${r.name}.L1`]: f.l1,
                    [`lawn.t6.${r.name}.L2`]: f.l2,
                    [`play.t6.${r.name}`]: f.clean,
                };
            },
        ]),
    ),
    ...Object.fromEntries(CA_STROKES.map((c) => [`ca-${c.name}`, () => ca(c.name)])),
    ...Object.fromEntries(MAP_TYPES.map((t) => [`canon-${t}`, () => canonical(t)])),
    ...Object.fromEntries((["half-roll", "full-roll", "pass-roll"] as const).map((t) => [`lift-${t}`, () => lift(t)])),
    "c1f-rise": c1fRise,
};
