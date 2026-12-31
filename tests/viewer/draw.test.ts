import { describe, expect, it } from "vitest";
import type { Frame, FramedPlay } from "../../src/lab/frames";
import { PEG_HEIGHT, drawSideOn, pegParts, type Colours, type SideView } from "../../src/viewer/draw";

/** A 2D context that records its path calls. */
function recorder(): { ctx: CanvasRenderingContext2D; calls: { name: string; args: number[] }[] } {
    const calls: { name: string; args: number[] }[] = [];
    const log =
        (name: string) =>
        (...args: number[]): void => {
            calls.push({ name, args });
        };
    const ctx = {
        fillRect: log("fillRect"),
        beginPath: log("beginPath"),
        moveTo: log("moveTo"),
        lineTo: log("lineTo"),
        arc: log("arc"),
        fill: log("fill"),
        stroke: log("stroke"),
        closePath: log("closePath"),
        fillText: log("fillText"),
        setLineDash: log("setLineDash"),
    } as unknown as CanvasRenderingContext2D;
    return { ctx, calls };
}

const COLOURS: Colours = {
    ink: "#000",
    muted: "#555",
    turf: "#0a0",
    striker: "#00f",
    croqueted: "#f00",
    fourth: "#ff0",
    third: "#111",
    firstHoop: "#00e",
    rover: "#e00",
    bands: ["blue", "red", "black", "yellow"],
    secondBands: ["green", "pink", "brown", "white"],
    white: "white",
    planned: "#888",
    played: "#333",
    flag: "#f80",
    background: "#fff",
    panel: "#fefefe",
    sky: "#def",
    rough: "#474",
    grass: "#585",
    mown: "#696",
    strengths: ["#3f7", "#bd4", "#f90"],
};
const R = 0.046;

function viewOf(spin: number, transform?: SideView["transform"]): SideView {
    const frame = {
        t: 0,
        head: { x: -0.2, z: 0.05, pitch: 0, across: 0, yaw: 0 },
        top: { x: -0.1, z: 0.9 },
        bottom: { x: -0.15, z: 0.5 },
        low: 0.01,
        balls: [{ x: 0, z: R }],
        lawn: [{ along: 0, across: 0 }],
        spin: [spin],
        turf: 0,
        face: 0,
    } as Frame;
    const framed = {
        frames: [frame],
        strokeEnd: 1,
        events: [],
        recontacts: [],
        flags: [],
        impactEnd: 0,
    } as unknown as FramedPlay;
    return {
        path: null,
        framed,
        t: 0,
        balls: [{ x: 0, z: R }],
        radius: R,
        head: { length: 0.23, halfHeight: 0.045, shaft: 0.9 },
        feet: -0.3,
        ...(transform === undefined ? {} : { transform }),
    };
}

/** The ball's arc, and the two diameters drawn after it, as [dx, dy] from the centre. */
function ballLines(calls: { name: string; args: number[] }[]): { centre: number[]; ends: number[][] } {
    const at = calls.findIndex((c) => c.name === "arc" && (c.args[2] ?? 0) > 5);
    const centre = (calls[at] as { args: number[] }).args.slice(0, 2);
    const ends = calls
        .slice(at + 1)
        .filter((c) => c.name === "lineTo")
        .slice(0, 2)
        .map((c) => [(c.args[0] ?? 0) - (centre[0] ?? 0), (c.args[1] ?? 0) - (centre[1] ?? 0)]);
    return { centre, ends };
}

/** The comparison mode plan, task 5: the side-on drawing's fixed transform and the balls' crossed lines. */
describe("drawSideOn", () => {
    it("bands the peg from the top down, white to 6 inches up, its extension above it (Laws 5.1.2 and 5.1.3)", () => {
        const parts = pegParts(0.019, COLOURS);
        const peg = parts.filter((p) => p.top <= PEG_HEIGHT + 1e-9);
        expect(peg.map((p) => p.colour).reverse()).toEqual(["blue", "red", "black", "yellow", "white"]);
        expect(peg[0]?.top).toBeGreaterThanOrEqual(0.152);
        const above = parts.slice(peg.length);
        expect(above.map((p) => p.colour).reverse()).toEqual(["green", "pink", "brown", "white"]);
        expect(above.every((p) => p.radius < 0.01)).toBe(true);
        expect(parts[0]?.foot).toBe(0);
        parts.slice(1).forEach((p, i) => expect(p.foot).toBeCloseTo(parts[i]?.top as number, 9));
        expect(parts.at(-1)?.top).toBeCloseTo(0.61, 2);
    });

    it("draws the origin at the transform's pixel, at its scale", () => {
        const { ctx, calls } = recorder();
        drawSideOn(ctx, 640, 120, viewOf(0, { origin: { x: 0, z: R }, at: [215, 60], scale: 2500 }), COLOURS);
        const ball = calls.find((c) => c.name === "arc" && (c.args[2] ?? 0) > 5) as { args: number[] };
        expect(ball.args[0]).toBeCloseTo(215, 9);
        expect(ball.args[1]).toBeCloseTo(60, 9);
        expect(ball.args[2]).toBeCloseTo(R * 2500, 9);
    });

    it("turns the ball's lines by its spin, forward roll clockwise on screen", () => {
        const still = recorder();
        drawSideOn(still.ctx, 640, 120, viewOf(0, { origin: { x: 0, z: R }, at: [215, 60], scale: 2500 }), COLOURS);
        const quarter = recorder();
        const turned = viewOf(Math.PI / 2, { origin: { x: 0, z: R }, at: [215, 60], scale: 2500 });
        drawSideOn(quarter.ctx, 640, 120, turned, COLOURS);
        const r = R * 2500;
        const [a, b] = [ballLines(still.calls), ballLines(quarter.calls)];
        expect(a.ends[0]?.[0]).toBeCloseTo(r, 9);
        expect(a.ends[0]?.[1]).toBeCloseTo(0, 9);
        // A quarter turn forward: the line's end at the ball's right (along aim) has turned to its bottom (y down).
        expect(b.ends[0]?.[0]).toBeCloseTo(0, 9);
        expect(b.ends[0]?.[1]).toBeCloseTo(r, 9);
    });

    it("fits the canvas without a transform, as before", () => {
        const { ctx, calls } = recorder();
        drawSideOn(ctx, 640, 360, viewOf(0), COLOURS);
        const ball = calls.find((c) => c.name === "arc" && (c.args[2] ?? 0) > 5) as { args: number[] };
        expect(ball.args[0]).toBeGreaterThan(0);
        expect(ball.args[0]).toBeLessThan(640);
    });
});
