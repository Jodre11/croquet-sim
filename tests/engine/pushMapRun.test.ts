import { describe, expect, it, vi } from "vitest";
import { findFirmness } from "../../scripts/firmness";
import { openWorld, opened } from "../../scripts/openLawn";
import { MAP_LAWNS } from "../../scripts/pushMap";
import { bodyBackswing, mapSetup, maxPower, playSample, runClass, textBook } from "../../scripts/pushMapRun";
import { ratioOf } from "../../scripts/ratioFit";
import type { FaultReport } from "../../src/engine/faults";
import type { OnPoint } from "../../src/engine/impact/band";
import { faceKey } from "../../src/engine/impact/contacts";
import { PROJECTION_HALT_MARGIN } from "../../src/engine/impact/simulateImpact";
import type { FollowFlag, FollowThrough } from "../../src/engine/impact/integrate";
import { PRACTICE_PASSES } from "../../src/engine/impact/practice";
import { faceHalfHeight } from "../../src/engine/impact/shape";
import type { ImpactEvent, ImpactResult } from "../../src/engine/impact/types";
import type { BallId } from "../../src/engine/types";
import { simulateShot } from "../../src/engine/shot";
import { simulateFreeMotion } from "../../src/engine/simulate";
import { headShapeOf, plannedSpeed, stanceLean } from "../../src/engine/swing/buildContact";
import { defaultProfile } from "../../src/engine/swing/profile";
import { swingReference } from "../../src/reference/index";
import { PASS_SPLIT, canonicalSetup } from "./support/shot";

// A spy that plays through, so the free motion's runs can be counted (Task B2).
vi.mock("../../src/engine/simulate", async (importOriginal) => {
    const actual = await importOriginal<typeof import("../../src/engine/simulate")>();
    return { ...actual, simulateFreeMotion: vi.fn(actual.simulateFreeMotion) };
});

const DEG = Math.PI / 180;
const WORLD = openWorld();

/** The power p at which the text book's backswing is the type's defaultBackswing (decision 1: p ≤ 1 is p·h_body). */
function canonicalPower(): number {
    const setup = mapSetup("half-roll", textBook("half-roll"), 1);
    return swingReference["half-roll"].defaultBackswing.value / bodyBackswing(setup, WORLD);
}

