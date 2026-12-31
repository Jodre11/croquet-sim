import { afterEach, describe, expect, it, vi } from "vitest";
import { COURT, GC_FIRST, YARD, type Laid } from "../../src/lab/index";
import { PLATE, WHITE_PEG, markersFor, saveSetFor, savedSetFor, type Marker } from "../../src/viewer/markers";
import { aimCamera, inTheWay, lookingDown, standingBack } from "../../src/viewer/scene";

const { width: EAST, length: NORTH } = COURT.lawn;
const pegs = (markers: readonly Marker[]): Marker[] => markers.filter(({ flag }) => flag === undefined);
/** How far (yd) the pegs on the south and on the west boundary stand from corner I, to the peg's middle. */
const along = (markers: readonly Marker[]): { south: number[]; west: number[] } => {
    const on = (side: (m: Marker) => boolean, key: "x" | "y"): number[] =>
        pegs(markers)
            .filter(side)
            .map(({ at }) => at[key] / YARD)
            .sort((a, b) => a - b);
    return { south: on(({ out }) => out.y === -1, "x"), west: on(({ out }) => out.x === -1, "y") };
};
const near = (yards: readonly number[]) => yards.map((y) => expect.closeTo(y, 6) as number);
const HALF_PEG = WHITE_PEG.radius / YARD;

describe("what stands round the lawn (lawn markers design)", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("has the flags in the corners whatever it is set for, blue, red, black and yellow from the south-west", () => {
        for (const setFor of ["both", "association", "golf"] as const) {
            const flags = markersFor(setFor).filter(({ flag }) => flag !== undefined);
            expect(flags.map(({ flag }) => flag)).toEqual([0, 1, 2, 3]);
            const corners = flags.map(({ at }) => [at.x > EAST / 2 ? 1 : 0, at.y > NORTH / 2 ? 1 : 0]);
            expect(corners).toEqual([
                [0, 0],
                [0, 1],
                [1, 1],
                [1, 0],
            ]);
        }
    });

    it("marks an association lawn's corners, a yard to a peg's further side, and the baulk-lines' ends", () => {
        const { south, west } = along(markersFor("association"));
        expect(south).toEqual(near([1 - HALF_PEG, 14, 27 + HALF_PEG]));
        expect(west).toEqual(near([1 - HALF_PEG, 34 + HALF_PEG]));
        expect(pegs(markersFor("association"))).toHaveLength(10);
    });

    it("marks a golf croquet lawn's four halfway lines at both ends", () => {
        const { south, west } = along(markersFor("golf"));
        expect(south).toEqual(near([10.5, 14, 17.5]));
        expect(west).toEqual(near([17.5]));
        expect(pegs(markersFor("golf"))).toHaveLength(8);
    });

    it("marks a lawn for both with each peg once", () => {
        const both = pegs(markersFor("both"));
        expect(both).toHaveLength(16);
        expect(new Set(both.map(({ at }) => `${at.x.toFixed(3)} ${at.y.toFixed(3)}`)).size).toBe(16);
    });

    it("stands nothing on the court, nor hangs a flag over it", () => {
        const off = (x: number, y: number): boolean => x < 0 || x > EAST || y < 0 || y > NORTH;
        for (const { at, out, flag } of markersFor("both")) {
            expect(off(at.x, at.y)).toBe(true);
            if (flag !== undefined) {
                expect(off(at.x + PLATE.width * out.y, at.y - PLATE.width * out.x)).toBe(true);
            }
        }
    });

    it("takes up what is between the eye and the balls, and nothing else", () => {
        const place = { x: EAST - 0.2, y: 0.3, bearing: (-60 * Math.PI) / 180 };
        const laid: Laid = { place, aim: { type: "single-ball", split: 0 } };
        const yellow = (markersFor("both")[3] as Marker).at;
        expect(inTheWay(aimCamera(laid), yellow)).toBe(true);
        expect(inTheWay(standingBack(aimCamera(laid)), yellow)).toBe(true);
        // From straight above, and with the aim towards it, it is not between them.
        expect(inTheWay(lookingDown(laid, 0), yellow)).toBe(false);
        expect(inTheWay(aimCamera({ ...laid, place: { ...place, bearing: (150 * Math.PI) / 180 } }), yellow)).toBe(
            false,
        );
        // At the start of a golf croquet match it stands beside the player.
        expect(inTheWay(aimCamera({ ...laid, place: GC_FIRST }), yellow)).toBe(false);
    });

    it("is kept between visits, and is for both games where none can be read", () => {
        const kept = new Map<string, string>();
        vi.stubGlobal("localStorage", {
            getItem: (key: string) => kept.get(key) ?? null,
            setItem: (key: string, value: string) => kept.set(key, value),
        });
        expect(savedSetFor()).toBe("both");
        saveSetFor("golf");
        expect(savedSetFor()).toBe("golf");
        const refuse = (): never => {
            throw new Error("refused");
        };
        vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse });
        expect(() => saveSetFor("golf")).not.toThrow();
        expect(savedSetFor()).toBe("both");
    });
});
