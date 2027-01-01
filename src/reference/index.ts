/**
 * Validated, typed access to the sourced reference data in reference/*.json. Loading fails with a
 * ReferenceDataError if any entry is malformed or unsourced.
 */
import airJson from "../../reference/air.json";
import ballJson from "../../reference/ball.json";
import contactJson from "../../reference/contact.json";
import courtJson from "../../reference/court.json";
import frictionJson from "../../reference/friction.json";
import hoopJson from "../../reference/hoop.json";
import lawnJson from "../../reference/lawn.json";
import lawsJson from "../../reference/laws.json";
import malletJson from "../../reference/mallet.json";
import swingJson from "../../reference/swing.json";
import {
    ReferenceDataError,
    readArray,
    readFit,
    readNumber,
    readQuote,
    readSourced,
    readString,
    readValue,
    type ReferenceQuote,
    type ReferenceValue,
    type Sourced,
} from "./schema";

/** A hoop's position (m) and the unit normal to its plane. */
export interface HoopPlacement {
    readonly id: string;
    readonly x: number;
    readonly y: number;
    readonly normalX: number;
    readonly normalY: number;
}

/** A Law expressed as a signed-offset threshold: ballRadii × R + uprightRadii × r. See reference/README.md. */
export interface OffsetRule extends ReferenceQuote {
    readonly ballRadii: number;
    readonly uprightRadii: number;
}

function readOffsetRule(section: unknown, key: string, path: string): OffsetRule {
    const quote = readQuote(section, key, path);
    const item = (section as Record<string, unknown>)[key];
    return {
        ...quote,
        ballRadii: readNumber(item, "ballRadii", `${path}.${key}`),
        uprightRadii: readNumber(item, "uprightRadii", `${path}.${key}`),
    };
}

function readHoops(section: unknown): readonly HoopPlacement[] {
    const hoops = (section as Record<string, unknown>)["hoops"];
    return readArray(hoops, "positions", "court.hoops").map((item, i) => {
        const path = `court.hoops.positions[${i}]`;
        return {
            id: readString(item, "id", path),
            x: readNumber(item, "x", path),
            y: readNumber(item, "y", path),
            normalX: readNumber(item, "normalX", path),
            normalY: readNumber(item, "normalY", path),
        };
    });
}

function readHoopsSource(section: unknown): Sourced {
    const hoops = (section as Record<string, unknown>)["hoops"];
    if (hoops === undefined) {
        throw new ReferenceDataError("court.hoops", "missing");
    }
    return readSourced(hoops, "court.hoops");
}

function readPeg(section: unknown): { readonly x: number; readonly y: number } & Sourced {
    const peg = (section as Record<string, unknown>)["pegPosition"];
    return {
        x: readNumber(peg, "x", "court.pegPosition"),
        y: readNumber(peg, "y", "court.pegPosition"),
        ...readSourced(peg, "court.pegPosition"),
    };
}

/** Official ball specification. */
export const ballReference = {
    diameter: readValue(ballJson, "diameter", "ball"),
    mass: readValue(ballJson, "mass", "ball"),
    rebound: readQuote(ballJson, "rebound", "ball"),
    dragCoefficient: readValue(ballJson, "dragCoefficient", "ball"),
} as const;

/** The air a rolling ball moves through (speed-dependent lawn design §3.1). */
export const airReference = {
    density: readValue(airJson, "density", "air"),
} as const;

/** Court dimensions and standard setting. */
export const courtReference = {
    length: readValue(courtJson, "length", "court"),
    width: readValue(courtJson, "width", "court"),
    yardLine: readValue(courtJson, "yardLine", "court"),
    hoopInnerWidth: readValue(courtJson, "hoopInnerWidth", "court"),
    uprightDiameter: readValue(courtJson, "uprightDiameter", "court"),
    crownClearance: readValue(courtJson, "crownClearance", "court"),
    pegDiameter: readValue(courtJson, "pegDiameter", "court"),
    layout: readQuote(courtJson, "layout", "court"),
    hoops: readHoops(courtJson),
    hoopsSource: readHoopsSource(courtJson),
    peg: readPeg(courtJson),
} as const;

