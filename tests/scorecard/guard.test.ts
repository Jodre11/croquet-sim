import { describe, expect, it } from "vitest";
import { BASELINE } from "../../scripts/scorecard/baseline";
import { readRecord, recordOf, runCard, tableOf } from "../../scripts/scorecard/run";
import { regressions, type Target } from "../../scripts/scorecard/score";
import { TARGETS } from "../../scripts/scorecard/targets";

const SLOW = Boolean(import.meta.env.SLOW_TESTS);

const number = (id: string): Target => ({
    id,
    job: "j",
    family: "table6",
    use: "fit",
    kind: "number",
    value: 1,
    sigma: 0.1,
    source: "test",
});
const clean = (id: string): Target => ({
    id,
    job: "j",
    family: "playability",
    use: "fit",
    kind: "clean",
    source: "test",
});

describe("the scorecard's standing guard (reality scorecard design §7)", () => {
    it("finds a band class that worsens, and passes one that holds or improves", () => {
        const targets = [number("a"), number("b"), number("c"), number("d")];
        // a: pass → near; b: near → miss; c: miss → pass; d: pass → pass, moved within its band.
        const before = { a: 1.05, b: 1.15, c: 1.5, d: 1.0 };
        const after = { a: 1.15, b: 1.25, c: 1.0, d: 1.09 };
        expect(regressions(targets, before, after).map((r) => r.id)).toEqual(["a", "b"]);
        expect(regressions(targets, before, after)[0]).toEqual({
            id: "a",
            before: { measured: 1.05, band: "pass" },
            after: { measured: 1.15, band: "near" },
        });
    });

    it("finds a clean stroke that stops being clean, and a target the run could not measure", () => {
        const targets = [clean("play"), number("gone")];
        expect(regressions(targets, { play: true, gone: 1 }, { play: false, gone: null }).map((r) => r.id)).toEqual([
            "play",
            "gone",
        ]);
    });

    it("has a baseline that measured every target of today's card", async () => {
        const baseline = await readRecord(BASELINE);
        const missing = TARGETS.map((t) => t.id).filter((id) => !(id in baseline.measured));
        expect(missing).toEqual([]);
        expect(baseline.errors).toEqual({});
    });

    // The whole card, about 80 s on eight workers (2026-12-05); every job in its own process, as scripts/scorecard.ts
    // runs it. A deliberate change re-baselines (scripts/scorecard/baseline.ts) in the same commit.
    it.runIf(SLOW)(
        "worsens no target's band class against the committed baseline",
        { timeout: 1_200_000 },
        async () => {
            const baseline = await readRecord(BASELINE);
            const record = recordOf("guard", {}, await runCard({}, undefined, baseline.jobSeconds));
            const worse = regressions(TARGETS, baseline.measured, record.measured);
            expect(worse, tableOf(record, baseline)).toEqual([]);
        },
    );
});
