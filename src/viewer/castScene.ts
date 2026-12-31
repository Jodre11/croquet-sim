/**
 * The player's own swing as the player sees it (swing capture design): the lawn from standing height, tilting down to the
 * ball as the mallet is lowered, with the mallet, its shadow and the paths it has come through on.
 */
import { faceHalfHeight } from "../engine/impact/shape";
import { headShapeOf } from "../engine/swing/buildContact";
import { defaultProfile } from "../engine/swing/profile";
import { AC_FIRST, COURT, MATCH_START, type Laid } from "../lab/index";
import { KNEE, LEVER, outcomeOf, type Hit, type Turn } from "./cast";
import type { Colours } from "./draw";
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
/** Stood up, the ball low in the view and the lawn beyond it; and bent over it, the ball near the top. */
const VIEW = { at: AC_FIRST, bearing: AC_FIRST.bearing, zoom: 0.7 } as const;
const STANDING = { back: 1.1, up: 1.6, pitch: 38 * DEG } as const;
const BENT = { back: 0.75, up: 1.45, pitch: 81 * DEG } as const;

/** The view with the mallet `lowered` (0 to 1). */
export function castCamera(lowered: number): Camera {
    const part = (key: keyof typeof STANDING): number => STANDING[key] + lowered * (BENT[key] - STANDING[key]);
    return { ...VIEW, back: part("back"), up: part("up"), pitch: part("pitch") };
}

/** How far (px) the hand moves on a canvas of `height` for each radian: about as far as the lowered head is seen to. */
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

export interface CastView {
    readonly turn: Turn;
    readonly lowered: number;
    readonly high: number;
    readonly passes: readonly (readonly Turn[])[];
    readonly hit: Hit | null;
}

export function drawCast(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    { turn, lowered, high, passes, hit }: CastView,
    c: Colours,
): void {
    const camera = castCamera(lowered);
    drawScene(ctx, width, height, camera, LAWN, c, null, false);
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

    // The area for the hardest shots, from where the head is as far back as strength 2 takes it.
    if (lowered > 0) {
        const top = at(onMallet([0, 0, 0], { across: 0, along: -KNEE }, 0));
        if (top !== null) {
            ctx.globalAlpha = 0.16 * lowered;
            ctx.fillStyle = c.flag;
            ctx.fillRect(0, top[1], width, height - top[1]);
            ctx.globalAlpha = lowered;
            ctx.fillStyle = c.ink;
            ctx.font = "16px system-ui, sans-serif";
            ctx.textAlign = "left";
            ctx.textBaseline = "top";
            ctx.fillText("Hardest shots", 12, top[1] + 10);
        }
    }

    // Where the head's middle came over the lawn, the latest darkest.
    passes.forEach((pass, i) => {
        ctx.globalAlpha = 0.25 + (0.6 * (i + 1)) / passes.length;
        ctx.strokeStyle = c.planned;
        ctx.lineWidth = i === passes.length - 1 ? 4 : 2;
        trace(
            seen(
                pass.map((t) => {
                    const [along, across] = onMallet([HALF_LENGTH, 0, 0], t, 0);
                    return [along, across, 0];
                }),
            ),
        );
        ctx.stroke();
    });

    // Where the ball would set off for.
    const outcome = hit === null ? null : outcomeOf(hit);
    if (hit !== null && outcome !== "over" && outcome !== "wide") {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = c.played;
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 8]);
        const points = Array.from({ length: 40 }, (_, i): Point => {
            const far = RADIUS + 0.25 * i;
            return [far * Math.cos(hit.line), far * Math.sin(hit.line), 0];
        });
        trace(seen(points));
        ctx.stroke();
        ctx.setLineDash([]);
    }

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
    ctx.restore();
}
