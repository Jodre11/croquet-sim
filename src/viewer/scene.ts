/**
 * The court in three dimensions (three stages design §3): a player's view of the balls where they lie, the hoops, the
 * peg and the guides along the lawn, with no mallet in it. x is east, y north and z up (m), as the court's.
 */
import {
    BROUGHT,
    COURT,
    CROWN,
    aimedAt,
    bearingOf,
    goneRound,
    guidesOf,
    liesOf,
    offCourt,
    turnOf,
    waitsAt,
    type CourtPoint,
    type Guide,
    type Laid,
} from "../lab/index";
import { FAINT, SOFT, type Arc } from "./arcs";
import { FIRST_HOOP, GRASP, ROVER, SLACK, clusterOf, guideColour, toBoundary, type Held } from "./courtMap";
import { CARROT, pegParts, type Colours } from "./draw";
import { HOOP_PEG, PLATE, POST, WHITE_PEG, pegEast, pegsOn, roundTheEdge, type Marking } from "./markers";

const { width: EAST, length: NORTH } = COURT.lawn;
const RADIUS = COURT.ball.radius;

export interface Point extends CourtPoint {
    readonly z: number;
}

/** Where a view is seen from: `back` from `at` and `up` off the lawn (m), looking along `bearing` (rad) and down. */
export interface Camera {
    readonly at: CourtPoint;
    readonly bearing: number;
    readonly back: number;
    readonly up: number;
    /** How many times larger than life it shows things; absent: 1. */
    readonly zoom?: number;
    /** How far it looks down (rad); absent: PITCH. */
    readonly pitch?: number;
    /** How far about `at` it is to show (m), whatever the canvas (zoomFor); absent: `zoom` says how large it is. */
    readonly room?: number;
}

/** How far a view along the lawn looks down (rad), its focal length and how far down it the horizon is, in canvas heights. */
const PITCH = (15 * Math.PI) / 180;
export const FOCAL = 1.1;
const HORIZON = 0.5 - FOCAL * Math.tan(PITCH);

/**
 * How much larger a view is with the eyes on the target: the least, all but a little, that has a croquet stroke's two
 * balls out of it. A player's eye makes a far hoop that much of itself; more "would be a lie" (the user, 2026-12-30).
 */
const AHEAD = 1.65;

/** `camera` with the eyes up from the balls to the target: the same view, a little larger, its horizon where it was. */
export const lookingAhead = (camera: Camera): Camera => ({ ...camera, zoom: AHEAD });

/**
 * How far behind the ball and how high (m) the eye is, stood back: 4 paces of 0.75 m further, and "only a little bit
 * higher" (the user, 2026-12-30).
 */
const BACK = 4;
const RISEN = 1.1;

/** How high (m) the eye of a player standing up is, by eye. */
const STANDING = 1.6;

/** The furthest down (rad) a player looks at a ball at the feet. */
const AT_FEET = (75 * Math.PI) / 180;

/** `camera` stood back from the balls, to see them and the target in one line (the user, 2026-12-30). */
export const standingBack = (camera: Camera): Camera => ({ ...camera, back: BACK, up: RISEN });

/** Straight down on `laid`'s balls, close up, `bearing` being up the view (the user, 2026-12-30). */
export function lookingDown(laid: Laid, bearing: number): Camera {
    const { middle, room } = clusterOf(laid);
    return { at: middle, bearing, back: 0, up: STANDING, pitch: Math.PI / 2, room };
}

/** From a player's own height, standing at `spot`, at the nearest ball of `laid` (the user, 2026-12-30). */
export function lookingFrom(laid: Laid, spot: CourtPoint): Camera {
    const [near] = liesOf(laid)
        .map(({ x, y }) => ({ east: x - spot.x, north: y - spot.y }))
        .sort((a, b) => Math.hypot(a.east, a.north) - Math.hypot(b.east, b.north)) as [{ east: number; north: number }];
    return {
        at: spot,
        bearing: bearingOf(Math.atan2(near.east, near.north)),
        back: 0,
        up: STANDING,
        pitch: Math.min(AT_FEET, Math.atan2(STANDING - RADIUS, Math.hypot(near.east, near.north))),
    };
}

export const zoomOf = ({ zoom = 1 }: Camera): number => zoom;
const pitchOf = ({ pitch = PITCH }: Camera): number => pitch;

