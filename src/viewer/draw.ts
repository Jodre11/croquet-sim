/**
 * The viewer's drawing (side-on viewer spec §3.4, decisions 1, 5, 6 and 7): Canvas 2D in the aim's vertical plane, as
 * the prototype drew it, its colours from the page's CSS variables.
 */
import type { Departure, Frame, FramedPlay, LawnPoint, PlayedRush, SidePoint } from "../lab/frames";
import {
    CROWN,
    fourthPlace,
    isCannon,
    openWorld,
    postsOf,
    thirdPlace,
    type Goal,
    type RushTarget,
    type ThirdBall,
} from "../lab/index";
import type { PathSample } from "./plannedPath";

const RADIUS = openWorld(10).ball.radius;

/** The peg's height (m) above the lawn, 18 inches (Law 5.1.1): only drawn. */
export const PEG_HEIGHT = 0.4572;
/** The extension that stands on it to hold the clips (Law 5.1.3): 6 inches high, and half an inch thick (m). */
export const EXTENSION = 0.1524;
const EXTENSION_RADIUS = 0.00635;
/** The least of the peg (m) that is white, from the lawn up (Law 5.1.2): the bands share the rest. */
const WHITE = 0.1524;

/**
 * What shows of the carrots, the thick legs that hold a hoop in the ground: their radius (m), the tested hoop's
 * (reference/hoop.json), and how far they stand out of it, by eye. Only drawn.
 */
export const CARROT = { radius: 0.0175, height: 0.01 };

/** The page's colours (CSS variables, spec §3.4). */
export interface Colours {
    readonly ink: string;
    readonly muted: string;
    readonly turf: string;
    readonly striker: string;
    readonly croqueted: string;
    readonly third: string;
    readonly fourth: string;
    readonly firstHoop: string;
    readonly rover: string;
    /** The peg's bands and its extension's, from the top down, and the white of the rest. */
    readonly bands: readonly string[];
    readonly secondBands: readonly string[];
    readonly white: string;
    readonly planned: string;
    readonly played: string;
    readonly flag: string;
    readonly background: string;
    readonly panel: string;
    readonly sky: string;
    readonly rough: string;
    readonly grass: string;
    readonly mown: string;
    /** The arcs', from strength 1 up (arcs.ts's SHOWN). */
    readonly strengths: readonly string[];
}

/** The colours from `element`'s CSS variables. */
export function coloursOf(element: Element): Colours {
    const style = getComputedStyle(element);
    const v = (name: string): string => style.getPropertyValue(`--${name}`).trim() || "#000";
    return {
        ink: v("ink"),
        muted: v("muted"),
        turf: v("turf"),
        striker: v("striker"),
        croqueted: v("croqueted"),
        third: v("third"),
        fourth: v("fourth"),
        firstHoop: v("first-hoop"),
        rover: v("rover"),
        bands: ["blue", "red", "black", "yellow"].map(v),
        secondBands: ["green", "pink", "brown", "panel"].map(v),
        white: v("panel"),
        planned: v("planned"),
        played: v("played"),
        flag: v("flag"),
        background: v("surface"),
        panel: v("panel"),
        sky: v("sky"),
        rough: v("rough"),
        grass: v("grass"),
        mown: v("mown"),
        strengths: ["strength-1", "strength-1h", "strength-2"].map(v),
    };
}

/** The canvas sized to its box at the device's pixel ratio; its context scaled to CSS pixels. */
export function fitCanvas(canvas: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; width: number; height: number } {
    const ratio = window.devicePixelRatio || 1;
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { ctx, width, height };
}

/** The frame (or path sample) at play time `t` (s): the last at or before it, else the first. */
export function frameAt<F extends { readonly t: number }>(frames: readonly F[], t: number): F | null {
    let lo = 0;
    let hi = frames.length;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if ((frames[mid] as F).t <= t) {
            lo = mid + 1;
        } else {
            hi = mid;
        }
    }
    return frames[Math.max(0, lo - 1)] ?? null;
}

