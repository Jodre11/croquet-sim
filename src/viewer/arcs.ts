/**
 * How far a ball goes at each strength, for a player about to swing to judge how hard to hit it (the user, 2026-12-31):
 * arcs about the ball, the same in every direction, so that they say nothing of the aim. Not while aiming: how far a
 * strength goes is the shot's, which is not chosen by then.
 */
import { COURT, type CourtPoint, type Laid } from "../lab/index";

const { width: EAST, length: NORTH } = COURT.lawn;

/** The strengths shown. At 2 the ball leaves most of the lawn, so there is one between. */
export const SHOWN = [
    { strength: 1, short: "1" },
    { strength: 1.5, short: "1½" },
    { strength: 2, short: "2" },
] as const;

/**
 * How far (m) a single ball hit in the usual way rolls at each of those, by the lawn's speed (s): the engine's own, kept
 * here for it takes seconds to work out. tests/viewer/arcs.test.ts holds them to it.
 */
export const REACH: Readonly<Record<number, readonly [number, number, number]>> = {
    6: [3.68, 13.82, 19.16],
    10: [7.54, 26.9, 36.38],
    14: [12.69, 43.27, 57.35],
};

export interface Arc {
    readonly says: string;
    readonly short: string;
    /** Which of the strengths' colours it has (Colours.strengths). */
    readonly tint: number;
    /** What of it is on the lawn, each a line of points. */
    readonly runs: readonly (readonly CourtPoint[])[];
    /** Where it may be named, clear of the aim: to its right, then to its left; only where that is on the lawn. */
    readonly labels: readonly CourtPoint[];
}

/** How finely an arc is drawn: this many points all round. */
const POINTS = 720;
/** How far (rad) off the aim it is named. */
const ASIDE = 0.15;

const onLawn = ({ x, y }: CourtPoint): boolean => x >= 0 && x <= EAST && y >= 0 && y <= NORTH;

/** The parts of `ring`, a closed line of points, that are on the lawn. */
function partsOnLawn(ring: readonly CourtPoint[]): CourtPoint[][] {
    const off = ring.findIndex((p) => !onLawn(p));
    if (off < 0) {
        return [[...ring, ring[0] as CourtPoint]];
    }
    // From a point off it, so that no part is cut in two where the ring closes.
    const parts: CourtPoint[][] = [];
    let part: CourtPoint[] = [];
    for (const p of [...ring.slice(off), ...ring.slice(0, off + 1)]) {
        if (onLawn(p)) {
            part.push(p);
        } else if (part.length > 0) {
            parts.push(part);
            part = [];
        }
    }
    return parts.filter(({ length }) => length > 1);
}

/** The arcs for the striker's ball of `laid` on a lawn of speed `lawn` (s): none for a croquet stroke, a rush or a hammer, yet. */
export function arcsOf({ place, aim }: Laid, lawn: number): Arc[] {
    const reach = REACH[lawn];
    if (reach === undefined || aim.type !== "single-ball" || aim.rush !== undefined || aim.away === true) {
        return [];
    }
    return SHOWN.flatMap(({ short }, i) => {
        const far = reach[i] as number;
        const at = (bearing: number): CourtPoint => ({
            x: place.x + far * Math.sin(bearing),
            y: place.y + far * Math.cos(bearing),
        });
        const runs = partsOnLawn(Array.from({ length: POINTS }, (_, k) => at((2 * Math.PI * k) / POINTS)));
        const labels = [ASIDE, -ASIDE].map((by) => at(place.bearing + by)).filter(onLawn);
        return runs.length === 0 ? [] : [{ says: `Strength ${short}`, short, tint: i, runs, labels }];
    });
}

/** The widths (px) an arc is drawn in, one over another, each this faint: diffuse, with no edge to be seen. */
export const SOFT = [22, 18, 14, 10, 6] as const;
export const FAINT = 0.075;
