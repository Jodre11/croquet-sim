/**
 * The mallet meeting a hoop or the peg (mallet hits the hoop design, 2027-01-01): its head and its shaft against round
 * bars, a hoop's two wires and its crown, or the peg. Each bar is met where it is nearest. A hoop's bars are pushed
 * across and along it, as it swings (hoopSwing.ts), and never up or down.
 */
import { ZERO, add, length, scale, sub, vec3, type Vec3 } from "../math/vec3";
import type { Hoop } from "../types";
import { hoopHalfSpan, hoopLateral } from "../world";
import { lawFromContactTime, type PairLaw } from "./contactLaw";
import { rotate, rotateInverse } from "./rigidBody";
import { boxDistance } from "./shape";
import type { HeadState, MalletHead } from "./types";

/** Half the shaft's thickness (m). Assumed. */
export const SHAFT_RADIUS = 0.0125;

/** The peg's height (m), 18 inches: the extension is no part of it (Law 5.1). */
const PEG_TOP = 0.4572;

/** Numerical: how finely (m) the nearest place along a bar is found. */
const NEAREST = 1e-7;

/** A round bar: a hoop's wire or crown, or the peg. */
export interface Bar {
    /** Its hoop's id, or the peg's. */
    readonly of: string;
    /** The hoop it is part of, where that gives; null where it stands still. */
    readonly hoop: Hoop | null;
    /** Its ends, and how far out of the hoop's middle each is, in half spans: 1 at uprightsOf's first wire. */
    readonly ends: readonly [Vec3, Vec3];
    readonly sides: readonly [number, number];
    readonly radius: number;
}

/** The bars of `hoop`: its two wires and its crown. */
export function hoopBars(hoop: Hoop): Bar[] {
    const top = hoop.crownClearance + hoop.uprightRadius;
    const out = scale(hoopLateral(hoop), hoopHalfSpan(hoop));
    const at = (side: number, z: number): Vec3 => {
        const foot = add(hoop.centre, scale(out, side));
        return vec3(foot.x, foot.y, z);
    };
    const bar = (a: number, b: number, from: number): Bar => ({
        of: hoop.id,
        hoop: hoop.make === undefined ? null : hoop,
        ends: [at(a, from), at(b, top)],
        sides: [a, b],
        radius: hoop.uprightRadius,
    });
    return [bar(1, 1, 0), bar(-1, -1, 0), bar(1, -1, top)];
}

/** The peg as a bar. */
export function pegBar(peg: { readonly id: string; readonly centre: Vec3; readonly radius: number }): Bar {
    const { x, y } = peg.centre;
    return { of: peg.id, hoop: null, ends: [vec3(x, y, 0), vec3(x, y, PEG_TOP)], sides: [0, 0], radius: peg.radius };
}

/** Where the head or the shaft is nearest a bar. */
export interface BarGap {
    /** How far clear of it (m): negative where they overlap. */
    readonly gap: number;
    /** From the bar to the mallet. */
    readonly normal: Vec3;
    /** On the bar's middle line, and how far along that from its first end, 0 to 1. */
    readonly point: Vec3;
    readonly at: number;
}

/** Where along a bar the convex `gap` is least: midway where it is least over a length. */
function nearestOn(gap: (at: number) => number, long: number): number {
    let [from, to] = [0, 1];
    while ((to - from) * long > NEAREST) {
        const third = (to - from) / 3;
        const [a, b] = [gap(from + third), gap(to - third)];
        if (a <= b) {
            to -= third;
        }
        if (b <= a) {
            from += third;
        }
    }
    return (from + to) / 2;
}

/** The head's distance (m) from the point `p` of its body's frame, and its outward normal there. */
function headGap({ shape, length: long }: MalletHead, p: Vec3): { readonly distance: number; readonly normal: Vec3 } {
    if (shape.kind === "box") {
        return boxDistance(shape, long, p);
    }
    const around = Math.sqrt(p.y * p.y + p.z * p.z);
    const [past, out] = [Math.abs(p.x) - long / 2, around - shape.radius];
    const ahead = vec3(p.x >= 0 ? 1 : -1, 0, 0);
    const aside = around > 0 ? vec3(0, p.y / around, p.z / around) : vec3(0, 0, 1);
    if (past <= 0 || out <= 0) {
        return past >= out ? { distance: past, normal: ahead } : { distance: out, normal: aside };
    }
    const distance = Math.sqrt(past * past + out * out);
    return { distance, normal: add(scale(ahead, past / distance), scale(aside, out / distance)) };
}

/** Where `head`, in `state`, and its shaft are nearest `bar`, moved by `moved` (m) from where it stands at rest. */
export function barGaps(state: HeadState, head: MalletHead, bar: Bar, moved = ZERO): readonly [BarGap, BarGap] {
    const body = (p: Vec3): Vec3 => rotateInverse(state.orientation, sub(p, state.position));
    const [a, b] = [body(add(bar.ends[0], moved)), body(add(bar.ends[1], moved))];
    const along = sub(b, a);
    const on = (at: number): Vec3 => add(a, scale(along, at));
    const told = (at: number, distance: number, normal: Vec3, thick: number): BarGap => ({
        gap: distance - bar.radius - thick,
        normal: rotate(state.orientation, normal),
        point: add(add(bar.ends[0], moved), scale(sub(bar.ends[1], bar.ends[0]), at)),
        at,
    });
    const long = length(along);
    const ofHead = nearestOn((at) => headGap(head, on(at)).distance, long);
    const near = headGap(head, on(ofHead));
    // The shaft runs up the body's z from the socket.
    const off = (p: Vec3): Vec3 =>
        sub(p, add(head.socket, vec3(0, 0, Math.min(Math.max(p.z - head.socket.z, 0), head.shaft.length))));
    const ofShaft = nearestOn((at) => length(off(on(at))), long);
    const from = off(on(ofShaft));
    const clear = length(from);
    // headGap's normal points from the head to the bar.
    return [
        told(ofHead, near.distance, scale(near.normal, -1), 0),
        told(ofShaft, clear, clear > 0 ? scale(from, -1 / clear) : vec3(0, 0, 1), SHAFT_RADIUS),
    ];
}

/** The least gap (m) between the mallet and `bar`, where that stands at rest. */
export const barClearance = (state: HeadState, head: MalletHead, bar: Bar): number =>
    Math.min(...barGaps(state, head, bar).map(({ gap }) => gap));

/**
 * The law of the mallet against a bar. Nothing has been measured of it: it is given a ball's own restitution and
 * contact time on a wire, for the head's mass. What the wire gives comes from the hoop.
 */
export const barLaw = (head: MalletHead, restitution: number, contactTime: number): PairLaw =>
    lawFromContactTime(head.mass, restitution, contactTime, 0);

/** How fast (m/s) any part of the mallet may be moving, at the most. */
export const fastest = ({ velocity, angularVelocity }: HeadState, head: MalletHead): number =>
    length(velocity) + length(angularVelocity) * (head.length + head.socket.z + head.shaft.length);