describe("one plan's run (P2b.2b.2c.3b plan Task 3)", () => {
    it("reads the half roll's text book from the preset, and the pass roll's split as canonicalSetup's", () => {
        const plan = textBook("half-roll");
        const stance = defaultProfile.stance["half-roll"];
        const { mallet } = defaultProfile;
        const lean = stanceLean(stance.handsAhead, stance.top, 0, {
            ballRadius: WORLD.ball.radius,
            headLength: mallet.headLength,
            faceHalfHeight: faceHalfHeight(headShapeOf(mallet.head)),
        });
        expect(Math.abs(plan.lean - lean)).toBeLessThanOrEqual(1e-12);
        expect([plan.drive, plan.handReach, plan.window, plan.onset, plan.split]).toEqual([0.25, 0.025, 0.02, 0, 0]);
        expect(textBook("pass-roll").split).toBe((PASS_SPLIT * Math.PI) / 180);
    });

    it("ties the power to today's canonical: the default backswing plans 3 m/s", () => {
        // The feet are given explicitly and read back through the arc, and the lean through the hands, so the plan
        // agrees with the canonical to round-off, not to the bit.
        for (const type of ["half-roll", "full-roll", "pass-roll"] as const) {
            const base = mapSetup(type, textBook(type), 1);
            const p = swingReference[type].defaultBackswing.value / bodyBackswing(base, WORLD);
            expect(p).toBeGreaterThan(0);
            expect(p).toBeLessThan(1);
            const speed = plannedSpeed(mapSetup(type, textBook(type), p), WORLD);
            expect(Math.abs(speed - 3) / 3).toBeLessThanOrEqual(1e-6);
        }
    });

    it("holds h_body to the head's rise limit, the full and pass rolls at it (firmness design §3)", () => {
        // The half roll, played like a drive since the user's ruling of 2026-11-23, is held by the body's backswing
        // angle below the rise limit.
        const limit = defaultProfile.body.headRiseLimit;
        expect(bodyBackswing(mapSetup("half-roll", textBook("half-roll"), 1), WORLD)).toBeLessThan(limit);
        for (const type of ["full-roll", "pass-roll"] as const) {
            const h = bodyBackswing(mapSetup(type, textBook(type), 1), WORLD);
            expect(h).toBeLessThan(limit);
            expect(Math.abs(h - limit) / limit).toBeLessThanOrEqual(1e-8);
        }
    });

    it("plays the text book at the canonical power as the canonical half roll plays", () => {
        const p = canonicalPower();
        const sample = playSample("half-roll", textBook("half-roll"), p, [10], "preset");
        const canonical = opened(canonicalSetup("half-roll"));
        const ratio = ratioOf(canonical, simulateShot(canonical, WORLD).motion);
        expect(sample.klass).toBeNull();
        expect(sample.reason).toBeNull();
        const read = sample.byLawn[10];
        expect(read).toBeDefined();
        expect(Math.abs((read?.ratio ?? NaN) - ratio) / ratio).toBeLessThanOrEqual(1e-6);
        expect(read?.range).toBeGreaterThan(0);
        expect(sample.strokeEffort).toBeGreaterThan(0);
        expect(sample.strokeEffort).toBeLessThan(100);
        expect(sample.pushEffort).toBeGreaterThan(0);
        expect(sample.pushEffort).toBeLessThanOrEqual(100);
        expect(sample.pushImpulse).toBeGreaterThan(0);
        // The half roll's slope swings (λ 0, the user's ruling of 2026-11-23), so the hands supply no couple.
        expect(sample.coupleShare).toBe(0);
        // In the band on its first pass (P2b.2b.2c.3b.1 design §4).
        expect(sample.passes).toBe(1);
    });

    it("records a plan the engine rejects as unreachable, keeping the engine's message (Review Focus 1)", () => {
        const sample = playSample("half-roll", { ...textBook("half-roll"), feet: 2 }, canonicalPower(), [10]);
        expect(sample.klass).toBe("unreachable");
        expect(sample.reason).toContain("stroke.feet");
        expect(Number.isNaN(sample.byLawn[10]?.range ?? NaN)).toBe(true);
    });

    it("bisects the most power a weak bottom grip holds (Review Focus 2)", () => {
        // On the full roll, whose slope is held (the half roll's swings since the user's ruling of 2026-11-23; the
        // couples below were measured on the half roll). A bottom grip of 0.1 shrinks C = min(γ_T, g_B)·F_max·(r − b) tenfold, from 167.5 to 16.7 N·m. The text
        // book's held slope needs a peak couple of about 12.2 N·m at p = 1 and 29.4 N·m at p = 2 (measured while
        // building this test), so p = 1 plans and p = 2 throws the downswing's RangeError. The plan's g_B 0.01 makes
        // C 1.67 N·m, past which p = 1 also fails (the next test). Those couples were measured on h_body's 1.02 m;
        // under the head's 0.48 m rise limit (firmness design §3) the bisection still lands in (1, 2).
        const over = { stance: { bottomGrip: 0.1 } };
        const plan = textBook("full-roll");
        const most = maxPower("full-roll", plan, WORLD, over);
        expect(most).toBeGreaterThan(1);
        expect(most).toBeLessThan(2);
        expect(Number.isFinite(plannedSpeed(mapSetup("full-roll", plan, most, over), WORLD))).toBe(true);
        // The bisection stops at the couple's edge: a hair above it the grip no longer holds.
        expect(() => plannedSpeed(mapSetup("full-roll", plan, most + 1e-6, over), WORLD)).toThrow(
            /the grip cannot hold/,
        );
        expect(() => plannedSpeed(mapSetup("full-roll", plan, most + 1e-6, over), WORLD)).toThrow(RangeError);
    });

    it("bisects below p = 1 when p = 1 fails, returning a power that plans or NaN (Review Focus 2)", () => {
        // A bottom grip of 0.01 makes C 1.67 N·m, below the couple at p = 1 (12.2 N·m). Below 1 the couple is not
        // monotone in p (about 2.36 N·m at p = 0.2, 2.03 at 0.4, 5.40 at 0.6: the reviewer's figures), so the
        // bisection may find no power; whatever it returns plans.
        const over = { stance: { bottomGrip: 0.01 } };
        const plan = textBook("full-roll");
        const most = maxPower("full-roll", plan, WORLD, over);
        if (!Number.isNaN(most)) {
            expect(most).toBeGreaterThan(0);
            expect(most).toBeLessThan(1);
            expect(Number.isFinite(plannedSpeed(mapSetup("full-roll", plan, most, over), WORLD))).toBe(true);
        }
    });

    it("rejects an `over` that gives a world or a stroke", () => {
        expect(() => mapSetup("half-roll", textBook("half-roll"), 0.5, { world: WORLD })).toThrow(/mapSetup/);
        expect(() => mapSetup("half-roll", textBook("half-roll"), 0.5, { stroke: { drive: 0 } })).toThrow(/mapSetup/);
    });

    it("grades a lean past the on-point limit as a mishit", () => {
        const sample = playSample(
            "half-roll",
            { ...textBook("half-roll"), lean: 50 * DEG },
            canonicalPower(),
            [10],
            "preset",
        );
        expect(sample.klass).toBe("mishit");
        expect(sample.reason).toContain("on-point limit");
    });

    it("grades the full roll's text book at its canonical power as played: practice lands it in one pass", () => {
        // Measured while building Task 3: the canonical full roll's follow-through raised follow-turf-yield, which
        // decision 5 lists under turf, and nothing earlier in the order applied. P2b.2b.2c.3b.1 design §2, §5 (was
        // turf, follow-turf-yield): the arms' full hold and the bottom hand kept on change the contact, and the head
        // then met the ball off its face (impact-off-face, a mishit; ratio 2.07 on the 10 s lawn). P2b.2b.2c.3b.1
        // plan Task 7: played through practice, its three passes end off point (the lean about 49°, past the 45°
        // limit; ratio 3.70 on the 10 s lawn), so it reads unpractised. A known gap, for the plan's Task 8 and the
        // user; this pins what the engine does, not what the spec's acceptance asks.
        // Shapes plan Task 5: the push's pitch hold (was unpractised, off point). Held at its planned pitch through the
        // push, the lean no longer runs away: practice lands it in two passes, unflagged, at ratio 1.11 on the 10 s lawn.
        // Shapes design §8, ruling 12: the hands guide the mallet to their apex (was ratio 1.112). Carried at its held
        // pitch, the face stays on the striker's ball to 192 ms rather than 102 ms, and the ratio rises to 1.211.
        // Ruling 13: let go from the push's end over the hands' rise, the ratio is 1.215. Ruling 14: the top hand
        // stops, and with the full roll's muted follow-through (0 s) the bottom hand brakes the head's turn to rest
        // over HAND_EASE and holds it. Practice lands it in three passes (was two), unflagged, and the ratio rises to
        // 1.567, the striker's ball carried less far. Ruling 16: the push's acceleration fitted, its default drive 0.25
        // over 80 ms pulses (DEFAULT_WINDOW), the ratio falls to 1.161, inside the band 1.0–1.2. Hands-from-lean
        // design §3: the law's hands, the bottom a finger and a ring above the socket; the ratio 1.194 (was 1.161).
        // Flat push design, amendments 1–4: the head pushed flat, the finish's gentler ease and practice's push
        // correction withdrawn at the impact's end; practice lands it in two passes (was three), the ratio 1.068.
        // Speed-dependent lawn design: the ratio 1.057. Roll launch design §3.1 (was two passes, ratio 1.057, range
        // 6.02 m): the hands re-anchor at the departure, 0.66 ms in, so the push no longer carries the ball (impulse
        // 2.28 to 0.0045 N·s); one pass, the ratio 1.173, range 3.09 m (Gugan's C3F and C3P travel 3.7 m at U 2.7–3.1).
        // Roll launch design §3.1c–e (was 1.173): the path restarted at the head's speed once the parting has held, and
        // the push's pitch hold ended there; the face no longer carries the striker's ball after the strike, and the
        // ratio is 1.606, range 2.24 m, out of the band 1.0–1.2. The ball's topspin at the read is 10–48 % of rolling
        // against Gugan's 87–100 %: a known gap, for amendment 8 (the user's "Keep A5–7, fix topspin next", 2026-11-16).
        // Roll launch design §3.1f, amendment 8 (was 1.606, range 2.24 m): the face's friction fitted to C3F's topspin
        // (0.38, was 0.5) and the balls' to C10H's croqueted ball (0.16, was 0.06); one pass, the ratio 1.156, range
        // 2.51 m, back in the band 1.0–1.2.
        // Restart confirmation design (was 1.156 at a 1 ms hold): the 0.5 ms hold reads the gap before the face's
        // re-catch, so the hands no longer drive the striker's ball on after it; the ratio 1.335, out of the band
        // 1.0–1.2. Recorded for the refit (gap register G2), not tuned. Primed push design, amendment 1 (was 1.335):
        // the hands press at F_push while on the ball, 1.306.
        // Soft follow-through design §2.1 (was one pass, lawful, 1.306): the follow-through's catch is seen, the head's
        // edge on the striker's ball at 378.7 ms; unpractised (impact-off-face) after three passes, ratio 1.025.
        // Soft follow-through design §2.3 (was unpractised, impact-off-face, three passes, ratio 1.025; the user's
        // "Accept the move", 2026-11-20): the shorter finish brings the face, not the edge, back onto the ball, a
        // second hit; unlawful (29.1.6.1) in one pass, ratio 1.001.
        // Soft follow-through design §2.4 (was unlawful, 29.1.6.1, ratio 1.001): the finish re-timed so the head never
        // outpaces the striker's ball; lawful in one pass, ratio 1.306, as before §2.1 (register G2's gap).
        // Gap register, the third refit (engine 0.42.0; was 1.3055): lawful in one pass, ratio 1.2527, just above the
        // band 1.0–1.2; the grip period the fit asked for (25 ms against 0.08 s) is what took it to 1.15.
        // Gap register G2, the strike's grip (engine 0.44.0; was 1.2527): the push's pitch hold at 20 ms and 1.25 times
        // its couple, lawful in one pass, ratio 1.1098, in the band. Second contact design §9 (engine 0.50.0; the full roll's push from 10 ms before contact at drive 1,
        // was 1.1098): lawful in one pass, ratio 1.0340, in the band. Hands after the strike design §4 (engine 0.52.0;
        // was 1.0340): the head kept from outpacing the ball from its departure, ratio 1.0346. Impact drag design (engine 0.56.0): the lawn's
        // resistance on the balls through the impact, ratio 1.0413.
        const base = mapSetup("full-roll", textBook("full-roll"), 1);
        const p = swingReference["full-roll"].defaultBackswing.value / bodyBackswing(base, WORLD);
        const sample = playSample("full-roll", textBook("full-roll"), p, [10], "preset");
        expect(sample.klass).toBeNull();
        expect(sample.reason).toBeNull();
        expect(sample.passes).toBe(1);
        // Turf refit (engine 0.59.0; ball–turf sliding 0.7304, was 0.6654): 1.0332.
        // Hands from the film (engine 0.60.0): 1.0327 (was 1.0332).
        // Relaxing turf (engine 0.61.0): 1.0184 (was 1.0327).
        // Yielding hands and the steeper descent (engine 0.62.0): 1.0459 (was 1.0184).
        // The hands' catch-up (engine 0.64.0): 1.0447 (was 1.0459).
        // The grip no longer firms in the strike (engine 0.65.0): 1.1906 (was 1.0447).
        // The hands let the ball go (engine 0.66.0): 1.1441 (was 1.1906).
        // Measured friction (engine 0.67.0): 1.0012 (was 1.1441).
        // The turf's grip damped harder (engine 0.69.0): 1.0075 (was 1.0012).
        expect(sample.byLawn[10]?.ratio).toBeCloseTo(1.0075, 4);
    });

    it("plays the half roll's text book at its canonical power at ratio 1.943", () => {
        // Shapes design §8, ruling 15: the half roll's hold firmness, 0.1, is bisected to ratio 2.0 (was 1.041 at the
        // grip's whole couple, the striker's ball driven on too far). Hands-from-lean design §4: the bottom hand half
        // the shaft down (was 0.42 m), the hold kept, not refitted; the ratio 2.099 (was 2.0).
        // Speed-dependent lawn design: the ratio 1.932 (was 2.099). Roll launch design §3.1: the hands re-anchor at
        // the departure; the ratio 2.019 (was 1.932). Roll launch design §3.1c–e: 2.016. Amendment 8 (was 2.016): the
        // faces' and balls' friction fitted, 1.770, range 1.87 m. The croqueted ball's backspin shortens it while the
        // striker's ball runs on (Gugan's C3H and C10H: w1/U 0.38–0.40, the model's 0.40–0.44): a known gap.
        // Restart confirmation design (was 1.770 at a 1 ms hold): 1.782. Primed push design, amendment 1 (was 1.782): the
        // hands press at F_push while on the ball, 1.757. Gap register, the third refit (engine 0.42.0; was 1.757):
        // 1.644, in the band 1.4–2.5. Gap register G2, the strike's grip (engine 0.44.0; was 1.644): 1.638. User
        // ruling 2026-11-23 (engine 0.45.0; was 1.638): played like a drive with a little push, the bottom hand halfway to the head.
        const base = mapSetup("half-roll", textBook("half-roll"), 1);
        const p = swingReference["half-roll"].defaultBackswing.value / bodyBackswing(base, WORLD);
        const sample = playSample("half-roll", textBook("half-roll"), p, [10], "preset");
        expect(sample.klass).toBeNull();
        // Impact drag design (engine 0.56.0): 1.600 (was 1.604), the lawn's resistance on the balls through the impact.
        // User ruling 2026-12-13 (engine 0.58.0; was 1.600): the arms swing (pendulum share 0.1), the head arriving
        // almost level rather than 19° down, so the striker's ball no longer overspins in the bed: 1.691.
        // Turf refit (engine 0.59.0; ball–turf sliding 0.7304, was 0.6654): 1.677.
        // Hands from the film (engine 0.60.0): the bottom hand at 0.57 of the shaft, 1.737 (was 1.677).
        // Relaxing turf (engine 0.61.0): 1.877 (was 1.737).
        // The hands' catch-up (engine 0.64.0): 1.872 (was 1.877).
        // The grip no longer firms in the strike (engine 0.65.0): 1.880 (was 1.872).
        // The hands let the ball go (engine 0.66.0): 1.864 (was 1.880), its follow-through length 0 (was 0.2 s).
        // User ruling 2026-12-26 (engine 0.68.0; was 1.864): the top hand near still again, pendulum share 0.9, and
        // soft hands follow the ball and press no more once it has left the face: 1.856.
        // The turf's grip damped harder (engine 0.69.0): 1.943 (was 1.856).
        expect(sample.byLawn[10]?.ratio).toBeCloseTo(1.943, 3);
    });

    it("plays the pass roll's text book at its canonical power, the head kept off the ball, just passing", () => {
        // Shapes design §8, ruling 17: a full roll with a 4° split, its 32° lean and a subtly punchier push (drive 0.5
        // over 60 ms pulses); was its own 15 ms punch at a 20° split, unlawful (29.1.6.1) at ratio 0.418. Ruling 18:
        // its follow-through 0.1 s keeps the head off the turf (was 0.3 s: ratio 0.814 in two passes). Hands-from-lean
        // design §2: the fisted hands, the bottom on the ring; the ratio 0.931 (was 0.859). Flat push design,
        // amendments 1–4: two passes (was three), the ratio 0.884; amendments 5–6: 0.8835. Speed-dependent lawn
        // design: 0.8946. Roll launch design §3.1 (was two passes, 0.8946, range 6.78 m): the hands re-anchor at the
        // departure and the push no longer carries the ball; one pass, 1.165, range 3.06 m. Above 1, past Gugan 5's
        // 0.83, but inside Gugan 4's filmed pass rolls (L2/L1 0.94–1.21). Roll launch design §3.1c–e (was 1.165):
        // 1.6266, range 2.19 m, past them, with the full roll's topspin gap (amendment 8). Amendment 8 (was 1.6266):
        // the faces' and balls' friction fitted, 1.1235, range 2.56 m, inside Gugan 4's again.
        // Restart confirmation design (was 1.1235 at a 1 ms hold): the hands no longer drive the striker's ball on after
        // the face's re-catch; 1.2853, past Gugan 4's filmed pass rolls. Recorded for the refit (gap register G2).
        // Primed push design, amendment 1 (was 1.2853): the hands press at F_push while on the ball, 1.2426.
        // Soft follow-through design §2.1 (was one pass, lawful, 1.2426): the follow-through's catch is seen, the face
        // on the striker's ball at 434.1 ms and the edge at 446.2 ms; unpractised (impact-off-face) after three passes,
        // ratio 1.0484. Soft follow-through design §2.3 (was unpractised after three passes, ratio 1.0484; the user's
        // "Accept the move", 2026-11-20): the face back on the ball, a second hit; unlawful (29.1.6.1) in one pass,
        // ratio 1.0421. Soft follow-through design §2.4 (was unlawful, 29.1.6.1, ratio 1.0421): the finish re-timed so
        // the head never outpaces the striker's ball; lawful in one pass, ratio 1.2426, as before §2.1.
        // Gap register, the third refit (engine 0.42.0; was 1.2426): lawful in one pass, ratio 1.1937, still past the
        // coaches' 0.99 (register G2). Gap register G2, the strike's grip (engine 0.44.0; was 1.1937): lawful in one
        // pass, 1.0518, nearer the coaches' 0.99. Gap register, "The pass roll doesn't pass" (engine 0.46.0; was 1.0518):
        // the hands push from 10 ms before contact over 30 ms at 36°; lawful in one pass, 0.9642, inside the coaches'.
        // Hands after the strike design §4 (engine 0.52.0; was 0.9642): 0.9662, still inside. Impact drag design (engine 0.56.0): 0.9560.
        const base = mapSetup("pass-roll", textBook("pass-roll"), 1);
        const p = swingReference["pass-roll"].defaultBackswing.value / bodyBackswing(base, WORLD);
        const sample = playSample("pass-roll", textBook("pass-roll"), p, [10], "preset");
        expect(sample.klass).toBeNull();
        expect(sample.reason).toBeNull();
        expect(sample.passes).toBe(1);
        // Turf refit (engine 0.59.0; ball–turf sliding 0.7304, was 0.6654): 0.9562.
        // Hands from the film (engine 0.60.0): 0.9531 (was 0.9562).
        // Relaxing turf (engine 0.61.0): 1.0455 (was 0.9531): it no longer passes at this power,
        // accepted with the turf (user ruling 2026-12-23).
        // Yielding hands and the steeper descent (engine 0.62.0): 1.0365 (was 1.0455), still just short of passing.
        // Lean 38.5° (engine 0.63.0, user ruling 2026-12-24: it must pass, if only just): 0.9825 (was 1.0365 at 36°).
        // The hands' catch-up (engine 0.64.0): 0.9742 (was 0.9825), still passing.
        // The grip no longer firms in the strike (engine 0.65.0): 0.9890 (was 0.9742), passing by a hair.
        // The hands let the ball go (engine 0.66.0): 0.9587 (was 0.9890).
        // Measured friction (engine 0.67.0): 0.9259 (was 0.9587), at 36° again.
        // The turf's grip damped harder (engine 0.69.0): 0.9369 (was 0.9259).
        expect(sample.byLawn[10]?.ratio).toBeCloseTo(0.9369, 4);
    });

    it(
        "plays the full roll's text book at p = 2: its hand reaches the grip's limit only inside the strike",
        { timeout: 60_000 },
        () => {
            // Shapes design §8, ruling 14 (was unreachable, §2's hands' finish swinging past the quarter turn of their
            // 1.5 m arc): the top hand now stops within V·HAND_EASE/2 of the push's end, well short of it, so the impact
            // is played. Firmness design §3: h_body is now the head's 0.48 m rise (was 2.77 m), so at p = 1.5 (intensity 0.5)
            // the head slides off the face (unpractised) and at p = 2 (intensity 1) a hand reaches its grip's limit.
            // Gap register G2 (the user's ruling, 2026-11-17): that limit is reached inside the strike, the strike's
            // shock, so the stroke plays (was superhuman): ratio 1.447 on the 10 s lawn at the preset hold, past the
            // full roll's band (1.619 at the found hold). Primed push design, amendment 1 (was 1.447): 1.426.
            // Gap register, the third refit (engine 0.42.0; was 1.426): 1.307. Gap register G2, the strike's grip
            // (engine 0.44.0; was 1.307): 1.271. Second contact design §9 (engine 0.50.0; the full roll's push from 10 ms before contact at drive 1,
            // was 1.271): 1.256. Impact drag design (engine 0.56.0): 1.254.
            const sample = playSample("full-roll", textBook("full-roll"), 2, [10], "preset");
            expect(sample.klass).toBeNull();
            // Turf refit (engine 0.59.0; ball–turf sliding 0.7304, was 0.6654): 1.244.
            // Hands from the film (engine 0.60.0): the top hand higher at full power, 1.314 (was 1.244).
            // Relaxing turf (engine 0.61.0): 1.377 (was 1.314).
            // Yielding hands and the steeper descent (engine 0.62.0): 1.326 (was 1.377).
            // The hands' catch-up (engine 0.64.0): 1.297 (was 1.326).
            // The grip no longer firms in the strike (engine 0.65.0): 1.328 (was 1.297).
            // The hands let the ball go (engine 0.66.0): 1.359 (was 1.328).
            // Measured friction (engine 0.67.0): 1.321 (was 1.359).
            // The turf's grip damped harder (engine 0.69.0): 1.331 (was 1.321).
            expect(sample.byLawn[10]?.ratio).toBeCloseTo(1.331, 3);
            expect(sample.firmness).toBe(defaultProfile.shape["full-roll"].holdFirmness);
        },
    );
});