/** The head's length and half-height, and the shaft's length from the socket (m). */
export interface HeadShape {
    readonly length: number;
    readonly halfHeight: number;
    readonly shaft: number;
}

/** What the side-on canvas shows. */
export interface SideView {
    /** The planned path (dotted), null where planning rejected the set-up. */
    readonly path: readonly PathSample[] | null;
    /** The Run's play, and the play time (s) shown; null before a Run. */
    readonly framed: FramedPlay | null;
    readonly t: number;
    /** The balls in their set-up, striker's first, and their radius (m). */
    readonly balls: readonly SidePoint[];
    readonly radius: number;
    readonly head: HeadShape;
    /** The feet's reading (m along aim from the striker's ball's centre): the hands' arc's lowest point. */
    readonly feet: number;
    /**
     * A fixed transform in place of the fit (comparison mode plan, task 5): the world point `origin` drawn at canvas
     * pixel `at`, `scale` pixels per metre.
     */
    readonly transform?: {
        readonly origin: SidePoint;
        readonly at: readonly [number, number];
        readonly scale: number;
    };
    /** The frame to draw in place of the play's frame at `t` (Compare's, interpolated). */
    readonly shown?: Frame | null;
    /** The furthest ahead (m) a ball is fitted on the canvas, further ones running off it; absent, every one is. */
    readonly reach?: number;
    /** The hoop or peg ahead, null or absent where there is none. */
    readonly goal?: Goal | null;
}

/** The plumb line from the top hand `top` (design §5.5): its x, and its distance ahead of the ball's centre `ball`. */
export function plumbOf(top: SidePoint, ball: SidePoint): { readonly x: number; readonly ahead: number } {
    return { x: top.x, ahead: top.x - ball.x };
}

/** A signed distance (m) shown in mm. */
const mm = (d: number): string => `${d >= 0 ? "+" : "−"}${Math.abs(d * 1000).toFixed(0)} mm`;

/** The head's face centre and the face's direction for a head at `head` pitched `pitch`. */
function faceOf(head: SidePoint & { readonly pitch: number }, length: number): SidePoint {
    return { x: head.x + (Math.cos(head.pitch) * length) / 2, z: head.z + (Math.sin(head.pitch) * length) / 2 };
}

/** The shaft's far end in `pose`: through the top hand, and past it. */
function shaftEnd(
    { head, top }: { readonly head: SidePoint; readonly top: SidePoint },
    { halfHeight, shaft }: SideView["head"],
): SidePoint {
    const [x, z] = [top.x - head.x, top.z - head.z];
    const reach = Math.hypot(x, z);
    const end = halfHeight + shaft;
    return reach > 0 ? { x: head.x + (x / reach) * end, z: head.z + (z / reach) * end } : top;
}

/** Where a point is drawn. */
type ToPixel = (p: SidePoint) => [number, number];

/** The tops of `goal`'s wires, or of the peg's extension. */
const postTops = (goal: Goal): SidePoint[] =>
    postsOf(goal).map((p) => ({ x: p.along, z: goal.kind === "peg" ? PEG_HEIGHT + EXTENSION : CROWN + 2 * p.radius }));

/** A length of the peg or its extension of one colour: its foot and top above the lawn, and its radius (m). */
export interface PegPart {
    readonly foot: number;
    readonly top: number;
    readonly radius: number;
    readonly colour: string;
}

/**
 * The peg, of `radius`, and its extension, from the lawn up. The Laws give the first colours' order on the peg (5.1.2)
 * and leave the bands' depth open: here they share what need not be white. The second colours are on the extension, as
 * the user has seen them (2026-12-29).
 */
export function pegParts(radius: number, c: Colours): PegPart[] {
    const banded = (foot: number, top: number, wide: number, colours: readonly string[]): PegPart[] => {
        const deep = (top - foot) / colours.length;
        return colours
            .map((colour, i) => ({ foot: top - (i + 1) * deep, top: top - i * deep, radius: wide, colour }))
            .reverse();
    };
    return [
        { foot: 0, top: WHITE, radius, colour: c.white },
        ...banded(WHITE, PEG_HEIGHT, radius, c.bands),
        ...banded(PEG_HEIGHT, PEG_HEIGHT + EXTENSION, EXTENSION_RADIUS, c.secondBands),
    ];
}

