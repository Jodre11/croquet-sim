import { afterEach, describe, expect, it, vi } from "vitest";
import { faceHalfHeight } from "../../src/engine/impact/shape";
import { headShapeOf } from "../../src/engine/swing/buildContact";
import { defaultProfile } from "../../src/engine/swing/profile";
import {
    SET_UP_STEPS,
    changeAim,
    changeStep,
    looksDown,
    ownShot,
    playOf,
    stanceOf,
    standardFeet,
    stepSpan,
    type OwnShot,
    type SetUpStep,
    type Stroke,
} from "../../src/lab/setUp";
import { savedHolding, saveHolding } from "../../src/viewer/grips";
import { plannedPath, type PathSample } from "../../src/viewer/plannedPath";
import { SHOTS } from "../../src/viewer/shots";
import {
    draggedStep,
    feetOf,
    fitStance,
    handlesOf,
    stepAt,
    toesHandle,
    type StanceFit,
    type StanceView,
} from "../../src/viewer/stance";

const { mallet } = defaultProfile;
const HEAD = {
    length: mallet.headLength,
    halfHeight: faceHalfHeight(headShapeOf(mallet.head)),
    shaft: mallet.shaftLength,
};
const RADIUS = 0.046;
const owns = SHOTS.map(({ id, type, start }) => ({ id, own: ownShot(type, start(10)) }));
const own = (id: string): OwnShot => (owns.find((o) => o.id === id) as (typeof owns)[number]).own;

const viewOf = (shot: OwnShot, stroke: Stroke): StanceView => ({
    stance: stanceOf(shot, stroke),
    usual: null,
    standardFeet: standardFeet(shot, stroke),
    balls: [{ x: 0, z: RADIUS, across: 0 }],
    radius: RADIUS,
    head: HEAD,
    goal: null,
    holding: { grip: "standard", topHand: "left", style: "centre" },
    away: shot.aim.away ?? false,
    place: { x: 5, y: 5, bearing: 0 },
});

/** The main picture on a desktop and on a phone, and its handles' radius (px). */
const CANVASES = [
    { name: "desktop", width: 629, height: 776 },
    { name: "tablet", width: 405, height: 423 },
    { name: "upright tablet", width: 452, height: 490 },
    { name: "phone", width: 358, height: 460 },
];
const HANDLE = 22;
const HANDLED = ["top", "bottom", "lean", "feet"] as const;

/** `stroke` and every set-up one step of it to an end of its span gives. */
const reaches = (shot: OwnShot): Stroke[] => [
    shot,
    ...SET_UP_STEPS.flatMap((step) => {
        const { least, most } = stepSpan(shot, shot, step);
        return [least, most].map((value) => changeStep(shot, shot, step, value));
    }),
];

describe("stanceOf (set-up stage design §2)", () => {
    it("lies where the planned stroke's mallet comes to the ball", () => {
        let compared = 0;
        for (const { id, own: shot } of owns) {
            for (const stroke of [shot, changeStep(shot, shot, "feet", 0.05)]) {
                const { type, plan, power, extras } = playOf(shot, stroke);
                let path: PathSample[];
                try {
                    path = plannedPath(type, plan, power, extras);
                } catch {
                    continue;
                }
                const [before, last] = path.slice(-2) as [PathSample, PathSample];
                // One that meets the turf first stops short of the ball.
                if (last.t < -0.002) {
                    continue;
                }
                const on = -last.t / (last.t - before.t);
                const stance = stanceOf(shot, stroke);
                for (const part of ["head", "top", "bottom"] as const) {
                    for (const axis of ["x", "z"] as const) {
                        const there = last[part][axis] + on * (last[part][axis] - before[part][axis]);
                        expect(Math.abs(stance[part][axis] - there), `${id} ${part} ${axis}`).toBeLessThan(0.002);
                    }
                }
                compared += 1;
            }
        }
        expect(compared).toBeGreaterThan(owns.length / 2);
    });
});

