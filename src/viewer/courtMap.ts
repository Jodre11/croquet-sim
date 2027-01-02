/**
 * The court from above, north up (docs/superpowers/specs/2026-12-27-court-map-design.md): its boundary, yard-line, hoops
 * and peg, the stroke's balls where they lie and their paths, and where the striker's ball is aimed.
 */
import type { Frame, FramedPlay } from "../lab/frames";
import {
    BROUGHT,
    COURT,
    YARD,
    aimedAt,
    bearingOf,
    broughtInTo,
    draggedTo,
    guidesOf,
    joinedIn,
    liesOf,
    offCourt,
    onCourt,
    waitsAt,
    type Code,
    type CourtPoint,
    type Guide,
    type Laid,
    type Place,
} from "../lab/index";
import { FAINT, SOFT, type Arc } from "./arcs";
import { frameAt, type Colours } from "./draw";
import { pegsOn, roundTheEdge, type Marking, type NextHoop, type Tally } from "./markers";

const { width: EAST, length: NORTH } = COURT.lawn;
const RADIUS = COURT.ball.radius;

/** The lawn kept in view beyond the boundary (m): a ball going off is seen to go. */
const MARGIN = 1.5;

/** The smallest a ball and a hoop are drawn (px): to scale, the whole court in view, they could not be seen. */
const BALL_LEAST = 4;
const HOOP_LEAST = 9;

/** The hoops drawn in a colour of their own, by id: the first, and the one run last of all, as rover. */
export const FIRST_HOOP = "1";
export const ROVER = "5";

/** How the court lies on a canvas: `scale` pixels a metre, its south-west corner at (`left`, `base`). */
export interface Fit {
    readonly scale: number;
    readonly left: number;
    readonly base: number;
}

/**
 * The whole court as large as it goes on a canvas of `width` by `height`: in the middle, or where `large` at the left,
 * leaving what room there is for the corner view.
 */
export function fitCourt(width: number, height: number, large: boolean): Fit {
    const scale = Math.min(width / (EAST + 2 * MARGIN), height / (NORTH + 2 * MARGIN));
    return { scale, left: large ? MARGIN * scale : (width - EAST * scale) / 2, base: (height + NORTH * scale) / 2 };
}

/** How near (m) the stroke's middle ball another is shown with it close up, the lawn shown about them, and the least. */
const CLUSTER = 1;
const ROOM = 0.12;
const CLOSE = 0.2;

/**
 * What a close-up of `laid`'s balls shows: the croqueted ball in the middle, for it lies still as the others are moved,
 * or a single ball, and the lawn so far (m) about it, with every ball near it.
 */
export function clusterOf(laid: Laid): { readonly middle: CourtPoint; readonly room: number } {
    const lies = liesOf(laid);
    const middle = (laid.aim.type === "single-ball" ? lies[0] : lies[1]) as CourtPoint;
    const near = lies.map((p) => Math.hypot(p.x - middle.x, p.y - middle.y)).filter((off) => off <= CLUSTER);
    return { middle, room: Math.max(CLOSE, Math.max(...near) + ROOM) };
}

/** Close up on a canvas of `width` by `height`. */
export function fitBalls(width: number, height: number, laid: Laid): Fit {
    const { middle, room } = clusterOf(laid);
    const scale = Math.min(width, height) / 2 / room;
    return { scale, left: width / 2 - middle.x * scale, base: height / 2 + middle.y * scale };
}

/** `point` of the court on the canvas. */
export const toCanvas = (fit: Fit, { x, y }: CourtPoint): [number, number] => [
    fit.left + x * fit.scale,
    fit.base - y * fit.scale,
];

/** The point of the court at (`x`, `y`) on the canvas. */
export const fromCanvas = (fit: Fit, x: number, y: number): CourtPoint => ({
    x: (x - fit.left) / fit.scale,
    y: (fit.base - y) / fit.scale,
});

/** What a press on a view takes hold of: a ball, by its place among them, or, anywhere else, the aim. */
export type Held = number | "aim";

