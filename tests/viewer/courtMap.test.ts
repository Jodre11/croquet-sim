import { describe, expect, it } from "vitest";
import {
    COURT,
    EAST_SPAN,
    MATCH_START,
    START,
    TOUCHING,
    ballsAt,
    fromAim,
    goneRound,
    joinedIn,
    liesOf,
    targetAt,
    type Laid,
} from "../../src/lab/index";
import type { FramedPlay } from "../../src/lab/frames";
import type { Colours } from "../../src/viewer/draw";
import { markersFor } from "../../src/viewer/markers";
import {
    bearingText,
    dragged,
    drawCourt,
    fitBalls,
    fitCourt,
    fromCanvas,
    heldAt,
    onAim,
    pointerOf,
    pressAt,
    spread,
    toCanvas,
    type CourtView,
} from "../../src/viewer/courtMap";

const DEG = Math.PI / 180;
const SINGLE: Laid = { place: START, aim: { type: "single-ball", split: 0 } };
const PAIRED: Laid = { place: START, aim: { type: "drive", split: 0 } };
const FIT = fitCourt(900, 640, true);
/** The canvas point of the court's (`x`, `y`). */
const px = (x: number, y: number): [number, number] => [FIT.left + x * FIT.scale, FIT.base - y * FIT.scale];

const COLOURS = {
    ink: "ink",
    muted: "muted",
    turf: "turf",
    striker: "blue",
    croqueted: "red",
    third: "black",
    fourth: "yellow",
    firstHoop: "first hoop",
    rover: "rover",
    background: "white",
    bands: ["blue flag", "red flag", "black flag", "yellow flag"],
} as unknown as Colours;

interface Drawn {
    readonly how: "ball" | "ring" | "line" | "text" | "square";
    readonly colour: string;
    readonly x: number;
    readonly y: number;
}

/** What is drawn for `view`: circles and squares by their centre, lines by their middle, and text. */
function drawnFor(view: CourtView): Drawn[] {
    const drawn: Drawn[] = [];
    let ends: [number, number][] = [];
    let last = { x: 0, y: 0 };
    let arc = false;
    const nothing = (): void => undefined;
    const ctx = {
        fillStyle: "",
        strokeStyle: "",
        fillRect: (x: number, y: number, w: number, h: number) =>
            drawn.push({ how: "square", colour: ctx.fillStyle, x: x + w / 2, y: y + h / 2 }),
        fillText: (_: string, x: number, y: number) => drawn.push({ how: "text", colour: ctx.fillStyle, x, y }),
        setLineDash: nothing,
        moveTo: (x: number, y: number) => (ends = [[x, y]]),
        lineTo: (x: number, y: number) => ends.push([x, y]),
        measureText: () => ({ width: 30 }),
        beginPath: () => (arc = false),
        arc: (x: number, y: number) => {
            arc = true;
            last = { x, y };
        },
        fill: () => arc && drawn.push({ how: "ball", colour: ctx.fillStyle, ...last }),
        stroke: () => {
            const [[ax, ay], [bx, by]] = [ends[0] ?? [0, 0], ends.at(-1) ?? [0, 0]];
            const middle = { x: (ax + bx) / 2, y: (ay + by) / 2 };
            drawn.push({ how: arc ? "ring" : "line", colour: ctx.strokeStyle, ...(arc ? last : middle) });
        },
    };
    drawCourt(ctx as unknown as CanvasRenderingContext2D, 900, 640, view, COLOURS);
    return drawn;
}

/** The filled and the ringed circles drawn for `view`. */
const circles = (view: CourtView): Drawn[] => drawnFor(view).filter(({ how }) => how === "ball" || how === "ring");

