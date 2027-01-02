/**
 * A stroke among the hoops, the peg and the balls so near that a ball meets one before the mallet has done with it.
 * Which those are is found by playing the stroke on the open lawn first; the strike is then played again with them in
 * it. Design: docs/superpowers/specs/2027-01-01-strike-among-hoops-design.md.
 */
import type { Finding } from "../engine/faults";
import { ballPairKey, obstacleKey } from "../engine/impact/contacts";
import { barClearance, hoopBars, pegBar } from "../engine/impact/malletBars";
import type { BarHit, HeadState, ImpactResult, MalletHead } from "../engine/impact/types";
import { dot, length, sub, type Vec3 } from "../engine/math/vec3";
import { IN_REACH } from "../engine/movingHoop";
import type { BallId, BallState, BallStates, Hoop, Segment, ShotEvent, ShotResult, World } from "../engine/types";
import { BALL_IDS } from "../engine/types";
import { hoopHalfSpan, hoopLateral, motionParamsAt, uprightsOf } from "../engine/world";

/** A point on the lawn (m). */
interface Point {
    readonly x: number;
    readonly y: number;
}

/** Numerical: a ball that has gone no further (m) than this in the stroke has not been moved by it. */
export const STILL = 1e-4;

/** Numerical: two things that overlap by no more (m) than this only touch, their places being carried to and fro. */
const TOUCH = 5e-10;

/** The peg's id among the things standing on a court, whose others are its hoops' ids. */
export const PEG = "peg";

const between = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The distance (m) between the lines `a` to `b` and `c` to `d` on the lawn. */
function apart(a: Point, b: Point, c: Point, d: Point): number {
    const turn = (p: Point, q: Point, r: Point): number => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    if (turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0) {
        return 0;
    }
    const to = (p: Point, q: Point, r: Point): number => {
        const long = (r.x - q.x) ** 2 + (r.y - q.y) ** 2;
        const u = long === 0 ? 0 : ((p.x - q.x) * (r.x - q.x) + (p.y - q.y) * (r.y - q.y)) / long;
        const on = Math.min(1, Math.max(0, u));
        return Math.hypot(p.x - q.x - on * (r.x - q.x), p.y - q.y - on * (r.y - q.y));
    };
    return Math.min(to(a, c, d), to(b, c, d), to(c, a, b), to(d, a, b));
}

/** The hoops and the peg of `world`: each one's id, its posts' middles and how thick they are (m). */
const standing = (world: World) => [
    ...world.hoops.map((hoop) => {
        const [a, b] = uprightsOf(hoop, world.ballUpright);
        return { id: hoop.id, ends: [a.centre, b.centre] as const, radius: hoop.uprightRadius };
    }),
    { id: PEG, ends: [world.peg.centre, world.peg.centre] as const, radius: world.peg.radius },
];

/** The hoop or the peg that one of `balls` lies in the wire or the wood of; null where none does. */
export function liesIn(world: World, balls: BallStates): string | null {
    const reach = world.ball.radius - TOUCH;
    const met = standing(world).find(({ ends, radius }) =>
        Object.values(balls).some((b) => ends.some((end) => between(b.position, end) < reach + radius)),
    );
    return met?.id ?? null;
}

/** Whether one of `balls` lies in one of `others`. */
export const liesInOther = (world: World, balls: BallStates, others: BallStates): boolean =>
    Object.values(balls).some((a) =>
        Object.values(others).some((b) => between(a.position, b.position) < 2 * (world.ball.radius - TOUCH)),
    );

/** What the strike is played among: hoops and the peg by id, and balls. */
export interface Near {
    readonly things: readonly string[];
    readonly balls: readonly BallId[];
}

export const NOTHING: Near = { things: [], balls: [] };

/**
 * `near` with every hoop, the peg and every ball of `still` that a ball which has gone from `from` to `now` has met on
 * the way; `near` itself where there is nothing new.
 */
export function metOnTheWay(world: World, from: BallStates, now: BallStates, still: BallStates, near: Near): Near {
    const reach = world.ball.radius;
    const ways = BALL_IDS.flatMap((id) => {
        const [a, b] = [from[id]?.position, now[id]?.position];
        return a === undefined || b === undefined || between(a, b) <= STILL ? [] : [{ id, a, b }];
    });
    const things = standing(world)
        .filter(({ id }) => !near.things.includes(id))
        .filter(({ ends, radius }) => ways.some(({ a, b }) => apart(a, b, ...ends) < reach + radius))
        .map(({ id }) => id);
    const balls = BALL_IDS.filter((id) => {
        const at = near.balls.includes(id) ? undefined : still[id]?.position;
        return at !== undefined && ways.some((way) => way.id !== id && apart(way.a, way.b, at, at) < 2 * reach);
    });
    return things.length + balls.length === 0
        ? near
        : { things: [...near.things, ...things], balls: [...near.balls, ...balls] };
}

