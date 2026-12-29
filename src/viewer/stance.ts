/**
 * The set-up's views (docs/superpowers/specs/2026-12-29-set-up-stage-design.md): the mallet at the ball, side on, whose
 * parts are dragged, and the face and the ball close up. Each keeps one scale and place whatever the set-up, so that
 * nothing but what is dragged moves.
 */
import type { SidePoint } from "../lab/frames";
import type { Goal } from "../lab/index";
import type { SetUpStep, Stance } from "../lab/setUp";
import { HAND_BREADTH } from "../engine/swing/hands";
import { drawBall, drawHead, drawPosts, type Colours, type HeadShape } from "./draw";
import { GRIPS, type Hold, type Holding } from "./grips";
import { STEPS } from "./say";

/** What the set-up's views show. */
export interface StanceView {
    readonly stance: Stance;
    /** The shot's usual one, drawn faintly behind; null where this is it. */
    readonly usual: Stance | null;
    /** The balls, the striker's first, and their radius (m). */
    readonly balls: readonly SidePoint[];
    readonly radius: number;
    readonly head: HeadShape;
    readonly goal: Goal | null;
    readonly holding: Holding;
    /** Whether the player faces away from the aim. */
    readonly away: boolean;
}

/** How a view lies on its canvas: `scale` pixels a metre, the ball's centre above (`left`, `base`) on the lawn. */
export interface StanceFit {
    readonly close: boolean;
    readonly width: number;
    readonly scale: number;
    readonly left: number;
    readonly base: number;
}

type Pixel = readonly [number, number];

/** How far (m) the mallet and the feet go behind the ball, up, and the shoes' depth, in any set-up. */
const [BEHIND, HIGH, SHOE] = [0.66, 1.1, 0.12];
/** How far (m) they go ahead of it, the player facing the aim, and facing away. */
const AHEAD = { facing: 0.76, away: 0.92 };
/** What the close-up has in view (m) about the face, and the lawn under it. */
const NEAR = { across: 0.24, up: 0.15, under: 0.02 };
/** What is kept clear (px) at the sides, over the view for its buttons, and under it. */
const [SIDE, OVER, UNDER] = [28, 60, 24];
/** The same over and under the close-up. */
const CLEAR = 56;

/** `view` fitted to a canvas of `width` by `height`: the whole mallet, or, `close`, the face and the ball. */
export function fitStance(width: number, height: number, view: StanceView, close: boolean): StanceFit {
    if (close) {
        const scale = Math.min(width / NEAR.across, Math.max(1, height - 2 * CLEAR) / (NEAR.up + NEAR.under));
        const spare = height - (NEAR.up + NEAR.under) * scale;
        return {
            close,
            width,
            scale,
            left: width / 2 + view.radius * scale,
            base: height - spare / 2 - NEAR.under * scale,
        };
    }
    const ahead = view.away ? AHEAD.away : AHEAD.facing;
    const scale = Math.max(1, Math.min((width - 2 * SIDE) / (BEHIND + ahead), (height - OVER - UNDER) / (HIGH + SHOE)));
    const spare = width - 2 * SIDE - (BEHIND + ahead) * scale;
    return { close, width, scale, left: SIDE + spare / 2 + BEHIND * scale, base: height - UNDER - SHOE * scale };
}

const toPixel = (fit: StanceFit, { x, z }: SidePoint): Pixel => [fit.left + x * fit.scale, fit.base - z * fit.scale];

/** The size (px) of a handle, a finger's width across, and how near one a press takes hold of it. */
const HANDLE = 22;
const GRASP = 30;
/** How far (px) to a side of the shaft the hands' handles stand, and past its end the lean's. */
const ASIDE = 52;
const PAST = 30;
/** How long (m) a shoe is drawn. */
const FOOT = 0.27;

/** The shaft's end, `stance` as it is. */
function endOf({ head, lean }: Stance, { halfHeight, shaft }: HeadShape): SidePoint {
    const along = halfHeight + shaft;
    return { x: head.x + along * Math.sin(lean), z: head.z + along * Math.cos(lean) };
}

/** A step dragged in the whole view: the ball's height on the face is too small a thing, and has the close-up. */
type Dragged = Exclude<SetUpStep, "up">;

/**
 * Where the handles are, each kept in view: the hands' to either side of the shaft, for the hands may touch; the lean's
 * past its end; the feet's at the heel.
 */
