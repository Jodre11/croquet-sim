# Impact drag design (2026-12-12, engine 0.56.0)

The impact, the span while the mallet can still touch a ball, moved the balls on the bed without the lawn's rolling
resistance; only free rolling, after the handover, slowed them. A hard shot's impact lasts milliseconds and the
omission did not matter. A soft shot's impact can stay open for a quarter of a second, and its striker's ball ran on
at its departure's pace. The soft brakes of engines 0.53.0 and 0.54.0 stopped the double hits this would have caused,
partly by leaning on it (gap register: "The impact's ball rolls without the lawn's resistance").

## §1 The rolling couple

Each impact ball carries its lawn's rolling law (`ImpactBall.rolling`, from `rollingLawOf` at the ball's spot). While
the bed bears it, a couple about the horizontal axis across its travel slows it at phase 2's rate a(u) for its
horizontal speed u:

M = a·(I + m·R²)/R = (7/5)·m·R·a,

scaled by the bed's share of the ball's weight (at most 1) and capped so that one step never reverses it. Isolated
set-ups without a lawn carry no law and no couple.

## §2 What it exposed

With the couple in place, the soft rolls' heads caught their slowing balls after the parting (29.1.6.1 in 12 of 180
sweep plays: full and pass rolls, p 0.05–0.225). The plan's head sat 3–4 mm inside the ball's projected way while the
real head lagged it by about 8 mm and closed on it. The brakes read only the ball's projected rest (the soft brake
design's `stopShort`), and a brake that waits for a gap to open in the plan never fires when the plan is already at the
ball.

## §3 The late brake

From the restart on, every BRAKE_LOOK (2 ms), while the face is off the striker's ball and the balls have parted, the
late brake (`brakeLate`) reads the striker's ball along its projected way (`strikerAhead`: `setup.project` sampled
every 5 ms and interpolated) and finds the plan's first catch (`firstCatch`) within BRAKE_MARGIN of it. Where braking at
the next look over BRAKE_EASE would no longer stop the plan short, its clock eases to rest where the catch would be.

- A plan already at the ball where the look starts is a catch at once only when the real face is apart, beyond the
  judge's merge separation (MERGE_SEPARATION, 2 mm; 29.2.5): a closer face is still pushing. Otherwise only a gap that
  opens in the plan and closes again is a catch.
- It is a catch at once only while the real head is gaining on the ball: a ball still running away from a lagging head
  is not caught by it, and braking the canonical pass roll there left its follow-through running to the cap.
- The late brake reads soft heads only, below SOFT_BRAKE_SPEED, 1.2 m/s along the aim, the soft press's reference speed
  (assumption D1). A harder head follows through: stopping C25F's from about 4 m/s over BRAKE_EASE reached the grip's
  limit, and a braked drive's free pendulum never settled about the stopped hands (`follow-cap`).
- The stop takes BRAKE_EASE at the least.
- A check no longer takes the departure-stage brake against its ball's rest (soft brake design §5, B4): the late brake
  reads it through the push instead.

## Results

- **Sweep:** 179 of 180 plays clean (main: 180). The one late hit is the softest full roll, drive −0.5 at p 0.05,
  whose ball runs 1 cm: the brake fires, but the plan is already inside the ball's rest, a finish clock cannot take it
  back, and the lagging head settles onto it (open item). Soft distances run a little shorter, as the drag says (the full roll at
  drive 1.0: p 0.9, 3.41 m, was 3.48; p 0.15, 0.12 m, was 0.15).
- **Card:** the objective is unchanged at 6.52. C1F's L1 is 0.954 m (was 1.00), z −1.06 (was −0.86); pass 127, near 31,
  miss 31 (was 129, 29, 31). Record `2026-12-12-impact-drag`; it becomes the guard's baseline.
- **Trials on the way, not adopted:**
  - the brake reading only the plan's gap: the 12 late hits stayed;
  - no margin on the catch: grip-limit faults from late, hard stops;
  - an immediate stop at every look: the push was cut, the w1/U figures fell by about 0.04 and C10H and C25F were no
    longer clean (objective 10.17).

## §4 The ease back

At the softest paces the real head lags its plan by several millimetres, so when the face parts the plan is already
inside where the ball will lie: a clock stopping the plan there leaves the head settling onto the ball (drive −0.5 at
p 0.05, the sweep's last late hit). Where the late brake's catch is immediate (§3), the clock now eases back
(`FinishClock.to`): from its reading and rate, by the quintic with no acceleration at either end, to the latest plan
time at which the head stands BACK_MARGIN (5 mm) short of the ball as it will lie after BACK_EASE (50 ms), looked for
up to BACK_SPAN (0.2 s of plan time) back (assumptions D4, D5). The hands stop and draw the head back from the ball,
as a player holding a soft roll back from a double hit does. A clock that runs back is not monotone, so its inverse
takes the first crossing.

On drive −0.5 at p 0.05 the head draws back about 5 mm, at 0.23 m/s at most, and the play is clean. Sweep: 180 of
180 clean; elsewhere only full roll drive −0.5 at p 0.2 moves (ratio 1.208, was 1.209). Card: unchanged (engine 0.57.0).

## Assumptions

- **D1:** SOFT_BRAKE_SPEED = 1.2 m/s, shared with the soft press.
- **D2:** the projected way is read every 5 ms and interpolated.
- **D3:** BRAKE_LOOK = 2 ms and BRAKE_EASE = 20 ms are unchanged from the trial.
- **D4:** BACK_MARGIN = 5 mm and BACK_EASE = 50 ms: over BRAKE_EASE to BRAKE_MARGIN the hands yanked the head back
  12 mm at 1 m/s.
- **D5:** BACK_SPAN = 0.2 s of plan time.
