# Gap register, 2026-11-16

The reality scorecard design's §6 register: the targets no allowed setting reaches, each with its evidence, the
candidate mechanisms, the discriminating probe's result, and a recommendation. Which gaps become designs is the user's
ruling. Records: `2026-11-16-baseline` (objective 23.92), `2026-11-16-map`, the joint fit (`2026-11-16-fit.jsonl`,
`fit-best`). Probes: `scripts/gapProbe.ts <mode>`, each one run on one core at the reference values.

Sources: Gugan 4, https://oxfordcroquet.org/tech/gugan4/ (fetched 2026-11-16); Gugan 5 as `scripts/filmedStrokes.ts`
cites it; Penner, Can. J. Phys. 80, 931 (2002), as the strike–turf laws design cites it.

## G1. The croqueted ball's spin, Ω₂, flat in speed

- **Targets.** t6 Ω₂ at 1 ms after the ball–ball contact: −36% in every roll; Gugan +39 (C1F), 0 (C3), −25 to −35
  (C10, C25). Fit-target z from −0.1 (C10H) to −3.7 (C3F, C3P); held out, C3H −3.6 and C1F −7.6.
- **Map.** Only ballBallFriction moves it, uniformly (+2.3 z at its low bound, which costs objective 53.8).
- **Probes.**
  - `read-delay`, reads 1–5 ms after the contact: Ω₂ rises about 5 points/ms in every roll alike. Candidate (b), the
    read instant, moves slow and fast rolls equally: **refuted** as the trend's cause.
  - `read-delay --set ballTurfSliding=1`: doubles that rate, again in every roll alike. Candidate (a), the parameter
    alone: **refuted** as the trend's cause.
  - `read-distance`, reads once the ball has travelled 5–30 mm: the trend appears. At 15 mm: C10H −29 (−35), C10F −25
    (−25), C25F −31 (−23), C10P −24 (−30), C25P −31 (−29); C3H −19 (0), C3F −10 (0), C3P −14 (0); C1F +7 (+39).
  - `hop`: the croqueted ball leaves the ground 8–17 ms after the contact and is airborne for 44–73% of its first 30
    ms, so the ground stops adding topspin. C1F's Ω₂ stalls at +7 from 10 mm on.
- **Reading.** Gugan's speeds and spins are averages over a few ms and mm of video, and he notes that C1F's initial
  negative spin was overcome by frictional torque early in the record (Table 6, note ii). The model's start, −36%, is
  ≈ −2.5μ at μ 0.16: the ball–ball contact slides throughout. The flat trend is mostly a **comparison gap** (a
  fixed-time read against his fixed-window read); the slow rolls' residual is tied to G4's hop.
- **Recommendation.** Change the card to read Ω₂ (and v₂) as R·Δφ/Δx over the croqueted ball's first 15 mm after the
  contact (assumption: Gugan does not state the window; 10–20 mm brackets it). A card change, not physics, applied
  with the adopted baseline. Then G4 decides the slow residual.
- **Applied** (2026-11-17, `2026-11-17-window`, on G2's restart). Over the first 15 mm, v₂ = Δx/Δt and
  Ω₂ = ∫R·ω dt / ∫v dt. Objective 19.47 → **18.80**; table 6 4.45 → 3.78 (fit targets). Ω₂ z: C3F −3.7 → −2.7,
  C3P −3.7 → −2.8, C10F −1.2 → −0.8, C10P −0.7 → −0.3; held out C1F −7.6 → −5.0, C3H −3.6 → −3.1. v₂/U z: C3P
  4.2 → 3.1, C3F 1.1 → −0.1, C1F (held out) 6.7 → 3.3; C10F −2.1 → −2.4.
- **Reading.** The window's mean weighs the contact's −36% start, so it gains less than the probe's point read at
  15 mm: the slow rolls read −27 to −31, against the point read's −10 to −19 and Gugan's 0. The slow residual stays
  with G4's hop: airborne, the croqueted ball gains no topspin from the ground.

## G2. Striker's ball fast in the C25 rolls

- **Targets.** t6 w₁/U: C25F 0.73 (Gugan 0.50, z 10.6), C25P 0.76 (0.56, z 8.5, held out). Both fail the card's
  clean check. The slower full and pass rolls are low instead: C3F, C10F and C3P at z −2.9 to −3.9.
- **Map.** A cliff: faceFriction hi, ballBallFriction hi, handCouplingPeriod hi and ballTurfSliding mid/hi each move
  C25's w₁/U by −12 to −19 z, and flip its playability.
- **Probe** (`strike`). At C10 the face makes five contacts, 5.4–5.7 ms on in all, and the hands' impulse along the aim
  is 0.34–0.42 N·s. At C25, from 2.5 ms the face stays on ball 1 for 36–38 ms; the head *re-accelerates* from 0.47U to
  0.65U; the hands' impulse is 5.2–6.3 N·s (a mean of about 140 N, above pushForce's sourced 48–106 N).
- **Reading.** Candidate (a) **confirmed**: at C25 the hands drive the head, and through it ball 1, for 40 ms. Gugan
  describes the second contact as lasting several milliseconds. The hand coupling holds the head to the plan's track,
  and at C25 the plan runs faster than the struck head.
- **Recommendation.** A design: cap the coupling's force at the sourced push force, or let the plan's track yield to
  the contact. Discriminating run for that design: C25F with the coupling force capped at pushForce.
- **Reframed** (the user's "Reframe: fix the restart", 2026-11-17; `specs/2026-11-17-push-strength-design.md`). The push
  has ended at the departure (0.6 ms); C25's gap before the re-catch, 0.75–0.97 ms, fell under RESTART_HOLD's 1 ms, so
  the restart waited to 39–42 ms while the hands chased the plan.

### G2's discriminating run (2026-11-17, `gapProbe.ts restart`, reference values)

Restart (ms from first contact), and the gaps before it (ms). The strike's re-press is the first gap; the next is the
gap before the re-catch.

| Roll | 1 ms, one interval (was) | (a) 0.5 ms, one interval | (b) 1 ms summed | w₁/U (a) / Gugan |
|---|---|---|---|---|
| C3H | 2.93; 0.39, 4.30 | 2.43; 0.39, 4.46 | 2.54 | 0.438 / 0.380 |
| C10H | 2.63; 0.18, 2.83 | 2.13; 0.18, 2.92 | 2.45 | 0.404 / 0.400 |
| C10F | 2.89; 0.32, 1.21 | 2.39; 0.32, 1.29 | 2.57 | 0.465 / 0.569 |
| C10P | 2.95; 0.35, 1.12 | 2.45; 0.35, 1.18 | 2.60 | 0.480 / 0.520 |
| C25F | **42.10**; 0.22, 0.93 | 2.23; 0.22, 0.97 | 2.51 | 0.433 / 0.501 |
| C25P | **39.12**; 0.23, 0.75 | 2.25; 0.23, 0.76 | **38.14** | 0.438 / 0.557 |

- **(b) fails**: C25P's open time sums to 0.98 ms before the re-catch, under 1 ms.
- **(a) qualifies** and is adopted:
  - both C25 rolls restart before 5 ms;
  - C10H's head at the restart reads 2.498 m/s, against 2.532 at the old restart, which was taken after the strike
    had left the head;
  - C10H's last face contact ends at 5.5 ms.
- **(a)'s margin** is 0.11 ms each side: the largest rejected re-press is C3H's 0.39 ms, and the shortest accepted
  gap is C25P's 0.76 ms.
- C10H's re-press at the reference μ 0.16 is 0.18 ms; the spec's 0.38 ms was read at μ 0.06.

### G2 after the fix (`2026-11-17-restart`)

- **Card.** Objective **19.47** (baseline 23.92), at the reference values with no fit.
  - Table 6 7.23 → 4.45; playability 3.33 → 1.67; the other families are unchanged.
  - C25F w₁/U z 10.6 → −3.2, and it plays clean. Held out: C25P 8.5 → −5.0.
  - The cliff turns into a uniform undershoot. Every full and pass roll's striker's ball is now slow (w₁/U z: C3F
    −4.9, C10F −4.3, C3P −3.7, C10P −1.8, C25F −3.2, C25P −5.0).
- **Checks.**
  - Coaching ratios: full roll 1.16 → 1.34, out of its band (1.00–1.20); pass roll 1.12 → 1.29 (target under 0.99);
    half roll 1.77 → 1.78.
  - Lift: full roll 13.9 → 14.7 mm, pass roll 15.2 → 11.7 mm.
  - The pass roll's punch no longer outruns a coasting pass roll (1.4971 against 1.5034 m/s): the test is marked
    `it.fails`.
- **The hands after the restart** (spec §4), along the aim while the face is on the ball:

  | Roll | Mean | Peak | Time above F_push (92.2 N) |
  |---|---|---|---|
  | C10F | 22 N | 76 N | none |
  | C10P | 34 N | 80 N | none |
  | C25F | 41 N | 121 N | 0.47 ms |
  | C25P | 72 N | 174 N | 1.23 ms |

  - Before the fix the hands' impulse was 5.2–6.3 N·s; it is now 0.44–0.73 N·s.
  - C25P is still not clean: it exceeds the grip limit (superhuman, grip-limit). Its 1.23 ms above F_push is longer
    than a strike (0.6 ms). Under spec §4 this brings the strength cap back as **its own design**, now for the hands'
    peak on the re-catch, not the 40 ms chase.
- **The margin at the map's bounds** (§4). At ten of the twelve bound settings every C25 gap stays at 0.56 ms or more,
  and every re-press at 0.40 ms or less. The cliff remains at two:
  - ballBallFriction 0.06: C25P's gap is 0.30 ms and its restart is 38.6 ms; C10P's 0.52 ms re-press is read as the
    parting;
  - tangentialStiffnessRatio 2/3: C25F's gap is 0.47 ms and C25P's 0.02 ms (restarts at 41.6 and 38.6 ms).

  The fit pinned both parameters at their references, and ballBallFriction's low bound costs objective 53.8.
  Still, a refit could cross these cliffs. Spec §5 says a criterion on force or speed may then replace time.
- **Next.**
  - G1's card read (its own change).
  - Then the refit. With the cliff gone, the uniform undershoot and the coaching ratios are what the fit can work on.
  - The C25P grip-limit cap needs a design, and is a ruling for the user.
- **Probe** (`grip`, 2026-11-17, reference values, after the fix). C25P's grip-limit is the **bottom hand at 0.37 ms,
  inside the first strike** (face 0–0.60 ms), not the re-catch: 435 N, 395 along the aim and 182 down. C25F's bottom
  hand peaks at 399 N at 0.61 ms (92% of the limit), C10P's at 276 N. On the re-catch the top hand peaks at 235 N
  (C25P) and 175 N (C25F), half the limit. The force along the aim summed over both hands (174 N, above) hid which hand
  and when. A cap at F_push on the re-catch would not touch it: the cap is **dropped**.
- **Reading.** The strike decelerates the head in about 0.6 ms, and the bottom hand's guide resists it through the
  hand–arm chain (palm and finger stiffness, Dong et al. 2013). The limit is the hand's breakaway strength (Young et
  al. 2009, 435 ± 27 N), which the model applies to every step. Gugan filmed C25P played, so a real hand bears it; the
  limit's reach is a sub-millisecond shock against a breakaway strength.
- **Ruling** (2026-11-17): a grip limit reached inside the strike is not superhuman; the hold still slips at the
  limit. ENGINE 0.36.0 records the first saturation before the first departure and the first after it; one the strike
  began counts as the strike's while it runs on past the departure, and as a hold once it is still on at the restart
  (a 15 N grip's saturation, `shot.test.ts`, stays superhuman). The judge (`src/lab/play.ts`) rules out only a limit
  at or after the departure, or any without one. Card `2026-11-17-grip-strike`: C25P plays clean; objective 8.83 →
  **7.16** (playability 1.67 → 0).
- **What it unmasks.** Plans that were superhuman now play, and play poorly: the full roll's text book at power 2
  gives ratio 1.45 at the preset hold (1.62 found), the pass roll's at 1.6–2 gives 1.53–1.55 (target under 0.99).
  The striker's ball's shortfall again. Two firmness tests lose their example of a plan no hold admits (`it.fails`,
  restore with a new case). A saturation that never meets a restart (no 0.5 ms open) is not re-checked.

## G3. Gugan 5's drive and stop

- **Targets.** gugan5.drive 3.73 (4.23 ± 0.2, z −2.5); gugan5.stop 5.35 (7.15 ± 0.6, z −3.0). The slow test's stop
  assertion fails at the same 5.354.
- **Map.** Unreachable: no parameter moves either towards its target.
- **Probe** (`gugan5-balls`). On Gugan 5's own balls (e 0.772, not the card's 0.72): drive 3.79, stop 5.66.
- **Reading.** Ball e explains about a sixth of the stop's shortfall. Gugan 4's own filmed stops (Table 5) give ratios
  of 6.6, 4.2 and 4.1, and the model's are 5.2, 5.3 and 6.3: the model sits on Gugan 4 while Gugan 5 asks 7.15 of a
  jab stop on other balls and another lawn. A **target conflict** as much as a model gap; amendments 5–7 moved the stop
  from 6.91 (the old frictions give 5.76).
- **Recommendation.** The user's ruling: either play Gugan 5 on its own balls and keep it as a check, not a fit
  target, or treat it as a gap in the jab stop's technique. Until then the slow test's stop assertion stays failing,
  recorded.
- **Ruling** (2026-11-17): a check, played on Gugan 5's own balls (e 0.772). Card `2026-11-17-gugan5-check`: drive
  3.79 (z −2.2), stop 5.66 (z −2.5); objective 18.80 → **11.19**, its whole fall the family's removal. The slow
  test's stop assertion plays the same balls and is marked `it.fails`.
- **Drive diagnosed** (2026-12-05, engine 0.49.0, throwaway probes, no change). The stroke is not short: as the
  impact ends neither ball spins and their settled rolling speeds give (v₂/w₁)² 4.49, above Gugan's 4.23 and his
  calculated 4.12. The run-out loses it: the lawn's speed slope c (0.27 s/m, fitted to Gugan 4's court) slows the
  faster croqueted ball more. Gugan 5 assumes "a uniform friction force" on his "fairly fast court" and his drives
  bear it out. Gugan 5's drive and stop against c: 0.27, 3.77 and 5.81; 0.16, 3.96 and 6.17; 0.08, 4.13 and 6.51; 0,
  4.36 and 6.95 (the stop at c 0 without its jab 5.87, 3 mm 6.52).
- **Ruling** (2026-12-06): Gugan 5 plays on its own lawn, its friction uniform (`GUGAN5.lawnSpeedSlope` 0 in
  `gugan5World`), as on its own balls; every other target keeps Gugan 4's court's slope. Card
  `2026-12-06-gugan5-lawn`, the guard's baseline: gugan5.drive 4.36 (z +0.65, pass; was 3.77, z −2.28); gugan5.stop
  6.95 against 5.64 ± 0.6 (z +2.18, miss; was 5.81, z +0.28), its target to be reconsidered; nothing else moves.
- **Ruling** (2026-12-06): on Gugan 5's lawn the stop's target is the twelve's mean, 7.15 ± 0.6, again (5.64 from
  2026-12-05). Card `2026-12-06-gugan5-stop-mean`, the guard's baseline: gugan5.stop 6.95 (z −0.34, pass); pass 124,
  near 30, miss 35. G3 is closed: both Gugan 5 targets pass on his balls and lawn.

## G4. The croqueted ball's lift in the full and pass rolls

- **Targets.** look.lift: full roll 13.9 mm, pass roll 15.2 mm (band 0–5); half roll 4.8 passes.
- **Probes.**
  - `bed`: the bed's e is 0.13–0.15 above Penner's golf fit at every speed from 0.2 to 4 m/s. Shifted to Gugan's own
    A4R anchor (e 0.50 where Penner gives 0.37), Penner's shape gives the model's 0.62–0.66. The candidate in the
    design, the bed's missing rate-independent loss, is **refuted**.
  - `hop`: at the end of the ball–ball contact the croqueted ball moves *down*, at about 0.15·v₂ in every roll (−0.17
    to −1.19 m/s), though the contact normal tilts 0.3–0.8° upwards. The striker's topspin drags the croqueted ball's
    near surface down through the ball–ball friction; the bed then returns it 8–15 mm into the air.
- **Reading.** One impulse, the ball–ball friction under the striker's topspin, sets both G1's −36% start and G4's
  drive into the bed. A lower ball–ball μ cuts the lift but also the start spin that the fast rolls match.
- **Candidates.** (a) A sliding ball driven obliquely into turf loses more than a vertical drop (ploughing); the bed's
  rebound is calibrated on vertical drops only. (b) Ball–ball friction falls with slip speed. (c) The look band (0–5
  mm) is too tight for a ball driven down at 1 m/s.
- **Discriminating probe** (for its design). An oblique landing on the bed, v₂ 1–8 m/s horizontal with vz −0.15·v₂,
  against a vertical drop at the same vz: (a) predicts a lower e for the oblique one, which the bed does not now give.
- **Probe** (`oblique`, 2026-11-17, reference values). `land()` on a fresh bed, vz = −0.15·v₂:

  | v₂ m/s | vz m/s | e vertical | e oblique | vx out/in | Ω₂ out (in 0 / −0.36) | hop mm |
  |---|---|---|---|---|---|---|
  | 1 | −0.15 | 0.590 | 0.600 | 0.79 | 0.64 / 0.19 | 0.4 |
  | 2 | −0.30 | 0.662 | 0.676 | 0.84 | 0.46 / 0.03 | 2.1 |
  | 4 | −0.60 | 0.650 | 0.676 | 0.85 | 0.40 / −0.02 | 8.4 |
  | 6 | −0.90 | 0.629 | 0.667 | 0.85 | 0.39 / −0.04 | 18.4 |
  | 8 | −1.20 | 0.611 | 0.660 | 0.85 | 0.38 / −0.04 | 32.0 |

  - The bed gives the oblique landing a slightly *higher* vertical e (+0.01 to +0.05), and the same e whatever the
    spin. It has no ploughing loss; the hops (8–18 mm at 4–6 m/s) match the look check's 13–22 mm.
  - Caveat: in the strike the croqueted ball starts in its rest dent, not on a fresh bed.
- **Sources** (2026-11-17). Rigid wall: the oblique normal e exceeds the normal-impact e for solid sports balls
  (Sports Eng. Tech., doi 10.1177/17543371251327464), as the bed gives. Tennis on court: backspin raises the
  vertical energy loss, topspin lowers it (Sheffield thesis, etheses.whiterose.ac.uk/id/eprint/14607); the bed has
  no such dependence. The cricket-pitch study (James, Carré, Haake, doi 10.1007/978-0-387-46050-5_42) could not be
  read: login or 403 on every host. No source gives a magnitude for turf.
- **Cricket pitch** (James, Carré, Haake, The Engineering of Sport 6, Springer 2006, pp. 235 ff.; preview pages
  only, read 2026-11-18). A rigid-surface model with friction predicted rebound speed and spin but not angle; the
  authors attribute a steeper rebound than expected to the ball meeting the front of its own depression (citing
  Carré et al. 1999). The turf's crater raises the rebound rather than damping it: against (a) as framed, and
  relevant to the croqueted ball, which starts in its rest dent. The results pages are awaited.
- **Gugan 4 §10.2** (fetched 2026-11-18, `curl -sSLk`). The croqueted ball is driven down by the striker's ball, as
  the hop probe found, and "minor jumping" of it shows on the CA's standard-speed video and is "often seen for roll
  strokes in ordinary play". For C1F he finds it leaves the ground about 15 ms after the strike, with Ω₂ ≈ 0.4 gained
  from ground friction first, and estimates its descent angle δ ≈ β (the stroke angle, 16° there), its rebound about
  half its descent speed (his 1.5 multiplier), and the sliding friction μs ≈ 1.0 ("very approximate"; Hall's 0.5).
  He gives no measured height for ball 2: the video's vertical resolution is poor. Two-ball rolls restrain ball 1's
  rise by the sloping face; single-ball rolls jump 6–310 mm (Table 4(b)).
- **Heights his account implies** (an inference, not his figure): up = ½·v₂·tan β, hop = up²/2g, Table 6's v₂ and β:

  | | C3H | C10H | C1F | C3F | C10F | C25F | C3P | C10P | C25P |
  |---|---|---|---|---|---|---|---|---|---|
  | hop mm | 8 | 42 | 0.8 | 2 | 21 | 13 | 6 | 5 | 8 |

- **The band.** look.lift's 0–5 mm is the scorecard design's exit criterion 4 (shot.test.ts's two `it.skip`), not a
  source. Gugan's account puts the medium and fast rolls' hops at 5–42 mm, the range the model gives (13–22 mm):
  candidate (c) is supported, though by an inference from approximate figures.
- **A lead for G1's slow residual.** Gugan's μs ≈ 1.0 for the croqueted ball pressed into the turf is about twice
  `ballTurfSliding` (0.48), and his C1F ball 2 reaches Ω₂ ≈ 0.4 before it leaves the ground; the model's stalls at
  +0.07 by 10 mm.
- **Which ball** (`lifts`, 2026-11-18, reference values). The check takes the higher of the two balls. At the
  canonical strength (v₂ ≈ 2.1 m/s, a medium roll) it is the **striker's ball** in the full and pass rolls:

  | Roll | v₂ m/s | striker's, impact / flight mm | croqueted, impact / flight mm |
  |---|---|---|---|
  | half | 2.59 | 2.0 / 4.2 | 2.1 / 4.8 |
  | full | 2.07 | **14.7** / 12.2 | 4.1 / 1.8 |
  | pass | 2.06 | **11.7** / 7.5 | 4.1 / 1.8 |

- **The user's observation** (2026-11-18, with their son): the croqueted ball's hop is not normally perceived; it is
  recalled, rarely, in a powerful player's hard roll. The striker's ball has definitely been seen to lift.
- **Table 6's rolls** (`hop`, striker's peak added; the trace ends at 51 ms, so the faster rolls' peaks are still
  rising there):

  | | C3H | C10H | C1F | C3F | C10F | C25F | C3P | C10P | C25P |
  |---|---|---|---|---|---|---|---|---|---|
  | croqueted peak mm | 2.8 | 11.8 | 0.5 | 3.0 | 7.8 | 13.7 | 3.7 | 7.3 | 15.3 |
  | striker's peak mm | 2.6 | ≥20 | 1.9 | ≥13 | ≥28 | ≥44 | ≥12 | ≥25 | ≥50 |
  | striker's dip mm | 1.3 | 1.9 | 1.0 | 1.4 | 1.9 | 2.6 | 1.5 | 1.9 | 2.9 |

- **Gugan 4, Fig. 6** (C1F, U 1.2 m/s; `fig6.jpg` SHA-256 `0c44e97c4d6129fbd07e28c66d552feed332c407cd302e5ddce8ab5be41b6353`,
  read by eye at about 42 px a mm): ball 1 dips about 2.4 mm by 5 ms and rises to about +2.7 mm by 40–50 ms. The
  model's C1F: dip 1.0 mm, peak 1.9 mm. His only measured two-ball rise; no figure for the faster rolls.
- **Reading.** The croqueted ball's lift fits the observation: under 5 mm at medium strength, 14–15 mm at C25, the
  hard rolls where it is rarely seen. G4 is the striker's ball, which the user sees lift and Gugan measures at C1F
  within a millimetre of the model; above C1F it rises steeply (≥13 mm at C3F, ≥44 mm at C25F) with no source to
  judge it. The 0–5 mm band, unsourced, does not apply to the striker's ball as it stands.
- **Reading.** (a) is not refuted, but it is unsourced in magnitude, and the backspin direction is the one source
  that bears on it. (b) and (c) are untested.

## G5. Smaller misses, recorded

- Face contact time A1D 1.42 ms (1.00 ± 0.1); turf depth A2R 5.3 mm (4.0 ± 0.5, held out); CA A4D strike share 1.20
  and lawn share 0.54. Unreachable in the map; not probed further in this phase.
- User yardage at intensity 0.3: 23 yd against 15 (0.4 passes; the drive's 35 yd sits on its band's floor).
- Table 5 stop shots' Ω₁ has the wrong sign (C3S +6, C20S +19 against −14, −12); C20S's w₁/W 1.12 (1.61, z −7.2).
  - **Probe** (`stops`, 2026-11-17, reference values). Both misses are the touching strokes' (row 2's gap 0): C10S,
    at 0.5 mm, has the right sign (−25). Swept over the gap, all three stops move together:

    | Stroke | Figure | 0 | 0.1 mm | 0.25 mm | 0.5 mm | 1 mm | Gugan |
    |---|---|---|---|---|---|---|---|
    | C3S | w₁/W | 1.97 | 1.62 | 1.48 | 1.74 | 1.78 | 1.73 |
    | C3S | Ω₁ % | +6 | −2 | −17 | −28 | −28 | −14 |
    | C10S | w₁/W | 1.42 | 1.31 | 1.34 | 1.61 | 1.76 | 1.79 |
    | C10S | Ω₁ % | +12 | +5 | −10 | −25 | −28 | −12 |
    | C20S | w₁/W | 1.12 | 1.15 | 1.29 | 1.52 | 1.74 | 1.61 |
    | C20S | Ω₁ % | +19 | +8 | −8 | −22 | −28 | −12 |

    At gap 0 the strike's momentum is right (C20S w₁ + v₂ 1.59U, Gugan 1.59U) but split wrongly: the croqueted ball
    takes too much (v₂/U 1.23 against 1.09). From 0.5 mm the split and the sign match.
  - **Reading.** This is P2b.2b.2c.2c's carried gap (contact laws design, gate B, 2026-10-22). At gap 0 the face's and
    the ball–ball contact's matched time scales give a three-body push, and Donahue et al. (2008) find a touching
    doublet qualitatively unlike a separated one. The game plays every croquet stroke at DEFAULT_CROQUET_GAP, 0.75 mm,
    a stand-in fitted to these stops (gate D). The card alone plays them at the film's 0. Gugan's note (i) names the
    balls' surface milling, so the film's "touching" balls meet on the milling's ridges.
  - **The card across the touching stops' gap** (the rest of the card as `2026-11-17-gugan5-check`): objective 11.19
    at 0, 10.52 at 0.1 mm, 9.80 at 0.25, 8.86 at 0.5, **8.83 at 0.75**, 8.92 at 1 mm.
  - **Ruling** (2026-11-17): the card plays C3S and C20S at the game's 0.75 mm as fit targets, and keeps their gap-0
    figures as checks (`t5.<name>.touching.*`). Card `2026-11-17-touching-gap`: objective 11.19 → **8.83**; table 5
    3.80 → 1.43; every touching-stop target within 1.5 z, Ω₁ with Gugan's sign. Partly circular: 0.75 mm was fitted to
    these two stops (gate D). The three-body push at gap 0 stays carried.

## G6. The rolls' striker's ball slow (w₁/U)

The second refit's ruling (2026-11-17): the full and pass rolls' w₁/U undershoot is a gap of its own. Card
`2026-11-18-lift-split`, reference values: w₁/U z C1F −4.9, C3F −4.9, C10F −4.3, C25F −3.2, C3P −3.7, C10P −1.8,
C25P −5.0; the half rolls pass (C10H 0.2) or overshoot (C3H 3.6).

- **Not the read** (`gapProbe.ts w1-trace`). w₁ is settled by the read and holds to 20 ms and 30 mm after it in every
  roll (C3F 0.470 at the read, 0.455 from 2 ms on). Unlike G1, no comparison gap.
- **The lawn agrees.** The model's L1 is short in every full and pass roll (z −0.2 to −2.0), by about the square of
  the speed's shortfall (C3F 0.73 against (0.470/0.594)² = 0.63; C25P 0.69 against 0.62).
- **The budget** (`budget`, impulse along aim as a share of m·U, strike to the card's read; the parts sum to ball 1's
  Δp in every roll). Ball 1 takes 1.56–1.67 from the face, gives 0.94 to the croqueted ball in every roll, and loses
  0.15–0.28 to the turf after the face first leaves it, spinning up to roll. The hands add 0.10–0.27 to the head. The
  head's effective mass, (face − hands)·m/(1 − W), is 1.08–1.12 kg in every roll: the head (1.0 kg) and a little of
  the shaft.