/** The room (px) the buttons take at the top of a view, and as much at the bottom. */
const BARS = 110;

/** How many times larger than life `camera` is to show things on a canvas of `width` by `height`. */
export const zoomFor = (camera: Camera, width: number, height: number): number =>
    camera.room === undefined || width === 0
        ? zoomOf(camera)
        : (Math.max(BARS, Math.min(width / 2, height / 2 - BARS)) * (camera.up - RADIUS)) /
          (FOCAL * height * camera.room);

const wayOf = (bearing: number): CourtPoint => ({ x: Math.sin(bearing), y: Math.cos(bearing) });

/** From behind the striker's ball, down the aim. */
export const aimCamera = ({ place }: Laid): Camera => ({
    at: { x: place.x, y: place.y },
    bearing: place.bearing,
    back: 1,
    up: 0.6,
});

/**
 * Square across the line between a croquet stroke's two balls, towards the side the aim is: the balls side by side, the
 * notch between them an arrowhead pointing away up the view. Null for a stroke with no touching balls. The eye is above
 * the peg's top, as down the aim, so that the peg and the hoops stand against the lawn and not the sky.
 */
export function arrowheadCamera(laid: Laid): Camera | null {
    const notch = guidesOf(laid).find((g) => g.of === "notch");
    return notch === undefined ? null : { at: notch.from, bearing: notch.bearing, back: 0.9, up: 0.6 };
}

/** The view a share `u` of the way from `a` to `b`, turning the shorter way, and no larger than life. */
export function between(a: Camera, b: Camera, u: number): Camera {
    const part = (from: number, to: number): number => from + u * (to - from);
    return {
        at: { x: part(a.at.x, b.at.x), y: part(a.at.y, b.at.y) },
        bearing: a.bearing + u * turnOf(b.bearing - a.bearing),
        back: part(a.back, b.back),
        up: part(a.up, b.up),
        pitch: part(pitchOf(a), pitchOf(b)),
    };
}

/** How far (rad) a view turns as the lawn in it is dragged `dx` (px) across a canvas of `height`, `zoom` times larger. */
export const turnBy = (dx: number, height: number, zoom = 1): number => -dx / (FOCAL * zoom * height);

/**
 * `laid` once the lawn of a view `height` high, `zoom` times larger than life, is dragged `dx` (px) across, to move what is `held`: the striker's ball
 * round the croqueted, or the aim. The lawn follows the finger; in a view not `down` the aim, that keeps still as the aim
 * turns, the aim's line does.
 */
export function swept(laid: Laid, held: "aim" | 0, dx: number, height: number, down: boolean, zoom = 1): Laid {
    const turn = turnBy(dx, height, zoom);
    return held === 0 ? goneRound(laid, turn) : aimedAt(laid, laid.place.bearing + (down ? turn : -turn));
}

/**
 * `laid` once, seen from above by `camera`, the lawn is pressed at `from` (px) and dragged to `to`: aimed as much further
 * round the striker's ball as the finger has gone.
 */
export function aimedRound(
    camera: Camera,
    width: number,
    height: number,
    laid: Laid,
    from: readonly [number, number],
    to: readonly [number, number],
): Laid {
    const { place } = laid;
    const ways = [from, to].flatMap(([x, y]) => {
        const p = ballAt(camera, width, height, x, y);
        // On the ball itself there is no direction to aim in.
        return p === null || Math.hypot(p.x - place.x, p.y - place.y) < RADIUS
            ? []
            : [Math.atan2(p.x - place.x, p.y - place.y)];
    });
    const [was, now] = ways;
    return was === undefined || now === undefined ? laid : aimedAt(laid, bearingOf(place.bearing + turnOf(now - was)));
}

function eyeOf({ at, bearing, back, up }: Camera): Point {
    const way = wayOf(bearing);
    return { x: at.x - back * way.x, y: at.y - back * way.y, z: up };
}

/** `p` seen from `camera` (m): to the right, down, and how far on. */
function seen(camera: Camera, p: Point): Point {
    const eye = eyeOf(camera);
    const way = wayOf(camera.bearing);
    const pitch = pitchOf(camera);
    const [dx, dy, dz] = [p.x - eye.x, p.y - eye.y, p.z - eye.z];
    const on = dx * way.x + dy * way.y;
    return {
        x: dx * way.y - dy * way.x,
        y: -dz * Math.cos(pitch) - on * Math.sin(pitch),
        z: on * Math.cos(pitch) - dz * Math.sin(pitch),
    };
}

