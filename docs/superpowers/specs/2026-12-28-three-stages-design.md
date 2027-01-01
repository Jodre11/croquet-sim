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
- The app opens as a match starts: blue on the baulk line, and the other three balls on the south boundary. (Since
  2027-01-01 only the first time: after that it opens with the balls where they were left,
  [the rehearsal](2027-01-01-rehearsal-design.md) §7, which the user has still to confirm.)
- Association and golf croquet matches start in different ways, so each has its own layout (2026-12-29).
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
- a ball on its own, or one at another: the single ball, the jump and the hammer. A rush, a roquet and top are no shots to
  choose (the user, 2026-12-31): the first two are what the balls do, and top is the feet set back;
- a hoop or the peg closer than 40 cm: the glancing shot too.

Changing to balls the shot cannot be played with takes their usual shot.

**All four balls are always on the lawn**, blue the striker's until another is played, or brought to a ball (§3). Those not in the stroke lie where they are, may be dragged,
and are hit as the balls roll. A ball is croqueted or rushed from where it lies: the striker's ball goes to it, or is aimed
at it. Assumptions, and what is left out:

- as a match starts blue is straight in front of hoop 1, and the others 1.8 m apart to its right, just inside the
  boundary, so that they are on the court;
- as a golf croquet match starts blue is 60 cm in from both boundaries at corner IV, for each ball is played from within a
  yard of it, in the order blue, red, black and yellow ([Rules 1(e) and 5(b), 2013][gc]). It is aimed 1 m in front of hoop
  1, and the others wait on the east boundary, 1.8 m apart;
- only where the balls lie differs between the two: a stroke is still judged by the Laws of association croquet;
- laying out another lawn sends the balls not in its stroke back there;
- a ball met before the stroke is over was refused until 2027-01-01, and is now played in the strike
  (`2027-01-01-strike-among-hoops-design.md`);
- the side-on view and its inset show the stroke's own balls only.

## 3. The views

**The aim** has one or two views in three dimensions, and the whole lawn from above. In the order of their use to the
player (the user, 2026-12-28):

- the aim line, from behind the striker's ball, turning with the aim: the only one for a single ball;
- the arrowhead, in a croquet stroke: square across the line between the two balls, on the side the aim is, so that the
  notch between them points up the view. It turns as the striker's ball goes round, while it is dragged too. The eye is
  60 cm up, above the peg's top, so that from a yard-line the far hoops and the peg are seen whole against the lawn (the
  user, 2026-12-29);
- the lawn, useful but secondary: whole, or close up on the balls, for placing a cannon finely.

The peg is drawn with its colours and its extension, for plain white it was lost against the sky (the user, 2026-12-29):
18 inches high, blue, red, black and yellow from the top down and white below, and on it the clips' extension, 6 inches
high and half an inch thick (Laws 5.1.1 to 5.1.3). The Laws leave the bands' depth open: here each is 3 inches. The green,
pink, brown and white are on the extension, as the user knows it. The hoops are 12 inches high to the top of the crown,
with a centimetre of their carrots showing at the lawn, by eye; the carrots are only drawn.

The main view, the aim line at first, is as tall as the window, and the others lie beside it. In a croquet stroke the key
view may be the arrowhead instead, as for a take-off: a double-headed arrow between the two swaps them, and a button on
the lawn makes that the main view. Only the player changes it: a switch made by itself at a take-off was tried, and was
disconcerting, hard to keep track of (the user, 2026-12-28).

The player chooses what a drag moves, one of the balls or the aim, the same in all the views (the user, 2026-12-28): on
the main view, or by pressing a ball. A double tap anywhere but on a ball, in any of the views, chooses the aim (the user, 2026-12-30): with a finger, two quick taps, the second up to half a second after the first. What is chosen is named there, and a chosen ball has a ring in each view. The aim's
line stays dashed, chosen or not: drawn whole it was disliked (the user, 2026-12-28). A drag then moves what is chosen
wherever it starts (`src/lab/laid.ts`):

