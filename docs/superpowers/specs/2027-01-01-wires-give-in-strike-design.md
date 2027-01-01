# Wires that give in the strike

**Status:** built in engine 0.76.0, 2027-01-01. **Follows:** `2027-01-01-strike-among-hoops-design.md` (§6, its second
part) and `2026-12-27-moving-hoop-design.md`, which made the hoop give in the roll.

## 1. Why

A hoop gave when a rolling ball met it and was rigid while the mallet was still on the ball. So one wire was two different
wires, depending on when it was met, and the nearer a ball lay to it the more that mattered. The user approved this part
with "Yes, build it".

## 2. How it is played

- **One hoop, one model.** How a hoop swings was taken out of the roll's module into `src/engine/hoopSwing.ts`, and the
  strike (`src/engine/impact/integrate.ts`) uses the same. The roll is unchanged. A ball sent
  straight at a wire at 6 m/s comes back at 1.16 m/s from either.
- **Still until touched.** Until a ball touches one of its wires a hoop stands still and the strike is the same to the
  last bit as before. From then on its two wires swing together, under every ball that presses on them.
- **Carried on into the roll.** The strike often ends with the wire still bent and the ball where it stands at rest. The
  ball is no longer moved off it: the roll goes on from the hoop as it is swinging (`ImpactRun.hoops`).
- The peg stays rigid, as does a hoop given no make.

## 3. What changed

One ball, hit straight at a wire of hoop 1, from how far off each fault is given (mm; the gaps tried were 0, 0.5, 1, 2, 3,
5, 6, 7, 8, 10, 15, 16, 18, 20, 30 and 50, the finer ones only with wires that give):

| Strength | Crush, rigid | Crush, giving | Double hit, rigid | Double hit, giving |
| --- | --- | --- | --- | --- |
| 0.3 | to 1 | to 6 | 1 to 20 | 0 to 20 |
| 0.6 | to 2 | to 8 | 1 to 30 | 0 to 30 |
| 1.2 | to 3 | to 18 | 2 to 50 | 0 to 50 |

A wire that gives takes the ball with it and is slow to send it back, so the mallet catches the ball still against it.
Beyond 2 to 3 mm the stroke was a fault before too, a double hit; what is new there is that a crush is told as well.

The ball comes back less far: at strength 1.2, 0.3 to 0.9 m from within 15 mm, where a rigid wire sent it 0.6 to 4.5 m.

The user's place in the jaws of hoop 2, at three strengths, the distance gone forward:

| Aim | Strength | Rigid | Giving |
| --- | --- | --- | --- |
| 19° right, theirs | 0.3, 0.6, 0.935 | 1.9, 2.9, 4.2 m | 1.9, 3.6, 5.4 m |
| 9° right | 0.3, 0.6, 0.935 | 0.0, 0.8, 1.2 m, each hit twice | 1.1, 2.5, 3.8 m, no fault |
| straight at the wire | 0.3, 0.6, 0.935 | 0.2, 1.0, 1.5 m, each hit twice | 0.6 m hit twice; 1.1 and 2.0 m, no fault |

So a ball that catches a wire on its way through is helped, and one played squarely at a wire from close by is a fault
either way.

## 4. Where it may be wrong

The Laws' commentary puts a real chance of a crush within 1 to 2 mm of the wire (C29.13.1). The rigid wire agreed with
that; this one gives a crush from several times as far when the ball is hit straight at the wire. The commentary may have
a player's usual angle in mind, or a firmer hoop than this one, whose ground is fitted to the 2014 hoop tests in the roll
(moving hoop design §5). Neither is shown. Nothing was tuned to close the gap.

## 5. Assumptions

- The hoop's make and ground are the roll's. No figure was fitted for the strike.
- Two balls among the wires at the end of the strike each roll on with their own copy of the swing, as in the roll.
- The app does not draw the wire bending.

## 6. Time

Rolls at a hoop take as long as with rigid wires: 4 s for a half roll, 15 s for a full roll and 6 s for a pass roll, at
strength 0.5 from 16 cm. A single ball takes 0.4 to 2.5 s. The slowest found, about 1 mm from a wire at strength 0.6,
takes 8 to 11 s: the ball rolls slowly back on to the mallet half a second later, and the strike is played again up to
there and beyond.

## 7. Not done

The mallet hitting the hoop, and the fault of moving a ball by it (29.1.10). Done since: [the mallet hitting a hoop or the peg](2027-01-01-mallet-hits-hoop-design.md).
