import { describe, expect, it } from "vitest";
import { playFrames, type Frame } from "../../src/lab/frames";
import { COURT, aimedFrom, type Laid } from "../../src/lab/index";
import { ownShot } from "../../src/lab/setUp";
import type { Hit } from "../../src/viewer/cast";
import { frameBetween } from "../../src/viewer/compare/between";
import { HALF_LENGTH, onHead } from "../../src/viewer/headScene";
import { shotOf } from "../../src/viewer/shots";
import { swungBy } from "../../src/viewer/swung";

const PLACE = { x: 14, y: 6, bearing: 0 };
const HIT: Hit = {
    at: 0,
    speed: 3,
    line: 0,
    across: 0,
    high: 0,
    down: true,
    free: true,
    reach: 1,
    stop: 0,
    tapped: null,
    follow: 1,
    push: null,
};

/** Where the middle of the face is as it meets the ball: north, the aim's way, and east, to its right, of the ball (m). */
function faceAt(hit: Partial<Hit>): { readonly on: number; readonly right: number } {
    const shot = shotOf("single-ball");
    const own = ownShot(shot.type, shot.start(10));
    const laid: Laid = { place: PLACE, aim: aimedFrom(own.aim, PLACE) };
    const swung = swungBy(own, own, laid, { ...HIT, ...hit }, 10);
    const { type, plan, power, firmness, extras } = swung.play;
    const framed = playFrames(type, plan, power, firmness, 10, { ...extras, court: swung.laid.place });
    const { head } = frameBetween(framed.frames, framed.impactStart) as Frame;
    const { x, y } = onHead([HALF_LENGTH, 0, 0], head, swung.laid.place, swung.came);
    return { on: y - PLACE.y, right: x - PLACE.x };
}

describe("the mallet's head seen from above", () => {
    it("meets the ball with the middle of its face where the hit was clean", () => {
        const { on, right } = faceAt({});
        expect(on).toBeCloseTo(-COURT.ball.radius, 2);
        expect(right).toBeCloseTo(0, 3);
    });

    it("is as far to the side of the ball as it was swung, on the flat of the face or off it", () => {
        for (const across of [0.02, -0.02, 0.045, -0.045]) {
            expect(faceAt({ across }).right).toBeCloseTo(across, 2);
        }
        // Caught with the edge, the ball is a little past the face.
        expect(faceAt({ across: 0.045 }).on).toBeGreaterThan(faceAt({ across: 0.02 }).on);
    });
});
