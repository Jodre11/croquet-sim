/**
 * Watching a shot once it is played (shot played design §3): from behind a ball on its own, as it goes; and back from
 * them all while more than one is moving, until only those still moving are left to close in on. The view looks along the
 * aim throughout, and it depends only on the time shown, so that a replay is the same.
 */
import type { Frame, FramedPlay, LawnPoint } from "../lab/frames";
import { COURT, onCourt, type CourtPoint, type Place } from "../lab/index";
import { frameBetween } from "./compare/between";
import { FOCAL, type Camera } from "./scene";

const RADIUS = COURT.ball.radius;

/** A ball at a moment: where it is on the lawn, and how high its middle is (m). */
export interface Seen extends LawnPoint {
    readonly z: number;
}

const ballsIn = ({ lawn, balls, others = [] }: Frame): Seen[] => [
    ...lawn.map((p, i) => ({ ...p, z: balls[i]?.z ?? RADIUS })),
    ...others.map((p) => ({ ...p, z: RADIUS })),
];

const part = (from: number, to: number, u: number): number => from + u * (to - from);

/** Every ball of `framed` at `t` (s), as a frame lists them: between two frames, for a screen shows more than there are. */
export function ballsNow({ frames }: Pick<FramedPlay, "frames">, t: number): Seen[] {
    const frame = frameBetween(frames, t);
    return frame === null ? [] : ballsIn(frame);
}

/** Where on the court each of `balls`, of a stroke played at `place`, is. */
export const onLawn = (balls: readonly Seen[], place: Place): (CourtPoint & { readonly z: number })[] =>
    balls.map((ball) => ({ ...onCourt(place, ball), z: ball.z }));

/** How far (m) a ball has gone, or has to go, for it to count as moving. */
const MOVES = 0.005;

/** From when to when (s) each ball of `frames` moves; null for one that never does. */
function movesOf(frames: readonly Frame[]): ({ readonly from: number; readonly until: number } | null)[] {
    const all = frames.map(ballsIn);
    const [first, last] = [all[0] ?? [], all.at(-1) ?? []];
    return first.map((start, i) => {
        const end = last[i] ?? start;
        const apart = (balls: readonly Seen[], from: Seen): boolean => {
            const at = balls[i] ?? from;
            return Math.hypot(at.along - from.along, at.across - from.across) > MOVES;
        };
        const from = all.findIndex((balls) => apart(balls, start));
        const until = all.reduce((last, balls, k) => (apart(balls, end) ? k : last), -1);
        return from < 0 || until < 0
            ? null
            : { from: (frames[from] as Frame).t, until: (frames[Math.max(from, until)] as Frame).t };
    });
}

/** How far (m) from the eye what it watches is at the least, and how far ahead of a ball on its own it looks. */
const NEAREST = 2.4;
const AHEAD = 0.9;
/** How far (rad) it looks down on a ball on its own, and on balls well spread, and how far apart (m) those are. */
const [LOW, HIGH] = [(20 * Math.PI) / 180, (42 * Math.PI) / 180];
const SPREAD = 14;
/** How much of the view's half-width and half-height the balls may take. */
const FILLS = 0.78;
/** How long (s) the view takes to go from some balls to others. */
export const EASE = 1.2;

const smooth = (u: number): number => {
    const x = Math.min(1, Math.max(0, u));
    return x * x * (3 - 2 * x);
};

/** A view as it is eased: where it looks (m, along the aim and across it), from how far (m), and how far down (rad). */
type View = readonly [along: number, across: number, far: number, pitch: number];

/** The view of `balls` alone, on a canvas `aspect` times as wide as high. */
function viewOf(balls: readonly Seen[], aspect: number): View {
    const [only] = balls;
    if (only !== undefined && balls.length === 1) {
        return [only.along + AHEAD, only.across, NEAREST, LOW];
    }
    const middle = (of: readonly number[]): number => (Math.min(...of) + Math.max(...of)) / 2;
    const [along, across] = [middle(balls.map((b) => b.along)), middle(balls.map((b) => b.across))];
    const out = balls.map((b) => ({ on: b.along - along, aside: Math.abs(b.across - across) }));
    const spread = 2 * Math.max(...out.map(({ on, aside }) => Math.hypot(on, aside)));
    const pitch = part(LOW, HIGH, smooth(spread / SPREAD));
    const [wide, high] = [(FILLS * aspect) / 2 / FOCAL, FILLS / 2 / FOCAL];
    const far = Math.max(
        NEAREST,
        ...out.map(({ on, aside }) => {
            const nearer = on * Math.cos(pitch);
            return Math.max(aside / wide, (Math.abs(on) * Math.sin(pitch)) / high) - nearer;
        }),
    );
    return [along, across, far, pitch];
}

/** What is watched of a play, the balls by their place in a frame, from `at` (s) on. */
interface Watched {
    readonly at: number;
    readonly balls: readonly number[];
}

/** Which balls are watched as `frames` go on: those moving, the striker's before any, and the last to stop after all. */
function watchedOf(frames: readonly Frame[]): Watched[] {
    const moves = movesOf(frames);
    const times = moves.flatMap((m) => (m === null ? [] : [m.from, m.until])).sort((a, b) => a - b);
    const watched: Watched[] = [{ at: -Infinity, balls: [0] }];
    for (const at of times) {
        const balls = moves.flatMap((m, i) => (m !== null && m.from <= at && at < m.until ? [i] : []));
        const last = watched.at(-1) as Watched;
        if (balls.length > 0 && balls.join() !== last.balls.join()) {
            watched.push({ at, balls });
        }
    }
    return watched;
}

/** The view at `t` (s) of `framed`, played at `place`, on a canvas `aspect` times as wide as high. */
export type Follow = (t: number, aspect: number) => Camera;

export function following(framed: Pick<FramedPlay, "frames">, place: Place): Follow {
    const watched = watchedOf(framed.frames);
    return (t, aspect) => {
        const at = (when: number, { balls }: Watched): View => {
            const now = ballsNow(framed, when);
            return viewOf(
                balls.flatMap((i) => now[i] ?? []),
                aspect,
            );
        };
        // How far the view still is from its balls' own at each change, for it to go on smoothly from there.
        let off: View = [0, 0, 0, 0];
        let since = -Infinity;
        const left = (when: number): View => {
            const share = 1 - smooth((when - since) / EASE);
            return off.map((o) => o * share) as unknown as View;
        };
        let now = watched[0] as Watched;
        for (const next of watched.slice(1)) {
            if (next.at > t) {
                break;
            }
            const [still, was, is] = [left(next.at), at(next.at, now), at(next.at, next)];
            off = still.map((o, k) => o + (was[k] as number) - (is[k] as number)) as unknown as View;
            since = next.at;
            now = next;
        }
        const [view, still] = [at(t, now), left(t)];
        const [along, across, far, pitch] = view.map((v, k) => v + (still[k] as number)) as unknown as View;
        return {
            at: onCourt(place, { along, across }),
            bearing: place.bearing,
            back: far * Math.cos(pitch),
            up: far * Math.sin(pitch),
            pitch,
        };
    };
}