/** A hoop's wires and crown, or the peg, at `scale` pixels a metre; nothing where `goal` is null. */
export function drawPosts(
    ctx: CanvasRenderingContext2D,
    px: ToPixel,
    goal: Goal | null,
    scale: number,
    c: Colours,
): void {
    if (goal === null) {
        return;
    }
    const line = (a: SidePoint, b: SidePoint): void => {
        ctx.beginPath();
        ctx.moveTo(...px(a));
        ctx.lineTo(...px(b));
        ctx.stroke();
    };
    const posts = postsOf(goal);
    if (goal.kind === "peg") {
        for (const { along, radius } of posts) {
            const parts = pegParts(radius, c);
            // An edge round it all, for the white to show on the page.
            for (const [edge, colourOf] of [
                [2, () => c.muted],
                [0, (part: PegPart) => part.colour],
            ] as const) {
                for (const part of parts) {
                    ctx.strokeStyle = colourOf(part);
                    ctx.lineWidth = Math.max(2, 2 * part.radius * scale) + edge;
                    line({ x: along, z: part.foot }, { x: along, z: part.top });
                }
            }
        }
        return;
    }
    const tops = postTops(goal);
    ctx.strokeStyle = c.muted;
    posts.forEach((p, i) => {
        ctx.lineWidth = Math.max(2, 2 * p.radius * scale);
        line({ x: p.along, z: 0 }, tops[i] as SidePoint);
        ctx.lineWidth = Math.max(2, 2 * CARROT.radius * scale);
        line({ x: p.along, z: 0 }, { x: p.along, z: CARROT.height });
    });
    ctx.lineWidth = Math.max(2, 2 * (posts[0]?.radius ?? 0) * scale);
    const [near, far] = posts.map((p) => ({ x: p.along, z: CROWN + p.radius })) as [SidePoint, SidePoint];
    line(near, far);
}

/**
 * A ball of `radius` pixels at `at`, with two crossed diameters turned by its spin `turn` (rad): forward roll turns the
 * top along aim, clockwise on screen.
 */
export function drawBall(
    ctx: CanvasRenderingContext2D,
    at: readonly [number, number],
    radius: number,
    turn: number,
    colour: string,
    lines: string,
): void {
    const [x, y] = at;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fill();
    ctx.strokeStyle = lines;
    ctx.lineWidth = 1.5;
    for (const quarter of [0, Math.PI / 2]) {
        const [dx, dy] = [Math.cos(turn + quarter) * radius, Math.sin(turn + quarter) * radius];
        ctx.beginPath();
        ctx.moveTo(x - dx, y - dy);
        ctx.lineTo(x + dx, y + dy);
        ctx.stroke();
    }
}

/** The mallet's head of `shape`, its middle at `head`. */
export function drawHead(
    ctx: CanvasRenderingContext2D,
    px: ToPixel,
    head: SidePoint & { readonly pitch: number },
    { length, halfHeight }: HeadShape,
    colour: string,
): void {
    const along = { x: Math.cos(head.pitch), z: Math.sin(head.pitch) };
    const up = { x: -along.z, z: along.x };
    const corner = (a: number, b: number): [number, number] =>
        px({
            x: head.x + along.x * a * (length / 2) + up.x * b * halfHeight,
            z: head.z + along.z * a * (length / 2) + up.z * b * halfHeight,
        });
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(...corner(-1, -1));
    ctx.lineTo(...corner(1, -1));
    ctx.lineTo(...corner(1, 1));
    ctx.lineTo(...corner(-1, 1));
    ctx.closePath();
    ctx.fill();
}

