# The rolls' second contact: one push, not a run of bounces (design, 2026-12-07)

Status: run, no candidate qualifies (§8); nothing adopted. Engine 0.49.0, card `2026-12-06-c1f-settled`.

## 1. The question

The user (2026-12-07), on C1F's striker's ball: "we should give it some attention, weighing the implications of any
change across all shots". C1F's ball 1 leaves at 0.593 U and Ω₁ 85 % once free of face and turf; Gugan's at 0.667 U
and 100 %. The full and pass rolls' w₁/U shortfall is the register's G2/G6, open since 2026-11-17; Ω₁ is C1F's
alone.

## 2. What Gugan filmed (Gugan 4 §10.2, C1F)

- Ball 1 is slowed by ball 2 and "almost immediately accelerated by the second contact with the mallet which is
  clearly visible on the videos – the mallet and ball must be in contact during this acceleration".
- It is pressed into the ground for about 5 ms, and the sloping face restrains its rise, "which results in the ball
  rolling/sliding up it". "All this is happening within a few ms of impact, after which there appears to be no further
  change of ball speed."
- "During the same few milliseconds when the ball is pressed into the ground, the angular rotation rises to a constant
  rate which proves to correspond to Ω = 1"; "no sign of any further impulse from the mallet", so "the period of
  extended contact for this stroke appears to be ≈ 5 ms".
- §10: the mallet's speed after impact is "essentially the same as for ball 1".

One continuous second contact, inside the turf's pressed phase, ending with ball and mallet together and the ball
rolling.

## 3. What the model does (throwaway traces, 2026-12-07)

The face's impulse along aim on ball 1, per 2 ms bin from the strike (share of m·U), with the turf's mean load:

| Roll | Face 0–2 | 2–4 | 4–6 | 6–8 | 8–10 | Turf load peak (mg) | Free at | w₁/U, Ω₁ when free (Gugan) |
|---|---|---|---|---|---|---|---|---|
| C1F | 1.13 | 0.39 | 0.00 | 0.06 | 0.12 | 21 | 13.1 ms | 0.593, 85 % (0.667, 100) |
| C3F | 1.44 | 0.02 | 0.16 | 0.00 | 0.00 | 55 | 9.8 ms | 0.524, 100 % (0.594, 93) |
| C10F | 1.42 | 0.16 | 0.10 | 0.03 | 0.01 | 122 | 8.6 ms | 0.541, 96 % (0.569, 90) |
| C25F | 1.39 | 0.15 | 0.09 | 0.03 | 0.00 | 202 | 7.5 ms | 0.483, 98 % (0.501, 90) |
| C3H | 1.55 | 0.01 | 0.16 | 0.00 | 0.00 | 62 | 8.8 ms | 0.430, 125 % (0.380, 92) |
| C10H | 1.53 | 0.16 | 0.01 | 0.03 | 0.00 | 132 | 7.4 ms | 0.434, 113 % (0.400, 94) |

