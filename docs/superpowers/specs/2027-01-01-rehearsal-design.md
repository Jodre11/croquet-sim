# Rehearsing a game

**Status:** design, 2027-01-01; §2 to §5 built, §6 and §7 not yet. **Follows:** `2026-12-28-three-stages-design.md`,
whose "Play on" this goes on from, and `2027-01-01-strike-among-hoops-design.md` (pull request 135).

## 1. Why

The user, 2027-01-01: the first point of a game mode is to go on from shot to shot, from any position, with every
possible fault flagged, so that they can rehearse a game, run through what can happen in one, and judge how usable the
app is.

So the rehearsal tells and offers, and enforces nothing: there is no turn, score or winner. Those belong to the games
that follow (§8).

What stands in the way, in the app as it is:

| In the way | Answer |
| --- | --- |
| Shots refused at hoops and close to other balls; faults not told | Pull request 135, but for one fault (§5) |
| Blue is always the striker's ball, unless another is joined to a ball | Play any ball (§2) |
| A ball that was hit is not told of, and has to be dragged to for croquet | §3 and §4 |
| No way back from a wrong move, and the balls are lost when the app is closed | §6 and §7 |

## 2. Playing any ball

- **In the aim,** a ball chosen that is on its own and not the striker's has a button beside its name: "Play red". It is
  then the striker's ball, and the one before lies where it was, as one of the others.
- **On the yard-line.** Both come in to the yard-line if they are nearer the boundary: the old one because its turn is
  over (Law 14.1), the new one because it has to lie there already (Law 14.2). From the start of an association match
  this also puts red, black and yellow on A-baulk, in front of where they wait.
- **The aim** of a ball newly taken up is at the peg, so that the view is always up the court (assumed). The shot is the
  usual single ball.

In code: `struckBy(laid, i)` in `src/lab/laid.ts`, beside `playedOn`. `Laid.order` already carries which ball is which,
so the engine and the views need nothing.

## 3. After a shot: "What next?"

"Play on" opens a panel over the shot, in place of going straight to the aim. It has what came of the shot, in the words
told now, and these buttons, each at least 48 px high and always in this order:

1. **"Take croquet from red",** one for each ball the striker's ball hit, in the order it hit them. None where it hit
   none.
2. **"Play blue again",** from where it lies.
3. **"Play red", "Play black", "Play yellow":** as §2.
4. **"Put the balls back",** to play the same shot again.
5. **"Back to the shot",** to watch it again.

The first four go to the aim, or for "Put the balls back" to where the shot was played from. Nothing is greyed out or
hidden for being against the Laws.

**Why a panel:** the screen after a shot has four buttons already, which take two rows on a phone. It costs one more
press when the same ball is played again.

**Why each ball hit:** in a turn croquet is taken from the first *live* ball hit (Laws 17.1, 17.2.1 and 18.2.1), and
which are live depends on the strokes before. The rehearsal keeps no turn, so the player picks.

**Taking croquet** puts the striker's ball against the other, on the side it came from, aimed straight through both.
That is `broughtTo`, as if it had been dragged there, so the other ball is on or inside the yard-line. The player then
takes it round and aims as now. It is not offered from the ball just croqueted, which is dead (Law 18.6), nor where
there is no room.

The striker's ball is not put where a hoop's wire, the peg or another ball is: it goes as little further round as clears
them. It is then what a drag moves, for it is taken round first, and the aim comes last (assumed). In code:
`croquetFrom(laid, i)`.

The aim has the same button beside "Play red", for a ball laid out by hand: "Take croquet from red". It is there only
while no balls are joined.

## 4. What a ball hit

`FramedPlay` has `hits` (`src/lab/hits.ts`): which two balls met, by their place in a frame, the one that hit the other
first, and when. The faster of the two as they met is the one that hit.

- From both parts of the play. In the roll they are the engine's `ball-ball` events that are not `resting`; in the
  strike they are in the impact's timeline, which `withStrike` does not carry over (`metInStrike`).
- The first meeting of each pair only, and none of a pair that lay joined as the stroke began. The striker's ball and a
  cannon's third lie as little as half a millimetre apart, but are not joined: that is a hit.
- None once either ball has left the court or met the top of a hoop: nothing after that is to be believed (`courtRead`).

It is told among what the ball did, in order: "Blue went 6.2 m, hitting red and running hoop 2." The word is "hitting",
not "roqueting", because a roquet needs a live ball.

## 5. Faults

Pull request 135 tells all that the engine judges, but for Law 29.1.13: playing away from the croqueted ball, or failing
to move or shake it. That is added: "the croqueted ball did not move". The aim stops at a split of 89°, so it should be
rare.

A shot played from the swing's detail does not say what came of it while it is shown. The panel of §3 mends that, for
both ways of playing.