/** How a hoop is made, and the ground it stands in (moving hoop design §3). */
export const hoopReference = {
    legDiameter: readValue(hoopJson, "legDiameter", "hoop"),
    legLength: readValue(hoopJson, "legLength", "hoop"),
    youngModulus: readValue(hoopJson, "youngModulus", "hoop"),
    density: readValue(hoopJson, "density", "hoop"),
    groundModulus: readValue(hoopJson, "groundModulus", "hoop"),
    groundDensity: readValue(hoopJson, "groundDensity", "hoop"),
} as const;

/** Law 29 (faults) and the Glossary entries the fault judge relies on, keyed by Law number (reference/laws.json). */
export const FAULT_LAW_KEYS = [
    "29.1.1",
    "29.1.5",
    "29.1.6.1",
    "29.1.6.2",
    "29.1.6.3",
    "29.1.7",
    "29.1.8",
    "29.1.9",
    "29.1.10",
    "29.1.11",
    "29.1.13",
    "29.1.14",
    "29.2.3",
    "29.2.4",
    "29.2.5",
    "29.2.6",
    "29.2.7",
    "groupOfBalls",
] as const;

/** A key of `lawsReference.faults`. */
export type FaultLawKey = (typeof FAULT_LAW_KEYS)[number];

function readFaultLaws(section: unknown): Readonly<Record<FaultLawKey, ReferenceQuote>> {
    return Object.fromEntries(FAULT_LAW_KEYS.map((key) => [key, readQuote(section, key, "laws")])) as Record<
        FaultLawKey,
        ReferenceQuote
    >;
}

/** The thresholds the fault judge applies to a re-contact after the parting (laws.json, 29.2.5's `thresholds`). */
export interface ReContactThresholdsReference {
    readonly mergeSeparation: ReferenceValue;
    readonly effectSpeed: ReferenceValue;
    readonly effectAngle: ReferenceValue;
}

function readReContactThresholds(section: unknown): ReContactThresholdsReference {
    const law = has(section, "29.2.5") ? (section as Record<string, unknown>)["29.2.5"] : undefined;
    const thresholds = has(law, "thresholds") ? (law as Record<string, unknown>)["thresholds"] : undefined;
    const path = "laws.29.2.5.thresholds";
    return {
        mergeSeparation: readValue(thresholds, "mergeSeparation", path),
        effectSpeed: readValue(thresholds, "effectSpeed", path),
        effectAngle: readValue(thresholds, "effectAngle", path),
    };
}

/**
 * Laws expressed as signed-offset thresholds, the quoted Laws of the fault judge, and the re-contact thresholds it
 * applies under 29.2.5 (P2b.2b.2c.2d design §7).
 */
export const lawsReference = {
    outOfCourt: readOffsetRule(lawsJson, "outOfCourt", "laws"),
    hoopRunStart: readOffsetRule(lawsJson, "hoopRunStart", "laws"),
    hoopRunComplete: readOffsetRule(lawsJson, "hoopRunComplete", "laws"),
    faults: readFaultLaws(lawsJson),
    reContactThresholds: readReContactThresholds(lawsJson),
} as const;

/** Lawn-speed definition and typical value. */
export const lawnReference = {
    speedDefinition: readQuote(lawnJson, "speedDefinition", "lawn"),
    speedDistance: readValue(lawnJson, "speedDistance", "lawn"),
    defaultSpeed: readValue(lawnJson, "defaultSpeed", "lawn"),
    rollingSpeedSlope: readValue(lawnJson, "rollingSpeedSlope", "lawn"),
} as const;

