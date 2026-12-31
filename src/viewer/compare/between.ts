/**
 * The model's frame between its frames (comparison mode plan, addition 2): the clip steps 0.125 ms, the model's
 * follow-through 2 ms, so Compare draws the model interpolated linearly between its two neighbouring frames.
 */
import type { Frame, HeadPose, LawnPoint, SidePoint } from "../../lab/frames";

const mix = (a: number, b: number, u: number): number => a + (b - a) * u;
const side = (a: SidePoint, b: SidePoint, u: number): SidePoint => ({ x: mix(a.x, b.x, u), z: mix(a.z, b.z, u) });
const head = (a: HeadPose, b: HeadPose, u: number): HeadPose => ({
    ...side(a, b, u),
    pitch: mix(a.pitch, b.pitch, u),
    across: mix(a.across, b.across, u),
    yaw: mix(a.yaw, b.yaw, u),
});
const lawn = (a: LawnPoint, b: LawnPoint, u: number): LawnPoint => ({
    along: mix(a.along, b.along, u),
    across: mix(a.across, b.across, u),
});
const each = <T>(a: readonly T[], b: readonly T[], f: (p: T, q: T) => T): T[] => a.map((p, i) => f(p, b[i] ?? p));

/** `frames` (in time order) at `t`: interpolated between its neighbours; the first before them, the last after. */
export function frameBetween(frames: readonly Frame[], t: number): Frame | null {
    const first = frames[0];
    const last = frames[frames.length - 1];
    if (first === undefined || last === undefined) return null;
    if (t <= first.t) return first;
    if (t >= last.t) return last;
    let lo = 0;
    let hi = frames.length - 1;
    while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if ((frames[mid] as Frame).t <= t) lo = mid;
        else hi = mid;
    }
    const a = frames[lo] as Frame;
    const b = frames[hi] as Frame;
    const u = (t - a.t) / (b.t - a.t);
    return {
        t,
        head: head(a.head, b.head, u),
        top: side(a.top, b.top, u),
        bottom: side(a.bottom, b.bottom, u),
        low: mix(a.low, b.low, u),
        balls: each(a.balls, b.balls, (p, q) => side(p, q, u)),
        lawn: each(a.lawn, b.lawn, (p, q) => lawn(p, q, u)),
        ...(a.others === undefined ? {} : { others: each(a.others, b.others ?? [], (p, q) => lawn(p, q, u)) }),
        spin: each(a.spin, b.spin, (p, q) => mix(p, q, u)),
        turf: mix(a.turf, b.turf, u),
        face: mix(a.face, b.face, u),
    };
}
