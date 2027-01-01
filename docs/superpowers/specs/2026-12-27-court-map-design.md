# The court from above: design

**Date:** 2026-12-27. **Status:** built. **Roadmap:** P4's court view, its first part, after the special shots.

## 1. What the user asked for

"I want the court view to change perspective on the situation and in some circumstances be split", then: automatic,
"later, possibly some free look function. However, a top down map in one corner will always be useful so, it's a good
place to start" (2026-12-27).

So, in order:

1. **The map** (this note): the court from above, always in a corner, or large on request.
2. Behind the striker's ball, along the line, for aiming.
3. A split screen for croquet strokes, a pane for each ball; two panes at most.
4. Low and close as a ball reaches a hoop or the peg.
5. The view changing by itself with the situation, with a button to override it, and never while a ball is moving but to
   split.
6. Perhaps later, looking about freely.

"Split" there is a split screen, an assumption: in croquet the word is a stroke's.

## 2. The model

**A stroke now has a place:** where the striker's ball lies on the real court, and its aim's compass bearing. The impact
is worked out as before, on an open lawn along its own aim, and the engine is unchanged. As the mallet's work ends, the
balls are carried to their place on the court and roll out there, among the six hoops, the peg and the boundary; the
frames are carried back, so every other view is as it was. With no place given a play is the same to the last bit.

**The hoop ahead follows from the place.** It is the first hoop or the peg on the line, within 10 m, 8 cm either side and
60° of straight. Moving the ball changes it; moving its sliders moves the ball, for hoops stand still. A shot picked at a
hoop starts at hoop 1, northwards; at the peg, from the west, where the line is clear; any other up the open line between
hoops 1 and 5, or from wherever the player has put the ball.

**Refused,** with the reason given: a ball that starts off the court or on a wire. One that is at a hoop or the peg
before the stroke is over was refused too until 2027-01-01, and is now played
(`2027-01-01-strike-among-hoops-design.md`).

**Read for each ball:** the hoops and peg it hit, ran, or stuck in; the boundary it left over; and where it is brought in
to the yard-line (Laws 14 and 15: <https://worldcroquet.org/wp-content/uploads/2021/02/Laws-7th-Edition-master-new.pdf>).
The striker's ball stays in the yard-line area unless it left the court (Law 14.1).

**The mallet too:** a follow-through that would meet any hoop or the peg ahead of the ball is told, though not played.

## 3. The map

North is up. The court is to scale; balls and hoops are drawn larger than they are, or they could not be seen, and
touching balls are drawn touching. It shows the aim to the boundary, each ball's path, its distance once at rest, and a
ring where a ball is brought in. Hoop 1 is blue and rover (the hoop south of the peg) red; neither the hoops' numbers nor
north is written, for players know them (user, 2026-12-28). In the corner, a press makes it large and the stroke takes the
corner. Large:

- drag the striker's ball to move the whole stroke; it cannot leave the court;
- press or drag anywhere else to aim there, and near a hoop or the peg, at its middle. In the aim stage that is for its
  line to be dragged: a press on open lawn is a quick look from there (`2026-12-28-three-stages-design.md`).

Three sliders do the same more finely, and from the keyboard. On a phone the corner views lie below the large one.

Nothing plays by itself (user, 2026-12-28): a change works out the new shot, which waits at its start for Play.

## 4. Not yet

- **Other balls lying on the court.** Only the stroke's own are there.
- **Balls in each other's way on the yard-line** (Law 15.2): each is brought in as if alone.
- **Whether a hoop was run in order.** It says a hoop was run, not that it scores.
- **A hoop beside or behind the ball,** in the way of the backswing.