/** How near (px) a ball a press takes hold of it: a fingertip. */
export const GRASP = 22;

/** The size (px) a ball is drawn at. */
const sizeOf = (fit: Fit): number => Math.max(BALL_LEAST, RADIUS * fit.scale);

/** Which ball is drawn where it lies, those touching it standing off: the croqueted one of balls laid so, or the striker's. */
function keepsOf(lies: readonly CourtPoint[]): 0 | 1 {
    const [a, b] = lies;
    return a !== undefined && b !== undefined && Math.hypot(a.x - b.x, a.y - b.y) < 2 * RADIUS + 0.005 ? 1 : 0;
}

/** What a press at (`x`, `y`) holds: the nearest ball, to be had in any of `sets`, where it starts and then where it is. */
export function heldAt(fit: Fit, sets: readonly (readonly CourtPoint[])[], x: number, y: number): Held {
    const keeps = keepsOf(sets[0] ?? []);
    const near = sets
        .flatMap((lies) =>
            spread(
                lies.map((p) => toCanvas(fit, p)),
                sizeOf(fit),
                keeps,
            ).map(([bx, by], i) => ({ i, off: Math.hypot(x - bx, y - by) })),
        )
        .filter(({ off }) => off <= Math.max(GRASP, sizeOf(fit)))
        .sort((a, b) => a.off - b.off)[0];
    return near?.i ?? "aim";
}

/** How near (px) the aim's line a press takes hold of it: less than a ball, to leave the lawn beside it to look from. */
const LINE_GRASP = 12;

/** Whether a press at (`x`, `y`) is on the aim's line, from the striker's ball at `place` to the boundary. */
export function onAim(fit: Fit, place: Place, x: number, y: number): boolean {
    const [ax, ay] = toCanvas(fit, place);
    const [bx, by] = toCanvas(fit, onCourt(place, { along: toBoundary(place), across: 0 }));
    const [dx, dy] = [bx - ax, by - ay];
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / Math.max(1e-9, dx * dx + dy * dy)));
    return Math.hypot(x - ax - u * dx, y - ay - u * dy) <= LINE_GRASP;
}

/** What a press on the map does: takes hold of something, or looks over the lawn from there, or nothing. */
export type Press = Held | "look" | null;

/**
 * What a press at (`x`, `y`) does, the balls to be had in any of `sets` as heldAt has them. Where the lawn `looks`, the
 * aim is had only by its line, and open lawn is to look from; else a press there moves what is `chosen`. Only the balls
 * that are `free` are had, where that is given.
 */
export function pressAt(
    fit: Fit,
    place: Place,
    sets: readonly (readonly CourtPoint[])[],
    x: number,
    y: number,
    how: {
        readonly moves: boolean;
        readonly looks: boolean;
        readonly chosen?: Held | undefined;
        readonly free?: readonly number[] | undefined;
    },
): Press {
    if (!how.moves) {
        return how.looks ? "look" : null;
    }
    const on = heldAt(fit, sets, x, y);
    if (on !== "aim" && how.free?.includes(on) !== false) {
        return on;
    }
    return how.looks ? (onAim(fit, place, x, y) ? "aim" : "look") : (how.chosen ?? "aim");
}

/** An eye, dark edged with white to show on any ground. */
const EYE =
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" fill="none" stroke-linejoin="round">` +
    `<path d="M3 16Q16 2 29 16Q16 30 3 16Z" stroke="#fff" stroke-width="6"/>` +
    `<path d="M3 16Q16 2 29 16Q16 30 3 16Z" fill="#fff" stroke="#111" stroke-width="2.5"/>` +
    `<circle cx="16" cy="16" r="4.5" fill="#111"/></svg>`;

/** The pointer across the aim's line, for every eighth of a turn it bears from north. */
const ACROSS = ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"] as const;

/**
 * The CSS pointer that tells what a press `does`, or is doing once `held`: an eye to look, a hand to move a ball, arrows
 * to either side to turn the aim, bearing `bearing`, by its line (`byLine`), and a cross to aim at the point itself.
 */
