# The jab's heel friction: design

Status: superseded by §10, 2026-12-05 (engine 0.49.0): the stop struck on the up at the plain stance with a 5 mm jab;
the jab stance of §7–§9 withdrawn. Gugan's heel brake is not reproduced (§9): a recorded gap.

## 1. Goal

Play Gugan 5's jab stop as Gugan played it and have the model give his results (user, 2026-11-27: "play the shots as
Gugan did and the model models the same results that Gugan got"). Gugan 5 says of the jab that "friction between the
ground and the heel of the mallet stops it soon after impact". He measured the second tap at 0.400U, against 0.463U
for an unrestricted mallet, and the best stop at 0.295U; the stop's ratio was 7.15. The model gives 0.428U and 5.59
(gap register, "The stop shots aren't stoppy").

## 2. What the model does now (measured, 2026-11-27)

The probe is Gugan 5's setup: lean −7°, 5 mm jab, dip from 10 ms early, the head/turf load traced at every step.

- **First tap:** 10.01–10.57 ms; the head falls from 3.00 to 1.29 m/s along the aim. **Second tap:** from 11.05 ms.
- **The heel grounds at 10.58 ms**, between the taps, as the jab intends.
- **Between the taps the turf pushes back 3–15 N along the aim**, with 6–26 N vertical. The impulse is about
  0.004 N·s, so the head slows by under 0.005 m/s before the second tap.
