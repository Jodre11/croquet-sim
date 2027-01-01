import { describe, expect, it } from "vitest";
import { planStroke } from "../../src/engine/swing/buildContact";
import { playFrames, type Frame, type SidePoint } from "../../src/lab/frames";
import { openWorld } from "../../src/lab/index";
import { mapSetup } from "../../src/lab/play";
import {
    BOTTOM_LEAST,
    SET_UP_STEPS,
    SWING_SETTINGS,
    SWING_SPANS,
    TOP_LEAST,
    TOP_MOST,
    UP_MOST,
    armsStill,
    armsThrough,
    changeAim,
    changeStep,
    feetSwingArms,
    ownShot,
    playOf,
    standing,
    stepSpan,
    type OwnShot,
    type Played,
    type Stroke,
} from "../../src/lab/setUp";
import { HAND_BREADTH } from "../../src/engine/swing/hands";
import { defaultProfile } from "../../src/engine/swing/profile";
import { ballsOf, withBalls } from "../../src/viewer/balls";
import { SHOTS } from "../../src/viewer/shots";

const WORLD = openWorld(10);
const DEG = Math.PI / 180;
const owns = SHOTS.map((shot) => ({ id: shot.id, start: shot.start(10), own: ownShot(shot.type, shot.start(10)) }));
const own = (id: string): OwnShot => (owns.find((o) => o.id === id) as (typeof owns)[number]).own;

/** The contact the engine plans for `play`, less the hands' arc's low point where they have no push to travel it. */
function contactOf({ type, plan, extras, power, firmness }: Played): unknown {
    const setup = mapSetup(type, plan, power, {}, 0, extras);
    const { contact } = planStroke({ ...setup, stroke: { ...setup.stroke, holdFirmness: firmness } }, WORLD);
    if (contact.drive.kind !== "track" || plan.handReach > 0) {
        return contact;
    }
    const { lowPoint: _, ...arc } = contact.drive.arc;
    return { ...contact, drive: { ...contact.drive, arc } };
}

/** Every number in `value`, by its path. */
function numbers(value: unknown, path = "", out: Record<string, number> = {}): Record<string, number> {
    if (typeof value === "number") {
        out[path] = value;
    } else if (typeof value === "object" && value !== null) {
        for (const [key, inner] of Object.entries(value)) {
            numbers(inner, `${path}.${key}`, out);
        }
    }
    return out;
}

/** The largest difference between two contacts' numbers, with its path; a number only one has counts as infinite. */
function apart(a: unknown, b: unknown): { path: string; by: number } {
    const [x, y] = [numbers(a), numbers(b)];
    let most = { path: "", by: 0 };
    for (const path of new Set([...Object.keys(x), ...Object.keys(y)])) {
        const [p, q] = [x[path] ?? NaN, y[path] ?? NaN];
        const by = Object.is(p, q) || p === q ? 0 : Number.isNaN(p - q) ? Infinity : Math.abs(p - q);
        if (by > most.by) {
            most = { path, by };
        }
    }
    return most;
}

/** `from`'s controls moved to play `to`: the hands, the lean, the feet where they tell, the height, then the swing. */
function reach(from: OwnShot, to: OwnShot): { own: OwnShot; stroke: Stroke } {
    // The balls alone are chosen; a croquet stroke keeps the name it had.
    const { type } = withBalls(from.aim, ballsOf(to.aim));
    const { own: aimed, stroke: begun } = changeAim(from, from, { ...to.aim, type });
    const goal = playOf(to, to).plan;
    const held = changeStep(aimed, changeStep(aimed, begun, "top", to.setUp.top), "bottom", to.setUp.bottom);
    // The feet's place is read, and its span taken, with the swing it is for.
    const leant = { ...changeStep(aimed, held, "lean", to.setUp.lean), swing: to.swing };
    // Where the hands are still their arc is not read, and the feet with it. Else the ball is first met high on the face,
    // for the mallet rises as the feet go, and what is left of the face is how far they may.
    const travel = to.swing.carry > 0 || to.swing.handReach > 0;
    const feet = travel ? goal.feet - playOf(aimed, leant).plan.feet : 0;
    const stood = changeStep(aimed, travel ? changeStep(aimed, leant, "up", UP_MOST) : leant, "feet", feet);
    return { own: aimed, stroke: { ...changeStep(aimed, stood, "up", to.setUp.up), swing: to.swing } };
}

