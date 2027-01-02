/**
 * The real court a stroke may be played on: where the striker's ball lies and which way it is aimed, the hoop or peg
 * then ahead of it, and what the balls did among the hoops, the peg and the boundary. The stroke itself is still worked
 * out in the aim's own frame. Design: docs/superpowers/specs/2026-12-27-court-map-design.md.
 */
import { judgeHoopRun } from "../engine/hoopRun";
import { add, dot, scale, sub, vec3, type Vec3 } from "../engine/math/vec3";
import type { BallId, BallState, BallStates, Hoop, ShotResult, World } from "../engine/types";
import { defaultWorld, hoopLateral, ruleThreshold, uprightsOf } from "../engine/world";
import { courtReference } from "../reference/index";
import { PEG, STILL } from "./among";
import { GOAL_LEAST, GOAL_MOST, OFF_MOST, TURN_MOST, crownMet, type Goal } from "./goal";
import type { LawnPoint } from "./frames";

/** The standard court: x east from the west boundary, y north from the south boundary (m). */
export const COURT = defaultWorld(10);

/** How far in from the boundary the yard-line runs (m). */
export const YARD = courtReference.yardLine.value;

/** A point on the court (m), as COURT's. */
export interface CourtPoint {
    readonly x: number;
    readonly y: number;
}

/** Where the striker's ball lies, and the aim's bearing (rad), clockwise from north. */
export interface Place extends CourtPoint {
    readonly bearing: number;
}

/** Which game's laws a lawn is played by. */
export type Code = "association" | "golf";

const TURN = 2 * Math.PI;
const EAST = Math.PI / 2;

/** `angle` (rad) as a bearing, from 0 up to a whole turn. */
export const bearingOf = (angle: number): number => ((angle % TURN) + TURN) % TURN;

const aimOf = (bearing: number): Vec3 => vec3(Math.sin(bearing), Math.cos(bearing), 0);
const leftOf = (aim: Vec3): Vec3 => vec3(-aim.y, aim.x, 0);

/** `point` of the lawn, seen from the aim of a stroke at `place`, on the court. */
export function onCourt(place: Place, { along, across }: LawnPoint): CourtPoint {
    const aim = aimOf(place.bearing);
    const left = leftOf(aim);
    return { x: place.x + along * aim.x + across * left.x, y: place.y + along * aim.y + across * left.y };
}

/** `point` of the court, seen from the aim of a stroke at `place`. */
export function fromAim(place: Place, point: CourtPoint): LawnPoint {
    const aim = aimOf(place.bearing);
    const off = vec3(point.x - place.x, point.y - place.y, 0);
    return { along: dot(off, aim), across: dot(off, leftOf(aim)) };
}

/** The nearest (m) a ball's centre may lie to the boundary: nearer, it is off the court (Law 13.1.1). */
const EDGE = -ruleThreshold(COURT.outOfCourt, COURT.ball.radius, 0) + 1e-3;

const within = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

/** The point nearest to `point` that is at least `margin` (m) in from every boundary. */
const inside = ({ x, y }: CourtPoint, margin: number): CourtPoint => ({
    x: within(x, margin, COURT.lawn.width - margin),
    y: within(y, margin, COURT.lawn.length - margin),
});

const isInside = (point: CourtPoint, margin: number): boolean => {
    const kept = inside(point, margin);
    return kept.x === point.x && kept.y === point.y;
};

/** How far (m) a croqueted ball's place may shift: it is worked out from the striker's, over the gap between them. */
const SHIFT = 9e-4;

/** Whether a ball at `point` lies on the court: all but as the Law has it, and not to EDGE's millimetre further in. */
export const staysOn = (point: CourtPoint): boolean => isInside(point, EDGE - SHIFT);

/** `point` brought in to the yard-line where it is nearer the boundary (Law 15.1.2). */
export const keptInYard = (point: CourtPoint): CourtPoint => inside(point, YARD);

/** Whether a croqueted ball at `point` lies on the yard-line or inside it. */
export const staysInYard = (point: CourtPoint): boolean => isInside(point, YARD - SHIFT);