(The pass rolls show the same shape, shifted by their later contact; C25P is beyond the text book's reach.)

- **The second contact is a run of bounces.** The head re-catches the ball two to four times over 10 ms, each catch a
  Hertz bounce at the wood's restitution (Gugan's e(U), about 0.85 at these closing speeds), separated by gaps. C1F's
  head (W 0.50 U at 2–6 ms) re-catches a ball the turf has slowed to 0.48 U and throws it on to 0.61 U while the head
  falls to 0.48 U: ball ahead of mallet, as in every roll (the half rolls' 2026-11-22 finding).
- **C1F's last catch lands as the ball leaves the turf** (8–10 ms, load 5 mg): the push adds speed through the centre
  with too little grip to spin it, and Ω₁ falls from 92 to 75 %, recovering only to 85 % before lift-off. In the faster
  rolls the catches end by 6 ms, inside the pressed phase, and the ball leaves rolling.
- **What is not wrong:** the first impact (head 0.56–0.58 U after 1 ms, Table 5's drives within their bands), the face
  angle (within 2° of Gugan's α), the dip and rise (C1F 2.0/2.6 mm against Fig. 6's 2.4/2.7).

## 4. What is already ruled out (gap register)

Within sourced bounds, none closes w₁/U: the face and ball–ball frictions and ball–ball restitution (G2 handover), the
turf's sliding friction and a firmer bed, the push body (M_b, reverted 2026-11-21), the plan's acceleration ×10, the
press to the restart or to the pendulum phase (chases), the press's force–velocity law. The strike's pitch hold and
grip (`strikePitchPeriod` 0.020 s, `strikeGripFactor` 1.25) close part and are adopted. A low face restitution on
re-closure (half rolls, 2026-11-22) and a lossy re-catch damping (2026-12-05) each let the press carry the ball (w₁/U
0.83–1.27, 30–100 ms): the press (`pushIntent`, F_push 92.2 N while the pair is closed) keeps pushing as long as the
contact holds.

So a sustained contact alone carries, and bounces alone leave ball 1 short. The two were tried apart; Gugan's account
needs both at once: the contact held (§2, "must be in contact") and the push spent within it (§2, "no further
impulse").

## 5. Candidates and the discriminating run

Throwaway switches, every other value as committed, each run on the full card (all families) against
`2026-12-06-c1f-settled`:

- **(a) Held re-catch.** A face re-closure (after the first departure) closing below 1 m/s takes restitution e_r
  (0.3, 0.1) instead of Gugan's e(U): the free-ball restitution does not hold for a ball pinched between face and
  turf. The press as committed.
- **(b) Held re-catch, press spent in the pressed phase.** (a), with the press ending when ball 1 first leaves the
  turf (its turf pair opens after the first departure), Gugan's "no further impulse" tied to the event he names, not a
  time.
- **(c) Press spent alone.** (b)'s press rule with Gugan's e(U) kept: does the end rule alone move anything.

Readings per run: the full card; per Table 6 roll, w₁/U, Ω₁ and W at the read and when free, the second contact's
length, and whether W ≈ w₁ (within 0.05 U).

## 6. Acceptance across all shots

A candidate qualifies only if, on the full card:

1. **No band class worsens** in any family (the guard's rule), and no play becomes unclean or unpractised.
2. **The rolls move towards Gugan:** every full and pass roll's w₁/U closer, none past his by more than its σ; Ω₁
   within 85–100 % in every full and pass roll; C1F's Ω₁ at or above 90 %.
3. **No carry:** W ≤ w₁ + 0.05 U at the read in every roll, and the second contact over by 10 ms.
4. **The other strokes hold:** Table 5's drives and stops (each row's z within ±0.5 of the baseline), Gugan 5's
   drive and stop, the CA drives, the single ball, the coaches' ratios in their bands, and the half rolls not further
   from Gugan.
5. **C1F stays held out:** no parameter is fitted to it; the rule is set on Gugan's account (§2) and judged on all
   rolls.

Stop rule: if no candidate qualifies, record the runs in the register and put the findings to the user; nothing is
adopted.

## 7. Scope

Engine change only if a candidate qualifies: the face–ball re-closure's restitution and, for (b), the press's end, in
`src/engine/impact/integrate.ts` and `track.ts`, with the engine version, the pins it moves, the card and the guard's
baseline. No change to the first impact, the turf or the swing plan.

## 8. The discriminating run (2026-12-07, throwaway switches, reverted)

Ball 1 once free of face and turf (time free, w₁/U, Ω₁), the per-roll probe; the full card was not run, as no
candidate passed §6's rolls:

| Run | C1F | C3F | C10F | C25F | C3P | C10P | C3H | C10H |
|---|---|---|---|---|---|---|---|---|
| Gugan | 0.667, 100 | 0.594, 93 | 0.569, 90 | 0.501, 90 | 0.580, 97 | 0.520, 87 | 0.380, 92 | 0.400, 94 |
| committed | 13 ms 0.593, 85 | 10 ms 0.524, 100 | 9 ms 0.541, 96 | 8 ms 0.483, 98 | 21 ms 0.588, 95 | 20 ms 0.579, 105 | 9 ms 0.430, 125 | 7 ms 0.434, 113 |
| (a) e_r 0.3 | never free | 100 ms 0.881 | 67 ms 0.963 | 38 ms 0.535 | 98 ms 0.853 | 54 ms 0.939 | 100 ms 0.949 | 16 ms 0.469 |
| (b) e_r 0.3, press spent | never free | 21 ms 0.578, 91 | 64 ms 0.949 | 17 ms 0.484, 98 | 30 ms 0.593, 100 | 45 ms 0.953 | 115 ms 1.079 | 14 ms 0.433 |
| (c) press spent alone | as committed | | | | | | | |
| (b) + restart at the departure | 73 ms 1.061 | 21 ms 0.542, 90 | 19 ms 0.467 | 18 ms 0.431 | 30 ms 0.558, 100 | 29 ms 0.494 | 16 ms 0.452 | 9 ms 0.420 |
| (a) + restart at the departure | 96 ms 1.169 | 109 ms 0.796 | 59 ms 0.591, 54 | 35 ms 0.481, 78 | 98 ms 0.814 | 70 ms 0.601, 63 | 28 ms 0.611, 59 | 16 ms 0.457 |

- **Verdict: no candidate qualifies; nothing adopted.** A held re-catch makes the head carry ball 1 for 20–100 ms in
  most rolls, as the 2026-11-22 and 2026-12-05 trials found. Spending the press when the ball leaves the turf cannot
  end it, because a carried ball never leaves the turf; and with no gap the hands never re-anchor to the head's pace
  (`RESTART_HOLD`), so they chase the plan. Re-anchoring at the departure itself stops most carries but leaves C1F
  carried (1.06 U at 73 ms) and slows C10F, C25F and C10P further.
- **(c) moves nothing:** with Gugan's e(U) the ball is already off the turf when the face is done.
- **Where the gap lies:** with the face held on the ball, what ends the contact in the model is the hands, not the
  ball's run. Gugan's mallet ends at about w₁ and stops pushing within ~5 ms; the model's hands have no law that makes
  them yield to a ball rolling away at the head's pace. That is the hands after the strike (G2's push-body and plan
  trials), not the contact.
- **The user's ruling (2026-12-07):** "Whatever works best over all shots should be adopted. Ideally, we should
  avoid special casing and the model will work across all shot types scaling through variance." A restitution set
  for re-catches only (e_r, unsourced) is such a special case: dropped with the run.

## 9. The hands' intent: the full roll's push begun early (2026-12-07, adopted)

The user, on §8's direction: "The point here is that the hands do different things depending on the desired outcome
of the shot." What the hands do after contact is the stroke's input (drive, onset, window), not a law for every
stroke; the physics must deliver each intent. The full roll's hands were on time (drive 0.25, 80 ms window), so its
push built after the strike's few milliseconds, as the pass roll's did until 2026-11-23, when its hands were moved to
10 ms before contact.

A sweep of the full roll's onset (0, −5, −10, −15 ms) and drive (0.25, 0.5, 1) on Table 6's four full rolls, w₁/U
(Gugan 0.667, 0.594, 0.569, 0.501):

| Onset, drive | C1F | C3F | C10F | C25F |
|---|---|---|---|---|
| 0 ms, any drive | 0.615 | 0.558 | 0.541 | 0.483 |
| −10 ms, 0.5 | 0.681 | 0.652 | 0.551 | 0.488 |
| **−10 ms, 1** | **0.684** | **0.589** | **0.554** | **0.492** |
| −15 ms, 1 | 0.686 | 0.655 | 0.554 | 0.491 |

- **The push now acts inside the strike.** The head meets the ball at 0.994 of the planned U, as before: the gain is
  the push, not a harder strike. Onset and drive trade (−10 ms at 0.5 ≡ −15 ms at 0.25), in steps, as the pass roll's
  taps did; −10 ms at drive 1 is the setting where all four land within 0.02 U of Gugan.
- **Adopted** (engine 0.50.0): the full roll's hands push from 10 ms before contact (`DEFAULT_TIMING`, as the pass
  roll's), at drive 1 (`DEFAULT_DRIVE`, as the half roll's; was 0.25). No new mechanism, no parameter fitted to C1F.
- **Card** `2026-12-07-full-roll-early-push` against `2026-12-06-c1f-settled`, now the guard's baseline: objective
  6.64 → 6.53; pass 127 → 129, near 30 → 28, miss 32. Every full roll's w₁/U passes (z C1F −1.84 → +0.61, C3F
  −1.43 → −0.21, C10F −1.16 → −0.60, C25F −0.84 → −0.42); C1F's L1 and L2 near → pass (−1.46 → −0.50, −1.09 →
  −0.47); the coaches' full roll 1.11 → 1.03 (band 1.0–1.2). Pass → near: C1F's croqueted ball (v₂/U 0.753 →
  0.774, z +1.60; Ω₂ 29.5 → 28.7, z −1.03) and C10F's L1 (z +0.97 → +1.20). Every other row as was; every play clean.
