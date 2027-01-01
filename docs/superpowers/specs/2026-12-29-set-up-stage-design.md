# The set-up stage

**Status:** design, 2026-12-29. **Follows:** a shot in three stages (`2026-12-28-three-stages-design.md`), whose second
stage this is, and the set-up chain (`2026-12-26-set-up-chain-design.md`), whose steps and order it keeps.

## 1. The user's decisions (2026-12-29)

- Most of the set-up is adjusted by dragging parts of the mallet, seen side on.
- The hands are drawn as hands, in the player's grip.
- The grip is a setting of the whole game, as the mallet's dimensions are, and not of one shot.
- So is which hand is on top, for a left-handed player and a right-handed one hold the mallet otherwise.

## 2. The views

- **The mallet**, large: the mallet at the ball, side on, the hands on the shaft and the player's shoe under the lawn's line.
- **The face and the ball**, close up, for the height at which the ball is met is too small a thing on the large view.
- **Your feet**, from above, as the player looks down on them: the lawn, the ball in front, the mallet's head behind it,
  the feet, a line stitched across where the toes are, and another where they are as a standard (below).
- **The lawn**, small, only to be seen.

They lie in two rows, the mallet and the feet over the face and the lawn. At first the mallet had the whole height, with "a
large void" over it, and the other three were "squished in together" beside it (the user, 2026-12-31). The mallet keeps its
place where the feet are not shown, for they come and go as a hand is dragged, and the lawn then has theirs too. On a
tablet held upright the mallet has the whole width and the others lie under it; on a phone all four lie one under another.

A round handle, 44 px across, marks what may be dragged and which way:

| Handle      | A drag                                                              |
| ----------- | ------------------------------------------------------------------- |
| Top hand    | moves it along the shaft                                            |
| Bottom hand | moves it along the shaft, down to the brass ring                    |
| Lean        | turns the shaft about the head                                      |
| Feet        | moves them along the aim; back, a single ball's arms swing up       |
| (close-up)  | moves the face up or down the ball, from anywhere in the view       |
| (from above) | moves the feet up or down the view, from anywhere in it            |

The hands, the shaft above them and the shoe may be dragged themselves. As in the chain, moving one sets all after it
back to usual, so a press moves nothing until it has gone 4 px. The feet never move the hands along the shaft or the lean, but do
move how high the ball is met (below), and the picture says where it will be hit thin. Within 5 px of its usual value a step
takes it.

The feet from above are the user's (2026-12-31): seen side on they are "fine but it's not how a player views it", and with
the hands on the top half of the mallet a view from above is wanted, with "a guide line for the standard toe line". So it
is there where both hands are on the top half and the player faces the aim. That takes in the half roll, whose bottom hand
is at 57% of the shaft: "the player is normally standing in a half roll so can look down". The feet may still be dragged
side on.

The toes are not where the stroke has its feet: that is the lowest point of the hands' arc, which the user (2026-10-27)
has "a little bit in front of where the tip of the feet" is, varying by player. They are drawn from it (`setUp.ts`):

- In an upright stroke they are level with the shaft, half the head's length back from the ball's near side: "about half a
  mallet width, mallets differ" (the user, 2026-12-31), and Riches' 6 in for the roquet, "so that the toe is level with
  (or just behind) the handle of the mallet at the moment of impact".
- As the mallet leans they go a third as far as the arc's lowest point does, an assumption, the one share that meets each
  source: the rolls' within 3 cm of the back of the ball, where Riches has the front toe; the stop shot's 3 cm behind the
  drive's, Bowdon club's "an inch/3cms or so".
- The jump's (level with the ball) and the hammer's (as filmed) were read as the toes themselves, and are drawn there.
- A player facing away has a mallet leant forward come to them, and the toes go with it all the way.

Feet dragged move the arc and the toes alike, and the mallet meets the ball higher the further they go from their usual
place, either way, for the swing is lowest over the feet: by the square, 1 cm for 20 cm, as the shot with top already had
it and near what a circle about the shoulder gives. So the ball comes lower on the face, and is hit thin, and the feet stop
where it would be on the face's lower edge, 32 cm from usual if it is usually met at the centre: "it would become impossible
to hit the ball, wouldn't it? And at the limits, you'd always thin it" (the user, 2026-12-31). They stop sooner where the
body could not hold the mallet: the toes 10 cm ahead of the top hand, or 40 cm behind it, both assumptions. Before, a
drive's toes could be 45 cm ahead of the hands. Within the face, a thin hit costs the ball little of its distance.