/** Free-motion friction and restitution coefficients. */
export const frictionReference = {
    ballTurfSliding: readValue(frictionJson, "ballTurfSliding", "friction"),
    ballBallRestitution: readValue(frictionJson, "ballBallRestitution", "friction"),
    ballBallFriction: readValue(frictionJson, "ballBallFriction", "friction"),
    ballUprightRestitution: readValue(frictionJson, "ballUprightRestitution", "friction"),
    ballUprightFriction: readValue(frictionJson, "ballUprightFriction", "friction"),
    ballPegRestitution: readValue(frictionJson, "ballPegRestitution", "friction"),
    ballPegFriction: readValue(frictionJson, "ballPegFriction", "friction"),
} as const;

/**
 * Impact-phase contact data: contact durations, the tangential ratio, Gugan's face fits, the hand coupling, the
 * default body's arm mass and reach slack, the head–turf law (its sole's friction, the turf's yield, the root mat's
 * strength and N_c), the arm's flex, pendulum push, push and push response time, and the hand–arm chain
 * (P2b.2b.2b.2b).
 */
export const contactReference = {
    bedModulus: readValue(contactJson, "bedModulus", "contact"),
    bedRecovery: readValue(contactJson, "bedRecovery", "contact"),
    bedRelaxShare: readValue(contactJson, "bedRelaxShare", "contact"),
    bedRelaxTime: readValue(contactJson, "bedRelaxTime", "contact"),
    bedGripDamping: readValue(contactJson, "bedGripDamping", "contact"),
    headBedModulus: readValue(contactJson, "headBedModulus", "contact"),
    headBedRecovery: readValue(contactJson, "headBedRecovery", "contact"),
    ballBallContactTime: readValue(contactJson, "ballBallContactTime", "contact"),
    ballObstacleContactTime: readValue(contactJson, "ballObstacleContactTime", "contact"),
    faceBallContactTime: readValue(contactJson, "faceBallContactTime", "contact"),
    faceRestitutionFit: readFit(contactJson, "faceRestitutionFit", "contact", ["a", "b", "p"]),
    faceContactTimeFit: readFit(contactJson, "faceContactTimeFit", "contact", ["t0", "u0", "q"]),
    tangentialStiffnessRatio: readValue(contactJson, "tangentialStiffnessRatio", "contact"),
    handCouplingPeriod: readValue(contactJson, "handCouplingPeriod", "contact"),
    handCouplingDampingRatio: readValue(contactJson, "handCouplingDampingRatio", "contact"),
    strikePitchPeriod: readValue(contactJson, "strikePitchPeriod", "contact"),
    strikeGripFactor: readValue(contactJson, "strikeGripFactor", "contact"),
    armMass: readValue(contactJson, "armMass", "contact"),
    reachSlack: readValue(contactJson, "reachSlack", "contact"),
    headTurfFriction: readValue(contactJson, "headTurfFriction", "contact"),
    headDeepLimit: readValue(contactJson, "headDeepLimit", "contact"),
    turfYield: readValue(contactJson, "turfYield", "contact"),
    turfMatStrength: readValue(contactJson, "turfMatStrength", "contact"),
    turfPloughFactor: readValue(contactJson, "turfPloughFactor", "contact"),
    armStiffness: readValue(contactJson, "armStiffness", "contact"),
    armStiffnessPerForce: readValue(contactJson, "armStiffnessPerForce", "contact"),
    armDampingRatio: readValue(contactJson, "armDampingRatio", "contact"),
    armEndpointMass: readValue(contactJson, "armEndpointMass", "contact"),
    armHoldStiffness: readValue(contactJson, "armHoldStiffness", "contact"),
    armHoldDamping: readValue(contactJson, "armHoldDamping", "contact"),
    pendulumForce: readValue(contactJson, "pendulumForce", "contact"),
    pushForce: readValue(contactJson, "pushForce", "contact"),
    pushBodyMass: readValue(contactJson, "pushBodyMass", "contact"),
    gripLimit: readValue(contactJson, "gripLimit", "contact"),
    forearmMass: readValue(contactJson, "forearmMass", "contact"),
    handMass: readValue(contactJson, "handMass", "contact"),
    fingerMass: readValue(contactJson, "fingerMass", "contact"),
    palmSkinMass: readValue(contactJson, "palmSkinMass", "contact"),
    fingerSkinMass: readValue(contactJson, "fingerSkinMass", "contact"),
    shoulderStiffness: readValue(contactJson, "shoulderStiffness", "contact"),
    shoulderDamping: readValue(contactJson, "shoulderDamping", "contact"),
    wristStiffness: readValue(contactJson, "wristStiffness", "contact"),
    wristDamping: readValue(contactJson, "wristDamping", "contact"),
    knuckleStiffness: readValue(contactJson, "knuckleStiffness", "contact"),
    knuckleDamping: readValue(contactJson, "knuckleDamping", "contact"),
    palmStiffness: readValue(contactJson, "palmStiffness", "contact"),
    palmDamping: readValue(contactJson, "palmDamping", "contact"),
    fingerStiffness: readValue(contactJson, "fingerStiffness", "contact"),
    fingerDamping: readValue(contactJson, "fingerDamping", "contact"),
} as const;

