# The moving hoop: design

**Goal.** A ball off centre should run a hoop as often, and as far, as real ones do, and topspin should help it through.
The user's account is the outcome to meet: a ball that reaches the hoop without roll is less forgiving than one rolling,
and the spin may take a ball through after it has bounced back. §8 has the account in full, as put right on 2027-01-01.

**Status.** Built in engine 0.73.0 (`src/engine/movingHoop.ts`), and changed in 0.74.0 (§7), which has the figures that
hold now. §1 and §2 are the evidence on 0.72.1; §5 is what was first built and how it compared.

## 1. What is wrong now

Hoops are rigid, and a ball leaves an upright with 0.795 of its closing speed. That figure is for a ball dropped on a
steel plate set in concrete (`reference/friction.json`), and its note says that the hoop's own movement is left out.

Straight shots, hoop set to 1/16 in, distances past the hoop in cm:

| Test | Offset | Real hoops | Engine 0.72.1 |
|---|---|---|---|
| Ramp, heavy topspin | 0 mm | 510 | 504 |
| | 5 mm | 483 | none ran |
| | 10 mm | 350 | none ran |
| | 12 mm | 215 | none ran |
| | 15 mm | 105, 31.5, 29.5 (three hoops) | none ran |
| Pendulum mallet | 0 to 1.6 mm | up to 800 | 737 to 324 |
| | 9 mm | some ran, many stuck | none ran |
| | 12.4 mm | a few ran | none ran |