/** Numerical: how near (m) the mallet, looked at every millisecond, comes to what it may hit between two looks. */
const LOOKED = 0.01;

/** The hoops and the peg of `world`, by id, that the mallet `head` comes to in any of `states`, in the same frame. */
export function malletReaches(
    world: Pick<World, "hoops" | "peg">,
    head: MalletHead,
    states: readonly HeadState[],
    within = LOOKED,
): string[] {
    const reach = head.length + head.shaft.length;
    return [
        ...world.hoops.map((hoop) => ({ id: hoop.id, at: hoop.centre, bars: hoopBars(hoop) })),
        { id: PEG, at: world.peg.centre, bars: [pegBar(world.peg)] },
    ]
        .filter(({ at, bars }) =>
            states.some(
                (s) => between(s.position, at) < reach && bars.some((bar) => barClearance(s, head, bar) < within),
            ),
        )
        .map(({ id }) => id);
}

/** How far (m) a ball at `p` is from the nearer post of the hoop or the peg `id` of `world`. */
function clearOf(world: World, id: string, p: Point): number {
    const gaps = standing(world)
        .filter((thing) => thing.id === id)
        .flatMap(({ ends, radius }) => ends.map((end) => between(p, end) - radius - world.ball.radius));
    return Math.min(...gaps);
}

/** `near` with every ball of `still` that lies where the mallet's blow on one of the hoops `hit` may reach it. */
export function besideHit(world: World, hit: readonly string[], still: BallStates, near: Near): Near {
    const balls = BALL_IDS.filter((id) => {
        const at = near.balls.includes(id) ? undefined : still[id]?.position;
        return at !== undefined && hit.some((thing) => clearOf(world, thing, at) < IN_REACH);
    });
    return balls.length === 0 ? near : { ...near, balls: [...near.balls, ...balls] };
}

/** A ball no farther (m) than this from a wire or the peg leans on it, and is shaken when that is hit. Assumed. */
const LEANS = 5e-4;

/** Whether a ball at `p` leans on the hoop or the peg `id` of `world`. */
export const leansOn = (world: World, id: string, p: Point): boolean => clearOf(world, id, p) < LEANS;

/** How long (s) after the mallet hits a hoop a ball that it touches was moved by that. Assumed. */
const SHAKEN_BY = 0.1;

/** When something touched a ball: a hoop or the peg by its id, or another ball (null). */
interface Touch {
    readonly ball: BallId;
    readonly by: string | null;
    readonly t: number;
}

/** What touched each ball in the strike `result` and in `motion` (withStrike's), the strike's end at time 0. */
export function touchesIn(motion: ShotResult, result: ImpactResult): Touch[] {
    const pairs = BALL_IDS.flatMap((a, i) =>
        BALL_IDS.slice(i + 1).flatMap((b) => {
            const t = metInStrike(result, a, b);
            return t === null ? [] : [a, b].map((ball) => ({ ball, by: null, t: t - result.duration }));
        }),
    );
    const rolled = motion.events.flatMap((e): Touch[] =>
        e.kind === "ball-ball"
            ? e.balls.map((ball) => ({ ball, by: null, t: e.t }))
            : e.kind === "ball-obstacle"
              ? [{ ball: e.ball, by: e.obstacleId.split("/")[0] ?? null, t: e.t }]
              : [],
    );
    return [...pairs, ...rolled];
}

/**
 * Whether the mallet's hitting `id` at `t` shook or moved a ball that lay still (Law 29.1.10): one that leant on it, or
 * that it then touched before another ball did. `touches` is touchesIn's, and `at` says where the balls are.
 */
export function shookBall(
    world: World,
    { id, t }: BarHit,
    touches: readonly Touch[],
    at: (ball: BallId, t: number) => BallState | undefined,
): boolean {
    return BALL_IDS.some((ball) => {
        const was = at(ball, t);
        if (was === undefined || length(was.velocity) > STILL) {
            return false;
        }
        const next = touches.filter((touch) => touch.ball === ball && touch.t >= t).sort((a, b) => a.t - b.t)[0];
        return leansOn(world, id, was.position) || (next?.by === id && next.t < t + SHAKEN_BY);
    });
}

/** One instant of the strike: when (s from the impact's start), and its balls as `ids` lists them. */
export interface StrikeStep {
    readonly t: number;
    readonly balls: readonly BallState[];
}

