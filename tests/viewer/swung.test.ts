import { describe, expect, it } from "vitest";
import { playFrames, type FramedPlay } from "../../src/lab/frames";
import { AC_FIRST, aimedFrom, liesOf, type Laid } from "../../src/lab/index";
import { ownShot, type OwnShot } from "../../src/lab/setUp";
import { strengthOf, type Hit } from "../../src/viewer/cast";
import { shotOf } from "../../src/viewer/shots";
import { sayPlay, swungBy, unswung, type Swung } from "../../src/viewer/swung";

const DEG = Math.PI / 180;
const PLACE = { x: 14, y: 6, bearing: 0 };
const NAMES = ["blue", "red"];
/** A hit let go, dead straight, in the middle of the face. */
const CLEAN: Hit = {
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

const own = (id: string, split = 0): OwnShot => {
    const shot = shotOf(id);
    const start = shot.start(10);
    return ownShot(shot.type, { ...start, plan: { ...start.plan, split } });
};
const laidOf = (shot: OwnShot): Laid => ({ place: PLACE, aim: aimedFrom(shot.aim, PLACE) });
const swing = (id: string, hit: Partial<Hit>, split = 0): Swung => {
    const shot = own(id, split);
    return swungBy(shot, shot, laidOf(shot), { ...CLEAN, ...hit }, 10);
};
const played = ({ play, laid }: Swung): FramedPlay =>
    playFrames(play.type, play.plan, play.power, play.firmness, 10, { ...play.extras, court: laid.place });

describe("a stroke as it was swung", () => {
    it("is the one set up, at the strength it was hit, where the hit was clean", () => {
        const { play, laid } = swing("single-ball", {});
        expect(play.type).toBe("single-ball");
        expect(play.power).toBeCloseTo(strengthOf(CLEAN), 9);
        expect(play.extras.side).toBeCloseTo(0, 12);
        expect(laid.place.bearing).toBeCloseTo(0, 12);
    });

    it("goes off on the line the mallet came through on, the balls staying where they lay", () => {
        const { laid } = swing("drive", { line: 3 * DEG }, 20 * DEG);
        expect(laid.place.bearing).toBeCloseTo(3 * DEG, 9);
        const [was, is] = [liesOf(laidOf(own("drive", 20 * DEG))), liesOf(laid)];
        was.forEach((p, i) => {
            expect(is[i]?.x).toBeCloseTo(p.x, 4);
            expect(is[i]?.y).toBeCloseTo(p.y, 4);
        });
    });

    it("off the flat of the face, leaves aside from the edge and slower, and still plays", () => {
        const on = swing("single-ball", { across: 0.02 });
        expect(on.play.extras.side).toBeCloseTo(0.02, 9);
        expect(on.laid.place.bearing).toBeCloseTo(0, 9);
        const [right, left] = [swing("single-ball", { across: 0.045 }), swing("single-ball", { across: -0.045 })];
        // Hit on its right, the ball goes left.
        expect(Math.sin(right.laid.place.bearing)).toBeLessThan(-0.1);
        expect(Math.sin(left.laid.place.bearing)).toBeGreaterThan(0.1);
        expect(right.play.power).toBeLessThan(on.play.power);
        expect(played(right).rejected).toBeNull();
        expect(played(swing("single-ball", { high: 0.05 })).rejected).toBeNull();
    });

    it("stopped at the ball, a drive is played as a stop shot, the croqueted ball going further for the striker's", () => {
        expect(swing("drive", { stop: 1 }).play.type).toBe("stop-ac");
        expect(swing("drive", { stop: 0.2 }).play.type).toBe("drive");
        const ratio = (framed: FramedPlay): number => framed.sample.byLawn[10]?.ratio ?? NaN;
        expect(ratio(played(swing("drive", { stop: 1 })))).toBeGreaterThan(1.2 * ratio(played(swing("drive", {}))));
    });

    it("is not for a roll or a hammer shot", () => {
        expect(unswung(own("single-ball"))).toBeNull();
        expect(unswung(own("drive"))).toBeNull();
        expect(unswung(own("full-roll"))).toMatch(/roll/);
        expect(unswung(own("hammer"))).toMatch(/hammer/);
    });

    it("tells how far each ball went, and only those that did", () => {
        const both = sayPlay(played(swing("drive", {})), NAMES);
        expect(both[0]).toMatch(/^Blue went \d+\.\d m/);
        expect(both[1]).toMatch(/^Red went \d+\.\d m/);
        expect(sayPlay(played(swing("single-ball", {})), NAMES).filter((s) => s.includes("went"))).toHaveLength(1);
    });

    it("tells what a hoop did: run clean, or off the wire, or not for the wire", () => {
        const own = ownShot("single-ball", shotOf("single-ball").start(10));
        const laid: Laid = { place: AC_FIRST, aim: aimedFrom(own.aim, AC_FIRST) };
        const said = (degrees: number): string | undefined => {
            const hit = { ...CLEAN, speed: 3.35, reach: 1.3, line: degrees * DEG };
            return sayPlay(played(swungBy(own, own, laid, hit, 10)), NAMES)[0];
        };
        expect(said(0)).toMatch(/^Blue went \d\.\d m, running hoop 1\.$/);
        expect(said(0.05)).toMatch(/running hoop 1 off the wire\.$/);
        expect(said(0.24)).toMatch(/hitting a wire of hoop 1\.$/);
    });
});