describe("a named shot is a preset (set-up chain design §4)", () => {
    it.each(owns)("$id: starts as it is played by name", ({ own: shot, start }) => {
        const play = playOf(shot, shot);
        const named: Played = {
            type: shot.aim.type,
            plan: start.plan,
            extras: start.extras,
            power: start.power,
            firmness: shot.swing.firmness,
        };
        expect(apart(contactOf(play), contactOf(named)).by).toBeLessThan(1e-9);
    });

    const pairs = owns.flatMap((from) => owns.filter((to) => to !== from).map((to) => ({ from, to })));
    it.each(pairs.map((p) => ({ ...p, name: `${p.from.id} to ${p.to.id}` })))(
        "$name: every preset is reached from every other by the controls",
        ({ from, to }) => {
            const reached = reach(from.own, to.own);
            const { setUp, swing } = reached.stroke;
            // Each control is within its span where it ends.
            for (const step of SET_UP_STEPS) {
                const { least, most } = stepSpan(reached.own, reached.stroke, step);
                expect(setUp[step], step).toBeGreaterThanOrEqual(least - 1e-12);
                expect(setUp[step], step).toBeLessThanOrEqual(most + 1e-12);
            }
            for (const key of SWING_SETTINGS) {
                expect(swing[key], key).toBeGreaterThanOrEqual(SWING_SPANS[key].least);
                expect(swing[key], key).toBeLessThanOrEqual(SWING_SPANS[key].most);
            }
            const played = apart(contactOf(playOf(reached.own, reached.stroke)), contactOf(playOf(to.own, to.own)));
            expect(played.by, played.path).toBeLessThan(1e-6);
        },
    );
});

describe("the chain (set-up chain design §2)", () => {
    it("gives the filmed rolls' lean and swing to a drive whose hands go where theirs do", () => {
        const drive = own("drive");
        for (const id of ["half-roll", "full-roll", "pass-roll"]) {
            const roll = own(id);
            const moved = changeStep(
                drive,
                changeStep(drive, drive, "top", roll.setUp.top),
                "bottom",
                roll.setUp.bottom,
            );
            for (const step of SET_UP_STEPS) {
                expect(moved.setUp[step], `${id} ${step}`).toBeCloseTo(roll.setUp[step], 9);
            }
            for (const key of SWING_SETTINGS) {
                expect(moved.swing[key], `${id} ${key}`).toBeCloseTo(roll.swing[key], 9);
            }
            expect(playOf(drive, moved).plan.feet, id).toBeCloseTo(roll.feet, 9);
        }
    });

    it("resets every later setting, the swing's included, and no earlier one; the feet none but the height", () => {
        const roll = own("full-roll");
        const swing = { ...roll.swing, drive: -0.5, power: 0.4 };
        const played: Stroke = { setUp: { ...roll.setUp, lean: 0.4, feet: 0.05, up: 0.01 }, swing };
        const feet = changeStep(roll, played, "feet", 0.02);
        expect(feet).toEqual({ setUp: { ...played.setUp, feet: 0.02, up: feet.setUp.up }, swing });
        expect(feet.setUp.up).toBeCloseTo(0.01 + 0.25 * (0.05 ** 2 - 0.02 ** 2), 12);
        const leant = changeStep(roll, played, "lean", 0.45);
        expect(leant).toEqual({
            setUp: { ...played.setUp, lean: 0.45, feet: 0, up: roll.setUp.up },
            swing: roll.swing,
        });
        const back = changeStep(roll, played, "top", roll.setUp.top);
        expect(back).toEqual({ setUp: roll.setUp, swing: roll.swing });
    });

    it("keeps the bottom hand below the top one and off the head", () => {
        const drive = own("drive");
        for (const top of [0, 0.5, 0.7, 1]) {
            const held = changeStep(drive, drive, "top", top);
            expect(held.setUp.top).toBeGreaterThanOrEqual(TOP_LEAST);
            expect(held.setUp.top).toBeLessThanOrEqual(TOP_MOST);
            expect(changeStep(drive, held, "bottom", 1).setUp.bottom).toBeCloseTo(held.setUp.top - HAND_BREADTH, 12);
            expect(changeStep(drive, held, "bottom", 0).setUp.bottom).toBe(BOTTOM_LEAST);
        }
    });

    it("brings the lean and the feet back within reach when the striker turns to face the aim", () => {
        for (const id of ["hammer", "full-roll", "pass-roll"]) {
            const first = own(id);
            const away = changeAim(first, first, { ...first.aim, away: true });
            const leant = changeStep(away.own, away.stroke, "lean", 40 * DEG);
            const moved = changeStep(away.own, leant, "feet", 0.3);
            const faced = changeAim(away.own, moved, { ...away.own.aim, away: false });
            expect(playOf(faced.own, faced.stroke).plan.lean, id).toBeLessThanOrEqual(45 * DEG);
            for (const step of ["lean", "feet"] as const) {
                const { least, most } = stepSpan(faced.own, faced.stroke, step);
                expect(faced.stroke.setUp[step], `${id} ${step}`).toBeGreaterThanOrEqual(least);
                expect(faced.stroke.setUp[step], `${id} ${step}`).toBeLessThanOrEqual(most);
            }
        }
    });

    it("lets low hands play upright, as the GC stop's do", () => {
        const half = own("half-roll");
        expect(stepSpan(half, half, "lean").least).toBeLessThanOrEqual(0);
    });
});

