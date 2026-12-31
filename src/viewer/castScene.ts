/**
 * The player's own swing as the player sees it (swing capture design): the lawn from standing height, tilting down to the
 * ball as the mallet is lowered, with the mallet, its shadow and the paths it has come through on.
 */
import { faceHalfHeight } from "../engine/impact/shape";
import { headShapeOf } from "../engine/swing/buildContact";
import { defaultProfile } from "../engine/swing/profile";
import { AC_FIRST, COURT, MATCH_START, type Laid } from "../lab/index";
import { LEVER, TWO, type Pass, type Turn } from "./cast";
import type { Arc } from "./arcs";
import type { Colours } from "./draw";
import type { Marker } from "./markers";
import { drawScene, project, type Camera } from "./scene";

const { headLength, head } = defaultProfile.mallet;
const RADIUS = COURT.ball.radius;
const HALF_LENGTH = headLength / 2;
const HALF_WIDTH = (head.kind === "box" ? head.faceWidth : head.diameter) / 2;
const HALF_HEIGHT = faceHalfHeight(headShapeOf(head));

/** The lawn it is played on: the first ball of a match, straight in front of hoop 1. */
export const LAWN: Laid = {
    place: AC_FIRST,
    aim: { type: "single-ball", split: 0 },
    others: MATCH_START.slice(1),
};

const DEG = Math.PI / 180;
/**
 * From the player's own eyes, all but over the ball: stood up, the ball low in the view and the lawn beyond it; and bent
 * over it, the ball near the top. So a mallet drawn back goes out of sight before it rises far, as a player's does.
 */
const VIEW = { at: AC_FIRST, bearing: AC_FIRST.bearing } as const;
const STANDING = { back: 0.35, up: 1.6, pitch: 50 * DEG, zoom: 0.55 } as const;
const BENT = { back: 0.2, up: 1.4, pitch: 92 * DEG, zoom: 0.8 } as const;
/** Stood up with the eyes on the lawn ahead, to judge how hard to hit it. */
const AHEAD = { back: 0.35, up: 1.6, pitch: 15 * DEG, zoom: 1 } as const;

/** The view with the mallet `lowered` (0 to 1), or with the eyes that far up from it to look `ahead` (0 to 1). */
export function castCamera(lowered: number, ahead = 0): Camera {
    const part = (key: keyof typeof STANDING): number => {
        const down = STANDING[key] + lowered * (BENT[key] - STANDING[key]);
        return down + ahead * (AHEAD[key] - down);
    };
    return { ...VIEW, back: part("back"), up: part("up"), pitch: part("pitch"), zoom: part("zoom") };
}

/** How far (px) the hand moves on a canvas of `height` for each radian: the hardest swing takes half of it. */
export const scaleOf = (height: number): number => 0.3 * height;

/** A point (m) from the ball's middle on the lawn: along the aim, to its right, and up. */
type Point = readonly [along: number, across: number, up: number];

/** `v` turned as the shaft is by `turn` from hanging down. */
function turned([x, y, z]: Point, { along, across }: Turn): Point {
    const size = Math.hypot(along, across);
    if (size < 1e-9) {
        return [x, y, z];
    }
    // About the level axis square to the way it swings: what lies along that way goes round with it.
    const [ux, uy] = [along / size, across / size];
    const [sin, cos] = [Math.sin(size), Math.cos(size)];
    const on = x * ux + y * uy;
    const [round, up] = [on * cos - z * sin, on * sin + z * cos];
    return [x + (round - on) * ux, y + (round - on) * uy, up];
}

/** Where a point of the mallet is, `from` the head's middle as it hangs at the ball, `high` (m) over a lowered one. */
function onMallet([x, y, z]: Point, turn: Turn, high: number): Point {
    const [along, across, up] = turned([x, y, z - LEVER], turn);
    return [along - RADIUS - HALF_LENGTH, across, up + LEVER + RADIUS + high];
}

/** The corners of what `points` cover, in order round it. */
function hull(points: readonly (readonly [number, number])[]): (readonly [number, number])[] {
    const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (from: typeof sorted): typeof sorted => {
        const kept: typeof sorted = [];
        for (const p of from) {
            for (;;) {
                const [a, b] = kept.slice(-2);
                if (a === undefined || b === undefined) {
                    break;
                }
                if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) {
                    break;
                }
                kept.pop();
            }
            kept.push(p);
        }
        return kept.slice(0, -1);
    };
    return [...half(sorted), ...half(sorted.reverse())];
}

const CORNERS: readonly Point[] = [-1, 1].flatMap((x) =>
    [-1, 1].flatMap((y) => [-1, 1].map((z): Point => [x * HALF_LENGTH, y * HALF_WIDTH, z * HALF_HEIGHT])),
);

/** A strength's place in the backswing. */
export interface Mark {
    readonly short: string;
    /** Which of the strengths' colours it has (Colours.strengths). */
    readonly tint: number;
    readonly down: number;
}

