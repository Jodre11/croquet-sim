/**
 * The player's own swing as the player sees it (swing capture design): the lawn from standing height, tilting down to the
 * ball as the mallet is lowered, with the mallet, its shadow and the paths it has come through on.
 */
import type { Laid, Place } from "../lab/index";
import { DRIVE, LEVER, type Pass, type Style, type Turn } from "./cast";
import type { Arc } from "./arcs";
import type { Colours } from "./draw";
import { CORNERS, HALF_HEIGHT, HALF_LENGTH, hull, type Local as Point } from "./headScene";
import type { Marking } from "./markers";
import { drawScene, project, type Camera } from "./scene";

const DEG = Math.PI / 180;
/**
 * From the player's own eyes, all but over the ball: stood up, the ball low in the view and the lawn beyond it; and bent
 * over it, the ball near the top. So a mallet drawn back goes out of sight before it rises far, as a player's does.
 */
const STANDING = { back: 0.35, up: 1.6, pitch: 50 * DEG, zoom: 0.55 } as const;
const BENT = { back: 0.2, up: 1.4, pitch: 92 * DEG, zoom: 0.8 } as const;
/** Stood up with the eyes on the lawn ahead, to judge how hard to hit it. */
const AHEAD = { back: 0.35, up: 1.6, pitch: 15 * DEG, zoom: 1 } as const;

/**
 * A hammer's: the player stands on the far side of the ball, facing back over it, so the mallet goes up before them and is
 * in sight all the way.
 */
const TURNED = { back: 0.42, up: 1.5, pitch: 41 * DEG, zoom: 0.58 } as const;

/** From beside the balls, looking down at them: the aim goes across the view, and the hands' lean with it. */
const ACROSS = { back: 0.55, up: 1.45, pitch: 65 * DEG, zoom: 0.9 } as const;