/** The nearest (m) to the eye that anything is drawn. */
const NEAR = 0.05;

/** How far down a canvas of `height` what `camera` looks straight at is seen (px): its middle, but for the horizon's sake. */
const middleOf = (camera: Camera, height: number): number => {
    const held = (0.5 - HORIZON) * (zoomOf(camera) - 1);
    return height * (0.5 + (held * Math.cos(pitchOf(camera))) / Math.cos(PITCH));
};

const onCanvas = (camera: Camera, width: number, height: number, s: Point): [number, number] => {
    const focal = FOCAL * zoomOf(camera) * height;
    return [width / 2 + (focal * s.x) / s.z, middleOf(camera, height) + (focal * s.y) / s.z];
};

/** Where on a canvas of `width` by `height` `p` is seen from `camera`; null where it is behind the eye. */
export function project(camera: Camera, width: number, height: number, p: Point): [number, number] | null {
    const s = seen(camera, p);
    return s.z < NEAR ? null : onCanvas(camera, width, height, s);
}

/** Where the middle of a ball lying at `lie` is seen. */
export const ballSeen = (camera: Camera, width: number, height: number, lie: CourtPoint): [number, number] | null =>
    project(camera, width, height, { ...lie, z: RADIUS });

/** Where a ball whose middle is seen at (`x`, `y`) lies; null where that is above the lawn. */
export function ballAt(camera: Camera, width: number, height: number, x: number, y: number): CourtPoint | null {
    const eye = eyeOf(camera);
    const way = wayOf(camera.bearing);
    const focal = FOCAL * zoomOf(camera) * height;
    const pitch = pitchOf(camera);
    const [right, down] = [(x - width / 2) / focal, (y - middleOf(camera, height)) / focal];
    const falls = Math.sin(pitch) + down * Math.cos(pitch);
    if (falls < 1e-3) {
        return null;
    }
    const far = (eye.z - RADIUS) / falls;
    const on = far * (Math.cos(pitch) - down * Math.sin(pitch));
    return { x: eye.x + on * way.x + far * right * way.y, y: eye.y + on * way.y - far * right * way.x };
}

/** The radius (px) a ball lying at `lie` is seen at. */
const sizeSeen = (camera: Camera, height: number, lie: CourtPoint): number =>
    (FOCAL * zoomOf(camera) * height * RADIUS) / Math.max(NEAR, seen(camera, { ...lie, z: RADIUS }).z);

/**
 * How near (m) ball `i` of `laid`, dragged to `to`, is to be to another to be joined to it: as far as one it is seen all
 * but touching, for how far off a ball lies is hard to judge, and to drag to, in a view along the lawn.
 */
export function reachIn(camera: Camera, width: number, height: number, laid: Laid, i: number, to: CourtPoint): number {
    const at = ballSeen(camera, width, height, to);
    const size = sizeSeen(camera, height, to);
    const met = liesOf(laid).flatMap((lie, k) => {
        const other = ballSeen(camera, width, height, lie);
        return k !== i &&
            at !== null &&
            other !== null &&
            Math.hypot(at[0] - other[0], at[1] - other[1]) <= size + sizeSeen(camera, height, lie) + SLACK
            ? [Math.hypot(to.x - lie.x, to.y - lie.y)]
            : [];
    });
    return Math.max(BROUGHT, ...met);
}

/** What a press at (`x`, `y`) holds: the ball seen there, the nearest to the press, or else the aim. */
export function heldIn(camera: Camera, width: number, height: number, laid: Laid, x: number, y: number): Held {
    const near = liesOf(laid)
        .flatMap((lie, i) => {
            const at = ballSeen(camera, width, height, lie);
            if (at === null) {
                return [];
            }
            const size = sizeSeen(camera, height, lie);
            const off = Math.hypot(x - at[0], y - at[1]);
            return off <= Math.max(GRASP, size) ? [{ i, off }] : [];
        })
        .sort((a, b) => a.off - b.off)[0];
    return near?.i ?? "aim";
}