/** `place` with its ball brought back onto the court. */
export const keptOn = (place: Place): Place => ({ ...place, ...inside(place, EDGE) });

/** The spans (m) the striker's ball may lie in. */
export const EAST_SPAN = { least: EDGE, most: COURT.lawn.width - EDGE } as const;
export const NORTH_SPAN = { least: EDGE, most: COURT.lawn.length - EDGE } as const;

/** Where a shot at nothing starts from: a clear line up the court, midway between two rows of hoops. */
export const START: Place = { x: 9.6, y: 4, bearing: 0 };

/** How far apart (m) the balls lie as a match starts: seen to be separate on the smallest map. */
const MATCH_GAP = 1.8;

const HOOP_1 = (COURT.hoops.find((h) => h.id === "1") as Hoop).centre;

/**
 * Where the four balls lie as an association match starts, in the engine's order: the first on A-baulk, the yard-line's
 * half by the south boundary that balls are played in from, straight in front of hoop 1; the rest waiting on the
 * boundary, just in.
 */
export const MATCH_START: readonly CourtPoint[] = [0, 1, 2, 3].map((i) => ({
    x: HOOP_1.x + i * MATCH_GAP,
    y: i === 0 ? YARD : EDGE,
}));

/** How far in from each boundary (m) a golf croquet match's first ball lies: within the yard of corner IV asked for. */
const CORNER_IN = 0.6;

/**
 * The same as a golf croquet match starts: the first within a yard of corner IV, the south-east one (Rule 5(b)); the
 * rest waiting on the east boundary, well to the right of the shot.
 */
export const GC_START: readonly CourtPoint[] = [0, 1, 2, 3].map((i) =>
    i === 0
        ? { x: COURT.lawn.width - CORNER_IN, y: CORNER_IN }
        : { x: COURT.lawn.width - EDGE, y: CORNER_IN + i * MATCH_GAP },
);

/**
 * The middles of the yards that a golf croquet ball in hand is played from: corner IV, where each starts (GC Rule 5.2.1),
 * and the middle of the west or the east boundary, where an offside ball is sent (Rule 17.1.1).
 */
export const GC_YARDS = {
    corner: { x: COURT.lawn.width, y: 0 },
    west: { x: 0, y: COURT.lawn.length / 2 },
    east: { x: COURT.lawn.width, y: COURT.lawn.length / 2 },
} as const satisfies Readonly<Record<string, CourtPoint>>;
export type GcYard = keyof typeof GC_YARDS;

/** Whether `point` is within `yard`. */
export const inGcYard = ({ x, y }: CourtPoint, yard: GcYard): boolean =>
    Math.hypot(GC_YARDS[yard].x - x, GC_YARDS[yard].y - y) <= YARD;

/** How far short of hoop 1 (m) a golf croquet match's first ball is aimed, to lie in front of it. */
const BEFORE_HOOP = 1;

/** A match's first ball, by the code played, and its aim: straight up at hoop 1, or across the lawn to in front of it. */
export const AC_FIRST: Place = { ...(MATCH_START[0] as CourtPoint), bearing: 0 };
export const GC_FIRST: Place = ((from: CourtPoint) => ({
    ...from,
    bearing: bearingOf(Math.atan2(HOOP_1.x - from.x, HOOP_1.y - BEFORE_HOOP - from.y)),
}))(GC_START[0] as CourtPoint);

/** Where in each yard a ball is put to begin with, and its aim: from a side, straight across the lawn. */
export const GC_FROM: Readonly<Record<GcYard, Place>> = {
    corner: GC_FIRST,
    west: { x: CORNER_IN, y: GC_YARDS.west.y, bearing: Math.PI / 2 },
    east: { x: COURT.lawn.width - CORNER_IN, y: GC_YARDS.east.y, bearing: (3 * Math.PI) / 2 },
};

/** The baulk-lines, each a half of the yard-line, by their ends (Law 11.1): A by the south boundary, B by the north. */
const BAULKS = [
    { y: YARD, from: YARD, to: COURT.peg.centre.x },
    { y: COURT.lawn.length - YARD, from: COURT.peg.centre.x, to: COURT.lawn.width - YARD },
] as const;

