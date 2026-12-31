/**
 * What stands round the court's edge (docs/superpowers/specs/2026-12-31-lawn-markers-design.md): the corner flags, and
 * the white pegs that mark an association lawn's corners and baulk-lines and a golf croquet lawn's halfway lines. None
 * is on the court, so no ball in play meets one: they are only drawn.
 */
import { COURT, YARD, type CourtPoint } from "../lab/index";
import { keep, saved } from "./kept";

/** The games a lawn may be set for. */
export const SET_FOR = {
    both: { name: "Both games" },
    association: { name: "Association croquet" },
    golf: { name: "Golf croquet" },
} as const;
export type SetFor = keyof typeof SET_FOR;

const KEY = "croquet-sim.lawn-set-for";

/** What the lawn was last set for on this device; both games, where nothing was. */
export const savedSetFor = (): SetFor => saved(KEY, SET_FOR, "both");
export const saveSetFor = (setFor: SetFor): void => keep(KEY, setFor);

/** A flag or a peg: where the middle of its foot is, and the way straight off the court from there. */
export interface Marker {
    readonly at: CourtPoint;
    readonly out: CourtPoint;
    /** Which of the first colours a flag has, in their order; absent, it is a white peg. */
    readonly flag?: number;
}

/** A flag's post (m), 12 inches high (AC Glossary, "Corner flags"; GC Rule 4.2.4): how thick is by eye. */
export const POST = { height: 0.3048, radius: 0.005 } as const;
/** The metal flag on it (m), by eye. */
export const PLATE = { width: 0.18, height: 0.12 } as const;
/**
 * A white peg (m), 3 inches high and ¾ inch thick (AC Glossary, "Corner pegs"). The halfway lines' are to be seen across
 * the court, with no size given (GC Rule 4.2.5): they are drawn the same.
 */
export const WHITE_PEG = { height: 0.0762, radius: 0.009525 } as const;

const { width: EAST, length: NORTH } = COURT.lawn;
const DIAGONAL = Math.SQRT1_2;

/** Corners I to IV, from the south-west clockwise: blue, red, black and yellow (AC Law 6.2, GC Rule 4.2.4). */
const FLAGS: readonly Marker[] = [
    [0, 0],
    [0, 1],
    [1, 1],
    [1, 0],
].map(([east, north], flag) => {
    const out = { x: east === 1 ? DIAGONAL : -DIAGONAL, y: north === 1 ? DIAGONAL : -DIAGONAL };
    // The post touches the corner from outside.
    const at = { x: east === 1 ? EAST : 0, y: north === 1 ? NORTH : 0 };
    return { at: { x: at.x + POST.radius * out.x, y: at.y + POST.radius * out.y }, out, flag };
});

/** The white pegs that touch the south and north boundaries from outside, `east` (m) along them. */
const southNorth = (east: number): Marker[] => [
    { at: { x: east, y: -WHITE_PEG.radius }, out: { x: 0, y: -1 } },
    { at: { x: east, y: NORTH + WHITE_PEG.radius }, out: { x: 0, y: 1 } },
];
/** The same for the west and east boundaries, `north` (m) along them. */
const westEast = (north: number): Marker[] => [
    { at: { x: -WHITE_PEG.radius, y: north }, out: { x: -1, y: 0 } },
    { at: { x: EAST + WHITE_PEG.radius, y: north }, out: { x: 1, y: 0 } },
];

/** How far (m) from a corner a corner peg's middle is: its further side is a yard from it (AC Law 6.3). */
const CORNER = YARD - WHITE_PEG.radius;
const CORNER_PEGS: readonly Marker[] = [
    ...southNorth(CORNER),
    ...southNorth(EAST - CORNER),
    ...westEast(CORNER),
    ...westEast(NORTH - CORNER),
];

const { x: MIDDLE, y: ACROSS } = COURT.peg.centre;
/** How far (m) the outer hoops stand to either side of the middle of the court. */
const OUTER = Math.max(...COURT.hoops.map(({ centre }) => Math.abs(centre.x - MIDDLE)));
/** On the line through hoops 5 and 6: where a baulk-line ends (AC Glossary), and a halfway line (GC Rule 8.1.2). */
const MIDDLE_PEGS = southNorth(MIDDLE);
/** The other halfway lines' ends: midway from there to the outer hoops, and across the court through the peg. */
const HALFWAY_PEGS: readonly Marker[] = [
    ...southNorth(MIDDLE - OUTER / 2),
    ...southNorth(MIDDLE + OUTER / 2),
    ...westEast(ACROSS),
];

/** What stands round a lawn set for `setFor`. A baulk-line's other end is level with a corner peg. */
export const markersFor = (setFor: SetFor): readonly Marker[] => [
    ...FLAGS,
    ...MIDDLE_PEGS,
    ...(setFor === "golf" ? [] : CORNER_PEGS),
    ...(setFor === "association" ? [] : HALFWAY_PEGS),
];