describe("the mallet's picture (set-up stage design §2)", () => {
    it("keeps every handle in view, wherever each step goes, on a desktop and on a phone", () => {
        for (const { id, own: facing } of owns) {
            for (const away of [false, true]) {
                const shot = changeAim(facing, facing, { ...facing.aim, away }).own;
                for (const view of reaches(shot).map((stroke) => viewOf(shot, stroke))) {
                    for (const { name, width, height } of CANVASES) {
                        const fit = fitStance(width, height, view, "side");
                        const handles = handlesOf(fit, view);
                        for (const [step, [x, y]] of Object.entries(handles)) {
                            const which = `${name} ${id} ${step}`;
                            expect(x, which).toBeGreaterThanOrEqual(HANDLE);
                            expect(x, which).toBeLessThanOrEqual(width - HANDLE);
                            expect(y, which).toBeGreaterThanOrEqual(HANDLE);
                            expect(y, which).toBeLessThanOrEqual(height - HANDLE);
                        }
                    }
                }
            }
        }
    });

    it.each(CANVASES)("keeps the shoe in view wherever the feet go, on a $name", ({ width, height }) => {
        for (const { id, own: facing } of owns) {
            for (const away of [false, true]) {
                const shot = changeAim(facing, facing, { ...facing.aim, away }).own;
                const { least, most } = stepSpan(shot, shot, "feet");
                for (const feet of [least, most]) {
                    const view = viewOf(shot, changeStep(shot, shot, "feet", feet));
                    const { left, scale } = fitStance(width, height, view, "side");
                    const [toe, heel] = [view.stance.feet, view.stance.feet + (away ? 0.27 : -0.27)];
                    expect(left + Math.min(toe, heel) * scale, id).toBeGreaterThanOrEqual(0);
                    expect(left + Math.max(toe, heel) * scale, id).toBeLessThanOrEqual(width);
                }
            }
        }
    });

    it("takes hold of the shoe from its toe to its heel, whichever way the player faces", () => {
        const drive = own("drive");
        for (const away of [false, true]) {
            const shot = changeAim(drive, drive, { ...drive.aim, away }).own;
            const view = viewOf(shot, shot);
            const fit = fitStance(629, 776, view, "side");
            const at = (along: number) => [fit.left + along * fit.scale, fit.base + 0.06 * fit.scale] as const;
            const back = away ? 1 : -1;
            for (const behind of [0, 0.1, 0.27]) {
                expect(stepAt(fit, view, at(view.stance.feet + back * behind)), `${behind}`).toBe("feet");
            }
            expect(stepAt(fit, view, at(view.stance.feet - back * 0.1))).toBeNull();
        }
    });

    it.each(CANVASES)("takes hold of each handle where it is drawn, on a $name", ({ width, height }) => {
        for (const { id, own: shot } of owns) {
            const view = viewOf(shot, shot);
            const fit = fitStance(width, height, view, "side");
            for (const step of HANDLED) {
                expect(stepAt(fit, view, handlesOf(fit, view)[step]), `${id} ${step}`).toBe(step);
            }
            expect(stepAt(fit, view, [2, 2]), id).toBeNull();
        }
    });
});