/** The side-on scene (spec §2, §3.4; decisions 1, 5, 6). */
export function drawSideOn(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    view: SideView,
    c: Colours,
): void {
    ctx.fillStyle = c.background;
    ctx.fillRect(0, 0, width, height);
    const near = (b: SidePoint): boolean => b.x <= (view.reach ?? Infinity);
    const points: SidePoint[] = [...view.balls.filter(near), { x: view.feet, z: 0 }];
    const { path } = view;
    for (const s of path ?? []) {
        points.push(s.top, s.bottom, s.head, s.face);
    }
    // Fitted to the stroke: the balls' roll-out runs off the canvas, the top-down inset showing it.
    for (const f of view.framed?.frames ?? []) {
        if (f.t <= (view.framed?.strokeEnd ?? Infinity)) {
            points.push(f.top, f.bottom, f.head, ...f.balls.filter(near));
        }
    }
    const goal = view.goal ?? null;
    points.push(...(goal === null ? [] : postTops(goal)).filter(near));
    const xs = points.map((p) => p.x);
    const zs = points.map((p) => p.z);
    const margin = 0.06;
    const [x0, x1] = [Math.min(...xs) - margin, Math.max(...xs) + margin];
    const [z0, z1] = [Math.min(-0.03, ...zs) - margin, Math.max(...zs) + margin];
    const fixed = view.transform;
    const scale = fixed?.scale ?? Math.min(width / (x1 - x0), height / (z1 - z0));
    const left = (width - (x1 - x0) * scale) / 2;
    const bottom = height - (height - (z1 - z0) * scale) / 2;
    const px = (p: SidePoint): [number, number] =>
        fixed === undefined
            ? [left + (p.x - x0) * scale, bottom - (p.z - z0) * scale]
            : [fixed.at[0] + (p.x - fixed.origin.x) * scale, fixed.at[1] - (p.z - fixed.origin.z) * scale];

    // The turf line.
    ctx.strokeStyle = c.turf;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, px({ x: 0, z: 0 })[1]);
    ctx.lineTo(width, px({ x: 0, z: 0 })[1]);
    ctx.stroke();

    const line = (a: SidePoint, b: SidePoint): void => {
        ctx.beginPath();
        ctx.moveTo(...px(a));
        ctx.lineTo(...px(b));
        ctx.stroke();
    };
    const tickLength = 0.03;
    // The planned path: the top hand's, ticked with the shaft's angle, and the leading face's, ticked with the face's.
    if (path !== null) {
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = c.planned;
        ctx.lineWidth = 1.5;
        for (const key of ["top", "face"] as const) {
            ctx.beginPath();
            path.forEach((s, i) => (i === 0 ? ctx.moveTo(...px(s[key])) : ctx.lineTo(...px(s[key]))));
            ctx.stroke();
        }
        ctx.setLineDash([]);
        path.forEach((s, i) => {
            if (i % 8 !== 0) {
                return;
            }
            const dx = s.bottom.x - s.top.x;
            const dz = s.bottom.z - s.top.z;
            const n = Math.hypot(dx, dz) || 1;
            line(s.top, { x: s.top.x + (dx / n) * tickLength, z: s.top.z + (dz / n) * tickLength });
            const up = { x: -Math.sin(s.head.pitch), z: Math.cos(s.head.pitch) };
            line(
                { x: s.face.x - up.x * tickLength * 0.5, z: s.face.z - up.z * tickLength * 0.5 },
                { x: s.face.x + up.x * tickLength * 0.5, z: s.face.z + up.z * tickLength * 0.5 },
            );
        });
    }

    const framed = view.framed;
    const frame = framed === null ? null : view.shown !== undefined ? view.shown : frameAt(framed.frames, view.t);
    // The played path up to now: the top hand's and the face's.
    if (framed !== null && frame !== null) {
        ctx.strokeStyle = c.played;
        ctx.lineWidth = 1.5;
        const shown = framed.frames.filter((f) => f.t <= view.t);
        for (const pick of [(f: Frame) => f.top, (f: Frame) => faceOf(f.head, view.head.length)]) {
            ctx.beginPath();
            shown.forEach((f, i) => (i === 0 ? ctx.moveTo(...px(pick(f))) : ctx.lineTo(...px(pick(f)))));
            ctx.stroke();
        }
    }

    drawPosts(ctx, px, goal, scale, c);

    // The balls: in their set-up before a Run, else the frame's.
    const balls = frame?.balls ?? view.balls;
    balls.forEach((b, i) => {
        const colour = [c.striker, c.croqueted, c.third, c.fourth][i] ?? c.ink;
        drawBall(ctx, px(b), view.radius * scale, frame?.spin[i] ?? 0, colour, c.background);
    });

    // The mallet: before a Run, along the planned path at the play time (decision 1; hands-from-lean design §5.2), else
    // the frame's; both hands on the shaft.
    const pose = frame ?? (view.path === null ? null : frameAt(view.path, view.t));

    // The feet and the hands (design §5.5): a foot marker at the feet's reading, and a dotted plumb line from the top
    // hand to the lawn, each labelled with its distance ahead of the striker's ball's centre.
    // Both measured from the striker's ball at address, so the readings stay comparable after it is struck.
    const ball = view.balls[0] ?? { x: 0, z: view.radius };
    ctx.font = "12px system-ui, sans-serif";
    ctx.fillStyle = c.planned;
    const [fx, fy] = px({ x: view.feet, z: 0 });
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx - 6, fy + 10);
    ctx.lineTo(fx + 6, fy + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillText(`feet ${mm(view.feet - ball.x)}`, fx + 8, fy + 14);
    if (pose !== null) {
        const plumb = plumbOf(pose.top, ball);
        ctx.strokeStyle = c.planned;
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 3]);
        line(pose.top, { x: plumb.x, z: 0 });
        ctx.setLineDash([]);
        const [hx, hy] = px(pose.top);
        ctx.fillText(`hands ${mm(plumb.ahead)}`, hx + 10, hy + 4);
    }

    if (pose !== null) {
        const { head } = pose;
        drawHead(ctx, px, head, view.head, c.ink);
        ctx.strokeStyle = c.ink;
        ctx.lineWidth = 3;
        // The whole shaft, to its end, so hands low on it read as low.
        line(head, shaftEnd(pose, view.head));
        for (const hand of [pose.top, pose.bottom]) {
            ctx.fillStyle = c.played;
            ctx.beginPath();
            ctx.arc(...px(hand), 5, 0, 2 * Math.PI);
            ctx.fill();
        }
    }

    // The flags where they occur, and the turf depth (decision 6).
    if (framed !== null && frame !== null) {
        ctx.fillStyle = c.flag;
        ctx.font = "12px system-ui, sans-serif";
        const seen = [
            ...framed.events.filter((e) => FLAGGED.has(e.kind)).map((e) => ({ t: e.t, text: FLAGGED.get(e.kind) })),
            ...framed.recontacts.map((r) => ({ t: r.start, text: r.fault ? "re-contact (fault)" : "re-contact" })),
            ...followFlags(framed),
        ].filter((f) => f.t <= view.t);
        seen.forEach((f, i) => {
            const at = frameAt(framed.frames, f.t) ?? frame;
            const [x, y] = px(at.head);
            ctx.fillText(`⚑ ${f.text}`, x + 8, y - 14 - 14 * i);
        });
        if (frame.low < 0) {
            const [x, y] = px({ x: frame.head.x, z: frame.low });
            ctx.strokeStyle = c.flag;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x - 10, y);
            ctx.lineTo(x + 10, y);
            ctx.stroke();
            ctx.fillText(`turf depth ${(-frame.low * 1000).toFixed(1)} mm`, x + 12, y + 4);
        }
    }
}

