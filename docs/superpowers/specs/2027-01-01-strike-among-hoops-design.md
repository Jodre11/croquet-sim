# The strike among the hoops, the peg and the balls close by

**Status:** design and measurements, 2027-01-01. **Follows:** `2026-12-27-court-map-design.md`, which refused these
shots, and `2026-12-31-shot-played-design.md`, which tells of them.

## 1. Why

The user followed a few shots round the court and came to a ball in the jaws of hoop 2, which could not be played: "not
modelled yet". A stroke was worked out on an open lawn and only then rolled out on the court, so anything a ball met
before the mallet had done with it was refused. The user named the risks: a crush on the wire, and a push where another
ball is close. This is the first of four parts they were offered, and the one they approved ("Yes, build it").

## 2. How it is played

- **The open lawn first,** as before. Where no ball meets anything before the strike is over, that is the play, the same
  to the last bit.
- **Then among what was met.** Any hoop, the peg or a still ball on the straight way of a moved ball, from where it lay to
  where the strike left it, is put into the strike itself, and the strike is played again. That may meet more, so it is
  repeated until nothing met is left out (`src/lab/among.ts`).
- **As practised on the open lawn.** A push's lift is learned there and kept: a player has not practised the ball's way
  off a wire.
- **Told with the roll.** What a ball did at a hoop in the strike comes before what it did after, so that a hoop run
  partly or wholly in the strike is read as one.
- **The mallet after it.** A mallet thrown back off a ball held against a wire swings back until the hands bring it to
  rest (engine 0.75.0). Its finish was read before as already come, and the play stopped there.

Still refused: a ball off the court, and one lying where a wire, the peg or another ball stands. Where a shot is played on
from, a ball that rounding has put up to 0.2 mm into a wire is moved just clear of it.

## 3. The faults told

From the engine's judge (`src/engine/faults.ts`), by the [Laws of Association Croquet, 7th edition][laws]:

| Law | Told as |
| --- | --- |
| 29.1.5 | the mallet hit the ball with its edge, in a hampered stroke |
| 29.1.6 | the mallet hit the ball twice |
| 29.1.7 | still pushing the ball as it met another: a fault if it is seen or heard (29.2.7) |
| 29.1.8 | the ball was crushed against the wire or the peg, the mallet still on it |
| 29.1.9 | the ball lay touching a wire or the peg, and was hit into it |
| 29.1.10 | the mallet hit a hoop or the peg, which moved or shook a ball lying by it (since engine 0.77.0) |
| 29.1.11 | the mallet touched another ball |
| 29.1.13 | the croqueted ball did not move |

A ball that comes back off a wire on to the mallet once the strike is over, but before the mallet has stopped, is told as a
fault and its second hit is not played. Before, this was told only of the hoop or peg aimed at. (Since engine 0.77.0
the second hit is played where the mallet follows on to within reach of the hoop.)

## 4. What was measured

With rigid wires. They give since engine 0.76.0, which changes these figures: [wires that give in the strike](2027-01-01-wires-give-in-strike-design.md).

One ball, hit straight at a wire of hoop 1 at strength 0.6:

| From the wire | What happens |
| --- | --- |
| touching | hit into it (29.1.9) |
| 0.2 to 2 mm | a crush (29.1.8), from 1 mm with a double hit too |
| 3 to 20 mm | a double hit (29.1.6), no crush |
| 30 mm and more | comes back on to the mallet once the strike is over |

The Laws' commentary puts a real chance of a crush within 1 to 2 mm of the wire (C29.13.1), which this agrees with.

**The user's shot**, 28 mm short of hoop 2's middle and aimed 19° to the right, at 0.935: the ball clips a wire 8 ms after
it is struck, comes off it clear of the mallet and goes 5.1 m, with no fault. Aimed straight, it meets the wire squarely
and is hit twice.

A single ball takes about a second, twice that at the worst; a full or pass roll at a hoop 5 to 8 s, against 2 to 3 s in
the open.

## 5. Assumptions

- **Every other ball may still be roqueted.** The app keeps no record of a turn. A ball roqueted excuses a second hit and
  a push (Law 29.2.4), so with a ball already roqueted some faults would be missed.
- **A hoop or the peg met in the strike makes the stroke hampered** (Law 29.2.3), so that damage to the lawn is a fault.
  The Law goes by the swing and the stance, which are not looked at.
- **The wires stay rigid in the strike.** They give in the roll. (Until engine 0.76.0.)
- The peg is never scored: a ball pegged out is excused a crush on it (29.1.8), which the app cannot tell.
- The judge goes by association croquet's Laws. Golf croquet's own numbers and consequences are told where the lawn is
  set for it ([faults found by playing](2027-01-01-faults-by-playing-design.md)).

## 6. Not done

1. **A ball that has begun to run its hoop.** Done since: [a hoop run over more than one stroke](2027-01-01-partway-hoops-design.md).
2. **Wires that give** in the strike. Done since: [wires that give in the strike](2027-01-01-wires-give-in-strike-design.md).
3. **The mallet hitting the hoop**, and the fault of moving a ball by it (29.1.10). Done since: [the mallet hitting a hoop or the peg](2027-01-01-mallet-hits-hoop-design.md).

[laws]: https://worldcroquet.org/wp-content/uploads/2021/02/Laws-7th-Edition-master-new.pdf
