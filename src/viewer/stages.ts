/**
 * The stages a shot is made in, in order, one open at a time (docs/superpowers/specs/2026-12-28-three-stages-design.md),
 * each with the view it is made on.
 */
export const STAGES = {
    aim: { name: "Aim", large: "court" },
    setUp: { name: "Set-up", large: "stroke" },
    swing: { name: "Swing", large: "stroke" },
} as const;
export type Stage = keyof typeof STAGES;

/** The view shown large, the other lying in its corner. */
export type Large = (typeof STAGES)[Stage]["large"];

const ORDER = Object.keys(STAGES) as Stage[];

/** The stage after `stage`; null after the last. */
export const nextStage = (stage: Stage): Stage | null => ORDER[ORDER.indexOf(stage) + 1] ?? null;