/** Each passage of ball `id`'s middle between the wires of `hoop` through the strike's `steps`. */
function passages(steps: readonly StrikeStep[], index: number, id: BallId, hoop: Hoop, radius: number): ShotEvent[] {
    const on = (p: Vec3): number => dot(sub(p, hoop.centre), hoop.normal);
    return steps.flatMap(({ t, balls }, i): ShotEvent[] => {
        const [was, is] = [steps[i - 1]?.balls[index]?.position, balls[index]?.position];
        if (was === undefined || is === undefined || on(was) >= 0 === on(is) >= 0) {
            return [];
        }
        const between =
            Math.abs(dot(sub(is, hoop.centre), hoopLateral(hoop))) < hoopHalfSpan(hoop) &&
            is.z + radius < hoop.crownClearance;
        return between ? [{ kind: "hoop-passage", t, ball: id, hoopId: hoop.id, direction: on(is) >= 0 ? 1 : -1 }] : [];
    });
}

/**
 * `rolled`, the balls' motion from the end of the strike, with what they did at `hoops` and the peg in the strike itself
 * put before it, so that one reading has both: its events at times below 0, and each ball starting from where it lay.
 * `hoops` stand in the strike's own frame, `from` in `world`.
 */
export function withStrike(
    rolled: ShotResult,
    world: World,
    from: BallStates,
    strike: { readonly result: ImpactResult; readonly steps: readonly StrikeStep[]; readonly hoops: readonly Hoop[] },
): ShotResult {
    const { result, steps, hoops } = strike;
    const ids = BALL_IDS.filter((id) => result.balls[id] !== undefined);
    const last = ids.map((id) => result.handover[id] as BallState);
    const through = [...steps, { t: result.duration, balls: last }];
    const events = ids.flatMap((id, i): ShotEvent[] => {
        const prefix = obstacleKey(id, "");
        const hits = Object.entries(result.timeline)
            .filter(([key]) => key.startsWith(prefix))
            .flatMap(([key, contacts]) =>
                contacts.map(({ start }): ShotEvent => {
                    const obstacleId = key.slice(prefix.length);
                    return { kind: "ball-obstacle", t: start, ball: id, obstacleId, resting: false };
                }),
            );
        return [...hits, ...hoops.flatMap((hoop) => passages(through, i, id, hoop, world.ball.radius))];
    });
    const segments = Object.fromEntries(
        Object.entries(rolled.segments).map(([id, after]) => {
            const start = from[id as BallId];
            const lay = (at: BallState): Segment => ({
                t0: -result.duration,
                t1: 0,
                phase: "stationary",
                start: at,
                params: motionParamsAt(world, at.position),
            });
            return [id, start === undefined ? after : [lay(start), ...after]];
        }),
    );
    const before = events.map((e) => ({ ...e, t: e.t - result.duration })).sort((a, b) => a.t - b.t);
    return { ...rolled, segments, events: [...before, ...rolled.events] };
}

/** When `a` and `b` first met in the strike (s from the impact's start), not having lain touching; null for never. */
export const metInStrike = ({ timeline }: ImpactResult, a: BallId, b: BallId): number | null =>
    timeline[ballPairKey(a, b)]?.[0]?.start ?? null;

/** The laws the player is told of, each a fault for what the mallet did to the ball. */
export type ToldLaw = "29.1.5" | "29.1.6" | "29.1.7" | "29.1.8" | "29.1.9" | "29.1.10" | "29.1.11" | "29.1.13";

/** A fault in the stroke, as the player is told of it. */
export interface ToldFault {
    readonly law: ToldLaw;
    /** The hoop or the peg that a crush was against, or that the mallet hit; null for any other fault. */
    readonly id: string | null;
    /** Whether it is one only if it is seen or heard, or told from how the balls went (Law 29.2.7). */
    readonly ifSeen: boolean;
}

const TOLD: Readonly<Record<string, ToldLaw>> = {
    "29.1.5": "29.1.5",
    "29.1.6.1": "29.1.6",
    "29.1.6.2": "29.1.6",
    "29.1.7": "29.1.7",
    "29.1.8": "29.1.8",
    "29.1.9": "29.1.9",
    "29.1.11": "29.1.11",
    "29.1.13": "29.1.13",
};

/** What the judge found in `striker`'s stroke, each fault once, in the order it was found. */
export function toldFaults(findings: readonly Finding[], { timeline }: ImpactResult, striker: BallId): ToldFault[] {
    const prefix = obstacleKey(striker, "");
    const at = (t: number): string | null => {
        const key = Object.keys(timeline).find(
            (k) => k.startsWith(prefix) && timeline[k]?.some(({ start, end }) => start <= t && t < end),
        );
        return key === undefined ? null : (key.slice(prefix.length).split("/")[0] ?? null);
    };
    const told = findings.flatMap(({ law, t }): ToldFault[] => {
        const known = TOLD[law];
        const crush = known === "29.1.8" || known === "29.1.9";
        return known === undefined ? [] : [{ law: known, id: crush ? at(t) : null, ifSeen: known === "29.1.7" }];
    });
    return told.filter((a, i) => told.findIndex((b) => b.law === a.law && b.id === a.id) === i);
}
