# A hoop run over more than one stroke

2027-01-01. The user: "Yes, build it", to remembering a ball partway through its hoop, the second of the four parts that
[the strike among hoops](2027-01-01-strike-among-hoops-design.md) §6 left. Until now a ball that went on through from
partway was told as having lain there, and never as having run the hoop.

## 1. What the Laws ask

From [Law 20][laws], read in full 2027-01-01. A ball partway through lies between the wires and shows out of the jaws on
both sides: its middle is within 38.1 mm of the hoop's (`hoopRunStart` and `hoopRunComplete` in `reference/laws.json`).

| Law               | What it asks                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------- |
| 20.1              | A ball starts to run once it shows on the far side, unless it ends the stroke back from there |
| 20.2.1            | It has run once it no longer shows on the near side, unless it comes back into the jaws       |
| 20.2.2            | It may finish in a later stroke or turn                                                       |
| 20.2.2.1          | But not once it is in hand for a croquet stroke that is played, even if it was not moved      |
| 20.2.2.2          | Nor once it is lifted                                                                         |
| 20.4.1            | One that came in from the far side must first come to rest clear of that side                 |
| 20.4.2            | One put in the jaws for a croquet stroke, showing on the far side, has not started            |

## 2. What is remembered

`Laid.partway` holds each ball left partway through a hoop it has started to run: the hoop, which way, and where the ball
lies. It is found by where the ball lies and not by which ball it is, so a ball moved by hand has lost it, and one joined
for a croquet stroke and taken off again without playing has not, as 20.2.2.1 has it. `runningOf` leaves out the
striker's ball in a croquet stroke. "Play on" carries it forward, whichever ball is played next, for a hoop may be finished
in a later turn; laying out a preset clears it.

The way a ball is running is the way it first came into the hoop in the stroke, even if it has been out beyond and come
back. Of one that lay partway already, only the record can say.

## 3. What is told

`courtRead` is given what each ball has running and gives what it has after.

| What the ball did                              | Deed       | In plain words                                                      |
| ---------------------------------------------- | ---------- | ------------------------------------------------------------------- |
| Stopped partway, the run started               | `jaws`     | stopping in the jaws of hoop 2, partway through running it          |
| Went on out of the far side                    | `finished` | finishing its run of hoop 2                                         |
| Came back out                                  | `back`     | coming back out of hoop 2, which it has to run from the start again |
| Came out, nothing known of how it got there    | `through`  | coming out of hoop 2, which it has run only if it went in from the other side |
| The same, the striker's in a croquet stroke    | `through`  | coming out of hoop 2, which it has not run, for it was placed there |

Put right on the way:

- A ball that stopped partway with its middle short of the wires was not told as in the jaws.
- One that rattled and came back out the way it had gone in was told as having lain partway.
- One that ran a hoop and came back round the outside of it was told as left in the jaws.
- The strike is now always part of what is read on the court, for a ball may pass a hoop in it without touching a wire.

## 4. Assumptions

- **No hoop is any ball's next one**, for the app keeps no score: a hoop is run either way, by any ball.
- **A ball put partway through by hand** has nothing known of it, and the player is told what it turns on.
- A ball nudged to make room for another counts as moved by hand.

## 5. Tried

In the app, 2027-01-01: the hoop from 2 m at strength 0.268 stops in the jaws of hoop 1. Played on from there, a swing of
strength 0.2 says "Blue went 2.2 m, finishing its run of hoop 1."

[laws]: https://worldcroquet.org/wp-content/uploads/2021/02/Laws-7th-Edition-master-new.pdf
