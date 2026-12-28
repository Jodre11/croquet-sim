# A shot in three stages

**Status:** design, 2026-12-28. **Follows:** the court map (`2026-12-27-court-map-design.md`) and the set-up chain
(`2026-12-26-set-up-chain-design.md`), whose order of inputs it keeps.

## 1. The user's decisions (2026-12-28)

- A shot is made in three stages, as in a wizard: the aim, the set-up and the swing.
- One stage is open at a time; the others are collapsed.
- The view changes with the stage.
- In the simulator the lawn may be laid out freely, and that belongs to the aim.
- The shot is chosen in the set-up, and the choices depend on how the aim has laid out the lawn.
- Nothing plays until Play is pressed.

## 2. The stages

| Stage   | Holds                                                                                     |
| ------- | ----------------------------------------------------------------------------------------- |
| Aim     | the lawn laid out, the balls, the split, what stands ahead, the place and line, the speed |
| Set-up  | the shot, how the player faces, the hands, the lean, the feet, where the ball is met      |
| Swing   | the grip, the strength and the rest of the swing, and Play                                |

A closed stage shows itself in a line. Any stage can be opened at any time, for every input starts at a usual value.

**The lawn and the shot are apart.** Laying out a lawn also picks the shot it is for. Choosing a shot leaves the lawn as
it lies, and sets the set-up and swing to that shot's usual values. The choices are:

- two balls touching, or a third to bombard: the drive, the stop and the rolls;
- three balls touching: those, and the two cannons;
- one ball: the single ball, with top or without, the jump and the hammer;
- one ball at another: those, the rush and the roquet;
- a hoop or the peg closer than 40 cm: the glancing shot too.

Changing to balls the shot cannot be played with takes their usual shot.

## 3. The views

To be described by the user. Until then: the aim has the court large; the set-up has the mallet at the ball, side on; the
swing has the whole stroke, side on. The other view stays in the corner, and a button swaps them. How the shot comes out
is told in the swing, or once it is played.