/** The events flagged on the canvas (decision 6) and their labels. */
const FLAGGED = new Map<string, string>([
    ["turf-yield", "turf yield"],
    ["impact-head-deep", "head deep"],
    ["impact-off-face", "mishit: off the face"],
    ["impact-no-strike", "mishit: no strike"],
    ["impact-mallet-grounded", "grounded"],
    ["grip-limit", "grip slipped"],
]);

/** The follow-through's flags (decision 6) and their labels; the trajectory flags them without a time. */
const FOLLOW_FLAGGED = new Map<string, string>([
    ["follow-turf-yield", "turf yield (follow-through)"],
    ["follow-head-deep", "head deep (follow-through)"],
    ["follow-grip-limit", "grip slipped (follow-through)"],
]);

/**
 * `framed`'s follow-through flags placed where they occur: the turf's at the first frame after the impact with the head
 * below the turf, the grip's at the slip, each else at the impact's end.
 */
export function followFlags(framed: FramedPlay): { t: number; text: string | undefined }[] {
    const inTurf = framed.frames.find((f) => f.t > framed.impactEnd && f.low < 0)?.t ?? framed.impactEnd;
    return framed.flags
        .filter((flag) => FOLLOW_FLAGGED.has(flag))
        .map((flag) => ({
            t: flag === "follow-grip-limit" ? (framed.slipAt ?? framed.impactEnd) : inTurf,
            text: FOLLOW_FLAGGED.get(flag),
        }));
}