- **The frictions do not close it** (`w1-trace --set`, w₁/U at C1F, C3F, C10F, C25F, C3P, C10P, C25P):

  | Set | C1F | C3F | C10F | C25F | C3P | C10P | C25P |
  |---|---|---|---|---|---|---|---|
  | reference | 0.528 | 0.470 | 0.465 | 0.433 | 0.488 | 0.480 | 0.438 |
  | ballBallFriction 0.06 | 0.498 | 0.502 | 0.495 | 0.455 | 0.502 | 0.484 | 0.778 |
  | faceFriction 0.6 | 0.473 | 0.486 | 0.447 | 0.398 | 0.474 | 0.438 | 0.377 |
  | ballTurfSliding 1.0 | 0.533 | 0.480 | 0.452 | 0.422 | 0.480 | 0.462 | 0.423 |
  | Gugan | 0.667 | 0.594 | 0.569 | 0.501 | 0.580 | 0.520 | 0.557 |

  Low ball–ball friction gains 0.02–0.03 but leaves ball 1 sliding at the read (Ω₁ 54–89% against Gugan's 87–100) and
  breaks C25P (0.778); Gugan's μs ≈ 1.0 (G4's lead) moves w₁ by ±0.01. The lead does not apply here.
- **Gugan's mallet** (Gugan 4 §10, the two-ball rolls; https://oxfordcroquet.org/tech/gugan4/, read 2026-11-18, page
  SHA-256 `862e21c87e857206eff63a9956407386e8167178c3e0275d619e2d02ae450b32`): Table 6 gives no mallet speed after
  impact "because they are essentially the same as for ball 1". His heads keep W ≈ w₁: 0.67 U at C1F falling to
  0.50 at C25F. The model's keep 0.39–0.42 U in every roll.
- **Reading.** The head gives up too much of its speed. For the head to end at Gugan's w₁ while the balls take
  Gugan's momentum, with the model's 1.1 kg, the hands must add more impulse through the impact (my estimate, from
  the budget; Gugan's W is a qualitative statement, not a measurement):

  | | C1F | C3F | C10F | C25F | C3P | C10P | C25P |
  |---|---|---|---|---|---|---|---|
  | model's hands, N·s | 0.08 | 0.17 | 0.50 | 0.65 | 0.28 | 0.60 | 0.95 |
  | extra wanted, N·s | 0.39 | 0.70 | 1.31 | 0.89 | 0.56 | 0.69 | 1.55 |
  | wanted ÷ model's | 5.9 | 5.1 | 3.6 | 2.4 | 3.0 | 2.1 | 2.6 |

  The slowest rolls want the most, relative to the model, which is the gap's shape. A push that carries the mallet
  through the ball (Gugan 4 cites CH's "push" limit, the mallet keeping its speed) is what the numbers describe. Both
  refits bought it with the grip: an 11–22 ms coupling period holds the head to the plan's path, so the hands add
  impulse. The grip's 0.08 s is the user's ruling.

### G6's push (`gapProbe.ts push`, 2026-11-18, reference values)

The hands' impulse along aim (N·s), strike to the card's read, split by source:

| | C1F | C3F | C10F | C25F | C3P | C10P | C25P |
|---|---|---|---|---|---|---|---|
| push intent | 0.002 | 0.004 | 0.008 | 0.012 | 0.005 | 0.007 | 0.013 |
| intent's peak, N | 4.9 | 10.8 | 20.6 | 32.7 | 12.3 | 19.7 | 36.1 |
| coupling (grip's spring) | 0.08 | 0.17 | 0.49 | 0.64 | 0.28 | 0.59 | 0.93 |
| extra wanted (G6) | 0.39 | 0.70 | 1.31 | 0.89 | 0.56 | 0.69 | 1.55 |
| extra ÷ read time, N | 36 | 97 | 115 | 99 | 55 | 71 | 191 |

- **The push does not act in the impact.** The intent is the sensed resistance, lagged by τ_push 0.125 s (the
  muscles' pace, gate ruling 2026-10-11), up to F_push 92.2 N, and it ends at the face's departure (the user,
  2026-11-15). The departure comes 0.6–0.8 ms after the strike, about 0.5% of τ_push, so the intent reaches 5–36 N and
  delivers 1–2% of the hands' impulse. The rest of the feed-forward adds nothing along aim. What the hands give is
  the coupling, the 0.08 s grip's spring towards the plan's path.
- **The size fits a push already on.** The extra impulse G6 wants, spread over the strike to the read, is a steady
  36–115 N in six of the seven rolls (C25P 191 N): about F_push (92.2 N, bounds 48–106 N), the arm's largest forward
  push. A steady force gives a fixed impulse, which is a larger share of m·U in a slow roll: the gap's shape.
- **Reading.** The model's push is reactive: it builds from the balls' resistance after the strike, so it cannot act
  inside a 10 ms impact. A pushed roll's hands are already driving the mallet through the ball when it arrives. A
  push primed before the contact, pressing along aim at about F_push through the face's contacts, would supply the
  wanted impulse with the grip left at 0.08 s. This would change two of the user's rulings, the push's sensed build
  (2026-10-11) and its end at the departure (2026-11-15), for the rolls.

### G6's primed push, tried (2026-11-18, throwaway edit to `pushIntent`, reverted)

The user's ruling (2026-11-18): design a push already on at contact. Before the design, two laws were tried in place
of the reactive intent, P = F_push·aim (92.2 N) from contact, on every stroke with a push (`w1-trace`, w₁/U):

| Law | C3H | C10H | C1F | C3F | C10F | C25F | C3P | C10P | C25P |
|---|---|---|---|---|---|---|---|---|---|
| reference (reactive) | 0.438 | 0.404 | 0.528 | 0.470 | 0.465 | 0.433 | 0.488 | 0.480 | 0.438 |
| primed, to the restart | 0.469 | 0.417 | 0.614 | 0.497 | 0.489 | 0.444 | 0.515 | 0.498 | 0.451 |
| primed, to the pendulum phase | 0.511 | 0.419 | 0.833 | 0.600 | 0.529 | 0.469 | 0.603 | 0.545 | 0.471 |
| Gugan | 0.380 | 0.400 | 0.667 | 0.594 | 0.569 | 0.501 | 0.580 | 0.520 | 0.557 |

- **To the restart** (1.2–2.5 ms): too short, +0.01 to +0.09.
- **To the pendulum phase**: C3F, C3P and C10P land within 0.03 of Gugan. C1F overshoots (0.83), with the head
  outrunning the ball (W 0.92 U against w₁ 0.83); the C25 rolls stay short; Ω₁ falls to 61–68% in the slow rolls
  (Gugan 93–100); the half rolls move too (C3H 0.44 → 0.51, away from Gugan).
- **Reading.** A steady push of about F_push has the right size where the push lasts about the impact. Where it
  outlasts the ball (C1F), the head chases past it, which Gugan's W ≈ w₁ and "no clear evidence of acceleration"
  rule out. The law wants a bound tied to the ball, not to the plan's phases.

### G6's primed push, the discriminating run (2026-11-18, throwaway edit, reverted)

The primed push design (`docs/superpowers/specs/2026-11-18-primed-push-design.md`, §2.3), candidates (a) carry and
(b) force–velocity, v₀ 2.03 m/s (Zhang et al., J. Hum. Kinet. 2025, DOI 10.5114/jhk/190224, single-arm ballistic
bench press throw, Table 1). w₁/U at the read, with Ω₁:

| Law | C3H | C10H | C1F | C3F | C10F | C25F | C3P | C10P | C25P |
|---|---|---|---|---|---|---|---|---|---|
| reference | 0.438 | 0.404 | 0.528 (79%) | 0.470 | 0.465 | 0.433 | 0.488 | 0.480 | 0.438 |
| (a) carry | 0.438 | 0.404 | 0.659 (62%) | 0.477 | 0.465 | 0.433 | 0.491 | 0.480 | 0.438 |
| (b) force–velocity | 0.440 | 0.404 | 0.545 (78%) | 0.474 | 0.467 | 0.434 | 0.491 | 0.480 | 0.438 |
| Gugan | 0.380 | 0.400 | 0.667 | 0.594 | 0.569 | 0.501 | 0.580 | 0.520 | 0.557 |

The press's impulse along aim (N·s), strike to departure + departure to read:

| Law | C1F | C3F | C10F | C25F | C3P | C10P | C25P |
|---|---|---|---|---|---|---|---|
| (a) | 0.073 + 0.036 | 0.062 + 0.013 | 0.058 + 0.004 | 0.056 + 0.000 | 0.060 + 0.011 | 0.058 + 0.004 | 0.055 + 0.000 |
| (b) | 0.038 + 0.729 | 0.001 + 0.126 | 0 | 0 | 0 + 0.059 | 0 | 0 |

- **Neither qualifies** (§2.3 "closer"): (a) leaves C10F, C25F, C10P and C25P unmoved and drops C1F's Ω₁ to 62%; (b)
  leaves C10P and C25P unmoved. The half rolls hold under both.
- **(a) ends the carry itself.** After the departure the croqueted ball holds the striker's back, so the head reaches
  w₁ within 0.1–0.4 ms; the latch fires at the very re-catch where the head carries the ball (Gugan's second contact).
  The press acts only through the first contact (0.06–0.07 N·s). W ≥ w₁ marks carrying as much as chasing.
- **(b) reads the wrong speed.** v is the hands' speed in the world, 1–6 m/s here, at or above v₀ from C3F up, so the
  press is nil. A bench press throw's v₀ is the arm's extension speed from rest; in a roll most of the hands' speed is
  the swing's, not the push's. The source does not match the movement.
- **Stop** (spec §2.4): a ruling is needed.

### G6's primed push, on the ball (2026-11-18, design amendment 1, throwaway edit, reverted)

The user's ruling "Press while on the ball": P = F_push·aim while the striker's face–ball pair is closed at the step's
start. w₁/U at the read (Ω₁), and the press's impulse along aim, strike to departure + departure to read (N·s):

| | C3H | C10H | C1F | C3F | C10F | C25F | C3P | C10P | C25P |
|---|---|---|---|---|---|---|---|---|---|
| reference | 0.438 (96%) | 0.404 (106%) | 0.528 (79%) | 0.470 (93%) | 0.465 (100%) | 0.433 (100%) | 0.488 (87%) | 0.480 (96%) | 0.438 (100%) |
| (d) on the ball | 0.442 (96%) | 0.405 (106%) | 0.546 (76%) | 0.496 (87%) | 0.486 (94%) | 0.444 (97%) | 0.502 (86%) | 0.493 (94%) | 0.455 (93%) |
| Gugan | 0.380 | 0.400 | 0.667 | 0.594 | 0.569 | 0.501 | 0.580 | 0.520 | 0.557 |
| press, N·s | | | 0.07 + 0.22 | 0.06 + 0.34 | 0.06 + 0.47 | 0.06 + 0.47 | 0.06 + 0.32 | 0.06 + 0.51 | 0.06 + 0.65 |

Canonical ratios (`canonicalSetup`, open lawn): half roll 1.782 → 1.757, full 1.335 → 1.306, pass 1.285 → 1.243.

- **Closer:** all seven full and pass rolls, none past Gugan; each closes 13–21% of its gap.
- **No chase:** W < w₁ at the read in every roll. **The half rolls hold:** C3H +0.004, C10H +0.001, ratio −0.025.
- **The ball rolls: fails by the letter.** Ω₁ falls 6, 6 and 7 points in C3F, C10F and C25P against §2.3's 5, though
  every value stays within Gugan's 87–100.
- **The size.** The press gives 0.29–0.71 N·s against the 0.39–1.55 wanted, the face on the ball for 2.4–7.1 ms after
  the departure (impulse ÷ F_push), a third to a half of the time to the read. Pressing in the gaps is what chases.

### G6's primed push, for good (`2026-11-20-primed-push`, against `2026-11-18-lift-split`)

The user's ruling "Yes, implement it" (2026-11-18): law (d) in the engine (43c3d9e, ENGINE_VERSION 0.37.0), the sensed
resistance and its lag retired, fourteen free parameters, reference values, no refit. Objective 7.16 → 7.97;
pass 118 → 120, near 32 → 31, miss 39 → 38. Σz² by family (all rows; fit rows where they differ):

| Family | lift-split | primed-push |
|---|---|---|
| table6 | 239.10 (fit 113.41) | 200.75 (fit 87.67) |
| lawn | 84.30 | 80.88 |
| coaching | 10.16 | 7.28 |
| look | 3.64 | 4.01 |
| playability | 0.00 | 25.00 (fit) |
| strike, gugan5, table5, turf, ca, user | unchanged | unchanged |
| total | 569.87 (fit 188.77) | 550.58 (fit 188.03) |

The rolls' w₁/U rows, z on each card:

| | C3H | C10H | C1F | C3F | C10F | C25F | C3P | C10P | C25P |
|---|---|---|---|---|---|---|---|---|---|
| lift-split | 3.57 | 0.23 | −4.89 | −4.93 | −4.28 | −3.16 | −3.73 | −1.83 | −5.04 |
| primed-push | 3.82 | 0.30 | −4.25 | −3.90 | −3.42 | −2.66 | −3.18 | −1.22 | −4.31 |

- **G6 closes in part.** Every full and pass roll's w₁/U moves towards Gugan by 0.5–1.0 z; none passes. C10P is near.
  v₂/U, Ω₂ and the lawn's L₂ do not move; L₁ moves with w₁ (C3F −1.36 → 0.23).
- **Coaching:** the full roll's ratio 1.34 → 1.31 (z 1.13 → 0.88, now a pass); the pass roll's 1.29 → 1.24 (z 2.98 →
  2.55, still a miss).
- **New miss, C3F's play:** at its U (2.71 m/s, p 0.799) C3F now plays unpractised (impact-off-face), scored 5 (25 in
  Σz²), which outweighs Table 6's gain and lifts the objective. The throwaway run read the figures but not the play's
  class. The figures above are still read from the setup played.
- **Look:** the lift rows stay inside their 0–5 bands (half 4.81, full 4.10, pass 4.06); the C1F striker's rise moves
  −1.62 → −1.74 z (near).
- **Next:** the refit on this card, with C3F's off-face play the first thing it must clear; the rest of G6 (0.39–1.55
  N·s wanted against 0.29–0.71 given) stays open for the refit to show how much the fitted parameters recover.

### C3F's off-face play, traced (2026-11-20, scratch probe on `playJudged`, reference values)

C3F at Gugan's U (p 0.799), the practised run, against the baseline engine (8d9cc46, before law (d)):

| | baseline | primed push |
|---|---|---|
| face–striker intervals, ms | 0.01–0.68, 1.34–2.34, 5.11–6.24 | the same three, then 9.88–11.34 |
| head / striker's ball at 12 ms, m/s | 1.11 / 1.23 | 1.22 / 1.34 |
| impact ends | 96.6 ms | at the cap, 450 ms |
| later contacts | none seen | the head's edge, 406.9–407.9, 414.4–415.5, 424.9–426.3 ms |
| practice | 1 pass, in band | 3 passes, `impact-off-face` each |

- **What the press changes.** It leaves the head 0.1 m/s faster and within a few mm of the ball, so `stillReaching`
  keeps the impact open (the only end test that differs: both runs are quiet from their last contact and the
  turf has settled). The re-anchored path then drives the head from 1.07 m/s at 100 ms to 1.46 m/s at 300 ms,
  faster than the ball's 1.25–1.29. The head rises 35 mm and comes down again, so its lower edge lands on top of the
  ball at 407 ms.
- **The baseline hides the same catch.** Its follow-through head (1.02 → 1.50 m/s by 275 ms) overtakes the ball as
  it rolls on from the handover. The ball's path here is estimated at a constant 0.29 m/s² deceleration, the primed
  run's figure. Their centres along aim close to 0.157 m, the face–ball contact distance, at about 290 ms and to
  0.115 m by 440 ms. The head is then 31 mm above its height at the strike, so the face's lower edge is 2 mm above
  the ball's centre. The follow-through has no head–ball contact, so the second hit goes unseen, and the
  baseline's C3F scored clean only because its impact had ended at 96.6 ms.
- **So the fault is older than law (d).** In slow full rolls the follow-through's path outruns the striker's ball.
  Law (d) only makes the impact last long enough to see it. A refit cannot fix that honestly. The cheapest way to
  clear the row is any parameter that ends the impact sooner, which would hide the second hit again.
- **Open:** which other rolls the follow-through overtakes unseen (C1F, and the canonical full and pass rolls at
  low power, are the likely ones), and whether the follow-through or the end test should change. That is a ruling
  for the user.

### G6's late hits, seen (`2026-11-20-catch-seen`, against `2026-11-20-primed-push`)

Soft follow-through design §2.1, engine 0.38.0: the follow-through's catch carries the balls on by phase 2 (handover,
`simulateFreeMotion`, no boundary halt) instead of a straight line, and a catch past the default cap moves it once.
Late-hit survey, rows with any late hit (`docs/superpowers/probes/late-hit/2026-11-20-catch-seen.txt`):

| rows | primed push | catch seen |
|---|---|---|
| Table 6 (9) | C3F | C1F, C3F, C3P |
| half roll (8) | 0 | 0 |
| full roll (8) | p 0.8 | p 0.2, 0.4, 0.5, 0.6, 0.8, 1.0, canonical (0.885) |
| pass roll (8) | 0 | p 0.6, 0.8, 1.0, canonical (0.900) |

- **The fault is not only in soft strokes.** The canonical full roll's edge lands on the striker's ball at 378.7 ms,
  the canonical pass roll's face at 434.1 ms; both are 29.1.6.1 effects past `EFFECT_SPEED` (+29.5 %, +18.1 %), and
  both plays end unpractised (`impact-off-face`), their ratios 1.025 and 1.048 (were 1.306 and 1.243). Full roll
  p 0.3 and pass roll p 0.3 stay unlawful (`impact-cap`): the impact is still open at the moved cap.
- **Card:** objective 14.64 (was 7.97). Four rows newly miss, each z 5: `play.t6.C1F`, `play.t6.C3P`,
  `play.canon.full-roll`, `play.canon.pass-roll`. `lawn.t6.C3P.L1` 1.16 (was −0.26). Every other family unchanged.
- **Cost:** a full roll held open to ~0.4 s integrates about 3× longer (1.26 s, was 0.45 s); the suite takes 1010 s,
  and the local test default goes to CI's 60 s.
- **Consequence for the plan.** §2.2 scales the reach only below the canonical `contactSpeed`, and §2.3 only finishes
  slower than 4 m/s, so neither can clear the canonical full and pass rolls' late hits. The spec's expected outcome
  ("no canonical stroke late-hits", canonical pins held to the bit) no longer follows from Tasks 3–4. A ruling for
  the user before Task 3.
- **Ruled (2026-11-20):** the late hit stays a fault (Law 29.2.5). The user briefly accepted it provisionally, then
  withdrew that (reverted in dc05e42) in favour of the muted follow-through: "for softer shots, less slower
  follow-through. If you're not hitting the ball hard, you don't need to follow through or push through." The plan
  runs as written, Tasks 3–6. The canonical rolls' late hits are expected to survive Tasks 3–4, which would trigger
  the stop rule there.

### G6's soft follow-through: the reach (`2026-11-20-reach-scaled`, against `2026-11-20-catch-seen`)

Soft follow-through design §2.2, engine 0.39.0: below `REACH_REF_SPEED` (2.999, 3 and 3 m/s for the half, full and
pass rolls, their canonical `contactSpeed` rounded down), the hands' reach is the reach given ·
contactSpeed/REACH_REF_SPEED. As amended in this task, a shot's own `stroke.handReach` is scaled too: the text book
gives every stroke its preset's reach explicitly. Late-hit survey
(`docs/superpowers/probes/late-hit/2026-11-20-reach-scaled.txt`), rows with any late hit:

| rows | catch seen | reach scaled |
|---|---|---|
| Table 6 (9) | C1F, C3F, C3P | C1F, C3F, C3P |
| half roll | 0 | 0 |
| full roll | p 0.2, 0.4–1.0, canonical | p 0.2–1.0, canonical |
| pass roll | p 0.6–1.0, canonical | p 0.2, 0.3, 0.5–1.0, canonical |

- **The shorter reach alone makes the soft rolls worse.** The push ends sooner, and the finish still stretches up to
  5× for a slow pace (flat push amendment 3). The head then follows the ball and hits it again and again: at full
  roll p 0.3–0.8, 4 to 17 face contacts from 380 to 830 ms after the strike, each +18–23 % pace at 0.0°, which is
  29.1.6.1. C1F and C3F move from mishits (`impact-off-face`) to 29.1.6.1. Pass roll p 0.5, clean before, now
  late-hits off the face (ratio 1.19 → 1.04 in `playPin`).
- **Every Table 6 roll above p 1** (C10F, C25F, C10P, C25P) is clean, as are the half rolls: the harder strokes do
  not late-hit.
- **Card:** objective 14.65 (was 14.64). Every w₁/U is unchanged, and the same five plays miss. `lawn.t6.C1F` and
  `lawn.t6.C3F` move by under 0.1 z.
- **Stop rules:** no canonical pin moved, and no Table 6 w₁/U moved. Task 4 (§2.3, the finish no longer stretching)
  is next. Its test is whether a short push with a short finish stops the head behind the ball.
- **Moves re-pinned:** `playPin.json` (the half, full and pass rolls at p 0.5); the full roll's tap now ends its
  push (`followCap` false); and `followThrough.test`'s push-whose-end-is-never-found, which no preset can now give.

### G6's soft follow-through: the finish (`2026-11-20-finish-shrunk`, against `2026-11-20-reach-scaled`)

Soft follow-through design §2.3, engine 0.40.0: `finishShare(V)` = max(FINISH_SHARE_MIN 0.25, min(1,
V/FINISH_REF_PACE 4)) for V > 0, else 1. A slower finish carries for less time; flat push amendment 3's stretch and
`FINISH_SHARE_MAX` are retired. Late-hit survey (`docs/superpowers/probes/late-hit/2026-11-20-finish-shrunk.txt`),
rows with any late hit:

| rows | reach scaled | finish shrunk |
|---|---|---|
| Table 6 (9) | C1F, C3F, C3P | C3F, C3P |
| half roll | 0 | 0 |
| full roll | p 0.2–1.0, canonical | p 0.8, 1.0, canonical |
| pass roll | p 0.2, 0.3, 0.5–1.0, canonical | p 0.8, 1.0, canonical |

- **The soft rolls are clean.** Every half roll, the full and pass rolls at p 0.2–0.6, and C1F (ratio 1.223).
- **A band at p 0.8–1.0 still late-hits:** the full and pass rolls at p 0.8, 1.0 and canonical, C3F (p 0.80) and
  C3P (p 0.92). Each makes two face contacts some 300–350 ms after the parting, +17–33 % pace at 0.0°: 29.1.6.1.
  The rolls above p 1.1 (C10F, C25F, C10P, C25P) stay clean. The head no longer meets the ball on its edge, so no
  surveyed row now raises `impact-off-face`.
- **Card:** objective 12.98 (was 14.65). Every w₁/U is unchanged. `play.t6.C1F` now passes; `coach.full-roll` 1.00,
  `coach.pass-roll` 1.04.
- **Stop rules:** the first tripped. The canonical full roll moves from `impact-off-face` (three passes, ratio 1.025)
  to 29.1.6.1 (one pass, 1.001), and the pass roll from ratio 1.048 to 1.042, also 29.1.6.1. **Ruled (2026-11-20):**
  the user's "Accept the move"; one FINISH_REF_PACE of 4 m/s is kept. No Table 6 w₁/U moved.
- **Moves re-pinned:** `playPin.json`; the canonical full and pass rolls and the full roll's found-hold sample at p 1
  (all 29.1.6.1, one pass); the full roll held at 0.2 (29.1.6.1, was off the face); the least hold that doesn't slip
  (σ 0, was 0.16875; ratio 1.047); the tap at p 0.1 (admissible at firmness 0, ratio 1.175, was `impact-cap`); the
  band's full roll (null, was off the face); the flat push follow-through's full roll (impact ends 325.8 ms, nothing
  off the face); the dipped arc's follow-through flags (no `follow-grip-limit`); `track.test`'s ease and quarter turn.
- **Next:** Task 5. The late hits left are not the soft shots §2.4's brake was written for, so its shape goes to the
  user.

### G6's soft follow-through: no faster than the ball (`2026-11-20-finish-retimed`, against `2026-11-20-finish-shrunk`)

**Ruled (2026-11-20).** In place of §2.4's brake, the user ruled that the follow-through never carries the head faster
than the ball, by re-timing the finish (spec §2.4, "Ruled in the run"). The cause, from the canonical full roll: the
path restarts at the first parting at the head's pace, 1.74 m/s, but the strike leaves the ball at 1.48 m/s, and it
settles to 1.39. The finish's carry then holds the head at 1.52–1.58 m/s, and it catches the ball at about 325 ms.

Engine 0.41.0: at the finish's start, or at the impact's end if that comes first, the re-anchored plan's clock eases
down to k = c/w over the finish's ease. Here c is the largest pace at which phase 2's projected ball is still at least
as fast when the head comes to rest, and w is the plan's fastest head pace over the finish. Where the ball leaves well
ahead, k = 1 and nothing changes.

- **Survey** (`docs/superpowers/probes/late-hit/2026-11-20-finish-retimed.txt`): **no late hits.** Every Table 6 roll
  and every half, full and pass roll row is clean (was C3F, C3P and the full and pass rolls at p 0.8, 1.0 and
  canonical). C3F's ratio is 1.310 (was 1.053) and C3P's 1.264 (was 1.001).
- **Card:** objective **6.30** (was 12.98). Every `play.*` row is clean, `play.t6.C3F`, `play.t6.C3P`,
  `play.canon.full-roll` and `play.canon.pass-roll` among them. Every w₁/U is unchanged. Worse:
  - `lawn.t6.C3F.L1`, z −1.21 (was −0.02);
  - `coach.pass-roll`, ratio 1.24 against ≤ 0.99. The canonical rolls are back at their primed-push results (full
    1.306, pass 1.2426, lawful in one pass), so G2's ratio gap is open again for the refit.
- **Stop rules:** no Table 6 w₁/U moved, and no stroke late-hits. The canonical moves restore the pins as they stood
  before §2.1.
- **Moves re-pinned:** `playPin.json`; the canonical full and pass rolls and the full roll's sample at p 1 (lawful,
  firmness 0, ratio 1.447), all as before §2.1. The held-firm full roll at power 1, hold 0.2, plays clean, so the
  off-face case is an `it.fails` again with no known case. The flat push follow-through's full roll ends its impact at
  90.5 ms and now passes the same clear-of-the-balls check as the half roll.
- **Next:** the refit on this card (`2026-11-20-finish-retimed`, objective 6.30). G6's late hits are closed. The first
  thing the refit must clear is G2's ratio gap (full roll 1.306, pass roll 1.24).

## The joint fit

Nelder–Mead over seven parameters converged after 112 cards (simplex spread under 0.05): objective **17.49**
against the baseline's 23.92. Records `2026-11-16-fit.jsonl`, `2026-11-17-fit-best`.

| Parameter | Reference | Fitted | Note |
|---|---|---|---|
| faceFriction | 0.38 | 0.44 | 60% of [0.2, 0.6] |
| ballBallFriction | 0.16 | 0.150 | |
| tangentialStiffnessRatio | 2/7 | 2/7 | **pinned at its lower bound**, the reference |
| handCouplingPeriod | 0.080 | 0.077 | |
| handCouplingDampingRatio | 0.70 | 0.69 | |
| armMass | 0.80 | 0.95 | |
| ballTurfSliding | 0.48 | 0.48 | **pinned at its lower bound**, the reference |

- **By family** (Σz²/count, fit targets): table 6 7.23 → 3.56; playability 3.33 → 1.67; Gugan 5 7.60 → 6.53;
  table 5 3.80 → 3.78; strike 1.95 and turf 0.00 unchanged.
- **Where the gain is.** About 5.3 of the 6.4 comes from one target pair: faceFriction 0.44 takes C25F across G2's
  cliff (w₁/U z 10.6 → −3.3, playability 5 → 0). The cliff is not closed, only crossed: C25F now undershoots, and a
  small move in faceFriction would put it back.
- **Held out.** C25P w₁/U 8.5 → 1.7 (still not clean), C25P L1 1.1 → 0.0; worse: C3H w₁/U 3.6 → 4.6, C25F L1
  0.65 → −1.44. Every other held-out target moves by under 0.3 z.
- **Checks.** Lift falls (full roll 13.9 → 11.4 mm, pass roll 15.2 → 12.3), still outside 0–5. The pass roll's
  ratio worsens, 1.12 → 1.21 (it should be under 0.99: the striker's ball should go further), and the full roll's
  leaves its band, 1.16 → 1.23 (1.00–1.20).
- **Reading.** No setting in the bounds reaches the large misses; the fit's one big gain is G2's cliff, which is
  a mechanism, not a value. The two pinned parameters sit at their references, so the fit asks for nothing outside
  the sourced bounds.
- **Recommendation.** Keep the reference values; design G2 (cap the hand coupling at the sourced push force) and
  apply G1's card read, then refit. With the cliff gone, the fit's remaining moves (faceFriction, armMass) can be
  judged on their own, and the pass roll stays the shot it is.

## The refit (2026-11-17, on G2's restart and G1's window read)

The same Nelder–Mead, parameters, bounds and stop, from the reference values on `2026-11-17-window` (18.80). It
converged after 61 cards: objective **16.64**. Records `2026-11-17-refit.jsonl`, `2026-11-17-refit-best`.

| Parameter | Reference | Fitted | Note |
|---|---|---|---|
| faceFriction | 0.38 | 0.470 | 68% of [0.2, 0.6] |
| ballBallFriction | 0.16 | 0.138 | |
| tangentialStiffnessRatio | 2/7 | 0.294 | at its lower bound, the reference |
| handCouplingPeriod | 0.080 | **0.011** | **1% of [0.01, 0.2]: at its lower bound** |
| handCouplingDampingRatio | 0.70 | 0.83 | |
| armMass | 0.80 | 0.97 | |
| ballTurfSliding | 0.48 | 0.548 | |

- **By family** (Σz²/count): table 6 3.78 → 2.79; Gugan 5 7.61 → 6.52 (stop 5.35 → 5.61); table 5 3.80 → 3.73;
  strike, playability (C25P still not clean) and turf unchanged.
- **Where the gain is.** The slow full and pass rolls' striker's ball: w₁/U z C3F −4.9 → −2.3, C3P −3.7 → −2.1, C1F
  (held out) −4.9 → −3.3. Ω₂ moves about 0.5 z towards Gugan in every roll (lower ballBallFriction).
- **Worse.** Fit: C10H w₁/U 0.2 → 1.3, C3F Ω₁ 0.0 → −1.9, C3P Ω₁ −1.0 → −1.8, C25F w₁/U −3.2 → −3.5. Held out: C3H
  w₁/U 3.6 → 4.4, C25P w₁/U −5.0 → −5.9, C1F Ω₁ −2.1 → −3.2.
- **Checks.** Coaching ratios improve: full roll 1.34 → 1.27 (band 1.00–1.20), pass roll 1.29 → 1.25 (under 0.99).
  Lift: full roll 14.7 → 12.3 mm, pass roll 11.7 → 10.3, half roll 4.8 → 6.2 (band 0–5).
- **Reading.** The fit's main move is the grip: an 11 ms coupling period, at the bound's floor, holds the hands to
  the plan's path so the hands carry the striker's ball in the slow rolls. The period is the user's decision
  (2026-10-05, 0.08 s), provisional, and the two-hand model no longer constrains it (contact.json's note); the
  sources give no value. A bound-pinned fit says the card wants a mechanism the period stands in for, as the first fit's cliff did.
- **Recommendation.** Keep the reference values. The period is the user's ruling: adopt 0.011 s, or keep 0.08 s and
  treat the slow rolls' undershoot (w₁/U) as a gap of its own.
- **Rulings** (2026-11-17), in order:
  1. The grip period stays 0.08 s; the reference values are kept.
  2. G3: Gugan 5 becomes a check on its own balls (above).
  3. Table 5's stop shots (C20S w₁/W, the stops' Ω₁ sign): probe, then design.
  4. Then the C25P grip-limit cap's design, then a refit, which judges the grip period again.

## The second refit (2026-11-17, on G3, the touching stops at 0.75 mm and G2's grip ruling)

The same Nelder–Mead, parameters, bounds and stop, from the reference values on the 7.16 card. It converged after
111 cards: objective **5.22**. Records `2026-11-17-refit2.jsonl`, `2026-11-17-refit2-best`.

| Parameter | Reference | Fitted | Note |
|---|---|---|---|
| faceFriction | 0.38 | 0.224 | 6% of [0.2, 0.6] |
| ballBallFriction | 0.16 | 0.096 | 8% of [0.06, 0.5] |
| tangentialStiffnessRatio | 2/7 | 0.365 | |
| handCouplingPeriod | 0.080 | **0.0217** | 6% of [0.01, 0.2]: low, no longer at the floor |
| handCouplingDampingRatio | 0.70 | 0.986 | 98%: at its upper bound |
| armMass | 0.80 | 1.09 | |
| ballTurfSliding | 0.48 | 0.528 | |

- **Where the gain is.** As in the first refit, the slow full and pass rolls' striker's ball: w₁/U z C3F −4.9 → −2.3,
  C3P −3.7 → −0.8, C10F −4.3 → −2.3, C25F −3.2 → −1.4; held out C1F −4.9 → −2.9, C25P −5.0 → −3.6. The rolls' Ω₂
  move towards Gugan (C3F −2.7 → −1.6, C3P −2.8 → −1.7, C3H −3.1 → −1.9); table 6's lawn distances all within 2 z.
- **Worse.** Fit: C3P v₂/U 3.1 → 4.2, C3F v₂/U −0.1 → 1.0, C10H Ω₂ 0.0 → 1.4, table 5's C10S w₁/W −2.5 → −2.7.
  Held out: C1F v₂/U 3.3 → 5.0, C3H Ω₁ 0.4 → 1.8. Checks: Gugan 5's stop −2.5 → −4.2.
- **Look.** Lift (band 0–5 mm): half roll **17.3 mm**, z 0 → 6.1 (was in the band); full roll **21.9 mm**, z 4.8 →
  8.5; pass roll 12.7 mm, z 3.3 → 3.9. Coaching: full roll 1.31 (band 1.00–1.20) and pass roll 1.18 (under 0.99)
  improve; the stop's ratio 3.89 leaves its band (4.1–6.2).
- **Reading.** The grip again carries the gain: a 22 ms period, critically damped, holds the hands to the plan's path
  through the slow rolls. Three of the seven parameters sit at or near a bound (face and ball-ball friction low,
  damping at 1), and the half roll's lift leaves its band by a factor of three: the card is bought with a look the
  user validates by. The period is the user's ruling (1 above).
- **Recommendation.** Keep the reference values; treat the slow rolls' undershoot (w₁/U) as a gap of its own, and
  read the lift (G4) before any further fit, since the fit trades against it.
- **Ruling** (2026-11-17): keep the reference values; the grip period stays 0.08 s. The slow rolls' undershoot
  (w₁/U) is a gap of its own, and G4 (lift) is read first.

### G4 ruling and card (2026-11-18)

- **Ruling** (the user): split the lift check by ball. The croqueted ball keeps 0–5 mm at the canonical strength,
  on the user's observation; the striker's ball is judged on Gugan 4's Fig. 6 (C1F's dip 2.4 and rise 2.7 mm, ± 0.5
  mm, a by-eye reading), and its height in a medium roll waits on the user's observation.
- **Applied.** `look.lift.<roll>` is now the croqueted ball's; `look.c1f.striker.{dip,rise}` are new checks (job
  `c1f-rise`); shot.test.ts's full- and pass-roll low-flight cases return as the croqueted ball's bound (were
  `it.skip`).