export function handlesOf(fit: StanceFit, { stance, head, away }: StanceView): Readonly<Record<Dragged, Pixel>> {
    const [s, c] = [Math.sin(stance.lean), Math.cos(stance.lean)];
    const beside = (hand: SidePoint, off: number): Pixel => {
        const [x, y] = toPixel(fit, hand);
        return [x + off * c, y + off * s];
    };
    const [ex, ey] = toPixel(fit, endOf(stance, head));
    const [fx] = toPixel(fit, { x: stance.feet, z: 0 });
    const heel = (FOOT / 2) * fit.scale + HANDLE + 4;
    const inView = ([x, y]: Pixel): Pixel => [Math.max(HANDLE + 2, Math.min(fit.width - HANDLE - 2, x)), y];
    return {
        top: inView(beside(stance.top, -ASIDE)),
        bottom: inView(beside(stance.bottom, ASIDE)),
        lean: inView([ex + PAST * s, ey - PAST * c]),
        feet: inView([fx + (away ? heel : -heel), fit.base + Math.max(HANDLE + 2, (SHOE / 2) * fit.scale)]),
    };
}

/** How far `p` is from the line from `a` to `b`. */
function offLine([px, py]: Pixel, [ax, ay]: Pixel, [bx, by]: Pixel): number {
    const [dx, dy] = [bx - ax, by - ay];
    const along = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(px - ax - along * dx, py - ay - along * dy);
}

/** The step a press at `at` takes hold of: a handle, or else a hand, a shoe or the shaft itself; null for none. */
export function stepAt(fit: StanceFit, view: StanceView, at: Pixel): SetUpStep | null {
    if (fit.close) {
        return "up";
    }
    const { stance, head } = view;
    const off = ([x, y]: Pixel): number => Math.hypot(at[0] - x, at[1] - y);
    const nearest = (places: readonly (readonly [Dragged, number])[], within: number): Dragged | null =>
        [...places].sort((a, b) => a[1] - b[1]).find(([, d]) => d <= within)?.[0] ?? null;
    const handles = Object.entries(handlesOf(fit, view)) as [Dragged, Pixel][];
    const [fx, fy] = toPixel(fit, { x: stance.feet, z: -SHOE / 2 });
    const shoe = (FOOT / 2) * fit.scale;
    return (
        nearest(
            handles.map(([step, place]) => [step, off(place)]),
            GRASP,
        ) ??
        nearest(
            [
                ["top", off(toPixel(fit, stance.top))],
                ["bottom", off(toPixel(fit, stance.bottom))],
            ],
            Math.max(HANDLE, (HAND_BREADTH / 2) * fit.scale),
        ) ??
        nearest([["feet", offLine(at, [fx - shoe, fy], [fx + shoe, fy])]], HANDLE) ??
        nearest([["lean", offLine(at, toPixel(fit, stance.bottom), toPixel(fit, endOf(stance, head)))]], HANDLE)
    );
}

/** How near (px) its usual value a step is dragged to be put at it. */
const SNAP = 5;

/**
 * What `step` is once a drag begun at `from`, `begun` as the mallet was and `value` the step's, has come to `to`; its
 * `usual` value where that is all but it. A lean starts from how the mallet is seen, for the feet, which it sets back to
 * usual, may have been leaning it.
 */
export function draggedStep(
    fit: StanceFit,
    step: SetUpStep,
    begun: Stance,
    value: number,
    usual: number,
    from: Pixel,
    to: Pixel,
): number {
    const { lean, head } = begun;
    const [dx, dz] = [(to[0] - from[0]) / fit.scale, (from[1] - to[1]) / fit.scale];
    if (step === "lean") {
        const [hx, hy] = toPixel(fit, head);
        const turn = ([x, y]: Pixel): number => Math.atan2(x - hx, hy - y);
        const next = lean + turn(to) - turn(from);
        const reach = Math.hypot(from[0] - hx, from[1] - hy);
        return Math.abs(next - usual) * reach <= SNAP ? usual : next;
    }
    const next =
        value +
        (step === "feet" ? dx : step === "up" ? -dz / Math.cos(lean) : dx * Math.sin(lean) + dz * Math.cos(lean));
    return Math.abs(next - usual) * fit.scale <= SNAP ? usual : next;
}

/**
 * A hand on the shaft at `at`, the shaft leaning by `lean`, held as the grip has it by a player facing `away` or not. Of
 * the hand `near` the eye the back is seen; of the other the fingers and the thumb, come round the shaft.
 */
