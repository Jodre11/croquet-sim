# The mallet hitting a hoop or the peg

**Status:** built in engine 0.77.0, 2027-01-01. **Follows:** `2027-01-01-wires-give-in-strike-design.md` (§7) and
`2027-01-01-strike-among-hoops-design.md` (§6, its third part).

## 1. Why

The mallet passed through hoops and the peg, and the app only guessed at which it would have met. So a fault a player
knows well could not be told: moving a ball by hitting the hoop it lies against. The user approved this part with
"Yes, build it", and described the fault as using the wire to drive a ball that leans on it.

## 2. The Law

Law 29.1.10 makes it a fault to move or shake a ball at rest by hitting a hoop or the peg with the mallet. Hitting
either is no fault by itself, and nor is swinging the mallet between the wires. The commentary (C29.15) gives two usual
cases: a hoop hit on the backswing, and one hit when aiming at a ball that rests on it. Golf croquet has the same
fault, Rule 11.2.9.

## 3. How it is played

- **What is met.** The head and the shaft meet round bars (`src/engine/impact/malletBars.ts`): a hoop's two wires and its
  crown, and the peg. Each is met where it is nearest, in the strike and in the follow-through.
- **The hoop gives** to the mallet as it does to a ball, by the one model in `hoopSwing.ts`. The peg stands still.
- **The hoop moves the balls by it.** In the strike this comes of itself. What the mallet deals the hoop afterwards is
  recorded (`FollowThrough.blows`) and dealt again in the roll, to every ball within 5 cm of its wires or reaching them
  within 0.1 s.
- **The mallet stops there.** Once it has hit a hoop or the peg and is swinging forward no more, it comes to rest. A hand
  that slips then is not told of as a slip.
- **Only what is near costs anything.** The play is repeated among a hoop only if the mallet comes within 1 cm of it. A
  stroke that comes near none is the same to the last bit.

A ball that comes back off a wire to a mallet following it is now really hit again, where that was only foretold.

## 4. What is told

- "A fault (Law 29.1.10): the mallet hit hoop 1, which moved or shook a ball lying by it", where a ball lay still and
  leant on what was hit, or was then touched by it before any other ball touched it. In golf croquet it is Rule 11.2.9.
- "The mallet hit hoop 1, which is no fault by itself", otherwise.
- "A fault (Law 29.1.10): the mallet hit hoop 1 on its way back, which shook the red ball leaning on it", where the
  backswing came against a hoop or the peg with a ball leaning on it, the striker's own included (built 2027-01-02). It
  is told of a swing that got no further too. What stopped the backswing is not told of again as met on the way through.
- A hoop or the peg the mallet is in as it reaches the ball was met on the way there. The fault is told if a ball leans on
  it, the striker's own included, which is the user's case. The shot is then played as if it had not been met, and the app
  says so.

## 5. The Law to read

Asked for by the user: every fault told gives its Law's number, and the Law can be opened and read. It is done as
[faults found by playing](2027-01-01-faults-by-playing-design.md) §4 has it, for both games, and this part adds its own
Law and Rule there.

## 6. Assumptions

None of these has been measured.

- The mallet meets a bar with a ball's restitution and contact time on a wire, for the head's mass, and without friction.
- The shaft is 25 mm thick.
- A ball within 0.5 mm of a wire or the peg leans on it, and is shaken when that is hit.
- A ball the hoop touches within 0.1 s of the mallet hitting it was moved by that.
- A hoop or the peg within 1 cm of the mallet's path makes the stroke hampered (Law 29.2.3).

## 7. Time

Rolls at a hoop take 4.3 s (half), 16.0 s (full) and 6.4 s (pass), against 4.0, 14.7 and 6.1 s before.

## 8. Not done

- How hard a hoop is hit on the backswing. The mallet stops at it, and the balls are played from where they lay. So only
  a ball leaning on it is told of, and not one a little way off that a hard knock would have moved.
- The player's feet, hands and body hitting a hoop.
- The app does not draw the hoop shaking.