describe("the court map", () => {
    it("keeps the whole court on the canvas, north up, whatever its shape", () => {
        for (const [w, h] of [
            [900, 640],
            [172, 211],
            [343, 420],
        ] as const) {
            for (const large of [true, false]) {
                const fit = fitCourt(w, h, large);
                const [sw, ne] = [fromCanvas(fit, 0, h), fromCanvas(fit, w, 0)];
                expect(sw.x).toBeLessThan(-1);
                expect(sw.y).toBeLessThan(-1);
                expect(ne.x).toBeGreaterThan(COURT.lawn.width + 1);
                expect(ne.y).toBeGreaterThan(COURT.lawn.length + 1);
            }
        }
    });

    it("shows a game's pegs to the right of the hoop won, in the order they were won, and its score off the court", () => {
        const view: CourtView = { laid: SINGLE, framed: null, t: 0, large: true };
        const hoop = COURT.hoops.find(({ id }) => id === "3") as (typeof COURT.hoops)[number];
        const [x, y] = toCanvas(FIT, hoop.centre);
        const flagged = (markers: CourtView["markers"]): Drawn[] =>
            drawnFor({ ...view, markers }).filter(({ colour }) => colour.endsWith(" flag"));
        const pegs = flagged([{ hoop: "3", won: [1, 0, 1] }]);
        expect(pegs.map(({ colour }) => colour)).toEqual(["red flag", "blue flag", "red flag"]);
        // No ball's shape.
        expect(pegs.every((peg) => peg.how === "square" && Math.abs(peg.y - y) < 1e-9)).toBe(true);
        const across = pegs.map((peg) => peg.x - x);
        expect(across[0]).toBeGreaterThan(0);
        expect(across).toEqual([...across].sort((a, b) => a - b));
        expect(fromCanvas(FIT, across[2] === undefined ? 0 : x + across[2], y).x).toBeLessThan(COURT.lawn.width);
        const score = flagged([{ score: [2, 1] }]);
        expect(score.map(({ colour }) => colour)).toEqual(["blue flag", "black flag", "red flag", "yellow flag"]);
        expect(score.every((dot) => fromCanvas(FIT, dot.x, dot.y).x > COURT.lawn.width)).toBe(true);
    });

    it("marks the hoop that is next to its left, with an arrow the way it is run", () => {
        const view: CourtView = { laid: SINGLE, framed: null, t: 0, large: true };
        const [x, y] = toCanvas(FIT, (COURT.hoops.find(({ id }) => id === "3") as (typeof COURT.hoops)[number]).centre);
        const shaft = (way: 1 | -1): Drawn => {
            const bare = drawnFor(view);
            const more = drawnFor({ ...view, markers: [{ next: "3", way }] });
            return more.find((d) => !bare.some((b) => b.how === d.how && b.x === d.x && b.y === d.y)) as Drawn;
        };
        // Its tail, which comes first, is to the south of the hoop when it is run to the north.
        expect(shaft(1).y).toBeGreaterThan(y);
        expect(shaft(-1).y).toBeLessThan(y);
        expect(shaft(1).x).toBeLessThan(x);
    });

    it("shows the flags and pegs round the lawn, all of them off the court", () => {
        const view: CourtView = { laid: SINGLE, framed: null, t: 0, large: true };
        const off = ({ x, y }: Drawn): boolean => {
            const at = fromCanvas(FIT, x, y);
            return at.x < 0 || at.y < 0 || at.x > COURT.lawn.width || at.y > COURT.lawn.length;
        };
        const round = (markers: CourtView["markers"]): Drawn[] =>
            drawnFor({ ...view, markers }).filter((d) => d.colour.endsWith(" flag") || (d.colour === "ink" && off(d)));
        expect(round(undefined)).toEqual([]);
        const both = round(markersFor("both"));
        expect(both.every(off)).toBe(true);
        expect(both.filter(({ how }) => how === "line")).toHaveLength(16);
        const flags = both.filter(({ how }) => how === "square");
        expect(flags.map(({ colour }) => colour)).toEqual(["blue flag", "red flag", "black flag", "yellow flag"]);
        // Blue to the south-west, and yellow to the south-east.
        const [blue, , , yellow] = flags as [Drawn, Drawn, Drawn, Drawn];
        expect(blue.x).toBeLessThan(yellow.x);
        expect(blue.y).toBeCloseTo(yellow.y, 6);
        expect(blue.y).toBeGreaterThan(FIT.base);
    });

    it("moves the ball where it is dragged, and never off the court", () => {
        expect(heldAt(FIT, [[START]], ...px(START.x + 0.2, START.y))).toBe(0);
        // Once it has rolled, where it is too.
        expect(heldAt(FIT, [[START], [{ x: 20, y: 25 }]], ...px(20, 25.1))).toBe(0);
        const moved = dragged(FIT, SINGLE, 0, ...px(3, 20)).place;
        expect(moved.x).toBeCloseTo(3, 9);
        expect(moved.y).toBeCloseTo(20, 9);
        expect(moved.bearing).toBe(START.bearing);
        expect(dragged(FIT, SINGLE, 0, -500, 300).place.x).toBe(EAST_SPAN.least);
    });

    it("takes hold of the aim by its line, as far as the boundary, and leaves the rest of the lawn", () => {
        const place = { x: 9, y: 12, bearing: 90 * DEG };
        for (const [x, y, on] of [
            [15, 12, true],
            [25, 12.5, true],
            [15, 15, false],
            [4, 12, false],
        ] as const) {
            expect(onAim(FIT, place, ...px(x, y))).toBe(on);
        }
    });

    it("does with a press what the map is for: a ball, the aim's line, a look, or nothing", () => {
        const laid: Laid = { ...SINGLE, place: { x: 5, y: 5, bearing: 0 }, others: [{ x: 20, y: 25 }] };
        const press = (x: number, y: number, how: Parameters<typeof pressAt>[5]) =>
            pressAt(FIT, laid.place, [liesOf(laid)], ...px(x, y), how);
        const over = { moves: true, looks: true, chosen: 1 };
        expect(press(5, 5, over)).toBe(0);
        expect(press(20, 25, over)).toBe(1);
        expect(press(5, 20, over)).toBe("aim");
        expect(press(12, 12, over)).toBe("look");
        // Not to be looked over: what is chosen, or else the aim.
        expect(press(12, 12, { ...over, looks: false })).toBe(1);
        expect(press(12, 12, { moves: true, looks: false })).toBe("aim");
        // Only to be looked at, a ball is lawn like any other.
        expect(press(5, 5, { ...over, moves: false })).toBe("look");
        expect(press(5, 5, { moves: false, looks: false })).toBeNull();
    });

    it("points as a press does", () => {
        expect(pointerOf(null, false, true, 0)).toBeUndefined();
        expect(pointerOf("look", false, true, 0)).toMatch(/^url\("data:image\/svg\+xml,[^"]+"\) 16 16, zoom-in$/);
        expect(pointerOf(0, false, true, 0)).toBe("grab");
        expect(pointerOf(0, true, true, 0)).toBe("grabbing");
        expect(pointerOf("aim", false, false, 0)).toBe("crosshair");
        // To either side of the line, whichever way it runs.
        const across = [0, 45, 90, 135, 180, 225, 270, 315, 360, -45].map((b) =>
            pointerOf("aim", false, true, b * DEG),
        );
        const [ew, nwse, ns, nesw] = ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"];
        expect(across).toEqual([ew, nwse, ns, nesw, ew, nwse, ns, nesw, ew, nesw]);
    });

    it("joins a ball to one it is drawn all but touching, however small the balls are drawn", () => {
        const laid: Laid = { ...SINGLE, others: [{ x: 5, y: 20 }] };
        for (const fit of [FIT, fitCourt(250, 340, true), { scale: 1000, left: -4500, base: 20500 }]) {
            const [x, y] = toCanvas(fit, { x: 5, y: 20 });
            const drawn = Math.max(4, COURT.ball.radius * fit.scale);
            expect(joinedIn(dragged(fit, laid, 0, x + 2 * drawn + 3, y))).toBe(2);
            expect(joinedIn(dragged(fit, laid, 0, x + 2 * drawn + 60, y))).toBe(1);
        }
        // A third to a pair, on every side of either ball as it is drawn.
        const pair: Laid = { ...PAIRED, others: [{ x: 20, y: 25 }] };
        const lies = spread(
            liesOf(pair)
                .slice(0, 2)
                .map((p) => toCanvas(FIT, p)),
            4,
            1,
        );
        for (const [x, y] of lies) {
            for (let way = 0; way < 360; way += 30) {
                const [east, south] = [10 * Math.cos(way * DEG), 10 * Math.sin(way * DEG)];
                expect(joinedIn(dragged(FIT, pair, 2, x + east, y + south))).toBe(3);
            }
        }
    });

    it("takes hold of the nearer of two balls that touch", () => {
        const lies = [
            { x: 10, y: 10 },
            { x: 10.09, y: 10 },
        ];
        const [x, y] = px(10, 10);
        // The croqueted ball is drawn where it lies, and the striker's clear of it.
        expect(heldAt(FIT, [lies], x - 6, y)).toBe(0);
        expect(heldAt(FIT, [lies], x + 1, y)).toBe(1);
    });

    it("closes up on the balls, the croqueted ball in the middle and the others to be picked up finely", () => {
        const pair: Laid = { place: { x: 9, y: 12, bearing: 1 }, aim: { type: "drive", split: 0.4 } };
        const cannon: Laid = { ...pair, aim: { ...pair.aim, third: { apart: TOUCHING, turn: -1.5 } } };
        const rush: Laid = { ...pair, aim: { type: "single-ball", split: 0, rush: { ahead: 0.61, cut: 0 } } };
        const roquet: Laid = { ...rush, aim: { ...rush.aim, rush: { ahead: 5, cut: 0 } } };
        for (const [laid, shown] of [
            [SINGLE, 1],
            [pair, 2],
            [cannon, 3],
            [rush, 2],
            [roquet, 1],
        ] as const) {
            const fit = fitBalls(300, 340, laid);
            const seen = liesOf(laid).map((p) => [fit.left + p.x * fit.scale, fit.base - p.y * fit.scale] as const);
            const middle = seen[laid.aim.type === "single-ball" ? 0 : 1];
            expect(middle?.[0]).toBeCloseTo(150, 6);
            expect(middle?.[1]).toBeCloseTo(170, 6);
            seen.forEach(([x, y], i) => {
                const inView = x > 0 && x < 300 && y > 0 && y < 340;
                expect(inView).toBe(i < shown);
                expect(heldAt(fit, [liesOf(laid)], x + 5, y)).toBe(i);
            });
        }
        // The croqueted ball keeps its place as the striker's goes round it.
        const [a, b] = [pair, goneRound(pair, 1)].map((laid) => fitBalls(300, 340, laid));
        expect(b?.left).toBeCloseTo(a?.left ?? NaN, 6);
        expect(b?.scale).toBeCloseTo(a?.scale ?? NaN, 6);
    });

    it("aims where it is pressed, and dead centre at a hoop pressed near", () => {
        const [x, y] = px(START.x + 5, START.y + 5);
        expect(heldAt(FIT, [[START]], x, y)).toBe("aim");
        expect(dragged(FIT, SINGLE, "aim", x, y).place.bearing).toBeCloseTo(45 * DEG, 9);
        expect(dragged(FIT, SINGLE, "aim", ...px(START.x - 5, START.y)).place.bearing).toBeCloseTo(270 * DEG, 9);
        const [hx, hy] = px(12.8016, 9.6012);
        const at = dragged(FIT, SINGLE, "aim", hx + 5, hy - 4).place;
        expect(targetAt(at)?.id).toBe("5");
        expect(targetAt(at)?.goal.across).toBeCloseTo(0, 9);
        // Pressed on the ball itself, the aim stays.
        expect(dragged(FIT, SINGLE, "aim", ...px(START.x, START.y))).toBe(SINGLE);
    });

    it("says the aim as a compass bearing", () => {
        expect([0, 44, 181, 270, 359.9].map((d) => bearingText(d * DEG))).toEqual([
            "0°, north",
            "44°, north-east",
            "181°, south",
            "270°, west",
            "0°, north",
        ]);
    });

    it("shows touching balls as touching, though drawn larger than they are", () => {
        const [a, b, c] = spread(
            [
                [100, 100],
                [100, 98],
                [98, 98],
            ],
            4,
        ) as [[number, number], [number, number], [number, number]];
        expect(a).toEqual([100, 100]);
        expect(b).toEqual([100, 92]);
        expect(Math.hypot(c[0] - b[0], c[1] - b[1])).toBeCloseTo(8, 9);
        const pair = [
            [100, 100],
            [100, 98],
        ] as const;
        expect(spread(pair, 4, 1)).toEqual([
            [100, 106],
            [100, 98],
        ]);
        expect(
            spread(
                [
                    [0, 0],
                    [50, 0],
                ],
                4,
            )[1],
        ).toEqual([50, 0]);
    });

    it("marks hoop 1 blue and rover red, and writes nothing on the court", () => {
        const view = { laid: SINGLE, framed: null, t: 0 };
        for (const large of [true, false]) {
            const drawn = drawnFor({ ...view, large });
            const [first, rover] = ["first hoop", "rover"].map((colour) => drawn.filter((d) => d.colour === colour));
            expect(first).toHaveLength(1);
            expect(rover).toHaveLength(1);
            expect(drawn.filter((d) => d.how === "text")).toHaveLength(0);
            if (large) {
                const [x1, y1] = px(6.4008, 6.4008);
                // Rover is run southwards through the hoop south of the peg.
                const [xr, yr] = px(12.8016, 9.6012);
                expect(first?.[0]?.x).toBeCloseTo(x1, 6);
                expect(first?.[0]?.y).toBeCloseTo(y1, 6);
                expect(rover?.[0]?.x).toBeCloseTo(xr, 6);
                expect(rover?.[0]?.y).toBeCloseTo(yr, 6);
            }
        }
    });

    it("shows all four balls, each in its colour, wherever they are in the play", () => {
        const laid: Laid = { ...SINGLE, others: MATCH_START.slice(1) };
        const balls = (view: Pick<CourtView, "framed" | "t">): Drawn[] =>
            circles({ laid, large: true, ...view }).filter((d) => d.how === "ball");
        const lying = MATCH_START.slice(1).map((p) => fromAim(START, p));
        const hit = fromAim(START, { x: 20, y: 20 });
        const framed = {
            frames: [
                { t: 0, lawn: ballsAt(laid.aim), others: lying },
                { t: 1, lawn: ballsAt(laid.aim), others: [hit, ...lying.slice(1)] },
            ],
            finish: 1,
            court: null,
        } as unknown as FramedPlay;
        for (const view of [
            { framed: null, t: 0 },
            { framed, t: 0 },
        ]) {
            liesOf(laid).forEach((lie, i) => {
                const [x, y] = px(lie.x, lie.y);
                const drawn = balls(view).filter((b) => Math.hypot(b.x - x, b.y - y) < 1e-6);
                expect(drawn.map((b) => b.colour)).toEqual([["blue", "red", "black", "yellow"][i]]);
                expect(heldAt(FIT, [liesOf(laid)], x, y)).toBe(i);
            });
        }
        const [x, y] = px(20, 20);
        const red = balls({ framed, t: 1 }).find((b) => b.colour === "red");
        expect(red?.x).toBeCloseTo(x, 6);
        expect(red?.y).toBeCloseTo(y, 6);
    });

    it("draws the balls where they lie from the aim, and rings where one is brought in", () => {
        const place = { x: 20, y: 10, bearing: 90 * DEG };
        const cut = 30 * DEG;
        const laid: Laid = { place, aim: { type: "single-ball", split: 0, rush: { ahead: 3, cut } } };
        const before = circles({ laid, framed: null, t: 0, large: true });
        const red = before.find((b) => b.colour === "red");
        // Aimed east, left is north.
        const [x, y] = px(23, 10 + COURT.ball.radius);
        expect(red?.x).toBeCloseTo(x, 6);
        expect(red?.y).toBeCloseTo(y, 6);
        const off = fromAim(place, { x: 26.6, y: 10 });
        const framed = {
            frames: [
                { t: 0, lawn: ballsAt(laid.aim) },
                { t: 2, lawn: [off, ballsAt(laid.aim)[1]] },
            ],
            finish: 2,
            court: [{ deeds: [], left: null, placed: { x: 24, y: 10 } }, null],
        } as unknown as FramedPlay;
        const rings = (t: number) => circles({ laid, framed, t, large: false }).filter((b) => b.how === "ring");
        expect(rings(1)).toHaveLength(0);
        expect(rings(2)).toHaveLength(1);
        expect(rings(2)[0]?.colour).toBe("blue");
    });

    it("has a ball that waits off the lawn outside it, and one gone off brought in as golf croquet has it", () => {
        const waiting = [
            { ball: 0, corner: false, x: 5, y: 5 },
            { ball: 3, corner: false, x: 0.05, y: 20 },
        ];
        const laid: Laid = { ...SINGLE, others: [], order: [0], waiting };
        // All but the peg.
        const all = circles({ laid, framed: null, t: 0, large: true }).filter(({ colour }) => colour !== "ink");
        expect(all.map(({ colour }) => colour).sort()).toEqual(["blue", "yellow flag"]);
        const yellow = all.find(({ colour }) => colour === "yellow flag") as Drawn;
        expect(yellow.x).toBeLessThan(px(0, 20)[0]);
        expect(yellow.y).toBeCloseTo(px(0, 20)[1], 6);
        const framed = {
            frames: [{ t: 0, lawn: ballsAt(laid.aim) }],
            finish: 0,
            court: [{ deeds: [], left: { x: 12, y: 0, at: 1, side: "south" }, placed: { x: 12, y: 0.9 } }],
        } as unknown as FramedPlay;
        const ring = (code: "association" | "golf") =>
            circles({ laid, framed, t: 1, large: false, code }).find((b) => b.how === "ring")?.y ?? NaN;
        expect(ring("golf")).toBeGreaterThan(ring("association"));
    });
});
