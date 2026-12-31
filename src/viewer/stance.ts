/**
 * The set-up's views (docs/superpowers/specs/2026-12-29-set-up-stage-design.md): the mallet at the ball, side on, whose
 * parts are dragged, the face and the ball close up, and the feet as the player sees them. Each keeps one scale and place whatever the set-up, so that
 * nothing but what is dragged moves.
 */
import type { SidePoint } from "../lab/frames";
import { COURT, type Goal, type Place } from "../lab/index";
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
    /** Where the feet are as a standard with these hands (m ahead of the ball). */
    readonly standardFeet: number;
    /** The balls, the striker's first, each with how far left of the aim it lies, and their radius (m). */
    readonly balls: readonly (SidePoint & { readonly across: number })[];
    readonly radius: number;
    readonly head: HeadShape;
    readonly goal: Goal | null;
    readonly holding: Holding;
    /** Whether the player faces away from the aim. */
    readonly away: boolean;
    /** Where the striker's ball lies on the court, and the aim's bearing. */
    readonly place: Place;
}

/** How the mallet is seen: from the side, whole; close up at the ball; or from above, as the player does. */
export type Seen = "side" | "close" | "above";

/**
 * How a view lies on its canvas: `scale` pixels a metre, the ball's centre above (`left`, `base`) on the lawn, or from
 * above there itself, the aim running up the canvas.
 */
export interface StanceFit {
    readonly seen: Seen;
    readonly width: number;
    readonly scale: number;
    readonly left: number;
    readonly base: number;
}

type Pixel = readonly [number, number];

/** How high (m) the mallet goes in any set-up, and the shoes' depth. */
const [HIGH, SHOE] = [1.1, 0.12];
/** How far (m) the mallet and the shoes go behind the ball and ahead of it, the player facing the aim, and facing away. */
const REACH = { facing: { behind: 0.78, ahead: 0.64 }, away: { behind: 0.48, ahead: 1.1 } };
/** What the close-up has in view (m) about the face, and the lawn under it. */
const NEAR = { across: 0.24, up: 0.15, under: 0.02 };
/** What is kept clear (px) at the sides, over the view for its buttons, and under it. */
const [SIDE, OVER, UNDER] = [28, 60, 24];
/** The same over and under the close-up. */
const CLEAR = 56;

/**
 * What the view from above has in view (m): ahead of the ball, behind it, and to the side both feet are of the mallet they
 * are beside, clear of the handle there; and what is kept clear (px) over it.
 */
const BELOW = { ahead: 0.46, behind: 0.64, side: 0.36, over: 26 };
/** How far off the middle of that view the mallet is with both feet beside it, of its width. */
const OFF_MIDDLE = 0.12;

/** Which side of the mallet both feet are, 1 its left: the top hand's, for one beside it; 0 for one astride it. */
const feetSide = ({ style, topHand }: Holding): -1 | 0 | 1 => (style === "centre" ? 0 : topHand === "left" ? 1 : -1);

/** `view` fitted to a canvas of `width` by `height`, as `seen`. */
export function fitStance(width: number, height: number, view: StanceView, seen: Seen): StanceFit {
    if (seen === "above") {
        const { ahead, behind, side, over } = BELOW;
        const room = (0.5 + OFF_MIDDLE) * width - 2 * HANDLE - 8;
        const scale = Math.max(1, Math.min(room / side, (height - over - CLEAR) / (ahead + behind)));
        const across = 0.5 + OFF_MIDDLE * feetSide(view.holding);
        return { seen, width, scale, left: width * across, base: over + ahead * scale };
    }
    if (seen === "close") {
        const scale = Math.min(width / NEAR.across, Math.max(1, height - 2 * CLEAR) / (NEAR.up + NEAR.under));
        const spare = height - (NEAR.up + NEAR.under) * scale;
        return {
            seen,
            width,
            scale,
            left: width / 2 + view.radius * scale,
            base: height - spare / 2 - NEAR.under * scale,
        };
    }
    const { behind, ahead } = view.away ? REACH.away : REACH.facing;
    const scale = Math.max(1, Math.min((width - 2 * SIDE) / (behind + ahead), (height - OVER - UNDER) / (HIGH + SHOE)));
    const spare = width - 2 * SIDE - (behind + ahead) * scale;
    return { seen, width, scale, left: SIDE + spare / 2 + behind * scale, base: height - UNDER - SHOE * scale };
}