export function pointerOf(does: Press, held: boolean, byLine: boolean, bearing: number): string | undefined {
    if (does === null) {
        return undefined;
    }
    if (does === "look") {
        return `url("data:image/svg+xml,${encodeURIComponent(EYE)}") 16 16, zoom-in`;
    }
    if (does !== "aim") {
        return held ? "grabbing" : "grab";
    }
    const eighth = Math.round(bearing / (Math.PI / 4));
    return byLine ? ACROSS[((eighth % 4) + 4) % 4] : "crosshair";
}

/** How far (px) from touching balls are drawn and still join, for a hand that is not so steady. */
export const SLACK = 4;

/** How near (px) a hoop's or the peg's middle an aim is taken to be at it: closer than a hand can point. */
const SNAP = 10;

/**
 * `laid` once what is `held`, in a drag begun at `start`, is dragged to (`x`, `y`) on the canvas: the ball moved there,
 * and joined to one it is drawn all but touching; or aimed there, or at the middle of a hoop or the peg close by.
 */
export function dragged(fit: Fit, laid: Laid, held: Held, x: number, y: number, start = laid): Laid {
    const { place } = laid;
    const to = fromCanvas(fit, x, y);
    if (held !== "aim") {
        const size = sizeOf(fit);
        // Joined balls drawn larger than they are are drawn apart too, up to so far from where they lie.
        const aside = joinedIn(start) === 1 ? 0 : 2 * (size - RADIUS * fit.scale);
        return draggedTo(start, laid, held, to, Math.max(BROUGHT, (2 * size + SLACK + aside) / fit.scale));
    }
    const near = [...COURT.hoops, COURT.peg]
        .map(({ centre }) => ({ centre, off: Math.hypot(centre.x - to.x, centre.y - to.y) * fit.scale }))
        .filter(({ off }) => off <= SNAP)
        .sort((a, b) => a.off - b.off)[0];
    const target = near?.centre ?? to;
    const [east, north] = [target.x - place.x, target.y - place.y];
    // On the ball itself there is no direction to aim in.
    return Math.hypot(east, north) < RADIUS ? laid : aimedAt(laid, bearingOf(Math.atan2(east, north)));
}

/**
 * `points` (px), the striker's ball first, moved out one after another until balls of `radius` (px) do not overlap: balls
 * touching on the lawn, drawn larger than they are, still show as touching. The one that `keeps` its place is not moved.
 */
export function spread(
    points: readonly (readonly [number, number])[],
    radius: number,
    keeps: 0 | 1 = 0,
): [number, number][] {
    const out = new Map<number, [number, number]>();
    for (const n of [keeps, ...points.keys()]) {
        const point = points[n];
        if (point === undefined || out.has(n)) {
            continue;
        }
        const [x, y] = point;
        const at: [number, number] = [x, y];
        for (const [i, [ox, oy]] of out) {
            const [fx, fy] = points[i] as readonly [number, number];
            const gap = Math.hypot(at[0] - ox, at[1] - oy);
            const line = Math.hypot(x - fx, y - fy);
            if (gap < 2 * radius && line > 0) {
                at[0] = ox + ((x - fx) / line) * 2 * radius;
                at[1] = oy + ((y - fy) / line) * 2 * radius;
            }
        }
        out.set(n, at);
    }
    return points.map((_, n) => out.get(n) as [number, number]);
}

/** Where every ball of `frame`, of a stroke played at `place`, is on the court, as liesOf lists them. */
export const lawnOf = (frame: Pick<Frame, "lawn" | "others">, place: Place): CourtPoint[] =>
    [...frame.lawn, ...(frame.others ?? [])].map((p) => onCourt(place, p));

