import { describe, expect, it } from "vitest";
import { IMPACT_DT } from "../../src/engine/impact/integrate";
import { length } from "../../src/engine/math/vec3";
import { simulateShot } from "../../src/engine/shot";
import { DEFAULT_DRIVE, DEFAULT_JAB, DEFAULT_TIMING, PLAIN_STOP } from "../../src/engine/swing/profile";
import { ratioTargetsReference } from "../../src/reference/index";
import { buildContact } from "../../src/engine/swing/buildContact";
import type { StrokeTiming } from "../../src/engine/swing/types";
import { defaultWorld } from "../../src/engine/world";
import {
    backswingForContact,
    firstTouch,
    playRoutes,
    routesOf,
    strokeForContact,
    turfLimited,
} from "../../scripts/followThrough";
import { gugan5World, guganSetup, leanOf } from "../../scripts/ratioFit";
import { DEFAULT_CROQUET_GAP, canonicalSetup } from "./support/shot";

const WORLD = defaultWorld();
const SLOW = Boolean(import.meta.env.SLOW_TESTS);

/** A brake begun 60 ms early on the AC stop: the head stops short of the ball, so no face contact (traced). */
const NO_STRIKE: StrokeTiming = { arc: -0.06, hands: 0, dip: 0 };

/**
 * The AC stop's jab variant as a shot's grip (the user's account 9): the bottom hand lowered to 0.45 m, both grips
 * relaxed to 0.1, the AC stop's default grip until P2b.2b.2c.3a gate stage 2.
 */
const JAB_GRIP = { bottom: 0.45, gripTension: 0.1, bottomGrip: 0.1 } as const;

/** A brake begun 10 ms before contact, the dip coupled: an early pulse of stage 2's AC stop sweep. */
const EARLY_BRAKE: StrokeTiming = { arc: -0.01, hands: 0, dip: 0 };

