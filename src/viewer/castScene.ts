/**
 * The player's own swing as the player sees it (swing capture design): the lawn from standing height, tilting down to the
 * ball as the mallet is lowered, with the mallet, its shadow and the paths it has come through on.
 */
import { COURT, type Laid, type Place } from "../lab/index";
import { LEVER, TWO, type Pass, type Turn } from "./cast";
import type { Arc } from "./arcs";
import type { Colours } from "./draw";
import { CORNERS, HALF_HEIGHT, HALF_LENGTH, hull, type Local as Point } from "./headScene";
import type { Marker } from "./markers";
import { drawScene, project, type Camera } from "./scene";

const RADIUS = COURT.ball.radius;

const DEG = Math.PI / 180;
/**
 * From the player's own eyes, all but over the ball: stood up, the ball low in the view and the lawn beyond it; and bent
 * over it, the ball near the top. So a mallet drawn back goes out of sight before it rises far, as a player's does.
 */
const STANDING = { back: 0.35, up: 1.6, pitch: 50 * DEG, zoom: 0.55 } as const;
const BENT = { back: 0.2, up: 1.4, pitch: 92 * DEG, zoom: 0.8 } as const;
/** Stood up with the eyes on the lawn ahead, to judge how hard to hit it. */
const AHEAD = { back: 0.35, up: 1.6, pitch: 15 * DEG, zoom: 1 } as const;

/** The view of the ball at `place` with the mallet `lowered` (0 to 1), or with the eyes that far up from it to look `ahead` (0 to 1). */
export function castCamera(place: Place, lowered: number, ahead = 0): Camera {
    const part = (key: keyof typeof STANDING): number => {
        const down = STANDING[key] + lowered * (BENT[key] - STANDING[key]);
        return down + ahead * (AHEAD[key] - down);
    };
    return {
        at: { x: place.x, y: place.y },
        bearing: place.bearing,
        back: part("back"),
        up: part("up"),
        pitch: part("pitch"),
        zoom: part("zoom"),
    };
}

/** How far (px) the hand moves on a canvas of `height` for each radian: the hardest swing takes half of it. */
export const scaleOf = (height: number): number => 0.3 * height;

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

/** A strength's place in the backswing. */
export interface Mark {
    readonly short: string;
    /** Which of the strengths' colours it has (Colours.strengths). */
    readonly tint: number;
    readonly down: number;
}

/** How solid the area for the hardest shots is: stood up, with the hand in it, and bent over the ball. */
const [SEEN, WITHIN, SOLID] = [0.16, 0.4, 0.92];
/** The strength the area starts at, by its colour. */
const HARDEST_TINT = 2;
/** Over how much of the canvas's height, before the mallet is out of sight, the strengths' marks come. */
const COMES = 0.08;

export interface CastView {
    readonly laid: Laid;
    readonly turn: Turn;
    readonly lowered: number;
    readonly high: number;
    readonly passes: readonly Pass[];
    /** How far down the canvas (px) the hand is for each of the strengths shown; none while the mallet is let go. */
    readonly marks: readonly Mark[];
    /** How far the eyes are up from the ball (0 to 1), to look at the lawn ahead. */
    readonly ahead: number;
    /** How far down the canvas (px) the hand is with the mallet at what is in its way, and what that is, if anything. */
    readonly stop: { readonly name: string; readonly down: number } | null;
    /** How far the ball goes at each strength. */
    readonly arcs: readonly Arc[];
    /** The flags and pegs round the lawn. */
    readonly markers: readonly Marker[];
}

export function drawCast(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    { laid, turn, lowered, high, passes, marks, stop, ahead, arcs, markers }: CastView,
    c: Colours,
): void {
    const camera = castCamera(laid.place, lowered, ahead);
    drawScene(ctx, width, height, camera, laid, c, null, false, arcs, markers);
    const { x: east, y: north, bearing } = laid.place;
    const [sin, cos] = [Math.sin(bearing), Math.cos(bearing)];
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
    const area = marks.find(({ tint }) => tint === HARDEST_TINT)?.down ?? height;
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
    // And where the mallet has come to something, over all of it: the hand goes on, but not the mallet.
    if (stop !== null && stop.down < height) {
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = c.ink;
        ctx.fillRect(0, stop.down, width, height - stop.down);
        ctx.globalAlpha = 1;
        ctx.fillStyle = c.panel;
        ctx.textBaseline = "top";
        ctx.fillText(`No further back: ${stop.name} is in the way`, 12, stop.down + 8);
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