- **Card** `2026-11-18-lift-split`: objective 7.16 (checks only). Lift: half 4.81, full 4.10, pass 4.06 mm, all
  pass. C1F's striker's ball: dip 1.90 (z −1.0), rise 1.89 (z −1.6), both near. Misses 41 → 39.
- **Open.** The striker's ball's lift in medium and hard rolls (≥ 13 mm at C3F, ≥ 44 mm at C25F) is unjudged; the
  user's observation would bound it. The C1F lead (μs ≈ 1.0 against `ballTurfSliding` 0.48) goes to the slow rolls'
  undershoot.

## The third refit (2026-11-20, on G6's re-timed finish)

The same Nelder–Mead, parameters, bounds and stop, from the reference values on `2026-11-20-finish-retimed` (6.30).
It converged after 79 cards: objective **4.78**. Records `2026-11-20-refit3.jsonl`, `2026-11-20-refit3-best`.

| Parameter | Reference | Fitted | Note |
|---|---|---|---|
| faceFriction | 0.38 | 0.281 | 20% of [0.2, 0.6] |
| ballBallFriction | 0.16 | 0.111 | 12% of [0.06, 0.5] |
| tangentialStiffnessRatio | 2/7 | 0.353 | |
| handCouplingPeriod | 0.080 | **0.0253** | 8% of [0.01, 0.2]: low, as in both earlier refits |
| handCouplingDampingRatio | 0.70 | 0.68 | |
| armMass | 0.80 | 1.08 | |
| ballTurfSliding | 0.48 | 0.665 | |

No parameter sits at a bound.

- **By family** (Σz²/count): table 6 2.92 → 1.54; table 5 1.43 → 1.29; strike, playability (all clean) and turf
  unchanged.
- **G2.** `coach.full-roll` 1.15, in its band (1.00–1.20; was 1.31, z 0.88). `coach.pass-roll` 1.08 against ≤ 0.99,
  z 2.55 → 0.91: closer, not closed.
- **Where the gain is.** The rolls' striker's ball, w₁/U z: C3F −3.90 → −1.92, C3P −3.18 → −0.83, C10F −3.42 →
  −1.87, C25F −2.66 → −1.31; held out C1F −4.25 → −2.47, C25P −4.31 → −2.82. The rolls' Ω₂ move towards Gugan (C3F
  −2.68 → −1.55, C3P −2.84 → −1.72, C1F −4.95 → −3.36). `lawn.t6.C3F.L1` −1.21 → −0.45.
- **Worse.** Fit: C10H w₁/U 0.30 → 1.06, C10H Ω₂ 0.04 → 1.13, C10P Ω₁ 0.73 → 1.09, C3S L2/L1 −0.90 → −1.16.
  Held out: C3H Ω₁ 0.36 → 1.67, `lawn.t6.C3H.L1` 0.99 → 1.64. Checks: Gugan 5's stop −2.49 → −3.69;
  `coach.stop-ac` 4.13, at the foot of its band (4.10–6.20).
- **Look.** Every ride is clean; lift half 2.28, full 1.91, pass 1.86 mm (band 0–5); C1F's striker's ball dip 2.01
  (z −0.79), rise 2.71 (z 0.02). The look the second refit broke holds.
- **Reading.** As before, a short grip period carries much of the gain (25 ms against the ruled 0.08 s), now without
  the lift penalty and with no parameter at a bound. Whether the gain survives at 0.08 s is not measured.
- **At 0.08 s** (`2026-11-20-refit3-grip80`, the six other fitted values, the grip period at its ruled value):
  objective **5.13** (reference 6.30, fit 4.78). The six carry 1.17 of the fit's 1.52; the grip the rest, nearly all
  of it the slow rolls' striker's ball and G2:
  - `coach.full-roll` 1.25 (z 0.44, just above its band; reference 1.31, fit 1.15); `coach.pass-roll` 1.19 (z 2.06;
    reference 1.24, fit 1.08).
  - w₁/U z against the fit: C3F −1.92 → −2.94, C3P −0.83 → −2.56, C10F −1.87 → −2.39, C1F −2.47 → −4.03; C10P
    1.30 → 0.14. Every other row, the look and Gugan 5 are as in the fit.
- **Ruled (2026-11-20):** the user's "Six fitted, grip 0.08 s". faceFriction 0.2807, ballBallFriction 0.1112,
  tangentialStiffnessRatio 0.3528, handCouplingDampingRatio 0.6835, armMass 1.081 kg and ballTurfSliding 0.6654 are
  now the reference (`reference/*.json`, each note citing this card); handCouplingPeriod stays 0.08 s. Engine 0.42.0;
  the reference card is `2026-11-20-refit3-grip80` (5.13).
- **G2 stays open, narrowed:** the canonical full roll plays lawful in one pass at 1.2527 (band 1.00–1.20), the pass
  roll at 1.1937 (≤ 0.99), the half roll at 1.644 (1.4–2.5). The grip period carries the rest; three fits in a row
  have asked for a short one, so the next step is the hands' mechanism the period stands in for, not a value.
- **Moves re-pinned:** `playPin.json`; the no-push baseline (drive, single-ball, stop-ac); the canonical rolls, the
  full roll at p 2 (1.307), the tap (1.243), the sample at p 1 (1.377), the least hold (σ 0, 1.083); the drive's
  read-outs; the AC stop's turf times (13.875, 14.24 ms); the reference values.
- **Behaviour moved, recorded:**
  - The half roll's striker's ball rises 12.7 mm above R in the impact and 14.4 mm in flight (was 4.8 mm); the
    croqueted ball 2.3 mm. Under G4's ruling the test is now the croqueted ball's, as the full roll's is.
  - The rolls' rising finish at p 1.1 turns −27.0° to +26.9°, so the bottom hand rises 53.9 mm to the top's 54.2:
    ruling 2's "the bottom hand more" is now level there. The test asserts it only when the turn ends further past
    vertical than it began.
  - The full roll at 1.5 m/s, drive −1 again sinks the ball under the head; the handover lifts it 311–327 µm, inside
    its static sink: the whole-run lift cover is back.
  - **The braked drive.** At full brake (drive −1, side 0.01, 2 m/s) the head runs on past the braking hands and
    the check's finish takes it at its swing's far end (215 ms, was 658 ms settled). **The user (2026-11-20):** a
    braked drive is not really a stroke; a soft drive may be braked a little against a double hit. The test moves to
    drive −0.25 at 1 m/s, which settles at 668 ms (667 before the refit).
  - **Found on the way, pre-existing** (the same at the pre-refit reference values; `followThrough.test` probe,
    drive −0.1 to −1 × 0.5, 1, 2 m/s, side 0.01): the soft drives at 0.5 m/s with a light brake (−0.1, −0.25) end
    their finish mid-swing, still 0.23 m/s relative to the hands 20 ms before; the light brakes at 2 m/s run to the
    1 s follow cap on the slow sideways sway the P2b.2b.2c.3a gate accepted. Every 1 m/s run settles. The finish
    reads rest at an instant, so a swing's far end passes for it; open, not in this refit's scope.
- **The firmest sourced grip** (`2026-11-20-grip-wrist16`, 62.5 ms, 16 Hz: Pan et al. 2018's wrist resonance under a
  30 N grip and 50 N push): objective 4.99, full roll 1.23, pass roll 1.18. Sourced periods are 60–125 ms; 25 ms is
  not a grip.
- **Ruled (2026-11-20): "Body behind the push".** The hands are a moving mass driven by the push, slowed only by the
  balls' resistance, not a path reset to the head's pace at the restart. Design:
  `docs/superpowers/specs/2026-11-20-push-body-design.md`.

### G2's push body, the discriminating run (`2026-11-21-push-body`, `-push-body-inf`, against `2026-11-20-refit3-grip80`)

Engine 0.43.0 (commit ca6478f): the hands driven by M_b from the strike, the press on the body, no restart re-anchor
on push strokes. The rows are spec §3's.

| Row | Reference (5.13) | M_b ∞ | M_b 2.9 kg |
|---|---|---|---|
| Objective | 5.13 | **15.90** | **16.11** |
| `coach.full-roll` (1.00–1.20) | 1.25 | 1.30 | 1.34 |
| `coach.pass-roll` (≤ 0.99) | 1.19 | 0.854 | 0.809 |
| `coach.half-roll` (1.4–2.5) | 1.64 | 1.64 | 1.64 |
| C3F w₁/U z | −2.94 | −4.17 | −4.34 |
| C3P w₁/U z | −2.56 | −2.98 | −3.18 |
| C10F w₁/U z | −2.39 | −3.37 | −3.61 |
| C1F w₁/U z | −4.03 | −4.53 | −4.83 |
| C25F, C25P, C10P, C10H w₁/U z | −1.36, −2.87, 0.14, 1.06 | −2.18, −3.05, −0.64, 2.07 | −2.43, −4.17, −0.91, 2.05 |
| Look | clean, lift 1.84–2.28 | clean, lift 1.84–2.28 | clean |

- **Verdict: fails, stop.** The full roll moves away from its band and w₁/U falls in every target roll, at the limit as
  at 2.9 kg. The body only slows the hands, so ∞ is the most carry any M_b gives: no finite value passes, and the
  bounds were not run (spec §3, stop rule). Only the pass roll comes into its band, and with it C3P's L2/L1 moves away
  (z 0.10 → −1.00/−1.09).
- **Reading.** Hands kept at the plan's pace from the strike carry the striker's ball less, not more, against the
  premise of the design: that the restart's slowing was what held w₁ back. Why is not measured here: the run reports,
  and the user rules on the next step. (A first reading, that at ∞ the press cannot act and so ending the re-anchor
  alone loses the carry, is withdrawn: the diagnosis below finds the press is lost, not idle.)