describe("the map's found firmness (firmness design §5, A7 item 4)", () => {
    it("plays the full roll's text book at a tap, admissible at firmness 0", { timeout: 600_000 }, () => {
        // Gate 1's plan, p = 2, is no longer admissible at firmness 0: its head rides over the ball (plan B-d8). At a
        // tap, firmness 0 pins the ball, a contact that never ends (plan C-d1), so the search goes on to a firmer hold.
        // Hands-from-lean design §3: the law's hands (was 0.274092). Roll launch design §3.1: the hands re-anchor at
        // the departure (was 0.164499, then 0.054833, lawful). Roll launch design §3.1c–e: with the pitch hold ended at
        // the restart, no hold keeps the slow head off the ball: the play pushes it (29.1.6.1) to the cap at every
        // firmness, so the sample carries the search's class and no hold. Primed push design, amendment 1 (was
        // unlawful, 29.1.6.1, at every hold): the hands press while on the ball and nowhere else, so the head no
        // longer pushes it; the play is admissible at firmness 0, ratio 1.178, still to the follow-through's cap.
        // Soft follow-through design §2.1 (was admissible at firmness 0, ratio 1.178): the follow-through's catch past
        // the cap moves it once, and the impact is still open at the moved cap; unlawful (impact-cap) at every hold,
        // ratio 1.025. Soft follow-through design §2.2 (was followCap true): the reach scales with the contact speed,
        // so the tap's push now ends and its follow-through no longer runs to the cap; the play is otherwise as was.
        // Soft follow-through design §2.3 (was unlawful, impact-cap, at every hold, ratio 1.025): the tap's finish
        // shrinks to its floor share, and its head no longer holds the impact open; admissible at firmness 0, one
        // pass, ratio 1.175. Gap register, the third refit (engine 0.42.0; was 1.1745): 1.2430. Second contact design §9 (engine 0.50.0; the full roll's push from 10 ms before contact at drive 1,
        // was 1.2430): 1.0200. Hands after the strike design §4 (engine 0.52.0; was 1.0200): 1.0261. Soft brake design
        // §4 (engine 0.53.0; was 1.0261): the press scaled below 1.2 m/s, 1.1466, inside the band 1.0–1.2. Soft brake design §5 (engine 0.54.0; was 1.1466): 1.1309.
        // Impact drag design (engine 0.56.0): 1.0927, the lawn's resistance on the balls through the impact, still inside the band.
        const sample = playSample("full-roll", textBook("full-roll"), 0.1, [10]);
        expect(sample.klass).toBeNull();
        expect(sample.reason).toBeNull();
        expect(sample.passes).toBe(1);
        expect(sample.firmness).toBe(0);
        expect(sample.sigma).toBe(0);
        // Turf refit (engine 0.59.0; ball–turf sliding 0.7304, was 0.6654): 1.0909.
        // Hands from the film (engine 0.60.0): the top hand lower at a tap, 0.9872 (was 1.0909), just under the band 1.0–1.2.
        // Relaxing turf (engine 0.61.0): 1.0712 (was 0.9872), inside the band 1.0–1.2.
        // Yielding hands and the steeper descent (engine 0.62.0): 1.0610 (was 1.0712), still inside the band.
        // The hands let the ball go (engine 0.66.0): 1.0601 (was 1.0610).
        // Measured friction (engine 0.67.0): 1.0001 (was 1.0601), at the foot of the band.
        // Soft hands follow the ball and press no more once it has left the face (engine 0.68.0): 1.1762 (was 1.0001).
        // The turf's grip damped harder (engine 0.69.0): 1.1876 (was 1.1762).
        expect(sample.byLawn[10]?.ratio).toBeCloseTo(1.1876, 4);
        expect(sample.followCap).toBe(false);
    });

    // Gap register G2 (the user's ruling, 2026-11-17): a grip limit reached inside the strike is the strike's shock,
    // not superhuman, and the pass roll's text book at 1.6 now plays at firmness 0. No plan no hold admits is known;
    // restore with a new case.
    it.fails(
        "plays a plan no hold admits at σ_max, its class findFirmness's, its firmness null",
        { timeout: 600_000 },
        () => {
            // Gate 1: the pass roll's text book at p = 1.6 trips the grip limit at every firmness. Flat push design,
            // amendment 7: the half roll at 1.5, the example until then, now brakes within the grip.
            const plan = textBook("pass-roll");
            const sample = playSample("pass-roll", plan, 1.6, [10]);
            expect(findFirmness(mapSetup("pass-roll", plan, 1.6), WORLD)).toMatchObject({
                klass: sample.klass,
                reason: sample.reason,
            });
            expect(sample.klass).toBe("superhuman");
            expect(sample.firmness).toBeNull();
            expect(sample.sigma).toBeNull();
            expect(sample.passes).toBeGreaterThan(0);
        },
    );

    it("records no hold for an unplayed sample", () => {
        const sample = playSample("half-roll", { ...textBook("half-roll"), feet: 2 }, 0.5, [10]);
        expect(sample.firmness).toBeNull();
        expect(sample.sigma).toBeNull();
    });
});