const toPixel = (fit: StanceFit, { x, z }: SidePoint): Pixel => [fit.left + x * fit.scale, fit.base - z * fit.scale];

/** The size (px) of a handle, a finger's width across, and how near one a press takes hold of it. */
const HANDLE = 22;
const GRASP = 30;
/** How far (px) to a side of the shaft the hands' handles stand, and past its end the lean's. */
const ASIDE = 52;
const PAST = 30;
/** How long (m) a shoe is drawn, behind the toes. */
const FOOT = 0.27;
/** How wide (m) the mallet's head is drawn from above. */
const HEAD_WIDE = 0.06;

/** How wide (m) a shoe is, and how far to a side of the aim the feet are, middle to middle: astride, and beside it. */
const SHOE_WIDE = 0.1;
const [ASTRIDE, NEAR_FOOT, FAR_FOOT] = [0.13, 0.12, 0.3];
/** How far (m) behind the front foot the other is for a player beside the mallet: by eye. */
const SPLIT = 0.22;

/** A foot seen from above: its toe (m ahead of the ball, and left of the aim). */
export interface Foot {
    readonly foot: "left" | "right";
    readonly along: number;
    readonly across: number;
}

/**
 * The player's feet, facing the aim, the front one's toe at the stance's. Astride the mallet they are level. Beside it
 * they are split, the mallet outside the leg on the bottom hand's side and that foot the one in front (the user,
 * 2026-12-31).
 */
export function feetOf({ stance, holding }: Pick<StanceView, "stance" | "holding">): readonly Foot[] {
    const side = feetSide(holding);
    if (side === 0) {
        return [
            { foot: "left", along: stance.feet, across: ASTRIDE },
            { foot: "right", along: stance.feet, across: -ASTRIDE },
        ];
    }
    const [front, back] = side === 1 ? (["right", "left"] as const) : (["left", "right"] as const);
    return [
        { foot: front, along: stance.feet, across: side * NEAR_FOOT },
        { foot: back, along: stance.feet - SPLIT, across: side * FAR_FOOT },
    ];
}

/** A place on the lawn (m ahead of the ball, and left of the aim) seen from above. */
const fromAbove = (fit: StanceFit, along: number, across: number): Pixel => [
    fit.left - across * fit.scale,
    fit.base - along * fit.scale,
];

/** Where the feet's handle is, seen from above: at the end of the toes' line on the feet's side, kept in view. */
export function toesHandle(fit: StanceFit, { stance, holding }: StanceView): Pixel {
    const [, y] = fromAbove(fit, stance.feet, 0);
    const [least, most] = [fit.base - BELOW.ahead * fit.scale, fit.base + BELOW.behind * fit.scale];
    const x = feetSide(holding) === 1 ? HANDLE + 8 : fit.width - HANDLE - 8;
    return [x, Math.max(least, Math.min(most, y))];
}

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
    const heel = FOOT * fit.scale + HANDLE + 4;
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
    if (fit.seen !== "side") {
        return fit.seen === "close" ? "up" : "feet";
    }
    const { stance, head, away } = view;
    const off = ([x, y]: Pixel): number => Math.hypot(at[0] - x, at[1] - y);
    const nearest = (places: readonly (readonly [Dragged, number])[], within: number): Dragged | null =>
        [...places].sort((a, b) => a[1] - b[1]).find(([, d]) => d <= within)?.[0] ?? null;
    const handles = Object.entries(handlesOf(fit, view)) as [Dragged, Pixel][];
    const [fx, fy] = toPixel(fit, { x: stance.feet, z: -SHOE / 2 });
    const heel = fx + (away ? FOOT : -FOOT) * fit.scale;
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
        nearest([["feet", offLine(at, [heel, fy], [fx, fy])]], HANDLE) ??
        nearest([["lean", offLine(at, toPixel(fit, stance.bottom), toPixel(fit, endOf(stance, head)))]], HANDLE)
    );
}

/** How near (px) its usual value a step is dragged to be put at it. */
const SNAP = 5;

/**
 * What `step` is once a drag begun at `from`, `begun` as the mallet was and `value` the step's, has come to `to`; its
 * `usual` value where that is all but it.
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
        const next = value + turn(to) - turn(from);
        const reach = Math.hypot(from[0] - hx, from[1] - hy);
        return Math.abs(next - usual) * reach <= SNAP ? usual : next;
    }
    const next =
        value +
        (step === "feet"
            ? fit.seen === "above"
                ? dz
                : dx
            : step === "up"
              ? -dz / Math.cos(lean)
              : dx * Math.sin(lean) + dz * Math.cos(lean));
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

/**
 * The front shoe below the lawn's line, its toe at `feet`, the way the player faces: the same white laced one as from above
 * (drawSole).
 */
