# Capturing the swing

**Status:** design, 2026-12-31, for a trial. **Follows:** nothing: a new mechanism on a screen of its own. The Swing stage
stays as the lab's.

## 1. The user's decisions (2026-12-31)

- The player looks down at the ball, with the lawn beyond in view. With the mouse button held, or a finger on the screen,
  the mallet swings as the hand moves; moving the mouse alone does nothing.
- What counts is bringing the mallet back and forth through the same path, not keeping to an imaginary centre line. A
  slightly off-centre view is fine.
- **Casting** is practising so in the air above the ball.
- **Lowering:** a button takes up the whole side of the screen the bottom hand is on, the space bar on a computer. While it
  is held the view tilts, as if leaning forward, until the ball is at the top. A swing through the ball then hits it.
- **A planted shot** is the button held and one swing back and through, with no dip to time.
- **Letting go** of the mallet drawn back drops it through under gravity, for a soft shot. A hard one is pushed through.
- **Drawn back into an area near the bottom of the screen**, the swing may go above strength 2, with less tolerance.
- **Only a hand that brings it through gains from that area.** Let go, the most a mallet gives is strength 1, from the
  area's edge; let go from within the area it gives a little less, so there is a reward for drawing back just so far.
- **The aim is a dotted line in every view from above** that a player aims or swings in, for in a split it does not go
  through both balls, and it is something to follow. (There was to be none while swinging; the user changed that the same
  day, once croquet strokes could be swung.)
- **A region in front of the ball** measures the follow-through, or push, of a hand that holds on.
- **A tap as a falling mallet meets the ball** is a jab or a stop.
- **Lifting too soon** is the beginner's looking up: a thin hit, or a miss.
- **The view is the player's own.** A player cannot see their mallet rise on the backswing: the first view was too far
  back.
- It must be playable, not cruel, and reward accuracy, which only trying it can settle. Everyone is treated the same; an
  idea about handicaps comes later.
- It is for drives and stops, hammers (§9) and rolls (§10).

## 2. The rules

1. While it is held the mallet goes where the hand goes. Let go, it keeps its speed and gravity has it, through the point
   where it hangs.
2. Touching it again is gripping it: well before the ball there is no shot, at the ball it is a stop.
3. The button is the head kept down. The mallet's height at the ball is all that a late dip or an early lift changes.
4. Only a forward swing from behind the ball hits it.
5. The tilt never moves the mallet under the hand: a pixel is the same turn of the mallet in both views.
6. Help is in the mallet as drawn, never put on afterwards, so what is seen is what hits. No error is made up.

## 3. How it is built

`src/viewer/cast.ts` holds the swing, with no drawing in it: a pendulum about the hands, its two angles set by the hand or
by gravity. It is told of touches and time and gives a `Hit`: the head's speed, the line, how far off the ball's middle and
how high, whether it was let go, any stop, and then the follow-through and push. `castScene.ts` draws it over the lawn's
view, and `Cast.svelte` is the screen.

- **The line** to come through on is where the hand last went back past the ball, so a drift over several casts counts for
  nothing. The mallet is eased onto it in the backswing, never moved at once.
- **The hand's own wander** is measured on every swing, mouse and finger apart, and told under "How forgiving it is". The
  first trial (2026-12-31, a mouse) found half of it far too much: on a screen 600 px high a pixel is 5 mm of mallet.
- **Strength** is the one whose head speed is the hit's (`plannedSpeed`), no more than 2 unless drawn into the area.
- **The view** is from the player's eyes, all but over the ball. A lowered mallet drawn back goes out of the bottom of the
  view, and is felt from there by where the hand is.
- **The area** is marked where the hand will be, not the mallet, which is out of sight. It starts where the head is at the body's limit up to strength 2, 0.48 m up, which is where the engine too
  only goes higher past 2.

## 4. Assumptions, to be tuned by trying

| What | Value |
| --- | --- |
| The wander that counts up to strength 2 | a fifth |
| The same at the hardest, growing through the area | one and a half times that |
| How far back the mallet has taken the hand's new way back as its line | 0.3 rad |
| The speed lost by a mallet let go from the very back | a tenth |
| How long lowering takes | 0.2 s |
| How long lifting takes | 0.35 s |
| How high a cast is over the lawn | 0.12 m |
| A tap at the ball is a full stop within, and none past | 50 ms, 100 ms |
| How late the screen shows the mallet | 25 ms |
| A hand's travel past the ball that is still a stop | 0.15 m |