/**
 * One mallet face, one typical round head, the default box head and its measured moment about the shaft, and the
 * default shaft (P2b.1, P2b.2b.1, P2b.2b.2b.2c).
 */
export const malletReference = {
    faceRestitution: readValue(malletJson, "faceRestitution", "mallet"),
    faceFriction: readValue(malletJson, "faceFriction", "mallet"),
    headMass: readValue(malletJson, "headMass", "mallet"),
    headLength: readValue(malletJson, "headLength", "mallet"),
    headDiameter: readValue(malletJson, "headDiameter", "mallet"),
    faceWidth: readValue(malletJson, "faceWidth", "mallet"),
    faceHeight: readValue(malletJson, "faceHeight", "mallet"),
    edgeRadius: readValue(malletJson, "edgeRadius", "mallet"),
    inertiaAboutShaft: readValue(malletJson, "inertiaAboutShaft", "mallet"),
    shaftLength: readValue(malletJson, "shaftLength", "mallet"),
    shaftMass: readValue(malletJson, "shaftMass", "mallet"),
} as const;

/** The stroke types reference/swing.json keys, in the presets' order (the engine's STROKE_TYPES). */
export const SWING_REFERENCE_TYPES = [
    "single-ball",
    "drive",
    "stop-ac",
    "stop-gc",
    "half-roll",
    "full-roll",
    "pass-roll",
] as const;

/**
 * The default player's body as the swing sees it (reference/swing.json, `body`): the backswing's limit θ_max (rad), the
 * shaft's greatest angle from vertical at the top of the backswing (P2b.2b.2c.1 design §5.2); the head's greatest rise
 * at the top of any backswing (`headRiseLimit`, m; firmness design §3); and the swing-mode
 * effort law's τ_0 (`effortTorque`, N·m) and ω_max (`effortSpeed`, rad/s), fitted by scripts/fitStrokeShape.ts, with
 * κ (`effortShare`), the share of ω_max the drive uses at contact at full effort, read only by the fit (design §4.4);
 * the hands' peak acceleration along aim (`handAcceleration`, m/s²), which sets the advance's ramp, a body
 * property the player never sets (P2b.2b.2c.1 design, Amendments); and the arms' assist on a hands-led downswing, its
 * isometric force F_0 (`assistForce`, N) and the hands' speed v_max (`assistSpeed`, m/s), fitted by
 * scripts/assistFit.ts (firmness design §4).
 */
export const swingBodyReference = {
    backswingLimit: readValue(swingJson.body, "backswingLimit", "swing.body"),
    headRiseLimit: readValue(swingJson.body, "headRiseLimit", "swing.body"),
    effortTorque: readValue(swingJson.body, "effortTorque", "swing.body"),
    effortSpeed: readValue(swingJson.body, "effortSpeed", "swing.body"),
    effortShare: readValue(swingJson.body, "effortShare", "swing.body"),
    handAcceleration: readValue(swingJson.body, "handAcceleration", "swing.body"),
    assistForce: readValue(swingJson.body, "assistForce", "swing.body"),
    assistSpeed: readValue(swingJson.body, "assistSpeed", "swing.body"),
} as const;