- **Behaviour moved (Task 3's full suite, 34 tests, not re-pinned):** the canonical rolls' ratios and play pins; the
  full roll's impact runs to 121.7 ms (was under 110 ms); the canonical full roll's follow-through ends at 0.89 rad/s
  (was at its apex); a half roll's push now ends inside the impact, so `followThrough` changes frames before the
  impact's end; the late mistimed roll's impact-end seam is 1.7 µm off the trapezoid (slack 1 µm); the endless carry
  no longer sinks past HEAD_DEEP_LIMIT; the old restart's and press's own tests.
- **The cards' JSON** write the limit as `"Infinity"` (`scripts/scorecard/run.ts`, `infinite`/`finite`).

### G2's push body, diagnosed (`gapProbe budget` and `push`, 0.42.0 against 0.43.0 at M_b ∞)

The engine was reverted to 0.42.0's behaviour (5ecad80); 0.43.0 was probed at 4a90540. Both probes run the full and
pass rolls of Table 6 at their U. Impulses run from the face's first departure to the card's read.

| Roll | w₁/U 0.42 → ∞ | Hands on the head, m·U | Face on ball 1, m·U | Press on the head, N·s | Coupling, N·s |
|---|---|---|---|---|---|
| C1F | 0.553 → 0.538 | 0.271 → 0.132 | 0.514 → 0.487 | 0.224 → 0 | −0.077 → 0.069 |
| C3F | 0.520 → 0.489 | 0.247 → 0.153 | 0.510 → 0.468 | 0.329 → 0 | −0.025 → 0.177 |
| C10F | 0.511 → 0.487 | 0.307 → 0.225 | 0.558 → 0.519 | 0.482 → 0 | 0.228 → 0.499 |
| C3P | 0.517 → 0.507 | 0.287 → 0.190 | 0.535 → 0.508 | 0.335 → 0 | 0.064 → 0.241 |
| C25P | 0.489 → 0.485 | 0.289 → 0.351 | 0.562 → 0.544 | 0.641 → 0 | 0.516 → 1.224 |

- **The impulse before the departure is unchanged** (face 1.10–1.12 m·U in both). The whole loss comes after it: the
  hands push the head less, the head the ball less.
- **The press is lost, not moved.** In 0.43.0 the press leaves the head (the probe's feed-forward column reads −intent),
  and the coupling the hands gain is smaller than the press they shed. In C3F the coupling averages 15 N over 12.2 ms,
  against the 92.2 N press.
- **The cause is the body's floor, δ ≥ 0.** M_b·dδ/dt = F_g − F_press can slow the hands below the plan, never speed
  them past it. While the coupling is below the press, which is most of the impact, δ is held at 0 and the press does no
  work: the hands run at the plan's pace, as at ∞. That is why 2.9 kg reads as ∞ (16.11 against 15.90). The floor's
  share of the steps is inferred from the force balance, not counted.
- **What it implies.** The head in 0.42.0 is driven faster than "hands at the plan's pace" would drive it: the press on
  the head is what carries the ball past the departure. A body that keeps the press must be able to run ahead of the
  plan (δ < 0), up to a bound the design does not yet have. The user rules on the next step.

### G2's push body, A2 (`2026-11-21-push-body-a2-inf`, `-a2-2.9`, `-a2-0.9`, `-a2-4.9`, against `2026-11-20-refit3-grip80`)

Engine 0.44.0 (commit 20c15d2): the press on the body from the strike until the striker's ball is 10 mm clear of the
face, no floor on δ (a lead allowed), and the hands' feed-forward without the body's own surge (spec A3). The ∞ row
reproduces `2026-11-21-push-body-inf` to the bit (objective 15.901509665814883, every row).

| Row | Reference | M_b ∞ | 4.9 kg | 2.9 kg | 0.9 kg |
|---|---|---|---|---|---|
| Objective | 5.13 | **15.90** | **15.89** | **17.58** | **17.56** |
| C3F w₁/U | 0.520 | 0.489 | 0.489 | 0.489 | 0.489 |
| C10F w₁/U | 0.511 | 0.487 | 0.489 | 0.489 | 0.487 |
| C25F w₁/U | 0.472 | 0.454 | 0.454 | 0.454 | 0.455 |
| C3P w₁/U | 0.517 | 0.507 | 0.507 | 0.507 | 0.507 |
| C25P w₁/U | 0.489 | 0.485 | 0.485 | 0.485 | 0.485 |
| `coach.full-roll` (1.00–1.20) | 1.25 | 1.30 | 1.33 | 1.33 | 1.33 |
| `coach.pass-roll` (≤ 0.99) | 1.19 | 0.854 | 1.22 | 0.695 | 1.22 |
| Plays not clean (target rolls) | none | C10H, C3P, C10P, C25P, canon full and pass | C10H, C10F, C3P, C10P, C25P, canon pass | C3H, C10H, C10F, C3P, C10P, C25P, canon pass | C3H, C10H, C1F, C3P, C25P, canon half and pass |

- **Verdict: fails at every mass, stop.** w₁/U is the same to ±0.002 U at every M_b, ∞ included: the body moves
  nothing the card reads in the ratio. The objective's differences between masses are the plays' cleanliness and the
  pass roll's coaching ratio, which swings non-monotonically (0.695 at 2.9 kg, 1.22 at 0.9 and 4.9 kg): it is read off
  a play that is not clean, not off the ratio.
- **Why (`gapProbe budget` at 2.9 kg against the 0.43.0 ∞ column above).** The hands' impulse on the head after the
  departure is 0.160 m·U in C3F (∞ 0.153, 0.42.0's press on the head 0.247), C10F 0.232 (0.225; 0.307), C3P 0.193
  (0.190; 0.287). The press now accelerates the body; the head feels it only through the grips' tracking of a body
  that leads by about 1–2 % of the plan's pace by the read (the pass roll's clock reaches τ′ ≈ 1.017 at 4 ms after the
  strike). Before the read, the body keeps almost all of the press's impulse.
- **The head does not chase:** W at the read stays below w₁ in every roll (C3F 0.420 against 0.489), so the spec's
  W ≤ w₁ + 0.03 U row holds. The window's length per roll was not measured.
- **A3, found by the run.** The first A2 build hung `advance.test`'s single-ball push stroke: the body's own surge in
  the feed-forward made F_g read the mallet's inertia as negative load (spec A3). The first run read F_g the same way,
  so this register's "coupling" column above (0.43.0) carries that artefact wherever δ moved; its "press lost, not
  moved" reading stands, as at ∞ δ never moved.
- **Behaviour moved (full suite, 34 tests red, not re-pinned):** as the first run's, plus `advance.test`'s level
  advance (head rise 0.02997 against 0.02973) and `finiteGuard`'s hand-built overflow, which the body's timing no
  longer reaches. No test hangs (each file run alone under a 15-minute cap).
- **Ruling (the user, 2026-11-21):** revert, and drop the push body. The engine is back to 0.42.0's behaviour (d79e662,
  identical to 5ecad80). G2's next question is the user's account of the pass roll, "start soft and smoothly
  accelerating", tested as the swing plan's own acceleration through the ball.

## G2: the swing plan's acceleration through the ball (2026-11-21)

The user's account, "start soft and smoothly accelerating", tested with no engine change: a throwaway sweep scaled the
full and pass rolls' planned pulse (`speedGain` and `handGain`, both 0.1) by ×1, ×4 and ×10 on 0.42.0's engine, then
reverted. Cards: `2026-11-21-accel-x1`, `-x4`, `-x10`.

| Row (Table 6 target) | ×1 | ×4 | ×10 |
|---|---|---|---|
| Objective | 5.13 | 5.13 | 5.12 |
| C3F w₁/U (0.594) | 0.520 | 0.520 | 0.521 |
| C10F w₁/U | 0.511 | 0.511 | 0.512 |
| C25F w₁/U | 0.472 | 0.472 | 0.472 |
| C3P w₁/U | 0.517 | 0.517 | 0.517 |
| C25P w₁/U | 0.489 | 0.490 | 0.492 |
| `coach.full-roll` (1.00–1.20) | 1.25 | 1.25 | 1.25 |
| `coach.pass-roll` (≤ 0.99) | 1.19 | 1.19 | 1.19 |

- **Verdict: no effect.** Ten times the planned acceleration (the head's plan reaching about 38 m/s² at 10 ms and
  70 m/s² at 30 ms after contact) moves w₁/U by at most +0.003 U. The ×1 control reproduces the record (5.13).
- **Likely why (not measured).** The pulse starts from zero at contact and grows over its window, so most of it lands
  after the ball has gone; and, as with the push body, the head feels the plan only through the grips. A
  `gapProbe budget` under ×10 would confirm it.
- **Measured (`gapProbe budget` and `push`, ×1 against ×10).** The hands' impulse on the head from the croqueted
  ball's departure to the read rises by 0.001 m·U in C3F (0.247 → 0.248) and at most 0.018 in C10P (0.367 → 0.385);
  the feed-forward's share of the plan's acceleration in that window is 0.000–0.021 N·s. C3F's gap is 0.074 m·U. The
  plan's head acceleration at ×10 is 0.1 m/s² at contact, 11 m/s² at 10 ms and 24 m/s² at 30 ms (canonical full roll):
  it builds after the read. The reason above stands: no scale of the plan's pulse reaches the ball in time.

## G2: the handover between the balls (2026-11-21)

The user chose the handover first (2026-11-21): in five of the seven rolls the two balls' total momentum is about
right (w₁/U + v₂/U against Gugan's within ±0.04), but the striker's ball gets too little and the croqueted ball too
much. A sweep with no engine change set each of the contact's two fitted frictions to its sourced bounds and
between, the other at its fit (faceFriction 0.2807, ballBallFriction 0.1112). Cards: `2026-11-21-handover-*`.

| Run | Objective | C1F | C3F | C10F | C25F | C3P | C10P | C25P |
|---|---|---|---|---|---|---|---|---|
| Gugan w₁/U | | 0.667 | 0.594 | 0.569 | 0.501 | 0.580 | 0.520 | 0.557 |
| fit | 5.13 | 0.553 | 0.520 | 0.511 | 0.472 | 0.517 | 0.524 | 0.489 |
| faceFriction 0.2 (bound) | 6.75 | 0.557 | 0.526 | 0.523 | 0.483 | 0.534 | 0.540 | 0.915 |
| faceFriction 0.4 | 5.97 | 0.539 | 0.506 | 0.485 | 0.442 | 0.507 | 0.509 | 0.451 |
| faceFriction 0.6 (bound) | 1833.85 | 0.471 | 0.467 | 0.049 | 0.351 | — | 0.245 | 0.321 |
| ballBallFriction 0.06 (bound) | 6.86 | 0.558 | 0.530 | 0.528 | 0.484 | 0.538 | 0.552 | 0.905 |
| ballBallFriction 0.25 | 7.16 | 0.540 | 0.482 | 0.473 | 0.434 | 0.530 | 0.491 | 0.457 |
| ballBallFriction 0.5 (bound) | 6.96 | 0.542 | 0.490 | 0.479 | 0.439 | 0.504 | 0.491 | 0.457 |

- **Verdict: not the lever within the bounds.** Less friction at either contact raises w₁/U, but at the lower bounds
  C3F reaches only 0.530 against 0.594 (a seventh of the gap), and v₂/U rises with it (C3F 0.885 → 0.895 and 0.908):
  the total grows; the share does not move towards the striker's ball. More friction lowers w₁/U. faceFriction 0.6
  breaks the rolls (C10F 0.049; C3P unread).
- **C25P at the lower bounds reads w₁/U ≈ 0.91**, the striker's ball nearly as fast as the croqueted ball, with the
  play still clean: a different outcome, not a trend. Not examined.
- **Not swept: ball–ball restitution** (0.795, bounds 0.7071–0.97), not a free parameter. It sets directly what the
  striker's ball keeps when it meets the croqueted ball.

## G2: ball–ball restitution (2026-11-22)

A temporary edit to `reference/friction.json` (reverted) set ballBallRestitution, Gugan's 0.72 (bounds 0.7071–0.866),
to 0.71 and 0.75. Cards: `2026-11-22-restitution-0.71`, `-0.75`. The trial was put to the user as 0.795 within
0.71–0.97, a misreading of the neighbouring entry; the runs used the real value's neighbourhood.

| Run | Objective | C1F | C3F | C10F | C25F | C3P | C10P | C25P |
|---|---|---|---|---|---|---|---|---|
| Gugan w₁/U | | 0.667 | 0.594 | 0.569 | 0.501 | 0.580 | 0.520 | 0.557 |
| 0.72 (fit) | 5.13 | 0.553 | 0.520 | 0.511 | 0.472 | 0.517 | 0.524 | 0.489 |
| 0.71 | 6.80 | 0.551 | 0.521 | 0.513 | 0.473 | 0.515 | 0.524 | 0.903 |
| 0.75 | 6.71 | 0.558 | 0.513 | 0.507 | 0.466 | 0.522 | 0.520 | 0.487 |

- **Verdict: closed by the sources.** The value is already 0.013 above its floor; at the floor w₁/U is unmoved
  (C3F 0.521). Raising it lowers C3F's w₁/U and moves Table 5's drives and stops away from Gugan (t5.mean.w1W z 0.59 →
  2.15 at 0.75).
- **C25P again reads w₁/U ≈ 0.90 at 0.71**, and its play is not clean: the same outcome as at the lower frictions. A
  small change to the handover tips C25P into it.
- **The handover in sum:** neither friction nor restitution within its sourced bounds closes more than a seventh of
  C3F's gap. With the swing's push and plan also excluded, the gap's cause lies outside the parameters swept so far.

## G2: the striker's ball's ploughing (2026-11-22)

`gapProbe plough` (new mode, no engine change): the turf's impulse along aim on the striker's ball from the strike to
the read, in 2 ms bins, separated into the normal force's part (the bed's wall ahead of the sunken ball) and the
tangential force's (sliding), with the ball's centre height against its rest.

| Roll | w₁/U (Gugan) | Turf to the read | of it, wall | of it, sliding | Deepest sink | Rise at the read |
|---|---|---|---|---|---|---|
| C1F | 0.553 (0.667) | −0.136 | −0.007 | −0.127 | 1.99 mm | −1.09 mm |
| C3F | 0.520 (0.594) | −0.158 | −0.014 | −0.144 | 3.19 mm | +0.05 mm |
| C10F | 0.511 (0.569) | −0.220 | −0.030 | −0.190 | 4.68 mm | +0.49 mm |
| C25F | 0.472 (0.501) | −0.225 | −0.043 | −0.182 | 6.21 mm | +0.45 mm |
| C3P | 0.517 (0.580) | −0.192 | −0.018 | −0.173 | 3.52 mm | −1.11 mm |
| C10P | 0.524 (0.520) | −0.248 | −0.033 | −0.216 | 4.74 mm | −0.56 mm |
| C25P | 0.489 (0.557) | −0.261 | −0.054 | −0.208 | 6.90 mm | +11.30 mm |

- **The loss is sliding, not the wall.** Nine-tenths of the turf's impulse is the tangential force, almost all of it
  in the first 6–8 ms, while the face drives the ball down into the turf (sunk 2–7 mm) and the normal force, and so the
  sliding friction, is large. The wall ahead of the ball takes at most 0.054 m·U.
- **The sliding loss is about twice each gap** (C3F 0.144 against 0.074; C3P 0.173 against 0.063; C1F 0.127 against
  0.114): halving it would close most of G2.
- **The ball stays in the turf through the read** in every roll but C25P, which rises 11 mm: the same roll whose
  w₁/U jumped to ≈ 0.90 at the handover's lower bounds.
- **Slip at the bins' ends changes sign** from bin to bin (C3F −0.14 U to +0.13 U), so the tangential force is not a
  steady sliding drag; the end-of-bin sample does not show its course within a bin. Not examined further.
- **A -2 player's account (relayed by the user, 2026-11-22, "a bit subjective"):** the lean and striking high and down
  through the ball into the ground make the striker's ball jump a little; the push then sets it rolling, which is why
  the striker's ball goes about as far as the croqueted ball. If so, the real ball spends part of this window off the
  turf, with little sliding loss; the model's stays in it.

## G2: the turf's sliding friction (2026-11-22)

A sweep with no engine change set ballTurfSliding (fit 0.6654, bounds 0.48–1.0) to 0.48 and 0.55. Cards:
`2026-11-22-sliding-0.48`, `-0.55`.

| Run | Objective | C1F | C3F | C10F | C25F | C3P | C10P | C25P | `coach.pass-roll` |
|---|---|---|---|---|---|---|---|---|---|
| Gugan w₁/U | | 0.667 | 0.594 | 0.569 | 0.501 | 0.580 | 0.520 | 0.557 | ≤ 0.99 |
| 0.6654 (fit) | 5.13 | 0.553 | 0.520 | 0.511 | 0.472 | 0.517 | 0.524 | 0.489 | 1.19 |
| 0.55 | 5.28 | 0.550 | 0.519 | 0.510 | 0.471 | 0.512 | 0.520 | 0.471 | 1.30 |
| 0.48 (bound) | 5.32 | 0.552 | 0.518 | 0.510 | 0.470 | 0.518 | 0.528 | 0.475 | 1.30 |

- **Verdict: no effect on the striker's ball.** w₁/U is unmoved to ±0.006 (C25P −0.018), while the croqueted ball runs
  faster (C1F v₂/U 0.816 → 0.855, C3P 0.886 → 0.901) and the pass roll's coaching row worsens. All plays stay clean;
  Table 5's means hold.
- **Likely why (not measured):** the plough probe's tangential force on the striker's ball changes sign between 2 ms
  samples, the mark of a tangential spring that mostly sticks rather than slides at the Coulomb limit. If it sticks,
  μ does not bound it, and the loss is set by the turf's tangential stiffness and the ball's being held in it.

## G2: grip or slide on the turf (2026-11-22)

`gapProbe plough` now also reports, per 2 ms bin, the share of the striker's ball's time in contact with the turf
pair's tangential force at the Coulomb limit μ·N (≥ 99 %) and its mean use of it, |F_t|/(μ·N).

| Roll | 0–2 ms | 2–4 ms | 4–6 ms | 6–8 ms | 8–10 ms |
|---|---|---|---|---|---|
| C1F | 0 %, 0.50 | 0 %, 0.12 | 0 %, 0.14 | 0 %, 0.09 | 0 %, 0.60 |
| C3F | 32 %, 0.71 | 0 %, 0.15 | 0 %, 0.13 | 0 %, 0.45 | 60 %, 0.92 |
| C10F | 31 %, 0.65 | 0 %, 0.10 | 0 %, 0.35 | 6 %, 0.84 | 97 %, 1.00 |
| C25F | 31 %, 0.61 | 0 %, 0.13 | 0 %, 0.48 | 48 %, 0.94 | off the turf |
| C3P | 30 %, 0.70 | 0 %, 0.13 | 0 %, 0.26 | 13 %, 0.62 | 100 %, 1.00 |
| C10P | 30 %, 0.65 | 0 %, 0.12 | 0 %, 0.42 | 39 %, 0.86 | 100 %, 1.00 |
| C25P | 29 %, 0.59 | 0 %, 0.19 | 0 %, 0.58 | 89 %, 0.99 | off the turf |

- **Verdict: the ball grips the turf.** From 2 to 6 ms, when it is pressed deepest, it never reaches the limit (mean
  use 0.10–0.58): the turf's tangential spring holds it. It slides only for about a third of the first 2 ms and once
  the press eases (6–10 ms), when the normal force, and so the loss, is small. This is why μ moved nothing.
- **Where the loss falls (C3F):** 0.077 m·U in the gripped bins (2–8 ms), 0.059 in the first 2 ms (a third of it at
  the limit), 0.008 at the limit after 8 ms. The loss is set by the turf's tangential stiffness and how long the face
  holds the ball in the turf: free parameters tangentialStiffnessRatio, turfYield and turfMatStrength, or a ball that
  leaves the turf sooner, as the -2 player's account has it.

## G2: the striker's ball's hop (2026-11-22)

`gapProbe lift` (new mode, no engine change): the vertical impulse on the striker's ball (share of m·U, up positive)
in 2 ms bins to the read, from the face, the croqueted ball and the turf, with its vertical speed, its centre's height
and the turf's stored energy. The face normal is 31–32° below horizontal at first contact in every roll.

| Roll | Face, 0–2 ms | Face, 2 ms to the read | Deepest | Turf lets go | v_z then | Height at the read |
|---|---|---|---|---|---|---|
| C1F | −0.499 | −0.316 | 1.93 mm | after the read | +0.19 U | −1.09 mm |
| C3F | −0.558 | −0.258 | 3.19 mm | 8–10 ms | +0.19 U | +0.05 mm |
| C10F | −0.583 | −0.297 | 4.68 mm | 8–10 ms | +0.19 U | +0.49 mm |
| C25F | −0.581 | −0.287 | 5.98 mm | 6–8 ms | +0.18 U | +0.45 mm |
| C3P | −0.588 | −0.302 | 3.51 mm | after the read | +0.20 U | −1.11 mm |
| C10P | −0.605 | −0.359 | 4.74 mm | 8–10 ms | +0.19 U | −0.56 mm |
| C25P | −0.605 | −0.361 | 6.50 mm | 6–8 ms | +0.18 U | +11.30 mm |

- **The model's ball does hop**, as the -2 player describes: the turf returns the face's downward drive and sends the
  ball up at about 0.19 U in every roll. But it leaves the turf late, at 6–10 ms or after the read, while the gripped
  loss of the plough probe falls at 2–6 ms.
- **The face keeps driving it down after the strike.** Beyond the first 2 ms the face adds a further −0.26 to −0.36
  m·U downward (about half its first-2-ms drive), in 2–8 ms, re-contacting the ball as the turf lifts it: the follow-on
  push holds the ball in the turf rather than letting it rise. The -2 player's account has the ball hop first and the
  push then set it rolling; in the model the push comes while the ball is still in the turf, and presses it.
- **The 31–32° face normal** is the strike's geometry as played; whether it matches Gugan's filmed face angles per
  roll was not checked here.
- **The face angle checked (2026-11-22): it matches Gugan.** Gugan 4 Table 6's α (the shaft's forward angle, equal to
  the face normal's angle below horizontal; `reference/sources/README.md`) against the face normal at first contact:
  C1F 31 / 31.0, C3F 29 / 31.0, C10F 33 / 31.0, C25F 30 / 31.0, C3P 36 / 32.0, C10P 34 / 32.0, C25P 32 / 32.0. The
  rolls play each type's default lean (full 31°, pass 34°), so the full rolls sit within 2° of their filmed angles;
  the pass rolls strike 2° shallower than their 34° lean (cause not examined), within 4° of Gugan. The strike's
  downward drive is the filmed geometry's; the gap lies in what follows it.

## G2: the climb up the face (2026-11-22)

`gapProbe climb` (new mode, no engine change): the striker's ball centre's travel along the head's shaft axis (up the
face, against its place at the face's first contact) at each 2 ms bin's end, with the face's time in contact, its
tangential impulse along that axis (share of m·U, up positive) and the share of the contact time at μ·N.

| Roll | 0–2 ms | 2–4 ms | 4–6 ms | 6–8 ms | 8–10 ms | Face friction, 2 ms to the read |
|---|---|---|---|---|---|---|
| C1F | −0.72 mm | −1.39 | −1.34 | −0.80 | −0.32 | −0.004 |
| C3F | −1.88 | −2.63 | −1.96 | −0.67 | +0.75 | −0.075 |
| C10F | −3.46 | −4.49 | −3.07 | −0.91 | +1.03 | −0.109 |
| C25F | −5.15 | −5.74 | −3.03 | +0.16 | +0.98 | −0.105 |
| C3P | −2.22 | −3.01 | −2.22 | −0.71 | +0.07 | −0.098 |
| C10P | −3.50 | −4.57 | −3.25 | −1.19 | −0.03 | −0.129 |
| C25P | −5.95 | −6.49 | −3.45 | +0.04 | +3.52 | −0.131 |

- **The model's ball slides down the face, not up.** In the first 4 ms it travels 1.4–6.5 mm down the face as the
  strike drives it into the turf; the face's friction acts up on it (+0.15 to +0.22 m·U in the first 2 ms, at the
  limit about half the time).
- **It climbs back only as the turf throws it up, against the face's friction at the limit** (96–100 % from 2–4 ms on
  in the faster rolls, −0.08 to −0.13 m·U along the face in all but C1F). It regains its first-contact place at 6–10 ms; only C25P,
  airborne, climbs well above it (12.6 mm by the read).
- **Against Gugan (§10.2: the ball "rolling/sliding up" the face) and the -2 player (hop, then roll):** the real ball
  climbs while the face pushes; the model's ball goes down first and is held there by the face and the turf's grip,
  losing its speed in 2–6 ms. Within the model's laws, the face's friction is the one part acting at its limit while
  the ball climbs, which is why faceFriction at its lower bound moved w₁/U a little (+0.004 to +0.017).
- **Correction (2026-11-22), on reading §10.1 in full.** Gugan's passage on C1F, the best-seen two-ball roll, has the
  striker's ball moving down into the ground for about 5 ms after the initial contact, in contact with the mallet,
  and then: "the subsequent upward motion of the ball … is restrained by the downward-sloping mallet face, which
  results in the ball rolling/sliding up it". The model's sequence, down first and then up against the face, is his;
  the bullets above that read it as the opposite of his account are withdrawn. At first contact the head moves 8–9°
  below horizontal (full rolls 8.2–8.3°, pass rolls 9.3°), so the 31–32° face slides up past the ball at about 0.39 U.
- **What differs is the speed in that window.** Gugan: "For ball 1 there is a considerable acceleration for about
  5 ms after the end of the initial contact period", its speed first reduced by the croqueted ball and then
  accelerated by the mallet's second contact, reaching pure roll in the same few ms. The model's striker's ball loses
  speed over that window instead (C3F, from the face's departure to the read: face +0.510, croqueted ball −0.741,
  turf −0.150 m·U). G2 lies in that window's balance, not in the direction the ball moves on the face.

## G2: a firmer turf (2026-11-22)

The bed is fitted to A4R alone (e 0.5 and 7.2 mm at 5 m/s); at Table 4(b)'s held-out A2R and A3R it sinks deeper
than Gugan measured (5.02 and 5.57 mm against 4.0 and 5.0, each impact speed taken as the rebound over the model's own
e). A throwaway least-squares fit to all three depths and A4R's e (relative error) gives bedModulus 2.239e8 N/m³
(was 1.625e8, 38 % stiffer) and bedRecovery 7.079e-4 s (was 7.550e-4): A2R 4.54 mm, A3R 5.04 mm, A4R 6.52 mm at
e 0.486 (score 0.028 against 0.078). One bed does not meet all three. The card and `gapProbe plough` ran on it
through a temporary edit to `reference/contact.json`, reverted. Card: `2026-11-22-firm-bed`.

| Roll | w₁/U (Gugan) | Firm bed | Turf to the read, was → firm | Deepest, was → firm |
|---|---|---|---|---|
| C1F | 0.553 (0.667) | 0.550 | −0.136 → −0.154 | 1.99 → 1.79 mm |
| C3F | 0.520 (0.594) | 0.514 | −0.158 → −0.161 | 3.19 → 2.88 mm |
| C10F | 0.511 (0.569) | 0.515 | −0.220 → −0.215 | 4.68 → 4.22 mm |
| C25F | 0.472 (0.501) | 0.473 | −0.225 → −0.220 | 6.21 → 5.57 mm |
| C3P | 0.517 (0.580) | 0.526 | −0.192 → −0.189 | 3.52 → 3.19 mm |
| C10P | 0.524 (0.520) | 0.544 | −0.248 → −0.230 | 4.74 → 4.22 mm |
| C25P | 0.489 (0.557) | 0.902, not clean | — | — |

- **Verdict: no.** The ball sinks about a tenth less and rises sooner (up to 6 mm above rest by the read in C10F,
  C25F and C10P), but the turf's take is unchanged to ±0.02 m·U: the loss falls in the first few ms, before the
  bounce. w₁/U moves −0.006 to +0.009 in the short rolls, C10P overshoots (0.544 against 0.520), and C25P tips into
  its ≈ 0.90 outcome, not clean. Objective 8.28 (5.13). Table 5's means hold; the pass roll's coaching row improves
  (1.19 → 1.17).

## G2: the head's speed through the strike (2026-11-22)

`gapProbe head-speed` (new mode, no engine change): the head's (1.000 kg) and the striker's ball's speeds along aim
in 1 ms bins to the read, and the impulses on the head from the face, the hands and the turf (share of M·U).

| Roll | Head after 1 ms | Head at the read | Ball 1 at the read (Gugan w₁ ≈ his mallet) | Face on the head, 1 ms to the read | Hands, whole window |
|---|---|---|---|---|---|
| C1F | 0.569 | 0.449 | 0.553 (0.667) | −0.232 | +0.150 |
| C3F | 0.574 | 0.446 | 0.520 (0.594) | −0.232 | +0.133 |
| C10F | 0.573 | 0.461 | 0.511 (0.569) | −0.252 | +0.164 |
| C25F | 0.560 | 0.436 | 0.472 (0.501) | −0.229 | +0.125 |
| C3P | 0.576 | 0.445 | 0.517 (0.580) | −0.242 | +0.157 |
| C10P | 0.575 | 0.465 | 0.524 (0.520) | −0.269 | +0.194 |
| C25P | 0.563 | 0.447 | 0.489 (0.557) | −0.252 | +0.155 |


- **The first impact is right; the second contact is not.** After the first 1 ms the head is at 0.56–0.58 U, close
  to Gugan's final mallet speed (§10: "essentially the same as for ball 1", 0.50–0.67 U). It then pushes the
  striker's ball back up from 0.14–0.21 U, after the ball has met the croqueted ball, and pays for it: the head ends at
  0.44–0.47 U, below the ball. The hands give back about half of what the face takes over the window.