describe("the free motion once per sample (plan Amendment B, Task B2; B-d6)", () => {
    it(
        "plays the full roll's found-hold sample at p = 1 as before, rolling the balls once per lawn",
        { timeout: 900_000 },
        () => {
            // Pinned before B2 from the search that rolled the balls on every lawn at each of its nine plays.
            // Hands-from-lean design §3: re-pinned on the law's hands (was ratio 1.331 on the 10 s lawn, firmness
            // 0.2986, σ 0.3375, no slip). Flat push design, amendments 1–4: re-pinned (was ratio 1.224 on the 10 s
            // lawn, firmness 0.2160, σ 0.24375, slipping). Amendments 5–6: re-pinned (was ratio 1.419 on the 10 s lawn,
            // firmness 0.1828, σ 0.20625). Speed-dependent lawn design: re-pinned (was ratio 1.256 on the
            // 10 s lawn). Roll launch design §3.1: re-pinned (was ratio 1.191 on the 10 s lawn, range 8.85 m, three
            // passes, firmness 0.1883, σ 0.2125): the push no longer carries the ball past the departure, and the
            // search finds no hold firmer than none. Roll launch design §3.1c–e: re-pinned (was two passes, ratio 2.045
            // on the 10 s lawn): one pass, ratio 2.054. Amendment 8: re-pinned (was ratio 2.054 on the 10 s lawn): the
            // faces' and balls' friction fitted, ratio 1.499. Restart confirmation design: re-pinned (was ratio 1.499 on
            // the 10 s lawn): the restart at a 0.5 ms hold, ratio 1.497. Primed push design, amendment 1: re-pinned
            // (was ratio 1.497 on the 10 s lawn, push effort 14.6 %, impulse 0.005 N·s): the hands press at F_push
            // while on the ball, ratio 1.447, push effort 100 %, impulse 0.387 N·s.
            // Soft follow-through design §2.1: re-pinned (was lawful in one pass, ratio 1.447 on the 10 s lawn, firmness
            // 0): the follow-through's catch is seen, the head's edge on the ball at 349.7 ms; unpractised
            // (impact-off-face) after three passes, ratio 1.001, no hold. The catch's own phase-2 runs (at
            // PROJECTION_HALT_MARGIN) are not the sample's. Soft follow-through design §2.3: re-pinned (was
            // unpractised, impact-off-face, three passes, ratio 1.001 on the 10 s lawn): the face back on the ball,
            // unlawful (29.1.6.1) in one pass, ratio 1.003. Soft follow-through design §2.4: re-pinned (was unlawful,
            // ratio 1.003 on the 10 s lawn, no hold): the finish re-timed so the head never outpaces the striker's
            // ball; lawful in one pass at firmness 0, ratio 1.447, as before §2.1. Gap register, the third refit
            // (engine 0.42.0): re-pinned (was ratio 1.447 on the 10 s lawn, impulse 0.387 N·s): lawful in one pass at
            // firmness 0, ratio 1.377, impulse 0.395 N·s. Second contact design §9 (engine 0.50.0): re-pinned (was
            // ratio 1.377 on the 10 s lawn, impulse 0.395 N·s): the push from 10 ms before contact at drive 1, lawful in
            // one pass at firmness 0, ratio 1.309, impulse 0.391 N·s. Hands after the strike design §4 (engine 0.52.0):
            // re-pinned (was ratio 1.3088 on the 10 s lawn, impulse 0.3914 N·s): ratio 1.3100, impulse 0.3909 N·s.
            // Impact drag design (engine 0.56.0): re-pinned (was ratio 1.3100 on the 10 s lawn): ratio 1.2978, the impulse unchanged.
            // Turf refit (engine 0.59.0; ball–turf sliding 0.7304, was 0.6654): re-pinned (was ratio 1.2978 on the
            // 10 s lawn, impulse 0.3909 N·s): ratio 1.2871, impulse 0.3905 N·s.
            // Hands from the film (engine 0.60.0): re-pinned (was ratio 1.2871 on the 10 s lawn, impulse 0.3905 N·s): ratio
            // 1.2891, impulse 0.3900 N·s.
            // Relaxing turf (engine 0.61.0): re-pinned (was ratio 1.2891 on the 10 s lawn, impulse 0.3900 N·s): ratio
            // 1.4678, impulse 0.3877 N·s.
            // Yielding hands and the steeper descent (engine 0.62.0): re-pinned (was ratio 1.4678
            // on the 10 s lawn, impulse 0.3877 N·s): ratio 1.4358, impulse 0.3928 N·s.
            // The hands' catch-up (engine 0.64.0): re-pinned (was ratio 1.4358 on the 10 s lawn): ratio 1.4342.
            // The hands let the ball go (engine 0.66.0): re-pinned (was ratio 1.4342 on the 10 s lawn, impulse 0.3932
            // N·s): ratio 1.4332, impulse 0.3928 N·s.
            // Measured friction (engine 0.67.0): re-pinned (was ratio 1.4332 on the 10 s lawn, impulse 0.3928 N·s):
            // ratio 1.3303, impulse 0.3872 N·s.
            // The turf's grip damped harder (engine 0.69.0): ratio 1.3518, impulse 0.4071 N·s.
            vi.mocked(simulateFreeMotion).mockClear();
            const sample = playSample("full-roll", textBook("full-roll"), 1, MAP_LAWNS);
            const rolled = vi
                .mocked(simulateFreeMotion)
                .mock.calls.filter(([, world]) => world.haltMargin !== PROJECTION_HALT_MARGIN);
            expect(rolled.length).toBe(MAP_LAWNS.length);
            expect(sample).toEqual({
                power: 1,
                klass: null,
                reason: null,
                byLawn: {
                    6: { range: 1.2603390600623356, ratio: 1.320974354399141, splitAtRest: 0 },
                    10: { range: 2.477837719404036, ratio: 1.3517611604109911, splitAtRest: 2.2940735148095115e-14 },
                    14: { range: 4.137179118758283, ratio: 1.3623451533560633, splitAtRest: 2.4044398405518e-14 },
                },
                strokeEffort: 32.65928293975887,
                pushEffort: 100,
                coupleShare: 0.010504421856677472,
                pushImpulse: 0.4070630000000039,
                effectVerdicts: { shipped: false, contactOnly: false },
                followCap: false,
                followSlip: false,
                passes: 1,
                firmness: 0,
                sigma: 0,
            });
        },
    );
});