/**
 * The top-down inset (decision 7): before a Run, the balls in their set-up, aim up, the split and each ball's
 * departure; after one, the lawn to scale (drawRollOut).
 */
export function drawTopDown(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    inset: {
        readonly split: number;
        readonly departures: readonly Departure[] | null;
        readonly framed?: FramedPlay | null;
        readonly t?: number;
        /** The ball to rush, drawn in place of the croqueted ball. */
        readonly rush?: RushTarget | null;
        /** The third ball, and any fourth, null where the stroke has none. */
        readonly third?: ThirdBall | null;
        /** The hoop or peg ahead, null where there is none. */
        readonly goal?: Goal | null;
    },
    c: Colours,
): void {
    ctx.fillStyle = c.background;
    ctx.fillRect(0, 0, width, height);
    const rush = inset.rush ?? null;
    const off = rush === null ? inset.split : rush.cut;
    const label = `${rush === null ? "split" : "cut"} ${Math.abs((off * 180) / Math.PI).toFixed(0)}°`;
    if (inset.framed && inset.framed.frames.length > 0) {
        drawRollOut(ctx, width, height, inset.framed, inset.t ?? inset.framed.finish, inset.goal ?? null, c);
        ctx.fillStyle = c.ink;
        ctx.font = "11px system-ui, sans-serif";
        ctx.fillText(label, 6, 14);
        return;
    }
    const cx = width / 2;
    const cy = height * 0.75;
    const r = Math.min(width, height) * 0.06;
    const reach = height * 0.6;
    // The aim, dotted.
    ctx.strokeStyle = c.muted;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy - reach);
    ctx.stroke();
    ctx.setLineDash([]);
    const balls = [
        { x: cx, y: cy, colour: c.striker },
        // A ball to rush stands off along the aim, not to scale.
        rush === null
            ? { x: cx - 2 * r * Math.sin(off), y: cy - 2 * r * Math.cos(off), colour: c.croqueted }
            : { x: cx - 2 * r * Math.sin(off), y: cy - reach * 0.7, colour: c.croqueted },
    ];
    const third = inset.third ?? null;
    if (third !== null) {
        // Touching balls to scale; one to bombard stands off along its line, not to scale.
        const place = thirdPlace(isCannon(third) ? third : { ...third, apart: 5 * RADIUS }, off, RADIUS);
        const scaled = r / RADIUS;
        balls.push({ x: cx - place.across * scaled, y: cy - place.along * scaled, colour: c.third });
        const fourth = fourthPlace(third, off, RADIUS);
        if (fourth !== null) {
            balls.push({ x: cx - fourth.across * scaled, y: cy - fourth.along * scaled, colour: c.fourth });
        }
    }
    if (inset.goal) {
        // The wires to scale with the balls; their distance on is not.
        const { goal } = inset;
        ctx.fillStyle = c.ink;
        for (const p of postsOf(goal)) {
            const on = (p.along - goal.ahead) / RADIUS;
            ctx.beginPath();
            ctx.arc(cx - (p.across / RADIUS) * r, cy - reach - on * r, (p.radius / RADIUS) * r, 0, 2 * Math.PI);
            ctx.fill();
        }
    }
    for (const b of balls) {
        ctx.fillStyle = b.colour;
        ctx.beginPath();
        ctx.arc(b.x, b.y, r, 0, 2 * Math.PI);
        ctx.fill();
    }
    ctx.font = "11px system-ui, sans-serif";
    (inset.departures ?? []).forEach((d, i) => {
        const angle = Math.atan2(d.across, d.along);
        const b = balls[i] as (typeof balls)[number];
        ctx.strokeStyle = b.colour;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - reach * Math.sin(angle), b.y - reach * Math.cos(angle));
        ctx.stroke();
        ctx.fillStyle = c.ink;
        ctx.fillText(
            `${((angle * 180) / Math.PI).toFixed(1)}°`,
            b.x - reach * 0.8 * Math.sin(angle) + 6,
            b.y - reach * 0.8,
        );
    });
    ctx.fillStyle = c.ink;
    ctx.fillText(label, 6, 14);
}

