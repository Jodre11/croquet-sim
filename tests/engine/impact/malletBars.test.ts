import { describe, expect, it } from "vitest";
import { barClearance, barLaw, hoopBars, pegBar, SHAFT_RADIUS } from "../../../src/engine/impact/malletBars";
import { IDENTITY, axisAngle } from "../../../src/engine/impact/rigidBody";
import type { HeadShape } from "../../../src/engine/impact/shape";
import type { HeadState } from "../../../src/engine/impact/types";
import { ZERO, vec3 } from "../../../src/engine/math/vec3";
import type { Hoop } from "../../../src/engine/types";
import { defaultWorld, hoopHalfSpan } from "../../../src/engine/world";
import { TEST_BOX as HEAD } from "../support/impact";

const WORLD = defaultWorld(10);
const HOOP = WORLD.hoops[0] as Hoop;
const HALF = (HEAD.shape as Extract<HeadShape, { kind: "box" }>).halfWidth;
/** The head at `x`, `y` and a height `z` (m), level, its faces across `turn` (rad) from x. */
const at = (x: number, y: number, z: number, turn = 0): HeadState => ({
    position: vec3(x, y, z),
    velocity: ZERO,
    orientation: turn === 0 ? IDENTITY : axisAngle(vec3(0, 0, 1), turn),
    angularVelocity: ZERO,
});

describe("the bars a mallet may hit", () => {
    it("are a hoop's two wires and its crown, and the peg, which stands still", () => {
        const bars = hoopBars(HOOP);
        expect(bars.map(({ of }) => of)).toEqual([HOOP.id, HOOP.id, HOOP.id]);
        const crown = bars.find(({ ends }) => ends[0].z === ends[1].z);
        expect(crown?.ends[0].z).toBeCloseTo(HOOP.crownClearance + HOOP.uprightRadius, 12);
        expect(pegBar(WORLD.peg).hoop).toBeNull();
    });

    it("are as far from the head as its side is from them", () => {
        const { centre, radius } = WORLD.peg;
        const beside = at(centre.x, centre.y + HALF + radius + 0.02, 0.06);
        expect(barClearance(beside, HEAD, pegBar(WORLD.peg))).toBeCloseTo(0.02, 6);
    });

    it("let the head through between the wires, and its shaft meets the crown", () => {
        const { centre, normal } = HOOP;
        const through = at(centre.x, centre.y, 0.06, Math.atan2(normal.y, normal.x));
        const gaps = hoopBars(HOOP).map((bar) => barClearance(through, HEAD, bar));
        const sides = hoopHalfSpan(HOOP) - HOOP.uprightRadius - HALF;
        expect(gaps.filter((gap) => Math.abs(gap - sides) < 1e-5)).toHaveLength(2);
        // The shaft stands straight up through where the crown is.
        expect(Math.min(...gaps)).toBeCloseTo(-SHAFT_RADIUS - HOOP.uprightRadius, 6);
    });

    it("are as stiff to a mallet as its head is heavy", () => {
        const light = barLaw({ ...HEAD, mass: HEAD.mass / 2 }, 0.7, 1e-3);
        expect(barLaw(HEAD, 0.7, 1e-3).stiffness / light.stiffness).toBeCloseTo(2, 9);
    });
});