function drawShoe(ctx: CanvasRenderingContext2D, fit: StanceFit, feet: number, away: boolean, c: Colours): void {
    const m = fit.scale;
    ctx.save();
    ctx.translate(fit.left + feet * m, fit.base + SHOE * m);
    // From here in metres, the toe at the right, the ground at 0 and up negative.
    ctx.scale(away ? -m : m, m);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = c.ink;
    ctx.lineWidth = 1.5 / m;
    // The upper: the heel, the opening at the ankle, down the laces to the toe.
    ctx.beginPath();
    ctx.moveTo(-FOOT + 0.006, -0.016);
    ctx.quadraticCurveTo(-FOOT - 0.002, -0.06, -FOOT + 0.01, -0.1);
    ctx.quadraticCurveTo(-0.215, -0.082, -0.162, -0.094);
    ctx.quadraticCurveTo(-0.12, -0.062, -0.075, -0.054);
    ctx.quadraticCurveTo(-0.008, -0.05, -0.004, -0.016);
    ctx.closePath();
    ctx.fillStyle = c.panel;
    ctx.fill();
    ctx.stroke();
    // The sole, flat.
    ctx.beginPath();
    ctx.roundRect(-FOOT, -0.018, FOOT, 0.018, 0.007);
    ctx.fill();
    ctx.stroke();
    // The opening's lining, and the laces.
    ctx.fillStyle = c.muted;
    ctx.beginPath();
    ctx.moveTo(-FOOT + 0.01, -0.1);
    ctx.quadraticCurveTo(-0.215, -0.082, -0.162, -0.094);
    ctx.quadraticCurveTo(-0.215, -0.108, -FOOT + 0.01, -0.1);
    ctx.fill();
    ctx.strokeStyle = c.muted;
    ctx.beginPath();
    for (const [x, z] of [
        [-0.142, -0.08],
        [-0.122, -0.069],
        [-0.1, -0.06],
    ] as const) {
        ctx.moveTo(x, z);
        ctx.lineTo(x - 0.012, z + 0.022);
    }
    ctx.stroke();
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

/** The mown stripes' width (m), as the lawn's other views have them. */
const STRIPE = 1.8288;
/** How far (m) the grass goes on beyond the boundary: out of view. */
const BEYOND = 2;

/** The lawn from above, `place` where the ball is and the aim up the canvas: its stripes, and the boundary near it. */
function drawLawn(ctx: CanvasRenderingContext2D, fit: StanceFit, { x, y, bearing }: Place, c: Colours): void {
    const { width, length } = COURT.lawn;
    const [s, k] = [fit.scale * Math.sin(bearing), fit.scale * Math.cos(bearing)];
    ctx.save();
    // From here in metres, east and north, as the court's.
    ctx.transform(k, -s, -s, -k, fit.left - k * x + s * y, fit.base + s * x + k * y);
    ctx.fillStyle = c.rough;
    ctx.fillRect(-BEYOND, -BEYOND, width + 2 * BEYOND, length + 2 * BEYOND);
    for (let from = 0, i = 0; from < width; from += STRIPE, i += 1) {
        ctx.fillStyle = i % 2 === 0 ? c.grass : c.mown;
        ctx.fillRect(from, 0, Math.min(STRIPE, width - from), length);
    }
    ctx.strokeStyle = c.panel;
    ctx.lineWidth = 0.02;
    ctx.strokeRect(0, 0, width, length);
    ctx.restore();
}

/** A shoe from above, white and laced as a player's are. */
function drawSole(ctx: CanvasRenderingContext2D, fit: StanceFit, { foot, along, across }: Foot, c: Colours): void {
    const m = fit.scale;
    ctx.save();
    ctx.translate(...fromAbove(fit, along, across));
    // From here in metres, the toe at the top and the big toe to the right, as a left foot's is.
    ctx.scale(foot === "left" ? m : -m, m);
    const half = SHOE_WIDE / 2;
    ctx.beginPath();
    ctx.moveTo(0.012, 0);
    ctx.bezierCurveTo(half, 0, half, 0.05, 0.042, 0.1);
    ctx.bezierCurveTo(0.03, 0.15, 0.036, 0.19, 0.036, 0.23);
    ctx.bezierCurveTo(0.036, FOOT + 0.013, -0.036, FOOT + 0.013, -0.036, 0.23);
    ctx.bezierCurveTo(-0.036, 0.18, -half, 0.14, -half, 0.09);
    ctx.bezierCurveTo(-half, 0.035, -0.025, 0, 0.012, 0);
    ctx.closePath();
    ctx.fillStyle = c.panel;
    ctx.fill();
    ctx.strokeStyle = c.ink;
    ctx.lineWidth = 1.5 / m;
    ctx.stroke();
    // The laces, and the opening behind them.
    ctx.strokeStyle = c.muted;
    ctx.beginPath();
    for (const back of [0.085, 0.105, 0.125]) {
        ctx.moveTo(-0.02, back);
        ctx.lineTo(0.02, back);
    }
    ctx.stroke();
    ctx.fillStyle = c.muted;
    ctx.beginPath();
    ctx.ellipse(0, 0.195, 0.024, 0.048, 0, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
}

/**
 * The lawn as the player looks down on it: the ball, the mallet's head behind it, their feet, and on the grass, no more
 * than stitched (the user, 2026-12-31), a line where the toes are and another where they are as a standard.
 */
function drawAbove(
    ctx: CanvasRenderingContext2D,
    width: number,
    fit: StanceFit,
    view: StanceView,
    held: boolean,
    c: Colours,
): void {
    const { stance, balls, radius, head, holding, place } = view;
    const m = fit.scale;
    drawLawn(ctx, fit, place, c);
    const line = (from: Pixel, to: Pixel, colour: string, dash: number[], thick: number): void => {
        ctx.strokeStyle = colour;
        ctx.lineWidth = thick;
        ctx.setLineDash(dash);
        ctx.beginPath();
        ctx.moveTo(...from);
        ctx.lineTo(...to);
        ctx.stroke();
        ctx.setLineDash([]);
    };
    line(fromAbove(fit, 0, 0), [fit.left, 0], c.striker, [6, 5], 1.5);
    const handle = toesHandle(fit, view);
    const toes = handle[1];
    const [, standard] = fromAbove(fit, view.standardFeet, 0);
    line([0, toes], [width, toes], c.panel, [3, 4], 1.5);
    if (Math.abs(toes - standard) > 1) {
        line([0, standard], [width, standard], c.panel, [12, 8], 1.5);
    }
    // Clear of the feet, and of the handle.
    const onLeft = feetSide(holding) !== 1;
    ctx.fillStyle = c.ink;
    ctx.font = "600 14px system-ui, sans-serif";
    ctx.textAlign = onLeft ? "left" : "right";
    ctx.textBaseline = "bottom";
    ctx.fillText("Standard", onLeft ? 8 : width - 8, standard - 4);

    feetOf(view).forEach((foot) => drawSole(ctx, fit, foot, c));
    const long = head.length * Math.cos(stance.lean) * m;
    const [hx, hy] = fromAbove(fit, stance.head.x, 0);
    ctx.fillStyle = c.ink;
    ctx.fillRect(hx - (HEAD_WIDE / 2) * m, hy - long / 2, HEAD_WIDE * m, long);
    balls.forEach((ball, i) => {
        const colour = [c.striker, c.croqueted, c.third, c.fourth][i] ?? c.ink;
        drawBall(ctx, fromAbove(fit, ball.x, ball.across), radius * m, 0, colour, c.background);
    });
    drawHandle(ctx, handle, Math.PI / 2, { text: "", left: false }, held, width, c);
}

/** The mallet at the ball as it is seen, `held` the step a drag has hold of. */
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
    if (fit.seen === "above") {
        drawAbove(ctx, width, fit, view, held === "feet", c);
        return;
    }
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
    drawPosts(ctx, px, goal, m, c);
    balls.forEach((ball, i) => {
        const colour = [c.striker, c.croqueted, c.third, c.fourth][i] ?? c.ink;
        drawBall(ctx, px(ball), radius * m, 0, colour, c.background);
    });
    mallet(stance);

    const [s, k] = [Math.sin(stance.lean), Math.cos(stance.lean)];
    if (fit.seen === "close") {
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
        drawShoe(ctx, fit, at.feet, away, c);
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