- **What Gugan's figures imply.** If his mallet ends at w₁ (C3F 0.594 U) after giving the balls m(w₁ + v₂) = 1.48 m·U
  (more, with the turf's take), the mallet acted over those ~5 ms as a mass of at least 1.48/(1 − 0.594) = 3.65 balls
  (1.66 kg). His drives give k ≈ 2.9 ± 0.5 for the single impact (§9.3), which the model's Table 5 rows match
  (t5.mean.v2U 1.10). The model's head and hands over C3F's window act as about 2.7. So the real mallet grows
  heavier between the first impact and the end of the second contact; Gugan names what sets the effective mass:
  "bodily motion, flexure of the shaft, and firmness of grip" (§5.1).
- **The same lever as the third refit.** All three refits asked for a short grip period (25 ms against the ruled
  0.08 s), and at 25 ms G2 largely closes (C3P w₁/U z −0.83, C3F −1.92). The user kept 0.08 s and set the next step
  as "the hands' mechanism the period stands in for". This run says where that mechanism acts: in the 1–8 ms of the
  second contact, by the grip bringing the arms' mass to the head in time.

## G2: where the grip period acts in the strike (2026-11-22)

The firming design (the user's choice, "Firms through the strike") began by reading where `handCouplingPeriod` acts.
The impact starts at the grips' relax (`coupling.relaxAt` 0 s, the face's first touch at 0.01 ms on every roll), so
the firm grip's springs and dampers (`handGains`, track.ts) never act on a roll's strike. From contact the hands are
the hand–arm chains and the arms' posture hold, none of them set by the period. The period reaches the strike in two
places only: the bottom hand's twist damper, and the push's pitch hold (`pushPitch`), the hands' couple holding the
shaft's pitch about the top hand, K_p = I_P·(2π/T)², held to `holdFirmness` times the grip's couple.

`gapProbe head-speed` with `--set handCouplingPeriod=0.0253` alone, every other value as committed:

| Roll | w₁/U at 0.08 s → 0.0253 s (Gugan) | Head after 1 ms | Head at the read |
|---|---|---|---|
| C1F | 0.553 → 0.597 (0.667) | 0.569 → 0.590 | 0.449 → 0.470 |
| C3F | 0.520 → 0.546 (0.594) | 0.574 → 0.596 | 0.446 → 0.471 |
| C10F | 0.511 → 0.523 (0.569) | 0.573 → 0.579 | 0.461 → 0.468 |
| C25F | 0.472 → 0.473 (0.501) | 0.560 → 0.561 | 0.436 → 0.437 |
| C3P | 0.517 → 0.559 (0.580) | 0.576 → 0.600 | 0.445 → 0.464 |
| C10P | 0.524 → 0.549 (0.520) | 0.575 → 0.586 | 0.465 → 0.483 |
| C25P | 0.489 → 0.490 (0.557) | 0.563 → 0.564 | 0.447 → 0.447 |

- **The period's lever is the pitch hold.** A stiffer hold keeps the face from turning back about the top hand under
  the balls' impulse, so the head keeps more speed from the first impact on (C3F 0.574 → 0.596 U after 1 ms), not only
  in the second contact. This corrects the section above: the refit's short period acted through the hands' pitch
  couple, not by bringing the arms' mass to the head.
- **Alone it closes a third to two thirds of the short rolls' gap** (C3F 0.074 → 0.048, C3P 0.063 → 0.021) and
  overshoots C10P by 0.029. The refits' fuller closure came with the other values fitted jointly.
- **The 25 m rolls do not move.** Unchecked: their larger impulse likely holds the couple at its limit
  (`holdFirmness` × `gripCouple`), where the gain no longer matters.

## G2: the strike's pitch hold, swept (2026-11-22)

Engine 0.43.0 (strike pitch hold design, `docs/superpowers/specs/2026-11-22-strike-pitch-hold-design.md`): the push's
pitch hold takes its own period, `strikePitchPeriod`, landing at 0.08 s. The landing card
(`2026-11-22-strike-pitch-0.080`) equals `2026-11-21-accel-x1` row for row, objective 5.13. The sweep, every other
value held (cards `2026-11-22-strike-pitch-<T>`):

| T (s) | Objective | C1F w₁/U | C3F | C10F | C25F | C3P | C10P | C25P |
|---|---|---|---|---|---|---|---|---|
| Gugan | | 0.667 | 0.594 | 0.569 | 0.501 | 0.580 | 0.520 | 0.557 |
| 0.080 | 5.13 | 0.553 | 0.520 | 0.511 | 0.472 | 0.517 | 0.524 | 0.489 |
| 0.060 | 4.98 | 0.563 | 0.527 | 0.521 | 0.472 | 0.525 | 0.535 | 0.490 |
| 0.040 | 4.87 | 0.580 | 0.537 | 0.523 | 0.472 | 0.540 | 0.547 | 0.490 |
| 0.030 | 4.79 | 0.593 | 0.544 | 0.523 | 0.473 | 0.553 | 0.549 | 0.490 |
| 0.025 | 4.77 | 0.597 | 0.546 | 0.523 | 0.473 | 0.560 | 0.549 | 0.491 |
| 0.020 | **4.76** | 0.599 | 0.548 | 0.524 | 0.473 | 0.563 | 0.549 | 0.491 |
| 0.015 | 4.77 | 0.600 | 0.549 | 0.524 | 0.473 | 0.566 | 0.550 | 0.491 |
| 0.010 | 4.77 | 0.602 | 0.550 | 0.525 | 0.473 | 0.567 | 0.550 | 0.491 |

- **Best 0.020 s, objective 4.76 against 5.13**, not at a bound. Rows moving by more than 1 z: C1F w₁/U −4.03 → −2.41,
  C3F −2.94 → −1.83, C10F −2.39 → −1.85, C3P −2.56 → −0.68, C10P +0.14 → +1.31 (overshoot), coach.pass-roll
  2.06 → 0.81. Drives, stops and the half rolls do not move; no row becomes unpractised.
- **The gain flattens below 30 ms and the 25 m rolls never move.** A stiffer spring that stops paying is a limit: the
  hold's couple is held to `holdFirmness` times the grip's couple, and the long rolls' larger impulse likely holds it
  there. Next: test the limit.
- **The split stays wrong.** The striker's ball is still slow and the croqueted ball fast in C1F (v₂/U +3.4 z), C3P
  (+3.2) and C25P (+2.3): the hold moves w₁ but hardly v₂.

## G2: the hold's limit, and the strike's grip adopted provisionally (2026-11-22)

The push's pitch hold is held to `holdFirmness` times the grip's couple, and `holdFirmness` reaches 1 from 3 m/s
(ruling 15). The limit was scaled through a throwaway environment switch, every value else held, at 20 ms (cards
`2026-11-22-probe-limit-*`, not engine settings):

| Limit | Objective | C1F w₁/U | C3F | C10F | C25F | C3P | C10P | C25P | Plays |
|---|---|---|---|---|---|---|---|---|---|
| Gugan | | 0.667 | 0.594 | 0.569 | 0.501 | 0.580 | 0.520 | 0.557 | |
| ×1 | 4.76 | 0.599 | 0.548 | 0.524 | 0.473 | 0.563 | 0.549 | 0.491 | clean |
| ×1.25 | 4.79 | 0.615 | 0.558 | 0.541 | 0.483 | 0.573 | 0.582 | 0.499 | clean |
| ×1.5 | 4.89 | 0.620 | 0.562 | 0.556 | 0.493 | 0.574 | 0.598 | 0.508 | clean |
| ×2 | 6.75 | 0.620 | 0.562 | 0.583 | 0.511 | 0.574 | 0.611 | 0.889 | C25P not clean |
| ×∞ | 9.96 | 0.620 | 0.562 | 0.587 | 0.556 | 0.574 | 0.611 | 1.01 | C25P not clean; half rolls 0.56–0.58 |

- **The limit holds the long rolls.** Lifted, C10F and C25F reach Gugan's w₁/U. At ×2 C25P becomes a push: the face
  stays on the striker's ball 37 ms while the hands drive it to 0.89 U, and it runs 46.6 m against 26.
- **By the outcome the user plays for, the distance ratio, ×1.25 is the best.** Every full and pass roll's L2/L1 is
  within 0.4 z of Gugan's (C1F 1.01 → 0.37 z, C10P 0.80 → 0.27); the coaches' full roll 1.25 → 1.11 (band
  1.0–1.2), pass roll 1.19 → 1.05 (the coaches' ≤ 0.99). The objective rises 0.03 over ×1, all of it C10P's w₁/U
  overshoot (+2.8 z) while its L1 and L2 stay within 0.5 z. ×1.25 rather than ×1.5 (much the same ratios) for the
  margin from the push.
- **Adopted provisionally for the user's review (engine 0.44.0):** `strikePitchPeriod` 0.020 s and a new
  `strikeGripFactor` 1.25 (bounds 1–2, placeholder), both in `reference/contact.json`. Card `2026-11-22-strike-grip-1.25`
  reproduces the ×1.25 probe: objective 4.79, every play clean. Late-hit survey `2026-11-22-strike-grip-1.25`
  (`docs/superpowers/probes/late-hit/`): no late hit on Table 6 or on the full, pass and half rolls at any power.
- **Re-pinned:** the play pins; the text-book ratios (full roll 1.2527 → 1.1098, half 1.644 → 1.638, pass
  1.1937 → 1.0518, full at p 2 1.307 → 1.271); the full roll's finish now ends 19 ms before its apex
  (0.133 rad/s); the full roll's whole-run handover lift is lost again (overlapCorrection 0), the runs kept as a guard.
- **Still open:** the half rolls (C3H w₁/U +3.9 z, L2/L1 1.69 against 2.46, unmoved by the hold); the croqueted ball
  fast in C1F, C3P and C25P (v₂/U +2.4 to +3.3 z) though the ratios hold; the drives (gugan5, ca.A4D); and the
  viewer's map (`public/viewer/defaults.json`, 2026-11-11), stale on every engine since, so its picker plays old holds.

## The half rolls' striker's ball (2026-11-22)

Engine 0.44.0. C3H w₁/U 0.443 against 0.380 (+3.9 z), C10H 0.420 against 0.400 (+1.2 z); L2/L1 1.69 and 1.75 against
2.46 and 2.30 (−1.1, −0.9 z); the coaches' half roll 1.64, inside 1.40–2.50. C3H's w₁/U has read 0.44 on every card
since the baseline. `gapProbe head-speed --half` (new option) and throwaway traces, no engine change:

| Roll | Head after 1 ms | Ball 1 after 1 ms | Face contacts | Head at the read | Ball 1 at the read (Gugan) |
|---|---|---|---|---|---|
| C3H | 0.506 | 0.161 | 0–0.6, 1.2–2.0, 4.7–5.6 ms | 0.357 | 0.443 (0.380) |
| C10H | 0.488 | 0.191 | 0–0.6, 0.9–1.6, 3.4–4.3 ms | 0.354 | 0.420 (0.400) |

- **A third face contact kicks the ball ahead of the head.** The second contact is nearly inelastic along aim
  (C3H head 0.496 → 0.389, ball 0.18 → 0.42): the 24° face drives the ball into the turf, which slows it to 0.32 by
  4 ms. The free head (the half roll's hands give under 0.01 M·U per ms) keeps 0.396, catches it as the turf throws it
  up into the sloping face, and the bounce (normal e 0.83, Gugan's wood) sends it on at 0.444 while the head drops to
  0.357. Along aim that contact's apparent restitution is 1.24: the turf's rebound turned forward by the face.
- **Gugan's figures fit the two leaving together.** With the head's mass 2.20 m and ball 1 sharing the head's speed
  after the second contact, (2.20 × 0.506 + 0.161)/3.20 = 0.398 for C3H and 0.395 for C10H, against his 0.380 and
  0.400; §10 gives the mallet's speed after impact as "essentially the same as for ball 1". In the model ball 1 leaves
  ahead of the head in every roll, by 0.04–0.14 U (`gapProbe w1-trace`, head at the read).
- **No half-roll input or cheap lever closes it** (C3H w₁/U): the half roll's hold firmness 0 → 1, 0.433 → 0.518
  (0.1 played); the descent angle β 2.7–16.8° through the feet, 0.440–0.466 (Gugan's β 13.5°, the model's 9.9°); the
  text book's ratio over drive, push length, hold and feet stays 1.53–1.71. The earlier one-at-a-time map moved it at
  most to 0.416 (faceFriction at its lower bound).
- **An inelastic re-contact is not the fix.** A throwaway face restitution for closures below 1 m/s, 0.05–0.6, does
  bring ball and head together, but in the full and pass rolls the hands then carry the ball: C1F, C3F, C10F, C3P and
  C10P read w₁/U 0.83–1.27, pushes. Gugan's e(U) also gives 0.86 at these speeds, and he finds "no clear evidence" the
  ball and mallet are touching after the first millisecond. Re-run as damping on the re-closure of a ball pressed
  over 1 mm into the turf (2026-12-05, engine 0.49.0, throwaway, canonical rolls): the late contacts happen in every
  roll at 3.0–3.6 mm, not the half roll's alone, and gain 1.5 already lets the hands carry the half roll's ball
  (1.88 m/s leaving, was 1.32); from gain 2–3 every roll is carried for 30–100 ms.
- **Gugan on the half rolls' distances:** the measured and calculated runs agree "not so good for the two
  half-rolls", the balls "not rolling over the same pieces of grass"; C10H's L1 per w₁² is 0.68 of C3H's in his
  table, so its L1 (model +1.9 z) carries that variation.
- **Open.** Ball 1 leaving with the head, as Gugan sees it, needs the second and third contacts' balance changed in
  every roll, not the half roll's settings; it would reopen the full and pass rolls' fit adopted above.
- **Closed as a recorded gap** (user, 2026-12-05: "close it"). The half rolls play clean and the coaches' half roll
  sits in its band; Gugan's half rolls' w₁/U stays high.

## The stop shots aren't stoppy (2026-11-23)

Engine 0.45.0 (`2026-11-23-half-roll-drive-like`). The user, watching the viewer: "our stop shots aren't very stoppy".
The card agrees: Gugan 5's stop ratio 4.94 against 7.15 (−3.7 z, a miss on every card since the baseline); the coaches'
AC stop 4.13 against 4.10–6.20, at the band's floor. The croqueted ball goes too short for the striker's ball's travel,
or the striker's ball too far. Open; not yet diagnosed.

Diagnosed and changed (engine 0.47.0, card `2026-11-27-stop-jab`; user ruling 2026-11-27, "Adopt the jab", over the
2026-11-05 no-dip ruling). The head strikes the striker's ball twice. At power 0.9 on the 10 s lawn the head slows
from 2.93 to 1.31 m/s in the first tap; the striker's ball gives the croqueted ball its speed (3.24 m/s) and drops to
0.73 m/s, and about 1 ms later the head catches it again and lifts it to 1.58 m/s. The ratio, about 4.2, is the second
tap's. That contact is physical: Gugan 4's filmed stops leave the striker's ball at 0.51 of the mallet's speed (C3S;
model 0.54) and the mallet at 0.29 (model 0.31). Grips (γ_T 0.25–1, g_B 0.1–1), the check's gain (to ×8) and window
(2–10 ms), and the lean (−3° to −6°; −9° digs) moved the ratio only 4.15–4.5, since the hands cannot slow the head in
the 0.4 ms between taps; an early check made the head state non-finite. Gugan 5's stops are jab stops ("a downward
'jab' just before impact"): the jab, the hands' dip begun before contact, did move it. Depth 5–15 mm by onset −25 to
−3 ms at power 0.9: −20 ms and earlier change nothing, and from 10 mm, or 5 mm at −5 ms at power 0.5, the head digs the
turf. Chosen: 5 mm from 10 ms before contact (DEFAULT_JAB, DEFAULT_TIMING). The text book's ratio:

| Power | 0.3 | 0.5 | 0.7 | 0.9 | 1.1 | 1.3 |
|---|---|---|---|---|---|---|
| plain | 4.47 | 4.28 | 4.22 | 4.16 | 3.98 (turf) | 3.86 |
| jab | 5.96 | 5.21 | 4.88 | 4.71 | 4.62 | 4.28 (superhuman) |

The striker's ball no longer hops off the face (vertical −0.04 m/s at the handover, was +0.22). The hands slip in the
follow-through from power 1 (was 1.25), the balls gone. Card: `coach.stop-ac` 4.13 → 4.68 (band 4.1–6.2); Gugan 5's
stop, now played with the jab, 4.94 → 5.59 (z −3.7 → −2.6). Cost: Table 5's filmed stops spin back too hard, Ω₁ C3S
−45 against −14, C10S −33 against −12, C20S −27 against −12; C10S's L2/L1 5.48 against 4.20, while C3S's moves to
5.66 against 6.60. Objective 6.64 → 7.09. Whether Gugan 4's Table 5 stops were jab stops is not established; if they
were plain stops, playing them without the jab would restore those rows.

Gugan 4 says they were (user ruling 2026-11-27: play each shot as Gugan did, so the model gives Gugan's results). All
Table 5's stops "were made with an uppish mallet stroke", the striker's ball leaving the ground slightly with "rather
small spin", and their W/U (0.29–0.31) matches the drives' (0.29–0.33). The card and the fit now play them plain
(`asFilmed`: no jab, the dip on time): card `2026-11-27-stop-filmed-plain`, objective 7.09 → 6.64, every Table 5 stop
row as on `2026-11-23-pass-roll-early-push`. Gugan 5's stops keep the jab.

The model's jab is not Gugan 5's. His heel meets the turf after the first tap, and its friction slows the mallet to
0.400U at the second tap, against 0.463U unrestricted. On Gugan 5's setup (his mallet, 3 m/s, his balls) the model's
second tap is at 0.415U plain, already near his jab's, and the jab raises it (0.428 at 5 mm, 0.434 at 7.5 mm, 0.441 at
10 mm); the head reaches the turf only at 15–18 ms, long after the second tap at about 1.1 ms, or never. The ratio
rises with the jab (4.86, 5.59, 6.07, 6.57; 10 mm digs) through the striker's ball's flight and spin (no hop, more
backspin), not the mallet's braking. Open.

The jab's heel friction (design `specs/2026-11-27-jab-heel-friction-design.md`, engine 0.48.0, card
`2026-12-05-stop-jab-smallest`). Option A's grounded sole proved out of reach: a sole low enough to land meets the turf
before the ball (the early jab, shown unprompted), and a heel landing cleanly is a corner that yields at once. The
user's rulings: "Allow the jab's dig" (2026-11-27); the smallest jab that makes the shot work, damage a grey area, the
lawn perhaps more resilient (2026-12-05); and the jab, its brake and its damage are properties of the lawn (2026-12-05).
The AC stop now plays at the jab stance (3° back, the ball at the face's centre; `JAB_STOP`), Table 5's filmed stops at
the plain one (`PLAIN_STOP`), and the default jab is 11.5 mm, the first half-millimetre step inside Gugan 5's band: his
stop 6.72 against 7.15 ± 0.6 (was 5.59; z −2.60 → −0.71), the heel 3.0 mm deep with a 1.5 mm set. The coaches' AC
stop 4.68 → 6.00 (band 4.1–6.2). Nothing else on the card moves; objective 6.64 unchanged; pass 123, near 30, miss 36.
The 12.5 mm card first implemented, fitted to the band's centre, is kept as `2026-11-27-stop-jab-grounded` (Gugan 5
7.21, coaches' 6.12). The dig from the face's first contact
on is recorded, not a fault; an earlier dig, the early jab, stays a turf fault. **Still open:** the second tap is
0.43U at every depth against Gugan's 0.400U.

Diagnosed (design §9, 2026-12-05). Below 9.5 mm the shallower jab's flatter approach meets the turf from about 5 ms
and strikes the ball 60–70 ms late, the early jab, a turf fault only where it yields the turf before the ball (user
ruling 2026-12-05, "Yes, caveat, if it damages the lawn"); the ratio's jump at 9.5 mm is the strike coming on
time. On time, the heel grounds during the first tap and the turf brakes the head by about 130 N between the taps,
against the about 400 N Gugan's 0.463U to 0.400U needs (the design's earlier 175 N understated it). The bearing is
elastic, the heel's corner alone: the turf's yield at its upper bound leaves the brake and the ratio as they are and
cuts the set by a third, so a more resilient lawn changes the damage, not the stop. The face–turf friction at its
upper bound raises the ratio to 7.58 and moves the second tap only to 0.420U. A gap of the head–turf brake, recorded:
the stop's outcomes pass, and the 400 N needs a stiffer bed under the head or more of the sole pressed in, neither
taken.

On the up (design §10, engine 0.49.0, card `2026-12-05-stop-on-the-up`, the guard's baseline). The jab stance struck
down at 18°, unchecked against play; the user (2026-12-05): a stop is struck on the up, the feet further back, and the
lawn is not damaged. Gugan 5's own text makes the twelve's mean, 7.15, of "no particular significance", and the lowest
seven's 5.64 ± 0.6 his "more realistic target", the one his 0.400U belongs to: the target is now 5.64 (user,
2026-12-05: "we are chasing mirages"). The AC stop is back at the plain stance with a 5 mm jab from 5 ms early, the head rising 1.2° at the ball and clear of the turf:
Gugan 5's stop 5.81 (z 0.28), the coaches' 4.81. The dip brings the hold to its grip limit in the follow-through from
power 0.5, the balls gone (no class). The head–turf brake stays a recorded gap; the stop is closed.

## The pass roll doesn't pass (2026-11-23)

Engine 0.45.0. The user, watching the viewer: the pass roll "doesn't actually pass". The text book's ratio is 1.05
(coaches' band 0–0.99: the striker's ball should go further than the croqueted ball); the card scores it within
tolerance (z 0.62), which hides the point of the shot. Gugan 4's filmed pass rolls themselves read L2/L1 1.21, 0.94 and
1.15 (C3P, C10P, C25P) and the model matches them (1.09, 1.02, 1.24), so the films are not the lever; the coaches'
definition is.

Diagnosed and fixed (engine 0.46.0, card `2026-11-23-pass-roll-early-push`). The push did nothing: drive 0 to 1, push
length and push gain all left the ratio at 1.052, because the hands' pulse began at contact and the balls part within
about 1 ms. The striker's ball takes four or five taps as it bounces off the turf and the head catches it again over
about 8 ms; a fifth tap adds about 0.15 m/s and turns 1.05 into 0.89, so the ratio jumps between those values rather
than moving smoothly. A stronger hands' push made it worse and rougher. Two grids (lean, feet, onset, window, at powers
0.5–1.1) found one robust plateau: 36° (C3P's lean; was 32°) with the hands' push begun 10 ms before contact over
30 ms (was on time over 60 ms), Riches's "pronounced BUT SMOOTH acceleration" and the user's "start soft and smoothly
accelerating". The early pulse now rides the downswing and its continuation, tilted onto the hands' slope at contact
(was a straight line from the pulse's start, a 0.07 m/s step in the hands' velocity at contact).

Text book on the 10 s lawn: 0.96 at power 0.5, 0.93 at 0.7, 0.97 at 0.9, 0.90 at 1.1, 0.65 at 1.3; coaches' row 0.964
(was 1.05). The pass is real but slight at canonical power (about 10 cm in 3 m). The punch test, expected to fail since
P2b.2b.2b.2b, now passes: 1.7733 against 1.6505 m/s coasting.

Cost: C25P (8.85 m/s) is out of the text book's reach, whose fastest planned contact at 36° is 8.82 m/s, so its rows
score as unplayed (was clean, L2/L1 1.24). At 35° the reach is 8.86 m/s but the canonical pass is 0.99, a pass in name
only. Kept at 36°; the choice is the user's.

## The user's single balls: a calibration record (2026-12-06)

Engine 0.49.0. The user's single balls from about knee height (0.45 m backswing): 30 yd at "about 40% effort" and
15 yd at "about 30% (cast)". Played at intensity 0.4 and 0.3 the model gave 25.1 and 22.1 yd (the 15 yd a miss,
z +2.4). From that backswing the model's distance on the 10 s lawn runs 7.5 yd at intensity 0, 13.7 at 0.1, 18.3 at
0.2, 22.1 at 0.3, 25.1 at 0.4 and 28.0 at 0.5 (12 s lawn: 10.1 to 36.4; 14 s: 12.9 to 45.5): both yardages are well
within reach, the felt effort not the model's intensity. The user (2026-12-06): "This is probably just a calibration
problem, not a problem with the model". Both checks now measure the intensity that plays the yardage, passing within
[0, 1] (σ 0.1): 30 yd at 0.582, 15 yd at 0.124. Card `2026-12-06-user-calibration`, the guard's baseline; pass 125,
near 30, miss 34. The user's lawn speed is not known; the record assumes the reference 10 s lawn.

## C1F's croqueted ball: read where Gugan read it (2026-12-06)

Engine 0.49.0. C1F, the gentlest roll (U 1.2 m/s, held out), read its croqueted ball fast and short of topspin:
v₂/U 0.826 against 0.725 (z +3.3), Ω₂ 5 against 39 (z −3.4). A throwaway trace of the croqueted ball against the turf,
2 ms bins from the end of the ball–ball contact:

| Roll | Ground's phase | v₂/U at its end (Gugan) | Ω₂ at its end (Gugan) | 15 mm window from contact |
|---|---|---|---|---|
| C1F | 0–16 ms, at the limit μ·N throughout | 0.753 (0.725) | 30 (39) | 15.1 ms |
| C3F | 0–12 ms | 0.792 (0.886) | 13 (0) | 6.2 ms |
| C10F | 0–10 ms | 0.806 (1.020) | 7 (−25) | 3.2 ms |
| C3P | 0–12 ms | 0.784 (0.785) | 11 (0) | 5.5 ms |

- **The model's ball settles where Gugan's does.** Pressed into the turf (N up to 4 mg), the croqueted ball slides at
  the limit and trades speed for topspin until it unloads about 16 ms after the contact, then runs on at 0.753 U and
  30 %. The 15 mm window (G1) averaged that whole phase at C1F's low speed; the faster rolls cross 15 mm in 3–6 ms,
  before the ground has worked.
- **Gugan read C1F after that phase.** Table 6 n.b. (ii), on C1F's Ω₂ (39*): "For this very gentle stroke, the initial
  negative spin was rapidly overcome by the strong frictional torque acting during the early parts of the video
  record, see figure 6"; §10.2: the deceleration lasts "up to about 15 ms", and the spin "appears to remain constant
  after about 15 ms, at a rate corresponding to Ω 2 ≈ 0.4". For the other rolls "only for C1F was it possible to study
  this in detail": their reads stay at the contact.
- **A read change, not tuning.** C1F stays held out; no parameter moves. `scripts/table6.ts` gives C1F `settled`
  0.015 s, and `rollFigures` starts its 15 mm window there (the later of that and the contact's end).
- **Card** `2026-12-06-c1f-settled`, the guard's baseline: `t6.C1F.v2U` 0.753, z +3.30 → +0.92, and `t6.C1F.o2`
  29.5, z −3.37 → −0.95, both miss → pass; no other row moves (the objective, on fit targets, stays 6.64). Pass 127,
  near 30, miss 32.
- **Still open on C1F:** the striker's ball's Ω₁ 73 against 100 (z −2.7) and w₁/U 0.615 against 0.667 (z −1.8, G6).

## G2: the rolls' second contact (2026-12-07)

C1F's striker's ball leaves at 0.593 U and Ω₁ 85 % (Gugan 0.667, 100 %). Traced (design
`docs/superpowers/specs/2026-12-07-second-contact-design.md`): the model's second contact is two to four Hertz
bounces over 10 ms at the wood's restitution, where Gugan films one continuous push of about 5 ms with the ball
rolling up the face; C1F's last bounce lands as the ball leaves the turf, too late to spin it. A held re-catch (a
re-closure's restitution 0.3), with the press spent on lift-off and with the hands re-anchored at the departure, was
run on every Table 6 roll (throwaway, reverted): none qualifies. A held contact makes the hands carry ball 1 for
20–100 ms; what ends the contact in the model is the hands, which have no law to yield to a ball running at the
head's pace. Open, with the hands after the strike. The user (2026-12-07): adopt what works best over all shots,
without special cases.

## G2: the full roll's push begun early (2026-12-07, engine 0.50.0)

The user: "the hands do different things depending on the desired outcome of the shot". The full roll's hands were
on time (drive 0.25), so its push built after the strike's few milliseconds, as the pass roll's did until 2026-11-23.
Adopted: the full roll's hands push from 10 ms before contact at drive 1 (second contact design §9; the head still
meets the ball at 0.994 of the planned U). Card `2026-12-07-full-roll-early-push`, the guard's baseline: objective
6.64 → 6.53, pass 127 → 129, near 30 → 28, miss 32. Moved targets: `t6.C1F.w1U` near → pass (z −1.84 → +0.61),
`t6.C3F.w1U` near → pass (−1.43 → −0.21), `t6.C10F.w1U` near → pass (−1.16 → −0.60), `t6.C25F.w1U` −0.84 → −0.42,
`lawn.t6.C1F.L1` and `.L2` near → pass; pass → near: `t6.C1F.v2U` (+0.92 → +1.60), `t6.C1F.o2` (−0.95 → −1.03),
`lawn.t6.C10F.L1` (+0.97 → +1.20); `coach.full-roll` 1.11 → 1.03. Still open: C1F's Ω₁ (73 % against 100), and the
text book's full roll at power 0.2 now a late re-hit (29.1.6.1; 0.1, 0.15 and 0.25 clean). `settled` now counts from
the face's first contact, which an early push puts after the run's t = 0.

## The soft rolls (2026-12-07, engine 0.50.0)

The text book on the 10 s lawn, powers 0.05–0.4. Full roll: clean but for 0.175 and 0.2 (late re-hit, 29.1.6.1, L1
0.28–0.34 m); p 0.05 runs 1.02 m against p 0.1's 0.18. Pass roll (unchanged today): re-hits at 0.225–0.3, and its
soft distances jump (p 0.05 0.70 m, 0.1 0.15, 0.125 0.53). Throwaway traces and switches, reverted:

- **The press does not scale.** The hands press at F_push (92.2 N) while on the ball in every roll at any strength; at
  p 0.05 the face stays on the full roll's ball from 30 to 103 ms. Scaled by the stroke's drive (P = max(drive, 0)·
  F_push): the pass roll's soft distances rise with power and one re-hit is left (p 0.125); card
  `2026-12-07-press-by-drive-probe`: objective 6.53 → 6.35, classes unchanged, C10P w₁/U 0.595 → 0.574 (Gugan 0.520),
  C3P 0.589 → 0.569 (0.580), but `coach.pass-roll` 0.964 → 1.021, no longer a pass. Not adopted.
- **The brake does not brake on a roll.** The full roll at drive −1, p 0.2: the head falls to 0.32 m/s after contact,
  then speeds up to 0.40 at 50 ms and 0.73 at 100 ms, catching the ball (0.96 m/s); L1 1.63 m against 0.34 at drive
  1. The user's soft-shot brake cannot be tested on rolls until this is understood.
- **The re-hit at drive 1, p 0.2:** through the push the head keeps the slowing ball's pace (0.43 m/s at 50–100 ms);
  the finish's "no faster than the ball" cap acts only from the finish's start.

## The soft roll brake (2026-12-07, engine 0.51.0)

Why the brake did not brake: a negative drive scaled the push's gains, set to size a push (the rolls' handGain 0.1),
so drive −1 slowed a roll's hands by only 10 % of their pace (0.60 → 0.54 m/s), and the hold springs drew the slowed
head back onto the ball, the press firing at each closure. Adopted, one law for every shot:

- **A brake slows the hands by its share of their own pace** along aim at contact, whatever the push's gain
  (`buildContact.ts`): A = drive·V·aim/handWindow for drive < 0, so drive −1 brings them to rest in their window.
- **A check presses nothing** (`pushIntent`, α < 0): a braking player does not push.
- **A check whose hands stop short of the push's length** finishes at the brake's end (`integrate.ts` `finished`),
  as it has no apex to wait for.

Outcomes: card `2026-12-07-brake-probe` identical to the baseline (objective 6.53, pass 129, near 28, miss 32; no
target moves; play pins unchanged), since no card shot brakes a roll. The full roll at drive −1, powers 0.05–0.4: clean
at each, L1 0.01–0.53 m rising with power (was re-hits and carries to 1.95 m). The pass roll at drive −1: clean, ratio
3.2–4.7, a stop shot. The full roll braked at canonical power (`firmness.test.ts`): ratio 1.075 → 9.18, a stop shot.

Open: a part brake still re-hits. The full roll at drive −0.5 is unlawful (29.1.6.1) at p 0.1–0.3, L1 0.17–1.10 m: the
hands keep half their pace through the push's length at a steady rate, overtaking the slowing ball; the finish's cap
on the ball's pace acts only from the finish. The same cause as the drive-1 re-hit at p 0.175–0.2.

## The hands after the strike (2026-12-12, engine 0.52.0)

Design `docs/superpowers/specs/2026-12-12-hands-after-strike-design.md`, run on working assumptions (user, 2026-12-12).
The follow-through's cap, "the head never outpaces the striker's ball", now acts from the ball's departure from the
face (the re-anchor) on every stroke, checks included through an anchor that changes nothing, not only from the push's
end; and a check holds its pendulum from its window's end through the impact, as its follow-through did. The soft
sweep (`scripts/softSweep.ts`, five types × three drives × twelve powers): plays not clean 44 → 1 (the full roll's
re-hits at p 0.175–0.2, the pass roll's at 0.225–0.3, every part brake's and the braked half roll's carries gone; left,
the pass roll at drive −0.5, p 0.125). Card `2026-12-12-hands-after-strike`, the guard's baseline: objective 6.53 →
6.52, pass 129, near 29, miss 31; `t6.C10H.w1U` miss → near; no class worsens. Still open: C1F's Ω₁ (74 % against
100), unmoved, set by the push's bounces (second contact design §9).

## The soft press, tried (2026-12-12, engine 0.52.0, throwaway, reverted)

The full roll at p 0.05 runs 0.91 m against p 0.1's 0.12 (soft sweep): its head meets the ball at 0.17 m/s, then the
hands press at the full F_push (92 N) for about 60 ms and carry the ball to 0.89 m/s (the soft rolls, 2026-12-07: "the
press does not scale"). Tried: the press scaled with the contact speed below REACH_REF_SPEED, as the reach is (soft
follow-through design §2.2). The soft full and pass rolls then rise with power (full roll p 0.05–0.15: 0.03, 0.07,
0.10, 0.14 m; pass roll ratio 0.97–1.02 throughout, was 0.99–1.10), but the half roll at p 0.05 runs 0.81 m (was
0.13). Diagnosed: its ball will stop within the head's finish, so the finish's re-time has no pace that never catches
it and takes its floor, half the ball's pace at the push's end; the head crawls on at 0.13 m/s for seconds, its
projected catch of the stopped ball holds the impact open to 3.3 s, and inside the impact the ball barely slows
(0.27 → 0.19 m/s), so it rolls 0.8 m. Not adopted.

**Open, next:** the soft-shot brake the user plays (2026-11-20: very soft shots braked against a double hit): where the
striker's ball will stop within the head's remaining finish, the hands stop the head short of it, rather than the
re-time's floor. Then the press scaled as above. The patch is not kept; the change is the one line in `buildContact`'s
drive (`pushForce` × min(1, U/REACH_REF_SPEED)).

## The soft-shot brake and the soft press (2026-12-12, engine 0.53.0)

Design `docs/superpowers/specs/2026-12-12-soft-brake-design.md`, on working assumptions. Where the head's finish would
reach within 10 mm of the striker's ball at rest, the finish's clock eases to rest and the head stops short (the user's
very soft shots, braked against a double hit, 2026-11-20). A roll's press is held in full down to 1.2 m/s, C1F's U,
and scales with the contact speed below it (scaling from 3 m/s, as the reach does, took C1F's w₁/U to 0.621 against
Gugan's 0.667). The soft sweep: one play not clean, as before; at each type's own drive the distances now rise with
power (the full roll at p 0.05 runs 0.03 m, was 0.91). Card `2026-12-12-soft-brake`, the guard's baseline: identical
to `2026-12-12-hands-after-strike` within 0.1 z.

## The check's brake (2026-12-12, engine 0.54.0)

Soft brake design §5. The pass roll at drive −0.5, p 0.125, the soft sweep's last fault, was caught during the push:
a check now brakes from its departure where its held head would reach the ball at rest, read by the head–ball contact.
Every soft-sweep play is clean. Open: soft part-brake checks run shorter, and the pass roll's dips once (p 0.125
0.04 m, p 0.15 0.03). Card `2026-12-12-check-brake`, the guard's baseline: identical.

## The held re-catch, re-run with the hands after the strike (2026-12-12, engine 0.54.0, throwaway, reverted)

The second contact design (§8) put C1F's Ω₁ down to the hands, which had no law to yield to a ball running at the
head's pace; the hands after the strike gave them one (the head never outpaces the ball from the departure on). Its
candidate (a) re-run on the full card: a face re-closure below 1 m/s takes restitution 0.3. C1F's Ω₁ 74 → 101 %
(z −2.59 → +0.12), but the head carries the ball again: w₁/U C10F 0.997 (Gugan 0.569), C10P 0.941 (0.520), C3H 1.08
(0.380); Table 5's stops' w₁/W 1.2–1.25 against 1.6–1.85; Gugan 5's drive 6.16 against 4.23; C3H no longer clean.
Objective 6.52 → 37.50, pass 129 → 109, miss 31 → 49. Not adopted: the pace cap slows the head to the ball's pace,
and a held, lossy contact at that pace keeps the two together, so the press carries the ball. C1F's Ω₁ stays open;
what Gugan films (one push of about 5 ms, then no further impulse) needs the contact to end by the ball's run, not the
hands'.

## The check's hold steps the path (2026-12-12, engine 0.54.0, open)

Since engine 0.52.0 the impact holds a check's pendulum from its window's end, as the follow-through always did
(`holdPendulum`), and the hold freezes θ at once: where the pendulum still turns there (gravity's residual on a full
check, the remaining rate on a part check), the path's pitch rate steps to 0. The hands test "converges on a full
check" was narrowed to the window for it (PR #57). Probed (throwaway, reverted):

- **The step is real.** With the test's probe reading the played (held) path rather than the plan, over the original
  60 ms: the abrupt hold does not converge (socket error 2.54e-4 m at both steps); the rate eased to rest by the
  smoothstep over 10 ms (θ running on 0.5·ω·10 ms) converges, and the card is unchanged.
- **Not adopted:** the same ease in the follow-through's hold moves the stops' settling. Stop-ac's finish 0.163 →
  0.240 s (balls bit-identical), a lightly braked drive passes FINISH_SPEED mid-swing and finishes unsettled, and two
  tests that hold the pendulum "where it was" fail by design. The impact's and the follow-through's holds share one
  track, so they cannot ease apart without a seam.

- **Re-tried with the settling read against the held hands** (the follow-through's finish and the settle test reading `handsAt` on the held path): no change. The lightly braked drive at −0.25 finishes at about 0.14 s, not 0.66 s, its head passing FINISH_SPEED mid-swing (0.24 m/s against the hands 20 ms before its finish): the eased hold breaks the head away from the grip. Traced (the follow-through, head against the held hands): with the abrupt hold the head slows from 0.31 m/s and settles by 35 ms; with the ease (ω 1.14 rad/s at the hold) the impact ends later (the hold from 9.4 ms, not 5.0), the head re-accelerates to 0.75 m/s at 60 ms with the hands still, and `follow-grip-limit` is raised. Not a damping matter: the hold's `from` is given in real time but read against the plan's time in `pendulumAt`, harmless for a constant θ and not for an eased one; check that first.

**Open:** ease the hold in at both, with the follow-through's settling (FINISH_SPEED read against the held hands, not
the plan's) and its tests reworked together; in the viewer, watch part-braked checks for a jerk at the window's end.

## The impact's ball rolls without the lawn's resistance (2026-12-12, engine 0.54.0; closed by engine 0.56.0)

The impact phase has no rolling resistance: a ball on the bed keeps its pace however long the impact runs (phase 2's
law, `rollingDecelAt`, acts only after it). Over a strike's few milliseconds that is nothing; in a soft shot the impact
is held open for hundreds of milliseconds while the head stays near the ball. The pass roll at drive −0.5, p 0.125 (the
fault the check's brake removes): its ball holds 0.127 m/s through 240 ms of impact while phase 2 projects it to rest
within 20 mm, and the head rides 2–5 mm behind it. Two throwaway trials, reverted:

- **A late brake** (a check reading the ball every 2 ms through its push and braking only when a brake over 20 ms at
  the next look would not stop it short): never fires. The ball's projected rest stays 20 mm ahead as the ball runs
  on, and the catch comes from the real head, which lags its planned path by up to 6 mm on the hands' flex and then
  closes up at 0.05 m/s; every brake here reads the planned path.
- **The lawn's rolling resistance in the impact** (a couple about the axis across the ball's travel, (7/5)·m·R·a(u),
  scaled by the bed's share of the weight, so that a rolling ball slows at phase 2's rate): with the departure brake,
  two new faults at the rolls' own drive (full roll p 0.1, pass roll at drive 0.5, p 0.1; caught at 183 ms in the
  push); with the late brake, for checks or for every kind, four and still the full roll's. Most rows move by a
  hundredth or less.

- **With the couple, re-run:** the departure brake for every kind (the projection at the departure now agrees with the impact's ball): every play clean, but the full roll at p 0.125 runs 0.01 m (p 0.1: 0.05) and the pass roll at drive 0.5, p 0.125, 0.03 m (p 0.1: 0.05). The late brake for every kind instead: the same four faults as above, and the same p 0.125 dips, which come with the couple, not the brake.

**Open, one design:** the impact's ball given the lawn's resistance, with the brake reading the real head's gap to the
ball, not the planned path's; then the departure-stage brake for checks (§5 of the soft brake design) and the part-
brake checks' short runs re-judged.

## The check's hold eased in (2026-12-12, engine 0.55.0)

Closes "the check's hold steps the path" above. The follow-through held a check afresh from the impact's end, a real
time read as the plan's, so the pendulum ran on between the impact's hold and its own: harmless while the hold froze
θ at once, and the cause of the eased hold's breakaway (PR #61 keeps the impact's hold through the follow-through).
With that seam closed, the hold's rate now eases to rest by the smoothstep over HOLD_EASE, 10 ms (assumption), θ
running on half the rate times the ease, so the path's pitch rate never steps. The hands test "converges on a full
check" runs over its full 60 ms again, its probe reading the path the impact plays. Stop-ac's baseline re-captured:
balls unchanged, the finish 0.16287 → 0.16294 s. The card is identical to `2026-12-12-check-brake`, the guard's
baseline.

## The lawn's resistance through the impact (2026-12-12, engine 0.56.0)

Closes "The impact's ball rolls without the lawn's resistance" above (impact drag design,
`docs/superpowers/specs/2026-12-12-impact-drag-design.md`). Each impact ball on the bed now takes its lawn's rolling
couple. The soft brakes' cover went with it: the planned head ran into the slowing ball after the parting, so a late
brake now reads the ball along its projected way every 2 ms. It brakes soft heads only (below 1.2 m/s, assumption),
and stops a plan already at the ball at once only while the face is more than 2 mm off it and gaining on it. The
check's departure-stage brake (soft brake design §5) gives way to it.

- **Sweep:** 179 of 180 clean (was 180). The softest full roll, drive −0.5 at p 0.05, its ball running 1 cm, hits late:
  the plan is already inside the ball's rest when the brake fires, and a finish clock cannot take it back (open).
- **Card `2026-12-12-impact-drag`, the guard's baseline:** objective 6.52, unchanged. Pass 127, near 31, miss 31 (was
  129, 29, 31). C1F's L1 0.954 m (was 1.00) and L2 0.967 (was 1.01), both near as before; C1F's o2 −1.21 z (was
  −1.03).