/** A key of `swingReference`. */
export type SwingReferenceType = (typeof SWING_REFERENCE_TYPES)[number];

/**
 * A sourced kinematic pair (P2b.2b.2a design §6.1): a backswing (m, the head centre's rise) against the contact speed
 * (m/s) or the downswing time (s) measured with it; exactly one of the two.
 */
export interface KinematicPair extends Sourced {
    readonly backswing: number;
    readonly contactSpeed: number | null;
    readonly downswingTime: number | null;
}

/** One stroke type's stroke-shape figures (reference/swing.json; P2b.2b.2a design §6). */
export interface StrokeShapeReference {
    readonly pendulumShare: ReferenceValue;
    readonly handAngle: ReferenceValue;
    /** The sourced backswing range (m), or null where none was found. */
    readonly backswingRange: { readonly low: ReferenceValue; readonly high: ReferenceValue } | null;
    readonly finish: ReferenceQuote;
    /** The rolls' sourced tempo, or null. */
    readonly tempo: ReferenceQuote | null;
    readonly kinematics: readonly KinematicPair[];
    /** The fit's default backswing (m), and the planned speed (m/s) it gives at intensity 0 (design §5.3). */
    readonly defaultBackswing: ReferenceValue;
    readonly defaultSpeed: ReferenceValue;
    /** Carry mode's hands' tempo (the rolls), or null. */
    readonly handTempo: { readonly slow: ReferenceValue } | null;
}

function has(section: unknown, key: string): boolean {
    return typeof section === "object" && section !== null && key in section;
}

function readPairs(entry: unknown, path: string): readonly KinematicPair[] {
    if (!has(entry, "kinematics")) {
        return [];
    }
    return readArray(entry, "kinematics", path).map((item, i) => {
        const at = `${path}.kinematics[${i}]`;
        const contactSpeed = has(item, "contactSpeed") ? readNumber(item, "contactSpeed", at) : null;
        const downswingTime = has(item, "downswingTime") ? readNumber(item, "downswingTime", at) : null;
        if ((contactSpeed === null) === (downswingTime === null)) {
            throw new ReferenceDataError(at, "must give exactly one of contactSpeed and downswingTime");
        }
        return {
            backswing: readNumber(item, "backswing", at),
            contactSpeed,
            downswingTime,
            ...readSourced(item, at),
        };
    });
}

/** The swing presets' retired effort pulse (P2b.2b.2a): the effort is now the body's (P2b.2b.2c.1 design §4.4). */
const RETIRED_KEYS: readonly string[] = ["torqueMax", "tempoSlow", "tempoFast"];
/** The rolls' retired fast tempo: the arms' assist sets the hands' pace above intensity 0 (firmness design §4). */
const RETIRED_TEMPO = "handTempoFast";

/**
 * Stroke type `type`'s entry in the swing section `section` (reference/swing.json). Throws a ReferenceDataError for a
 * missing or malformed entry, the retired handTempoFast, a retired effort key (torqueMax, tempoSlow,
 * tempoFast) or a retired defaultIntensity, a dead knob now that an absent intensity is 0 for every preset.
 */
