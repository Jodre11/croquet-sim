# Faults found by playing, and the Laws to read

**Status:** built, 2027-01-01. **Follows:** [the rehearsal](2027-01-01-rehearsal-design.md) §3 and §5, and
[capturing the swing](2026-12-31-swing-capture-design.md) §8, which it changes.

## 1. What the user asked for (2027-01-01)

- Faults are not to be pointed out beforehand. A player may try a shot that cannot be played, or would be a fault. It is
  then blocked, or the fault is committed, and it counts as their shot.
- That is association croquet. In golf croquet such a try may be made again, as its rules say.
- When a fault is committed, the player is given the rule and its number, and can read the wording.

## 2. Nothing said beforehand

Gone from the screen before a swing: what is in the way of the backswing and how much strength there is room for, the
missing strength marks and arcs, the shot refused for want of room, and the set-up's "the mallet is in the ground here".

What is in the way still stops the mallet:

- **Once the mallet has come against it** the screen says so: "Your mallet is against hoop 1". It has when the hand goes
  on about 5 cm past where the mallet stops (assumed).
- **Some room** gives a short swing. It is played, and the words after it say why it was short.
- **No room** (under 0.05 rad, about 4.5 cm) and the ball is not reached: "Blocked: hoop 1 left no room to swing the
  mallet back, so it did not get to the ball." It is a try only once the hand swings through at the ball, or lets go.
- **A mallet set up in the ground** is blocked by it in the same way.
- **Another ball that the mallet comes against on the way back** has been touched, which is a fault in both games.
- **A hoop or the peg that it comes against** is no fault of itself. With a ball leaning on it that ball is shaken, which
  is one in both games (Law 29.1.10, Rule 11.2.9).

The swing's detail, and the comparison with filmed clips, still show all of it beforehand. They are for looking into a
shot and not for playing one (assumed).

A shot that the app cannot work out is not the player's doing. It says that it cannot play it, and the shot does not
count.

## 3. A ball missed, or not reached

| | Association croquet | Golf croquet |
| --- | --- | --- |
| Missed or blocked, touching nothing | the player's shot (Law 8.3.3) | no stroke: swing again (Rule 6.3.2) |
| The same, another ball touched | a fault (Law 29.1.11) | a fault (Rule 11.2.8), which makes it a stroke |
| The same, a ball shaken by the hoop it leans on | a fault (Law 29.1.10) | a fault (Rule 11.2.9), which makes it a stroke |
| What follows a fault | the turn ends; the opponent chooses whether the balls go back (29.3) | the other side chooses, and plays next (11.4) |

One that counts opens "What next?", with "Swing again" in place of "Put the balls back", as no ball has moved. One that
does not count leaves the player at the swing. Practice swings over the ball are neither, and a swing stopped on purpose
is free in both (Law 8.4).

The lawn's own setting says which game it is. Set for both, it is told by association croquet (assumed).

## 4. The Laws to read

Each fault is told with its number: "A fault (Law 29.1.6.2): the mallet hit the ball twice." Below it is a button for
each Law or Rule told of, "Read Law 29.1.6.2". It opens what the Law comes to in plain words, its wording, and a link
that opens the published book at that page. `src/viewer/rules.ts` holds them, and `src/viewer/Rules.svelte` shows them.

The wording shown is what `reference/laws.json` already quotes. For Laws 8.3.3 and 29.3, and for all of golf croquet's
Rules, there is only the app's own words and the link, for the books are not ours to copy out.

The app enforces nothing. After a fault the balls may be put back or played on from, whichever game it is.

## 5. Put right on the way

- **Damage to the lawn** was called a fault in every croquet stroke. Law 29.2.3 limits it to hampered strokes, jumps and
  groups of three balls or more. A hammer is taken as hampered (assumed). In golf croquet it always is one (Rule 11.2.10).
- **Golf croquet** has no fault for a croqueted ball that does not move, so none is told there.
- **Golf croquet has no roquet** (2027-01-02). Law 29.2.4.1 excuses a second hit once the ball has made a roquet; Rules
  11.2.4 and 11.2.6 have no such excuse, so a ball driven at another just in front of it is a double hit there.

## 6. Left out

- The commentaries on both books.
- Golf croquet's rule on touching balls (11.3.3), by which some faults count only if seen: the engine judges them as
  association croquet does.

## 7. Sources

| Book | Read | SHA-256 |
| --- | --- | --- |
| [Laws of Association Croquet, 7th edition][laws] | 2027-01-01: 8.3, 8.4, 29.1 to 29.3 | `6543e9d9df076c57087ebe84454b55d55b3f9916de872d8b5f2e09e7416a3fd7` |
| [WCF Rules of Golf Croquet, 6th edition, 2022][rules] | 2027-01-01: 6.3, 11.2 to 11.4 | `cfe0bcefb86c89ce0af030171d5bd348f72eaacad48f6ee66d15276e9dee7a5a` |

[laws]: https://worldcroquet.org/wp-content/uploads/2021/02/Laws-7th-Edition-master-new.pdf
[rules]: https://croquet.org.nz/wp-content/uploads/2022/09/CNZ-2022-GC-Rules-web-high-res.pdf