## 5. Left out

- Any shot played: how it was hit is only told. The push and the stop are measured, not
  used.
- The face twisted: a finger gives no angle, and the engine's planned swing keeps it square to the line.
- Contact more than 25 mm above or below the face's centre, which the engine refuses: it is said to be thin.
- Croquet strokes: there is one ball, at the start of a match.

## 6. How hard to hit it

The user's idea (2026-12-31): faint, diffuse arcs about the ball, the same in every direction, show how far each strength
sends it, so that a player can judge how hard to hit. They are here and not in the aim's views, for how far a strength
goes is the shot's, and that is not chosen while aiming. `src/viewer/arcs.ts` has them.

- They are drawn on the lawn, and on a small map in the corner, which a swing goes on through. "Look ahead" lifts the eyes
  to them; taking hold of the mallet, or lowering it, brings the eyes back to the ball. Neither shows the aim.
- Strengths 1 and 2, and 1½ between: on a 10 s lawn they are 7.5 m, 36.4 m and 26.9 m, and 36.4 m is further than the
  lawn is long. Only what is on the lawn is drawn.
- The distances are the engine's for a single ball hit in the usual way, kept as figures and held to the engine by a test.
  Another shot needs its own; a croquet stroke's two balls go different distances.

## 7. How far back the mallet is, and finding a strength

The user's ideas (2026-12-31): the backswing is out of sight, so the edge of the view glows, one colour at strength 1 and
another at strength 2, and the colours are the arcs' own. The first of it left no room between 1 and 2 to find a strength
in, and a planted mallet did not line up with the area. This section replaces what is said above of the area.

- **The hand's way is not the mallet's past strength 1.** To there the mallet keeps up with the hand. In the engine
  strength 2 is the same backswing pushed harder, with no height of its own, so past 1 the hand has room of its own: as
  far to strength 2 as it was to 1, a third of the view's height each, and an eighth more, squashed up, to the hardest.
- **That room is shared out by how far the ball goes**, about evenly, for the distance grows much faster past 1.
- **A backswing sets the most a swing gives**, whatever the push. Let go, it gives up to 1; from past 1 it must be pushed
  through, and four fifths of the strength's own speed is enough. Pushed slower it gives less, and the words say so.
- **A mouse and a finger have the same**, for the interface is to be common to tablet and PC. It is all fitted to the
  screen below where the hand takes hold, every part cut alike and down to a half, so the higher up that is, the finer.
- **A ring in front of the ball shows where to take hold**, where all of it fits. Anywhere else will do as well.
- **The strengths are marked where the hand is, once the mallet is out of sight**, for a mallet in sight is not there. Bent
  over the ball the area for the hardest shots is solid, and the mallet goes out of sight beneath it.
- **The glow** builds from 0.6 of strength 1, is full just short of it, and goes from its colour to strength 2's as the
  strength does. It is there only while a hand is on the mallet. `--strength-1`, `--strength-1h` and `--strength-2` in
  `src/viewer/app.css` are the colours, for the arcs and the marks as well.
- **Past strength 2** more of a wander counts, up to half as much again at the hardest. It was two and a half times, which
  the user found too hard: their hand came through 45 px aside, the middle of 15 swings of 591 px in a view 975 px high,
  which is a clean hit at 2 and was 64 mm off at the hardest, and is now 38 mm. The push that is enough falls from four
  fifths to 0.65 there, so the hardest takes about the push that 2 does.
- **The paths swung through on** are the last two only. Each fades away over 10 s, and a hit clears them.

The room, the four fifths and the half are assumptions, to be set by trying.

## 8. What is in the way of the backswing

The user (2026-12-31): a mallet is not to be swung back through a hoop, the peg or another ball. `src/viewer/inWay.ts`
finds how far back it goes along the aim before its head or its shaft comes to one.

- **The mallet stops there**, held or let go. Nothing says so beforehand (the user, 2027-01-01): the screen names what is
  in the way once the mallet has come against it.