- **Gugan's brake needs about 175 N.** From 0.428U to 0.400U at U = 3.0 m/s is 0.084 m/s on the 1.04 kg effective
  mass (Gugan's 2.30 lb) within about 0.5 ms. To reach the 7.15 ratio, the head probably needs more.
- **The friction law is not what falls short.** The turf's horizontal load is already about 0.6 of its vertical,
  which is the sole friction's cap (µ = 0.5, plus a little ploughing). The shortfall is the bearing. Only the back
  corner touches, a few BED_CELL columns at under 0.3 mm, so N_b stays under 30 N.

**Why only the corner touches.** The canonical stop strikes the ball 22.5 mm below the face centre (canonicalUp). At
−6° lean, that leaves the back corner 5.8 mm above the turf at contact. At a level lean the sole is about 39 mm up.
Each extra degree of back lean drops the corner by about 5.6 mm. The head is in the turf at contact from about −7.5°.

**What a grounded sole would bear.** The default box head's sole is about 0.279 × 0.057 m (0.016 m²). On the fitted
bed (k_w = 1.62e8 N/m³), a sole pressed 0.2 mm into the turf bears about 520 N. At µ = 0.5 that gives a 260 N brake.
The bearing stays elastic up to p_y/k_w = 1.48 mm: at 0.2 mm the pressure is about 32 kPa, against a yield of 240 kPa.
So the turf takes no set and raises no turf-yield. The head's own downward momentum at the jab's −0.34 m/s is about
0.35 N·s, enough to supply that bearing for the half millisecond. **The brake Gugan describes is within the present
law's reach, if the sole lands rather than its corner.**

**Grounding the head is a timing problem.** A probe with the sole 1 mm above the turf at contact (lean 0°, contact
16 mm above the face centre) grounded the head 5 ms into the swing, long before the ball. The dip's own hand drop
carried it into the turf, and it then ploughed for 66 ms (turf-yield, impact-head-deep). The sole's height at the
planned contact has to allow for the dip's depth up to that moment.

## 3. Options

**A. Ground the sole at the first tap; the law stays as it is (recommended).**

The jab stop is planned so that the sole, level or heel-first at a small back lean, reaches the turf at the end of
the first tap. The dip then presses it in between the taps.

- **A new planner target:** `soleAtContact` (m), the head's lowest point above the turf at the planned contact,
  counted with the dip's drop to that moment. The planner solves the stance's contact height `up` for it, as it
  already solves the lean's hands.
- **Gugan 5's setup:** the stop's lean and `soleAtContact` are fitted to the jab check's 0.400U at 5 mm, with the
  ratio held out as the test.
- **No new constants.** The friction (µ 0.5), the bed and the yield keep their sources.
- **For:** it is the physics Gugan names, uses only sourced constants, and leaves the turf undamaged.
- **Against:** the jab stop's stance changes. The ball is struck about 14 mm above the face centre, not 22.5 mm below
  it. A stop played that way may change the croqueted ball's spin and the striker's ball's hop.
- **Against:** the plain stop (Table 5, as filmed) must keep its present stance, so the stance depends on the jab.

**B. Make the turf stiffer under impact.**

The turf's columns would be stiffer at impact rates (a Clegg-type impact modulus), so the corner alone bears hundreds
of newtons.

- **For:** the stance stays as it is.
- **Against:** k_w and τ_r were fitted together to Gugan 4's ball bounce (A4R: e 0.5, 7.2 mm). A stiffer bed breaks
  that fit, or needs a second, rate-dependent term with no croquet measurement behind it.
- **Against:** the corner's pressure would pass p_y, so the corner yields: turf-yield every jab.

**C. Let the heel bite.**

The heel's back edge would dig into the turf and plough, Reece's N_c on the edge's depth.

- **For:** it matches the word "jab".
- **Against:** the corner would have to go well beyond 2 mm to reach about 175 N, which is impact-head-deep and turf
  damage on every jab stop. That breaks the user's turf rule, unless a jab is exempted from it.

## 4. Acceptance (option A)

1. **Gugan 5's jab check:** the second tap within ±0.02U of 0.400U at the 5 mm jab, and the jab check's `.fails`
   test passing.
2. **Gugan 5's stop ratio:** moves toward 7.15. This is held out, not fitted; report it whatever it is.
3. **No turf damage:** no turf-yield or impact-head-deep on Gugan 5's jab stop or on the default AC stop.
4. **Table 5 unchanged:** played plain, as filmed; the objective stays at 6.64 ± 0.01.
5. **Engine:** version bumped, the card re-run, and the gap register entry updated.

## 5. Rulings for the user

1. **Option.** A, B or C. Recommended: A. **Ruled A** (user, 2026-11-27): "A is what the player does in practice".
2. **The default AC stop.** **Ruled: the default too** (user, 2026-11-27). The user's account: "It gives a better
   stop shot as long as you time it right. The mistake that players make is jabbing before contact. That can lead to
   a very weak strike. Also, if the shot is very hard, it may be impractical to jab the ground. The timing gets more
   difficult ... and you may damage the lawn."
3. **Turf contact.** **Ruled: damage stays a fault** (same account). A grounded sole rubs the turf without damage. A
   jab that raises turf-yield or impact-head-deep is reported as a fault and is not exempted. **Superseded by ruling
   4** once §7 found a clean grounded sole out of reach.
4. **The jab's dig.** **Ruled: "Allow the jab's dig"** (user, 2026-11-27, on §7's finding). Then (user, 2026-12-05):
   "Depth wise it should be the smallest amount that makes the shot work. If that damages the lawn then we can't stop
   it enough. It's a grey area or a compromise around what damaging the lawn means. But obviously, to get friction, we
   are going to be in contact. Perhaps the lawn is more resilient than we think." The default jab is the smallest
   that puts Gugan 5's stop inside his band (§8): 11.5 mm. Its dig is recorded, not a fault. Neither the model's 2 mm
   depth limit (`headDeepLimit`, derived, bounds 2–7.2 mm) nor the Laws' test (C29.19.5: a slow ball deflected by
   more than a ball's width) is a mathematical line, and the model's lawn keeps no dents to run the Laws' test on.
5. **The lawn decides.** **Ruled** (user, 2026-12-05): "a slow ball is very different on a fast lawn versus a slow
   lawn and the flexibility of the lawn differs massively between a hard lawn and a slow lawn". The jab's dig, its
   brake and whether it damages the lawn are properties of the lawn. The default is fixed on the reference lawn, the
   turf of Gugan's films (`bedModulus`, `turfYield`); P3's lawn presets carry both with their pace, and re-judge the
   jab per preset (roadmap, provisional numbers).
6. **The early jab is a fault if it damages the lawn.** **Ruled** (user, 2026-12-05, on the design's proposal: "Yes,
   caveat, if it damages the lawn"). Only the dig from the face's first contact with the striker's ball on is exempt.
   turf-yield or impact-head-deep before it, the model's damage, classes the run as turf (`runClass`). An early graze
   that does neither is no fault: the strike is late and weak, its outcome and not a class. The follow-through's turf
   flags stay exempt for a jab, its heel still in the turf.

## 6. What the user's account adds to acceptance

All three are outcomes the model must show from its inputs alone. None is scripted: there is no taper of the jab by
power in the plan.

- **Timing matters.** A jab whose dip grounds the sole before contact gives a weak strike. Probe: the dip moved early
  until the sole grounds before the first tap. Expected: the croqueted ball's speed falls well below the on-time
  jab's, and the stop is no better.
- **Hard shots.** The brake the head needs grows with U, and the time between the taps does not grow with it. So the
  sole must bear more in the same time: it presses deeper, and at the 1.48 mm elastic limit it yields. Expected:
  above some power the grounded jab raises turf-yield, or its timing window closes. Report the power where that
  begins. The coaches' row shows whether the default stop at that power should be played without the jab, which is
  the user's call when the result is in.
- **On time, it is a better stop.** At the powers where it is clean, the grounded jab's ratio beats the plain stop's.

## 7. Implementation probe (2026-11-27): a clean grounded sole is out of reach

These are measurements on Gugan 5's setup. In each one the dip starts 10 ms early.

- **A level sole cannot land.** A sole within about 3 mm of the turf at contact meets the turf before contact. The
  swing pitches the head through contact, so its front edge is lower earlier in the downswing. The head then
  ploughs for about 70 ms before it reaches the ball, and the strike is weak. This is the user's early jab, and the
  model shows it unprompted.
- **The lowest clean head lands its heel during the first tap at every back lean from −7° to −3°.** Its heel corner
  is a wedge of at least 3°. In 0.5 ms the jab sinks it about 0.2 mm, and the wedge yields at once. The bearing
  stays at 20–37 N, so the second tap is unchanged (0.424–0.428U).
- **Gugan's brake comes only with a dig.** The head is as low as it goes clean, and the stop is played at lean −3°
  with contact 0.2 mm above the face centre:

  | Jab | Second tap / U | Ratio | Deepest | Turf |
  |---|---|---|---|---|
  | 5 mm (default) | 0.424 | – | – | yields |
  | 10 mm | 0.416 | 7.19 | 2.72 mm | turf-yield, impact-head-deep |
  | 15 mm | 0.392 | 10.20 | 3.58 mm | turf-yield, impact-head-deep |

  Gugan 5 gives 0.400U and a ratio of 7.15. The model reaches his ratio only by digging the heel about 2.7 mm into
  the turf, beyond the 2 mm damage limit. The turf rule (§5, ruling 3) forbids that, so option A as specified cannot
  meet acceptance 1–3 together. This needs the user's ruling.

## 8. The smallest jab that works (2026-12-05)

Measured on Gugan 5's setup at the jab stance (lean −3°, the ball at the face's centre, his mallet at 3 m/s, the dip
from 10 ms early), engine 0.48.0. A throwaway sweep reading the card's `gugan5` stop, the second tap as the jab check
reads it, the head's lowest point over the impact, and the deepest column's set, δ − p_y/k_w (the law's own, as a set
never falls; p_y/k_w = 1.477 mm).

| Jab (mm) | Ratio | Second tap / U | Deepest (mm) | Set (mm) | Turf events |
|---|---|---|---|---|---|
| 0 | 5.31 | 0.430 | 1.95 | 0.47 | yield |
| 5.0 | 5.39 | 0.431 | 1.17 | 0 | – |
| 7.0 | 5.38 | 0.433 | 0.77 | 0 | – |
| 8.0 | 5.44 | 0.426 | 1.16 | 0 | – |
| 9.0 | 5.30 | 0.435 | 1.78 | 0.30 | yield |
| 9.5 | 6.25 | 0.438 | 2.64 | 1.17 | yield, deep |
| 10.0 | 6.42 | 0.435 | 2.74 | 1.26 | yield, deep |
| 11.0 | 6.51 | 0.432 | 2.91 | 1.43 | yield, deep |
| 11.1 | 6.55 | 0.432 | 2.93 | 1.45 | yield, deep |
| **11.5** | **6.72** | 0.430 | 3.00 | 1.53 | yield, deep |
| 12.0 | 6.97 | 0.428 | 3.09 | 1.62 | yield, deep |
| 12.5 | 7.21 | 0.427 | 3.18 | 1.70 | yield, deep |

- **The default: 11.5 mm** (ruling 4). Gugan's band, 7.15 ± 0.6, is entered at 11.1 mm, on its floor. The default is
  the first half-millimetre step inside it (an assumption: a player's jab is not set to a tenth of a millimetre, and a
  default on the band's floor would leave it on any later change). Implementation's 12.5 mm had been fitted to the
  band's centre, not to the smallest that works.
- **The ratio comes from the dig, not from Gugan's brake** (corrected by §9: below 9.5 mm the strike is late). Up
  to 9 mm the ratio barely moves (5.30–5.48). It jumps where the heel passes the depth limit and rises with the
  dig. The second tap stays at 0.426–0.438U at every depth, against Gugan's 0.400U: the head is not braked before
  the second tap. Acceptance 1 is not met. Open: diagnosed next, on the reference lawn (ruling 5).
- **The lawn's resilience** (ruling 4's "Perhaps the lawn is more resilient than we think"). The model's turf bears a
  ball elastically to Gugan 4's 7.2 mm (A4R; k_w·w about 1.2 MPa, no set), yet under the head it sets from 240 kPa,
  1.48 mm, Crum's static bearing of sand rootzones. A static figure probably understates turf struck for about a
  millisecond. A lawn preset's `turfYield` is the lever, with its pace (ruling 5).

## 9. The brake between the taps, diagnosed (2026-12-05)

Throwaway probes on Gugan 5's setup at the jab stance, engine 0.48.0: the head's speed along the aim at the end of the
first tap and at the start of the second, both over the planned contact speed U; the turf's mean force along the aim
(the brake) and vertical (the bearing) between the taps.

- **Below 9.5 mm the strike comes late.** A shallower jab's approach is flatter: the head meets the turf from about
  5 ms and runs along it, and the face reaches the ball 60–70 ms late (0 to 9 mm: at 68–81 ms; 9.5 mm and over: at
  10.005 ms). That is the early jab of the user's account. Under ruling 6 it is a turf fault where it damages the
  lawn before the ball: at 0 mm the turf yields at 9.3 ms, the face meeting the ball at 80.9 ms. At 8 and 9 mm the
  head only grazes before the ball (9 mm's yield, at 70.6 ms, follows the face's 68.5 ms: the jab's own dig), so the
  strike is late and weak, no fault. At 5 mm the dragging head slips the grip before the strike (75.5 ms, the face at
  78.2 ms): superhuman. §8's jump in the ratio between 9 and 9.5 mm is the strike
  coming on time, not the dig. From 9.5 mm every strike is on time.
- **The brake works, but at a third of Gugan's.** At 11.5 mm the heel grounds at 10.17 ms, during the first tap. The
  turf brakes the head by 95–165 N between the taps (mean 128 N, on a mean bearing of 237 N), and the head falls from
  0.449U to 0.429U. Gugan's falls from 0.463U unrestricted to 0.400U. In the 0.38 ms between the model's taps that
  needs about 400 N. §2's 175 N was estimated against the model's own 0.428U, not Gugan's 0.463U, and understated it.

  | Jab (mm) | Override | Ratio | After tap 1 / U | Tap 2 / U | Brake (N) | Bearing (N) | Deepest (mm) | Set (mm) |
  |---|---|---|---|---|---|---|---|---|
  | 9.5 | – | 6.25 | 0.450 | 0.437 | 86 | 157 | 2.64 | 1.17 |
  | 11.5 | – | 6.72 | 0.449 | 0.429 | 128 | 237 | 3.00 | 1.53 |
  | 9.5 | turfYield 310 kPa (upper bound) | 6.25 | 0.450 | 0.437 | 86 | 157 | 2.58 | 0.67 |
  | 11.5 | turfYield 310 kPa | 6.73 | 0.449 | 0.429 | 128 | 237 | 2.91 | 1.00 |
  | 9.5 | headTurfFriction 0.7 (upper bound) | 6.74 | 0.448 | 0.431 | 117 | 157 | 2.60 | 1.12 |
  | 11.5 | headTurfFriction 0.7 | 7.58 | 0.446 | 0.420 | 176 | 238 | 2.95 | 1.47 |

- **A more resilient lawn changes the damage, not the stop.** At the yield's upper bound the bearing, the brake and the
  ratio are unchanged and the set falls by a third (1.53 to 1.00 mm at 11.5 mm). Between the taps the bearing is
  elastic, set by the depth and the area the heel's corner presses, not by the yield.
- **The friction moves the ratio more than the tap.** At µ 0.7 the brake rises by 38 % and the ratio by 0.86, but the
  second tap only to 0.420U. The model's ratio answers the turf's grip through the whole of the second tap and after,
  not the head's speed at its start. So the second tap is not the lever on the ratio in the model that Gugan's
  reading suggests.
- **Where 400 N would come from.** About 800 N of bearing at µ 0.5: three times the corner's. Only a stiffer bed under
  the head, or more of the sole pressed in, supplies it. The bed's modulus is fitted to the ball's bounce (option B's
  objection), and a grounded sole is out of reach (§7). Neither is taken here.
- **Status.** The outcome tests pass: Gugan 5's stop ratio in his band (6.72) and the coaches' AC stop in theirs
  (6.00). Acceptance 1, the second tap, is not met, and is recorded as a gap of the head–turf brake.

## 10. On the up: the jab stance withdrawn (2026-12-05)

- **What the jab stance did.** At the ball the head descended at 18.3° (3.0 m/s along the aim, 1.0 m/s down), as
  steep as Gugan's slow full roll (16°), against 3.5° down at engine 0.47.0 and 6.0° up at the plain stance without a
  jab. The descent was never checked against play.
- **Gugan 5's target misread.** His twelve jab stops' mean, 7.15 ± 0.6, has "the scatter … about ± 2.0, which makes
  it clear that … the value of the mean has no particular significance". The mean of the lowest seven, 5.64 ± 0.6, is
  "probably a more realistic target for most players", and is the ratio his second tap of 0.400U belongs to. He finds
  the jab "a hazard to the court". The target is now 5.64 ± 0.6 (`reference/swing.json`, `GUGAN5`), confirmed by the
  user (2026-12-05): "I agree, we are chasing mirages".
- **The user's rulings** (2026-12-05): "We're supposed to hit the ball on the up for a stop shot. Feet further back,
  further forward in the arc. … the higher the ratio, the better the stopshot, but we shouldn't be damaging the
  lawn." The AC stop returns to PLAIN_STOP (6° back, 22.5 mm below the face's centre); `JAB_STOP` is removed.
- **The jab on the up.** A throwaway sweep on Gugan 5's setup at PLAIN_STOP, the angle read at the face's first touch:

  | Dip onset | Jab | Ratio | At the ball | Deepest | Turf |
  |---|---|---|---|---|---|
  | on time | 0–5 mm | 4.73–4.76 | 6.0° up | 0 | – |
  | 5 ms early | 1, 3, 5 mm | 4.89, 5.24, 5.56 | 5.1°, 3.2°, 1.2° up | 0 | – |
  | 5 ms early | 6, 7 mm | 5.48, 5.55 | 0.3° up, 0.7° down | 0, 0.90 mm | –, rubs |
  | 10 ms early | 1, 2, 3 mm | 5.03, 5.33, 5.56 | 4.1°, 2.2°, 0.3° up | 0 | – |
  | 10 ms early | 4, 5 mm | 5.32, 5.38 | 1.6°, 3.5° down | 0 | – |
  | 3 ms early | 7, 8 mm | 5.48, 5.58 | 2.0°, 1.4° up | 0.92, 1.71 mm | –, yield |

  The clean stops on the up top out at about 5.56. **Default: 5 mm from 5 ms early**, the head still rising 1.2° and
  never touching the turf. 3 mm from 10 ms early gives the same ratio at 0.3°: barely on the up.
- **Its cost.** The dip, still under way as the balls part, brings the hold to its grip limit in the follow-through
  (follow-grip-limit; no class, the balls gone, design A8 item 5): the canonical stop, and the text book from power
  0.5 (was 1.0). 3 mm from 10 ms early does not slip on the canonical stop.
- **Card** `2026-12-05-stop-on-the-up` (engine 0.49.0), the guard's new baseline: Gugan 5's stop 5.81 against 5.64 ±
  0.6 (z 0.28), the coaches' AC stop 4.81 (band 4.1–6.2); nothing else moves; objective 6.64.
- **Gugan 5's lawn** (2026-12-06, gap register G3). Gugan 5 now plays on its own lawn, its friction uniform as Gugan
  assumes; there the default stop reads 6.95, and the target is the twelve's mean, 7.15 ± 0.6, again (user ruling):
  the 5.64 retarget above answered Gugan 4's court's speed slope, not Gugan 5's stops. The stop is unchanged.
- **What stays.** Rulings 4–6 (the dig, the lawn, the early jab) stand for any jab that reaches the turf; §7–§9's
  measurements stay as the record of the jab stance and the head–turf brake.