/**
 * How far each ball of a rush lifts off the turf (mm, much taller than to scale) against its distance along the aim,
 * from just before they meet until their hops are over, up to play time `t`; the meeting marked with its height.
 */
export function drawLift(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    view: { readonly framed: FramedPlay; readonly rush: PlayedRush; readonly t: number },
    c: Colours,
): void {
    ctx.fillStyle = c.background;
    ctx.fillRect(0, 0, width, height);
    const { framed, rush, t } = view;
    const frames = framed.frames.filter((f) => f.t >= rush.at - 0.05 && f.t <= rush.at + LIFT_SPAN);
    const lifted = frames.flatMap((f) => f.balls.map((b) => ({ x: b.x, mm: (b.z - framed.radius) * 1000 })));
    if (lifted.length === 0) {
        return;
    }
    const [x0, x1] = [Math.min(...lifted.map((p) => p.x)), Math.max(...lifted.map((p) => p.x))];
    const most = Math.max(5, ...lifted.map((p) => p.mm)) * 1.1;
    const [left, right, top, base] = [44, 10, 22, height - 20];
    const px = (x: number, mm: number): [number, number] => [
        left + ((x - x0) / Math.max(x1 - x0, 1e-3)) * (width - left - right),
        base - (Math.max(mm, 0) / most) * (base - top),
    ];
    ctx.font = "11px system-ui, sans-serif";
    ctx.lineWidth = 1;
    const tick = [1, 2, 5, 10, 20, 50, 100].find((s) => most / s <= 5) ?? 200;
    for (let mm = 0; mm <= most; mm += tick) {
        const y = px(x0, mm)[1];
        ctx.strokeStyle = mm === 0 ? c.turf : c.muted;
        ctx.setLineDash(mm === 0 ? [] : [1, 4]);
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(width - right, y);
        ctx.stroke();
        ctx.fillStyle = c.muted;
        ctx.fillText(`${mm} mm`, 4, y + 4);
    }
    const metres = x1 - x0 > 3 ? 1 : 0.5;
    for (let x = Math.ceil(x0 / metres) * metres; x <= x1; x += metres) {
        ctx.fillText(`${x.toFixed(1)} m`, px(x, 0)[0] - 10, height - 5);
    }
    // Where they met: the other ball's place at rest.
    const metX = px((frames[0]?.balls[1] ?? { x: x0 }).x, 0)[0];
    ctx.strokeStyle = c.flag;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(metX, top);
    ctx.lineTo(metX, base);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = c.ink;
    ctx.fillText("How far the balls lift off the turf", 6, 13);
    const shown = frames.filter((f) => f.t <= t);
    [c.striker, c.croqueted].forEach((colour, i) => {
        const at = shown.map((f) => f.balls[i]).filter((b) => b !== undefined);
        ctx.strokeStyle = colour;
        ctx.fillStyle = colour;
        ctx.lineWidth = 2;
        ctx.beginPath();
        at.forEach((b, k) => {
            const p = px(b.x, (b.z - framed.radius) * 1000);
            if (k === 0) {
                ctx.moveTo(...p);
            } else {
                ctx.lineTo(...p);
            }
        });
        ctx.stroke();
        const now = at[at.length - 1];
        if (now !== undefined) {
            ctx.beginPath();
            ctx.arc(...px(now.x, (now.z - framed.radius) * 1000), 4, 0, 2 * Math.PI);
            ctx.fill();
        }
    });
}