/** Numerical: how far apart (m) the places tried along a baulk-line are. */
const ALONG = 5e-3;

/**
 * The point nearest `point` on either baulk-line where a ball lies `clear` (m), middle to middle, of `balls`; null where
 * there is none.
 */
export function onBaulk(point: CourtPoint, balls: readonly CourtPoint[] = [], clear = 0): CourtPoint | null {
    const off = (p: CourtPoint): number => Math.hypot(p.x - point.x, p.y - point.y);
    const places = BAULKS.flatMap(({ y, from, to }) => {
        const nearest = within(point.x, from, to);
        const steps = Math.ceil((to - from) / ALONG);
        return [0, ...Array.from({ length: steps }, (_, i) => i + 1).flatMap((i) => [i, -i])]
            .map((i) => ({ x: nearest + i * ALONG, y }))
            .filter(({ x }) => x >= from && x <= to)
            .filter((p) => balls.every((b) => Math.hypot(b.x - p.x, b.y - p.y) >= clear))
            .slice(0, 1);
    });
    return places.sort((a, b) => off(a) - off(b))[0] ?? null;
}

/** What a ball in hand is played in from: one of golf croquet's yards, or either baulk-line. */
export type From = GcYard | "baulk";

/** Where from each a ball is put to begin with, and its aim. */
export const PUT_AT: Readonly<Record<From, Place>> = { ...GC_FROM, baulk: AC_FIRST };

/** Whether a ball at `point` may be played in so `from`. */
export function mayComeFrom(point: CourtPoint, from: From): boolean {
    const line = from === "baulk" ? onBaulk(point) : null;
    return from === "baulk"
        ? line !== null && Math.hypot(line.x - point.x, line.y - point.y) < STILL
        : inGcYard(point, from);
}

/** The hoop or peg a stroke is at: the hoop's id, or "peg", with where it stands from the aim. */
export interface Target {
    readonly id: string;
    readonly goal: Goal;
}

/** What stands on the court, as `place`'s aim sees it. A hoop is run the way the aim goes. */
function seenFrom(place: Place): Target[] {
    const aim = aimOf(place.bearing);
    const left = leftOf(aim);
    const at = (p: Vec3): Pick<Goal, "ahead" | "across"> => {
        const { along, across } = fromAim(place, p);
        return { ahead: along, across };
    };
    return [
        ...COURT.hoops.map((hoop) => {
            const way = wayOf(hoop, aim);
            const turn = Math.atan2(way * dot(hoop.normal, left), way * dot(hoop.normal, aim));
            return { id: hoop.id, goal: { kind: "hoop" as const, ...at(hoop.centre), turn } };
        }),
        { id: PEG, goal: { kind: "peg" as const, ...at(COURT.peg.centre), turn: 0 } },
    ];
}

/** Which way along its normal `hoop` is run by a ball aimed along `aim`. */
const wayOf = (hoop: Hoop, aim: Vec3): 1 | -1 => (dot(hoop.normal, aim) >= 0 ? 1 : -1);

/** Numerical: a goal at the end of its span, carried to the court and back, is still within it. */
const ROUNDING = 1e-9;

/** The first hoop or peg on `place`'s line and within the shots' reach, null where there is none. */
export function targetAt(place: Place): Target | null {
    const [first] = seenFrom(place)
        .filter(
            ({ goal }) =>
                goal.ahead >= GOAL_LEAST - ROUNDING &&
                goal.ahead <= GOAL_MOST + ROUNDING &&
                Math.abs(goal.across) <= OFF_MOST + ROUNDING &&
                Math.abs(goal.turn) <= TURN_MOST + ROUNDING,
        )
        .sort((a, b) => a.goal.ahead - b.goal.ahead);
    return first ?? null;
}