describe("a drag (set-up stage design §2)", () => {
    const pixel = (fit: StanceFit, { x, z }: { x: number; z: number }): [number, number] => [
        fit.left + x * fit.scale,
        fit.base - z * fit.scale,
    ];
    /** `stroke` once `step` is dragged by (`dx`, `dy`) px from `from`. */
    function drag(
        shot: OwnShot,
        stroke: Stroke,
        step: SetUpStep,
        from: readonly [number, number],
        [dx, dy]: readonly [number, number],
    ): Stroke {
        const view = viewOf(shot, stroke);
        const fit = fitStance(629, 776, view, step === "up" ? "close" : "side");
        const { usual } = stepSpan(shot, stroke, step);
        const to = [from[0] + dx, from[1] + dy] as const;
        return changeStep(shot, stroke, step, draggedStep(fit, step, view.stance, stroke.setUp[step], usual, from, to));
    }

    it("moves a hand along the shaft as far as the finger goes along it", () => {
        const roll = own("half-roll");
        const { scale } = fitStance(629, 776, viewOf(roll, roll), "side");
        const { lean } = stanceOf(roll, roll);
        const down = [-40 * Math.sin(lean), 40 * Math.cos(lean)] as const;
        for (const step of ["top", "bottom"] as const) {
            const moved = drag(roll, roll, step, [300, 300], down);
            expect(roll.setUp[step] - moved.setUp[step], step).toBeCloseTo(40 / scale, 9);
        }
        // Across the shaft it stays where it is.
        const across = drag(roll, roll, "bottom", [300, 300], [40 * Math.cos(lean), 40 * Math.sin(lean)]);
        expect(across.setUp.bottom).toBeCloseTo(roll.setUp.bottom, 9);
    });

    it("turns the shaft about the head after the finger, wherever the feet are", () => {
        const drive = own("drive");
        for (const stroke of [drive, changeStep(drive, drive, "feet", 0.06)]) {
            const { lean, head, top } = stanceOf(drive, stroke);
            const fit = fitStance(629, 776, viewOf(drive, stroke), "side");
            const [from, about] = [pixel(fit, top), pixel(fit, head)];
            const to = [from[0] + 60, from[1] + 10] as const;
            const turned =
                Math.atan2(to[0] - about[0], about[1] - to[1]) - Math.atan2(from[0] - about[0], about[1] - from[1]);
            const moved = drag(drive, stroke, "lean", from, [60, 10]);
            expect(stanceOf(drive, moved).lean).toBeCloseTo(lean + turned, 9);
        }
    });

    it("moves the feet with the finger, and the face up the ball as it goes up", () => {
        const single = own("single-ball");
        const feet = drag(single, single, "feet", [200, 700], [30, 0]);
        expect(feet.setUp.feet).toBeCloseTo(30 / fitStance(629, 776, viewOf(single, single), "side").scale, 9);
        const [before, after] = [stanceOf(single, single), stanceOf(single, feet)];
        // The mallet meets the ball a little higher for it, no more leant.
        expect(after.lean).toBe(before.lean);
        expect(after.head.x).toBeCloseTo(before.head.x, 12);
        expect(after.head.z - before.head.z).toBeCloseTo(0.25 * feet.setUp.feet ** 2, 9);
        // Set back, they swing the arms too.
        const back = drag(single, single, "feet", [200, 700], [-30, 0]);
        const [low, high] = [before, stanceOf(single, back)];
        expect(high.lean).toBe(low.lean);
        expect(high.head.x).toBeCloseTo(low.head.x, 12);
        expect(high.head.z).toBeGreaterThan(low.head.z);
        expect(high.head.z - low.head.z).toBeLessThan(0.011);
        const { scale } = fitStance(629, 776, viewOf(single, single), "close");
        const up = drag(single, single, "up", [200, 300], [0, -20]);
        expect(stanceOf(single, up).head.z - stanceOf(single, single).head.z).toBeCloseTo(20 / scale, 9);
    });

    it("comes to the usual value when all but there", () => {
        const drive = own("drive");
        const moved = drag(drive, drive, "bottom", [300, 300], [0, 60]);
        expect(moved.setUp.bottom).not.toBe(drive.setUp.bottom);
        // Back up the shaft, which the lower hand has leant, to 3 px short.
        const { lean } = stanceOf(drive, moved);
        const back = [57 * Math.sin(lean), -57 * Math.cos(lean)] as const;
        expect(drag(drive, moved, "bottom", [300, 300], back).setUp.bottom).toBe(drive.setUp.bottom);
    });
});