describe("the feet (set-up chain design §3)", () => {
    it.each(owns)(
        "$id: moves where the hands' arc is lowest, never the hands or the lean, and stays where a player can stand",
        ({ own: shot }) => {
            const { least, most } = stepSpan(shot, shot, "feet");
            const usual = playOf(shot, shot);
            for (const feet of [least, most]) {
                const stroke = changeStep(shot, shot, "feet", feet);
                const moved = playOf(shot, stroke);
                expect(stroke.setUp).toEqual({ ...shot.setUp, feet, up: stroke.setUp.up });
                if (!feetSwingArms(shot)) {
                    expect(moved).toEqual({
                        ...usual,
                        plan: { ...usual.plan, feet: moved.plan.feet },
                        extras: { ...usual.extras, up: stroke.setUp.up },
                    });
                }
                expect(moved.plan.feet - usual.plan.feet).toBeCloseTo(feet, 12);
                const at = standing(shot, changeStep(shot, shot, "feet", feet));
                expect(at).toBeGreaterThanOrEqual(-0.5 - 1e-12);
                expect(at).toBeLessThanOrEqual(0.6 + 1e-12);
            }
            expect(most - least).toBeGreaterThan(0.12);
        },
    );

    it("go to where the hands usually put them as the bottom hand goes down, whatever the shot's habit", () => {
        const [jump, single] = [own("jump"), own("single-ball")];
        const bottom = jump.setUp.bottom + 0.8 * (BOTTOM_LEAST - jump.setUp.bottom);
        const low = (shot: OwnShot): Played => {
            const held = changeStep(shot, shot, "bottom", bottom);
            const leant = changeStep(shot, held, "lean", 25 * DEG);
            return playOf(shot, { ...leant, swing: held.swing });
        };
        // The hands and the lean alike, the jump's stand off by its ball, met higher on the face, and its shorter push.
        const [a, b] = [low(jump).plan, low(single).plan];
        const higher = (jump.setUp.up - single.setUp.up) * Math.sin(25 * DEG);
        const shorter = defaultProfile.drive.drive.handArcLow * (b.handReach - a.handReach);
        expect(b.feet - a.feet).toBeCloseTo(higher + shorter, 9);
        const { type, plan, power, extras } = playOf(jump, changeStep(jump, jump, "bottom", bottom));
        expect(() => planStroke(mapSetup(type, plan, power, {}, 0, extras), WORLD)).not.toThrow();
    });

    it("swing the arms where they go back, as the single ball with top has them", () => {
        const [single, top] = [own("single-ball"), own("topspin")];
        const back = changeStep(single, single, "feet", top.feet - single.feet);
        expect(apart(contactOf(playOf(single, back)), contactOf(playOf(top, top))).by).toBeLessThan(1e-9);
        // And there again from the shot with top, whose own feet are already back.
        const forward = changeStep(top, top, "feet", single.feet - top.feet);
        expect(forward.swing.carry).toBe(0);
        // The arc of hands that are still is not read.
        const still = { ...forward, swing: { ...forward.swing, handArc: single.swing.handArc } };
        expect(apart(contactOf(playOf(top, still)), contactOf(playOf(single, single))).by).toBeLessThan(1e-9);
        // The further back the more, up to there, and none ahead of usual.
        const shares = [0.1, 0, -0.05, -0.1, -0.15, -0.2, -0.25].map(
            (feet) => changeStep(single, single, "feet", feet).swing.carry,
        );
        expect(shares.slice(0, 2)).toEqual([0, 0]);
        expect(shares.slice(1, 6)).toEqual([...new Set(shares.slice(1, 6))].sort((a, b) => a - b));
        expect(shares[6]).toBeCloseTo(shares[5] as number, 12);
    });

    it("leave the player's own strength and height as they were, but for the arms' part", () => {
        const single = own("single-ball");
        const set: Stroke = { setUp: { ...single.setUp, up: 0.004 }, swing: { ...single.swing, power: 1.3 } };
        const back = changeStep(single, set, "feet", -0.2);
        expect(back.setUp.up).toBeCloseTo(0.004 - 0.01, 12);
        const { carry, handArc } = back.swing;
        expect(back.swing).toEqual({ ...set.swing, carry, handArc });
        const there = changeStep(single, back, "feet", 0);
        expect(there.setUp.up).toBeCloseTo(0.004, 12);
        expect(there.swing).toEqual(set.swing);
    });

    it.each(owns)("$id: the further they go the thinner the ball is met, until it would be missed", ({ own: shot }) => {
        const { least, most } = stepSpan(shot, shot, "feet");
        const up = (feet: number): number => changeStep(shot, shot, "feet", feet).setUp.up;
        // By the square of how far they are from where the swing is lowest: 1 cm for 20 cm, as the shot with top has it.
        const off = feetSwingArms(shot) && shot.aim.type === "single-ball" ? shot.feet - own("single-ball").feet : 0;
        for (const feet of [least, least / 2, most / 2, most]) {
            expect(up(feet) - shot.setUp.up).toBeCloseTo(0.25 * (off ** 2 - (off + feet) ** 2), 9);
            expect(up(feet)).toBeGreaterThanOrEqual(-UP_MOST - 1e-12);
        }
        // There and back is where it was, for the face never runs out within the span.
        const back = changeStep(shot, changeStep(shot, shot, "feet", least), "feet", 0);
        expect(back.setUp.up).toBeCloseTo(shot.setUp.up, 12);
    });

    it("go back in an upright stroke until the ball is at the face's lower edge", () => {
        for (const id of ["single-ball", "drive", "topspin", "stop-ac"]) {
            const shot = own(id);
            const { least } = stepSpan(shot, shot, "feet");
            expect(changeStep(shot, shot, "feet", least).setUp.up, id).toBeLessThan(-0.96 * UP_MOST);
        }
    });

    it("swing no arms in a braked or jabbed stroke, one facing away, or a roll whose hands go through already", () => {
        const through = owns.filter((o) => feetSwingArms(o.own)).map((o) => o.id);
        const swung = ["single-ball", "topspin", "rush", "roquet", "hoop", "peg", "drive", "half-roll", "peel"];
        expect(through).toEqual(expect.arrayContaining(swung));
        for (const id of ["stop-ac", "full-roll", "pass-roll", "jump", "hammer", "glance"]) {
            expect(through, id).not.toContain(id);
        }
    });

    it("send the arms through the ball in a croquet stroke set back, whatever it is called", () => {
        for (const id of ["drive", "half-roll"]) {
            const shot = own(id);
            expect(armsThrough(shot, shot), id).toBe(false);
            const back = changeStep(shot, shot, "feet", -0.15);
            expect(armsThrough(shot, back), id).toBe(true);
            expect(back.swing.carry - shot.swing.carry, id).toBeCloseTo(0.3 * (0.15 / 0.2) ** 2, 9);
            // Kept still, they swing as the shot's own do, from where the feet now are.
            const still = armsStill(shot, back);
            expect(still.setUp, id).toEqual(back.setUp);
            expect(still.swing.carry, id).toBeCloseTo(shot.swing.carry, 12);
            expect(still.swing.handArc, id).toBe(shot.swing.handArc);
        }
    });

    it("tell on the ball by the height it is met at, and by the arc where the hands travel", () => {
        const rollOf = (id: string, feet: number, power?: number, up?: number): number => {
            const shot = own(id);
            const gone = changeStep(shot, shot, "feet", feet);
            const stood = up === undefined ? gone : changeStep(shot, gone, "up", up);
            const swing = power === undefined ? stood.swing : { ...stood.swing, power };
            const { type, plan, firmness, extras, ...played } = playOf(shot, { ...stood, swing });
            const { frames, impactEnd, radius } = playFrames(type, plan, played.power, firmness, 10, extras);
            const i = frames.findIndex(({ t }) => t > impactEnd + 0.002);
            const [a, b] = frames.slice(i, i + 2) as [Frame, Frame];
            const run = (b.balls[0] as SidePoint).x - (a.balls[0] as SidePoint).x;
            return (((b.spin[0] as number) - (a.spin[0] as number)) * radius) / run;
        };
        expect(rollOf("single-ball", 0.1, undefined, 0)).toBe(rollOf("single-ball", 0));
        expect(rollOf("single-ball", 0.1)).not.toBe(rollOf("single-ball", 0));
        // Feet back put top on, and "soft won't do much" (the user).
        const top = (power: number): number => rollOf("single-ball", -0.2, power) - rollOf("single-ball", 0, power);
        expect(top(1)).toBeGreaterThan(0.03);
        expect(top(0.1)).toBeLessThan(0.7 * top(1));
        // The arms swinging up through the ball, feet further back give it more top, the shaft no different.
        expect(rollOf("topspin", 0) - rollOf("topspin", 0.1)).toBeGreaterThan(0.03);
    });
});

