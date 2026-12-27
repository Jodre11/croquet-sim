/**
 * The court from above, north up (docs/superpowers/specs/2026-12-27-court-map-design.md): its boundary, yard-line, hoops
 * and peg, the stroke's balls where they lie and their paths, and where the striker's ball is aimed.
 */
import type { FramedPlay, LawnPoint } from "../lab/frames";
import { COURT, YARD, bearingOf, keptOn, onCourt, type CourtPoint, type Place } from "../lab/index";
import { frameAt, type Colours } from "./draw";

const { width: EAST, length: NORTH } = COURT.lawn;
const RADIUS = COURT.ball.radius;

/** The lawn kept in view beyond the boundary (m): a ball going off is seen to go. */
const MARGIN = 1.5;

/** The smallest a ball and a hoop are drawn (px): to scale, the whole court in view, they could not be seen. */
const BALL_LEAST = 4;
const HOOP_LEAST = 9;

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

/** `point` of the court on the canvas. */
const toCanvas = (fit: Fit, { x, y }: CourtPoint): [number, number] => [
    fit.left + x * fit.scale,
    fit.base - y * fit.scale,
];

/** The point of the court at (`x`, `y`) on the canvas. */
export const fromCanvas = (fit: Fit, x: number, y: number): CourtPoint => ({
    x: (x - fit.left) / fit.scale,
    y: (fit.base - y) / fit.scale,
});

/** What a press on the map takes hold of: the striker's ball, or, anywhere else, the aim. */
export type Held = "ball" | "aim";

/** How near (px) the striker's ball a press takes hold of it: a fingertip. */
const GRASP = 16;

/** What a press at (`x`, `y`) holds, the striker's ball to be had at any of `balls`: where it starts and where it is. */
export function heldAt(fit: Fit, balls: readonly CourtPoint[], x: number, y: number): Held {
    const near = balls.map((ball) => toCanvas(fit, ball)).some(([bx, by]) => Math.hypot(x - bx, y - by) <= GRASP);
    return near ? "ball" : "aim";
}

/** How near (px) a hoop's or the peg's middle an aim is taken to be at it: closer than a hand can point. */
const SNAP = 10;

/**
 * `place` once what is `held` is dragged to (`x`, `y`) on the canvas: the ball moved there, or aimed there, or at the
 * middle of a hoop or the peg close by.
 */
export function dragged(fit: Fit, place: Place, held: Held, x: number, y: number): Place {
    const to = fromCanvas(fit, x, y);
    if (held === "ball") {
        return keptOn({ ...to, bearing: place.bearing });
    }
    const near = [...COURT.hoops, COURT.peg]
        .map(({ centre }) => ({ centre, off: Math.hypot(centre.x - to.x, centre.y - to.y) * fit.scale }))
        .filter(({ off }) => off <= SNAP)
        .sort((a, b) => a.off - b.off)[0];
    const target = near?.centre ?? to;
    const [east, north] = [target.x - place.x, target.y - place.y];
    // On the ball itself there is no direction to aim in.
    return Math.hypot(east, north) < RADIUS ? place : { ...place, bearing: bearingOf(Math.atan2(east, north)) };
}

/**
 * `points` (px), the striker's ball first, each moved out from those before it until balls of `radius` (px) do not
 * overlap: balls touching on the lawn, drawn larger than they are, still show as touching.
 */
export function spread(points: readonly (readonly [number, number])[], radius: number): [number, number][] {
    const out: [number, number][] = [];
    for (const [x, y] of points) {
        const at: [number, number] = [x, y];
        for (const [i, [ox, oy]] of out.entries()) {
            const [fx, fy] = points[i] as readonly [number, number];
            const gap = Math.hypot(at[0] - ox, at[1] - oy);
            const line = Math.hypot(x - fx, y - fy);
            if (gap < 2 * radius && line > 0) {
                at[0] = ox + ((x - fx) / line) * 2 * radius;
                at[1] = oy + ((y - fy) / line) * 2 * radius;
            }
        }
        out.push(at);
    }
    return out;
}

/** What the map shows. */
export interface CourtView {
    readonly place: Place;
    /** The balls in their set-up as the aim sees them, the striker's first. */
    readonly balls: readonly LawnPoint[];
    /** The Run's play and the play time (s) shown; null before a Run. */
    readonly framed: FramedPlay | null;
    readonly t: number;
    /** Whether there is room for labels. */
    readonly large: boolean;
}

