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
"some leeway on dead centre". (An exaggeration, they said on 2027-01-01: see the moving hoop design, §8.) Distances past the hoop at rest, at 9 m/s:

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

## 6. The feet set the arms (2026-12-31)

The user: "Putting the feet back kind of implies that you're going to swing through the ball. Otherwise, why would you?"
And: "I think, as the player puts more into a drive the hands naturally travel. If the player continues the arc of the
mallet, that travel is possibly extended"; "I set my feet back for top and focus on hitting the ball with the 'right'
weight. If I want spin I know 'soft' won't do much."

So a player chooses the feet and the weight, and the arms follow (`armsAt`). A single ball swung through takes §4's arms
from how far back the feet are: none at the usual place or ahead of it, all of §4's 30% and 10 mm at 20 cm, no more
beyond. A braked or jabbed stroke, one facing away and every croquet stroke are left as they were (later the same day
croquet strokes swung through took them too, but the rolls whose hands go through already: swing capture design §11). "Single ball with top"
is now the single ball with its feet 20 cm back, to the bit but for round-off.

**The hands' travel needs no rule of its own.** At one share of the backswing it grows with the strength:

| Backswing, arms 30% | Hands' travel to the ball | On after it | Roll off the mallet, usual | Feet 20 cm back |
|---|---|---|---|---|
| 0.1 of the most | 2.5 cm | 0.6 cm | 12.6% | 15.1% |
| 0.25 | 6 cm | 1.4 cm | 9.9% | 13.0% |
| 0.5 | 12.5 cm | 2.6 cm | 9.1% | 13.4% |
| all of it | 25 cm | 5 cm | 8.7% | 14.2% |
| all, at half effort | 25 cm | 15 cm | 8.4% | 14.0% |
| all, at full effort | 25 cm | 19 cm | 8.4% | 14.0% |

The top added is 2.5 points of a slow ball's roll and 5.5 of a fast one's, so soft does little, as the user says.

**By the square, an assumption.** At 10 cm the roll is the usual ball's whatever the arms' share, for there the tilt of
the hands' arc makes up just what the slower turn of the mallet loses. Nearer than that the arms only cost top. A share
that grows in step with the feet takes the roll from 8.7% to 7.9% at 6 cm back; by the square it is 8.4%.

| Feet back, all the backswing | Arms' share | Ball leaves at | Roll |
|---|---|---|---|
| 0 cm | 0% | 3.99 m/s | 8.7% |
| 6 cm | 2.7% | 3.97 | 8.4% |
| 10 cm | 7.5% | 3.93 | 8.6% |
| 15 cm | 17% | 3.86 | 10.3% |
| 20 cm | 30% | 3.72 | 14.2% |
| 25 cm | 30% | 3.74 | 17.6% |
| 30 cm | 30% | 2.09 | a mishit, off the flat of the face |

**Not yet done:**

- **The hands of the usual stroke stay still** however hard it is, so the first half of the user's account, that they
  travel in any hard drive, is not in it. Arms given a share with the feet as usual take the roll below the film's 9 to
  12% (6.7% at a tenth, 4.5% at 30%). With the ball 10 cm further forward it stays at 8.7% at any share, so the film
  cannot tell that stroke from the usual one. It would move the usual feet, and change every single-ball shot.
- **Strength is the backswing's, not the ball's.** With the feet 20 cm back the ball leaves 7% slower at a full
  backswing and 14% faster at full effort. "The right weight" wants a strength that means the ball's pace: the Swing
  stage's to settle.

## 7. How hard the hardest stroke is

The user, 2026-12-31: "I'm also concerned that our hardest available drive is not hard enough but I don't want to corrupt
the envelope." Then: "If I don't cast, and swing from planted I can hit the ball full length into the buffers and jump over
to the next lawn", and "I saw top players hit the ball hard enough to injure someone in the crowd sitting 6m or so behind
the buffer". Many new older players cannot hit that hard.

**The old top.** At strength 2 the mallet meets the ball at 8.87 m/s. That cap is a placeholder: the body's torque was
fitted to reach 9 m/s, 1.1 times the 8.18 m/s then read for the film's A4D (`reference/swing.json`, `effortTorque`).
Gugan's tables have A4D at 8.54 m/s and the single-ball roll A4R at 9.12 m/s, and say of neither that it was as hard as
the player could hit. No measured top speed has been found. A usual single ball crossed the 32 m of a 10 s lawn with
2.2 m/s left. The lawn is not to blame: that it slows a fast ball more is fitted to 36 filmed travels
(`2026-11-15-speed-dependent-lawn-design.md`).

**Past it.** Strength now goes on to 3 (`HARDEST`, `src/lab/play.ts`). From 2 to 3 two things rise evenly:

- **The backswing**, to a head 1 m up on the single ball, the shaft a little past level: "slightly over waist is possible
  behind" (the user, 2026-12-31). Up to 2 it stays at 0.48 m, about knee height. Lower hands take the head less high, by
  the length from the head to the top hand. Facing away is raised too where its own limits, 0.9 m and level, are lower.
- **The effort**, to 1.5 times the fitted torque and arms' force. The user's 30 yd from the knee at "about 40% effort"
  took 0.58 of the fitted (gap register, 2026-12-06), so all of theirs would be 1.45.

Every strength up to 2 plays exactly as it did, and the push map, whose efforts are shares of strength 2, is unchanged.

| 10 s lawn | Strength | Striker's ball runs | Ratio | Furthest ball at 32 m |
|---|---|---|---|---|
| Single ball | 2 | 36.4 m | | 2.2 m/s |
| | 3 | 50.5 m | | 5.6 m/s |
| Single ball with top | 2 | 46.2 m | | 4.7 m/s |
| | 2.5 | 61.6 m | | 7.8 m/s |
| Drive | 2 | 9.1 m | 3.48 | stops short |
| | 3 | 13.2 m | 3.39 | 4.3 m/s |

Past about 2.5 the shot with top puts the head in the turf, and by 2.5 a half roll asks more of the grip than it has, as a
stop does already at 2. The picture says so.

Checked 2026-12-31 against the code before it: every named shot at its own strength and at 0.5, 1, 1.5 and 2, and every
text-book stroke at four strengths up to 2, 120 plays in all, gave the same results to the last digit.

In the side picture the court's map covers the head at the very top of the highest swings. It is left so for now.

What it does not have: the ball meeting a buffer, and so whether it would jump it; how a planted swing differs from a cast
one, which the user names as the reason for their pace; and any film this hard, so its ratios are unchecked. The height,
the effort and their even rise are assumptions from the user's account.

### 7.1 The finish

The engine's follow-through is a free pendulum, so past about 2.5 it carried the mallet over the player's head and round. The
user, on seeing it (2026-12-31): "the player would stop the mallet around vertical to avoid injury". So where a swing would
pass 170° from hanging down, the arms slow it evenly from level and have it at rest there (`src/lab/finish.ts`). Both angles
are assumptions. The balls have long gone, so no shot's result changes, and a swing that ends sooner of itself (106° for a
single ball at strength 2, 88° for a drive at 3) is left as it was.

## 8. Open

- **Hard balls at a hoop:** the leeway either side of dead centre (§3) has no measurement to check it, for no hoop test
  was played that hard.
- **The feet's control** leant the mallet until 2026-12-29. It now moves the feet alone (set-up chain design §3), as §4's
  table has them.
- **Reaching this shot from the others** by the controls needed wider spans: the feet 45 cm either way and the lean 20°
  ahead of the hands' usual. The shot's feet go with its hold, and fade to a roll's as the bottom hand goes down.