| Chosen         | A drag moves                                                                                  |
| -------------- | --------------------------------------------------------------------------------------------- |
| striker's ball | round the croqueted ball, its aim with it, straight through both; or freely                   |
| croqueted ball | all that are joined                                                                           |
| any other ball | alone                                                                                         |
| the aim        | the aim, swept sideways; on the map, its line, to the point dragged to                         |

A joined ball moved, or another joined, puts the aim back in line, straight through the striker's and croqueted balls,
and any split is then given afresh (the user, 2026-12-30): the balls come first, and the aim last. So it is by the
buttons that turn a ball a little too, and when the croqueted ball takes the whole group elsewhere (assumed). A ball on
its own leaves the aim be, and a rush keeps its cut (assumed). A tap that chooses a ball moves nothing: a drag begins
6 px from where the ball was pressed.

On the whole lawn's map a drag moves only what it takes hold of, a ball or the aim's line, for open lawn is to look from
(see "A quick look"). Close up on the balls it moves what is chosen, wherever it starts, as in the other views.
The mouse's pointer on the map tells what a press there will do (the user, 2026-12-30): an eye to look, a hand to move a
ball, arrows to either side of the aim's line to turn it, and a cross where a press aims at that very point.

**Lining up finely** (the user, 2026-12-30). At long range a drag is too coarse: its least step, a pixel, is some 0.06° in
the main view, 3 cm at 29 m. Two buttons under the main view, "A little left" and "A little right", and the left and right
arrow keys turn what is chosen: the aim, the striker's ball round the croqueted with its aim, or a cannon's other ball
round the one it touches. Left turns the lines drawn from it to the left, whichever it is. A press turns 0.02°, 1 cm at
29 m; held, it goes on turning, and after 1.5 s five times as fast (`src/viewer/fineTurn.ts`; figures assumed). The
croqueted ball and a ball on its own do not turn, and the buttons then rest.

**Ways to look** (the user, 2026-12-30). The main view, down the aim or the arrowhead, is from close behind the balls.
Three buttons between those two change it, one at a time; pressed again, a button changes it back. The views beside it
stay as they are.

- "Look ahead": on the lawn a far hoop looks larger than its size at that distance, but not by much. The view is 1.65
  times as large, about the least that has the two balls of a croquet stroke out of it; a cannon's others may just show.
  More would be a lie. The horizon stays where it is. A small turn keeps it; the balls or the aim moved in any other way
  take it off, a ball that is dragged once it is let go, to stay under the finger.
- "Stand back": as if standing up and going back 4 paces, 4 m behind the balls, but only a little higher, 1.1 m up (the
  user), to see them and the target in one line. In a game to come this is to be how a player sees the line better, the
  guides then not being drawn whole. It is only to look: stood back, the player can neither turn the aim nor move a ball
  (the user), in that view, those beside it or the panels. In place of the balls' buttons it says how to go on: "Press
  “Stand back” again to aim". Another layout ends it, and with the lawn made large they can be moved there (assumed).
- "Look down": straight down on the balls, close up, as for setting a cannon. The croqueted ball, or a single ball, is in
  the middle, and all within 1 m of it are in view. What was ahead is up the view, and stays so: the balls lie still as
  the aim turns or one of them is moved. The aim turns as the finger goes round the striker's ball.

- A quick look (the user, 2026-12-30): open lawn pressed on the whole lawn's map shows the nearest ball, and what hoops
  and balls are about it, as a player standing there sees them, 1.6 m up. It has no guides, only the lawn as it is. It
  begins once the map has been held for 0.15 s, so that a tap does not flash it up, and lasts while it is held: moved, the finger walks the player about, always looking at the ball then nearest. It
  moves nothing, so that it is there stood back too, and in the set-up. It covers the main view, or those beside the
  large lawn; on a phone, the half of the window that the finger is not in.

"Look down" and "Stand back" last until the player changes them or lays out other balls (assumed).

**Balls join** (the user, 2026-12-28). A ball brought up to another sticks to it: the ball moved is the striker's, of
whatever colour, the other the croqueted, and the shot becomes a croquet stroke. A ball brought to those two, or that they
are brought to, is the third, as in a cannon, and the last ball the fourth. Taken on past before it is let go, a ball comes off again and all is as it
was. Once let go they are locked.

