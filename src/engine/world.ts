/**
 * World construction, validation and derived geometry. `defaultWorld` reads the sourced reference data for the world;
 * the impact's and the swing model's own constants are read by the modules that use them (impact/track.ts,
 * impact/integrate.ts, impact/simulateImpact.ts, swing/; P2b.2b.1 design §7).
 */
import {
    airReference,
    ballReference,
    contactReference,
    courtReference,
    frictionReference,
    hoopReference,
    lawnReference,
    lawsReference,
} from "../reference/index";
import { add, length, scale, vec3, type Vec3 } from "./math/vec3";
import { rollingBand, rollingBaseForLawnSpeed, type RollingLaw } from "./rollingLaw";
import type { ContactMaterial, Cylinder, Hoop, Lawn, MotionParams, OffsetRule, SurfaceProps, World } from "./types";

/** Standard acceleration of gravity (m/s²), as defined by the 3rd CGPM (1901). */
export const STANDARD_GRAVITY = 9.80665;

/**
 * Distance (m) beyond the boundary at which the default world halts a ball. A modelling choice, not a physical
 * constant: the spec halts balls at "a fixed margin beyond the boundary" because the surround is not modelled.
 */
export const HALT_MARGIN = 1;

/** Creates a lawn with the same surface everywhere. */
export function uniformLawn(width: number, courtLength: number, surface: SurfaceProps): Lawn {
    return { width, length: courtLength, surfaceAt: () => surface };
}

/**
 * Converts a lawn speed (seconds for a struck ball to travel `distance` metres and stop) into a rolling-resistance
 * coefficient. Uniform deceleration a over time T covers D = a·T²/2, so μr = a/g = 2D/(g·T²). The brief initial
 * sliding phase is neglected.
 */
export function rollingResistanceForLawnSpeed(seconds: number, distance: number, gravity: number): number {
    return (2 * distance) / (gravity * seconds * seconds);
}

/** Distance from a hoop's centre to each upright's axis. */
export function hoopHalfSpan(hoop: Hoop): number {
    return hoop.innerWidth / 2 + hoop.uprightRadius;
}

/** Unit vector along the hoop plane (from upright b towards upright a). */
export function hoopLateral(hoop: Hoop): Vec3 {
    return vec3(-hoop.normal.y, hoop.normal.x, 0);
}

/** Returns the hoop's two uprights as cylinders. */
export function uprightsOf(hoop: Hoop, material: ContactMaterial): readonly [Cylinder, Cylinder] {
    const offset = scale(hoopLateral(hoop), hoopHalfSpan(hoop));
    return [
        {
            id: `${hoop.id}/a`,
            centre: add(hoop.centre, offset),
            radius: hoop.uprightRadius,
            material,
            contactTime: hoop.contactTime,
        },
        {
            id: `${hoop.id}/b`,
            centre: add(hoop.centre, scale(offset, -1)),
            radius: hoop.uprightRadius,
            material,
            contactTime: hoop.contactTime,
        },
    ];
}

/** Returns every fixed obstacle: uprights in hoop order, then the peg. */
export function obstaclesOf(world: World): readonly Cylinder[] {
    return [...world.hoops.flatMap((h) => uprightsOf(h, world.ballUpright)), world.peg];
}

/** The rolling law of `surface` in `world` (speed-dependent lawn design §3.1). */
export function rollingLawOf(world: World, surface: SurfaceProps): RollingLaw {
    return {
        base: surface.rollingResistance * world.gravity,
        slope: surface.rollingSpeedSlope ?? 0,
        drag: world.airDrag ?? 0,
        ceiling: surface.slidingFriction * world.gravity,
    };
}

/**
 * Returns the free-motion parameters for a segment starting at `position` with horizontal speed `speed` (m/s): its
 * rolling deceleration and floor are its speed band's (speed-dependent lawn design §3.2).
 */
export function motionParamsAt(world: World, position: Vec3, speed = 0): MotionParams {
    const surface = world.lawn.surfaceAt(position);
    const band = rollingBand(rollingLawOf(world, surface), speed);
    return {
        radius: world.ball.radius,
        slidingDecel: surface.slidingFriction * world.gravity,
        rollingDecel: band.decel,
        ...(band.floor > 0 ? { rollingFloor: band.floor } : {}),
        gravity: world.gravity,
    };
}

/** Returns the turf's sliding friction at `position`, for impulses on a ball there. */
export function turfAt(world: World, position: Vec3): number {
    return world.lawn.surfaceAt(position).slidingFriction;
}