function drawHand(
    ctx: CanvasRenderingContext2D,
    fit: StanceFit,
    at: SidePoint,
    lean: number,
    { forward, thumbUp }: Hold,
    away: boolean,
    near: boolean,
    c: Colours,
): void {
    const [x, y] = toPixel(fit, at);
    const m = fit.scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lean);
    // From here the shaft runs up the canvas, and the knuckles lie to the right or, turned over, to the left.
    ctx.scale(forward === away ? -1 : 1, 1);
    const half = (HAND_BREADTH / 2) * m;
    ctx.fillStyle = c.played;
    ctx.strokeStyle = c.background;
    ctx.lineWidth = Math.max(1, 0.003 * m);
    ctx.beginPath();
    ctx.roundRect(-0.026 * m, -half, 0.052 * m, 2 * half, 0.016 * m);
    ctx.fill();
    // The four knuckles, and the gaps between the fingers.
    const finger = half / 2;
    for (const i of [-1.5, -0.5, 0.5, 1.5]) {
        ctx.beginPath();
        ctx.arc(0.026 * m, i * finger, finger / 2, 0, 2 * Math.PI);
        ctx.fill();
    }
    for (const i of [-1, 0, 1]) {
        ctx.beginPath();
        ctx.moveTo((near ? 0.018 : -0.008) * m, i * finger);
        ctx.lineTo(0.034 * m, i * finger);
        ctx.stroke();
    }
    if (near) {
        ctx.restore();
        return;
    }
    // The thumb, along the shaft on the other side.
    const way = thumbUp ? -1 : 1;
    ctx.lineCap = "round";
    for (const [colour, wide] of [
        [c.background, 0.026],
        [c.played, 0.02],
    ] as const) {
        ctx.strokeStyle = colour;
        ctx.lineWidth = wide * m;
        ctx.beginPath();
        ctx.moveTo(-0.02 * m, -way * 0.4 * half);
        ctx.lineTo(-0.016 * m, way * 1.15 * half);
        ctx.stroke();
    }
    ctx.restore();
}

/** A shoe below the lawn's line, as the one nearer the eye is, its toe the way the player faces. */
function drawShoe(ctx: CanvasRenderingContext2D, fit: StanceFit, feet: number, away: boolean): void {
    const m = fit.scale;
    ctx.save();
    ctx.translate(fit.left + feet * m, fit.base + SHOE * m);
    ctx.scale(away ? -m : m, m);
    ctx.beginPath();
    ctx.moveTo(-FOOT / 2, 0);
    ctx.lineTo(-FOOT / 2, -0.1);
    ctx.lineTo(-0.03, -0.1);
    ctx.quadraticCurveTo(0, -0.055, 0.07, -0.05);
    ctx.quadraticCurveTo(FOOT / 2, -0.045, FOOT / 2, 0);
    ctx.closePath();
    ctx.restore();
}

/** A handle at `at`, its arrow turned by `turn` from level, named to its side, or over it where there is no room. */
function drawHandle(
    ctx: CanvasRenderingContext2D,
    at: Pixel,
    turn: number,
    name: { readonly text: string; readonly left: boolean },
    held: boolean,
    width: number,
    c: Colours,
): void {
    ctx.save();
    ctx.translate(...at);
    ctx.fillStyle = held ? c.ink : c.panel;
    ctx.strokeStyle = c.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, HANDLE, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = c.ink;
    ctx.font = "600 15px system-ui, sans-serif";
    ctx.textBaseline = "middle";
    const long = ctx.measureText(name.text).width;
    const reach = HANDLE + 6 + long + 4;
    if (name.left ? at[0] < reach : at[0] + reach > width) {
        ctx.textAlign = "center";
        ctx.fillText(name.text, Math.max(long / 2 + 4, Math.min(width - long / 2 - 4, at[0])) - at[0], -HANDLE - 12);
    } else {
        ctx.textAlign = name.left ? "right" : "left";
        ctx.fillText(name.text, name.left ? -HANDLE - 6 : HANDLE + 6, 0);
    }
    ctx.rotate(turn);
    ctx.strokeStyle = held ? c.panel : c.ink;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(12, 0);
    for (const side of [-1, 1]) {
        ctx.moveTo(side * 7, -5);
        ctx.lineTo(side * 12, 0);
        ctx.lineTo(side * 7, 5);
    }
    ctx.stroke();
    ctx.restore();
}