/** The view of the ball at `place` with the mallet `lowered` (0 to 1), or with the eyes that far up from it to look `ahead` (0 to 1). */
export function castCamera(place: Place, lowered: number, ahead = 0, { away, beside } = DRIVE): Camera {
    const [stood, bent] = away ? [TURNED, TURNED] : beside !== 0 ? [ACROSS, ACROSS] : [STANDING, BENT];
    const part = (key: keyof typeof STANDING): number => {
        const down = stood[key] + lowered * (bent[key] - stood[key]);
        return down + ahead * (AHEAD[key] - down);
    };
    return {
        at: { x: place.x, y: place.y },
        bearing: place.bearing + (away ? Math.PI : (beside * Math.PI) / 2),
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
function onMallet([x, y, z]: Point, turn: Turn, high: number, style: Style): Point {
    const { away, planted, lean, hands, carry } = style;
    const hung: Point = [x, y, z - LEVER];
    if (!planted) {
        const [along, across, up] = turned(hung, turn);
        return [along + hands.along, across, up + hands.up + high];
    }
    // The hands take it with them as far as they carry it, and past the ball in a roll they hold its lean.
    const carried = turn.along > 0 && !away ? 1 : carry;
    // A leant shaft goes to one side about itself, and then round with the swing.
    const [along, across, up] = turned(turned(hung, { along: 0, across: (1 - carry) * turn.across }), {
        along: (1 - carried) * turn.along - lean,
        across: 0,
    });
    return [
        along + hands.along + carried * LEVER * turn.along,
        across + carry * LEVER * turn.across,
        up + hands.up + high,
    ];
}

/** A strength's place in the backswing. */
export interface Mark {
    readonly short: string;
    /** Which of the strengths' colours it has (Colours.strengths). */
    readonly tint: number;
    /** How far back (rad) the mallet is for it, and how far down the canvas (px) the hand. */
    readonly back: number;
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
    readonly style: Style;
    readonly turn: Turn;
    readonly lowered: number;
    readonly high: number;
    readonly passes: readonly Pass[];
    /** How far down the canvas (px) the hand is for each of the strengths shown; none while the mallet is let go. */
    readonly marks: readonly Mark[];
    /** How far the eyes are up from the ball (0 to 1), to look at the lawn ahead. */
    readonly ahead: number;
    /** Where the mallet and the hand are with the mallet at what it has come against, and what that is, if anything. */
    readonly stop: (Pick<Mark, "back" | "down"> & { readonly name: string }) | null;
    /** How far the ball goes at each strength. */
    readonly arcs: readonly Arc[];
    /** The flags and pegs round the lawn, and a game's on its hoops. */
    readonly markers: readonly Marking[];
}

export function drawCast(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    { laid, style, turn, lowered, high, passes, marks, stop, ahead, arcs, markers }: CastView,
    c: Colours,
): void {
    const camera = castCamera(laid.place, lowered, ahead, style);
    // The aim to swing along: in a split it is not through both balls (the user, 2026-12-31).
    drawScene(ctx, width, height, camera, laid, c, null, { aim: laid.place.bearing, solid: 1 }, arcs, markers);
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
                    const [along, across] = onMallet([HALF_LENGTH, 0, 0], t, 0, style);
                    return [along, across, 0];
                }),
            ),
        );
        ctx.stroke();
    });

    const corners = CORNERS.map((p) => onMallet(p, turn, high, style));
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
    trace(seen([-HALF_LENGTH, HALF_LENGTH].map((x) => onMallet([x, 0, HALF_HEIGHT], turn, high, style))));
    ctx.stroke();
    // As much of the shaft as leaves the head in sight, and of one leant over the ball, the ball.
    const shaft = style.planted && !style.away && style.beside === 0 ? 0.2 : 0.45;
    ctx.strokeStyle = c.planned;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = Math.max(4, 0.012 * height);
    trace(seen([HALF_HEIGHT, shaft * LEVER].map((z) => onMallet([0, 0, z], turn, high, style))));
    ctx.stroke();

    /** A line across the view, `short` of a strength beside it. */
    const rule = ({ short, tint }: Mark, down: number): void => {
        ctx.strokeStyle = c.strengths[tint] ?? c.panel;
        ctx.lineWidth = 4;
        trace([
            [0, down],
            [width, down],
        ]);
        ctx.stroke();
        ctx.fillStyle = c.panel;
        ctx.textBaseline = "bottom";
        ctx.fillText(`Strength ${short}`, 12, down - 5);
    };
    if (style.away) {
        // The mallet is in sight, so it is where the head comes to that is marked, and not where the hand does.
        const level = (back: number): number =>
            at(onMallet([0, 0, 0], { across: 0, along: -back }, high, style))?.[1] ?? 0;
        ctx.globalAlpha = 1;
        ctx.textAlign = "left";
        ctx.font = "16px system-ui, sans-serif";
        if (stop !== null) {
            const top = level(stop.back);
            ctx.globalAlpha = 0.5;
            ctx.fillStyle = c.ink;
            ctx.fillRect(0, 0, width, top);
            ctx.globalAlpha = 1;
            ctx.fillStyle = c.panel;
            ctx.textBaseline = "bottom";
            ctx.fillText(`Your mallet is against ${stop.name}`, 12, top - 8);
        }
        marks.forEach((mark) => rule(mark, level(mark.back)));
        ctx.restore();
        return;
    }

    if (style.pushed) {
        // It is in sight all the way back, and how far back it is says nothing of how hard it will be.
        const tail =
            stop === null ? null : at(onMallet([-HALF_LENGTH, 0, 0], { across: 0, along: -stop.back }, 0, style));
        if (stop !== null && tail !== null) {
            const [x, y] = tail;
            ctx.globalAlpha = 0.5;
            ctx.fillStyle = c.ink;
            if (style.beside === 0) {
                ctx.fillRect(0, y, width, height - y);
            } else {
                ctx.fillRect(style.beside > 0 ? x : 0, 0, style.beside > 0 ? width - x : x, height);
            }
            ctx.globalAlpha = 1;
            ctx.fillStyle = c.panel;
            ctx.textAlign = "left";
            ctx.textBaseline = "top";
            ctx.font = "16px system-ui, sans-serif";
            ctx.fillText(`Your mallet is against ${stop.name}`, 12, style.beside === 0 ? y + 8 : 60);
        }
        ctx.restore();
        return;
    }

    // The area for the hardest shots, over the mallet, which goes out of sight beneath it (the user, 2026-12-31).
    const area = marks.find(({ tint }) => tint === HARDEST_TINT)?.down ?? height;
    ctx.textAlign = "left";
    ctx.font = "16px system-ui, sans-serif";
    if (area < height && style.highest > style.two) {
        const stood = turn.along < -style.two ? WITHIN : SEEN;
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
        ctx.fillText(`Your mallet is against ${stop.name}`, 12, stop.down + 8);
    }
    // The marks are the hand's: beside a mallet still in sight, which is not where the hand is, they would mislead.
    const front = turn.along < 0 ? Math.min(...corners.map((p) => at(p)?.[1] ?? Infinity)) : 0;
    const gone = Math.min(1, Math.max(0, 1 - (Math.min(area, height) - front) / (COMES * height)));
    ctx.globalAlpha = gone;
    (gone > 0 ? marks : []).forEach((mark) => rule(mark, mark.down));
    ctx.restore();
}