/** The place from which the hoop or peg `id` stands as `goal` says, the hoop run `way`; the peg played at `bearing`. */
function placeAt(id: string, goal: Goal, way: 1 | -1, bearing: number): Place {
    const hoop = COURT.hoops.find((h) => h.id === id);
    const centre = hoop?.centre ?? COURT.peg.centre;
    const straight = hoop === undefined ? bearing : Math.atan2(way * hoop.normal.x, way * hoop.normal.y);
    // The hoop's line lies `turn` to the left of the aim, so the aim is as far clockwise of it.
    const at = { x: centre.x, y: centre.y, bearing: bearingOf(straight + goal.turn) };
    return { ...at, ...onCourt(at, { along: -goal.ahead, across: -goal.across }) };
}

/**
 * A place for a shot at `goal`: at the hoop or peg `now` is aimed at where that is one and leaves the ball on the court,
 * else at the first of the hoops northwards that does, or at the peg from the west, whose line is clear.
 */
export function placeFor(goal: Goal, now: Place): Place {
    const held = targetAt(now);
    const kept = held !== null && held.goal.kind === goal.kind ? held.id : null;
    const aim = aimOf(now.bearing);
    const hoops = COURT.hoops.map((h) => h.id);
    const places =
        goal.kind === "peg"
            ? [...(kept === null ? [] : [now.bearing]), EAST].map((bearing) => ({ id: PEG, way: 1 as const, bearing }))
            : [
                  ...COURT.hoops
                      .filter((h) => h.id === kept)
                      .map((h) => ({ id: h.id, way: wayOf(h, aim), bearing: 0 })),
                  ...hoops.map((id) => ({ id, way: 1 as const, bearing: 0 })),
              ];
    const found = places.map(({ id, way, bearing }) => ({ id, place: placeAt(id, goal, way, bearing) }));
    const fits = found.find(({ id, place }) => isInside(place, EDGE) && targetAt(place)?.id === id);
    return (fits ?? (found[0] as (typeof found)[number])).place;
}

/** A frame of the court about a stroke: the balls carried there from the stroke's own frame, and back. */
export interface CourtFrame {
    readonly aim: Vec3;
    to(state: BallState): BallState;
    back(state: BallState): BallState;
}

/** The court's frame about a stroke at `place`, itself worked out from `start` along `aim`. */
export function courtFrame(place: Place, start: Vec3, aim: Vec3): CourtFrame {
    const there = aimOf(place.bearing);
    const at = vec3(place.x, place.y, 0);
    const from = vec3(start.x, start.y, 0);
    const turned = (v: Vec3, a: Vec3, b: Vec3): Vec3 =>
        add(vec3(0, 0, v.z), add(scale(b, dot(v, a)), scale(leftOf(b), dot(v, leftOf(a)))));
    const carried = (s: BallState, [a, p]: readonly [Vec3, Vec3], [b, q]: readonly [Vec3, Vec3]): BallState => ({
        position: add(q, turned(sub(s.position, p), a, b)),
        velocity: turned(s.velocity, a, b),
        angularVelocity: turned(s.angularVelocity, a, b),
    });
    const [here, court] = [[aim, from] as const, [there, at] as const];
    return { aim: there, to: (s) => carried(s, here, court), back: (s) => carried(s, court, here) };
}

/** What `id` is called. */
export const nameOf = (id: string): string => (id === PEG ? "the peg" : `hoop ${id}`);

/** Whether every one of `balls` lies on `world`'s court. */
export const allOn = (world: World, balls: BallStates): boolean =>
    Object.values(balls).every((b) => isInside(b.position, world.ball.radius));

/** Every hoop's wires, and the peg. */
const POSTS = [...COURT.hoops.flatMap((h) => uprightsOf(h, COURT.ballUpright)), COURT.peg];

/** Whether a ball at `point` lies clear of every hoop's wires and the peg. */
export const clearOfPosts = ({ x, y }: CourtPoint): boolean =>
    POSTS.every(({ centre, radius }) => Math.hypot(x - centre.x, y - centre.y) >= COURT.ball.radius + radius);

