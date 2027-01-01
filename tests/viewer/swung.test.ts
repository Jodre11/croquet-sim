import { describe, expect, it } from "vitest";
import { playFrames, type FramedPlay } from "../../src/lab/frames";
import { AC_FIRST, aimedFrom, liesOf, type Laid } from "../../src/lab/index";
import { changeStep, ownShot, type OwnShot } from "../../src/lab/setUp";
import { strengthOf, styleOf, type Hit } from "../../src/viewer/cast";
import { shotOf } from "../../src/viewer/shots";
import { pushOf, sayFaults, sayPlay, swungBy, type Swung } from "../../src/viewer/swung";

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
const told = (swung: Swung): readonly string[] => sayPlay(swung.play, played(swung), NAMES);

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

    it("has the arms its feet are set back for only where the hands go on through the ball", () => {
        for (const id of ["single-ball", "drive"]) {
            const shot = own(id);
            const back = changeStep(shot, shot, "feet", -0.2);
            const carried = (hit: Partial<Hit>) =>
                swungBy(shot, back, laidOf(shot), { ...CLEAN, ...hit }, 10).play.extras.make?.carry;
            expect(carried({ free: false }), id).toBeCloseTo(0.3, 9);
            expect(carried({ free: true }), id).toBeCloseTo(0, 12);
            expect(carried({ free: false, follow: 0 }), id).toBeCloseTo(0, 12);
        }
    });

    it("stopped at the ball, a drive is played as a stop shot, the croqueted ball going further for the striker's", () => {
        expect(swing("drive", { stop: 1 }).play.type).toBe("stop-ac");
        expect(swing("drive", { stop: 0.2 }).play.type).toBe("drive");
        const ratio = (framed: FramedPlay): number => framed.sample.byLawn[10]?.ratio ?? NaN;
        expect(ratio(played(swing("drive", { stop: 1 })))).toBeGreaterThan(1.2 * ratio(played(swing("drive", {}))));
    });

    it("speeding up through the balls, a soft drive sends the striker's further, and the croqueted no less far", () => {
        const went = (push: number): readonly number[] => {
            const { frames, sample } = played(swing("drive", { speed: 1.4, free: false, push }));
            expect(sample.klass).toBeNull();
            const [from, to] = [frames[0]?.lawn ?? [], frames.at(-1)?.lawn ?? []];
            return to.map((ball, i) => ball.along - (from[i]?.along ?? 0));
        };
        const [plain, some, whole] = [went(0), went(0.2), went(1)] as [number[], number[], number[]];
        expect(some[0]).toBeGreaterThan(1.05 * (plain[0] as number));
        expect(whole[0]).toBeGreaterThan(1.05 * (some[0] as number));
        expect((whole[1] as number) / (plain[1] as number)).toBeCloseTo(1, 1);
    });

    it("speeding up through a single ball gets it rolling sooner", () => {
        const rollingFrom = (push: number): number => {
            const { frames, settled } = played(swing("single-ball", { speed: 2.4, free: false, push }));
            return frames.find(({ t }) => t >= settled)?.lawn[0]?.along ?? NaN;
        };
        expect(rollingFrom(1)).toBeLessThan(0.95 * rollingFrom(0));
    });

    it("is pushed only where the hand speeds up and goes on, in a stroke swung through but at no other ball", () => {
        const push = (id: string, hit: Partial<Hit>): number => {
            const shot = own(id);
            return pushOf(shot, shot, { ...CLEAN, free: false, ...hit }, styleOf(shot, shot));
        };
        for (const id of ["drive", "half-roll", "single-ball"]) {
            expect(push(id, { push: 1 }), id).toBe(1);
            expect(push(id, { push: 0.1 }), id).toBe(0);
            expect(push(id, { push: -0.5 }), id).toBe(0);
            expect(push(id, { push: 1, follow: 0.1 }), id).toBe(0);
        }
        for (const id of ["rush", "stop-ac", "full-roll", "jump", "hammer", "glance"]) {
            expect(push(id, { push: 1 }), id).toBe(0);
        }
        // One let go or only followed through is the stroke as set up.
        const { plan } = swing("half-roll", { free: false, push: 0 }).play;
        const { swing: usual } = own("half-roll");
        expect([plan.drive, plan.handReach, plan.onset]).toEqual([usual.drive, usual.handReach, usual.onset]);
    });

    it("tells how far each ball went, and only those that did", () => {
        const both = told(swing("drive", {}));
        expect(both[0]).toMatch(/^Blue went \d+\.\d m/);
        expect(both[1]).toMatch(/^Red went \d+\.\d m/);
        expect(told(swing("single-ball", {})).filter((s) => s.includes("went"))).toHaveLength(1);
    });

    it("tells what a hoop did: run clean, or off the wire, or not for the wire", () => {
        const own = ownShot("single-ball", shotOf("single-ball").start(10));
        const laid: Laid = { place: AC_FIRST, aim: aimedFrom(own.aim, AC_FIRST) };
        const said = (degrees: number): string | undefined => {
            const hit = { ...CLEAN, speed: 3.35, reach: 1.3, line: degrees * DEG };
            return told(swungBy(own, own, laid, hit, 10))[0];
        };
        expect(said(0)).toMatch(/^Blue went \d\.\d m, running hoop 1\.$/);
        expect(said(0.05)).toMatch(/running hoop 1 off the wire\.$/);
        expect(said(0.24)).toMatch(/hitting a wire of hoop 1\.$/);
    });
});

describe("the faults of a stroke in plain words", () => {
    const framed = (faults: FramedPlay["faults"], ballReturns = false, reason: string | null = null): FramedPlay =>
        ({ faults, ballReturns, sample: { reason } }) as unknown as FramedPlay;
    const crush = { law: "29.1.8", id: "2", ifSeen: false } as const;

    it("names the wire or the peg of a crush, and tells one hit into what it lay touching once", () => {
        expect(sayFaults(framed([]))).toEqual([]);
        expect(sayFaults(framed([crush])).join()).toMatch(
            /^A fault \(Law 29\.1\.8\): the ball was crushed against a wire of hoop 2/,
        );
        expect(sayFaults(framed([{ ...crush, id: "peg" }])).join()).toMatch(/against the peg/);
        expect(sayFaults(framed([crush, { ...crush, law: "29.1.9" }]))).toHaveLength(1);
    });

    it("tells a push as a fault only if it is seen or heard", () => {
        const [push] = sayFaults(framed([{ law: "29.1.7", id: null, ifSeen: true }]));
        expect(push).toMatch(/^A fault if it is seen or heard \(Law 29\.1\.7\): .*another ball/);
    });

    it("tells a ball that comes back on to the mallet, but not twice", () => {
        expect(sayFaults(framed([], true)).join()).toMatch(/came back on to the mallet/);
        expect(sayFaults(framed([{ law: "29.1.6", id: null, ifSeen: false }], true))).toHaveLength(1);
    });
});