Sources: Croquet England, "Hoop Tests 2014" (https://croquet.org.uk/?p=tech/equipment/HoopTests2014), and the CA's draft
report of March 2013 (https://oxfordcroquet.org/tech/hoops/). The ramp figures from 0 to 12 mm are means of ten on the
unpainted Quadway. The reports warn of scatter, and that a track worn in the turf helped the later ramp balls.

## 2. Why

In the jaws the ball rattles between the uprights six or seven times in 10 to 30 ms. Rigid uprights turn its forward
speed into sideways speed and lose it. It keeps most of its spin, but the uprights' friction also lifts it, so it has
drifted out of line before the spin can grip the turf.

A lower bounce alone does not mend this. An elastic rod with a real hoop's leg (35 mm at the lawn, tapering over
215 mm), set in clay of 6 to 60 MPa, gives a bounce of 0.25 to 0.46. At 0.38 a topspin ball 5 mm off centre runs only
54 cm past the hoop, against 483.

Letting the uprights move does. Each upright was played as that rod, moving across and along the lawn, with the ball's
spin, its lift and the turf under it. No figure was fitted. Friction 0.15 stands for painted uprights, within the
sourced range of 0.11 to 0.5. Two aims 1 mm apart, cm past the hoop:

| Test | Offset | Ground 10 MPa | Ground 3 MPa |
|---|---|---|---|
| Ramp | 5 mm | 364, 291 | 417, 359 |
| | 10 mm | 86, 56 | 186, 145 |
| | 12 mm | 46, 0 | 96, 65 |
| | 15 mm | 0, 0 | 53, 32 |
| Pendulum mallet | 5 mm | 523, 438 | 533, 483 |
| | 9 mm | 129, 50 | 290, 203 |
| | 12.4 mm | 0, 0 | 79, 36 |

The tests were on damp loam in 2013 and on drying clay loam in 2014. The ramp still falls short at 5 to 12 mm, which
the worn track may explain; that is not shown.

## 3. Design

1. **The passage is played in time.** When a ball in free motion meets an upright, a new module plays it against both
   uprights in small steps until it is clear, as `impact/landing.ts` does for a landing, and hands the ball back.
2. **Each upright is a rod in turf,** reduced to the few modes that matter so that the viewer stays quick. The reduced
   rod must match the full one's bounce and the tables above.
3. **Hoops carry their own make and setting:** leg, metal and the ground's stiffness, so that hoops can later be set
   firm or loose. Friction stays the world's, one figure for every hoop.
4. **Nothing is scripted for spin.** Topspin must help only through its grip on the turf and the uprights.

## 4. Checks

- The two tables of §2, from the engine itself.
- From 2 m, hard: without top the ball stuns off centre; with top more of the same aims run.
- Strokes that meet no hoop stay bit-identical (`tests/lab/playPin.test.ts`), and energy is never gained.

## 5. As built (engine 0.73.0)

**The ground.** The 2014 results spreadsheet (https://www.croquet.org.uk/infra/HoopTestsResults-2014-04.xlsx, fetched
2026-12-27, SHA-256 `07d65727d7ef306c54cb1ab79c53a72313fe943bb2dfdeb128db8709723d7b12`) gives every run. Straight shots
at the six steel hoops, unpainted and without lead weights, the range of the hoops' means against the engine's mean of
five aims 0.6 mm apart, cm past the hoop:

| Offset | Real, means of the hoops | Engine, 10 MPa | Engine, 3 MPa |
|---|---|---|---|
| 1.6 mm | 473 to 758 | 637 | 641 |
| 3.4 mm | 338 to 655 | 522 | 536 |
| 6 mm | 135 to 353 | 229 | 365 |
| 9 mm | 29 to 188 | 8 | 125 |
| 12.4 mm | 0 to 36 | 0 | 6 |

Friction keeps its sourced 0.3, and the ground is the one fitted figure. 10 MPa was chosen of 3, 5, 10 and 20: at that
friction it has the smallest rms error against the hoops' means (48 cm; 65 at 3 MPa). Painted uprights ran further than
bare ones (335 against 166 cm at 9 mm), which a lower friction gives.

**Where it falls short.** At 9 mm real hoops let more through. The 2013 ramp runs, with heavy topspin, go much further
than the engine's: 483, 350 and 215 cm at 5, 10 and 12 mm, against 235, 21 and 0. 3 MPa halves the gap at 5 mm but does
not close it, and it lets hard shots without top run from 15 mm off, which the user's account rules out. The ramp's
worn track and damp ground may explain it; that is not shown.

**With and without top,** a hoop set 1/8 in wide, aims 1 to 19 mm off centre in 1.5 mm steps:

| Shot | Without top | Fully rolling |
|---|---|---|
| From 0.3 m at 4 m/s | runs to 10 mm, then stops at the hoop to 16 mm | runs to 13 mm |
| From 0.3 m at 7 m/s | runs to 11.5 mm, then stops at the hoop to 14.5 mm | runs to 16 mm |
| From 2 m at 4 or 7 m/s | runs to 11.5 and 13 mm | the same |

From 2 m the turf has rolled the ball by the time it arrives, whatever it started with, so the difference the user
describes there needs top beyond full roll, off the mallet. That is the next piece of work.

**Numerical settings.** Twice the modes, half the node spacing or half the time step move the means above by at most
14 cm. A passage costs 10 to 90 ms.

## 6. Assumptions

- Two balls in the jaws each meet their own copy of the uprights' swing; a ball pushed slowly against one in a passage
  is played as small blows, 0.5 ms apart.
- The peg stays rigid. So did a hoop met while the mallet was still on the ball, until engine 0.76.0:
  [wires that give in the strike](2027-01-01-wires-give-in-strike-design.md).
- An upright is met at the height of the ball's centre, and above the crown as at its top (§7). Until 0.74.0 it was met
  at the height of a ball on the turf, and the two uprights swung without regard to one another.
- A landing inside a passage takes no time, as everywhere in free motion.

## 7. Struck higher up, and joined by the crown (engine 0.74.0)

A jumped ball meets a wire well above the lawn, where it gives more. The engine now meets it there. Since what holds a
wire high up is the crown, the crown is played too: a bar of the upright's section joining the two tops. Before, it was
only half its mass on each. No figure was fitted for either, and the ground stays at 10 MPa.

How far a steady push moves one upright, µm/N, by the height of the push:

| Height | 46 mm, a ball on the lawn | 92 mm | 138 mm | 184 mm |
|---|---|---|---|---|
| Along the run | 3.3 | 5.3 | 8.2 | 12.0 |
| Towards or away from the other upright | 1.9 | 2.7 | 3.5 | 4.3 |
| Either way, without the crown | 3.6 | 6.1 | 9.8 | 15.0 |

**The crown changes balls on the lawn too.** Against the 2014 hoop tests of §5, cm past the hoop:

| Offset | Real, means of the hoops | 0.73.0 | 0.74.0 |
|---|---|---|---|
| 1.6 mm | 473 to 758 | 665 | 664 |
| 3.4 mm | 338 to 655 | 522 | 512 |
| 6 mm | 135 to 353 | 229 | 257 |
| 9 mm | 29 to 188 | 8 | 51 |
| 12.4 mm | 0 to 36 | 0 | 0 |

So 9 mm, which fell short, is now within the hoops' spread. The 2013 ramp runs were not played again.

**With and without top,** as in §5, how far off centre a ball still runs, 0.73.0 and then 0.74.0:

| Shot | Without top | Fully rolling |
|---|---|---|
| From 0.3 m at 4 m/s | 10 mm, 10 mm | 13 mm, 13 mm |
| From 0.3 m at 7 m/s | 11.5 mm, 13 mm | 14.5 mm, 16 mm |
| From 2 m at 4 m/s | 11.5 mm, 14.5 mm | 11.5 mm, 13 mm |
| From 2 m at 7 m/s | 13 mm, 14.5 mm | 13 mm, 16 mm |

A hard ball from 2 m without top therefore gets through from a little further off than it did. §8 takes that up.

**Numerical settings.** Twice the modes, or half the node spacing, move no mean in the 2014 table by more than 2 cm. A
passage takes about 40% longer on the lawn and 30% longer in the air.

**Jumps at angled hoops** are in the hoop and peg design, §3.

## 8. Smooth against hard (the user, 2027-01-01)

"Stops dead unless dead centre" was an exaggeration, the user says. The account now:

- A ball hit hard without top, close to the hoop, tends to lose a lot of speed in it or, slightly off centre, to stun in
  it and come back. Dead centre it goes through as if the hoop were not there.
- There is an advantage in playing the hoop smooth, so that the ball has time to roll. From further off it has the roll
  anyway, and it makes little difference.

The engine, a free ball starting with the 9% of full roll that the usual stroke gives, aims 1 mm apart, hoop 1/8 in wide:

| From | Leaves at | Reaches the hoop at | Runs from up to | Speed kept, 8 mm off | 12 mm off |
|---|---|---|---|---|---|
| 0.5 m | 3 m/s | 2.2 m/s, rolling | 15 mm | 43% | 4% |
| 0.5 m | 4 m/s | 3.3 m/s, 60% rolled | 12 mm | 42% | 8% |
| 0.5 m | 7 m/s | 6.6 m/s, 23% | 14 mm | 52% | 20% |
| 0.5 m | 9 m/s | 8.7 m/s, 17% | 16 mm | 56% | 28% |
| 2 m | 4 m/s | 2.6 m/s, rolling | 13 mm | 47% | none |
| 2 m | 7 m/s | 5.4 m/s, 84% | 16 mm | 60% | 18% |

At the same pace into the hoop, roll does help. Sent from just short of it at 7 m/s, a ball sliding runs from up to 14
mm and one rolling from 17 mm; 12 mm off they go 1.6 and 8.7 m past.

**So the engine agrees that roll helps,** that an off-centre ball loses most of its speed, and that from 2 m all but the
hardest hits are rolling. **It does not show the advantage of playing smooth:** the hard ball's pace makes up for the
roll it lacks. Nor does a ball slightly off centre come back; only one 17 mm or more off does, and that hit hard.

**Looked into the same day, in a copy of the engine; nothing was changed.** From half a metre, smooth is a ball
leaving at 3 m/s and hard one at 7 m/s:

| Tried | Smooth runs from up to | Hard runs from up to |
|---|---|---|
| As it is | 15 mm | 14 mm |
| The bounce falls with speed, as in `reference/friction.json` | 15 mm | 14 mm |
| The bounce 0.5 at every speed | 15 mm | 15 mm |
| The ground yields, as clay of 50 kPa | 15 mm | 17 mm |
| The wires grip less, friction 0.2 for 0.3 | 17 mm | 16 mm |
| The wires grip more, 0.5 | 12 mm | 12 mm |
| The hoop 1/16 in wide | 14 mm | 13 mm |
| The hoop 1/32 in wide | 10 to 13 mm | 12 mm |

None of them makes hard clearly less forgiving than smooth. The bounce hardly matters because a wire's give takes up
most of the blow. Ground that yields lets the wires spread, which helps a hard ball most. Yielding was capped at
Matlock's shallow resistance for clay (3 to 9 times its strength), from a textbook's account of it.

**How far a hoop moves** fits what is known. At 7 to 9 m/s the engine's crown moves up to 5 to 7 mm, and the upright 2
mm at the lawn. Samir Patel's photographs of one firm angled stroke (<https://oxfordcroquet.org/tech/hoopmove/>, read
2027-01-01 through a summarising reader) have them about 5 mm and 1.3 mm out of place just after the ball had left,
and more before. In the 2013 report (§1), twenty very hard strokes widened two hoops by 0.1 and 0.2 mm, so the ground
keeps little of each blow.

**What is left** is the player, not the hoop: from half a metre, 14 mm is an aim 1.6° out, and from a metre 0.8°.
Somebody who strays further when hitting hard misses more often, by an unchanged hoop. The user suspects that their
own aim does get worse when they hit hard (2027-01-01), so the hoop is left as it is. It is not shown: no source read
has a ball played at a hoop at more than one pace. A swing made by hand in the viewer sends the ball where the hand
strayed, so there it should come of itself.