- **Re-pinned:** the pinned plays, the no-push baselines (balls within 0.5 mm/s), the push map's ratios and found-hold
  sample, the firmness test's least hold, and the drive's read-out w1 (1.39155).

## The softest full roll's late hit, ruled out of play (2026-12-12, engine 0.56.0)

The sweep's one late hit (full roll, drive −0.5 at p 0.05, both balls running about 1 cm) is outside the playable
range: the user (2026-12-12) asks what rolling both balls a centimetre is for, when a split drive does the same. It
stays a fault, and no hand movement is added for it. Tried and withdrawn: the late brake easing its plan back, 5 mm
short of the ball over 50 ms, cleared it (sweep 180 of 180, card unchanged), but it is a draw-back of the hands that
no player's account supports.

- **The pass roll's dips (soft brake design §5, open) are gone:** drive −0.5 runs 0.01, 0.02, 0.03, 0.04, 0.06 m at
  p 0.05–0.175, and every type and drive in the sweep now carries further with power.

## C1F's Ω₁ traced on engine 0.56.0 (2026-12-12, open)

C1F (U 1.19 m/s) takes three face contacts: 9.99–10.79 ms (the strike), 12.11–13.19 ms and 17.35–18.59 ms, the read
at 19.59 ms. Before the third the striker's ball runs at 0.63 m/s rolling at 113 %; the head, steady at 0.68 m/s,
catches it, and the third contact lifts w₁ to 0.83 and drops the roll to 63 %, recovering to 74 % by the read. Without
the third contact Ω₁ would read about 110 % but w₁/U about 0.53 (Gugan 0.667). The model reaches Gugan's w₁ by a
late, sliding re-strike where Gugan films one push that leaves the ball rolling: the push must carry the ball longer
in one contact, not catch it again. Earlier tries (the held re-catch above) made the head carry every roll's ball.
- **Forces (2026-12-12):** the face, pitched down (its normal 0.86 along aim), drives the ball about 1.6 mm into the
  bed, the turf bearing up to 104 N; its friction there (about −10 N along aim) slows the ball from 0.69 to 0.63 m/s
  and spins it past rolling. The ball springs back out of the bed (vz +0.34 m/s) into the third contact, whose face
  friction (−18 to −25 N along aim) takes the spin down as the ball rises along the face: the spin is lost to the
  rebound against the face, not to the push. The user (2026-12-12): a smooth push of many micro-hits, felt as one long
  contact, is the desirable shot; judge it by the ball's departure.

## The pass roll's lean, 35° against 36°, re-run (2026-12-12, engine 0.56.0; kept at 36°)

The user left the choice to "whichever works best". At 35° C25P is within reach and played, but badly: its striker's
ball runs 48.5 m against the croqueted ball's 26.3 m (L2/L1 0.54, Gugan 1.15), w₁/U 0.892 against 0.557 (z +14.2),
and C3P's v₂/U and C10P's w₁/U worsen slightly. Objective 6.52 → 6.61; pass 127 → 129, miss 31 → 28 only because
C25P's unplayed rows each scored z 5. Kept at 36°: C25P stays out of the text book's reach (8.82 against 8.85 m/s).
Ruled (the user, 2026-12-12): 36°, the default pass roll truly passing over C25P being playable.


## The half roll's little push (2026-12-12, engine 0.57.0)

C3H traced: the face, at the half roll's 24° lean, drives the striker's ball 3.4 mm into the bed (the turf bearing
up to 294 N), whose grip spins it to about twice its rolling rate; it leaves the bed airborne (vz +0.85 m/s) at
124 %. Rising, it meets the face again from 15 ms, and the hands' press, re-armed by the touch (pushIntent), drives
it on for 12 ms (hands up to 70 N): w₁ 1.53 → 1.76 m/s after Gugan's read, about 30 % further. C10H takes four taps,
its fourth adding 0.24 m/s before the read.

- **Tried, not adopted:** never re-arming the press after the restart. C3H's late push goes, but every roll's
  micro-hit press goes with it: the full and pass rolls' w₁/U fall 0.02–0.04 and the coaches' pass roll ratio reaches
  1.00, a pass in name only (objective 6.47).
- **Adopted:** the half roll's default drive 0.25 (was 1, a full push), the user's "little push" (2026-11-23). At 0.5
  the late push remains (from 17.7 ms); at 0.25 and 0 it is gone.
- **Card `2026-12-12-half-roll-little-push`:** objective 6.52, unchanged (the moves are held out): `lawn.t6.C3H.L1`
  4.80 → 4.36 m (z 2.69 → 1.99, miss → near), C3H L2/L1 −1.38 → −1.16 z, C10H w₁/U 1.99 → 1.89 z. Sweep: 179 of 180
  clean as before (the 1 cm full roll, out of play); the soft half rolls move by at most 0.004 in ratio.
- **Still open:** the half rolls' spin (C3H Ω₁ 134 %, C10H 113 %, Gugan 92 and 94 %), from the bed's grip on a ball
  driven into it, and C10H's fourth tap. Earlier sweeps of the turf's sliding friction and a firmer bed (G2,
  2026-11-22) left the striker's ball unmoved.
- **The guard's baseline** is now `2026-12-12-half-roll-little-push`.

## The half rolls' spin: the turf's tangential spring (2026-12-12, engine 0.57.0, throwaway, reverted)

C3H's overspin is not the turf's sliding friction. At ballTurfSliding 0.48 (fit 0.665) its spin barely moves
(R·ω 1.87 against 1.90 m/s), since the bed mostly sticks. It is the bed's tangential spring (Cundall–Strack, on the
bed's soft tangent stiffness). Loaded to about 150 N, it holds a long stretch. Once the spin passes rolling and the
ball's foot slides back, the spring keeps pulling the foot back, handing its stretch to the ball as topspin (R·ω
2.0 m/s against a pace of 1.06 m/s at 4 ms).

- **Plastic unloading** (the spring dropped once the foot slides back against it): the spin family comes right.
  C3H Ω₁ 134 → 75 % (Gugan 92), C10H 113 → 90 % (94), C10P 106 → 88 % (87), C3H L1 4.36 → 3.97 m, C10H L1 11.5 →
  10.3 m. But the ball keeps the speed the spring took: C3H w₁/U 0.42 → 0.47 (Gugan 0.38, z 5.8), C10P 0.59 → 0.61.
  C1F Ω₁ 74 → 67 %. Pass 130, near 31, miss 28 (was 127, 32, 30); objective 6.58 (6.52).
- **Refit on it** (35 evaluations): best 6.553 (faceFriction 0.277, ballBallFriction 0.116, tangentialStiffnessRatio
  0.357, handCouplingPeriod 0.108, handCouplingDampingRatio 0.700, armMass 1.11, ballTurfSliding 0.676), still behind
  the springy bed.
- **Unloading four times as fast** as it loaded: C3H leaves at 87 % but 1.65 m/s (springy 1.49, Gugan 1.27).
- **Reading:** every variant trades spin for speed. Gugan's half rolls lose speed without overspinning, which needs a
  loss through the ball's centre (the dent's leading wall, ploughing) rather than at its foot. The bed's ramp exists
  but tilts its resultant only about 1° back (n·a −0.02) at 3.4 mm deep. The next lever is the bed's leading wall, a
  design change, bounded by the Table 4(b) bed fit (A4R) and the drop tests.

## The ball's plough on plastic unloading, refitted (2026-12-12, engine 0.57.0, throwaway, reverted)

The leading wall tried as Reece's cohesion term: a drag against the ball's travel, through its centre, of
c·N_c × depth × chord width (c·N_c from the mat strength and the plough factor), on the plastic unloading above.

- **Plough at full strength (E5):** objective 7.61; every shot too short.
- **Plough × 0.3 (E6, card `2026-12-12-e6-plastic-plough03`):** objective 7.45, pass 132, miss 28. At 0.3 the
  wall's strength (about 32 kPa) sits below the mat strength's bounds (73–138 kPa).
- **Refit on E6** (83 evaluations, converged; `2026-12-12-plough-fit.jsonl`, card `2026-12-12-plough-fit-best`):
  objective 4.98 (springy bed 6.52), pass 131, near 28, miss 30 (was 127, 32, 30), 33 rows better and 32 worse, at
  faceFriction 0.266, ballBallFriction 0.193, tangentialStiffnessRatio 0.307, handCouplingPeriod 0.0880,
  handCouplingDampingRatio 0.791, armMass 0.882, ballTurfSliding 0.827.
  - Better: the half rolls (C3H L1 4.36 → 3.16 m against 3.12, Ω₁ 135 → 76 %; C10H L1 11.5 → 8.67 m against 7.83,
    Ω₁ 113 → 88 %, w₁/U z 0.91); C25P played clean (most of the objective's gain is its unplayed rows' z 5 gone).
  - Worse: the full rolls' w₁/U (C10F z −0.60 → −2.16, C25F −0.44 → −2.05), C1F (v₂/U z −3.53, Ω₁ 66 %, rise
    1.5 mm), C3P w₁/U z 2.73, the rolls' lift 2 → 6 mm.
  - **coach.pass-roll 0.956 → 1.19, a miss:** the default pass roll no longer passes, against the user's 36° ruling
    (the default pass roll truly passing comes first). The objective does not see this check, so the fit traded it.
- **Not adopted.** The plough slows the striker's ball through its centre as hoped, but at a strength below the
  mat's own and only with the full rolls and the pass roll given up. A further try would hold coach.pass-roll and
  the full rolls' w₁/U as constraints in the fit, or put the wall's loss in the bed fit (A4R) and the drop tests
  first, so its strength is not a free scale.

## The bed's wall at the mat's lower bound, refitted under the pass-roll ruling (2026-12-12, engine 0.57.0, reverted)

The wall's strength cannot come from the bed fit: A4R and the drop tests meet the bed vertically, where a drag
against horizontal travel never acts. The one source bounding it is the mat strength's, Mascitti et al.'s 73–138 kPa
(reference `turfMatStrength`). The wall was pinned at its lower bound, c 73 kPa (×0.695 of the default 105 kPa,
which left every shot short in E5), on the plastic unloading, and refitted. The lower bound is the weakest wall the
sources allow and so the kindest to the fit: a fit there is not a measure of the wall. The source's vane shears the
root mat; a ball pressing its own dent may meet less.

- **The fit now holds the user's rulings** (`RULINGS` in `scripts/scorecardFit.ts`, kept): each ruling's z² is added
  to the fit's cost at weight 25. The first is coach.pass-roll, which the plough refit had given up.
- **Refit** (66 evaluations, converged; `2026-12-12-wall-fit.jsonl`, card `2026-12-12-wall-fit-best`): objective
  4.69 (springy bed 6.52), coach.pass-roll 0.972 (pass), at faceFriction 0.257, ballBallFriction 0.169,
  tangentialStiffnessRatio 0.406, handCouplingPeriod 0.0591, handCouplingDampingRatio 0.750, armMass 0.900,
  ballTurfSliding 0.803. Pass 122, near 39, miss 28 (was 127, 32, 30); 31 rows better, 36 worse.
  - Better: the half rolls' distances and spin (C3H L1 4.36 → 3.05 m against 3.12, Ω₁ 135 → 65 %; C10H L1 11.5 →
    7.69 m against 7.83, Ω₁ 113 → 86 %); C3P v₂/U, C10P w₁/U; C25P played clean (its unplayed rows' z 5 gone, much
    of the objective's gain).
  - Worse: the full rolls (C10F w₁/U z −0.60 → −2.32, C25F −0.44 → −1.84, C3F lawn L1 z 0.09 → −1.07); C1F
    (v₂/U z −3.03, lawn L1 0.68 m against 1.21, rise 1.6 mm); C3H w₁/U 0.50 (z 7.4, the striker's ball keeps its
    speed); C25P w₁/U 0.878 (z 13.6, L2/L1 0.72, the striker's ball outrunning the croqueted one as at 35°).
- **Not adopted:** the half rolls come right only with the full rolls and C1F given up, and five more rows leave
  pass than the springy bed. The wall slows every roll's balls alike, where only the half rolls need it. Every
  variant of the bed tried (plastic, faster unloading, plough at 0.3 and 0.695) trades the half rolls against the
  full rolls: the difference between them looks like the stroke's, not the turf's.

## The half roll's swing: the arms swing (2026-12-13, engine 0.58.0)

The half rolls' spin is the stroke's, not the turf's. C3H traced beside C3F: the half roll's head arrived 19° down
(v·a 3.35, vz −1.17 m/s), its shaft still turning at 3.4 rad/s; the full roll's arrived 10° down and rose through its
push (shaft 0.5 rad/s). Both drive the ball about 3.3 mm into the bed, but C3H's grip spins it to 215 % of rolling at
the bed's bottom against C3F's 134 %. The cause is the half roll's pendulum share, 0.9 (user ruling 2026-11-23, a
near-still top hand): the shaft swings about the top hand, so at the half roll's 24° lean (Gugan's filmed face
angles) the head strikes downwards at nearly the lean. The slope hold does not change the arrival (19–21° at λ 0 to
1); it acts only after contact.

| share | head | C3H Ω₁ (92) | C3H v₂/U (0.944) | C3H L1 (3.12) | C10H Ω₁ (94) | C10H L1 (7.83) |
|---|---|---|---|---|---|---|
| 0.9 | 19° down | 135 % | 0.993 | 4.36 m | 113 % | 11.5 m |
| 0.6 | 10° | 110 % | 0.978 | 4.26 m | 111 % | 11.0 m |
| 0.4 | 6° (card `2026-12-13-share04`) | 99 % | 0.965 | 4.14 m | 111 % | 10.6 m |
| 0.1 | 2° | 90 % | 0.945 | 3.93 m | 99 % | 10.2 m |

- **Ruled (the user, 2026-12-13):** pendulum share 0.1, the arms swinging as the full roll's, over the near-still top
  hand. Its default backswing refitted to 3 m/s at intensity 0: 0.43395 m (was 0.42686).
- **Card `2026-12-13-half-roll-arms`:** objective 6.52 → 6.43; pass 129, near 32, miss 28 (was 127, 32, 30). Only the
  half rolls move: C3H Ω₁ 135 → 90 % (z 4.26 → −0.25), v₂/U 0.993 → 0.945 (z 0.02), L1 4.36 → 3.93 m; C10H Ω₁ 113 →
  99 % (z 0.53), w₁/U z 1.89 → 1.39, L1 11.5 → 10.2 m. Worse: C3H w₁/U 0.420 → 0.457 (z 4.76; Gugan 0.38), C10H
  v₂/U 1.02 → 0.970 (z −0.61 → −1.71, pass → near), C3H L2 7.24 → 6.66 m (still pass).
- **The finish's pitch check** (`checkRiseMonotone`): with the hands carrying the pace, a fully braked half roll's
  shaft eases back in its finish, by 5–20 µrad at soft powers and up to 0.15 mrad near power 1, and the check (which
  allowed 1e-12 rad) rejected every drive −1 play. It now allows RISE_FALL_TOLERANCE, 1 mrad from the pitch's greatest
  (the top hand's rise dips by under 1 mm). Plays whose pitch never falls are unchanged to the bit.
- **Sweep:** 179 of 180 clean, as before (the 1 cm full roll, out of play).
- **Tests moved:** the half roll's canonical ratio 1.600 → 1.691 and power 0.942 → 0.904 (pins re-pinned); its check
  at drive −1 now reaches the push's end (the hands cover the 25 mm before the brake stops them); the held-fall case
  (flat push amendment 7) is reached by a weaker grip, since the arms-swinging half roll never needs F_max; the
  follow-through case uses the pass roll, as the half roll's push now ends inside the impact (16 of 23 ms).
- **Still open:** C3H w₁/U (the striker's ball leaving fast) and the half rolls' distances (L1 z 1.30 and 1.52).
- **The guard's baseline** is now `2026-12-13-half-roll-arms`.

## The half roll's fast striker's ball: a late catch (2026-12-13, engine 0.58.0, throwaway, reverted)

C3H's striker's ball leaves at 0.457 U (Gugan 0.38), and its L1 follows (3.93 m against 3.12; C3F, whose w₁/U is
Gugan's, lands its L1). The trace (grip firmness 0.02, the same contacts as 0.1): the first contact sends the ball to
3.80 m/s, the croqueted ball takes it to 0.55, a second face contact at 1.5 ms lifts it to 1.44, and the bed, the face's
24° pressing the ball 2.9 mm in, slows it to 1.20 while overspinning it. The head, kicked upwards by the face (+0.57
m/s) and coasting at 1.52 m/s, catches the hopping ball again at 6.5–7.5 ms and lifts it from 1.31 to 1.58 m/s. Before
that catch the ball's pace, 1.31/3.55 = 0.37 U, is Gugan's. Gugan's w₁ and the model's are both read after every
contact, so the catch counts.

| change (C3H, C10H) | C3H w₁/U (0.380) | C3H v₂/U (0.944) | C3H Ω₁ (92) | C10H w₁/U (0.400) | C10H v₂/U (1.05) |
|---|---|---|---|---|---|
| as merged | 0.457 | 0.945 | 90 | 0.424 | 0.970 |
| drive 0 … 0.5 | 0.457–0.458 | 0.945 | 89–90 | 0.423–0.424 | 0.970 |
| follow-through 0 … 0.4 s | 0.457 | 0.945 | 90 | 0.424 | 0.970 |
| drive −0.5 / −1 (a check) | 0.444 / 0.419 | 0.942 | 92 / 100 | 0.418 / 0.415 | 0.968 |
| grip firmness 0.02 / 0.05 / 0.3 / 1 | 0.446 / 0.450 / 0.483 / 0.549 | 0.942–0.959 | 89–95 | 0.416 / 0.418 / 0.443 / 0.458 | 0.968–0.979 |
| lean 18 / 20 / 21 / 22 / 23 / 28° | 0.446 / 0.417 / 0.427 / 0.438 / 0.449 / 0.477 | 1.00 / 0.986 / 0.975 / 0.965 / 0.956 / 0.917 | 82 / 114 / 108 / 100 / 93 / 74 | 0.396 / 0.413 / 0.423 / 0.425 / 0.425 / 0.439 | 1.03 / 1.01 / 1.00 / 0.992 / 0.982 / 0.941 |
| head 0.899 kg (Gugan's stop mallet) | 0.421 | 0.916 | 90 | 0.388 | 0.941 |

- **Cards:** grip firmness 0.05 (`2026-12-13-hr-hold05`) objective 6.43 → 6.40, two rows better, none worse, the
  coaching ratio 1.96 → 1.71. Lean 20° with firmness 0.05 (`2026-12-13-hr-lean20-hold05`) 6.30; pass 131, near 30, miss
  28; C3H w₁/U z 4.76 → 1.93, C10H v₂/U z −1.71 → −0.80, but C3H Ω₁ 90 → 115 % (z 2.30, a miss).
- **Not adopted.** The push and the follow-through do not reach the catch. The lean's effect is not monotone (it moves
  the catch's timing), and 20° leaves Gugan's filmed face angles (23.5°, 25°) by 4°. A slacker grip than 0.1 contradicts
  Riches's "the grip needs to be firm" for a gain of 0.03. A check lowers w₁ but is not the half roll. The head's mass
  is every shot's.
- **Where it lies:** the bed's hold on the pressed ball (it slows and overspins it until the head catches up), the
  ground the plough refit (#69) and the wall refit (#70) already tried. Open.

## The turf refit after the arms swing (2026-12-13, engine 0.59.0)

The wall refit (#70) was fitted while the half roll still swung from a near-still top hand, its 19° downward blow
pressing the ball into the bed; the arms swing (0.58.0) removed that blow. Refitted afresh, the turf and the contact
friction together (`scripts/scorecardFit.ts --params faceFriction,ballBallFriction,tangentialStiffnessRatio,turfYield,
turfMatStrength,ballTurfSliding`), the pass-roll ruling in the cost, from the merged values.

- **Result:** the simplex settled in 24 evaluations (spread under 0.05), objective 6.427 → 6.394, with one value moved:
  ballTurfSliding 0.6654 → 0.7304. Every other value stayed at its reference; the moves away (face friction up, the
  ball–ball friction or the tangential spring down, the yield and mat strength either way) cost 6.403–24.8 against 6.394, the objective alone up to 22.1.
- **Card `2026-12-13-turf-fit-best`:** pass 132, near 29, miss 28 (was 129, 32, 28); three rows better, none worse:
  C1F v₂/U 0.774 → 0.755 (z 1.61 → 0.98), C1F Ω₂ 27 → 34 % (Gugan 39 %; z −1.21 → −0.50), C10D L1 9.66 → 9.62 m.
- **The half rolls do not move:** C3H w₁/U stays 0.457. The late catch (previous section) is not reached by the turf's
  free values near the merged set. The next section searches further out.
- **Adopted:** ballTurfSliding 0.7304, inside Hall's 0.48 and Gugan's 1.0.
- **The guard's baseline** is now `2026-12-13-turf-sliding` (the adopted value played: objective 6.39, pass 132, near 29, miss 28; equal to the fit's best row for row). Sweep: 179 of 180 clean, as before.

## The turf searched wide for the half roll's catch (2026-12-13, engine 0.59.0, not adopted)

The refit above stopped after 24 evaluations because its first simplex was small, so it searched only near the merged
values. This search tried the same six values from the middle of each value's range, with a first step of 0.4 of
the range (`--from 0.5,… --step 0.4`, new options to `scripts/scorecardFit.ts`), for 66 evaluations, with the
pass-roll ruling in the cost. The question was whether any turf setting slows C3H's striker's ball (w₁/U 0.457;
Gugan 0.38).

- **Best:** objective 6.884, against 6.394 for the adopted values. It is at faceFriction 0.365, ballBallFriction
  0.145, tangential ratio 0.577, turfYield 2.71e5, turfMatStrength 1.24e5 and ballTurfSliding 0.56. Not adopted.
- **C3H w₁/U across all 66 runs:** 0.414–0.482. Every run below 0.439 breaks the pass-roll ruling: the lowest, 0.414,
  has coach.pass-roll 44. Of the 38 runs that keep the ruling, the lowest is 0.439, at objective 7.54. The search
  aimed at the objective, not at C3H, a held-out row. It shows only that the turf does not reach 0.38 on the way to a
  better card; a search aimed at C3H was not run.
- **The user's view:** the turf is something to fine-tune, not the cure for the shots' problems; real turf varies
  from lawn to lawn and day to day. The half roll's fix is sought in the stroke.
- **Records:** `2026-12-13-turf-wide.jsonl` and `2026-12-13-turf-wide-best.{json,txt}`.

## The turf aimed at the half roll's catch (2026-12-13, engine 0.59.0, not adopted)

The previous search was not aimed at C3H, so this one adds C3H w₁/U to the cost at the rulings' weight (25·z²;
`--aim t6.C3H.w1U`, a new option to `scripts/scorecardFit.ts`). It used the same six values, started from the adopted
set with a first step of 0.4, ran 66 evaluations and kept the pass-roll ruling. The user judges Gugan's lawn, which the
turf is fitted to, ideal: better than most lawns.

- **The turf can reach the figure:** C3H w₁/U 0.457 → 0.394 (Gugan 0.38; z 4.76 → 0.85). This was at faceFriction
  0.215 (near its floor), ballBallFriction 0.384, the tangential ratio at its floor (0.286), turfYield 2.74e5,
  turfMatStrength 1.32e5 and ballTurfSliding at its ceiling (1.0).
- **The rest of the card pays for it:** objective 6.39 → 10.54; pass 132 → 116, miss 28 → 43; 14 rows better, 48
  worse. The croqueted ball slows in every roll: v₂/U C1F 0.755 → 0.535 (z −6.2), C3F 0.901 → 0.680, C3P
  0.883 → 0.616, C10P 0.900 → 0.728, C3H 0.940 → 0.815. C1F Ω₂ reaches 109 % (Gugan 39 %). The half and full rolls
  lift the ball 10.5 and 9.6 mm (limit 5).
- **Conclusion:** only a turf that ruins every roll's croqueted ball gives the half roll's speed. This supports the
  user's view: the turf is a fine-tune, and the half roll's fix is in the stroke.
- **Records:** `2026-12-13-turf-aim-c3h.jsonl` and `2026-12-13-turf-aim-c3h-best.{json,txt}`.

## The hands from the film (2026-12-23, engine 0.60.0)

The user's ruling on Series C's hands record: the half roll's bottom hand at 0.57 of the shaft (was 0.44), and the full
and pass rolls' top hand climbing with the shot's power (hands-from-lean design §2, amended). The hands are measured, so
they were not tuned to the card. The full and pass rolls' default backswings were refitted to 3 m/s (0.42467 and 0.43668
m).

- **Card `2026-12-23-hands-from-film`:** objective 6.39 → 6.55, pass 133, near 28, miss 28 (was 132, 29, 28). Better:
  C3H w₁/U 0.457 → 0.447 (z 4.76 → 4.15), C10H w₁/U (z 1.40 → 1.00), C10F w₁/U (z −0.56 → −0.19). Worse: C25F v₂/U (z
  1.23 → 1.72), C10P w₁/U (z 3.27 → 3.78), and C1F v₂/U, which crosses from pass to near by 0.03 of a σ (z 0.98 → 1.01).
- **The guard's baseline** is now this card, for that one row.
- **Ratios:** the half roll's text book 1.677 → 1.737, the full roll's 1.033 (unchanged), the pass roll's 0.956 → 0.953;
  the full roll at full power 1.244 → 1.314, and at a tap (power 0.1, found hold) 1.091 → 0.987, just under its band.
- **Soft sweep (the three rolls):** 105 of 108 clean. The full roll's late hit at drive −0.5, power 0.05 is as before.
  New: the half roll checked fully (drive −1) at powers 0.6 and 0.9 passes the grip's limit. The hands are closer
  together, so the likely cause is less leverage to stop the head. A half roll is not played checked, so this is recorded, not
  fixed.
- **The push map's record** (the viewer's bands and defaults) was swept on the old hands and was not re-run.
- **The descent stays:** C3H's head still comes down at 1.9° against the film's 11.9° (the Series C record).
- **The GC stop's hand:** its bottom hand rises with the half roll's, whose hands it shares. The user, 2026-12-23, of
  this alone: "This is acceptable but subject to future analysis". Played both ways on the canonical set-up: the ball's
  speed falls 0.1% and the target's travel 2.99 to 2.97 m, no fault either way; at 0.4 of the backswing the check now
  reaches the grip's limit, as it did already at the full one. Neither the card nor the pinned plays holds a GC stop.
- **The descent test** (Series C record): with the pendulum share at 0.9 C3H's head comes down at the film's 11.9°, but
  only about 30% of the croqueted ball's shortfall goes, C3H overspins (122%) and the face still parts at 1.9 ms. The
  share stays at 0.1.
- **The same test on the full and pass rolls** recovers more: a quarter (C3F) to most (C3P) of the croqueted ball's
  shortfall with little change in spin, but the striker's balls spring higher still. No share is changed.
- **The slow croqueted ball is the head's closing speed, not the impact** (Series C record): v₂ over the closing speed
  is 0.874 in film and model alike over seven rolls. Played at the filmed closing speed, v₂ late goes from 0.920 to
  1.003 of the film's. The striker's ball is then 14% fast (9% with the filmed angle too) and higher still: the next
  gap.
- **The bed's modulus and recovery, tried for the first time** (card `2026-12-23-bed-half-triple`, modulus × 0.5,
  recovery × 3; not adopted): the striker's ball's depth and height come right in the filmed rolls and the drives and
  stops hardly move, but A4R's return falls from 0.5 to 0.28 (objective 6.55 → 70.8, nearly all of it that row's cost),
  the coaches' pass roll stops passing (1.04), and pass, near, miss go from 133, 28, 28 to 126, 32, 31. The Series C
  record has the rest.

