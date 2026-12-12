# The hands after the strike: never past the ball (design, 2026-12-12)

Status: adopted, engine 0.52.0 (§4), run autonomously on working assumptions (user, 2026-12-12: "proceed on sensible
working assumptions ... we can make corrections later"). Branch `hands-after-strike`, from `reality-scorecard`
(engine 0.51.0, card `2026-12-07-full-roll-early-push`).

## 1. The question

Once the striker's ball has left the face, nothing stops the hands overtaking it until the finish begins. The
follow-through's cap, "the head never outpaces the striker's ball" (soft follow-through design §2.4, the user's ruling
of 2026-11-20), re-times only the finish (`retimeFinish`, from the push's end). Between the departure and the push's
end the hands keep their planned pace at a steady rate while the ball slows on the turf, and the head catches it
again. The gap register's open items that share this cause:

- the full roll's late re-hit at power 0.175–0.2 (29.1.6.1; the soft rolls, 2026-12-07);
- a part brake (drive −0.5) re-hits the full roll at power 0.1–0.3 (the soft roll brake, 2026-12-07);
- the pass roll re-hits at power 0.225–0.3, and its soft distances jump (0.70 m at p 0.05, 0.15 at 0.1);
- possibly C1F's Ω₁ (73 % against 100): the second contact is a run of bounces where Gugan films one push of ~5 ms
  ending with the ball and head together (second contact design §8).

## 2. The change

The re-time starts where the hands lose the ball, not at the push's end: at the re-anchor (the striker's ball's first
departure from the face, held open RESTART_HOLD; roll launch design §3.1d). From there to the finish's end the clock
slows so that the head's along-aim pace stays at or below the ball's, the same fixed point as §2.4's. Where the head is
already slower than the ball the clock is untouched (k = 1), so harder shots play as before.

- **One law for every stroke** (user, 2026-12-07: "whatever works best over all shots ... avoid special casing"). What
  the hands intend after contact stays each stroke's input (drive, onset, window; user, 2026-12-07); the cap only keeps
  the head from running past a ball it has already sent.
- **Consistent with the earlier rulings:** the push's added pace is "for the ball, before it leaves" (user,
  2026-11-15), and Gugan sees the mallet after impact at "essentially the same" speed as ball 1 (Gugan 4 §10).
- **A check is not re-anchored** (roll launch design, amendment 3) and is untouched.

## 3. Assumptions

- **A1.** The clock eases from 1 to k over the finish's own ease, started at the re-anchor (was: at the push's end).
- **A2.** The ball's pace is phase 2's projection from the re-anchor, as `strikerPace` gives the finish's re-time.
- **A3.** Acceptance by outcome: the soft sweep (`scripts/softSweep.ts`, five types × three drives × twelve powers on
  the 10 s lawn) loses its re-hits and keeps every clean play clean; the scorecard's guard shows no worsened band.