A fault changes nothing, as now: the player decides whether to put the balls back. In a game that is the opponent's
choice (Law 29.3.2).

The user has since asked that nothing is pointed out before a shot, that a try which fails counts, and that the Law can
be read: [faults found by playing](2027-01-01-faults-by-playing-design.md).

## 6. Undo

One button in the aim, above the views, with what it takes back: "Undo blue's shot", "Undo moving red", "Undo playing
black" or "Undo the new lawn". It is always there, pale with nothing to take back, lest the views move as it comes.

- **A step** is anything that changes where a ball lies or which is the striker's: a shot played on from, a ball moved,
  a ball taken up, croquet taken, balls joined or parted, or a lawn laid out. A drag is one step, and so is a run of
  small turns. Turning the aim or changing the set-up is none, and nor is a drag that comes back to where it began.
- **A ball has been moved** once it is 1 mm off, or has been given a small turn, for a croquet stroke's balls shift a
  little with its aim.
- **It brings back** the balls, the aim, the shot, its set-up and its swing as they were before, so that a shot can be
  changed and tried again.
- **It goes back to the start of the visit,** up to 200 steps (assumed). There is no redo (assumed): a shot can be
  played again, but not with the very same swing.

In code: a list of what `App.svelte` holds of a shot (`shot`, `own`, `stroke`, `place`, `placed`, `others`, `order`,
`partway`, `position`, and what is chosen to be moved). All of it is replaced and never changed in place, so a step costs
little. The one kept as a pointer goes down, `before`, is the same thing. The list and its rules are in a module of their
own, `src/viewer/steps.ts`, tested without the screen.

## 7. Kept between visits

Where the four balls lie, the aim, which is the striker's, and the lawn's speed are kept on the device after each step.
The app opens with them, on the aim, with the shot's usual set-up.

- **This changes a decision of the user's** (2026-12-28), that the app opens as a match starts. It still does the first
  time, and "start of an AC match" among the presets goes back to it, which can be undone. (Assumed: a rehearsal broken
  off is more often to be gone on with.)
- What is read back is checked: four different balls, all on the court, none overlapping another, a wire or the peg, and
  only joined as the app joins them. Otherwise it is dropped, and a match starts.
- Nothing is kept of a ball still being dragged, nor of a lawn that would be dropped: the last that would not be stays.
- The set-up, the swing and the steps to undo are not kept.

In code: `src/viewer/keptLawn.ts`, with `mayLie` in `src/lab/laid.ts` for where the balls may lie.

## 8. Not in it

- **Turns, live and dead balls, hoops in order, clips, scoring and pegging out:** the games'. All four balls stay on the
  lawn.
- **A ball partway through its hoop** (Laws 20.2.2 and 20.4.1) was built apart
  (`2027-01-01-partway-hoops-design.md`). `Laid.partway` is carried on by both of §2's and §3's ways to go on, by undo and
  by what is kept between visits.
- **Golf croquet's boundary,** where a ball that goes off is put back where it left: it comes with golf croquet. Until
  then the yard-line is used whatever the lawn is set for, and each ball of its start has to be dragged to corner IV.
- **Balls that block each other on the yard-line** (Law 15.2) should be placed touching. They are put just clear, as
  now, and a cannon that would make is joined by hand.
- **Smaller lawns,** and how long a roll takes to work out.

## 9. Order of work

Each is a pull request of its own, usable when merged:

1. **Any ball, and what next:** §2 to §5.
2. **Faults found by playing,** added on the day (§5).
3. **Undo:** §6.
4. **Kept between visits:** §7.

Tests:

- `tests/lab/laid.test.ts`: taking up each ball in turn, near the boundary, and out of joined balls.
- `tests/lab/hits.test.ts`: a hit in the strike, one in the roll, a croquet stroke's two balls left out, one after a
  ball has gone off.
- `tests/viewer/steps.test.ts`: what is a step, a drag as one, and back to the start.
- Reading back what was kept: whole, damaged, and from a lawn that cannot be.

**Done when** the user can do this by touch, dragging only to aim and to go round a ball: play the four balls in from
the start of an association match; roquet, take croquet and go on to run hoop 1; stop in its jaws and play on from
there; send a ball off and play it from the yard-line; commit a fault and put the balls back; undo all of it; and close
the app and go on. It is checked on a desktop, a tablet and a phone.

## 10. Sources

[Laws of Association Croquet, 7th edition][laws]: Laws 14.1, 14.2, 15.2, 17.1, 17.2.1, 18.2.1, 18.6, 20.2.2, 20.4.1,
29.1.13 and 29.3.2.

[laws]: https://worldcroquet.org/wp-content/uploads/2021/02/Laws-7th-Edition-master-new.pdf