/** Evaluates a signed-offset rule for the given ball and upright radii. */
export function ruleThreshold(rule: OffsetRule, ballRadius: number, uprightRadius: number): number {
    return rule.ballRadii * ballRadius + rule.uprightRadii * uprightRadius;
}

function requirePositive(value: number, name: string): void {
    if (!(value > 0) || !Number.isFinite(value)) {
        throw new RangeError(`${name} must be a positive finite number (got ${value})`);
    }
}

function requireMaterial(material: ContactMaterial, name: string): void {
    if (!(material.restitution >= 0 && material.restitution <= 1)) {
        throw new RangeError(`${name}.restitution must lie in [0, 1] (got ${material.restitution})`);
    }
    if (!(material.friction >= 0) || !Number.isFinite(material.friction)) {
        throw new RangeError(`${name}.friction must be non-negative (got ${material.friction})`);
    }
}

/** Throws a RangeError if the world is physically meaningless. */
export function validateWorld(world: World): void {
    requirePositive(world.gravity, "gravity");
    requirePositive(world.ball.radius, "ball.radius");
    requirePositive(world.ball.mass, "ball.mass");
    requirePositive(world.lawn.width, "lawn.width");
    requirePositive(world.lawn.length, "lawn.length");
    // The surface is sampled at the court centre only, which covers the uniform v1 lawns. A position-varying lawn
    // could carry an out-of-range value elsewhere: phase 2's turfAt does not re-check it, though validateImpact
    // re-checks each ball's turf sample at impact start.
    const centre = vec3(world.lawn.width / 2, world.lawn.length / 2, 0);
    const surface = world.lawn.surfaceAt(centre);
    requirePositive(surface.slidingFriction, "lawn.slidingFriction");
    requirePositive(surface.rollingResistance, "lawn.rollingResistance");
    // Resting-contact pushing (push.ts) relies on this: it bounds every pushed ball's acceleration by the sliding
    // deceleration, which guarantees that a pushed ball's slip always decays and a pushed rolling ball never skids.
    if (surface.rollingResistance > surface.slidingFriction) {
        throw new RangeError("lawn.rollingResistance must not exceed lawn.slidingFriction");
    }
    requireMaterial(world.ballBall, "ballBall");
    requireMaterial(world.ballUpright, "ballUpright");
    requireMaterial(world.peg.material, "peg.material");
    requirePositive(surface.bedModulus, "lawn.bedModulus");
    requirePositive(surface.bedRecovery, "lawn.bedRecovery");
    if (surface.bedRelaxation !== undefined) {
        requirePositive(surface.bedRelaxation.share, "lawn.bedRelaxation.share");
        requirePositive(1 - surface.bedRelaxation.share, "1 - lawn.bedRelaxation.share");
        requirePositive(surface.bedRelaxation.time, "lawn.bedRelaxation.time");
    }
    if (surface.headBed !== undefined) {
        requirePositive(surface.headBed.modulus, "lawn.headBed.modulus");
        requirePositive(surface.headBed.recovery, "lawn.headBed.recovery");
    }
    requirePositive(surface.turfYield, "lawn.turfYield");
    requirePositive(surface.turfMatStrength, "lawn.turfMatStrength");
    requirePositive(world.ballBallContactTime, "ballBallContactTime");
    requirePositive(world.peg.radius, "peg.radius");
    requirePositive(world.peg.contactTime, "peg.contactTime");
    if (!(world.haltMargin >= 0)) {
        throw new RangeError(`haltMargin must be non-negative (got ${world.haltMargin})`);
    }
    for (const hoop of world.hoops) {
        requirePositive(hoop.innerWidth, `hoop ${hoop.id} innerWidth`);
        requirePositive(hoop.uprightRadius, `hoop ${hoop.id} uprightRadius`);
        requirePositive(hoop.crownClearance, `hoop ${hoop.id} crownClearance`);
        requirePositive(hoop.contactTime, `hoop ${hoop.id} contactTime`);
        if (hoop.make !== undefined) {
            requirePositive(hoop.make.legDiameter, `hoop ${hoop.id} make.legDiameter`);
            requirePositive(hoop.make.legLength, `hoop ${hoop.id} make.legLength`);
            requirePositive(hoop.make.youngModulus, `hoop ${hoop.id} make.youngModulus`);
            requirePositive(hoop.make.density, `hoop ${hoop.id} make.density`);
            requirePositive(hoop.make.groundModulus, `hoop ${hoop.id} make.groundModulus`);
            requirePositive(hoop.make.groundDensity, `hoop ${hoop.id} make.groundDensity`);
        }
        if (Math.abs(length(hoop.normal) - 1) > 1e-12 || hoop.normal.z !== 0) {
            throw new RangeError(`hoop ${hoop.id} normal must be a horizontal unit vector`);
        }
    }
}