- **A4.** A check holds its pendulum from its window's end through the impact, as its follow-through already did
  (`holdPendulum`; the user's 2026-10-07 stop ruling, "no follow-through at all, or as little as possible"). Found on
  the way (§4): the braked half roll's free pendulum swung the mallet forward under the stopped hands.
- **A6.** Two stages (§4). From the departure the re-time reads the push alone, to its end, so the planned finish never
  changes the strike. At the push's end the finish is re-timed as before (§2.4 of the soft follow-through design), the
  plan's pace read without the departure's clock and the rate eased from the departure's to the finish's own k, at
  most 1: the push's k, set while the ball is still pressed and slow, would otherwise hold the whole finish back.
- **A7.** A check's pendulum is held from its window's end or contact, whichever is later, so a brake planned before
  contact plays as before.
- **A5.** A check takes the re-time through an anchor that changes nothing (rate 1, no shift, no warp), kept only where
  the re-time slows the clock; a check is still not re-anchored (roll launch design, amendment 3).

## 4. Results (engine 0.52.0)

**The soft sweep** (`scripts/softSweep.ts`; tables in `docs/superpowers/probes/hands-after-strike/`): plays not clean,
of 180, before and after.

| Type, drive | Before | After | Note |
|---|---|---|---|
| Full roll, 1 (its own) | 2 (p 0.175, 0.2) | 0 | |
| Full roll, −0.5 | 11 (p 0.1–0.9) | 0 | L1 now 0.03–2.41 m, ratio 1.13–1.47 |
| Pass roll, 0.5 (its own) | 3 (p 0.225–0.3) | 0 | soft L1 now rises with power: 0.05, 0.11, 0.14, 0.17 m at p 0.05–0.15 (was 0.70, 0.15, 0.53, 0.34) |
| Pass roll, −0.5 | 5 (p 0.25–0.9) | 1 (p 0.125) | ratio now 1.4–1.9, a part stop |
| Half roll, −0.5 | 11 | 0 | 5 ran 3.6–5.0 m off the face at p ≤ 0.175 |
| Half roll, −1 | 12 | 0 | was carried 1.7–4.3 m; now 0.14–2.21 m |
| Drive, stop | 0 | 0 | the braked drive's ratio 3.39–3.50 → 3.39–3.86; the stop's rows unchanged but one (6.44 → 6.47) |

Steps, each on the sweep:
1. The re-time from the departure (§2), swings only: the own-drive rolls' five re-hits gone (44 → 39).
2. The same for checks (A5): the part brakes' re-hits gone but the pass roll's one (39 → 13). The braked half roll was
   still carried: a throwaway trace (C3H-like, p 0.1, drive −1) showed the hands' force turning forward 25 ms after
   contact and the head speeding from 0.18 to 1.1 m/s, the ball carried with it: the plan's pendulum, free after the
   check's window, swung the mallet forward under hands at rest.
3. The check's pendulum held from its window's end (A4): 13 → 1.

**Card** `2026-12-12-hands-after-strike` against `2026-12-07-full-roll-early-push`, now the guard's baseline: objective
6.53 → 6.52; pass 129, near 28 → 29, miss 32 → 31. No band class worsens. Moved: `t6.C10H.w1U` miss → near (z +2.01 →
+1.99, at the band's edge); `t6.C1F.w1U` +0.61 → +0.19; `t6.C3F.w1U` −0.21 → −0.52; `t6.C3F.o1` −0.71 → −0.47;
`lawn.t6.C1F.L1`/`L2` −0.50/−0.47 → −0.86/−0.84 (pass); the rest under 0.1 z. Every play on the card clean; the
coaches' rows unchanged (pass roll 0.966).

**The finish kept out of the strike (A6).** Read over the whole remaining plan, the re-time from the departure made the
planned follow-through change the strike: with the half roll's follow-through at 0 the frames parted from 2.7 ms after
contact (`tests/lab/extras.test.ts`). From the departure the re-time now reads the push alone, to its end, and the
finish is re-timed at the push's end on its own (A6): the frames part at 0.2 s, after the impact's 35 ms. With the
finish left at the push's k, the pass roll's text book at p 1 and the full roll's found hold at p 1 ran their
follow-through to the cap (engine 0.51.0: none of the four types at p 0.1–1); with the second stage, none. The sweep is
the same but for ratios in the third figure; the card's C3H moves of the first version (L1 +2.62 → +2.03) went with it.

**Fixed on the way.** The viewer's frames (`src/lab/frames.ts`) could give two frames the same instant at the roll's
end: a step summed to a hair under the finish clamped the next to the finish too (the pass roll's text book on 0.52.0,
`tests/lab/frames.test.ts`). A frame that does not advance now ends the roll's frames.

**Still open.**
- C1F's Ω₁, 74 % against 100 (z −2.6): unmoved, as the second contact design §9 expected; the push's bounces, not the
  hands after them, set its spin.
- The pass roll part-braked at p 0.125 (29.1.6.1).
- The full roll at p 0.05 runs 0.91 m against p 0.1's 0.11 (was 1.02 against 0.18): not a fault, but not monotone;
  not diagnosed.
