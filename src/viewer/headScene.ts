/**
 * The mallet's head from above as a shot is played, without its shaft, which would hide the ball: so that a player sees
 * where on the face the ball was met (the user, 2026-12-31).
 */
import { faceHalfHeight } from "../engine/impact/shape";
import { headShapeOf } from "../engine/swing/buildContact";
import { defaultProfile } from "../engine/swing/profile";
import type { HeadPose } from "../lab/frames";
import { onCourt, type Place } from "../lab/index";
import type { Colours } from "./draw";
import { project, type Camera, type Point } from "./scene";
import type { CameThrough } from "./swung";

const { headLength, head: shape } = defaultProfile.mallet;
export const HALF_LENGTH = headLength / 2;
export const HALF_WIDTH = (shape.kind === "box" ? shape.faceWidth : shape.diameter) / 2;
export const HALF_HEIGHT = faceHalfHeight(headShapeOf(shape));

/** A point (m) from the head's middle or the ball's: along the aim, to its right, and up. */
export type Local = readonly [along: number, across: number, up: number];

/** The head's corners, from its middle. */
export const CORNERS: readonly Local[] = [-1, 1].flatMap((x) =>
    [-1, 1].flatMap((y) => [-1, 1].map((z): Local => [x * HALF_LENGTH, y * HALF_WIDTH, z * HALF_HEIGHT])),
);

/** The corners of what `points` cover, in order round it. */
export function hull(points: readonly (readonly [number, number])[]): (readonly [number, number])[] {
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

/** Where on the court a point of the head is, of a stroke played at `place` whose mallet `came` through as it did. */
export function onHead([x, y, z]: Local, head: HeadPose, place: Place, came: CameThrough): Point {
    const [sin, cos] = [Math.sin(head.pitch), Math.cos(head.pitch)];
    const on = x * cos - z * sin;
    const along = head.x + on * Math.cos(head.yaw) + y * Math.sin(head.yaw) + came.on;
    const across = head.across + on * Math.sin(head.yaw) - y * Math.cos(head.yaw) - came.right;
    return { ...onCourt({ ...place, bearing: came.line }, { along, across }), z: head.z + x * sin + z * cos };
}

/** A head to draw, of a stroke played at `place`: how it `came` through, and how solid it is (0 to 1). */
export interface HeadOver {
    readonly head: HeadPose;
    readonly place: Place;
    readonly came: CameThrough;
    readonly solid: number;
}

export function drawHeadOver(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camera: Camera,
    { head, place, came, solid }: HeadOver,
    c: Colours,
): void {
    const seen = (points: readonly Point[]): [number, number][] =>
        points.map((p) => project(camera, width, height, p)).filter((p) => p !== null);
    const trace = (points: readonly (readonly [number, number])[]): void => {
        ctx.beginPath();
        points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    };
    const corners = CORNERS.map((p) => onHead(p, head, place, came));
    const body = seen(corners);
    // Swung up past the eye, it is out of sight.
    if (solid <= 0 || body.length < corners.length) {
        return;
    }
    ctx.save();
    ctx.lineJoin = "round";
    ctx.fillStyle = c.ink;
    ctx.globalAlpha = 0.3 * solid;
    trace(hull(seen(corners.map((p) => ({ ...p, z: 0 })))));
    ctx.fill();
    ctx.globalAlpha = solid;
    trace(hull(body));
    ctx.fill();
    // The line along its top, over the middle of its face.
    ctx.strokeStyle = c.panel;
    ctx.lineWidth = 2;
    trace(seen([-HALF_LENGTH, HALF_LENGTH].map((x) => onHead([x, 0, HALF_HEIGHT], head, place, came))));
    ctx.stroke();
    ctx.restore();
}
