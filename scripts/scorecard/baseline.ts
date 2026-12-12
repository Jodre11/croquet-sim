/**
 * The scorecard's committed baseline (reality scorecard design §7): the card of the adopted model. The standing guard
 * (tests/engine/scorecard.test.ts) fails when a target's band class worsens against it. A deliberate change re-runs the
 * card and points BASELINE at the new record in the same commit, naming each moved target in the commit and the gap
 * register.
 */
export const BASELINE = "docs/superpowers/probes/scorecard/2026-12-12-half-roll-little-push.json";
