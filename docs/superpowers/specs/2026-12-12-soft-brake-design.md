# The soft-shot brake and the soft press (design, 2026-12-12)

Status: adopted, engine 0.53.0, run autonomously on working assumptions (user, 2026-12-12). Branch `soft-brake`, on
`hands-after-strike` (engine 0.52.0, card `2026-12-12-hands-after-strike`).

## 1. The question

After the hands after the strike design, the soft sweep (`scripts/softSweep.ts`) had one fault left, but distances
that did not rise with power: the full roll at p 0.05 ran 0.91 m against p 0.1's 0.12. Its head meets the ball at
0.17 m/s, then the hands press at the full F_push (92 N) for about 60 ms and carry the ball to 0.89 m/s: the gap
register's "the press does not scale" (the soft rolls, 2026-12-07).

Scaling the press as the reach scales (with the contact speed below REACH_REF_SPEED, 3 m/s) exposed a second defect:
the half roll at p 0.05 ran 0.81 m (was 0.13). Its ball will stop within the head's finish, so the finish's re-time
has no pace that never catches it and takes its floor, half the ball's pace at the push's end; the head crawls on at
0.13 m/s for seconds, its projected catch of the stopped ball holds the impact open to 3.3 s, and inside the impact the
ball barely slows, so it rolls 0.8 m. That scaling also cost C1F, Gugan's gentlest filmed roll (U 1.2 m/s): w₁/U 0.672
→ 0.621 against his 0.667, three rows pass → near.

## 2. The change

- **The soft-shot brake** (`retimeFinish`'s finish stage, `stopShort`, `brakedAt`): where the face, travelling its
  finish, would come within BRAKE_MARGIN of the back of the striker's ball at rest (projected ahead by phase 2), the
  finish's clock eases from the rate it runs at to rest, so the head stops short of the ball. A braked finish ends once
  stopped and at rest with the hands (`finished`). The user's account (2026-11-20): very soft shots are braked against
  a double hit.
- **The soft press** (`buildContact`'s drive, PRESS_REF_SPEED): a roll's press, F_push, is held in full down to
  1.2 m/s, C1F's U, the slowest roll Gugan filmed, where the mallet's second contact drives the ball on ("almost
  immediately accelerated by the second contact with the mallet", Gugan 4 §10.2); below it, where nothing is filmed, it
  scales in proportion to the contact speed.

## 3. Assumptions

- **B1.** BRAKE_MARGIN 10 mm between the face and the ball at rest; the face read as the head's centre plus half its
  length along aim.
- **B2.** The brake eases the clock's rate to rest over twice the plan time to the stopping point divided by the rate
  it starts from (the minimum-jerk ramp advances the plan half that rate over the ease).
- **B3.** PRESS_REF_SPEED 1.2 m/s, linear below. Not fitted: it is the slowest filmed roll's U; 3 m/s, the reach's
  reference, contradicted C1F (§1).

## 4. Results (engine 0.53.0)

**The soft sweep** (`docs/superpowers/probes/hands-after-strike/2026-12-12-sweep-soft-brake.txt`, against
`2026-12-12-sweep-after.txt`): one play not clean, as before (the pass roll at drive −0.5, p 0.125). At each type's
own drive the distances now rise with power:

| Type | p 0.05 | 0.1 | 0.125 | 0.15 | 0.175 | 0.2 | Was at p 0.05 |
|---|---|---|---|---|---|---|---|
| Full roll | 0.03 | 0.07 | 0.11 | 0.15 | 0.20 | 0.24 m | 0.91 m |
| Pass roll | 0.03 | 0.07 | 0.10 | 0.14 | 0.19 | 0.24 m | 0.05 m |
| Half roll | 0.12 | 0.28 | 0.34 | 0.40 | 0.47 | 0.56 m | 0.13 m |

The soft full roll's ratio holds at 0.99–1.01 (was 1.00–1.29, jumping); the soft pass roll's is 1.00–1.08 (was
0.99–1.10).

**Card** `2026-12-12-soft-brake` against `2026-12-12-hands-after-strike`, now the guard's baseline: identical in class
and within 0.1 z on every row; objective 6.52, pass 129, near 29, miss 31.

**Still open.** The pass roll at drive −0.5, p 0.125 (29.1.6.1); the soft pass roll does not pass (ratio above 1
below p 0.3); C1F's Ω₁.