- **A short backswing in what room there is may be played** (the user, 2026-12-31).
- **With no room to draw it back at all** (0.05 rad, the least that hits), a swing at the ball is blocked, and is told as
  [faults found by playing](2027-01-01-faults-by-playing-design.md) has it.

Assumptions: the mallet is kept 5 mm clear of things; its shaft is 25 mm thick; and it goes back along the aim, lowered, so a cast in the air is stopped where a hit would be.

Left out: the same check on the lab's own shots, and on the follow-through, which still goes through what is ahead.

AC and GC differ on what a blocked swing means (the user, 2026-12-31), and each is now told by its own book. A ball that
the mallet comes against on the way back counts as touched, which is a fault in both.

## 9. The hammer

The user (2026-12-31): a hammer is what a blocked backswing is mainly for, and is like a half roll upside down. It has a
half roll's lean and spread hands, and a drive's one swing with no push. `styleOf` in `cast.ts` says how each is swung.

- **The screen is turned round.** The player stands past the ball, facing back over it. Pushing up the screen raises the
  mallet, which is in sight all the way, and pulling down hits. The ball goes behind them. Left and right are told as they
  see them.
- **It is planted from the start** (the user, 2026-12-31): there is no casting over the ball, and so no button. A player
  practises short of the ball, and the first swing to reach it is the shot.
- **Strength 1** is the shaft drawn back to level and let go, as in the lab. Harder is a pull from further back.
- **It is swung no harder than 1.6**, for the user thought a hammer's most should be less than a drive's. The six filmed
  heads came at 3.9 to 7.7 m/s (`probes/compare/2026-12-26-hammers.md`), which is 1.2 to 1.65 here; none is known to have
  been as hard as could be. The lab's own slider still goes to 3.
- **The lawn stops it**, so no stop or follow-through is measured or told.
- **Pulled too hard it digs in**, from a little over 1.2 at the usual 31° of lean. The words after the shot say how deep,
  and that it is a fault if the mark could affect a later shot, as in a hampered stroke, a jump or a stroke with three balls
  or more together (Laws 29.1.14 and 29.2.3). The user found this a reasonable limit (2026-12-31).
- **That a gentle one stays off the lawn is an assumption:** the set-up has the player check the mallet after the hit
  (`drive` −0.5). Without that, every one from strength 0.6 marks it, by 3 mm or more. The user has never damaged a lawn
  with one, but worries about it.
- **The steepness is the set-up's.** The steeper it is the nearer a hoop it clears: 35° at 0.4 m from the ball's middle,
  39° at 0.35 m, 49° at 0.3 m, 62° at 0.2 m. The filmed ones, 150 and 300 mm from the hoop, clear it by this if that is
  from the ball's edge, but for the shallowest, at 31°. A steep one is likely to hit the ball twice, which is a fault.
- **The strengths are marked where the head comes to**, not the hand, for here the mallet is seen.
- **Drawn back crooked and let go**, it comes back only part of the way to the ball's middle, for a leant mallet falls
  towards under the hands. A drive's comes back all the way.

Left out: how far it goes at each strength, which depends on the lean; the hands rising through the hit, as filmed; and
the player's own feet and legs, or a hoop they would be standing in.

## 10. The rolls

The user (2026-12-31) agreed to the rolls as below, and added the view from the side.

- **The lean decides whether a stroke is cast**, and not its name, which is only where the set-up started from (the user,
  the same day: "it should be the lean. And the name of the shot is just a set of defaults"). With the mallet more than
  10° from upright, an assumption, or the hands going all the way through, it is planted from the start, as a hammer is
  (§9), and practised short of the ball. A half roll set up flat is cast, and may be stopped, as a drive is; a drive
  leant on as a half roll is planted. As usually set up the rolls, the jump and the glancing shot are planted.
- **A half roll is swung as a drive is**, let go or pushed through, with strengths marked by how far back it is.
- **A full or a pass roll is pushed.** The hands carry the mallet, its lean held, and hold on all the way. Its strength is
  the hand's pace at the ball, however short the backswing, so nothing is marked. Let go, it is no shot.