/** `point` moved clear of a hoop's wire or the peg that it lies in by no more than a rounding of its place. */
export function offPosts(point: CourtPoint): CourtPoint {
    for (const { centre, radius } of POSTS) {
        const reach = COURT.ball.radius + radius;
        const off = Math.hypot(point.x - centre.x, point.y - centre.y);
        if (off < reach && off > reach - 2 * STILL) {
            const out = reach / off;
            return { x: centre.x + out * (point.x - centre.x), y: centre.y + out * (point.y - centre.y) };
        }
    }
    return point;
}

export type Side = "north" | "south" | "east" | "west";

/** A hoop a ball has started to run, and which way along its normal (Law 20.1). */
export interface Running {
    readonly id: string;
    readonly way: 1 | -1;
}

/** Something a ball did at a hoop or the peg `id`, and when (s from the start of the motion read). */
export interface Deed {
    readonly at: number;
    readonly id: string;
    /**
     * Hit it, ran it, stopped in its jaws, or met its top, which is not played: nothing after that is to be believed. Of
     * one that lay partway through: finished the run it had started, came back out the way it went in, or came out with
     * nothing known of how it got there.
     */
    readonly did: "hit" | "ran" | "jaws" | "crown" | "finished" | "back" | "through";
    /** Which way along its normal it ran the hoop, or finished running it; absent of anything else it did. */
    readonly way?: 1 | -1;
}

/** What a ball did on the court. */
export interface CourtBall {
    /** What it did at each hoop and the peg, in order. */
    readonly deeds: readonly Deed[];
    /** Where it left the court and over which boundary; null where it stayed on. */
    readonly left: (CourtPoint & { readonly at: number; readonly side: Side }) | null;
    /** Where it lies for the next stroke if it is brought in to the yard-line (Laws 14 and 15), else null. */
    readonly placed: CourtPoint | null;
    /** The hoop it now lies partway through and has started to run, to be finished in a later stroke; else null. */
    readonly partway: Running | null;
}

/** The boundary nearest to `point`. */
function sideOf({ x, y }: CourtPoint): Side {
    const gaps: [Side, number][] = [
        ["west", x],
        ["east", COURT.lawn.width - x],
        ["south", y],
        ["north", COURT.lawn.length - y],
    ];
    return gaps.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
}

/** How far (m) outside the boundary a ball off the court waits: clear of any on it, and still on the map. */
const ASIDE = 0.5;

/** The point straight off the court from `point`, over the boundary nearest to it, where a ball waits for its turn. */
export function besideCourt(point: CourtPoint): CourtPoint {
    const side = sideOf(point);
    return {
        x: side === "west" ? -ASIDE : side === "east" ? COURT.lawn.width + ASIDE : point.x,
        y: side === "south" ? -ASIDE : side === "north" ? COURT.lawn.length + ASIDE : point.y,
    };
}

/**
 * Where a ball that did as `ball` has it is brought in to by `code`, null where it lies still: to the yard-line in
 * association croquet, and in golf croquet, if it went off, to touch the boundary where it did (GC Rule 6.6.1).
 */
export function broughtInTo({ left, placed }: Pick<CourtBall, "left" | "placed">, code: Code): CourtPoint | null {
    return code === "association" ? placed : left === null ? null : inside(left, EDGE);
}

/**
 * Whether a ball at `point` is beyond a hoop run `way` and wholly out of its jaws, on the non-playing side (Law 21.2):
 * further on than one that has only just run it. One on the borderline is in them (Law 21.5).
 */
export function beyondHoop({ x, y }: CourtPoint, { id, way }: Running): boolean {
    const hoop = COURT.hoops.find((h) => h.id === id);
    return (
        hoop !== undefined &&
        way * dot(sub(vec3(x, y, 0), hoop.centre), hoop.normal) > COURT.ball.radius + hoop.uprightRadius
    );
}

/** Whether a ball at `p` lies between `hoop`'s wires and out of the jaws both ways, as one partway through it does. */
function liesPartway(world: World, hoop: Hoop, p: Vec3): boolean {
    const off = sub(p, hoop.centre);
    const done = ruleThreshold(world.hoopRunComplete, world.ball.radius, hoop.uprightRadius);
    return Math.abs(dot(off, hoopLateral(hoop))) < hoop.innerWidth / 2 && Math.abs(dot(off, hoop.normal)) < done;
}

