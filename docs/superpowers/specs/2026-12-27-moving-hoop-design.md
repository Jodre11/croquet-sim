# The moving hoop: design

**Goal.** A ball off centre should run a hoop as often, and as far, as real ones do, and topspin should help it through.
The user's account is the outcome to meet: from about 2 m a hard hit without top stuns in the hoop and stops dead unless
it is dead centre; with top the ball may bounce back and still run the hoop as the spin takes over.

**Status.** Evidence gathered on engine 0.72.1; nothing in the engine has changed yet.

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
3. **Hoops carry their own make and setting:** leg, metal, friction and the ground's stiffness, so that hoops can later
   be set firm or loose.
4. **Nothing is scripted for spin.** Topspin must help only through its grip on the turf and the uprights.

## 4. Checks

- The two tables of §2, from the engine itself.
- From 2 m, hard: without top the ball stuns off centre; with top more of the same aims run.
- Strokes that meet no hoop stay bit-identical (`tests/lab/playPin.test.ts`), and energy is never gained.

## 5. Assumptions and open points

- The default ground and friction are not settled. The 2014 results are published as a spreadsheet with every run, which
  would settle them better than the report's summary.
- Other balls near the hoop during a passage: the first version may keep today's rigid hoop when a second ball is in
  the jaws.
- The peg, and a hoop met while the mallet is still on the ball, stay rigid for now.
- Spin off the mallet is the next piece of work, not part of this one.
