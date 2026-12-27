# Topspin off the mallet: evidence and design

**Goal.** A single ball met further forward in the stance, with the head carrying on up its arc and the shaft no
different, should leave with more topspin (the user's account, 2026-12-27). It should help at hoops, on rushes and in
holding a line.

**Status.** Built as a named shot, "single ball with top" (`src/lab/topspin.ts`), on engine 0.73.0, which is unchanged.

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
- **The means to do it was there, unused.** Give the arms part of the swing (`pendulumShare` below 1, as the rolls have)
  and the hands follow an arc that is lowest at the feet. The shaft stays upright and the path tilts with the feet.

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

The user's account is that a hard ball without top "will stun in the hoop and stop dead unless it is dead centre", with
"some leeway on dead centre". The model does the same. Distances past the hoop at rest, at 9 m/s:

| Off centre | 0 mm | 4 mm | 8 mm | 10 mm | 12 mm | 14 mm | 16 mm |
|---|---|---|---|---|---|---|---|
| Usual ball, clearance 0.8 mm | 24.4 m | 16.9 m | 11.3 m | 5.6 m | 0.2 m | stops in the hoop | bounces back |
| Usual ball, clearance 3.2 mm | 24.4 m | 20.7 m | 14.4 m | 11.6 m | 4.9 m | 0.6 m | stops in the hoop |
| Fully rolling, clearance 0.8 mm | 26.6 m | 26.6 m | 20.4 m | 16.7 m | 8.7 m | stops in the hoop | stops in the hoop |

From 2 m, 12 mm is an aim a third of a degree out. A rolling ball carries on much further from the same aim, but runs
the hoop from little wider. The turf does most of the spinning within 2 m, so the mallet's share changes little here.
How much leeway a hard ball really has is not measured: the hoop tests were all played at about 3.75 m/s.

## 4. The shot

The user, asked whether the arms swing with the mallet: "It's like a drive but I continue the stroke by letting my arms
swing up through the contact with the ball."

So the shot is the usual single ball's, the shaft upright, with these differences. The numbers are assumptions, for the
user or a source to correct; none was fitted to the spin.

| Setting | Usual | With top | Why |
|---|---|---|---|
| Carried by the hands | 0% | 30% | Arms and mallet swing about the shoulder as one: the hands go at about 0.4 of the head's pace |
| Hands' arc | 1.5 m, unread | 0.6 m | Shoulder to hands, the arms nearly straight. New setting, `SwingMake.handArc` |
| Feet | under the hands | 20 cm further back | "A little further back" |
| Ball met | face's centre | 10 mm below it | The mallet held higher: a head still rising at the ball was lower before it |

Held at the usual height the shot scuffs the lawn before the ball. It then shows 18% of rolling, but part of that is the
scuff, the ball leaves about a sixth slower, and a hard one digs in.

| Feet back, mallet 10 mm higher | Roll off the mallet, ball at 3.5 m/s | At 10 m/s |
|---|---|---|
| Usual single ball | 9% | 8% |
| Arms swinging, feet as usual | 5% | 3% |
| 10 cm | 9% | 8% |
| 15 cm | 11% | 11% |
| 20 cm (the shot) | 14% | 14% |

Swinging arms flatten the head's arc, so the first 10 cm only win back what the usual stroke has.

The user on the 20 cm: it "sounds feasible", but it varies, and "too far forward risks a weaker contact". The model's
ball does the same: at one strength it leaves at 3.58 m/s from 20 cm, 3.53 from 25 cm and 3.48 from 30 cm, lifting more
and with no more top. The feet's slider covers the variation.

## 5. What it is worth

At the same pace off the mallet, on a 10 s lawn:

| Ball | | Roll at 0.5 m | 1 m | 2 m | Rush from 0.61 m: striker's ball follows | Rushed ball goes |
|---|---|---|---|---|---|---|
| 3.5 m/s | usual | 92% | 100% | 100% | 0.61 m | 1.84 m |
| | with top | 100% | 100% | 100% | 0.65 m | 1.84 m |
| 6 m/s | usual | 31% | 72% | 100% | 0.82 m | 8.43 m |
| | with top | 31% | 62% | 100% | 1.00 m | 8.59 m |
| 8.5 m/s | usual | 8% | 29% | 76% | 1.41 m | 16.77 m |
| | with top | 14% | 31% | 60% | 1.87 m | 17.79 m |

The ball with top leaves rising a little more, so a hard one skims further before the lawn grips it, and further on it
can be rolling less than the usual one. The effect is right in kind and small.

## 6. Open

- **Hard balls at a hoop:** the leeway either side of dead centre (§3) has no measurement to check it, for no hoop test
  was played that hard.
- **The feet's slider** still leans the mallet, as it meets the same swing earlier or later (set-up chain design §3). From
  this shot, feet further back lean it back, and the top stays at 14%.
- **Reaching this shot from the others** by the controls needed wider spans: the feet 45 cm either way and the lean 20°
  ahead of the hands' usual. The shot's feet go with its hold, and fade to a roll's as the bottom hand goes down.