/**
 * What `ball` did on `world`'s court over `motion`, and the hoop it has `running` from an earlier stroke. The striker's
 * ball is played from where it lies in the yard-line area until the turn ends (Law 14.1); any other is brought in. Balls
 * in each other's way there (Law 15.2) are not moved.
 */
export function courtRead(
    motion: ShotResult,
    ball: BallId,
    world: World,
    striker: boolean,
    running: Running | null = null,
): CourtBall {
    const own = motion.events.filter((e) => "ball" in e && e.ball === ball);
    const out = own.find((e) => e.kind === "out-of-court");
    // Past the boundary a ball is out of play, and past a hoop's top its motion is not what a hoop would do.
    const crowns = world.hoops.map((hoop) => crownMet(motion, ball, hoop, world) ?? Infinity);
    const crowned = Math.min(...crowns);
    const end = Math.min(crowned, out?.t ?? Infinity);
    const left =
        out?.kind === "out-of-court" && out.t <= end
            ? { x: out.position.x, y: out.position.y, at: out.t, side: sideOf(out.position) }
            : null;
    const deeds: Deed[] = [];
    const from = (motion.segments[ball]?.[0]?.start.position ?? motion.rest[ball]) as Vec3;
    const stop = motion.rest[ball] as Vec3;
    const stopped = motion.segments[ball]?.at(-1)?.t1 ?? 0;
    let partway: Running | null = null;
    world.hoops.forEach((hoop, i) => {
        const hit = own.find((e) => e.kind === "ball-obstacle" && e.obstacleId.startsWith(`${hoop.id}/`));
        const passages = own.flatMap((e) => (e.kind === "hoop-passage" && e.hoopId === hoop.id ? [e] : []));
        const began = liesPartway(world, hoop, from);
        const started = began && running?.id === hoop.id ? running.way : null;
        const ran = ([1, -1] as const).find(
            (direction) =>
                judgeHoopRun(motion, ball, { hoopId: hoop.id, direction, started: started === direction }, world) ===
                "ran",
        );
        if (hit !== undefined) {
            deeds.push({ at: hit.t, id: hoop.id, did: "hit" });
        }
        const crown = crowns[i] as number;
        if (crown < Infinity) {
            deeds.push({ at: crown, id: hoop.id, did: "crown" });
        }
        const at = passages.at(-1)?.t ?? stopped;
        if (ran !== undefined) {
            deeds.push({ at, id: hoop.id, did: started === ran ? "finished" : "ran", way: ran });
        } else if (liesPartway(world, hoop, stop)) {
            deeds.push({ at, id: hoop.id, did: "jaws" });
            // It started to run the hoop from the side it first came in by, even if it has been out beyond and come back
            // (Laws 20.1, 20.2.1 and 20.4.1). Of one that lay there already, only an earlier stroke can say.
            const side = dot(sub(stop, hoop.centre), hoop.normal) < 0 ? 1 : -1;
            const way = began ? started : (passages[0]?.direction ?? side);
            partway = way === null ? null : { id: hoop.id, way };
        } else if (began) {
            deeds.push({ at, id: hoop.id, did: started === null ? "through" : "back" });
        }
    });
    const peg = own.find((e) => e.kind === "ball-obstacle" && e.obstacleId === world.peg.id);
    if (peg !== undefined) {
        deeds.push({ at: peg.t, id: PEG, did: "hit" });
    }
    const rest = left ?? (motion.rest[ball] as Vec3);
    const line = inside(rest, YARD);
    const moves =
        crowned === Infinity && (left !== null || !striker) && Math.hypot(line.x - rest.x, line.y - rest.y) > STILL;
    return {
        deeds: deeds.filter((d) => d.at <= end).sort((a, b) => a.at - b.at),
        left,
        placed: moves ? line : null,
        partway: end === Infinity ? partway : null,
    };
}
