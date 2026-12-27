# The glancing shot at a hoop: design

**Date:** 2026-12-27. **Status:** built. **Roadmap:** the special shots, after 2026-12-27-hoop-peg-design.md.

## 1. The account

The user: "the mallet is driven towards the ground and glances the striker's ball. Sort of cutting it forwards. This is
only useful when the striker's ball is very close to the hoop and it needs to be played towards the hoop without forming
a push shot." They had no name for it, and no source read on 2026-12-27 gives one:

- Croquet England's guidance on hammer strokes (<https://www.croquet.org.uk/?p=games%2Fgolf%2Frefereeing%2FHammerJumpGuidance>)
  has the nearest: a stroke steeply down on the ball, but facing away.
- John Riches, Croquet Technique (<https://oxfordcroquet.org/coach/riches/croqtech/crotech.pdf>) has the hands jab the
  mallet down into the ground to stop it in a stop shot, and a downward hit to squeeze the ball forward in a roll; neither
  at a hoop.
- The Official Rulings and Commentary
  (<https://worldcroquet.org/wp-content/uploads/2021/04/Official-Rulings-and-Commentary-published-version.pdf>) say why
  it is wanted: near a hoop the risk is a second hit, the wires slowing the ball while the mallet follows through
  (C29.13.2). They count a try at the hoop from close range as hampered (C29.10.6), so an end face must strike the ball.

## 2. The model

Nothing is scripted and the engine is unchanged. The shot is a set-up of inputs the lab already has: the single-ball
stroke, softly, the mallet leaning 20° forward and the hands dipping 6 mm over 30 ms as the ball is met. The account
gives no numbers, so all of these are assumptions, and so is the usual grip for that lean.

A hoop or the peg may now stand 6 cm on, not 40. In the lab's stroke the wires are still not played while the mallet is
on the ball: where a ball gets there by then, the play is refused, for this shot nearer than about 10 cm. The readout
gains two warnings: where the ball comes back off a wire onto the mallet, a second hit, and where the mallet marks the
lawn within 40 cm of the hoop, a fault if the mark could affect a later stroke (Laws 29.1.14 and 29.2.3).

## 3. What it does

On a 10-second lawn, played at strength 0.3:

| | Leaves at | Mallet's nose ends | Into the turf |
|---|---|---|---|
| Usual stroke | 2.2 m/s | 14 cm past where the ball's centre lay | no |
| Usual stroke, braked | 2.2 m/s | 15 cm past | no |
| Glancing, as built | 1.4 m/s | 1 cm past | 1.8 mm |
| Glancing, dip 8 mm in 20 ms | 1.3 m/s | 1 to 3 cm short | about 3 mm |

So the mallet goes into the turf where the ball was, and the ball leaves with topspin, 1.1 times what rolling needs.

- **From 10 to 30 cm** it runs a straight hoop clean, 1.8 to 2.0 m past, the mallet clear of the wires. From 10 cm the
  usual stroke's mallet goes on into the hoop.
- **Strength:** from 0.2 to 0.6 the ball stops 1.3 to 3.8 m past. From 0.8 the mallet breaks on into the hoop.
- **Lean:** 20° and 25° stop; at 15° and at 30° the mallet goes on.
- **Off the line** from 15 cm: it runs 8 mm off, and stays in the jaws at 12 mm.
- **Angled hoops**, just clear of the near wire: it runs 40° off straight, 0.15 m past.

It is the turf that stops the mallet: of the leaned and dipped strokes tried, those that stopped short also marked the
lawn, by 1.6 mm or more, unless the hands braked so hard that the grip slipped. A deeper, quicker dip (the last row)
stops at every strength up to 1 and from 10° to 30° of lean, but marks the lawn more. The gentler one was chosen for the
lawn's sake.

## 4. Open points

- **The name.**
- **No film or measurement** of the shot has been found, so only the user's account checks it.
- **Whether a good player's leaves a mark.** The model cannot say if 1.8 mm would affect a later stroke.
- **Hands lower on the shaft**, if the user holds it so.