// The solves' timeouts are 120 s: GitHub's runners beside the slow suite run them 2–4 times slower than locally, and
// more than twice as slow from one run to the next (2026-11-03).
describe("the follow-through harness (P2b.2b.2c.2d design §3.4)", () => {
    it("reads the first touch at the planned speed when nothing acts early", () => {
        // The drive at drive 0, on time: no pulse before contact, so the head meets the ball within a step's travel
        // of its planned speed.
        const setup = canonicalSetup("drive");
        const touch = firstTouch(setup, WORLD);
        expect(touch?.contactSpeed).toBeCloseTo(touch?.plannedSpeed ?? NaN, 2);
        expect(touch?.up).toBeCloseTo(setup.stroke.contact.up, 4);
        // The impact starts at the pose (START_GAP short), and the touch is read one step later, at the state
        // opening the first step in contact: the shaft has turned by about |ω|·dt since the stance's lean (traced:
        // 1.7995e-5 rad, that to 1e-15). 1 % covers ω's change over the step and round-off.
        const turn = length(buildContact(setup, WORLD).angularVelocity) * IMPACT_DT;
        expect(Math.abs((touch?.lean ?? NaN) - leanOf(setup, WORLD))).toBeLessThanOrEqual(1.01 * turn);
    });
    it("returns null for a stroke with no face contact", { timeout: 120_000 }, () => {
        // The impact runs to its cap (about 6 s locally) with the head short of the ball.
        // P2b.2b.2c.3a gate stage 2: the AC stop's grip retune (was the default grip): the stroke takes the jab
        // variant's grip. At the hands together and the firm top hand the brake never stops the head short: begun 60,
        // 80, 100, 120 or 150 ms (MAX_LEAD) early, the head meets the ball at 2.54–2.67 m/s.
        const setup = canonicalSetup("stop-ac", { stroke: { timing: NO_STRIKE, grip: JAB_GRIP } });
        expect(firstTouch(setup, WORLD)).toBeNull();
    });
    it("solves the stroke for a contact speed under an early brake", { timeout: 120_000 }, () => {
        // Drive −1 begun 10 ms early takes about half the head's speed before contact (traced: 1.53 m/s at the
        // body's θ_max with no intensity), so 3 m/s at the ball needs effort: strokeForContact's second regime.
        // About 8 s locally.
        const setup = canonicalSetup("stop-ac", { stroke: { timing: { arc: -0.01, hands: 0, dip: 0 } } });
        const touch = firstTouch(
            { ...setup, stroke: { ...setup.stroke, ...strokeForContact(setup, 3, WORLD) } },
            WORLD,
        );
        expect(touch?.contactSpeed).toBeCloseTo(3, 6);
        expect(touch?.plannedSpeed).toBeGreaterThan(3);
    });
    it("solves the backswing for a contact speed at the stroke's own intensity", { timeout: 120_000 }, () => {
        // About 4.5 s locally; 13.8 s and past 20 s on GitHub's runners beside the slow suite (2026-11-02).
        // P2b.2b.2c.3a gate stage 2: the AC stop's grip retune (was the default grip): the stroke takes the jab
        // variant's grip: at the hands together no backswing gives 3 m/s (the case below).
        const timing = { arc: -0.01, hands: 0, dip: 0 };
        const setup = canonicalSetup("stop-ac", { stroke: { timing, intensity: 1, grip: JAB_GRIP } });
        const backswing = backswingForContact(setup, 3, WORLD);
        const touch = firstTouch({ ...setup, stroke: { ...setup.stroke, backswing } }, WORLD);
        expect(touch?.contactSpeed).toBeCloseTo(3, 6);
        expect(touch?.plannedSpeed).toBeGreaterThan(3);
    });
    it("throws for a contact speed beyond the bracket, naming both ends", () => {
        expect(() => backswingForContact(canonicalSetup("stop-ac"), 40, WORLD)).toThrow(/m\/s.*m\/s/);
    });
    it("throws for a contact speed below the stroke's speed at no backswing, naming that speed", () => {
        // P2b.2b.2c.3a gate stage 2 (ruling 2026-10-28): at the hands together and the firm top hand full intensity
        // alone meets the ball at 3.19 m/s as the backswing goes to 0, so no backswing gives 3 m/s (was a backswing of
        // 7.4e-16 m, returned without throwing). Shapes design §8, ruling 19: at the stance 6° back, 3.55 m/s (was
        // 3.19 m/s at 5°).
        // Its bracket plays whole strokes: 6.6 s alone, 15.9 s beside the slow suite (2026-10-28), past the 15 s default.
        const timing = { arc: -0.01, hands: 0, dip: 0 };
        const setup = canonicalSetup("stop-ac", { stroke: { timing, intensity: 1 } });
        expect(() => backswingForContact(setup, 3, WORLD)).toThrow(/3 m\/s lies below .* 3\.5\d* m\/s/);
    }, 120_000);
    it("sets the AC stop's canonical stance at 6° back, 22.5 mm below the face's centre, and plays it", () => {
        // P2b.2b.2c.2d: the stance (was 6° at 20 mm). Jab heel friction design §10: the jab stance of §7 (3° back, at
        // the face's centre) withdrawn for this one, the ball struck on the up.
        const setup = canonicalSetup("stop-ac");
        expect(Math.abs(leanOf(setup, WORLD) - (-6 * Math.PI) / 180)).toBeLessThanOrEqual(1e-12);
        expect(setup.stroke.contact.up).toBe(-0.0225);
        const outcome = simulateShot(setup, defaultWorld());
        expect(outcome.motion.aborted).toBe(false);
        expect(outcome.impact.duration).toBeGreaterThan(0);
    });
    it("sets the stance's lean, contact and grips on Gugan's stroke", () => {
        const lean = (-6 * Math.PI) / 180;
        const setup = guganSetup("stop-ac", 3, 0.75e-3, { world: WORLD, lean, up: -0.025, grips: "drive" });
        expect(Math.abs(leanOf(setup, WORLD) - lean)).toBeLessThanOrEqual(1e-12);
        expect(setup.stroke.contact.up).toBe(-0.025);
        const drive = setup.profile.stance.drive;
        expect(setup.profile.stance["stop-ac"]).toMatchObject({
            bottom: drive.bottom,
            gripTension: drive.gripTension,
            bottomGrip: drive.bottomGrip,
        });
    });
    it("reads the turf's limit on the lean as the static pose gives it", () => {
        // The default mallet's AC stop at up −0.02 m (2026-10-24 pose check): 3.35 mm clear at −6°, 7.79 mm in the
        // turf at −8°. P2b.2b.2c.2d: the height is given, the canonical stop's now −0.0225 m (was −0.02 m).
        const at = (deg: number) =>
            turfLimited(
                guganSetup("stop-ac", 3, 0.75e-3, { world: WORLD, up: -0.02, lean: (deg * Math.PI) / 180 }),
                WORLD,
            );
        // Relaxing turf (engine 0.61.0): the ball sinks 0.06 mm deeper, so 3.29 (was 3.35) and 7.86 mm (was 7.79).
        expect(at(-6)).toBeCloseTo(3.29e-3, 4);
        expect(at(-8)).toBeCloseTo(-7.86e-3, 4);
    });
    it("solves Gugan's stroke for its contact speed on time", { timeout: 120_000 }, () => {
        // On time no pulse acts before contact, so the solved stroke meets the ball at the asked speed to the
        // bisection's resolution; the default backswing's head arrives at 2.9927 m/s (traced), so it is solved in
        // strokeForContact's second regime, the intensity. About 8 s locally.
        const setup = guganSetup("stop-ac", 3, 0.75e-3, { world: WORLD, contactSpeed: true });
        expect(Math.abs((firstTouch(setup, WORLD)?.contactSpeed ?? NaN) - 3)).toBeLessThanOrEqual(1e-6);
    });
    it("solves Gugan's stroke for its contact speed under an early brake", { timeout: 240_000 }, () => {
        // The AC stop's stage 2 setup (Gugan's mallet, PLAIN_STOP's stance on its grips) under a brake begun
        // before contact: the pulse takes speed before the ball, so the stroke is solved for the speed at the ball,
        // not the planned one, and the planned speed lies above it. About 18 s locally, Gugan's mallet's solve
        // included.
        const { lean, up } = PLAIN_STOP;
        const setup = guganSetup("stop-ac", 3, 0.75e-3, {
            world: WORLD,
            gugan: true,
            jab: 0,
            lean,
            up,
            grips: "stop-ac",
            timing: EARLY_BRAKE,
            drive: -1,
            contactSpeed: true,
        });
        expect(setup.stroke.timing).toEqual(EARLY_BRAKE);
        expect(setup.stroke.drive).toBe(-1);
        const touch = firstTouch(setup, WORLD);
        expect(Math.abs((touch?.contactSpeed ?? NaN) - 3)).toBeLessThanOrEqual(1e-6);
        expect(touch?.plannedSpeed).toBeGreaterThan(3);
    });
    // A slow test: Gugan's mallet is solved and the stroke bisected for its contact speed. About 18.6 s locally.
    // P2b.2b.2c.3a: one law after contact, the AC stop's loose hands (γ_T = g_B = 0.1) fed a tenth of their moment
    // shares through their hand–arm chains and flexed at k·0.1 and c·√0.1, where the swing law's top damper held the
    // head; the brake reached the head late and the head sank into the turf, so the ratio fell to 6.3545 against
    // 7.15 ± 0.6 (was 6.66). P2b.2b.2c.3a gate stage 2: the AC stop's grip retune (was it.fails at 6.3545): 6.6029 with
    // the hands together (γ_T 1, g_B 0.1), the head clear of the turf through the impact and only rubbing it in the
    // follow-through. The pass sits on the stop's step-sensitive high branch (squeezeConvergence.test.ts).
    // Shapes design §8, ruling 19: the stance 6° back (was 6.6029 at 5°), 6.913, a branch the step no longer flips.
    // Gap G3 (gap register, 2026-11-16): 5.354 after amendments 5–7. The user's ruling (2026-11-17): Gugan 5 is a
    // check, played on its own balls (e 0.772); there the stop reads 5.66, below the band, so this test is marked as a
    // known failure while Gugan 4's filmed stops (Table 5) stay the fit's.
    // Jab heel friction design §10 (was it.fails at 5.59 against 7.15): Gugan 5's target is the lowest seven's
    // 5.64 ± 0.6, his "more realistic target"; the stop struck on the up with its 5 mm jab from 5 ms early reads 5.81.
    // About 40 s alone; past 120 s beside the scorecard's card run (2026-12-05).
    // Gap register G3 (user ruling 2026-12-06): Gugan 5 plays on its own lawn, its friction uniform (c 0, was Gugan 4's
    // court's 0.27); the stop reads 6.95 (5.81 on the old lawn), and the target is the twelve's mean, 7.15, again
    // (user ruling 2026-12-06).
    it.runIf(SLOW)(
        "keeps the canonical AC stop's Gugan 5 stop within the band at 3 m/s contact speed",
        { timeout: 300_000 },
        () => {
            // The stop at the canonical stance (lean 6° back, 22.5 mm below the face's centre) and timing (on time, so
            // the brake acts with the strike), on Gugan's mallet solved at that stance and the AC stop's own grips, at
            // the croquet gap Gugan measured: the ratio of the croqueted ball's travel to the striker's must stay
            // within the mean's standard error of his 7.15 (the lowest seven's 5.64 from 2026-12-05 to 2026-12-06). The
            // stance was set so that the head does not damage the turf (6.66 here; 7.34 at 6° and 20 mm, which dug 3.6 mm deep), not to match the ratio. Engine 0.47.0:
            // Gugan 5's stops are jab stops, played with the AC stop's default jab (5.59; 4.86 without). Jab heel
            // friction design §10: the jab 5 mm from 5 ms early, the head still rising at the ball (5.81).
            const target = ratioTargetsReference["stop-ac"].ratio;
            const canonical = canonicalSetup("stop-ac", { world: WORLD });
            const setup = guganSetup("stop-ac", 3, DEFAULT_CROQUET_GAP, {
                world: WORLD,
                gugan: true,
                jab: DEFAULT_JAB["stop-ac"] ?? 0,
                lean: leanOf(canonical, WORLD),
                up: canonical.stroke.contact.up,
                grips: "stop-ac",
                timing: DEFAULT_TIMING["stop-ac"],
                drive: DEFAULT_DRIVE["stop-ac"],
                contactSpeed: true,
            });
            const { routes } = playRoutes(setup, gugan5World(WORLD));
            expect(Math.abs(routes.ratio - target.value)).toBeLessThanOrEqual(0.6);
        },
    );
    // Reality scorecard design §7: Gugan 5's drive band, never asserted until now, played as the card plays it
    // (scripts/scorecard/jobs.ts gugan5): no push, the canonical stance, timing and drive, on Gugan's mallet, balls and
    // lawn. Gap register G3 (user ruling 2026-12-06; was it.fails at 3.77 on Gugan 4's court's speed slope): on Gugan
    // 5's uniform friction 4.36 against 4.23 ± 0.2.
    it.runIf(SLOW)(
        "keeps the canonical drive's Gugan 5 ratio within the band at 3 m/s contact speed",
        { timeout: 120_000 },
        () => {
            const target = ratioTargetsReference.drive.ratio;
            const canonical = canonicalSetup("drive", { world: WORLD });
            const setup = guganSetup("drive", 3, DEFAULT_CROQUET_GAP, {
                world: WORLD,
                gugan: true,
                guideEffort: 0,
                lean: leanOf(canonical, WORLD),
                up: canonical.stroke.contact.up,
                grips: "drive",
                timing: DEFAULT_TIMING.drive,
                drive: DEFAULT_DRIVE.drive,
                contactSpeed: true,
            });
            const { routes } = playRoutes(setup, gugan5World(WORLD));
            expect(Math.abs(routes.ratio - target.value)).toBeLessThanOrEqual(0.2);
        },
    );
    it("shares the canonical drive's strike among its taps", () => {
        // Every tap's impulse along aim over m_ball·w₁. The face's impulse on the striker's ball also carries the
        // croqueted ball's momentum through the balls' contact, so over the taps it is m_ball·(w₁ + v₂): the shares
        // sum to 1 + v₂/w₁ within 1 % (traced: 2.991 against 2.978).
        const setup = canonicalSetup("drive");
        const { routes, read } = playRoutes(setup, WORLD);
        expect(routesOf(setup, WORLD)).toEqual(routes);
        expect(routes.taps.length).toBeGreaterThan(0);
        const sum = routes.taps.reduce((total, tap) => total + tap.share, 0);
        expect(Math.abs(sum / (1 + (read?.v2 ?? NaN) / (read?.w1 ?? NaN)) - 1)).toBeLessThanOrEqual(0.01);
    });
});