export function readShape(section: unknown, type: SwingReferenceType): StrokeShapeReference {
    const path = `swing.${type}`;
    if (!has(section, type)) {
        throw new ReferenceDataError(path, "missing");
    }
    const entry = (section as Record<string, unknown>)[type];
    for (const key of RETIRED_KEYS) {
        if (has(entry, key)) {
            throw new ReferenceDataError(
                `${path}.${key}`,
                "retired: swing mode's effort is the body's effortTorque and effortSpeed (P2b.2b.2c.1 design §4.4)",
            );
        }
    }
    if (has(entry, RETIRED_TEMPO)) {
        throw new ReferenceDataError(
            `${path}.${RETIRED_TEMPO}`,
            "retired: the arms' assist (body.assistForce, body.assistSpeed) sets the hands' pace above intensity 0 " +
                "(P2b.2b.2c.3b.2 design §4)",
        );
    }
    if (has(entry, "defaultIntensity")) {
        throw new ReferenceDataError(
            `${path}.defaultIntensity`,
            "retired: the default stroke fixes the backswing, and a stroke that gives no intensity swings at 0 " +
                "(see the P2b.2b.2c.1 design's Amendments, 2026-10-18)",
        );
    }
    const low = has(entry, "backswingLow");
    if (low !== has(entry, "backswingHigh")) {
        throw new ReferenceDataError(path, "backswingLow and backswingHigh must be given together");
    }
    const backswingRange = low
        ? { low: readValue(entry, "backswingLow", path), high: readValue(entry, "backswingHigh", path) }
        : null;
    if (backswingRange !== null && !(backswingRange.low.value <= backswingRange.high.value)) {
        throw new ReferenceDataError(path, "backswingLow must not exceed backswingHigh");
    }
    return {
        pendulumShare: readValue(entry, "pendulumShare", path),
        handAngle: readValue(entry, "handAngle", path),
        backswingRange,
        finish: readQuote(entry, "finish", path),
        tempo: has(entry, "tempo") ? readQuote(entry, "tempo", path) : null,
        kinematics: readPairs(entry, path),
        defaultBackswing: readValue(entry, "defaultBackswing", path),
        defaultSpeed: readValue(entry, "defaultSpeed", path),

        handTempo: has(entry, "handTempoSlow") ? { slow: readValue(entry, "handTempoSlow", path) } : null,
    };
}

/** The strokes whose distance ratio the fit targets (reference/swing.json, `ratioTargets`). */
export type RatioTargetKey = "drive" | "stop-ac";

/** A fit target: the croqueted ball's distance over the striker's ball's, and the mallet speed it was measured at. */
export interface RatioTarget {
    readonly ratio: ReferenceValue;
    readonly speed: ReferenceValue;
}

/**
 * Gugan 5's drive and stop-shot targets in the swing section `section`. Throws a ReferenceDataError for a missing or
 * malformed entry, a ratio outside its tolerance bounds or without them, or a speed that is not positive.
 */
export function readRatioTargets(section: unknown): Readonly<Record<RatioTargetKey, RatioTarget>> {
    const targets = has(section, "ratioTargets") ? (section as Record<string, unknown>)["ratioTargets"] : undefined;
    const read = (key: RatioTargetKey): RatioTarget => {
        const path = `swing.ratioTargets.${key}`;
        const entry = has(targets, key) ? (targets as Record<string, unknown>)[key] : undefined;
        const target = { ratio: readValue(entry, "ratio", path), speed: readValue(entry, "speed", path) };
        if (target.ratio.bounds === undefined) {
            throw new ReferenceDataError(`${path}.ratio`, "must give its tolerance as bounds");
        }
        if (!(target.speed.value > 0)) {
            throw new ReferenceDataError(`${path}.speed`, "must be positive");
        }
        return target;
    };
    return { drive: read("drive"), "stop-ac": read("stop-ac") };
}

/** Gugan 5's drive and stop-shot ratio targets, which the croquet-stroke fit aims at (P2b.2b.2c.2 design §5.1). */
export const ratioTargetsReference = readRatioTargets(swingJson);

/**
 * The stroke shape per stroke type (P2b.2b.2a design §6): sourced figures, labelled placeholders and the fit's derived
 * defaults (scripts/fitStrokeShape.ts).
 */
export const swingReference: Readonly<Record<SwingReferenceType, StrokeShapeReference>> = Object.fromEntries(
    SWING_REFERENCE_TYPES.map((type) => [type, readShape(swingJson, type)]),
) as Record<SwingReferenceType, StrokeShapeReference>;