/** The mallet at the ball, or, close up, its face at it, `held` the step a drag has hold of. */
export function drawStance(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    fit: StanceFit,
    view: StanceView,
    held: SetUpStep | null,
    c: Colours,
): void {
    const { stance, usual, balls, radius, head, goal, holding, away } = view;
    const m = fit.scale;
    const px = (p: SidePoint): [number, number] => [...toPixel(fit, p)];
    ctx.fillStyle = c.background;
    ctx.fillRect(0, 0, width, height);
    const mallet = (at: Stance): void => {
        ctx.strokeStyle = c.ink;
        ctx.lineCap = "butt";
        ctx.lineWidth = Math.max(3, 0.02 * m);
        ctx.beginPath();
        ctx.moveTo(...px(at.head));
        ctx.lineTo(...px(endOf(at, head)));
        ctx.stroke();
        drawHead(ctx, px, { ...at.head, pitch: -at.lean }, head, c.ink);
    };
    if (usual !== null) {
        ctx.globalAlpha = 0.16;
        mallet(usual);
        ctx.globalAlpha = 1;
    }

    ctx.strokeStyle = c.turf;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, fit.base);
    ctx.lineTo(width, fit.base);
    ctx.stroke();
    drawPosts(ctx, px, goal, m, c.muted);
    balls.forEach((ball, i) => {
        const colour = [c.striker, c.croqueted, c.third, c.fourth][i] ?? c.ink;
        drawBall(ctx, px(ball), radius * m, 0, colour, c.background);
    });
    mallet(stance);

    const [s, k] = [Math.sin(stance.lean), Math.cos(stance.lean)];
    if (fit.close) {
        // Across the face's middle, and where the ball meets it.
        const line = (from: SidePoint, to: SidePoint, colour: string, dash: number[]): void => {
            ctx.strokeStyle = colour;
            ctx.lineWidth = 2;
            ctx.setLineDash(dash);
            ctx.beginPath();
            ctx.moveTo(...px(from));
            ctx.lineTo(...px(to));
            ctx.stroke();
            ctx.setLineDash([]);
        };
        const half = head.length / 2;
        line(stance.head, { x: stance.head.x + half * k, z: stance.head.z - half * s }, c.panel, [6, 5]);
        const [x, y] = px({ x: -radius * k, z: radius + radius * s });
        ctx.fillStyle = c.played;
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, 2 * Math.PI);
        ctx.fill();
        // The whole view is dragged, but a handle shows that it may be.
        const off = half - width / (4 * m);
        const at = px({ x: stance.head.x + off * k, z: stance.head.z - off * s });
        drawHandle(ctx, at, stance.lean + Math.PI / 2, { text: "", left: false }, held === "up", width, c);
        return;
    }

    // A player facing the aim is seen from their right, and one facing away from their left.
    const nearHand = away ? "left" : "right";
    const topNear = holding.topHand === nearHand;
    const hold = GRIPS[holding.grip];
    for (const [at, alpha] of [...(usual === null ? [] : [[usual, 0.16] as const]), [stance, 1] as const]) {
        ctx.globalAlpha = alpha;
        drawHand(ctx, fit, at.bottom, at.lean, hold.bottom, away, !topNear, c);
        drawHand(ctx, fit, at.top, at.lean, hold.top, away, topNear, c);
        drawShoe(ctx, fit, at.feet, away);
        ctx.fillStyle = c.muted;
        ctx.fill();
    }
    const handles = handlesOf(fit, view);
    const turns: Record<Dragged, number> = {
        top: stance.lean + Math.PI / 2,
        bottom: stance.lean + Math.PI / 2,
        lean: stance.lean,
        feet: 0,
    };
    for (const [step, at] of Object.entries(handles) as [Dragged, Pixel][]) {
        // Each is named on its side away from the shaft or the shoe.
        const left = step === "top" || (step === "feet" && !away);
        ctx.strokeStyle = c.muted;
        ctx.lineWidth = 1;
        if (step === "top" || step === "bottom") {
            ctx.beginPath();
            ctx.moveTo(...px(stance[step]));
            ctx.lineTo(...at);
            ctx.stroke();
        }
        drawHandle(ctx, at, turns[step], { text: STEPS[step].name, left }, step === held, width, c);
    }
}
