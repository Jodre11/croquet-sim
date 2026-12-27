# Topspin off the mallet: evidence and design

**Goal.** A single ball met further forward in the stance, with the head carrying on up its arc and the shaft no
different, should leave with more topspin (the user's account, 2026-12-27). It should help at hoops, on rushes and in
holding a line.

**Status.** Evidence gathered on engine 0.73.0; nothing built.

## 1. What is measured

Gugan's analysis of the Croquet Association's high-speed film (https://oxfordcroquet.org/tech/gugan4/, Tables 2 and 3,
eq. B5) gives the roll a mallet puts on a single ball: 9, 12 and 10% of rolling on three drives of 3.3 to 8.5 m/s, 33%
on one very soft drive, and −3 to 3% on stop shots. He explains it by the face rubbing up the ball: the roll is
(5/7)·(U/v)·sin(face angle − path angle), whatever the friction, U being the head's speed and v the ball's.

No film found compares a ball forward in the stance with one in its usual place. Coaches disagree about it.

## 2. What the model does

| Single ball, shaft | Roll off the mallet | Roll 1 m on | Roll 2 m on |
|---|---|---|---|
| Upright, ball leaving at about 3.5 m/s | 9% | 100% | 100% |
| Upright, about 7.6 m/s | 8% | 39% | 95% |
| Leaning 11° forward, about 6 m/s | 55% | 55% | 100% |

- **The usual stroke is right:** 8 to 9%, against the film's 9 to 12%.
- **The feet do nothing.** `stroke.feet` leaves every figure of a single-ball stroke unchanged, from 5 to 25 cm back.
  A single ball is played as a pure pendulum about still hands, so the head's path is always square to the shaft. The
  viewer turns feet moved back into a shaft leaning back.
- **The means to do it is there, unused.** Give the arms part of the swing (`pendulumShare` below 1, as the rolls have)
  and the hands follow an arc that is lowest at the feet. The shaft stays upright and the path tilts with the feet:

| Upright shaft, ball leaving at about 7.6 m/s | Ball over the feet | 20 cm ahead | 40 cm | 60 cm |
|---|---|---|---|---|
| Arms make 30% of the swing | 1% | 4% | 8% | 12% |
| Arms make 60% | 1% | 1% | 7% | 18% |

These are rolls off the mallet, with the engine's 1.5 m arc for the hands. So the stance does set the topspin once the
arms swing, as the user describes, but modestly. How much of a real single-ball swing the arms make is not sourced.

## 3. What that would do at a hoop from 2 m

Balls sent straight at hoop 1 from 2 m, 1 mm between aims, clearance 0.8 mm:

| Ball | Roll at first | Roll on arrival | Runs up to |
|---|---|---|---|
| 6 m/s | 0 or 9% | 100% | 11 mm |
| | 25% | 100% | 10 mm |
| | 100% | 100% | 10 mm |
| 9 m/s | 0% | 35% | 12 mm |
| | 9% | 49% | 12 mm |
| | 25% | 55% | 13 mm |
| | 100% | 100% | 13 mm |

So more spin off the mallet cannot by itself give the user's outcome, a hard ball without top stopping dead unless dead
centre. The turf does most of the spinning within 2 m, and a hard ball runs this hoop from 12 mm off whatever its spin.
The hoop tests that set the ground were all played at one gentle speed, about 3.75 m/s, so nothing measured checks the
hoop against a hard ball.

## 4. Design

1. **Give the single-ball swing its arms,** so that the feet set the topspin. The share is the user's or a source's to
   give, never fitted to the outcome. The shaft keeps its lean, and the spin comes from the face's rub alone.
2. **Check** that the usual stance still gives Gugan's 9 to 12%, and that the roll follows his formula as the feet move.
3. **Hard balls at a hoop** are a separate question, for want of a measurement.
