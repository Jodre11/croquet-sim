import { describe, expect, it } from "vitest";
import {
    COURT,
    CROWN,
    START,
    aimedAt,
    goneRound,
    liesOf,
    onCourt,
    type CourtPoint,
    type Laid,
} from "../../src/lab/index";
import { PEG_HEIGHT, type Colours } from "../../src/viewer/draw";
import {
    aimCamera,
    arrowheadCamera,
    ballAt,
    ballSeen,
    between,
    drawScene,
    heldIn,
    lookingAhead,
    project,
    reachIn,
    swept,
    turnBy,
    type Camera,
} from "../../src/viewer/scene";

const DEG = Math.PI / 180;
const [W, H] = [640, 320];
const PAIR: Laid = { place: { x: 9, y: 12, bearing: 40 * DEG }, aim: { type: "drive", split: 20 * DEG } };
const SINGLE: Laid = { place: PAIR.place, aim: { type: "single-ball", split: 0 } };
const seenAt = (camera: Camera, p: CourtPoint): [number, number] => ballSeen(camera, W, H, p) as [number, number];

describe("the views of the balls", () => {
    it("looks down the aim, with the ball low in the middle and the line above it", () => {
        const camera = aimCamera(PAIR);
        const [x, y] = seenAt(camera, PAIR.place);
        expect(x).toBeCloseTo(W / 2, 6);
        expect(y).toBeGreaterThan(H * 0.6);
        expect(y).toBeLessThan(H);
        for (const along of [1, 5, 20]) {
            const [ax, ay] = project(camera, W, H, { ...onCourt(PAIR.place, { along, across: 0 }), z: 0 }) as [
                number,
                number,
            ];
            expect(ax).toBeCloseTo(W / 2, 6);
            expect(ay).toBeLessThan(y);
            expect(ay).toBeGreaterThan(0);
        }
        // The croqueted ball, left of the aim, is seen left of the striker's.
        const [, croqueted] = liesOf(PAIR) as [CourtPoint, CourtPoint];
        expect(seenAt(camera, croqueted)[0]).toBeLessThan(x);
    });

    it("looks square across touching balls, side by side, to the side the aim is", () => {
        expect(arrowheadCamera(SINGLE)).toBeNull();
        for (const [bearing, side] of [
            [40, 1],
            [0, -1],
        ] as const) {
            const laid = aimedAt(PAIR, bearing * DEG);
            const camera = arrowheadCamera(laid) as Camera;
            const [a, b] = liesOf(laid).map((p) => seenAt(camera, p)) as [[number, number], [number, number]];
            expect(a[1]).toBeCloseTo(b[1], 6);
            expect(a[0] + b[0]).toBeCloseTo(W, 6);
            // Looking right of the line, the croqueted ball, on along it, is on the left.
            expect(Math.sign(a[0] - b[0])).toBe(side);
        }
    });

    it("shows the peg and the hoops whole from the yard-line, their tops against the grass and not the sky", () => {
        const horizon = 0.5 - 1.1 * Math.tan(15 * DEG);
        // From the west yard-line looking east, and from the south looking north.
        for (const [place, looks] of [
            [{ x: 1, y: COURT.peg.centre.y, bearing: 0 }, 90],
            [{ x: COURT.peg.centre.x, y: 1, bearing: 270 * DEG }, 0],
        ] as const) {
            const camera = arrowheadCamera({ place, aim: { type: "drive", split: 0 } }) as Camera;
            expect(Math.cos(camera.bearing - looks * DEG)).toBeCloseTo(1, 6);
            const tops = [
                { ...COURT.peg.centre, z: PEG_HEIGHT },
                ...COURT.hoops.map(({ centre }) => ({ ...centre, z: CROWN })),
            ];
            for (const top of tops) {
                const [, y] = project(camera, W, H, top) as [number, number];
                expect(y).toBeGreaterThan(horizon * H);
                expect(y).toBeLessThan(H);
            }
        }
    });

    it("looks ahead to a target a little larger, the balls at the feet out of view (the user, 2026-12-30)", () => {
        for (const camera of [aimCamera(PAIR), arrowheadCamera(PAIR) as Camera]) {
            const ahead = lookingAhead(camera);
            for (const lie of liesOf(PAIR)) {
                const top = project(ahead, W, H, { ...lie, z: 2 * COURT.ball.radius }) as [number, number];
                const was = project(camera, W, H, { ...lie, z: 0 }) as [number, number];
                expect(was[1]).toBeLessThan(H);
                expect(top[1]).toBeGreaterThan(H);
            }
            const way = { x: Math.sin(camera.bearing), y: Math.cos(camera.bearing) };
            const far = (along: number, z: number, from: Camera): [number, number] =>
                project(from, W, H, { x: camera.at.x + along * way.x, y: camera.at.y + along * way.y, z }) as [
                    number,
                    number,
                ];
            const tall = (from: Camera): number => far(20, 0, from)[1] - far(20, CROWN, from)[1];
            expect(tall(ahead) / tall(camera)).toBeGreaterThan(1.5);
            expect(tall(ahead) / tall(camera)).toBeLessThan(1.7);
            expect(far(1e7, 0, ahead)[1]).toBeCloseTo(far(1e7, 0, camera)[1], 3);
            expect(far(20, 0, ahead)[0]).toBeCloseTo(W / 2, 6);
        }
    });

    it("finds a ball on the lawn from where it is seen", () => {
        for (const camera of [aimCamera(PAIR), lookingAhead(aimCamera(PAIR))]) {
            for (const p of [PAIR.place, { x: 10, y: 15 }, { x: 9.3, y: 12.1 }]) {
                const at = ballAt(camera, W, H, ...seenAt(camera, p)) as CourtPoint;
                expect(at.x).toBeCloseTo(p.x, 9);
                expect(at.y).toBeCloseTo(p.y, 9);
            }
        }
        const camera = aimCamera(PAIR);
        expect(ballAt(camera, W, H, W / 2, 0)).toBeNull();
    });

    it("joins a ball to one it is seen touching, however far behind it that lies", () => {
        const camera = aimCamera(SINGLE);
        for (const along of [1, 3, 8]) {
            const other = onCourt(SINGLE.place, { along, across: 0 });
            const laid: Laid = { ...SINGLE, others: [other] };
            const [x, y] = seenAt(camera, other);
            const size = y - (project(camera, W, H, { ...other, z: 2 * COURT.ball.radius }) as [number, number])[1];
            const reach = (below: number): number => {
                const to = ballAt(camera, W, H, x, y + below) as CourtPoint;
                return reachIn(camera, W, H, laid, 0, to) - Math.hypot(to.x - other.x, to.y - other.y);
            };
            expect(reach(1.9 * size)).toBeGreaterThanOrEqual(0);
            expect(reach(2.5 * size + 8)).toBeLessThan(0);
        }
    });

    it("goes round with the striker's ball in the arrowhead, both balls keeping their places in it", () => {
        const before = arrowheadCamera(PAIR) as Camera;
        const round = goneRound(PAIR, 50 * DEG);
        const after = arrowheadCamera(round) as Camera;
        expect(Math.abs(after.bearing - before.bearing)).toBeCloseTo(50 * DEG, 9);
        liesOf(round).forEach((p, i) => {
            const [x, y] = seenAt(before, liesOf(PAIR)[i] as CourtPoint);
            expect(seenAt(after, p)[0]).toBeCloseTo(x, 6);
            expect(seenAt(after, p)[1]).toBeCloseTo(y, 6);
        });
    });

    it("takes hold of the ball pressed, or of the aim", () => {
        const camera = arrowheadCamera(PAIR) as Camera;
        liesOf(PAIR).forEach((p, i) => expect(heldIn(camera, W, H, PAIR, ...seenAt(camera, p))).toBe(i));
        expect(heldIn(camera, W, H, PAIR, 5, H - 5)).toBe("aim");
    });

    it("keeps the lawn under the finger as the view turns", () => {
        const p = onCourt(SINGLE.place, { along: 20, across: 0 });
        for (const seen of [(camera: Camera) => camera, lookingAhead]) {
            const { zoom } = seen(aimCamera(SINGLE));
            const turned = swept(SINGLE, "aim", 30, H, true, zoom);
            expect(turned.place.bearing).toBeLessThan(SINGLE.place.bearing);
            const [x] = seenAt(seen(aimCamera(turned)), p);
            expect(x - W / 2).toBeGreaterThan(27);
            expect(x - W / 2).toBeLessThan(33);
        }
    });

    it("sweeps the aim across either view of a pair, the balls lying still, and the aim's line following the finger", () => {
        const camera = arrowheadCamera(PAIR) as Camera;
        const on = swept(PAIR, "aim", 30, H, false);
        expect(on.place.bearing - PAIR.place.bearing).toBeCloseTo(-turnBy(30, H), 9);
        liesOf(on).forEach((p, i) => {
            const was = liesOf(PAIR)[i] as CourtPoint;
            expect(Math.hypot(p.x - was.x, p.y - was.y)).toBeLessThan(0.005);
        });
        const endOf = (laid: Laid): number => seenAt(camera, onCourt(laid.place, { along: 0.2, across: 0 }))[0];
        expect(endOf(on)).toBeGreaterThan(endOf(PAIR));
        // Down the aim it is the lawn that follows, and the aim turns the other way.
        const down = swept(PAIR, "aim", 30, H, true);
        expect(down.place.bearing - PAIR.place.bearing).toBeCloseTo(turnBy(30, H), 9);
    });

    it("sweeps the striker's ball round the croqueted, its aim with it", () => {
        const round = swept(PAIR, 0, 30, H, false);
        expect(round.aim.split).toBe(PAIR.aim.split);
        expect(round.place.bearing - PAIR.place.bearing).toBeCloseTo(turnBy(30, H), 9);
        const [was, is] = [liesOf(PAIR)[1], liesOf(round)[1]] as [CourtPoint, CourtPoint];
        expect(Math.hypot(is.x - was.x, is.y - was.y)).toBeLessThan(1e-9);
    });

    it("moves from one view to another the shorter way round", () => {
        const at = (bearing: number): Camera => ({ at: { x: 1, y: 1 }, bearing: bearing * DEG, back: 1, up: 1 });
        expect(Math.cos(between(at(350), at(20), 0.5).bearing - 5 * DEG)).toBeCloseTo(1, 9);
        expect(between(at(10), at(30), 1).bearing).toBeCloseTo(30 * DEG, 9);
    });

    it("draws every view whole, wherever the balls lie", () => {
        const points: number[] = [];
        const keep = (...at: number[]): number => points.push(...at.slice(0, 2));
        const nothing = (): void => undefined;
        const ctx = {
            fillRect: nothing,
            setLineDash: nothing,
            beginPath: nothing,
            fill: nothing,
            stroke: nothing,
            moveTo: keep,
            lineTo: keep,
            ellipse: keep,
        } as unknown as CanvasRenderingContext2D;
        for (const place of [START, { x: 0.05, y: 0.05, bearing: 225 * DEG }, { ...COURT.peg.centre, bearing: 0 }]) {
            const laid = { place, aim: PAIR.aim };
            for (const camera of [aimCamera(laid), arrowheadCamera(laid) as Camera]) {
                points.length = 0;
                for (const chosen of ["aim", 1] as const) {
                    points.length = 0;
                    drawScene(
                        ctx,
                        W,
                        H,
                        camera,
                        laid,
                        { bands: [""], secondBands: [""] } as unknown as Colours,
                        chosen,
                    );
                    // Looking out of a corner there is little but the balls.
                    expect(points.length).toBeGreaterThan(20);
                    expect(points.every(Number.isFinite)).toBe(true);
                }
            }
        }
    });
});