## The relaxing turf (2026-12-23, engine 0.61.0)

The user's ruling on the trial (relaxing turf design §7, §8): half of the bed's spring under a ball lets go over 2 ms.
The modulus and recovery were re-solved to A4R with it (2.48275e8 N/m³ and 0.305714 ms; were 1.62461e8 and 0.755047).
The turf under the mallet head keeps the old pair.

- **Why:** the film's striker's ball rises more slowly than the model's in most croquet rolls, yet the single-ball rolls
  suit the lively bed. Over Series C as the app plays it, the rolls' height at 20 ms misses by 3.22 mm (was 4.27) and
  w₁ by 13% (was 15%).
- **Card `2026-12-23-relaxing-turf`:** objective 6.55 → 6.71; pass 127, near 32, miss 30 (was 133, 28, 28). Every
  stroke that was clean stays clean.
- **Worse by a band:** w₁/U in C10H (z 1.00 → 1.69), C3F (−0.57 → −1.48) and C10F (−0.19 → −1.38); the striker's spin
  in C10F (0.57 → 1.60), C25F (0.98 → 1.31) and C10P (1.38 → 2.58, a miss); C10P v₂/U (−0.99 → −1.04); on the lawn,
  C10D's striker (0.99 → 1.07) and C1F's croqueted ball (−0.98 → −1.18); C1F's striker's rise 1.24 mm against 2.70 (a
  miss, though the film has that ball 0.05 mm up at 20 ms).
- **The guard's baseline** is now this card, for those ten rows.
- **The pass roll no longer passes at its default power:** the coaches' measure 0.95 → 1.05. It passes at 0.6 of that
  power and from 1.2 times it. The user keeps the 36° lean; 40° would pass at the default and fail at 1.2.
- **Soft sweep (five types):** 177 of 180 clean, the same three exceptions as before.
- **Open:** the rolls' striker's ball's extra speed and spin, and the croqueted ball's backspin. No turf tried moves them.

## The rolls' striker's ball: the strike's hold and the descent (2026-12-24, engine 0.61.0, nothing adopted)

The question left open above: why the striker's ball leaves the rolls too fast. Seven filmed rolls were played at the
film's head speed and descent (the pendulum share set per roll: C3H 0.9, C1F 0.55, C3F 0.48, C10F 0.52, C25F 0.3, C3P
0.45, C10P 0.15) and set beside the film.

- **The premise holds only on the filmed descent.** As Compare plays them, at Gugan's U, w₁ is fast in some rolls (C3F
  1.80 m/s against 1.55) and slow in others (C25F 3.98 against 4.51). On the filmed descent five of the seven are fast,
  C10F most (3.93 against 2.69).
- **The excess is there by 2 ms,** in the second face contact, before any late catch: C3F 1.25 m/s against 0.83, C10F
  2.04 against 1.27, C10P 2.14 against 1.46.
- **Three rolls take too much forward momentum from the shaft and hands.** The balls' gain less the head's loss at 3 ms,
  film and model: C3F 0.15 and 0.64 N·s, C10F 0.03 and 1.04, C10P 0.62 and 1.12. The other four agree within 0.1 N·s.
  This takes the filmed head as 0.96 kg and leaves out the turf's share.
- **Part of it is the strike's pitch hold.** `strikePitchPeriod` at 80 ms (20 ms adopted) removes all of the excess in
  C3F, about 90% in C10P and 40% in C10F. `handCouplingPeriod` and `armMass` hardly move it, the push 0.1 to 0.2 N·s.
  No hand setting tried moves C3H.
- **The filmed head pitches back** 0.2 to 1.6° within 2 ms of the strike, the model's 0 to 0.2°, as a softer hold allows.

**On the card a softer hold does not pay** (cards `2026-12-24-strike-hold-40` and `-80`):

| Hold | Objective | Pass, near, miss | C3F w₁/U (0.594) | C10P w₁/U (0.520) | Full roll (1.0–1.2) | Pass roll (≤ 0.99) |
|---|---|---|---|---|---|---|
| 20 ms (now) | 6.71 | 127, 32, 30 | 0.557 | 0.578 | 1.02 | 1.05 |
| 40 ms | 6.69 | 125, 34, 30 | 0.542 | 0.559 | 1.24 | 1.12 |
| 80 ms | 7.01 | 125, 30, 34 | 0.525 | 0.525 | 1.32 | 1.19 |

**Nor does the filmed descent with it.** The full and pass rolls' shares were crossed with the hold (the rolls' jobs
only; not kept as cards). All four pairs tried send the striker's ball off far too fast in C10P (w₁/U 0.95 to 0.98
against 0.52) and C25P (0.88 to 0.90 against 0.56), and at shares 0.5 and 0.45 in C25F too (1.08 to 1.15 against 0.50),
whether the hold is 20, 40 or 80 ms.

**There the face never lets go, and the push feeds it.** The press acts while the face is on the striker's ball (the
user's ruling, 2026-11-18), and on the filmed descent the press helps keep it there. Played at the film's head speed,
40 ms simulated:

| Roll (share) | w₁ m/s: film, full push, half, none | Last touch, ms: full push, half, none |
|---|---|---|
| C10F (0.52) | 2.69, 3.93, 3.73, 3.43 | 40, 40, 13.7 |
| C25F (0.5) | 4.51, 6.40, 6.19, 4.83 | 40, 40, 8.7 |
| C10P (0.3) | 2.96, 3.96, 3.78, 3.60 | 40, 40, 33.2 |

At 40 ms the ball had not left the face at all. On today's descent it is last touched at 7.9 ms in C10F, 12.1 in C25F
and 18.0 in C10P. With full push the ball and face speed up together, in C10F from 3.1 m/s at 5 ms to 5.3 at 38. With
no push the two full rolls let go, but C10P's swing still carries its ball, and all three stay fast: the push is not the
whole excess.

- **Kept:** the hold at 20 ms and the shares at 0.1 and 0.15.
- **The conflict to settle first:** at Gugan's tabled U, w₁ is already low in the full rolls, so any change that slows
  the ball to suit the film moves it away from his table.
- **Next:** a press that fades soon after the strike instead of lasting as long as the face is on the ball (tried, the
  section below). Until the long rolls let go of the ball the filmed descent cannot be adopted, and the hold cannot be
  judged on it.
- **The card** can now set `fullRollPendulumShare` and `passRollPendulumShare` for a run; the fit never frees them.

## A push that fades after the strike (2026-12-24, trial, not adopted)

The user agreed to try it. The press eased to nothing over a set time from the strike, through a throwaway switch that
is not in the engine, so the cards `2026-12-24-fading-press-3` and `-12` cannot be re-run from their recorded values.
All else as engine 0.61.0.

**At the film's head speed and descent** (C1F, C3F, C10F, C25F, C3P, C10P; root mean square miss from the film):

| Push | w₁ | Ω₁, points | C10F w₁ (2.69 m/s) | C10F last touch, ms |
|---|---|---|---|---|
| While touching (now) | 22% | 13 | 3.93 | 40, the end of the run |
| Fades over 12 ms | 19% | 15 | 3.71 | 40 |
| Fades over 6 ms | 18% | 15 | 3.64 | 40 |
| Fades over 3 ms | 16% | 17 | 3.50 | 13.6 |

v₂ does not change, and the ball stands a little higher at 20 ms in most of them, further from the film.

**On the card, on today's descent:**

| Push | Objective | Pass, near, miss | C10F w₁/U (0.569) | C10P w₁/U (0.520) | Full roll (1.0–1.2) | Pass roll (≤ 0.99) |
|---|---|---|---|---|---|---|
| While touching (now) | 6.71 | 127, 32, 30 | 0.535 | 0.578 | 1.02 | 1.05 |
| Fades over 12 ms | 6.97 | 126, 33, 30 | 0.530 | 0.554 | 1.02 | 1.05 |
| Fades over 3 ms | 6.88 | 124, 35, 30 | 0.519 | 0.543 | 1.01 | 1.08 |

The drive, the stop and the half roll keep their coached ratios.

**It does not make the filmed descent usable.** With the 3 ms fade at Gugan's U, the striker's ball still runs away at
shares 0.3 (full) and 0.3 (pass): C10P w₁/U 0.78 against 0.52, C25P 0.79 against 0.56. At 0.5 and 0.45 C25F does too
(0.73 against 0.50). With the full push at 0.5 and 0.45, C10P is 0.97 (0.80 with the fade), C25P 0.90 (0.81) and C25F
1.15 (0.73). So the push feeds the runaway but does not account for all of it.

- **Kept:** the press while on the ball (the user's ruling, 2026-11-18).
- **Next:** the swing itself. On the filmed descent the pass roll's hands carry the ball with no push at all, while the
  filmed head stays slow after the strike. The place to look is the plan the hands follow after contact.

## Hands that yield, and a steeper descent (2026-12-24, engine 0.62.0)

**Cause.** After the strike the hands' path restarts from the slowed head, but only once the face had been off the ball
for 0.5 ms (`RESTART_HOLD`). On the filmed descent the face stays on, so the path never restarted, and the arms hauled
the head back to its pace before the strike, ball and all (C10F, 100 to 200 N; the push itself is 92 N).

**Change 1, the hands yield** (`YIELD_AFTER`, `integrate.ts`): the path restarts at the latest 1 ms after the
striker's ball first starts to leave the face, parted or not. A braked stroke (a check) keeps its plan. At the film's
head speed and descent the miss in w₁ (root mean square) falls from 22% to 11%; 0.6 to 1.25 ms gives much the same.

**Change 2, the descent:** `pendulumShare` 0.3 in the full roll (was 0.1) and the pass roll (was 0.15). The half roll
stays at 0.1 (user ruling 2026-12-13).

| Card | Objective | Pass, near, miss | Full roll (1.0–1.2) | Pass roll (≤ 0.99) |
|---|---|---|---|---|
| Before (engine 0.61.0) | 6.71 | 127, 32, 30 | 1.02 | 1.05 |
| Yield after 2 ms, old descent | 6.71 | 127, 32, 30 | 1.02 | 1.05 |
| Yield after 1 ms, old descent | 6.45 | 129, 31, 29 | 1.05 | 1.05 |
| Yield after 1 ms, shares 0.3 and 0.3 | 4.78 | 135, 31, 23 | 1.14 | 1.03 |
| Yield after 1 ms, shares 0.5 and 0.45 | 4.87 | 135, 30, 24 | 1.14 | 1.01 |
| **Adopted: 0.3 and 0.3, backswings refitted** | 4.79 | 135, 31, 23 | 1.05 | 1.04 |

**Read the objective with care.** Of the 1.92 gained, 1.67 is one row: C25P, out of the pass roll's reach before, now
plays. Table 6's fitted rows give the other 0.25 (their Σz² 54.3 to 46.7), all of it from the yield. What the steeper
descent adds is C25P, and it wins back the C10F and C25F striker's balls that the yield alone took a band worse.

| Striker's w₁/U | Gugan | Before | Now |
|---|---|---|---|
| C1F | 0.667 | 0.663 | 0.664 |
| C3F | 0.594 | 0.557 | 0.572 |
| C10F | 0.569 | 0.535 | 0.522 |
| C25F | 0.501 | 0.480 | 0.490 |
| C3P | 0.580 | 0.567 | 0.577 |
| C10P | 0.520 | 0.578 | 0.543 |
| C25P | 0.557 | not reached | 0.484 |

No row is a band worse. Two moved the wrong way inside their band: C10F's w₁, and C3P's v₂/U (0.901 against 0.785;
was 0.880), already a miss.

**Default backswings refitted** so that both rolls still plan 3 m/s at their default power: full 0.4461 m (was 0.4247),
pass 0.4607 m (was 0.4367). This is what brings the full roll's coached ratio back from 1.14 to 1.05.

**Playability.** 177 of 180 soft plays are clean, with the same three exceptions as before; no late hit in any Table 6
roll or at any power surveyed (`late-hit/2026-12-24-yielding-hands.txt`).

**Assumptions**

- `YIELD_AFTER` is unsourced and chosen by outcome, so it sits in the engine and not in `reference/`.
- The trial cards (`-1`, `-2`, `-1-descent-30`, `-1-descent-50`) were made with a switch since removed: their recorded
  values do not show the yield, and they cannot be re-run from them.
- The drive also yields: its balls move by 0.03 μm/s and its follow-through ends 1.8 ms later. The single-ball stroke
  and the stop are unchanged to the bit.
- `trajectory.test.ts`'s badly mistimed roll (the arc 0.1455 s early) keeps the old share. At 0.3 the mallet misses:
  the head's centre crosses the ball 0.23 m up, the face never touches it, and the impact waits for a hit to its 0.45 s
  cap (`impact-no-strike`, 29.1.13). A second test pins that. Full and pass rolls at their presets with the arc from
  120 ms early to 80 ms late all strike, and none reaches the cap.

**Still open:** the pass roll lands just short of passing at its default power (1.04); C10P and C25P overspin the
striker's ball (110 and 107% against 87 and 78); C3P's and C25F's croqueted balls are a little fast; C10F's striker's
ball stands about 9 mm high at 20 ms against the film's 5.

## The pass roll passes again (2026-12-24, engine 0.63.0)

**Ruling (the user, 2026-12-24):** "we do actually want pass rolls to pass. They don't have to pass by very much". It
stands above the film where the two conflict: of Gugan's three, only C10P passes (L2/L1 1.21, 0.94 and 1.15).

**The croqueted ball was not the cause.** The card has it too fast (C3P v₂/U 0.901 against 0.785), but against the film
engine 0.62.0 is within 5%, early and late (m/s; C3P and C10P at the film's head speed, C25P at Gugan's):

| | w₁ late: film, model | v₂ early: film, model | v₂ late: film, model | Ω₁ %: film, model | Height at 20 ms, mm: film, model |
|---|---|---|---|---|---|
| C3P | 1.74, 1.85 | 2.93, 2.88 | 2.53, 2.57 | 96, 102 | 0.8, 2.5 |
| C10P | 2.96, 2.83 | 4.48, 4.61 | 3.97, 4.18 | 97, 105 | 0.8, 7.5 |
| C25P | 4.82, 4.30 | 7.80, 7.86 | 7.27, 7.30 | 85, 106 | 3.8, 15.7 |

Gugan's C3P (2.41 m/s with no spin) reads like the film's late window, as do C3H and C3F, whose spin he also gives as 0;
the card compares all three with a read at the contact. The targets are unchanged: moving the reads is a separate step.

**Only the lean makes it pass.** At 36° and the default power the ratio stays between 1.03 and 1.11 whatever the push's
onset (0 to 20 ms early), its length (20 to 60 ms), the drive (0.25 to 1), the hands' reach (0.2 to 0.4 m) or the feet
(± 5 cm). By lean, before the backswing's refit:

| Lean | Default power | Passes (≤ 0.99) at these shares of it | Softest taps at the default drive |
|---|---|---|---|
| 36° (was) | 1.037 | 0.5 to 0.7 | clean |
| 38° | 0.993 | 0.5 to 0.96 | clean |
| **38.5° (adopted)** | 0.984 | 0.5 to 1.03 | clean |
| 39° | 0.967 | 0.5 to 1.03 | re-hit at p 0.05 (29.1.6.1) |
| 40° | 0.945 | 0.5 to 1.05 | not run |

**Adopted: 38.5°**, 2.5° past the most Gugan films. The default backswing is refitted to 3 m/s (0.4668 m, was 0.4607).
The user kept 36° on 2026-12-23, when it had just stopped passing; this ruling replaces that one.

- **Card `2026-12-24-pass-roll-passes`:** objective 4.79 → 4.74; pass, near, miss 135, 31, 23 → 133, 34, 22;
  coach.pass-roll 1.04 → 0.983.
- **Worse by a band:** C3P's striker's spin (102 → 113% against 97), C10P's v₂/U (0.918 → 0.887 against 0.939) and
  C25P's striker's travel (19.9 m against 26). C25P's w₁/U, already a miss, falls 0.484 → 0.460 (0.557).
- **Playability:** the soft sweep keeps its 177 of 180 with the same three exceptions; no late hit
  (`late-hit/2026-12-24-pass-roll-passes.txt`).
- **Where it does not pass:** above about 1.05 times the default power, and at 0.4 of it and below (1.01 to 1.09).
- **Older, found here:** a part-braked pass roll (drive −0.5) re-hits at p 0.06 to 0.08 at every lean from 36° up. The
  soft sweep steps from 0.05 to 0.1 and misses it.
- The cards `2026-12-24-pass-lean-39` and `-40` were made with a switch since removed and before the refit; their
  recorded values do not show the lean.

**Next, the striker's ball in the long pass rolls.** On film it gains 0.8 to 0.9 m/s after 5 ms (C10P 2.18 → 2.96,
C25P 3.90 → 4.82) and stays low; the model gives it too much at first, then 0.1 to 0.2, overspins it, and has it 7 to
12 mm too high. A flatter descent does not cure C25P (share 0.15: 105%, 4.21 m/s).

## The hands catch up after the strike (2026-12-25, engine 0.64.0)

**Cause.** On film the head slows for 6 to 8 ms from the strike, then speeds up again behind the ball until 20 to 24 ms.
The model's hands kept the slowed pace, so the face let go of the ball early in the long rolls, and the ball ran on
overspun and high. Forward speed of the head (m/s) and the share of the speed the strike took that it wins back:

| | Before | Lowest | Peak | Share |
|---|---|---|---|---|
| C3H | 3.74 | 0.84 | 1.37 | 0.18 |
| C1F | 1.26 | 0.46 | 0.69 | 0.29 |
| C3F | 2.79 | 0.89 | 1.57 | 0.36 |
| C10F | 5.10 | 1.18 | 2.86 | 0.43 |
| C25F | 8.24 | 2.54 | 5.31 | 0.49 |
| C3P | 3.11 | 1.23 | 1.70 | 0.25 |
| C10P | 5.22 | 2.18 | 3.38 | 0.39 |
| C25P | 8.85 (Gugan's U) | 3.22 | 6.20 | 0.53 |

C10F's lowest is read at 6 ms: its readings at 8 and 10 ms (−0.30 and 0.14 m/s) are taken as tracking errors.

**Adopted.** Where the hands' path restarts after the strike they win back `CATCH_UP_SHARE` (0.3) of the pace it took,
over `CATCH_UP_EASE` (20 ms). The catch-up ends `CATCH_UP_END` (22 ms) later, or once the face has parted by
`CATCH_UP_GAP` (1 mm); from there the head eases to the ball's pace, but no
faster than the catch-up aimed at, and is held to it as before. It fades out of soft
shots (none with the slowed head below 1.2 m/s, whole from 2.4) and does not reach a braked stroke.

**The card now reads every roll's striker's ball at one time**, the film's 10 to 20 ms after the strike (`readTimes`). It
read w₁ and Ω₁ where the impact ended, which varies by roll. Re-read so, engine 0.63.0's objective is 4.83, not 4.74
(card `2026-12-25-rolls-read-10-20`); the comparison below is with that card.

Against the film (the matched runs; film, 0.63.0, 0.64.0):

| | w₁, m/s | Ω₁, % | Height at 20 ms, mm |
|---|---|---|---|
| C10F | 2.69, 2.71, 2.92 | 91, 102, 88 | 4.8, 7.8, 4.9 |
| C25F | 4.51, 4.10, 4.54 | 87, 94, 76 | 10.4, 18.3, 13.5 |
| C10P | 2.96, 2.82, 3.05 | 97, 106, 91 | 0.8, 7.6, 4.9 |
| C25P | 4.82, 4.31, 4.76 | 85, 106, 87 | 3.8, 15.9, 10.4 |

C3F and C3P barely change. Over the four long rolls the rms miss falls from 7.4 to 4.6% in w₁, 13 to 7 points in Ω₁ and
8.1 to 4.2 mm in height.

- **Card `2026-12-25-catch-up`:** objective 4.83 → 4.69; pass, near, miss 132, 35, 22 → 130, 39, 20. The pass roll's
  ratio is 0.974 (was 0.983), the full roll's 1.04, the half roll's 1.87.
- **Better:** C10P's Ω₁ (113 → 100% against 87) and striker's travel (9.1 → 11.0 m against 10.35), C25P's Ω₁ (113 → 97
  against 78) and w₁/U (0.458 → 0.491 against 0.557), C10F's w₁/U (0.520 → 0.565 against 0.569) and Ω₁.
- **Worse by a band:** C25F's w₁/U (0.490 → 0.546 against 0.501; the film's own is 0.54) and Ω₁ (95 → 76% against 90);
  C10P's w₁/U (0.513 → 0.547 against 0.520; the film's 0.57); C10F's striker's travel (9.6 → 10.3 m against 8.49).
- **Playability:** the soft sweep keeps its 177 of 180 with the same three exceptions, and two plays move, by 1 to 2 cm;
  no late hit (`late-hit/2026-12-25-catch-up.txt`).

**Tried and dropped**

- **Aiming at a multiple of the ball's pace** (up to twice it, read as the path restarts; card
  `2026-12-24-catch-up-fades-in`, made with a switch since removed). At Gugan's speeds the long pass rolls' ball has just
  given its speed to the croqueted ball at that instant, so the aim fell below the head's own pace and the catch-up never
  began: C10P and C25P did not change, on the card or on the lawn, and C10F's striker's ball ran 12.4 m.
- **A share of 0.4 or 0.5:** C10F's w₁ passes the film's by 12 and 14%, C10P's by 5 and 8%. **Over 30 ms at 0.4 or
  0.5:** C25P is a fault.
- **No fade in soft shots:** the pass roll at power 0.4 runs 1.15 m, not 0.68, and at 0.9 is a fault.
- **No end at a parting:** C10P's ratio goes to 1.14 (0.93 with it).
- **A softer hold in the strike** (`strikePitchPeriod` 40 or 80 ms; cards `2026-12-24-yield-hold-40`, `-80`, without a
  catch-up): the pass roll stops passing (1.04, 1.10), against the user's ruling. With the earlier catch-up, 40 ms came
  closest of all to the film's w₁, but the pass roll again stood at 1.04.

**Assumptions**

- 0.3 is the hands' share, not the head's: the head lags them. It is chosen by outcome within the film's range, and one
  value serves every speed though the film's share grows with it.
- The 1 mm and the fade's upper end (2.4 m/s) are unsourced and chosen by outcome, so the catch-up's values sit in the
  engine and not in `reference/`.
- During the catch-up the head may briefly outpace the ball, as on film (C25P 6.2 against 5.1 m/s at 22 ms). The ruling
  that the follow-through never outpaces the ball holds from its end.

**Still open:** the ball gets its speed too early (w₁ about 15% high at 2.5 to 5 ms); C25F's spin is now too low; the
long passes' balls still stand 4 to 7 mm too high at 20 ms.

## The grip no longer firms in the strike (2026-12-25, engine 0.65.0)

**Cause.** The striker's ball got its speed too early because of the strike's pitch hold, the couple with which the
hands hold the shaft's pitch from contact until their path restarts, 2 to 3 ms later. It was fitted in November to raise
w₁, before the hands caught up after the strike; with the catch-up the model had both. With no hold the early miss all
but goes. The arms' mass has no effect on it.

**Adopted.** `strikeGripFactor` 1 (was 1.25): the hold may use the grip's couple and no more. This cures only a small
part of the miss, because the default pass roll must still pass and 1 is the least at which it does.

Against the film, over C3F, C10F, C25F, C3P, C10P and C25P, rms (mean) miss, with the default ratios:

| Factor | w₁, 2.5 to 6 ms | w₁, late | Ω₁, points | Height at 20 ms, mm | Pass roll | Full roll |
|---|---|---|---|---|---|---|
| 1.25 (was) | 20.0% (+18.2) | 6.7% (+4.8) | 7.9 | 3.6 | 0.974 | 1.045 |
| **1 (adopted)** | 17.6% (+15.7) | 5.0% (+2.8) | 8.4 | 3.4 | 0.989 | 1.191 |
| 0.85 | 14.2% (+12.7) | 2.6% (0.0) | 8.2 | 3.3 | 1.013 | 1.221 |
| 0.7 | 12.8% (+11.2) | 2.8% (−1.4) | 8.7 | 3.2 | 1.037 | 1.256 |
| 0.5 | 10.6% (+8.7) | 4.1% (−3.1) | 8.1 | 3.1 | 1.072 | 1.299 |
| 0 (no hold) | 5.6% (+2.8) | 7.0% (−6.7) | 10.5 | 2.6 | 1.184 | 1.426 |

