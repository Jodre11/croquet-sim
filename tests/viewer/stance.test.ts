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
    holding: { grip: "standard", topHand: "left" },
    away: shot.aim.away ?? false,
});

/** The main picture on a desktop and on a phone, and its handles' radius (px). */
const CANVASES = [
    { name: "desktop", width: 629, height: 776 },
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
        for (const { id, own: shot } of owns) {
            const { least, most } = stepSpan(shot, shot, "feet");
            for (const feet of [least, most]) {
                const view = viewOf(shot, changeStep(shot, shot, "feet", feet));
                const { left, scale } = fitStance(width, height, view, "side");
                expect(left + (view.stance.feet - 0.135) * scale, id).toBeGreaterThanOrEqual(0);
                expect(left + (view.stance.feet + 0.135) * scale, id).toBeLessThanOrEqual(width);
            }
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
        expect(after).toEqual({ ...before, feet: after.feet });
        // Set back, they swing the arms, and the mallet is held a little higher for it, no more leant.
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
        { name: "desktop", width: 235, height: 334 },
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

    it.each(PANES)("keep the ball and both lines in view, on a $name", ({ width, height }) => {
        for (const { id, own: shot } of owns.filter((o) => looksDown(o.own, o.own))) {
            const { least, most } = stepSpan(shot, shot, "feet");
            for (const feet of [least, 0, most]) {
                const view = viewOf(shot, changeStep(shot, shot, "feet", feet));
                const fit = fitStance(width, height, view, "above");
                const [x, y] = toesHandle(fit, view);
                expect(y, id).toBeCloseTo(fit.base - (view.stance.feet + 0.135) * fit.scale, 9);
                expect(x, id).toBeLessThanOrEqual(width - HANDLE);
                expect(y, id).toBeGreaterThanOrEqual(HANDLE);
                expect(y, id).toBeLessThanOrEqual(height - HANDLE);
                expect(fit.base - RADIUS * fit.scale, id).toBeGreaterThan(0);
                const line = fit.base - (view.standardFeet + 0.135) * fit.scale;
                expect(line, id).toBeGreaterThan(0);
                expect(line, id).toBeLessThan(height);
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
        const usual = { grip: "standard", topHand: "left" };
        const kept = new Map<string, string>();
        vi.stubGlobal("localStorage", {
            getItem: (key: string) => kept.get(key) ?? null,
            setItem: (key: string, value: string) => kept.set(key, value),
        });
        expect(savedHolding()).toEqual(usual);
        saveHolding({ grip: "irish", topHand: "right" });
        expect(savedHolding()).toEqual({ grip: "irish", topHand: "right" });
        for (const key of kept.keys()) {
            kept.set(key, "toString");
        }
        expect(savedHolding()).toEqual(usual);
        const refuse = (): never => {
            throw new Error("refused");
        };
        vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse });
        expect(() => saveHolding({ grip: "solomon", topHand: "right" })).not.toThrow();
        expect(savedHolding()).toEqual(usual);
    });
});