/** How solid the area for the hardest shots is: stood up, with the hand in it, and bent over the ball. */
const [SEEN, WITHIN, SOLID] = [0.16, 0.4, 0.92];
/** Over how much of the canvas's height, before the mallet is out of sight, the strengths' marks come. */
const COMES = 0.08;

export interface CastView {
    readonly turn: Turn;
    readonly lowered: number;
    readonly high: number;
    readonly passes: readonly Pass[];
    /** How far down the canvas (px) the hand is for each of the strengths shown; none while the mallet is let go. */
    readonly marks: readonly Mark[];
    /** How far the eyes are up from the ball (0 to 1), to look at the lawn ahead. */
    readonly ahead: number;
    /** How far the ball goes at each strength. */
    readonly arcs: readonly Arc[];
    /** The flags and pegs round the lawn. */
    readonly markers: readonly Marker[];
}

export function drawCast(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    { turn, lowered, high, passes, marks, ahead, arcs, markers }: CastView,
    c: Colours,
): void {
    const camera = castCamera(lowered, ahead);
    drawScene(ctx, width, height, camera, LAWN, c, null, false, arcs, markers);
    const { x: east, y: north } = AC_FIRST;
    const [sin, cos] = [Math.sin(AC_FIRST.bearing), Math.cos(AC_FIRST.bearing)];
    const at = ([along, across, up]: Point): [number, number] | null =>
        project(camera, width, height, {
            x: east + along * sin + across * cos,
            y: north + along * cos - across * sin,
            z: up,
        });
    const seen = (points: readonly Point[]): [number, number][] => points.map(at).filter((p) => p !== null);
    const trace = (points: readonly (readonly [number, number])[]): void => {
        ctx.beginPath();
        points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    };
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // Where the head's middle came over the lawn, the latest darkest, each fading.
    passes.forEach(({ turns, left }, i) => {
        ctx.globalAlpha = left * (i === passes.length - 1 ? 0.85 : 0.5);
        ctx.strokeStyle = c.planned;
        ctx.lineWidth = i === passes.length - 1 ? 4 : 2;
        trace(
            seen(
                turns.map((t) => {
                    const [along, across] = onMallet([HALF_LENGTH, 0, 0], t, 0);
                    return [along, across, 0];
                }),
            ),
        );
        ctx.stroke();
    });

    const corners = CORNERS.map((p) => onMallet(p, turn, high));
    const shape = (points: readonly Point[]): void => {
        trace(hull(seen(points)));
        ctx.closePath();
    };
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = c.ink;
    shape(corners.map(([along, across]) => [along, across, 0]));
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.fillStyle = c.ink;
    shape(corners);
    ctx.fill();
    // A line along the head's top, to sight by.
    ctx.strokeStyle = c.panel;
    ctx.lineWidth = 2;
    trace(seen([-HALF_LENGTH, HALF_LENGTH].map((x) => onMallet([x, 0, HALF_HEIGHT], turn, high))));
    ctx.stroke();
    // As much of the shaft as leaves the head in sight.
    ctx.strokeStyle = c.planned;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = Math.max(4, 0.012 * height);
    trace(seen([HALF_HEIGHT, 0.45 * LEVER].map((z) => onMallet([0, 0, z], turn, high))));
    ctx.stroke();

    // The area for the hardest shots, over the mallet, which goes out of sight beneath it (the user, 2026-12-31).
    const area = marks.at(-1)?.down ?? height;
    ctx.textAlign = "left";
    ctx.font = "16px system-ui, sans-serif";
    if (area < height) {
        const stood = turn.along < -TWO ? WITHIN : SEEN;
        ctx.globalAlpha = stood + lowered * (SOLID - stood);
        ctx.fillStyle = c.strengths[2] ?? c.flag;
        ctx.fillRect(0, area, width, height - area);
        ctx.globalAlpha = 1;
        ctx.fillStyle = c.ink;
        ctx.textBaseline = "top";
        ctx.fillText("Hardest shots", 12, area + 8);
    }
    // The marks are the hand's: beside a mallet still in sight, which is not where the hand is, they would mislead.
    const front = turn.along < 0 ? Math.min(...corners.map((p) => at(p)?.[1] ?? Infinity)) : 0;
    const gone = Math.min(1, Math.max(0, 1 - (Math.min(area, height) - front) / (COMES * height)));
    ctx.textBaseline = "bottom";
    for (const { short, tint, down } of gone > 0 ? marks : []) {
        ctx.globalAlpha = gone;
        ctx.strokeStyle = c.strengths[tint] ?? c.panel;
        ctx.lineWidth = 4;
        trace([
            [0, down],
            [width, down],
        ]);
        ctx.stroke();
        ctx.fillStyle = c.panel;
        ctx.fillText(`Strength ${short}`, 12, down - 5);
    }
    ctx.restore();
}