/** k (1/m): a ball's air drag per unit mass, ½·ρ·Cd·π·R²/m (speed-dependent lawn design §3.1). */
export function airDragOf(radius: number, mass: number): number {
    return (0.5 * airReference.density.value * ballReference.dragCoefficient.value * Math.PI * radius * radius) / mass;
}

const lawnBases = new Map<string, number>();

/** μ0 of the default lawn at `seconds`, cached: its solve bisects within a bisection (design §3.1). */
function lawnBase(seconds: number, slope: number, drag: number, sliding: number): number {
    const key = `${seconds}/${slope}/${drag}/${sliding}`;
    let base = lawnBases.get(key);
    if (base === undefined) {
        base = rollingBaseForLawnSpeed(
            seconds,
            lawnReference.speedDistance.value,
            STANDARD_GRAVITY,
            slope,
            drag,
            sliding * STANDARD_GRAVITY,
        );
        lawnBases.set(key, base);
    }
    return base;
}

/** Builds the standard full-size court from the sourced reference data. */
export function defaultWorld(lawnSpeedSeconds: number = lawnReference.defaultSpeed.value): World {
    const radius = ballReference.diameter.value / 2;
    const uprightRadius = courtReference.uprightDiameter.value / 2;
    const slope = lawnReference.rollingSpeedSlope.value;
    const drag = airDragOf(radius, ballReference.mass.value);
    const sliding = frictionReference.ballTurfSliding.value;
    const surface: SurfaceProps = {
        slidingFriction: sliding,
        rollingResistance: lawnBase(lawnSpeedSeconds, slope, drag, sliding),
        rollingSpeedSlope: slope,
        bedModulus: contactReference.bedModulus.value,
        bedRecovery: contactReference.bedRecovery.value,
        ...(contactReference.bedRelaxShare.value === 0
            ? {}
            : {
                  bedRelaxation: {
                      share: contactReference.bedRelaxShare.value,
                      time: contactReference.bedRelaxTime.value,
                  },
              }),
        headBed: { modulus: contactReference.headBedModulus.value, recovery: contactReference.headBedRecovery.value },
        turfYield: contactReference.turfYield.value,
        turfMatStrength: contactReference.turfMatStrength.value,
    };
    return {
        gravity: STANDARD_GRAVITY,
        ball: { radius, mass: ballReference.mass.value },
        lawn: uniformLawn(courtReference.width.value, courtReference.length.value, surface),
        hoops: courtReference.hoops.map((h) => ({
            id: h.id,
            centre: vec3(h.x, h.y, 0),
            normal: vec3(h.normalX, h.normalY, 0),
            innerWidth: courtReference.hoopInnerWidth.value,
            uprightRadius,
            crownClearance: courtReference.crownClearance.value,
            contactTime: contactReference.ballObstacleContactTime.value,
            make: {
                legDiameter: hoopReference.legDiameter.value,
                legLength: hoopReference.legLength.value,
                youngModulus: hoopReference.youngModulus.value,
                density: hoopReference.density.value,
                groundModulus: hoopReference.groundModulus.value,
                groundDensity: hoopReference.groundDensity.value,
            },
        })),
        peg: {
            id: "peg",
            centre: vec3(courtReference.peg.x, courtReference.peg.y, 0),
            radius: courtReference.pegDiameter.value / 2,
            material: {
                restitution: frictionReference.ballPegRestitution.value,
                friction: frictionReference.ballPegFriction.value,
            },
            contactTime: contactReference.ballObstacleContactTime.value,
        },
        ballBall: {
            restitution: frictionReference.ballBallRestitution.value,
            friction: frictionReference.ballBallFriction.value,
        },
        ballUpright: {
            restitution: frictionReference.ballUprightRestitution.value,
            friction: frictionReference.ballUprightFriction.value,
        },
        ballBallContactTime: contactReference.ballBallContactTime.value,
        outOfCourt: lawsReference.outOfCourt,
        hoopRunStart: lawsReference.hoopRunStart,
        hoopRunComplete: lawsReference.hoopRunComplete,
        haltMargin: HALT_MARGIN,
        airDrag: drag,
    };
}
