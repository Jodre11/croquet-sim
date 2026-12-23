import { describe, expect, it } from "vitest";
import {
    FINGER_REACH,
    HALF_ROLL_BOTTOM,
    HANDLE_CAP,
    HAND_BREADTH,
    RING_HEIGHT,
    ROLL_TOP,
    blend,
    fistDrop,
    handsForLean,
    powerOf,
} from "../../../src/engine/swing/hands";
import { defaultProfile } from "../../../src/engine/swing/profile";

const DEG = Math.PI / 180;
const MALLET = defaultProfile.mallet;
const SHAFT = 0.9144;
const HANDLE = 0.805;
const HALF = HALF_ROLL_BOTTOM * SHAFT;
const FINGER = RING_HEIGHT + FINGER_REACH + HAND_BREADTH / 2;
/** An open hand's shot at canonical-like strength. */
const OPEN = { fist: false, power: 0.9 };
const rollTop = (power: number): number => (ROLL_TOP.still + ROLL_TOP.climb * power) * SHAFT;

describe("handsForLean (hands-from-lean design §2, amended 2026-12-23)", () => {
    it("sizes the reference mallet's handle and the full roll's bottom hand", () => {
        expect(MALLET.shaftLength).toBeCloseTo(SHAFT, 12);
        expect(MALLET.shaftLength - HANDLE_CAP).toBeCloseTo(HANDLE, 12);
        expect(FINGER).toBeCloseTo(0.144, 3);
    });

    it.each([-0.1, 0])("holds the drive's hands at lean %s", (lean) => {
        const hands = handsForLean(lean, MALLET, OPEN);
        expect(hands.top).toBeCloseTo(HANDLE, 12);
        expect(hands.bottom).toBeCloseTo(HANDLE - HAND_BREADTH, 12);
    });

    it.each([23.5, 24, 25])("holds the half roll's hands at %s°, the bottom just above half the shaft", (degrees) => {
        const hands = handsForLean(degrees * DEG, MALLET, OPEN);
        expect(hands.top).toBeCloseTo(HANDLE, 12);
        expect(hands.bottom).toBeCloseTo(HALF, 12);
    });

    it.each([29, 31, 40])("holds the full roll's hands at %s°", (degrees) => {
        const hands = handsForLean(degrees * DEG, MALLET, OPEN);
        expect(hands.bottom).toBeCloseTo(FINGER, 12);
        expect(hands.top).toBeCloseTo(rollTop(OPEN.power), 12);
    });

    it("moves only the bottom hand between the drive and the half roll", () => {
        const hands = handsForLean(11.75 * DEG, MALLET, OPEN);
        const drive = HANDLE - HAND_BREADTH;
        expect(hands.top).toBeCloseTo(HANDLE, 12);
        expect(hands.bottom).toBeCloseTo(drive + blend(0.5) * (HALF - drive), 12);
    });

    it("moves each hand linearly between the half roll and the full roll", () => {
        const hands = handsForLean(27 * DEG, MALLET, OPEN);
        expect(hands.bottom).toBeCloseTo(HALF + blend(0.5) * (FINGER - HALF), 12);
        expect(hands.top).toBeCloseTo(HANDLE + blend(0.5) * (rollTop(OPEN.power) - HANDLE), 12);
    });

    it("raises the full roll's top hand with the power, and no other hand", () => {
        const [soft, hard] = [0.35, 1.7].map((power) => handsForLean(31 * DEG, MALLET, { fist: false, power }));
        expect((hard?.top ?? 0) - (soft?.top ?? 0)).toBeCloseTo(1.35 * ROLL_TOP.climb * SHAFT, 12);
        expect(hard?.bottom).toBe(soft?.bottom);
        for (const lean of [0, 12 * DEG, 25 * DEG]) {
            expect(handsForLean(lean, MALLET, { fist: false, power: 2 })).toEqual(handsForLean(lean, MALLET, OPEN));
        }
    });

    // Series C's hands record: the top and bottom hands' shares of the shaft, the longer rolls' bottom not refitted.
    it.each([
        ["C3H", 23.5, false, 1.018, 0.91, 0.56],
        ["C10H", 25, false, 1.193, 0.924, 0.577],
        ["C1F", 31, false, 0.351, 0.529, 0.11],
        ["C3F", 29, false, 0.792, 0.58, 0.136],
        ["C10F", 33, false, 1.131, 0.632, 0.171],
        ["C25F", 30, false, 1.696, 0.667, 0.175],
        ["C3P", 36, true, 0.931, 0.528, 0.109],
        ["C10P", 34, true, 1.106, 0.583, 0.089],
        ["C25P", 32, true, 1.946, 0.63, 0.148],
    ] as const)("holds %s's hands where the film does", (_name, degrees, fist, power, top, bottom) => {
        const hands = handsForLean(degrees * DEG, MALLET, { fist, power });
        expect(Math.abs(hands.top / SHAFT - top)).toBeLessThan(0.05);
        expect(Math.abs(hands.bottom / SHAFT - bottom)).toBeLessThan(0.08);
    });

    it("lowers both hands with the fist, the bottom by a finger's reach", () => {
        const [open, fist] = [false, true].map((f) => handsForLean(31 * DEG, MALLET, { fist: f, power: 0.9 }));
        expect(fist?.bottom).toBeCloseTo(0.069, 3);
        expect((open?.bottom ?? 0) - (fist?.bottom ?? 0)).toBeCloseTo(FINGER_REACH, 12);
        expect((open?.top ?? 0) - (fist?.top ?? 0)).toBeCloseTo(ROLL_TOP.fist * SHAFT, 12);
        expect(fistDrop(MALLET, false)).toEqual({ top: 0, bottom: 0 });
    });

    it("measures the handle from a shorter shaft's top, which no power passes", () => {
        const short = { shaftLength: 0.762 };
        expect(handsForLean(0, short, OPEN).top).toBeCloseTo(0.762 - HANDLE_CAP, 12);
        expect(handsForLean(31 * DEG, short, { fist: false, power: 10 }).top).toBeCloseTo(0.762 - HANDLE_CAP, 12);
    });

    it("reads the power from the backswing's share of the head's rise and the intensity", () => {
        expect(powerOf({ backswing: 0.24 }, { headRiseLimit: 0.48 })).toBeCloseTo(0.5, 12);
        expect(powerOf({ backswing: 0.48, intensity: 0.7 }, { headRiseLimit: 0.48 })).toBeCloseTo(1.7, 12);
    });

    it.each([0, 23.5, 25, 29])("is continuous at %s°", (degrees) => {
        const at = (lean: number) => handsForLean(lean, MALLET, OPEN);
        const [below, above] = [at(degrees * DEG - 1e-12), at(degrees * DEG + 1e-12)];
        expect(Math.abs(below.top - above.top)).toBeLessThan(1e-9);
        expect(Math.abs(below.bottom - above.bottom)).toBeLessThan(1e-9);
    });

    it("blends linearly from 0 to 1", () => {
        expect([blend(0), blend(0.5), blend(1)]).toEqual([0, 0.5, 1]);
    });
});
