/**
 * The jump shot: the single-ball stroke leaned forward, so that the mallet drives the ball down into the turf and the
 * turf throws it up. Nothing about the jump is scripted; these are only the set-up's start values and what is read of
 * the play. Sources and measurements: docs/superpowers/probes/compare/2026-12-26-jumps.md.
 */
import type { FramedPlay, SidePoint } from "./frames";
import { textBook, type MapPlan, type StrokeExtras } from "./play";

/** A special shot's start values: the single-ball stroke's plan, inputs beyond it and power. */
export interface ShotStart {
    readonly plan: MapPlan;
    readonly extras: StrokeExtras;
    readonly power: number;
}

/**
 * The jump shot's start values. The lean is the filmed jumps F3 and F4's (23–24° at the strike), and so is the ball met
 * 5 mm above the face's centre. The feet are level with the ball and the swing is stopped after the hit: "the balls of
 * your feet should be roughly level", "with little follow through" (van der Touw). The power is an assumption: enough
 * to clear a ball lying 0.4 to 1.2 m ahead.
 */
export function jumpStart(): ShotStart {
    return {
        plan: { ...textBook("single-ball"), lean: (24 * Math.PI) / 180, feet: 0, drive: -0.5 },
        extras: { up: 0.005, jump: true },
        power: 1.4,
    };
}

/** What a ball's flight did (m): its greatest rise, how far on that was, and where it first came down. */
export interface Flight {
    readonly rise: number;
    readonly peakAt: number;
    readonly landsAt: number;
    /** The play time (s) by which it had come down. */
    readonly landedBy: number;
    /** The nearest and furthest a like ball could lie on the line and be cleared; null where none is. */
    readonly clears: { readonly from: number; readonly to: number } | null;
}

/** Below this rise (m) a ball has hopped, not jumped: the bread-and-butter strokes' balls hop by a few millimetres. */
const JUMP_RISE = 0.02;

/** Numerical: the spacing (m) at which a ball to clear is tried along the line. */
const CLEAR_STEP = 0.01;

/**
 * Where along the line (m) a falling `flight` reaches the lawn, its centre at `radius`: the last two frames surely
 * before the bounce, carried on straight (the lowest frame may already be past it).
 */
function landing(flight: readonly SidePoint[], radius: number): number {
    const last = flight[flight.length - 1] as SidePoint;
    const b = flight[flight.length - 2] ?? last;
    const a = flight[flight.length - 3] ?? b;
    return a.z > b.z ? b.x + ((b.x - a.x) * (b.z - radius)) / (a.z - b.z) : last.x;
}

/** The striker's ball's first flight in `framed`, or null where it did not jump. */
export function flightOf(framed: FramedPlay): Flight | null {
    const seen = framed.frames.flatMap(({ t, balls: [ball] }) => (ball === undefined ? [] : [{ t, ball }]));
    const path = seen.map(({ ball }) => ball);
    const [first] = path;
    if (first === undefined) {
        return null;
    }
    const ground = first.z;
    const up = path.findIndex((b) => b.z > ground + JUMP_RISE);
    if (up < 0) {
        return null;
    }
    // The first bounce lies between two frames: the ball falls until the frame before a higher one. Heights are
    // rounded, so frames about the peak may be level.
    let top = up;
    while (top + 1 < path.length && (path[top + 1] as SidePoint).z >= (path[top] as SidePoint).z) {
        top += 1;
    }
    let low = top;
    while (low + 1 < path.length && (path[low + 1] as SidePoint).z <= (path[low] as SidePoint).z) {
        low += 1;
    }
    const peak = path[top] as SidePoint;
    const flight = path.slice(0, low + 1);
    const lands = landing(flight, framed.radius);
    const reach = 2 * framed.radius;
    let from: number | null = null;
    let to = 0;
    for (let d = reach; d < lands - first.x; d += CLEAR_STEP) {
        if (flight.every((b) => Math.hypot(b.x - first.x - d, b.z - ground) >= reach)) {
            from ??= d;
            to = d;
        }
    }
    return {
        rise: peak.z - ground,
        peakAt: peak.x - first.x,
        landsAt: lands - first.x,
        landedBy: (seen[low] as (typeof seen)[number]).t,
        clears: from === null ? null : { from, to },
    };
}