- **The hands are to go on past the ball.** Stopped within 0.15 m of it, as a drive's stop is, there is no push and the
  striker's ball falls short.
- **It may be played from beside the balls**, watching them and not the aim, as many players do; a button on the screen
  changes between the two, and the last chosen is kept on the device. With the left hand on top the player stands to the
  left of the mallet, so the aim goes to the left of the screen; with the right, to the right.
- **What matters in the stroke is told on the screen** for these two. A half roll's should be obvious, and has two lines.

A stroke is pushed where the hands carry more than half of its backswing, whatever its name.

What a player's hand changes in the engine, each roll at its text book on a 10 s lawn (croqueted ball's distance over the
striker's):

| Roll | Ratio as set up | With the hands not going on | With the mallet checked at the ball |
| --- | --- | --- | --- |
| Half | 1.94 | 2.01 | 1.96 |
| Full | 1.01 | 1.50 | 1.30 |
| Pass | 0.94 | 1.43 | 1.43 |

- **Whether the hands go on matters; how hard they push, or how far, does not.** In a full roll a push of 0 to 1 gives 1.00
  to 1.01, and so does going on by 10 mm or by 0.4 m. Not going on leaves the striker's ball at 1.3 m in place of 3.0 m.
- **In a half roll the lean, which is set up, matters more:** 6° less gives 2.35, and 6° more 1.57.
- **Strength alone keeps the ratio** up to 1: 1.92 to 1.95 in a half roll, 1.01 to 1.04 in a full one. At 1.5 a full roll's
  is 1.28 and at 2 it is 1.35.

Assumptions, to be tuned by trying:

| What | Value |
| --- | --- |
| Which way gives what: looking along the aim is for accuracy, and from beside for power | the user named the two, not which is which |
| The hardest a roll is pushed, along the aim and from beside | 1.5, 2 |
| How much more of a wander counts from beside | half as much again |
| How far back the hands take it | 0.5 m |

Left out: how hard a practice push was, which is not told; and a side player's own drives, which are still seen from over the ball.

## 11. The feet set back

The user (2026-12-31): moving the feet back "should imply that I'm intending to push the hands through. Otherwise, the
shot just doesn't work, right?", and "it shouldn't be a drive or a drive with top".

- **Feet back swing the arms in any stroke swung through**, a croquet stroke too, by the mallet topspin design's §6. "Single
  ball with top" is no longer a shot to choose: it is the single ball with the feet back.
- **The player's hands are to go on through the ball**, and the screen says so. Let go, or stopped at the ball, the arms
  are taken to have kept still, and what comes of the shot says that standing back gave no top.
- **A rush and a roquet are no shots to choose**, for "they're just things that happen in a shot": they are lawns to lay
  out, played with the single ball.

The arms do little to a croquet stroke's split. A drive on a 10 s lawn (striker's ball, and croqueted over striker's):

| Feet back | Strength | Arms still | Arms swinging |
| --- | --- | --- | --- |
| 0 cm | 1 | 1.66 m, 3.38 | the same |
| 20 cm | 1 | 1.62 m, 3.50 | 1.41 m, 3.47 |
| 20 cm | 1.5 | 6.43 m, 3.57 | 7.30 m, 3.46 |

## 12. Following through, pushing and stopping

The user: it can be good "to push the hands through on a soft drive near the hoop in order to give the strokers ball a bit
extra"; and, as it must work on a tablet, which has no button, how is a push told from a follow-through? They agreed
(2027-01-01) that it goes by what the hand does at the ball, which a mouse and a finger tell alike:

| The hand, holding on | Played as |
| --- | --- |
| Stops within 0.15 m of the ball | A stop, in a stroke that is cast |
| Goes on, steady or slowing | The stroke as set up: a follow-through |
| Goes on, still speeding up at the ball | A push |

- **Only a push that has begun before the hit tells.** Following through by 0 or 0.3 m gives the same balls to the
  centimetre, for they part in milliseconds.
- **How soon it began is what tells**, and not how hard or how far it goes. So the faster the hand is speeding up, the
  sooner it is taken to have begun: from the hit at 10% of its speed in 0.1 s, to 10 ms before it at 30% or more.