- **Across strength** (text book, 10 s lawn, ratio): 1.00 at p 0.2, 1.01–1.06 from 0.3 to 1.1, 1.10 at 1.2, 1.26 at 2
  (was 1.07–1.11 from 0.3 to 0.9, 1.27 at 2); every power clean except **p 0.2, unlawful (29.1.6.1, a late re-hit)**,
  with 0.1, 0.15 and 0.25 clean. The user's very soft shots are braked against a double hit (2026-11-20), which the
  text book does not do; recorded, not fixed.
- **C1F's Ω₁ is unmoved** (73 % at the read, against 100): the push lands in the bounces of §3, so ball 1's spin is
  still set by the last bounce. Open.
- **Read fix found on the way:** `settled` (C1F's croqueted read) counted from the run's t = 0, which an early push puts
  10 ms before the strike; it now counts from the face's first contact (`scripts/table6.ts`).
- **The pushes' order.** The full roll now pushes at drive 1 against the pass roll's 0.5, the reverse of
  `DEFAULT_WINDOW`'s note ("a subtly punchier push than the full roll's"). The sweep gives the same w₁/U at drive 0.5
  from 15 ms before contact (C1F 0.683, C3F 0.588, C10F 0.553, C25F 0.490). The user (2026-12-07): "There are two
  ways to do a pass roll. One where you split the balls and another where you add acceleration. Some combination of
  the two also works", and the shot is "a bit variable". The pass roll is not defined by the stronger push, so drive 1
  is kept; the pass roll's outcome (ratio 0.964 against the full roll's 1.03) still sends the striker's ball further.
