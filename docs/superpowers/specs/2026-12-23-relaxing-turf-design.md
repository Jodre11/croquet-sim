# Relaxing turf design (trial)

2026-12-23. Status: a trial on the branch `relaxing-turf`. Not adopted until the user has seen the before-and-after
figures. Evidence: `docs/superpowers/probes/compare/2026-12-23-series-c.md`, "Turf or face".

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