/** `points`, as seen, cut off where they come nearer than NEAR: a polygon, or a line where `open`. */
function cut(points: readonly Point[], open: boolean): Point[] {
    return points.flatMap((b, i) => {
        const a = points[i === 0 ? points.length - 1 : i - 1] as Point;
        const crosses = a.z < NEAR !== b.z < NEAR && !(open && i === 0);
        const u = (NEAR - a.z) / (b.z - a.z);
        const at = { x: a.x + u * (b.x - a.x), y: a.y + u * (b.y - a.y), z: NEAR };
        return [...(crosses ? [at] : []), ...(b.z < NEAR ? [] : [b])];
    });
}

/** The mown stripes' width, how long a dash along the lawn is, with as long a gap, and how wide (m). */
const STRIPE = 1.8288;
const DASH = 0.15;
const CHALK = 0.008;

/** How much finer those are close up from above, and past what pitch (rad) a view is from there. */
const FINER = 0.2;
const STEEP = 1;

/** How far (m) along a guide it is drawn from there: well out of view. */
const OVERHEAD = 6;

/** How long the dashes are (m) of an aim seen on its own from over the ball, stood up or bent, and how wide it is. */
const AIM_DASH = 0.05;
const AIM_CHALK = 0.005;

/** The aim alone of the guides: which way it goes from the striker's ball (rad), and how solid it is (0 to 1). */
export interface AimLine {
    readonly aim: number;
    readonly solid: number;
}

/** The least (px) a view is wide for its arcs to be named. */
const NAMED = 400;

/** The grass a view shows beyond the boundary (m): as far as the horizon, to the eye. */
const BEYOND = 200;

/** How near (m) the line from the eye to the balls a flag or a peg is taken up from: the room a swing and the feet need. */
const LANE = 0.4;

/**
 * Whether what stands at `p` is between `camera`'s eye and the balls it looks at. Down the aim that is where the mallet
 * swings and the player stands, and either may take it up for the stroke (AC Law 6.1, GC Rule 4.2.1(b)).
 */
export function inTheWay({ at, bearing, back }: Camera, p: CourtPoint): boolean {
    const way = wayOf(bearing);
    const [dx, dy] = [p.x - at.x, p.y - at.y];
    const behind = -(dx * way.x + dy * way.y);
    return behind > 0 && behind <= back && Math.abs(dx * way.y - dy * way.x) < LANE;
}

/**
 * `laid` seen from `camera`, on a canvas of `width` by `height`: with `guides`, the aim alone, or as it is on the lawn,
 * `arcs`, and the `markers` round its edge and on its hoops. The balls are where they are laid, or, once they are played, `now`, z being
 * how high their middles are. `under` draws what is to be beneath them.
 */
