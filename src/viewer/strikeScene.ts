/**
 * The stroke side on, close up, as a shot is played (shot played design §3): the mallet coming through, and the balls'
 * skid, hops and spin, the view going along with the striker's ball. Without the lab's guides, readings and flags.
 */
import type { FramedPlay, SidePoint } from "../lab/frames";
import type { Goal } from "../lab/index";
import { drawBall, drawHead, drawPosts, type Colours } from "./draw";
import { frameBetween } from "./compare/between";

/** How much (m) of the height above the lawn is seen, and how much of the canvas is lawn. */
const TALL = 0.5;
const LAWN = 0.14;
/** The furthest (m) from the striker's ball another is for the view to widen to have both. */
const CLOSE = 2.5;
/** The room (m) beyond the two of them then. */
const ROUND = 0.9;
/** The most of the canvas's width the view looks ahead of the striker's ball, for another it is behind. */
const LEADS = 0.3;
/** How wide (m) the lawn's stripes are, by which its going past is seen. */
const STRIPE = 0.25;

/** How the view lies: where along the aim (m) its middle is, and its scale (px a metre). */
export interface SideFit {
    readonly middle: number;
    readonly scale: number;
}

/** The view of `balls`, the striker's first, `ahead` (m) being how far off the second lay to begin with. */
export function sideFit(balls: readonly SidePoint[], ahead: number, width: number, height: number): SideFit {
    const usual = (height * (1 - LAWN)) / TALL;
    const scale = ahead > 0 && ahead <= CLOSE ? Math.min(usual, width / (ahead + ROUND)) : usual;
    const [striker, other] = balls;
    const x = striker?.x ?? 0;
    const lead = Math.max(0, Math.min(((other?.x ?? x) - x) / 2, (LEADS * width) / scale));
    return { middle: x + lead, scale };
}

export function drawStrike(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    { framed, t, goal }: { readonly framed: FramedPlay; readonly t: number; readonly goal: Goal | null },
    c: Colours,
): void {
    const frame = frameBetween(framed.frames, t);
    if (frame === null) {
        return;
    }
    const start = framed.frames[0] ?? frame;
    const { middle, scale } = sideFit(frame.balls, (start.balls[1]?.x ?? 0) - (start.balls[0]?.x ?? 0), width, height);
    const ground = height * (1 - LAWN);
    const px = ({ x, z }: SidePoint): [number, number] => [width / 2 + (x - middle) * scale, ground - z * scale];
    ctx.fillStyle = c.sky;
    ctx.fillRect(0, 0, width, height);
    const [from, to] = [middle - width / 2 / scale, middle + width / 2 / scale];
    for (let i = Math.floor(from / STRIPE); i * STRIPE < to; i++) {
        ctx.fillStyle = i % 2 === 0 ? c.grass : c.mown;
        // A pixel over the next, for no gap to show between two.
        ctx.fillRect(px({ x: i * STRIPE, z: 0 })[0], ground, STRIPE * scale + 1, height - ground);
    }
    drawPosts(ctx, px, goal, scale, c);
    const colours = [c.striker, c.croqueted, c.third, c.fourth];
    frame.balls.forEach((ball, i) => {
        const [x] = px(ball);
        const r = framed.radius * scale;
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = c.ink;
        ctx.beginPath();
        ctx.ellipse(x, ground + 0.2 * r, r, 0.2 * r, 0, 0, 2 * Math.PI);
        ctx.fill();
        ctx.globalAlpha = 1;
        drawBall(ctx, px(ball), r, frame.spin[i] ?? 0, colours[i] ?? c.ink, c.panel);
    });
    // The whole shaft, on up through the hands.
    const { head, top } = frame;
    const on = framed.head.shaft / Math.max(1e-6, Math.hypot(top.x - head.x, top.z - head.z));
    ctx.strokeStyle = c.planned;
    ctx.lineWidth = Math.max(4, 0.025 * scale);
    ctx.beginPath();
    ctx.moveTo(...px(head));
    ctx.lineTo(...px({ x: head.x + on * (top.x - head.x), z: head.z + on * (top.z - head.z) }));
    ctx.stroke();
    drawHead(ctx, px, head, framed.head, c.ink);
}
