/**
 * The clip's calibration (comparison mode design, decisions 2 and 4): pure functions from the user's marks, in the
 * video's intrinsic pixels (y down), to the clip's scale, direction, face angle, mallet speed and stroke time.
 */

/** A mark: a point in the video's intrinsic pixels, y down. */
export interface Point {
    readonly x: number;
    readonly y: number;
}

const distance = (a: Point, b: Point): number => Math.hypot(b.x - a.x, b.y - a.y);

function distinct(a: Point, b: Point, what: string): void {
    if (distance(a, b) === 0) {
        throw new Error(`${what}: the two marks are the same point`);
    }
}

/** The scale from the striker's ball's two edges: metres per pixel at `diameter` (m), and the ball's centre. */
export function scaleOf(
    edgeA: Point,
    edgeB: Point,
    diameter: number,
): { readonly metresPerPixel: number; readonly centre: Point } {
    distinct(edgeA, edgeB, "scale");
    return {
        metresPerPixel: diameter / distance(edgeA, edgeB),
        centre: { x: (edgeA.x + edgeB.x) / 2, y: (edgeA.y + edgeB.y) / 2 },
    };
}

/** The stroke's direction in the clip: +1 where the face is left of the ball (playing to the right), else −1. */
export function directionOf(face: Point, ballCentre: Point): 1 | -1 {
    if (face.x === ballCentre.x) {
        throw new Error("direction: the face mark is level with the ball's centre");
    }
    return face.x < ballCentre.x ? 1 : -1;
}

/**
 * The face angle α (rad) from two points on the face's edge at contact: the face's tilt from vertical, positive with
 * its top leading (the shaft leaning forward, as in a roll), signed by the stroke's `direction`.
 */
export function faceAngleOf(p: Point, q: Point, direction: 1 | -1): number {
    distinct(p, q, "face");
    const [top, foot] = p.y <= q.y ? [p, q] : [q, p];
    return Math.atan2((top.x - foot.x) * direction, foot.y - top.y);
}

/**
 * The mallet speed U (m/s) from the face's edge `a` on film frame `frameA` and `b` on `frameB`, both before contact:
 * the along-aim distance over the time between them, an average over the span.
 */
export function speedOf(
    marks: { readonly a: Point; readonly b: Point; readonly frameA: number; readonly frameB: number },
    contactFrame: number,
    capture: number,
    metresPerPixel: number,
    direction: 1 | -1,
): number {
    const { a, b, frameA, frameB } = marks;
    if (!(frameB > frameA)) {
        throw new Error("mallet speed: the second mark's frame must come after the first's");
    }
    if (frameB > contactFrame) {
        throw new Error("mallet speed: both marks must be on frames before contact");
    }
    distinct(a, b, "mallet speed");
    return ((b.x - a.x) * direction * metresPerPixel) / ((frameB - frameA) / capture);
}

/** The stroke time (s) of film frame `frame`, 0 at contact. */
export function strokeTime(frame: number, contactFrame: number, capture: number): number {
    return (frame - contactFrame) / capture;
}

/** The film frame at stroke time `t` (s), strokeTime's inverse. */
export function frameAtTime(t: number, contactFrame: number, capture: number): number {
    return contactFrame + t * capture;
}

/** The window's width (m) at the ball's scale, for the screen's check against Gugan's 200 mm. */
export function windowWidth(widthPx: number, metresPerPixel: number): number {
    return widthPx * metresPerPixel;
}

/** A mark as the clip draws it: a point in intrinsic pixels and its colour. */
export interface Drawn {
    readonly p: Point;
    readonly colour: string;
}