/** How long (s) after the balls of a rush meet their lift is drawn. */
const LIFT_SPAN = 0.3;

/**
 * The lawn from above, to scale, aim up (decision 7): each ball's path up to play time `t`, the ball where it is, a tick
 * every metre along the aim, and once the balls are at rest each one's distance from its set-up.
 */
function drawRollOut(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    framed: FramedPlay,
    t: number,
    goal: Goal | null,
    c: Colours,
): void {
    const frames = framed.frames;
    const posts = goal === null ? [] : postsOf(goal);
    const all = [...frames.flatMap((f) => f.lawn), ...posts];
    const pad = 14;
    const [a0, a1] = [Math.min(...all.map((p) => p.along)) - 0.1, Math.max(...all.map((p) => p.along)) + 0.1];
    const half = Math.max(0.25, ...all.map((p) => Math.abs(p.across))) + 0.1;
    const scaled = Math.min((height - 2 * pad - 14) / (a1 - a0), (width - 2 * pad) / (2 * half));
    const cx = width / 2;
    const base = height - pad;
    // Across positive is left, so it draws to the left of the aim.
    const px = (p: LawnPoint): [number, number] => [cx - p.across * scaled, base - (p.along - a0) * scaled];

    ctx.strokeStyle = c.muted;
    ctx.fillStyle = c.muted;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(...px({ along: a0, across: 0 }));
    ctx.lineTo(...px({ along: a1, across: 0 }));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = "10px system-ui, sans-serif";
    for (let m = Math.ceil(a0); m <= a1; m++) {
        const [x, y] = px({ along: m, across: 0 });
        ctx.beginPath();
        ctx.moveTo(x - 3, y);
        ctx.lineTo(x + 3, y);
        ctx.stroke();
        if (m > 0) {
            ctx.fillText(`${m} m`, x - 6 - ctx.measureText(`${m} m`).width, y + 3);
        }
    }

    ctx.fillStyle = c.ink;
    for (const p of posts) {
        ctx.beginPath();
        ctx.arc(...px(p), Math.max(1.5, p.radius * scaled), 0, 2 * Math.PI);
        ctx.fill();
    }

    const shown = frames.filter((f) => f.t <= t);
    const now = shown[shown.length - 1] ?? frames[0];
    const first = frames[0];
    if (now === undefined || first === undefined) {
        return;
    }
    const colours = [c.striker, c.croqueted, c.third, c.fourth];
    const atRest = t >= framed.finish;
    ctx.font = "11px system-ui, sans-serif";
    now.lawn.forEach((ball, i) => {
        const colour = colours[i] ?? c.ink;
        ctx.strokeStyle = colour;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        shown.forEach((f, k) => {
            const p = f.lawn[i];
            if (p !== undefined) {
                if (k === 0) {
                    ctx.moveTo(...px(p));
                } else {
                    ctx.lineTo(...px(p));
                }
            }
        });
        ctx.stroke();
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.arc(...px(ball), Math.max(3.5, framed.radius * scaled), 0, 2 * Math.PI);
        ctx.fill();
        const from = first.lawn[i];
        if (atRest && from !== undefined) {
            const travel = Math.hypot(ball.along - from.along, ball.across - from.across);
            const [x, y] = px(ball);
            ctx.fillStyle = c.ink;
            const label = `${travel.toFixed(2)} m`;
            // Right of the ball, or left of it where the inset's edge would cut the label off.
            const wide = ctx.measureText(label).width;
            ctx.fillText(label, x + 7 + wide > width ? x - 7 - wide : x + 7, y + 4);
        }
    });
}