- **Card `2026-12-25-no-firming`:** objective 4.69 → 4.65; pass, near, miss 130, 39, 20 → 131, 40, 18.
- **Worse by a band, both pass to near:** C1F's w₁/U (0.621 against 0.667) and C3F's (0.567 against 0.594).
- **Margin:** the pass roll passes by 0.001 on the 10 s lawn, and not on the 6 s one (0.996). The full roll's default
  ratio rises to 1.19, still inside its coached 1.0 to 1.2 on the 10 s lawn (1.204 on the 14 s) and nearer Gugan's 1.20
  to 1.24.
- **Playability:** no late hit (`late-hit/2026-12-25-no-firming.txt`). The soft sweep has 176 of 180 clean, one fewer:
  the pass roll at power 0.05, which sends the ball 2 cm, re-hits. Ruling (the user, 2026-12-25): "2cm pass rolls are not
  a shot that needs to work".

**Tried and dropped**

- **A smaller hold with the catch-up reaching softer shots** (factor 0.7, fade 0.3 to 0.6 m/s): objective 4.51, pass roll
  0.976, full roll 1.19. But the face then goes back to the ball and rides it for 25 to 75 ms, at some powers until the
  balls touch again. The pass roll's distance jumps from 0.38 to 0.66 m between powers 0.29 and 0.30, and power 0.9
  sends it less far than 0.85 (3.16 against 3.89 m). On film the head of a roll at 3 m/s or less does not outpace the
  ball (C1F, C3F, C3P), so it is not ridden.
- **Factor 0.85 with the pass roll leaned to 39.5°:** the pass roll passes (0.983), but C25P goes off its point, and a
  soft tap runs to the impact's cap.
- **A larger share (0.4 or 0.5) with no hold:** the pass roll fails at 0.7 to 0.8 of its default power, or C25P and C10H
  are faults.
- **A softer hold** (`strikePitchPeriod` 80 ms): early miss 12.5%, but the pass roll does not pass (1.10), and it does
  nothing for C25F and C25P, whose hold is at its limit.

**Assumption:** a pass roll that passes by a hair is preferred to one closer to the film that does not.

**Still open**

- The ball still gets its speed about 16% too early. Going further needs another way for the pass roll to pass.
- **A jump in distance, older than this change:** in engine 0.64.0 the default pass roll goes 3.16 m at power 1.00 and
  4.47 m at 1.01, where the caught-up face starts to ride the ball. Without the catch-up it goes 3.13 and 3.53 m. The
  full roll steps likewise near its default.
- C25F's spin is still too low, and the long passes' balls still stand too high at 20 ms.

## The hands let the ball go (2026-12-25, engine 0.66.0)

The rolls' distance jumped with power: at 0.65.0 the pass roll went 3.49 m at power 1.01 and 5.14 m at 1.02, and the
full roll 2.78 m at 0.94 and 3.14 m at 0.95. A player could not have judged either. Up to power 1.0 distances now climb
evenly in steps of 0.005, and from there to 1.62 no step of 0.002 changes them by more than 4%, at the price of a worse
fit to the film.

**The cause: whether the face rides the ball.** Hands that speed the head up again after the strike (the catch-up) can
press the face against the ball for 30 to 45 ms. A hair's power decided whether they did.

**The changes**

- **When the hands' path restarts.** It restarted at whichever came first, a parting that held 0.5 ms or 1 ms after the
  departure. Every stroke but a check now restarts at 1 ms (`YIELD_AFTER`). A check keeps the parting: without it 14 to 16
  braked soft rolls hit the ball twice.
- **How the head follows the ball afterwards.** It ran at the ball's own pace. It now follows at 0.85 of that pace
  (`FOLLOW_SHARE`); on film the head runs at 0.74 to 0.98 of it, 0.83 on average over six rolls, once past its peak at 21
  to 24 ms. `CATCH_UP_END` is 24 ms (was 22) to match that peak. Later grazes may only slow the hands.
- **How the catch-up comes in.** It fades in over a slowed head of 1.2 to 4 m/s (was 1.2 to 2.4), so no small step in power
  turns it on.
- **The grip.** `strikeGripFactor` is 0.75 (was 1), so that the default pass roll just passes: 0.92 at 1, 0.966 at 0.75,
  1.03 at 0.5 (power 1, 10 s lawn). The grip gives a little in the strike, against the user's account that a player
  tightens at impact; it stays a placeholder.

**A first version failed review.** With the fade at 0.3 to 0.6 m/s and the grip at 0.5 the card was better (objective
4.52, `2026-12-25-hands-let-go.json`), but the soft pass roll flipped between 0.43 and 0.68 m from power 0.310 to 0.314,
the face rode the ball for 32 to 47 ms at nearly every power, and the pass roll stopped passing from 0.61 to 0.90. Its
constants' map (`2026-12-25-map.json`) and joint fit (`2026-12-25-joint66.jsonl`) belong to that version. What was tried in
its place, pass roll, steps of 0.01 or 0.02:

| Catch-up | Largest kink in distance besides power 1.00's | Striker's speed at 10 to 20 ms against film, six rolls, rms |
|---|---|---|
| none (hands capped at the ball's pace), grip 0.75 | 2% | 10.4% |
| fades in over 1.2 to 2.6 m/s, grip 0.75 | 22%, at 1.03 | 4.2% |
| over 1.2 to 3 | 16%, at 1.07 | 4.7% |
| over 1.2 to 3.5 | 6%, at 1.23 | 6.6% |
| **over 1.2 to 4** | **2%** | **7.1%** |

**The half roll swung over the top.** At 0.65.0 its head went 1.5 to 2.1 m up from power 1.05, and from 1.35 came down into
the turf some 2 s after the strike, which made the shot unpractised. Its hands stop soon after the strike and its
follow-through length, 0.2 s, was an assumption. It is now 0, as the full roll's, and the head finishes low to power 1.4:
"the mallet head following through the ball and onto the ground" (Riches). Every half roll to power 2 is now clean, but the
head still swings 1 m up at 1.5 and over the top from 1.6 (half rolls of 12 m and more).

**Results**

- **Distances:** pass roll 0.39 m at power 0.3, 1.01 at 0.5, 2.27 at 0.8, 3.18 at 1.0, 5.94 at 1.1, about 9.6 at 1.3.
  From power 0.2 to 1.0, in steps of 0.005, neither the pass roll nor the full roll ever falls and the largest kink is
  2%. Finer steps show falls of 1% or less (the pass roll 1.699 to 1.686 m from 0.661 to 0.6615).
  The climb is steep just above 1.0 for every shot, drives too, because power above 1 adds force where power below it is
  the backswing's height.
- **Card `2026-12-25-wide-ramp`:** objective 4.65 → 5.14; pass, near, miss 131, 40, 18 → 129, 39, 21. Default ratios: pass
  roll 0.959, full roll 1.14, half roll 1.86.
- **Worse by a band:** C10F's w₁/U (0.487 against 0.569) and Ω₁ (105% against 90), C10P's Ω₁ (111% against 87), C1F's Ω₁
  (88% against 100) and C1F's striker's rise (1.65 mm against 2.7).
- **Hard pass rolls no longer pass:** the ratio is 1.10 at power 1.1 and 1.14 at 1.2 (0.65.0: 0.915 at 1.1). C10P's is 1.11
  against Gugan's 0.94 ± 0.26. It passes (at most 0.99) from
  power 0.47 to 1.01, the default 0.97 inside it.
- **Playability:** the soft sweep has 177 of 180 clean (0.65.0: 176): one 1 cm tap, and the half roll at full brake beyond
  the grip's limit at 0.6 and 0.9. No late hit (`late-hit/2026-12-25-wide-ramp.txt`).

**How good is the yardstick?** Gugan's published figures, the same film measured by us, and the model, over his nine rolls,
rms against the film:

| | Published | Model, 0.65.0 | Model, 0.66.0 |
|---|---|---|---|
| Striker's ball's speed, 10 to 20 ms | 7.5% | 6.7% | 7.8% |
| Striker's ball's speed, 25 to 40 ms | not published | 5.1% | 10.7% |
| Croqueted ball's speed, 3 to 9 ms | 11.4% | 9.7% | 9.8% |
| Striker's ball's spin, points of rolling | 9.7 | 16.3 | 16.4 |

The published croqueted ball's speed is read at another instant, which adds to its column.

**Not gaps in the model,** among the 21 misses: five play C3S and C20S at a gap of exactly 0, which the balls' milling did
not leave (G5's ruling); B1MS's distance is one Gugan himself calls a likely recording error; and the drives' w₁/W, 1.63,
1.92 and 1.48 in three near-identical strokes, scatters about the model's 1.72 to 1.78.

**Still open**

- **The 10-yard rolls.** The filmed player speeds the head up again and the striker's ball with it: by 25 to 40 ms C10P's is
  22% slow in the model and C10F's 15%. A catch-up strong enough to match them makes the distance jump. A way to press the
  ball without a flip between riding and leaving it would close both.
- **Small steps in the hard rolls.** The full roll goes from 8.86 to 9.14 m (3%) at power 1.242, where the contacts
  drop from eight to six and the time on the face from 11.5 to 6.8 ms; 0.65.0 had a smaller step there. The pass roll
  wavers by about 1% near 1.3.
- **The face still rides the ball in hard pass rolls:** 10 ms at power 1.05 to 1.1, 23 ms at 1.2 and 26 to 30 ms from
  1.25 to 1.6 (0.65.0: 26 ms from 1.24). It comes in gradually, so the distance does not jump with it.
- The striker's ball spins too little in C10H (32 points below the film), C1F (26), C25F (18) and C3F (16).
- The bed is too soft at 2 to 3 m/s (A2R 5.3 mm against 4.0), and the single-ball strike's contact too long (1.42 ms against
  1.00).
- After the strike the mallet's face turns the wrong way in the long rolls: by 40 ms C25F's has turned 9° one way on film
  and 5° the other in the model, C10P's 8° and 3°.
- The half roll's head climbs away from the ball: C10H's bottom edge is 30 mm up at 40 ms, almost out of the camera's
  strip, where the film's head still fills it. A firmer hold (`HOLD_FIRMNESS` 0.3 and 1, was 0.1) changes that by 1 mm. The
  shaft swings freely in the half roll by the user's ruling of 2026-11-23 (played like a drive), so it stays. C10H is also
  played at 25° of lean where the film shows 18°.
- One player and one source, Gugan, stand behind nearly all of the croquet-stroke evidence.

## Measured friction (2026-12-26, engine 0.67.0)

The joint fits had moved the two sliding frictions away from their sources, and each hid the other's error. Both go back:
the turf's to a measurement, the balls' to an earlier fit to one stroke's spin (no measurement of it is known). The pass
roll leans 36° again and still passes, and the rolls lie closer to the film.

**The fault.** At its launch (1 to 4 ms) the croqueted ball had 37 to 74% of the film's backspin in seven of the nine
rolls, and too much in the other two (C3H 125%, C10P 141%). The spin comes from the striker's ball rubbing against it.
The seven now have 58 to 110% of the film's; the two are further out (184% and 216%).

**The changes**

- **Ball on ball: 0.16** (was 0.1112), the value fitted to C10H's spin on 2026-11-16.
- **Ball on turf: 0.5** (was 0.7304), between Hall's measured 0.48 and 0.53 for a croquet ball dragged over a court.
- **The pass roll's lean: 36°** (was 38.5°), the most Gugan films, with its backswing for 3 m/s. The extra 2.5° was there
  only to make it pass.
- **`strikeGripFactor`: 1** (was 0.75), so that the hands neither slacken nor firm in the strike. At 0.75 the film's rolls
  fit as well, but the full roll's ratio wanders more (1.01 to 1.09 from power 0.5 to 1, against 1.00 to 1.02).

**Neither friction does it alone.** Cost over the nine filmed rolls at the film's head speed (`scripts/filmScore.ts`):

| Setting | Cost | Croqueted ball's speed, 3 to 9 ms | Its spin, 1 to 4 ms | Its spin, 3 to 9 ms |
|---|---|---|---|---|
| 0.66.0 | 2.18 | 7.2% | 0.92 m/s | 1.07 m/s |
| Ball on ball 0.16 alone | 2.29 | 11.7% | 0.67 | 1.21 |
| Ball on turf 0.5 alone | 1.95 | 5.7% | 0.83 | 0.68 |
| 0.67.0 | 1.78 | 7.3% | 0.58 | 0.63 |

The figures are rms misses. Ball on ball from 0.14 to 0.20 scores within 0.05, so the film does not fix it closely.

**Results**

- **Card `2026-12-26-measured-friction`:** objective 5.14 → 5.01; pass, near, miss 129, 39, 21 → 135, 29, 25. Default
  ratios: drive 3.38, stop 4.65, half roll 1.86, full roll 1.00 (the foot of its band), pass roll 0.926.
- **The default full roll's ratio drops** from 1.14 to 1.00, and lies between 1.00 and 1.02 from power 0.5 to 1.
- **The striker's ball springs higher:** its height at 20 ms misses the film's by 4.6 mm rms (was 3.5), most in C10P and
  C25P.
- **Worse by a band:** the croqueted ball's spin Ω₂ in C3H, C1F, C3F, C25F and C3P; C1F's v₂/U (0.814 against 0.725) and
  Ω₁ (77% against 100); C3F's w₁/U; C25P's v₂/U; and B2MS's distance L₂.
- **Four of those ten are one disagreement between Gugan's table and his film.** The table has Ω₂ at 0 in C3H, C3F and
  C3P, and +39% in C1F; our reading of the same film has backspin in all four at 1 to 4 ms. The film is followed.
- **Passing:** the pass roll passes (at most 0.99) from power 0.46 to 1.02. Harder ones still don't: C10P's ratio is 1.10
  against Gugan's 0.94 ± 0.26 and C25P's 1.21.
- **Playability:** 177 of 180 soft strokes clean, as before; no late hit (`late-hit/2026-12-26-measured-friction.txt`). From
  power 0.3 to 1.5 in steps of 0.02 no roll's distance falls, and away from power 1, where the power's meaning changes,
  no step is more than about 3% off its neighbours. In steps of 0.002 the half roll falls by up to 1.1% near power 0.48,
  where a third touch of the face begins 15 ms after the strike (at 0.66.0 that was at 0.73, with falls of 0.1%). Soft
  pass rolls of 12 to 27 cm pass a little less well, at 1.06 to 1.12 (were 1.01 to 1.10).

**After its launch the croqueted ball is still slow only in the half rolls.** At the film's head speed, model over film:

| | 1 to 4 ms | 2.5 to 6 ms | 6 to 16 ms |
|---|---|---|---|
| Full and pass rolls (C1F, C3F, C10F, C25F, C3P, C10P) | 0.92 | 0.98 | 1.01 |
| C25P | 0.95 | 1.00 | 1.00 |
| Half rolls (C3H, C10H) | 0.89 | 0.88 | 0.90 |
| Half rolls, pendulum share 0.9 | 0.94 | 0.93 | 0.95 |

- **Full and pass rolls:** the film's ball leaves faster and loses more in its first few milliseconds. From 6 ms on, the
  speeds agree on average (each roll within 6%: 0.97 to 1.06). Where the head can be read, film and model close on the ball
  at the same speed (the model 1.4% faster on average), so the head does not explain the slow launch. The cause is not known.
  The 0.60.0 turf and the frictions of 0.66.0 leave the launch as slow.
- **Half rolls:** about 11% slow throughout (C3H 6%, C10H 14% from 6 ms on). A steeper descent, by the pendulum share,
  recovers about half of it (2° now, 12° in C3H's film). The half roll's
  swing is the user's ruling (played like a drive), so it stays.
- This replaces the Series C record's "Why the croqueted ball is slow", which was right for engine 0.60.0 at Gugan's U.

**Tried and not adopted** (all on the measured frictions, cost beside 1.78 on nine rolls, or 1.51 on C1F, C3F, C10F and
C25F)

- Turf that relaxes less or more slowly: 1.84 to 1.94. Turf half as stiff helps the striker's ball but breaks the
  single-ball strike it is fitted to.
- Restitution 0.74: 1.78, no gain; 0.80 is outside Gugan's 0.72 ± 0.02.
- Catch-up share 0.4 and 0.5: 1.79 to 1.82, and hard pass rolls jump in distance again.
- Full rolls: descent share 0.2 and 0.45, 1.59 and 1.50; face friction 0.15 and 0.4, 1.53 and 1.95; arm mass 0.6 and 1.6,
  no change; tangential stiffness ratio 0.286, 1.49.

**Seen on the way, not new:** a stopped head hops once the balls have gone, by about 25 mm at powers 0.6 to 0.9 and 2 to
12 mm elsewhere. Its size hangs on the instant the impact hands over to the follow-through (20 to 25 ms), where the head
gets a kick. The balls are untouched by it. Open.

**A quicker way to test.** `scripts/filmScore.ts` plays the nine rolls at the film's head speeds in about 30 s and prints
one cost, against our own readings (`compare/2026-12-26-film-readings.json`).

## The turf left as it is (2026-12-26, tests only)

**No change to the engine.** Three other turfs were tried and each loses more than it gains. The refit below was first
written up as engine 0.68.0 and withdrawn after its review.

**What prompted it.** The bed is fitted to a free ball dropped straight down at 5 m/s that comes back at half its speed
after sinking 7.2 mm (Gugan 4 §7.1 and Table 4(b), roll A4R). His ball was also moving forwards.

- **At 7.2 m/s along (wrong):** that is Table 4's speed after the ground had slowed the ball.
- **At 10 m/s along (right):** §7.1 puts the ball at "about 10 m/s" just after the strike, when it was going down at 5.
- **The bed 20% softer, its recovery kept:** chosen because A4R, played in full, then sinks and rises as filmed.

**Gugan's own rolls played in full** (`scripts/singleRolls.ts`, new; his U and face angle, the head coming down within
about 1° of his descent; the stance and the pendulum share of 0.3 are chosen). The model's ball leaves the face at about
10 m/s along and 4 m/s down in A4R, so the strike itself is close to what he describes.

| Turf | `bedModulus` (N/m³), `bedRecovery` (ms) | Depth (mm): A2R, A3R, A4R | Speed up (m/s): A2R, A3R, A4R |
|---|---|---|---|
| Gugan | | 4.0, 5.0, 7.2 | 1.52, 1.76, 2.48 |
| As it is | 248275000, 0.306 | 3.7, 5.2, 6.4 | 1.00, 1.70, 2.44 |
| Refitted at 7.2 m/s | 234728000, 0.387 | 3.7, 5.2, 6.4 | 0.92, 1.61, 2.30 |
| Refitted at 10 m/s | 222100000, 0.460 | 3.8, 5.2, 6.4 | 0.90, 1.54, 2.21 |
| 20% softer | 198620000, 0.306 | 4.1, 5.7, 7.0 | 1.00, 1.72, 2.48 |

- **The refits are wrong for the strokes they come from.** They suit the free ball better and the real rolls worse: every
  roll leaves the turf more slowly, and all were already slow. The same holds at pendulum share 0.1 (all three rolls), and
  for A2R at 0.6, where the other two are out of the stroke's reach.
- **They suit the croquet rolls a little better:** film cost 1.78 → 1.73 (7.2 m/s) and 1.69 (10 m/s). The 7.2 m/s refit
  also loses a clean soft stroke (176 of 180).
- **The softer turf turns Gugan's C10F into a mishit** (`impact-off-face`), and the card's objective goes from 5.01 to 7.67,
  pass, near, miss 135, 29, 25 → 132, 30, 27. Otherwise it is even: film cost 1.72, 177 of 180 soft strokes, no late hit,
  distances rising at every 0.02 step.

So the turf is not where the rolls' remaining misses come from. The single-ball rolls ask for a livelier turf and the
croquet rolls for a deader one, as the Series C record found. **Any later change to the bed must pass `singleRolls.ts`**,
not only `turfFit.ts`.

**Also tried: a timed press after the strike.** The hands press on for 24 ms with up to three times the push's force,
whether or not the face touches the ball, in place of the catch-up's share. The film cost is 1.70, but from some 35 settings
tried on the same nine strokes and with three chosen numbers. On the card, which it was not tuned on, it gained nothing
(objective 5.03 with the 7.2 m/s refit, against that refit's 5.02). Not adopted; its trial code is not kept.

## The half roll's swing: the top hand near still again (2026-12-26, engine 0.68.0)

The half roll goes back to its first ruling (2026-11-23, played like a drive with the top hand near still): pendulum
share 0.9 (was 0.1), its backswing for 3 m/s refitted to 0.426856 m (was 0.433945). The user saw both swings drawn over
Gugan's two filmed half rolls and chose this one. It replaces the ruling of 2026-12-13 that the arms swing as in the
full roll.

**A correction.** The sections above from 0.66.0 and 0.67.0 say the half roll's shallow descent stays because it is
played like a drive. The reverse is true: that ruling gave the steep descent, and the one of 2026-12-13 gave the
shallow one.

**The head after contact.** The lower front corner's height (mm) and the head's slope, at the film's head speed:

| | C3H, 20 ms | C3H, 40 ms | C10H, 20 ms | C10H, 40 ms |
|---|---|---|---|---|
| Share 0.1 | 44.5, 25.9° | 50.6, 26.8° | 55.3, 29.3° | 70.2, 30.9° |
| Share 0.9 | 33.2, 22.7° | 29.5, 21.7° | 32.8, 24.1° | 26.7, 21.9° |

At 0.1 the head climbs away from the ball. At 0.9 it stays low, as the filmed head does: laid over the film, C3H's
outline sits on the filmed head to 40 ms, while C10H's is close in height and slope but about 1 cm behind by 40 ms.

**Results**

- **Card `2026-12-26-half-roll-lower`:** objective 5.01 → 5.15; pass, near, miss 135, 29, 25 → 132, 30, 27. Only the
  half rolls and, slightly, the soft C1F move.
- **Film cost** (nine rolls): 1.78 → 1.76. The croqueted ball is less slow at launch: C3H 8% → 4%, C10H 13% → 8%.
- **Worse by a band:** the striker's ball's spin Ω₁ in C3H (119% of rolling against 92) and C10H (120% against 94),
  C3H's v₂/U (0.989 against 0.944) and C10H's L₁ (10.0 m against 7.83).
- **The striker's ball hops too high:** at 20 ms it is 4.9 mm up in C3H (film 1.6) and 11.5 mm in C10H (film 6.5).
- **Playability** (with the fixes below): 179 of 180 soft strokes clean (was 177; the half roll's two at full brake now
  play), and no late hit (`late-hit/2026-12-26-half-roll-lower.txt`). Ratios lie between 1.80 and 2.04 from power 0.2
  to 1. From power 0.3 to 1.5 in steps of 0.02 the distance never falls.

**What two independent reviews found, and what was done**

- **A soft half roll drew the mallet back** (power 0.3: 154 mm back by 600 ms, the lean 24° → 37°). The hands slow to
  the striker's ball's pace 1 ms after it starts to leave the face, when the squeezed ball has not yet gained its pace;
  at 0.9 the hands then all but stopped, and pulled the head back. They now read the ball's pace again at each
  confirmed parting and follow at 0.85 of it (`followBall`), as hands that are catching up already did. A check keeps
  its own brake.
- **That alone made the face ride the ball at some powers** (half roll, 20° split, power 0.6: 2.22 m against 1.22 at
  0.55 and 1.49 at 0.65). A graze 12 ms after the strike brought back the hands' whole press, 100 N. Now, unless they
  are catching up, they press no more once the balls are apart and the face has left the ball (`letGo`).
- **After both,** over 518 soft half, full and pass rolls (leans to 42°, splits to 45°, drive −0.9 to the text book's)
  there is no fault and no second hit. The half roll's head never goes back by more than 5 mm from power 0.1 up at its
  own lean and above. Full and pass rolls no longer draw back by as much either (up to 16 mm before). Still drawn back:
  half rolls leaned 20° or less, up to power 0.1 at 20° and 0.3 at 10°, and tiny ones below 0.1.
- **Leans past about 25° rejected a band of ordinary powers** (30°: 1.0 to 1.3). The power's top was found with the
  hands of another backswing than the one played. It is now found with its own, and every lean from 0 to 45° has a
  swing at every power.
- **Long pushes in soft half rolls** (0.2 m at power 0.2 to 0.3) ran for so long that they used up the memory. They end
  now, though a push of 0.2 m or more at such powers is still no stroke anyone would play: the head stays on the ball
  for 0.3 to 2 s and may drop back.
- **Left as it is:** a push length of 0 double-hits up to power 0.4, since the brake for soft shots works through the
  push. From 5 mm up the strokes are clean.
- **A cost: less top speed.** The arms no longer add theirs, so the planned speed at full power falls from 12.9 to 8.6
  m/s and the striker's ball's longest half roll from 18.1 to 11.3 m. C10H's 6.5 m/s stays within reach.

**Still open: the overspin.** The film's striker's ball sinks about 1 mm deeper and stays down longer than the model's.
No turf setting tried so far gives that without spoiling other strokes. Less grip on the turf (0.3) cures the spin (C3H
1.30 m/s against the film's 1.32) but lies below Hall's measured 0.48.

## The turf's grip damped harder, and the turf then left alone (2026-12-26, engine 0.69.0)

The turf's sideways damping under a pressed ball is three times what the convention gave (`bedGripDamping` 3; it was in
effect 1: the damping downwards times the root of the stiffness ratio, an assumption with no source). Nothing else about
the turf moves. It was chosen on Gugan's nine filmed rolls and checked on his three single-ball rolls, which played no
part in the choice.

**What was tried** (film cost over the nine rolls; 1.75 before)

| Change | Film cost |
|---|---|
| Sideways damping ×2, 3, 4, 6, 10, 20 | 1.66, **1.64**, 1.64, 1.66, 1.71, 1.78 |
| Sideways damping ×0.3 | 1.72, but the single-ball rolls worsen |
| Sideways stiffness ×0.25, 0.5, 2 | 2.04, 1.72, 1.84; the softer ones worsen the single-ball rolls |
| Damping ×6 with stiffness ×0.25, 0.5 | 1.62, 1.64 |
| A grip that relaxes | 1.75 |
| Faster unloading ×1.25, 1.5, 2, 4, without limit | 1.79, 1.83, 1.90, 1.96, 2.03 |

The best is broad, from 2 to 6, so 3 is not finely tuned. The damping with a softer spring gains 0.02 at best, for a
second chosen number: not taken.

**Single-ball rolls** (`singleRolls.ts`; model, with Gugan's in brackets)

| | Along, before | Along, now | Spin, before | Spin, now |
|---|---|---|---|---|
| A2R | 3.00 | 3.06 (3.12) | 3.95 | 3.74 (3.6) |
| A3R | 4.44 | 4.65 (4.64) | 6.31 | 5.77 (5.2) |
| A4R | 6.91 | 7.21 (7.2) | 9.41 | 8.65 (7.26) |

**Results**

- **Card `2026-12-26-turf-grip`:** objective 5.15 → 5.02; pass, near, miss 132, 30, 27 → 134, 28, 27.
- **Better by a band or more:** C10H's Ω₁ (120% of rolling → 112%), C25F's Ω₁ (78% → 83%), and w₁/U in C3H, C3F and
  C25F.
- **Worse by a band:** C10F's Ω₁ (pass → near, 103%), C25P's w₁/U (near → miss, z −2.19) and its striker's ball's
  distance (20.9 → 20.6 m, pass → near).
- **The striker's ball's hop** at 20 ms is 3.9 mm off the film (rms over the nine rolls), was 5.0.
- **Playability:** no late hit (`late-hit/2026-12-26-turf-grip.txt`), and every soft stroke clean but the 1 cm pass roll
  at half brake, which need not work (user, 2026-12-25). Over the 518 soft rolls of the section above, no fault, and the
  same draw-back as before in very upright soft half rolls. Distances never fall from power 0.2 to 1.5. The text books'
  ratios move little: half roll 1.86 → 1.94, full roll 1.00 → 1.01, pass roll 0.93 → 0.94.

**The turf is now fixed (user's ruling, 2026-12-26).** The drive, stop shot and rolls are the bread and butter: the turf is
calibrated so that they work, and later shots are added on top of it. A lawn's speed may still vary. A later shot may
show the turf to be wrong, but it then changes only on measured evidence, and every one of these shots is checked again.

**Still open: C3H's overspin.** The film has its striker's ball at 89% of rolling, the model at 121% (was 119%).
No turf setting tried cures it without spoiling other strokes.

## Rushes and roquets (2026-12-26, engine 0.71.0)

Free ball–ball collisions checked against four measured sets: `../compare/2026-12-26-rushes.md`. Friction 0.16 and
restitution 0.72 stand, the friction now supported by measured ramps. Corrected: a ball driven down into the turf by a
collision now lands on the turf's bed and hops, where it was held on rigid turf. The turf itself is unchanged.