Among the balls' buttons the joined ones stand together in a frame, the striker's first, each with what it is under it:
striker's, croqueted or other. The button that parts them is in the frame too, the last joined first: "Separate", or
"Take black away" (the user, 2026-12-29).

**Joined balls lie on or inside the yard-line** (the user, 2026-12-29), so that there is room for the striker's ball all
the way round the croqueted one. It is the croqueted ball that is held there, as the Laws have it: any ball but the
striker's is brought in to the yard-line before a stroke (Laws 14.2 and 15.1.2 of the [7th edition, 2021][laws]), and the
others are placed against it, nearer the boundary if the striker likes (Laws 18.3 and 18.4.3). A ball joined nearer the
boundary comes straight in, and any lying there makes room; the group cannot be dragged over the line. Balls on their
own lie anywhere on the court, as where a match starts. The map keeps the croqueted ball drawn where it lies, and any
drawn too large to touch it stand off from it.

Assumptions, and what is left out:

- the croqueted ball moves the group, and any other ball in it goes round the croqueted (confirmed by the user);
- the third ball touches the croqueted ball and not the striker's, wherever it is brought to (Law 18.4.1);
- two balls cannot be joined while another two are;
- the fourth touches the croqueted ball, the third or both, but not the striker's (Law 18.4.2), so it goes round either, and drops in against both when brought within 1 cm of there;
- the third and fourth change places by dragging alone (the user: "it would likely be desirable to be able to swap" them):
  while both touch the croqueted ball, whichever is dragged goes round the other as well. Where only one does, it takes the
  other along;
- balls join when seen all but touching in the view they are dragged in, though on the whole lawn they lie up to 1.5 m
  apart then: closer than that, they are placed with it zoomed in;
- the views change for the pair only once the drag that joined it is over.

**Who it is for** (the user, 2026-12-28): older people who are not good with computers, on a touchscreen. In the
aim's views what is touched is a finger's width or more, 44 px, and says in plain words what it does. The panels at the
side are yet to follow.

The aim stops at a split of 89°, to either side, and for a rush at a cut of 75°. A view keeps still during a drag, and
then turns to its new place; but the aim line's and the arrowhead go round with the striker's ball, so that the notch's
line stays up the view (the user, 2026-12-28), and the aim line's turns with the aim. The sliders are kept, folded away,
for exact figures and for the keyboard.

The guidelines are the aim, the line through the centres of the balls that meet, and where the notch points. They are
lines of the set-up, as a player reads it on the lawn, and not of the play: the balls leave closer to the aim than these.

**The set-up** has the mallet at the ball, side on, its parts dragged (`2026-12-29-set-up-stage-design.md`).

**The swing** is the player's own, on its own screen (`2026-12-31-swing-capture-design.md`), and the rest is hidden
unless called for (the user, 2027-01-01). Over it are "Change the aim", "Change the set-up" and "Show the detail". The
detail has every input of the swing, the stroke side on with a bar to step through it by hand, and the figures of what
comes of it. "Play the shot" there plays it as the player's own swing is played (`2026-12-31-shot-played-design.md` §3),
and "Swing it yourself" goes back. The detail stays open until then, through another stage too (assumed).

**After a shot** (the user, 2027-01-01) the player repeats it, the balls back where they were, or presses "Play on", to
go on from where they now lie (`playedOn` in `src/lab/laid.ts`). "What next?" then offers croquet from each ball that was
hit, the same ball again, another ball, or the balls put back (`2027-01-01-rehearsal-design.md` §3). Any ball on its own
may be taken up in the aim too, or croquet taken from it, by a button under the balls' buttons once it is chosen.
Assumptions:

- the same ball played again is aimed the way it was before, and another at the peg;
- a ball that left the court, or any but the striker's that stopped short of the yard-line, is on the yard-line;
- the shot starts as the usual single ball, whatever the last one was;
- a fault changes nothing: the player may still play on. Whose turn it is and what is scored are for the games.

[gc]: https://worldcroquet.org/2013-golf-croquet-rules/
[laws]: https://croquet.org.nz/wp-content/uploads/2021/05/Laws-7th-Edition-master-new.pdf