describe("a push given to a shot that has none", () => {
    it.each(["single-ball", "drive"])("plays the %s with the push begun before the strike", (id) => {
        const shot = own(id);
        const swing = { ...shot.swing, drive: 1, handReach: 0.2, onset: -0.01, handGain: 0.1 };
        const { type, plan, extras, power, firmness } = playOf(shot, { setUp: shot.setUp, swing });
        const framed = playFrames(type, plan, power, firmness, 10, extras);
        expect(framed.rejected).toBeNull();
        expect(framed.sample.byLawn[10]?.range).toBeGreaterThan(1);
    });
});

describe("the arms' brace (set-up chain design §5)", () => {
    it("plays strokes a hair apart alike, between the half roll and the full roll", () => {
        const [drive, half, full] = [own("drive"), own("half-roll").setUp, own("full-roll").setUp];
        // Shares of the way at which engine 0.71.0's ratios were 1.460, 1.385 and 1.458.
        const ratios = [0.623, 0.6245, 0.626].map((share) => {
            const at = (a: number, b: number): number => a + share * (b - a);
            const held = changeStep(drive, drive, "top", at(half.top, full.top));
            const stroke = changeStep(drive, held, "bottom", at(half.bottom, full.bottom));
            const { type, plan, power, firmness, extras } = playOf(drive, stroke);
            return playFrames(type, plan, power, firmness, 10, extras).sample.byLawn[10]?.ratio ?? NaN;
        });
        expect(Math.max(...ratios) - Math.min(...ratios)).toBeLessThan(0.01);
    }, 180_000);
});