export function drawScene(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camera: Camera,
    laid: Laid,
    c: Colours,
    chosen: Held | null = null,
    guides: boolean | AimLine = true,
    arcs: readonly Arc[] = [],
    markers: readonly Marking[] = [],
    now: readonly Point[] = liesOf(laid).map((lie) => ({ ...lie, z: RADIUS })),
    under: () => void = () => undefined,
): void {
    // At a ball at the feet, which has no guides, what stands behind it is still further off.
    const above = guides === true && pitchOf(camera) > STEEP;
    const trace = (points: readonly Point[], open: boolean): void => {
        ctx.beginPath();
        const shown = points.map((p) => seen(camera, p));
        cut(shown, open).forEach((s, i) => {
            const at = onCanvas(camera, width, height, s);
            if (i === 0) {
                ctx.moveTo(...at);
            } else {
                ctx.lineTo(...at);
            }
        });
    };
    const line = (a: Point, b: Point): void => {
        trace([a, b], true);
        ctx.stroke();
    };
    const corners = (w: number, s: number, e: number, n: number): Point[] => [
        { x: w, y: s, z: 0 },
        { x: e, y: s, z: 0 },
        { x: e, y: n, z: 0 },
        { x: w, y: n, z: 0 },
    ];
    /** The width (px) of a thing `wide` (m) at `p`, never too thin to see. */
    const wideAt = (p: Point, wide: number, least: number): number =>
        Math.max(least, (FOCAL * zoomOf(camera) * height * wide) / Math.max(NEAR, seen(camera, p).z));

    ctx.setLineDash([]);
    ctx.fillStyle = c.sky;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = c.rough;
    trace(corners(-BEYOND, -BEYOND, EAST + BEYOND, NORTH + BEYOND), false);
    ctx.fill();
    for (let x = 0, i = 0; x < EAST; x += STRIPE, i += 1) {
        ctx.fillStyle = i % 2 === 0 ? c.grass : c.mown;
        trace(corners(x, 0, Math.min(EAST, x + STRIPE), NORTH), false);
        ctx.fill();
    }
    ctx.strokeStyle = c.panel;
    ctx.lineWidth = 2;
    const edge = corners(0, 0, EAST, NORTH);
    edge.forEach((p, i) => line(p, edge[(i + 1) % edge.length] as Point));

    /** `guide` along the lawn to the boundary, in dashes that long and wide (m), and never under `least` (px) wide. */
    const drawGuide = (guide: Guide, dash: number, chalk: number, least = 1): void => {
        const way = wayOf(guide.bearing);
        const end = toBoundary({ ...guide.from, bearing: guide.bearing });
        const at = (m: number): Point => ({ x: guide.from.x + m * way.x, y: guide.from.y + m * way.y, z: 0 });
        ctx.strokeStyle = guideColour(guide, c, c.panel);
        for (let m = 0; m < (above ? Math.min(end, OVERHEAD) : end); m += 2 * dash) {
            ctx.lineWidth = wideAt(at(m), chalk, least);
            line(at(m), at(Math.min(end, m + dash)));
        }
    };
    if (guides === true) {
        const [dash, chalk] = above ? [FINER * DASH, 2 * FINER * CHALK] : [DASH, CHALK];
        guidesOf(laid).forEach((guide) => drawGuide(guide, dash, chalk));
    } else if (guides !== false && guides.solid > 0) {
        ctx.globalAlpha = guides.solid;
        drawGuide({ from: laid.place, bearing: guides.aim, of: "aim" }, AIM_DASH, AIM_CHALK, 2);
        ctx.globalAlpha = 1;
    }
    arcs.forEach(({ says, tint, runs, labels }, i) => {
        ctx.strokeStyle = c.strengths[tint] ?? c.panel;
        ctx.globalAlpha = FAINT;
        for (const run of runs) {
            trace(
                run.map((p) => ({ ...p, z: 0 })),
                true,
            );
            for (const wide of SOFT) {
                ctx.lineWidth = wide;
                ctx.stroke();
            }
        }
        ctx.globalAlpha = 1;
        // To the right and to the left in turn: far off, one is seen all but over the next.
        const label = labels[i % 2] ?? labels[0];
        const at = label === undefined || width < NAMED ? null : project(camera, width, height, { ...label, z: 0 });
        if (at !== null) {
            ctx.fillStyle = c.panel;
            ctx.font = "15px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "bottom";
            ctx.fillText(says, at[0], at[1] - 5);
        }
    });

    const ball = (lie: Point, colour: string, marked: boolean): void => {
        const at = project(camera, width, height, lie);
        const under = project(camera, width, height, { ...lie, z: 0 });
        if (at === null || under === null) {
            return;
        }
        const r = wideAt(lie, RADIUS, 2);
        const disc = (x: number, y: number, wide: number, high: number, fill: string, alpha: number): void => {
            ctx.globalAlpha = alpha;
            ctx.fillStyle = fill;
            ctx.beginPath();
            ctx.ellipse(x, y, wide, high, 0, 0, 2 * Math.PI);
            ctx.fill();
        };
        disc(...under, 1.1 * r, 0.5 * r, c.ink, 0.3);
        disc(...at, r, r, colour, 1);
        // The light on it, from above and to the left.
        disc(at[0] - 0.35 * r, at[1] - 0.4 * r, 0.3 * r, 0.3 * r, c.panel, 0.35);
        ctx.globalAlpha = 1;
        if (marked) {
            ctx.strokeStyle = c.panel;
            ctx.lineWidth = Math.max(2, 0.12 * r);
            ctx.beginPath();
            ctx.ellipse(...at, 1.12 * r, 1.12 * r, 0, 0, 2 * Math.PI);
            ctx.stroke();
        }
    };
    const hoops = COURT.hoops.map(({ id, centre, normal, innerWidth, uprightRadius }) => ({
        at: centre,
        draw: () => {
            const half = innerWidth / 2 + uprightRadius;
            const post = (side: number, z: number, out = half): Point => ({
                x: centre.x - side * out * normal.y,
                y: centre.y + side * out * normal.x,
                z,
            });
            // The crown lies on the wires, its ends flush with their outsides.
            const [crown, ends] = [CROWN + uprightRadius, half + uprightRadius];
            ctx.strokeStyle = c.panel;
            ctx.lineWidth = wideAt({ ...centre, z: 0 }, 2 * CARROT.radius, 2);
            line(post(-1, 0), post(-1, CARROT.height));
            line(post(1, 0), post(1, CARROT.height));
            ctx.lineWidth = wideAt({ ...centre, z: CROWN }, 2 * uprightRadius, 2);
            line(post(-1, 0), post(-1, crown));
            line(post(1, 0), post(1, crown));
            ctx.strokeStyle = id === FIRST_HOOP ? c.firstHoop : id === ROVER ? c.rover : c.panel;
            line(post(-1, crown, ends), post(1, crown, ends));
            pegsOn(markers, id).forEach((side, i) => {
                const foot = { x: centre.x + pegEast(i), y: centre.y, z: crown };
                const top = { ...foot, z: crown + HOOP_PEG.height };
                const colour = c.bands[side] ?? c.ink;
                ctx.strokeStyle = colour;
                ctx.lineWidth = wideAt(top, 2 * HOOP_PEG.radius, 2.5);
                line(foot, top);
                // Its round top is all there is of it from above.
                const head = project(camera, width, height, top);
                if (head !== null) {
                    ctx.fillStyle = colour;
                    ctx.beginPath();
                    ctx.ellipse(...head, ctx.lineWidth / 2, ctx.lineWidth / 2, 0, 0, 2 * Math.PI);
                    ctx.fill();
                }
            });
        },
    }));
    const { peg } = COURT;
    const pegged = {
        at: peg.centre,
        draw: () => {
            for (const { foot, top, radius, colour } of pegParts(peg.radius, c)) {
                const [low, high] = [
                    { ...peg.centre, z: foot },
                    { ...peg.centre, z: top },
                ];
                ctx.strokeStyle = colour;
                ctx.lineWidth = wideAt(low, 2 * radius, radius < peg.radius ? 1.5 : 3);
                line(low, high);
            }
        },
    };
    const edging = roundTheEdge(markers)
        .filter(({ at }) => !inTheWay(camera, at))
        .map(({ at, out, flag }) => ({
            at,
            draw: () => {
                const { height: top, radius } = flag === undefined ? WHITE_PEG : POST;
                // A flag is of metal, all of it the one colour (the user, 2026-12-31).
                const colour = flag === undefined ? c.white : (c.bands[flag] ?? c.ink);
                ctx.strokeStyle = colour;
                ctx.lineWidth = wideAt({ ...at, z: top }, 2 * radius, 1.5);
                line({ ...at, z: 0 }, { ...at, z: top });
                if (flag === undefined) {
                    return;
                }
                // Square to the way off the court, it faces the lawn and hangs over none of it.
                const end = { x: at.x + PLATE.width * out.y, y: at.y - PLATE.width * out.x };
                ctx.fillStyle = colour;
                const low = top - PLATE.height;
                trace(
                    [
                        { ...at, z: low },
                        { ...end, z: low },
                        { ...end, z: top },
                        { ...at, z: top },
                    ],
                    false,
                );
                ctx.fill();
            },
        }));
    const colours = [c.striker, c.croqueted, c.third, c.fourth];
    const waiting = offCourt(laid)
        .map((w) => ({ at: { ...waitsAt(w), z: RADIUS }, colour: c.bands[w.ball] ?? c.ink }))
        .filter(({ at }) => !inTheWay(camera, at));
    const balls = [
        ...now.map((at, i) => ({ at, draw: () => ball(at, colours[i] ?? c.ink, i === chosen) })),
        ...waiting.map(({ at, colour }) => ({ at, draw: () => ball(at, colour, false) })),
    ];
    // The furthest first: from above, the balls, under the hoops' crowns.
    const far = ({ at }: { readonly at: CourtPoint }): number => (above ? 0 : seen(camera, { ...at, z: 0 }).z);
    under();
    [...edging, ...balls, ...hoops, pegged].sort((a, b) => far(b) - far(a)).forEach(({ draw }) => draw());
}