/** What the map shows. */
export interface CourtView {
    readonly laid: Laid;
    /** The Run's play and the play time (s) shown; null before a Run. */
    readonly framed: FramedPlay | null;
    readonly t: number;
    /** Whether there is room for the balls' distances. */
    readonly large: boolean;
    /** What a drag moves, to be marked. */
    readonly chosen?: Held | undefined;
    /** How the court lies, where it is not whole. */
    readonly fit?: Fit | undefined;
    /** How far the ball goes at each strength. */
    readonly arcs?: readonly Arc[] | undefined;
    /** Whether the aim and the stroke's other lines are drawn; absent, they are. */
    readonly guides?: boolean | "aim" | undefined;
    /** The laws that bring a ball in; absent, association croquet's. */
    readonly code?: Code | undefined;
    /** The flags and pegs round the edge, and a game's on the hoops; absent, none. */
    readonly markers?: readonly Marking[] | undefined;
}

/** What a guide is drawn in: its ball's colour, or the notch's own. */
export const guideColour = (guide: Guide, c: Colours, notch: string): string =>
    guide.of === "aim"
        ? c.striker
        : guide.of === "notch"
          ? notch
          : guide.of === 1
            ? c.croqueted
            : guide.of === 2
              ? c.third
              : c.fourth;

/** How far (m) a line runs from `place` along its bearing to the boundary. */
export function toBoundary(place: Place): number {
    const [east, north] = [Math.sin(place.bearing), Math.cos(place.bearing)];
    const along = (from: number, most: number, way: number): number =>
        way > 1e-12 ? (most - from) / way : way < -1e-12 ? -from / way : Infinity;
    return Math.max(0, Math.min(along(place.x, EAST, east), along(place.y, NORTH, north)));
}

/** How long a white peg is drawn and how wide a flag (px): outside the court, and no shape a ball has. */
const PEG_DRAWN = 5;
const FLAG_DRAWN = 7;

/**
 * How tall a won hoop's pegs are on the map (px) at the least and the most, and as the court is drawn (m): bars, for only
 * balls are round.
 */
const HOOP_PEGS = { least: 5, most: 13, across: 1.1 } as const;
/** The arrow beside the hoop that is next (px), likewise, by its length. */
const ARROW = { least: 9, most: 24, across: 2.4 } as const;
const sized = ({ least, most, across }: typeof HOOP_PEGS | typeof ARROW, fit: Fit): number =>
    Math.min(most, Math.max(least, across * fit.scale));
/** The room (px) the score takes to the right of the court. */
const TALLY = { width: 66, row: 24 } as const;

/** The least (px) the map is wide for its arcs to be named in full. */
const NAMED = 300;

