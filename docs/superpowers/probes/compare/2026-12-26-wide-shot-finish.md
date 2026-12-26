# Series C: how far the mallet follows through (2026-12-26)

The close-ups end too soon to show the finish. The wide shots before them show all of it, and carry the strike's sound,
which times them. Eleven strokes were read by eye on enlarged crops.

**Method.** Scale from two touching balls' spacing: 6.6 to 6.8 mm per pixel along the line, 5.2 mm upright. Contact is
timed by the strike's sound, which lags the picture by about 70 to 100 ms. Each reading is good to about 2 to 3 cm.
Where a stroke is shown twice, it is the same footage. One player, one mallet.

## Furthest advance of the face

Face centre past the striker's ball's starting centre (cm).

| Stroke | Film | Engine 0.69.0 | Engine 0.70.0 |
|---|---|---|---|
| C3D | 18, ~16 up, ~25° toe-up | 37, 26 up, 30° | unchanged |
| C3S | −1 | −2 | unchanged |
| C3H | 24 | 19 | unchanged |
| C10H | 41 | 38 | unchanged |
| C1F | 1 to 3 (ball's start not seen) | 14 | not replayed |
| C3F | 6, stays low, lean kept | 48 | 12 |
| C10F | 20, drifting to 27 | 99 | 29 |
| C25F | 38, ~16 up | 121 | 41 |
| C3P | 8, drifting to 11 | 69 | 16 |
| C10P | 26 to 28 | 110 | 22 |
| C25P | 51, ~35 up, ~40° toe-up | 137, 1 m up, 104° | 44 |

In the film the full and pass rolls' mallet comes to rest about 0.15 s after contact whatever the power, the half
roll's after about 0.25 s and the drive's after about 0.3 s. The player then holds it or lifts it slowly.

## What was changed (engine 0.70.0)

Once the impact is over, the hands bring the full and pass rolls' mallet to rest 0.2 s after contact (`SETTLE`,
`settleHands`). Settling times of 0.12, 0.15, 0.18, 0.21 and 0.25 s left 11.3, 8.0, 6.2, 5.8 and 7.8 cm (rms over the six
strokes C3F to C25P). The stroke then ends once the mallet is still, or 0.4 s later (`SETTLE_HOLD`). The viewer's
follow-through still lengthens the finish. A soft stroke that is already braked short of its ball keeps that brake.

As they stop it the hands lift the mallet, by the socket's pace times 0.025 s (`SETTLE_LIFT`). That puts C25F's face
15 cm up (about 16 on film) and C25P's 19 (about 35), and leaves C3F's at 8. Without it a low, leaning head dug into the
turf as it stopped. Practice counts that as a miss and replays the stroke, so with a loosely held bottom hand the balls
changed (found in review).

**Balls.** The impact is over by then, so on the open lawn the balls keep their results. Over 143 strokes (full, pass and
half rolls, powers 0.1 to 1.8, splits 0° and 45°, leans 28° to 45°) all but one match 0.69.0, a full roll at 45° lean
that both engines class as unpractised, and no late hit is added. Over 112 more that vary feet, reach, window, grip and
hold, one pass roll changes, by 2 cm in 9 m: in 0.69.0 its own finish dug in and was replayed.

**With a hoop or peg close ahead** a striker's ball can come back to where the mallet was. The stroke has ended by then
and the model has no mallet for it to meet, so it runs on through. 0.69.0 had the same limit, later and further on. The
player would have taken the mallet away. A ball that comes back before the finish still meets it, so such a ball's
result can differ from 0.69.0's.

## Still different

- **The hard rolls' heads keep their lean.** In C25F and C25P the film's head levels as it stops, and in C25P swings
  about 40° toe-up.
- **The drive runs about twice as far as C3D.** One stroke only, so it is not fitted.