The face's angle stays as the lean has it. Arms and mallet swung stiffly as one would tip it back about 4° for each 10 cm the
feet go back; the user would have expected some change, "but maybe it doesn't. Maybe I just push through it", and the
stroke has them push through: the hands go on ahead of the feet, the shaft no more leant.

The feet are drawn on the lawn from above, astride the mallet or beside it, for "the player may elect to play by the side":
a button in the view switches (the user, 2026-12-31), and the browser keeps it, as it does the grip. It is only drawn: the
stroke depends on how far forward the front toe is and nothing else. With the feet there, the toes' line is "more subtle,
like stitches" (the user).

- Astride, the feet are level, the mallet midway.
- Beside it, the mallet is outside the leg on the bottom hand's side: the right leg's with the left hand on top, as Oxford
  Croquet's notes have it for a right-handed player ([Beginners' Coaching Notes 1][notes], read again 2026-12-31).
- There the feet are split, and "we're worried about the front foot" (the user): its toe is the one dragged. The front foot
  is the one beside the mallet, the right with the left hand on top (the user, 2026-12-31, asked which). The notes let
  either lead in the side style. How far apart the feet are, 22 cm from toe to toe along the aim, is an assumption.

The standard line is the shot's usual place for the hands
and lean as they are; a shot whose feet are set back to swing the arms is measured from where they would be otherwise, so
one with top is seen to stand 20 cm back from it.

The views keep their scale and place whatever the set-up, so that only what is dragged, and what follows from it, moves.
The shot's usual set-up is drawn faintly behind once the player has left it, and "Back to usual" returns there, facing as
the player does. What is dragged and its value are said over the picture.

Many set-ups the steps allow cannot be played: leaning well back, or meeting the ball high on the face, puts the head in
the turf. The mallet is drawn there all the same, by the set-up's geometry alone (`stanceOf`). The picture no longer says
so: the player finds out by swinging ([faults found by playing](2027-01-01-faults-by-playing-design.md)).

The shots the balls allow, facing away from the aim and trying to jump the ball are buttons. The sliders are kept, folded
away, for exact figures and for the keyboard.

## 3. The grip

Standard, Solomon or Irish, chosen under "You" and kept by the browser between visits. As Oxford Croquet's coaching notes
have them ([Beginners' Coaching Notes 1][notes], read 2026-12-29, SHA-256
`3c578764ec07e785428f17c2ff6bba261e525c1b8a475fb35ee1d0706635bb25`):

| Grip     | Top hand                   | Bottom hand                |
| -------- | -------------------------- | -------------------------- |
| Standard | knuckles forward, thumb up | knuckles back, thumb down  |
| Solomon  | knuckles forward, thumb up | knuckles forward, thumb up |
| Irish    | knuckles back, thumb down  | knuckles back, thumb down  |

Forward is the way the player faces. Which hand is on top is chosen there too, the left at first: a right-handed player
has the left hand on top, but many play the other way round ([CroquetDev, Technique][technique], read 2026-12-29, SHA-256
`d73d090592b10be4f7d33e0f062caaaa9c62e7ac37ed6795943380aca89ecf15`), so the hand is asked for and not the handedness. A
player facing the aim is seen from their right, so the right hand shows its back, and the left its fingers and thumb;
facing away, the other way about.

Both change only how the hands, and beside the mallet the feet, are drawn. Assumptions, and what is left out:

- each shot is drawn in the player's one grip, though the same notes hold the mallet otherwise for a hammer shot;
- it does not change where the hands usually are, though the notes put the Irish grip lower on the shaft and the Solomon
  and Irish hands close together;
- side on the feet are drawn as one shoe, though a right-handed player often stands with the right foot a little further back.

[notes]: https://oxfordcroquet.org/coach/beginners/bcn1/
[technique]: https://croquetdev.com/technique.html
