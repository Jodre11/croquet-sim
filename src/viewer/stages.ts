/**
 * The stages a shot is made in, in order, one open at a time
 * (docs/superpowers/specs/2026-12-28-three-stages-design.md).
 */
export const STAGES = {
    aim: { name: "Aim" },
    setUp: { name: "Set-up" },
    swing: { name: "Swing" },
} as const;
export type Stage = keyof typeof STAGES;

const ORDER = Object.keys(STAGES) as Stage[];

/** The stage after `stage`; null after the last. */
export const nextStage = (stage: Stage): Stage | null => ORDER[ORDER.indexOf(stage) + 1] ?? null;