/** A stub practised run reading only `events`, `flags` and the striker's first face contact at 10 ms. */
function stubRun(
    striker: BallId,
    events: readonly ImpactEvent[],
    flags: readonly FollowFlag[] = [],
): { readonly result: ImpactResult; readonly follow: FollowThrough } {
    const face = { start: 0.01, end: 0.011, peakForce: 1 };
    const result = { events, timeline: { [faceKey(striker)]: [face] } } as unknown as ImpactResult;
    return { result, follow: { flags } as unknown as FollowThrough };
}

describe("the push map practises (P2b.2b.2c.3b.1 plan Task 7)", () => {
    const setup = mapSetup("half-roll", textBook("half-roll"), 0.5);
    const ON: OnPoint = { behind: 0.01, height: 0, lean: 0, holds: true };
    const OFF: OnPoint = { behind: -0.01, height: 0, lean: 0, holds: false };
    const NONE: FaultReport = { findings: [] };

    it("classes a practised stroke with a miss and a turf read as unpractised, the miss its reason", () => {
        const turf = stubRun(setup.striker, [{ kind: "turf-yield", t: 0 }]);
        expect(runClass(setup, turf, NONE, ON, "turf-yield")).toEqual({ klass: "unpractised", reason: "turf-yield" });
        // In the band, or without a push (no miss), the turf read stands.
        expect(runClass(setup, turf, NONE, ON, null)).toEqual({ klass: "turf", reason: "turf-yield" });
    });

    it("classes a practised stroke with a miss and a mishit read as unpractised", () => {
        const miss = "off point: lean";
        expect(runClass(setup, stubRun(setup.striker, []), NONE, OFF, miss)).toEqual({
            klass: "unpractised",
            reason: miss,
        });
    });

    it("keeps a class practice cannot fix: superhuman and unlawful are not unpractised", () => {
        const grip = stubRun(setup.striker, [{ kind: "grip-limit", t: 0, hand: "top" }]);
        expect(runClass(setup, grip, NONE, ON, "turf-yield").klass).toBe("superhuman");
        const unlawful = { findings: [{ law: "29.1.6.1" }] } as unknown as FaultReport;
        expect(runClass(setup, stubRun(setup.striker, []), unlawful, ON, "turf-yield").klass).toBe("unlawful");
    });

    it("admits a slip after the balls have gone, and rules out one during the impact (design A8 item 5)", () => {
        const after = stubRun(setup.striker, [], ["follow-grip-limit"]);
        expect(runClass(setup, after, NONE, ON, null)).toEqual({ klass: null, reason: null });
        const during = stubRun(setup.striker, [{ kind: "grip-limit", t: 0, hand: "top" }], ["follow-grip-limit"]);
        expect(runClass(setup, during, NONE, ON, null)).toEqual({ klass: "superhuman", reason: "grip-limit" });
    });

    it("plays a grip limit inside the strike and rules out one after its departure (gap register G2)", () => {
        const at = (t: number, departure: number | undefined) => {
            const run = stubRun(setup.striker, [{ kind: "grip-limit", t, hand: "bottom" }]);
            return { ...run, result: { ...run.result, departure } as ImpactResult };
        };
        expect(runClass(setup, at(0.0104, 0.0106), NONE, ON, null)).toEqual({ klass: null, reason: null });
        expect(runClass(setup, at(0.0106, 0.0106), NONE, ON, null)).toEqual({
            klass: "superhuman",
            reason: "grip-limit",
        });
        expect(runClass(setup, at(0.0104, undefined), NONE, ON, null).klass).toBe("superhuman");
        const both = stubRun(setup.striker, [
            { kind: "grip-limit", t: 0.0104, hand: "bottom" },
            { kind: "grip-limit", t: 0.02, hand: "top" },
        ]);
        const late = { ...both, result: { ...both.result, departure: 0.0106 } as ImpactResult };
        expect(runClass(setup, late, NONE, ON, null).klass).toBe("superhuman");
    });

    it("still classes a slipping follow-through that breaks the turf", () => {
        const turf = stubRun(setup.striker, [], ["follow-grip-limit", "follow-turf-yield"]);
        expect(runClass(setup, turf, NONE, ON, null)).toEqual({ klass: "turf", reason: "follow-turf-yield" });
    });

    it("records a jab's dig from the strike on, and classes an early jab's dig as turf (jab heel friction §5)", () => {
        const jabbed = { ...setup, stroke: { ...setup.stroke, jab: 0.0115 } };
        const dig = (t: number) =>
            stubRun(jabbed.striker, [
                { kind: "turf-yield", t },
                { kind: "impact-head-deep", t },
            ]);
        // From the face's first contact (10 ms) on, the dig is the jab's, recorded and not a class (ruling 4).
        expect(runClass(jabbed, dig(0.01), NONE, ON, null)).toEqual({ klass: null, reason: null });
        expect(runClass(jabbed, stubRun(jabbed.striker, [], ["follow-turf-yield"]), NONE, ON, null).klass).toBeNull();
        // Before it, the early jab: the player's mistake, still a turf fault (ruling 6).
        expect(runClass(jabbed, dig(0.0099), NONE, ON, null)).toEqual({ klass: "turf", reason: "impact-head-deep" });
        // Without a jab the same dig is a turf fault wherever it falls.
        expect(runClass(setup, dig(0.01), NONE, ON, null)).toEqual({ klass: "turf", reason: "impact-head-deep" });
    });

    it("classes a contact that never ends as unlawful, after the turf (plan C-d1)", () => {
        const capped = stubRun(setup.striker, [{ kind: "impact-cap", t: 0.45 }]);
        expect(runClass(setup, capped, NONE, ON, null)).toEqual({ klass: "unlawful", reason: "impact-cap" });
        const deep = stubRun(setup.striker, [
            { kind: "impact-cap", t: 0.45 },
            { kind: "turf-yield", t: 0 },
        ]);
        expect(runClass(setup, deep, NONE, ON, null)).toEqual({ klass: "turf", reason: "turf-yield" });
    });

    it("no longer finds the loose pass roll's pinning hold (design A9 item 1)", () => {
        // Before C-d1 its found hold was firmness 0.0511, the mallet wedged on the striker's ball, ratio 8.85.
        const loose = {
            ...textBook("pass-roll"),
            lean: 32 * DEG,
            feet: 0.38087801284977446,
            drive: 0.5,
            handReach: 0.1,
            window: 0.02,
            split: 0,
        };
        const s = playSample("pass-roll", loose, 0.651, [10]);
        expect(s.firmness === null || Math.abs(s.firmness - 0.0511) > 1e-3).toBe(true);
    }, 120_000);

    it("records the slip beside the sample: the AC stop's text book at p 1.25 plays and slips", () => {
        const slipped = playSample("stop-ac", textBook("stop-ac"), 1.25, [10]);
        expect(slipped.klass).toBeNull();
        expect(slipped.followSlip).toBe(true);
        // Engine 0.47.0: the jab's hands slip from p 1 (was above it), the balls gone. Jab heel friction design §10:
        // the dip from 5 ms early, still under way as the balls part, slips them from p 0.5; 0.4 plays without.
        expect(playSample("stop-ac", textBook("stop-ac"), 0.4, [10]).followSlip).toBe(false);
        expect(playSample("stop-ac", { ...textBook("stop-ac"), feet: 2 }, 0.5, [10]).followSlip).toBe(false);
    }, 120_000);

    it("records the passes of a played sample, and none of an unplayed one", () => {
        const played = playSample("half-roll", textBook("half-roll"), 0.5, [10]);
        expect(played.passes).toBeGreaterThanOrEqual(1);
        expect(played.passes).toBeLessThanOrEqual(PRACTICE_PASSES);
        expect(playSample("half-roll", { ...textBook("half-roll"), feet: 2 }, 0.5, [10]).passes).toBe(0);
    });
});