describe("the feet from above (set-up stage design §2)", () => {
    const PANES = [
        { name: "desktop", width: 397, height: 505 },
        { name: "tablet", width: 243, height: 423 },
        { name: "upright tablet", width: 242, height: 596 },
        { name: "phone", width: 343, height: 360 },
    ];

    it("are shown with both hands on the top half of the mallet and the player facing the aim", () => {
        const shown = owns.filter(({ own: shot }) => looksDown(shot, shot)).map(({ id }) => id);
        const without = owns.map(({ id }) => id).filter((id) => !shown.includes(id));
        expect(without.sort()).toEqual(["full-roll", "hammer", "pass-roll"]);
    });

    it.each(PANES)("are dragged up the view to go forward, from anywhere in it, on a $name", ({ width, height }) => {
        const single = own("single-ball");
        const view = viewOf(single, single);
        const fit = fitStance(width, height, view, "above");
        const from = [width / 3, height / 2] as const;
        expect(stepAt(fit, view, from)).toBe("feet");
        const to = [from[0] + 25, from[1] + 40] as const;
        expect(draggedStep(fit, "feet", view.stance, 0, 0, from, to)).toBeCloseTo(-40 / fit.scale, 9);
        // The feet of the shot with top are a drag back, and not a nudge.
        expect(0.2 * fit.scale).toBeGreaterThan(40);
    });

    it("have the toes level with the shaft in an upright stroke, half the head's length behind the ball", () => {
        for (const id of ["drive", "single-ball", "roquet", "rush"]) {
            const { feet, head } = stanceOf(own(id), own(id));
            expect(feet, id).toBeCloseTo(head.x, 3);
            // Half the head, and the ball, behind the ball's centre.
            expect(-feet, id).toBeCloseTo(mallet.headLength / 2 + RADIUS, 2);
        }
    });

    it("have the toes where the coaches put them in the other strokes", () => {
        const toes = (id: string): number => stanceOf(own(id), own(id)).feet;
        // Riches: the front toe level with the back of the ball in the rolls, a pass roll's further forward if anything.
        for (const id of ["half-roll", "full-roll", "pass-roll"]) {
            expect(Math.abs(toes(id) + RADIUS), id).toBeLessThan(0.03);
        }
        expect(toes("pass-roll")).toBeGreaterThan(toes("half-roll"));
        // Bowdon: a stop shot's "an inch/3cms or so" back from the normal stance.
        expect(toes("drive") - toes("stop-ac")).toBeCloseTo(0.03, 2);
        // Level with the ball for a jump, and as filmed for a hammer.
        expect(toes("jump")).toBeCloseTo(0, 9);
        expect(toes("hammer")).toBeCloseTo(0.45, 9);
    });

    it("stay where the body can hold the mallet, however the player sets up", () => {
        for (const { id, own: facing } of owns) {
            for (const away of [false, true]) {
                const shot = changeAim(facing, facing, { ...facing.aim, away }).own;
                for (const stroke of reaches(shot)) {
                    const { least, most } = stepSpan(shot, stroke, "feet");
                    const aheadAt = (feet: number): number => {
                        const s = stanceOf(shot, changeStep(shot, stroke, "feet", feet));
                        return (away ? -1 : 1) * (s.feet - s.top.x);
                    };
                    // Usual is always offered, wherever that is.
                    const usual = aheadAt(0);
                    for (const ahead of [aheadAt(least), aheadAt(most)]) {
                        // Neither the hands behind the player nor out of reach in front.
                        // To 2 cm, for the ball met lower on a leant face moves the hands a little.
                        expect(ahead, id).toBeLessThan(Math.max(0.12, usual + 1e-9));
                        expect(ahead, id).toBeGreaterThan(Math.min(-0.42, usual - 1e-9));
                    }
                }
            }
        }
    });

    it("are a low roll's with its hands and lean, whatever shot the player began from", () => {
        // Not the half roll's, whose hold is all but the jump's and the hammer's, and their habit of where to stand with it.
        for (const id of ["full-roll", "pass-roll"]) {
            const roll = own(id);
            for (const from of ["drive", "jump", "hammer"]) {
                const first = own(from);
                const { own: shot, stroke } = changeAim(first, first, { ...first.aim, away: false });
                const held = changeStep(
                    shot,
                    changeStep(shot, stroke, "top", roll.setUp.top),
                    "bottom",
                    roll.setUp.bottom,
                );
                const leant = changeStep(shot, held, "lean", roll.setUp.lean);
                expect(
                    Math.abs(stanceOf(shot, leant).feet - stanceOf(roll, roll).feet),
                    `${from} to ${id}`,
                ).toBeLessThan(0.04);
            }
        }
    });

    it("go a third as far as the hands' low point as the mallet is leant, and with the feet all the way", () => {
        const drive = own("drive");
        const leant = changeStep(drive, drive, "lean", 0.1);
        const gone = (stroke: Stroke): number => stanceOf(drive, stroke).feet - stanceOf(drive, drive).feet;
        const low = (stroke: Stroke): number => playOf(drive, stroke).plan.feet - playOf(drive, drive).plan.feet;
        expect(low(leant)).toBeGreaterThan(0.05);
        expect(gone(leant)).toBeCloseTo(low(leant) / 3, 9);
        const forward = changeStep(drive, drive, "feet", 0.05);
        expect(gone(forward)).toBeCloseTo(0.05, 9);
        expect(low(forward)).toBeCloseTo(0.05, 9);
    });

    it.each(PANES)("keep the ball and both lines in view, on a $name", ({ width, height }) => {
        for (const { id, own: shot } of owns.filter((o) => looksDown(o.own, o.own))) {
            const { least, most } = stepSpan(shot, shot, "feet");
            for (const feet of [least, 0, most]) {
                const view = viewOf(shot, changeStep(shot, shot, "feet", feet));
                const fit = fitStance(width, height, view, "above");
                const [x, y] = toesHandle(fit, view);
                expect(y, id).toBeCloseTo(fit.base - view.stance.feet * fit.scale, 9);
                expect(x, id).toBeLessThanOrEqual(width - HANDLE);
                expect(y, id).toBeGreaterThanOrEqual(HANDLE);
                expect(y, id).toBeLessThanOrEqual(height - HANDLE);
                expect(fit.base - RADIUS * fit.scale, id).toBeGreaterThan(0);
                const line = fit.base - view.standardFeet * fit.scale;
                expect(line, id).toBeGreaterThan(0);
                expect(line, id).toBeLessThan(height);
            }
        }
    });

    it("are level astride the mallet, and split beside it, the front toe where the toes are", () => {
        const view = viewOf(own("drive"), own("drive"));
        const toe = view.stance.feet;
        const [left, right] = feetOf(view);
        expect([left?.along, right?.along]).toEqual([toe, toe]);
        expect(left?.across).toBeCloseTo(-(right?.across ?? 0), 12);
        // The left hand on top: the mallet outside the right leg, and the right foot in front.
        for (const [topHand, front, way] of [
            ["left", "right", 1],
            ["right", "left", -1],
        ] as const) {
            const feet = feetOf({ ...view, holding: { grip: "standard", topHand, style: "side" } });
            const ahead = feet.find(({ foot }) => foot === front);
            const behind = feet.find(({ foot }) => foot !== front);
            expect(ahead?.along).toBe(toe);
            expect(behind?.along).toBeLessThan(toe - 0.1);
            expect(way * (ahead?.across ?? 0)).toBeGreaterThan(0.08);
            expect(way * (behind?.across ?? 0)).toBeGreaterThan(way * (ahead?.across ?? 0));
        }
    });

    it.each(PANES)("are in view and clear of their handle, on a $name", ({ width, height }) => {
        const shot = viewOf(own("drive"), own("drive"));
        for (const topHand of ["left", "right"] as const) {
            for (const style of ["centre", "side"] as const) {
                const view: StanceView = { ...shot, holding: { grip: "standard", topHand, style } };
                const fit = fitStance(width, height, view, "above");
                const [x] = toesHandle(fit, view);
                for (const { across } of feetOf(view)) {
                    const middle = fit.left - across * fit.scale;
                    expect(Math.abs(middle - x), `${topHand} ${style}`).toBeGreaterThan(HANDLE + 0.05 * fit.scale);
                    expect(middle, `${topHand} ${style}`).toBeGreaterThan(0.05 * fit.scale);
                    expect(middle, `${topHand} ${style}`).toBeLessThan(width - 0.05 * fit.scale);
                }
            }
        }
    });

    it("have as their standard the shot's usual place, which the shot with top stands back from", () => {
        for (const { id, own: shot } of owns) {
            const back = id === "topspin" || id === "hoop" ? 0.2 : 0;
            expect(standardFeet(shot, shot) - stanceOf(shot, shot).feet, id).toBeCloseTo(back, 3);
            const { most } = stepSpan(shot, shot, "feet");
            expect(standardFeet(shot, changeStep(shot, shot, "feet", most)), id).toBe(standardFeet(shot, shot));
        }
    });
});

describe("how the player holds the mallet (set-up stage design §3)", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("is kept between visits, and is the usual way where none can be read", () => {
        const usual = { grip: "standard", topHand: "left", style: "centre" };
        const kept = new Map<string, string>();
        vi.stubGlobal("localStorage", {
            getItem: (key: string) => kept.get(key) ?? null,
            setItem: (key: string, value: string) => kept.set(key, value),
        });
        expect(savedHolding()).toEqual(usual);
        saveHolding({ grip: "irish", topHand: "right", style: "side" });
        expect(savedHolding()).toEqual({ grip: "irish", topHand: "right", style: "side" });
        for (const key of kept.keys()) {
            kept.set(key, "toString");
        }
        expect(savedHolding()).toEqual(usual);
        const refuse = (): never => {
            throw new Error("refused");
        };
        vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse });
        expect(() => saveHolding({ grip: "solomon", topHand: "right", style: "side" })).not.toThrow();
        expect(savedHolding()).toEqual(usual);
    });
});
