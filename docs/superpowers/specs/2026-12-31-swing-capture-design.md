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
- **A region in front of the ball** measures the follow-through, or push, of a hand that holds on.
- **A tap as a falling mallet meets the ball** is a jab or a stop.
- **Lifting too soon** is the beginner's looking up: a thin hit, or a miss.
- It must be playable, not cruel, and reward accuracy, which only trying it can settle. Everyone is treated the same; an
  idea about handicaps comes later.
- It is for drives and stops. Rolls need another mechanism, still to come, as do the user's ideas for what is seen once
  the shot is worked out.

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

- **Strength** is the one whose head speed is the hit's (`plannedSpeed`), no more than 2 unless drawn into the area.
- **The area** starts where the head is at the body's limit up to strength 2, 0.48 m up, which is where the engine too
  only goes higher past 2.

## 4. Assumptions, to be tuned by trying

| What | Value |
| --- | --- |
| The wander that counts, fading to all of it where the area starts | half |
| How long lowering takes | 0.2 s |
| How long lifting takes | 0.35 s |
| How high a cast is over the lawn | 0.12 m |
| A tap at the ball is a full stop within, and none past | 50 ms, 100 ms |
| How late the screen shows the mallet | 25 ms |
| A hand's travel past the ball that is still a stop | 0.15 m |

## 5. Left out

- Any shot played: a line on the lawn shows only where the ball would set off. The push and the stop are measured, not
  used.
- The face twisted: a finger gives no angle, and the engine's planned swing keeps it square to the line.
- Contact more than 25 mm above or below the face's centre, which the engine refuses: it is said to be thin.
- Croquet strokes: there is one ball, at the start of a match.
