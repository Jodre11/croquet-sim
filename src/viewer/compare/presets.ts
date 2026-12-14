/**
 * Gugan's filmed strokes as Compare's presets (comparison mode design, decision 5): each sets the stroke type, U, the
 * balls' gap (Table 5) and the face angle (Table 6), and carries Gugan's figures for the readout.
 */
import { FILMED_STROKES, ROLLS, TABLE2_FACE } from "../../lab/filmed";
import { textBook, type MapPlan, type MapType, type StrokeExtras } from "../../lab/play";

/** One of Gugan's figures for the readout: its label, value and unit. */
export interface GuganFigure {
    readonly label: string;
    readonly value: number;
    readonly unit: "m/s" | "%";
}

/** A preset: one filmed stroke. */
export interface Preset {
    readonly name: string;
    readonly table: 2 | 5 | 6;
    readonly type: MapType;
    readonly U: number;
    /** The croquet gap (m), Table 5's row 2. */
    readonly gap?: number;
    /** The face angle α (rad), Table 6's. */
    readonly alpha?: number;
    readonly figures: readonly GuganFigure[];
}

const ms = (label: string, value: number): GuganFigure => ({ label, value, unit: "m/s" });
const pc = (label: string, value: number): GuganFigure => ({ label, value, unit: "%" });

/** Every filmed stroke the repo holds: Table 5's ten, Table 2's four single-ball drives, Table 6's nine rolls. */
export const PRESETS: readonly Preset[] = [
    ...FILMED_STROKES.map((s): Preset => ({
        name: s.name,
        table: 5,
        type: s.preset,
        U: s.malletSpeed,
        gap: s.gap,
        figures: [ms("U", s.malletSpeed), ms("W", s.malletAfter), ms("w₁", s.striker), ms("v₂", s.croqueted)],
    })),
    ...TABLE2_FACE.map((s): Preset => ({
        name: s.name,
        table: 2,
        type: "single-ball",
        U: s.speed,
        figures: [ms("U", s.speed), ms("v", s.ballAfter), ms("V", s.malletAfter)],
    })),
    ...ROLLS.map((r): Preset => ({
        name: r.name,
        table: 6,
        type: r.type,
        U: r.U,
        alpha: r.alpha,
        figures: [ms("U", r.U), ms("w₁", r.w1), pc("Ω₁", r.o1), ms("v₂", r.v2), pc("Ω₂", r.o2)],
    })),
];

/** A preset's plan and extras: the type's text book, with α as its lean and the gap where the preset gives them. */
export function presetPlan(preset: Preset): { readonly plan: MapPlan; readonly extras: StrokeExtras } {
    const book = textBook(preset.type);
    return {
        plan: preset.alpha === undefined ? book : { ...book, lean: preset.alpha },
        extras: preset.gap === undefined ? {} : { gap: preset.gap },
    };
}
