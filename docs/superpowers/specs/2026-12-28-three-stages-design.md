# A shot in three stages

**Status:** design, 2026-12-28. **Follows:** the court map (`2026-12-27-court-map-design.md`) and the set-up chain
(`2026-12-26-set-up-chain-design.md`), whose order of inputs it keeps.

## 1. The user's decisions (2026-12-28)

- A shot is made in three stages, as in a wizard: the aim, the set-up and the swing.
- One stage is open at a time; the others are collapsed.
- The view changes with the stage.
- In the simulator the lawn may be laid out freely, by moving the balls in the aim.
- The shot is chosen in the set-up, and the choices depend on how the aim has laid out the lawn.
- Nothing plays until Play is pressed.
- A fourth stage, the shot animated, is to come last.
- The mallet comes in with the set-up: the aim shows none.
- In a croquet stroke the croqueted ball stays where it lies and the striker's ball goes round it, always touching it.
  Only then does the player aim, from the striker's ball, anywhere that still moves the croqueted ball.
- The app opens as a match starts: blue on the baulk line, and the other three balls on the south boundary.
- As far as possible the balls and the aim are moved by dragging in the views, not by sliders.
- The simulator shows guidelines on every view. In a later game a player's ability decides how far along them they see.

## 2. The stages

| Stage   | Holds                                                                                     |
| ------- | ----------------------------------------------------------------------------------------- |
| Aim     | where the balls lie, the split and the line |
| Set-up  | the shot, how the player faces, the hands, the lean, the feet, where the ball is met      |
| Swing   | the grip, the strength and the rest of the swing, and Play                                |

Before them stand the simulator's presets, which are no part of aiming (the user, 2026-12-28): a lawn laid out, which
balls, what stands ahead and the lawn's speed. They fold away once the player is past the aim.

A closed stage shows itself in a line. Any stage can be opened at any time, for every input starts at a usual value.

**The lawn and the shot are apart.** Laying out a lawn also picks the shot it is for. Choosing a shot leaves the lawn as
it lies, and sets the set-up and swing to that shot's usual values. The choices are:

- two balls touching, or a third to bombard: the drive, the stop and the rolls;
- three balls touching: those, and the two cannons;
- a ball on its own: the single ball, with top or without, the jump and the hammer;
- one ball at another: those, the rush and the roquet;
- a hoop or the peg closer than 40 cm: the glancing shot too.

Changing to balls the shot cannot be played with takes their usual shot.

**All four balls are always on the lawn**, blue the striker's. Those not in the stroke lie where they are, may be dragged,
and are hit as the balls roll. A ball is croqueted or rushed from where it lies: the striker's ball goes to it, or is aimed
at it. Assumptions, and what is left out:

- as a match starts blue is straight in front of hoop 1, and the others 1.8 m apart to its right, just inside the
  boundary, so that they are on the court;
- laying out another lawn sends the balls not in its stroke back there;
- a ball met before the stroke is over is refused, and the mallet's meeting one is not looked at;
- the side-on view and its inset show the stroke's own balls only.

## 3. The views

**The aim** has one or two views in three dimensions, and the whole lawn from above. In the order of their use to the
player (the user, 2026-12-28):

- the aim line, from behind the striker's ball, turning with the aim: the only one for a single ball;
- the arrowhead, in a croquet stroke: square across the line between the two balls, on the side the aim is, so that the
  notch between them points up the view. It turns as the striker's ball goes round;
- the lawn, useful but secondary: whole, or close up on the balls, for placing a cannon finely.

The main view is as tall as the window, and the others lie beside it. A double-headed arrow between the aim line and the
arrowhead swaps them, and a button on the lawn makes that the main view. By itself it is the aim line, and for a take-off the arrowhead, for the key view changes with the stroke (the
user, 2026-12-28). A take-off is taken to be a split of 70° or more, an assumption. The two change places only when the
player lets go, and the lawn, once enlarged, stays. The player's own swap holds until the stroke becomes a take-off or
stops being one. This is on trial: for a thick take-off the user is not sure which view is wanted.

What is dragged, in any of them (`src/lab/laid.ts`):

| Dragged            | Moves                                                                                        |
| ------------------ | -------------------------------------------------------------------------------------------- |
| striker's ball     | round the croqueted ball, its aim with it, so that it starts straight through both; or freely |
| croqueted ball     | the pair, and a cannon's third ball                                                          |
| any other ball     | alone                                                                                        |
| the lawn, sideways | the aim, or in the arrowhead view the striker's ball round the croqueted                      |
| the map, elsewhere | the aim, to the point pressed                                                                |

The aim stops at a split of 89°, to either side, and for a rush at a cut of 75°. A view keeps still while a ball in it is
dragged, and then turns to its new place. The sliders are kept, folded away, for exact figures and for the keyboard.

The guidelines are the aim, the line through the centres of the balls that meet, and where the notch points. They are
lines of the set-up, as a player reads it on the lawn, and not of the play: the balls leave closer to the aim than these.

**The set-up and the swing** are to be described by the user. Until then the set-up has the mallet at the ball, side on,
and the swing the whole stroke, side on, with the court in the corner and a button to swap them. The time bar and how the
shot comes out are in the swing until the fourth stage has them.
