# Shots at a hoop and the peg: design

**Date:** 2026-12-27. **Status:** built. **Roadmap:** ball–hoop and ball–peg contact, after the ball–ball stages.

## 1. What was missing

The engine already plays hoops that give when struck (2026-12-27-moving-hoop-design.md) and a rigid peg. The lab and the
viewer played every stroke on an open lawn, so no stroke could be tried at either.

## 2. The model

Nothing was added to the engine. The lab gains one input, `StrokeExtras.goal`, for any stroke:

- `kind`: a hoop or the peg.
- `ahead`: how far on along the aim it stands. Closer than about 0.4 m, the user says, "the swing is blocked by the
  hoop", and it takes the glancing shot (2026-12-27-glancing-shot-design.md).
- `across`: how far off the aim it stands.
- `turn`: how far off straight the hoop is. Turning it keeps the ball as far clear of the near wire.

The play then says of each ball whether it ran the hoop, stayed in the jaws or did not run, or whether it hit the peg;
whether it touched a wire; and how far beyond or short it stopped. A rush or a croquet stroke may be played at one too, so
peels need nothing of their own.

Four shots start from it: a hoop from 2 m with top, a hoop 30° off straight from a yard, a straight peel, and the peg
from 5 m.

## 3. Against the sources

**Angled hoops.** Coaches say to "just miss the near wire" (Oxford University Croquet Club,
<https://users.ox.ac.uk/~croquet/coaching/intermediate/intcoach03.shtml>). The CA's draft report of March 2013
(<https://oxfordcroquet.org/tech/hoops/>), whose authors call it inconclusive, finds how far off straight a ball so aimed
still runs. Both read 2026-12-27 through a summarising reader. The engine plays a ball rolling truly at 2, 4 and 7 m/s:

| | Runs up to | Fails by |
|---|---|---|
| Standard hoops | 45° to 50° | |
| Quadway hoop | 40° | 45° |
| Engine, hoop 1/8 in wide, ball 0.5 mm clear | 45° to 50° | 46° to 51° |
| Engine, hoop 1/16 in wide, ball 0.5 mm clear | 40° to 47° | 41° to 48° |
| Engine, 1/8 in wide, ball 6 mm clear | 42° to 43° | 42° to 44° |

Nothing was fitted. The engine's figures are 0.74.0's, in steps of 1°; in 0.73.0 the first was 43° to 47°, and the
change (moving hoop design §7) brought it to where the standard hoops' is. A ball could pass without touching only up to
about 14° (1/8 in wide), so past that this tests the moving hoop. Less roll takes a little off the angle: skidding, the
engine's ball runs up to 45° or 46°.

**Jumped at an angle.** Good jumpers are said to choose a jump for an angled hoop, as it goes more easily (the user,
2027-01-01). Each ball was sent to miss the near wire by 0.5, 2, 4, 7 and 10 mm, on a 10 s lawn, and this many of the
five ran in engine 0.74.0, where a wire gives by the height it is struck at (moving hoop design §7). All ran at 30°; none
at 55° or 60°.

| | Leaves at | From 0.5 m: 40°, 45°, 50° | From a yard | From 1.5 m | Of 15 at 45°, before |
|---|---|---|---|---|---|
| Single ball, strength 1 | 4.0 m/s | 3, 1, 0 | 4, 2, 0 | 4, 3, 0 | 6, was 2 |
| Single ball, 1.25 | 7.4 m/s | 4, 2, 0 | 4, 2, 0 | 4, 2, 0 | 6, was 2 |
| Single ball, 1.5 | 9.2 m/s | 4, 2, 0 | 4, 2, 0 | 4, 3, 0 | 7, was 2 |
| Jump, 1, rising 31 mm | 2.4 m/s | 5, 2, 1 | 4, 1, 0 | 5, 2, 0 | 5, was 1 |
| Jump, 1.2, rising 85 mm | 3.9 m/s | 5, 4, 2 | 5, 3, 1 | 4, 2, 0 | 9, was 3 |
| Jump, 1.4, rising 130 mm | 4.8 m/s | 5, 3, 1 | 5, 3, 0 | 5, 3, 1 | 9, was 5 |

So everything goes through an angled hoop more often than it did, and a jump more often than a ball on the lawn: at 45°
nine in fifteen for a good jump against six or seven, and at 50° a few jumps where no other ball runs. That is the way
the user says it goes. Whether it is as much as players find is not known: no source has been read for it.

**The user's 40 cm.** The model's follow-through at usual strength ends 0.3 m past the ball's start; a hard one's
reaches 0.6 to 0.7 m, and so a hoop 40 cm on. The viewer says so, but does not play the clash.

## 4. Open points

- **The peg's rebound has no measurement.** From 5 m at the usual strength the ball comes back 0.8 m. Its bounce is a
  ball's on wood (`reference/friction.json`), and the peg stays rigid.
- **A ball at the hoop while the mallet is still on it** was refused until 2027-01-01, and is now played, against rigid
  wires (`2027-01-01-strike-among-hoops-design.md`).
- **The mallet striking the hoop** is not played, nor a jumped ball striking its top, the engine's hoop being two wires.
  The viewer says where either happens.