- **It is read over the 60 ms each side of the ball**, by the even speeding up that fits best. A hand that speeds up
  evenly all the way from 200 pixels back gains only some 8% in 40 ms, which comparing the two sides did not tell from
  a steady one. One that is fastest at the ball, as an arm going as far past as it went back, is no push.
- **It is a light one** (`drive` 0.1, `handReach` 0.02 m, or the set-up's own where that is more). A full one does the same
  for the balls, but is more than a player could do in some drives.
- **Every stroke swung through has it**, a single ball too, but a full or a pass roll has its own, and a stop, a jump, a
  hammer and the glancing shot have none. Nor has a stroke at another ball, as in a rush: a push set up on one goes wrong in the
  lab, the balls overlapping or the striker's going through the other.

On a 10 s lawn, straight, the striker's ball and the croqueted one (m), and the ratio:

| Stroke | Strength | As set up | Half a push | A whole push |
| --- | --- | --- | --- | --- |
| Drive | 0.1 | 0.19, 0.70; 3.68 | 0.28, 0.71; 2.53 | 0.39, 0.71; 1.81 |
| Drive | 0.3 | 0.55, 1.93; 3.55 | 0.66, 1.94; 2.94 | 0.79, 1.95; 2.47 |
| Drive | 0.6 | 1.05, 3.59; 3.43 | 1.18, 3.61; 3.06 | 1.28, 3.62; 2.83 |
| Drive | 1 | 1.66, 5.62; 3.38 | 1.80, 5.64; 3.13 | 1.89, 5.66; 2.99 |
| Drive | 1.5 | 6.59, 22.90; 3.47 | 6.70, 22.92; 3.42 | 6.69, 22.94; 3.43 |
| Half roll | 0.3 | 0.61, 1.18; 1.94 | 0.67, 1.19; 1.79 | 0.76, 1.21; 1.58 |
| Half roll | 1 | 1.85, 3.60; 1.94 | 1.95, 3.62; 1.86 | 2.03, 3.65; 1.79 |

Split by 45° a drive hardly changes: 1.20 to 1.24 m at strength 0.3.

**A short backswing with a push at a hoop** (the user's question). How far off line a single ball may be sent and still run
a straight hoop, tried in steps of 0.1° from 1 m and 0.06° from 2 m:

| From | Strength | Swung through | Pushed | Feet 20 cm back |
| --- | --- | --- | --- | --- |
| 1 m | 0.15 | 0.5° | 0.6° | 0.4° |
| 1 m | 0.3 | 0.6° | 0.6° | 0.6° |
| 1 m | 0.6 | 0.7° | 0.7° | 0.6° |
| 2 m | 0.3 | 0.30° | 0.30° | 0.24° |
| 2 m | 0.6 | 0.30° | 0.30° | 0.30° |
| 2 m | 1 | 0.30° | 0.30° | 0.36° |

The line is what runs it. A swing gives no more than its backswing would, however hard it is pushed: 0.15 from 0.3 m back,
0.3 from 0.5 m and 0.74 from 0.8 m.

**A push does promote roll**, as the user says, and they find that roll "helps to iron out inaccuracy at the hoop". Where a
single ball comes to roll without skidding (m), and its roll on the way, a share of full:

| Strength | Swung through | Pushed | Feet 20 cm back and pushed | At 0.3 m, swung through | Pushed |
| --- | --- | --- | --- | --- | --- |
| 0.3 | 0.25 | 0.23 | 0.15 | 99% | 100% |
| 0.6 | 0.47 | 0.41 | 0.29 | 58% | 71% |
| 1 | 0.69 | 0.63 | 0.50 | 43% | 51% |
| 1.5 | 3.12 | 3.02 | 4.90 | 8% | 9% |

The lawn has a soft ball fully rolling within half a metre or so whatever the hands do, so it comes to the hoop the same.
From 0.5 m, in steps of 0.25°, and at a hoop 30° off straight from a yard, in steps of 2 mm, a pushed ball ran from just
as far out as one that was not. A hard ball still skids for 3 m, and a push hardly changes that.

Roll may be worth more than this at a real hoop: balls with heavy topspin ran the tested ones from further off centre, and
went much further, than the engine's do (moving hoop design §5).
