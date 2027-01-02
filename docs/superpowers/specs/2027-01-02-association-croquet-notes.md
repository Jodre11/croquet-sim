# Notes towards a game of association croquet

**Status:** notes, 2027-01-02. **Designed since:** [association croquet](2027-01-02-association-croquet-design.md), which
leads wherever the two differ. Still to come here: what playing golf croquet taught (§6). **From:** [the user's
ideas](2027-01-02-game-ideas.md), which hold their own words.

What has a Law's number was looked up for the notes linked here. What is marked † is from memory, and has to be read in
the Laws before it is designed.

## 1. What the user has settled

- **Two sides** of one or two players, each player with their own grip and top hand. Saved players and guests.
- **Clips** on the hoops show which is next for each ball.
- **At the start of a turn** the balls lie where they lie, and the player picks which to play.
- **Bisques:** the player chooses when to take one, and whether a half or a whole.
- **The aim starts somewhere sensible,** at the likely roquet or hoop. Where there is a choice, the app asks.
- **Nobody is warned** of a mistake that the opponent may not warn them of. They make it, and are told after.
- **Cheltenham's winter rules** come later: a bisque a turn for each three hoops a side is behind.
- **No mallets of their own,** for now.

## 2. How it differs from golf croquet

| | Golf croquet, as built | Association croquet |
| --- | --- | --- |
| A turn | One shot | As many as the player earns: a roquet earns croquet, and croquet and a hoop each earn one more † |
| Whose ball | The app says | The player chooses, as the turn starts |
| Next hoop | One for all | One for each ball, so a clip for each |
| A point | For the first ball through | For each ball at its own hoop, a ball peeled through included † |
| The end | More than half of the points | Both of a side's balls round and pegged out, 26 points † |
| Balls off the lawn | Back where they crossed | In to the yard-line |
| After a fault | The other side chooses, and plays next | The turn ends, and the opponent chooses whether the balls go back (Law 29.3) |
| A miss | May be swung again | Is the shot (Law 8.3.3) |
| Extra turns | An extra stroke, with the ball just played | A bisque, after a turn of one's own and with the same ball (Laws 42.1, 42.3.1); no point in a half |

The twelve hoops and their directions are the same twelve (`TWELVE` in `src/match/golf.ts`), then the peg †.

## 3. What is there to build on

- **Practice already has the strokes:** croquet from any ball that was hit (`croquetFrom`), cannons, the yard-line
  (`struckBy`, `playedOn`), a ball partway through its hoop, and what hit what (`hits`).
- **Golf croquet has the match around them:** the set-up page, players, the bar, the score, the questions after a shot,
  taking back a shot, and keeping a match between visits.
- **Worth copying:** the Rules in one module with no screen in it, and a game kept as the list of what was done, from
  which everything else is worked out. Taking back a shot is then leaving off the last one.
- **To change:** golf croquet's list is of turns of one shot. Here it would be of strokes and choices: the ball taken
  up, each shot, a bisque, the opponent's answer to a fault.
- **New for the engine:** a ball pegged out leaves the lawn, so a game can go on with three balls or two. Golf croquet
  has shown that the lawn can hold fewer than four, while some wait off it.

## 4. Where it will be hard

1. **Choices that give the game away.** Offering croquet only from a live ball, or aiming only at one, tells the player
   what the opponent may not say (Law 23.3). Golf croquet hardly had this: only offside. Assumed so far: a dead ball that
   is hit is offered for croquet like any other, and nothing marks it.
2. **Who points a mistake out.** Offside is called by the other side, as the user ruled. The same may be right for
   croquet taken from a dead ball and for a wrong hoop, or the app may tell of them once they are made. What can be put
   right, and until when, is in the Laws on errors †.
3. **The clips are part of it.** They show a player their next hoop, and a player may still forget. A hoop run out of
   order scores nothing, and the clip stays where it is.
4. **Many more shots to a turn.** A good break is dozens, so the presses between shots matter more than in golf croquet.
   The panel after a shot should need one press for the usual thing, without saying which that is.
5. **Setting up a croquet stroke** on a phone: going round the ball, then the aim, then the shot. It is the slowest thing
   in the app now.
6. **Lifts** (wiring †, and the advanced game's †) need the app to judge what a ball can hit, which nothing does yet.

## 5. A possible order

Each usable when merged, and to be settled in the design:

1. **Level singles:** choosing a ball, roquet, croquet and the shot after, hoops by ball, turns ending, the four first
   turns from the baulks †. No lifts, and no pegging out until step 3.
2. **Clips,** in every view and on the map, by the pegs' drawing in `src/viewer/match/marks.ts`.
3. **Peeling, pegging out** and the end of the game.
4. **Mistakes:** croquet from a dead ball, a wrong hoop, and the opponent's say after a fault.
5. **Doubles,** each player with a ball of their own (Law 2).
6. **Bisques** and half-bisques, from the handicaps that saved players have. Those are golf croquet's; association
   croquet's are another scale †, so a player needs both.
7. **Lifts:** wiring, then the advanced game.
8. **Short croquet,** smaller lawns and Cheltenham's winter rules.

## 6. What playing golf croquet teaches

For the user's own findings as they play. What the trial games by script showed on 2027-01-02, for want of a person:

- **The lawn has to be on the first screen.** On a phone the words of advice pushed it off, so they are folded away now.
- **An open question has to close with its turn,** or it can be answered after the next shot.
- **A game of 7 points took 84 and 94 turns,** by a script that plays badly. Association croquet will be longer, so going
  on with a kept game matters more.

Worth watching for, as it bears on §4:

- How many presses lie between one shot and the next, and which feel wasted.
- Whether the aim starts where it should, and how often it has to be turned a long way.
- Whether it is always plain whose turn it is as the device is handed over.
- Whether "Call offside" is found, and feels like the player's own to use.
- Whether the pegs on the hoops can be read at a glance, for four clips will be harder.

## 7. To ask the user, in the design

1. Who points out croquet from a dead ball, or a wrong hoop: the other side, as with offside, or the app once it is done?
2. Which version first: level singles, as above, or the handicap game that a club plays most?
3. Whether the aim may start at a live ball when there is more than one, or at none until the player picks.
4. Cheltenham's "alternate player": by turn or by stroke, and whether the lead is counted afresh after each bisque.