/** How far (m) the aim's line runs from `place` to the boundary. */
function toBoundary(place: Place): number {
    const [east, north] = [Math.sin(place.bearing), Math.cos(place.bearing)];
    const along = (from: number, most: number, way: number): number =>
        way > 1e-12 ? (most - from) / way : way < -1e-12 ? -from / way : Infinity;
    return Math.max(0, Math.min(along(place.x, EAST, east), along(place.y, NORTH, north)));
}

/** The court from above, to scale but for the balls and hoops. */
export function drawCourt(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    view: CourtView,
    c: Colours,
): void {
    const { place, framed, t, large } = view;
    const fit = fitCourt(width, height, large);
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

    // The aim, to the boundary.
    ctx.strokeStyle = c.striker;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    line(place, onCourt(place, { along: toBoundary(place), across: 0 }));
    ctx.setLineDash([]);

    ctx.strokeStyle = c.ink;
    ctx.fillStyle = c.ink;
    ctx.font = "11px system-ui, sans-serif";
    for (const hoop of COURT.hoops) {
        const [x, y] = at(hoop.centre);
        const half = Math.max(HOOP_LEAST, (hoop.innerWidth + 4 * hoop.uprightRadius) * fit.scale) / 2;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x - half * hoop.normal.y, y - half * hoop.normal.x);
        ctx.lineTo(x + half * hoop.normal.y, y + half * hoop.normal.x);
        ctx.stroke();
        if (large) {
            ctx.fillText(hoop.id, x + half + 4, y + 4);
        }
    }
    const { peg } = COURT;
    ctx.beginPath();
    ctx.arc(...at(peg.centre), Math.max(2.5, peg.radius * fit.scale), 0, 2 * Math.PI);
    ctx.fill();

    const colours = [c.striker, c.croqueted, c.third];
    const radius = Math.max(BALL_LEAST, RADIUS * fit.scale);
    const frames = framed?.frames ?? [];
    const now = frameAt(frames, t);
    const shown = frames.filter((f) => f.t <= t);
    const lies = now?.lawn ?? view.balls;
    const balls = spread(
        lies.map((p) => at(onCourt(place, p))),
        radius,
    );
    // The striker's ball's path and the ball last, so that nothing hides them.
    for (const i of [...lies.keys()].reverse()) {
        ctx.strokeStyle = colours[i] ?? c.ink;
        ctx.lineWidth = 1.5;
        const path = shown.flatMap((f) => f.lawn[i] ?? []).map((p) => onCourt(place, p));
        if (path.length > 1) {
            line(...path);
        }
    }
    const done = framed !== null && t >= framed.finish;
    for (const [i, ball] of [...balls.entries()].reverse()) {
        ctx.fillStyle = colours[i] ?? c.ink;
        ctx.beginPath();
        ctx.arc(...ball, radius, 0, 2 * Math.PI);
        ctx.fill();
        const placed = framed?.court?.[i]?.placed ?? null;
        if (done && placed !== null) {
            // Where it is brought in to.
            ctx.strokeStyle = colours[i] ?? c.ink;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(...at(placed), radius, 0, 2 * Math.PI);
            ctx.stroke();
        }
        const [from, to] = [frames[0]?.lawn[i], lies[i]];
        if (done && large && from !== undefined && to !== undefined) {
            const label = `${Math.hypot(to.along - from.along, to.across - from.across).toFixed(1)} m`;
            const wide = ctx.measureText(label).width;
            const right = ball[0] + radius + 4;
            ctx.fillStyle = c.ink;
            ctx.fillText(label, right + wide > width ? ball[0] - radius - 4 - wide : right, ball[1] + 4);
        }
    }
    if (large) {
        ctx.fillStyle = c.muted;
        ctx.fillText("North", at({ x: EAST / 2, y: NORTH })[0] - 14, at({ x: 0, y: NORTH })[1] - 6);
    }
}

/** The aim as the player says it: the compass bearing in whole degrees. */
export const bearingText = (bearing: number): string => {
    const degrees = Math.round((bearing * 180) / Math.PI) % 360;
    const points = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
    return `${degrees}°, ${points[Math.round(degrees / 45) % 8]}`;
};
