# Relaxing turf design

2026-12-23. Status: adopted at engine 0.61.0 with φ 0.5 and T 2 ms, on the user's word (§8). "Today" below is the
turf before it. Evidence: `docs/superpowers/probes/compare/2026-12-23-series-c.md`, "Turf or face".

## 1. Goal

Today's turf returns a pressed ball the same way however long it is held down. The film asks for a lively turf under a
single-ball roll, which is struck for about 1 ms, and a dead one under a croquet roll, which is pressed for longer. The
turf should give back less the longer the ball is pressed into it, from one law and one set of constants for every shot.

## 2. The law

Each cell of the bed (`turfBed.ts`) is today a spring and a damper: pressure k·(w + τ·w′). The change splits the spring.
A share φ of it relaxes over a time T; the rest is permanent:

- pressure = k·((1 − φ)·w + m + τ·w′), with m′ = φ·w′ − m/T
- k is the stiffness under a quick press and (1 − φ)·k the stiffness at rest.

Everything else about a cell stands: when it is held, when it lets go, and its push along the sphere's inward normal.
With φ = 0 the arithmetic is today's, bit for bit.

- **Held cell:** m is advanced exactly over a step in which w moves at a steady rate.
- **Released cell:** its pressure is zero, so w and m recover together as a linear pair, advanced by the pair's exact
  matrix exponential.
- **At rest:** a ball starts the impact on a relaxed bed, m = 0. The resting depth, and the energy of a slow press, use
  the stiffness at rest.
- **Still bouncing?** The test for a ball that has stopped bouncing also counts the energy held in the relaxing springs.

## 3. Constants

φ and T are new entries in `reference/contact.json`. For any φ and T, k and τ are solved as `scripts/turfFit.ts` solves
them now: a free ball at 5 m/s leaves at half its speed after 7.2 mm (Gugan's A4R). So two constants are chosen from the
rolls and two stay fixed by the single-ball roll.

## 4. What the trial must show

Run with the filmed head on the seven rolls, then every shot as the model plays it:

- single-ball rolls A2R, A3R and A4R: depth and rising speed no worse than today's turf;
- filmed croquet rolls: the ball's height at 20 ms and its depth nearer the film's;
- scorecard: no family worse without a stated reason, and every clean stroke still clean;
- the coaches' pass roll still passes;
- a ball dropped from low heights bounces plausibly, and a ball at rest stays at rest;
- drives, stops and lone balls travel as before, or the change is shown.

## 5. Assumptions

- **The turf under the mallet head keeps today's law and constants,** in entries of its own. The head yields and ploughs
  the turf, was checked separately, and no film figure asks it to change.
- The turf's friction, yield and root mat are unchanged.
- One lawn: the filmed court. Other courts vary (Gugan's drop tests at Bristol returned 0.15).

## 6. The follow-through that crawled

After a very soft roll the finish's clock is slowed to the striker's ball's pace. Where the ball has all but stopped,
the rate came out near 0.003, and a finish of a few tenths of a second ran for 17 s of model time until the run was out
of memory (C1F with the filmed head, φ 0.8, T 2 ms). The weakness is older than this turf. A finish slower than 0.02 of
its plan now comes to rest instead.

## 7. Trial results (2026-12-23)

Measured before adoption. Turfs tried, k and τ solved for each as §3 says:

| φ | T (ms) | k (N/m³) | τ (ms) | Landings from 5, 10, 30 cm |
|---|---|---|---|---|
| 0 (today) | – | 1.625e8 | 0.755 | 7, 7, 8 |
| 0.5 | 2 | 2.483e8 | 0.306 | 4, 4, 5 |
| 0.65 | 2 | 2.880e8 | 0.194 | 3, 4, 4 |
| 0.8 | 5 | 2.340e8 | 0.343 | 3, 4, 4 |

**Against the film,** the 15 strokes of Series C as the app plays them, root mean square miss:

| Turf | Rolls: height at 20 ms (mm) | Rolls: depth (mm) | Rolls: w₁ | Rolls: v₂ | Drives and stops: height (mm) |
|---|---|---|---|---|---|
| today | 4.27 | 0.99 | 15% | 9% | 1.41 |
| 0.5, 2 ms | 3.22 | 1.02 | 13% | 9% | 1.43 |
| 0.65, 2 ms | 2.53 | 1.06 | 13% | 9% | 1.43 |
| 0.8, 5 ms | 3.28 | 0.97 | 13% | 11% | 1.51 |

The rolls' striker's ball's spin misses by a little more (14 points today, 18 at 0.5).

**The scorecard** (today: objective 6.55; pass 133, near 28, miss 28):

- **0.5, 2 ms:** 6.71; 127, 32, 30. Every stroke that was clean stays clean. The coaches' pass roll does not pass
  (1.05).
- **0.65, 2 ms:** 18.4; 123, 36, 30. C10P's ball runs 21.1 m against Gugan's 10.3. Rejected.

**Every shot type at three powers,** 0.5 and 2 ms against today: lone balls, drives and stops travel within 1.5%. The
rolls' striker's ball travels up to 7% less, and rises less.

**Soft sweep,** five types at 0.5 and 2 ms: 177 of 180 clean. The three that are not are the same as
before.

**The pass roll,** ratio on the 10 s lawn by power (1 is its default; below 1 passes):

| Turf and lean | 0.3 | 0.6 | 0.8 | 0.9 | 1 | 1.1 | 1.2 | 1.3 | 1.6 |
|---|---|---|---|---|---|---|---|---|---|
| today, 36° | 1.01 | 0.93 | 0.93 | 0.94 | 0.95 | 0.97 | 0.86 | 0.69 | 0.65 |
| 0.5, 2 ms, 36° | 1.01 | 0.95 | 1.01 | 1.03 | 1.05 | 1.06 | 0.92 | 0.65 | 0.65 |
| 0.5, 2 ms, 40° | – | – | 0.92 | 0.95 | 0.96 | 0.97 | 1.08 | – | – |

Its drive (0.5 to 1) and window (0.03 to 0.06 s) leave the ratio at 1.04 or 1.05.

**The turf under the mallet head** (§5's assumption, tested): with the balls on 0.5 and 2 ms, the head was given the
same turf's stiffness for a quick press (2.483e8 N/m³) and then at rest (1.242e8), both with τ 0.306 ms. These bracket a
relaxing head turf; the head's own law was not made to relax.

- The scorecard's shot figures are identical in both.
- So are the AC stop's ratio and distances with jabs of 0, 5, 8 and 12 mm at three powers (to 3 decimals). At 12 mm the
  striker's ball's velocity is the same to the bit: the head first yields the turf at 12.5 to 13.4 ms, once the ball has
  gone.
- How deep the head digs does change: 3.31 mm in the impact today, 3.35 mm quick, 3.86 mm at rest. A stroke near the
  2 mm limit that calls the head too deep could be judged differently.
- Not tested: a mallet that meets the turf before the ball. The model already calls that a fault.

## 8. Decision

Adopted: φ 0.5 and T 2 ms, the best tried that brings no late hit (user, 2026-12-23: "Yes, switch"). The pass roll
keeps its 36° lean and falls just short of passing at its default power. The turf under the mallet head stays as it was. No turf
tried solves the striker's ball's extra speed and spin, or the croqueted ball's backspin.