/** The court from above, to scale but for the balls and hoops. */
export function drawCourt(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    view: CourtView,
    c: Colours,
): void {
    const { laid, framed, t, large, chosen } = view;
    const { place } = laid;
    const fit = view.fit ?? fitCourt(width, height, large);
    const at = (p: CourtPoint): [number, number] => toCanvas(fit, p);
    const line = (...points: readonly CourtPoint[]): void => {
        ctx.beginPath();
        points.forEach((p, i) => (i === 0 ? ctx.moveTo(...at(p)) : ctx.lineTo(...at(p))));
        ctx.stroke();
    };
    const box = (inset: number): void => {
        const [w, e, s, n] = [inset, EAST - inset, inset, NORTH - inset];
        line({ x: w, y: s }, { x: e, y: s }, { x: e, y: n }, { x: w, y: n }, { x: w, y: s });
    };
    ctx.fillStyle = c.background;
    ctx.fillRect(0, 0, width, height);
    ctx.setLineDash([]);
    ctx.strokeStyle = c.turf;
    ctx.lineWidth = 2;
    box(0);
    ctx.strokeStyle = c.muted;
    ctx.lineWidth = 0.75;
    ctx.setLineDash([2, 4]);
    box(YARD);
    ctx.setLineDash([]);
    const { markers = [] } = view;
    for (const { at: foot, out, flag } of roundTheEdge(markers)) {
        const [x, y] = at(foot);
        if (flag === undefined) {
            ctx.strokeStyle = c.ink;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + PEG_DRAWN * out.x, y - PEG_DRAWN * out.y);
            ctx.stroke();
        } else {
            ctx.fillStyle = c.bands[flag] ?? c.ink;
            ctx.fillRect(x - (out.x < 0 ? FLAG_DRAWN : 0), y - (out.y > 0 ? FLAG_DRAWN : 0), FLAG_DRAWN, FLAG_DRAWN);
        }
    }

    // The guides, each to the boundary.
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    const { guides = true } = view;
    for (const guide of guidesOf(laid).filter(({ of }) => guides === true || (guides === "aim" && of === "aim"))) {
        const from = { ...guide.from, bearing: guide.bearing };
        ctx.strokeStyle = guideColour(guide, c, c.muted);
        line(from, onCourt(from, { along: toBoundary(from), across: 0 }));
    }
    ctx.setLineDash([]);

    ctx.font = "11px system-ui, sans-serif";
    for (const {
        says,
        short,
        tint,
        runs,
        labels: [label],
    } of view.arcs ?? []) {
        // Kept to the lawn, which an arc as wide as this would spill over the edge of.
        ctx.save();
        const [left, top] = at({ x: 0, y: NORTH });
        ctx.beginPath();
        ctx.rect(left, top, EAST * fit.scale, NORTH * fit.scale);
        ctx.clip();
        ctx.strokeStyle = c.strengths[tint] ?? c.turf;
        ctx.globalAlpha = FAINT;
        for (const wide of SOFT) {
            ctx.lineWidth = width >= NAMED ? wide : wide / 2;
            runs.forEach((run) => line(...run));
        }
        ctx.restore();
        if (label !== undefined) {
            const [x, y] = at(label);
            ctx.fillStyle = c.muted;
            ctx.fillText(width >= NAMED ? says : short, x + 4, y - 6);
        }
    }

    ctx.fillStyle = c.ink;
    for (const hoop of COURT.hoops) {
        const [x, y] = at(hoop.centre);
        const half = Math.max(HOOP_LEAST, (hoop.innerWidth + 4 * hoop.uprightRadius) * fit.scale) / 2;
        ctx.strokeStyle = hoop.id === FIRST_HOOP ? c.firstHoop : hoop.id === ROVER ? c.rover : c.ink;
        ctx.lineWidth = Math.max(3, 2 * hoop.uprightRadius * fit.scale);
        ctx.beginPath();
        ctx.moveTo(x - half * hoop.normal.y, y - half * hoop.normal.x);
        ctx.lineTo(x + half * hoop.normal.y, y + half * hoop.normal.x);
        ctx.stroke();
        // The pegs on it stand to its right, and the arrow that says it is next to its left, whichever it has.
        const tall = sized(HOOP_PEGS, fit);
        pegsOn(markers, hoop.id).forEach((side, i) => {
            ctx.fillStyle = c.bands[side] ?? c.ink;
            ctx.fillRect(x + half + 3 + i * (tall / 2 + 1.5), y - tall / 2, tall / 2, tall);
        });
        const next = markers.find((m): m is NextHoop => "next" in m && m.next === hoop.id);
        if (next !== undefined) {
            const long = sized(ARROW, fit);
            const [east, south] = [next.way * hoop.normal.x, -next.way * hoop.normal.y];
            const tip = [x - half - 3 - long / 3 + (east * long) / 2, y + (south * long) / 2] as const;
            const back = (along: number, aside: number): [number, number] => [
                tip[0] - along * east - aside * south,
                tip[1] - along * south + aside * east,
            ];
            ctx.strokeStyle = c.ink;
            ctx.fillStyle = c.ink;
            ctx.lineWidth = long > 14 ? 2.5 : 1.5;
            ctx.beginPath();
            ctx.moveTo(...back(long, 0));
            ctx.lineTo(...back(long / 2, 0));
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(...tip);
            ctx.lineTo(...back(long / 2, long / 3));
            ctx.lineTo(...back(long / 2, -long / 3));
            ctx.fill();
        }
    }
    const tally = markers.find((m): m is Tally => "score" in m);
    // At the top right, where there is lawn no more.
    if (tally !== undefined && large && width - at({ x: EAST + YARD, y: 0 })[0] >= TALLY.width) {
        ctx.font = "600 18px system-ui, sans-serif";
        ctx.textBaseline = "middle";
        tally.score.forEach((points, side) => {
            const [left, middle] = [width - TALLY.width, 8 + (side + 0.5) * TALLY.row];
            [side, side + 2].forEach((ball, i) => {
                ctx.fillStyle = c.bands[ball] ?? c.ink;
                ctx.beginPath();
                ctx.arc(left + 7 + 15 * i, middle, 6, 0, 2 * Math.PI);
                ctx.fill();
            });
            ctx.fillStyle = c.ink;
            ctx.fillText(String(points), left + 36, middle + 1);
        });
        ctx.textBaseline = "alphabetic";
        ctx.font = "11px system-ui, sans-serif";
    }
    ctx.fillStyle = c.ink;
    const { peg } = COURT;
    ctx.beginPath();
    ctx.arc(...at(peg.centre), Math.max(2.5, peg.radius * fit.scale), 0, 2 * Math.PI);
    ctx.fill();

    const colours = [c.striker, c.croqueted, c.third, c.fourth];
    const radius = sizeOf(fit);
    const frames = framed?.frames ?? [];
    const now = frameAt(frames, t);
    const shown = frames.filter((f) => f.t <= t).map((f) => lawnOf(f, place));
    const first = frames[0] === undefined ? [] : lawnOf(frames[0], place);
    const lies = now === null ? liesOf(laid) : lawnOf(now, place);
    const balls = spread(lies.map(at), radius, keepsOf(liesOf(laid)));
    // The striker's ball's path and the ball last, so that nothing hides them.
    for (const i of [...lies.keys()].reverse()) {
        ctx.strokeStyle = colours[i] ?? c.ink;
        ctx.lineWidth = 1.5;
        const path = shown.flatMap((f) => f[i] ?? []);
        if (path.length > 1) {
            line(...path);
        }
    }
    for (const waiting of offCourt(laid)) {
        ctx.fillStyle = c.bands[waiting.ball] ?? c.ink;
        ctx.beginPath();
        ctx.arc(...at(waitsAt(waiting)), radius, 0, 2 * Math.PI);
        ctx.fill();
    }
    const done = framed !== null && t >= framed.finish;
    for (const [i, ball] of [...balls.entries()].reverse()) {
        ctx.fillStyle = colours[i] ?? c.ink;
        ctx.beginPath();
        ctx.arc(...ball, radius, 0, 2 * Math.PI);
        ctx.fill();
        if (i === chosen) {
            ctx.strokeStyle = c.ink;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(...ball, radius + 3, 0, 2 * Math.PI);
            ctx.stroke();
        }
        const did = framed?.court?.[i] ?? null;
        const placed = did === null ? null : broughtInTo(did, view.code ?? "association");
        if (done && placed !== null) {
            // Where it is brought in to.
            ctx.strokeStyle = colours[i] ?? c.ink;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(...at(placed), radius, 0, 2 * Math.PI);
            ctx.stroke();
        }
        const [from, to] = [first[i], lies[i]];
        const run = from === undefined || to === undefined ? 0 : Math.hypot(to.x - from.x, to.y - from.y);
        // A ball not in the stroke is told of only if it was hit.
        if (done && large && from !== undefined && (i < (now?.lawn.length ?? 0) || run >= 0.05)) {
            const label = `${run.toFixed(1)} m`;
            const wide = ctx.measureText(label).width;
            const right = ball[0] + radius + 4;
            ctx.fillStyle = c.ink;
            ctx.fillText(label, right + wide > width ? ball[0] - radius - 4 - wide : right, ball[1] + 4);
        }
    }
}

/** The aim as the player says it: the compass bearing in whole degrees. */
export const bearingText = (bearing: number): string => {
    const degrees = Math.round((bearing * 180) / Math.PI) % 360;
    const points = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
    return `${degrees}°, ${points[Math.round(degrees / 45) % 8]}`;
};
