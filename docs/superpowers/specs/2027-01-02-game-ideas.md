# Ideas for playing a game

**Status:** the user's ideas as they give them, from 2027-01-02, to design the game from. Nothing here is built.
**Designed:** [golf croquet](2027-01-02-golf-croquet-design.md), which comes first (the user, the same day).
**And then:** [association croquet](2027-01-02-association-croquet-design.md), from that, these and
[the notes](2027-01-02-association-croquet-notes.md) between.
**Follows:** `2027-01-01-rehearsal-design.md`, whose §8 leaves turns, clips, scoring and pegging out to the games.

## Players and sides (the user, 2027-01-02)

- A match has 2 to 4 players, in two sides of 1 or 2.
- Each player has their own grip and their own handedness.
- **Not their own mallet, for now** (the user, the same day, after [the assessment](2027-01-02-mallet-assessment.md)):
  everyone plays with the one built in. It may not be very useful anyway.

### What the app has now

| For each player | Now |
| --- | --- |
| Grip, which hand is on top, centre or side style | One choice for the whole app (`Holding` in `src/viewer/grips.ts`). It does not change the shot: it is drawn, and the top hand sets which side the swing's button is on |
| Mallet | One, built in (`MALLET` in `src/engine/swing/profile.ts`). The player cannot change it |

## Saved players and guests (the user, 2027-01-02)

- The app keeps a list of players with their grip and handedness, as these seldom change.
- Someone not on the list is added for the round as a guest. Some players are saved, and some are always guests.

Assumed, until the user says otherwise:

- A match is set up by picking from the list, or "Add a guest".
- A guest starts with the usual grip, which can be changed, and is forgotten when the match is over.
- A guest can be saved to the list at any time, so nothing has to be decided when they are added.
- A change to a saved player's grip during a match is kept for next time.
- A match not finished keeps its guests, so that it can be gone on with.
- The list is kept on the device only, as the lawn is (`src/viewer/kept.ts`), so another device has its own.

## Pegs and clips on the hoops (the user, 2027-01-02)

- **Golf croquet:** a peg goes on a hoop once it is won, showing which side won it.
- **Association croquet:** clips on the hoops show which hoop is next for each ball.

Nothing of either is drawn now. `src/viewer/draw.ts` draws the centre peg with the extension that holds its clips.

Assumed, until the user says otherwise:

- They show in every view that draws the hoops, the lawn map included, where they have to be big enough to read.
- The app moves them itself as hoops are run and won.

What the books say:

- **Association croquet** (Law 5.4.2): a clip of each ball's colour is on its next hoop or the peg, on the crown for the
  first 6 hoops and on an upright for the last 6. It is taken off when the hoop is run and put on the next at the end of
  the turn, and leaves the court with a peg point.
- **Golf croquet** (Rules 4.2.6 and 7.8): "scoring clips" in two sets, one blue or black and one red or yellow, put on
  the hoop by the side that scored it.

## The score, and the flow of a match (the user, 2027-01-02)

- **A small score** somewhere on the screen, perhaps at the top right of the map. More work on the screen comes soon.
- **Fewer choices between shots** than in the rehearsal: play follows the game and its rules.
- **Golf croquet:** the balls take turns.
- **Association croquet:** the balls lie where they lie, and at the start of a turn the player picks which to play.
- **Bisques:** the player chooses when to take one, and whether a half or a whole, by the rules for them.
- **The aim starts somewhere sensible.** The app knows which ball is next, or asks where there is a choice, and then
  faces the player at the likely roquet or hoop. Having to turn round from facing off the lawn every time is annoying.

### What the app does now

Playing the same ball again keeps the way the last shot was aimed (`playedOn`), so after a shot up the lawn the player
may well face off it. Another ball taken up is aimed at the peg (`struckBy`). Neither knows the next hoop, for there is
no score.

### What the books say

| | Association croquet | Golf croquet |
| --- | --- | --- |
| Whose ball | Either of the side's, chosen as the turn starts; in ordinary doubles each player has their own | Blue, red, black, yellow in order (Rule 1.2.1) |
| The extra turn | A bisque, after a turn of one's own and with the same ball (Laws 42.1, 42.3.1). No point is scored in a half (42.1) | An extra stroke, with the ball just played (Rules 20.5.1, 20.5.2) |
| Saying so | Before playing it, and it may be changed until a stroke is played (42.4.1, 42.4.2) | The other side is warned before they play (20.6.1) |

## Warnings (the user, 2027-01-02)

Nobody is warned of what they are about to do wrong where the opponent would not tell them. They make the mistake, and
are told after. Where the rules do have them warned, the app does so. It goes on from [faults found by
playing](2027-01-01-faults-by-playing-design.md).

| About to | Association croquet | Golf croquet |
| --- | --- | --- |
| Commit a fault | Not stopped: Law 23.2.2 leaves faults out | No rule found that has it stopped |
| Run a wrong hoop | Must not be warned (23.3.1) | No rule found that has it stopped; no point is scored (7.9.1) |
| Play a wrong ball | Must not be warned (23.3.2) | Stopped, and the right ball played (10.2.1) |
| Take croquet with a dead ball | Must not be warned (23.3.3) | Does not arise |
| Play with a ball or a clip misplaced | Stopped (23.2.5, 28.2.1) | Does not arise: the app places them |
| Play a bisque before the turn has ended | Stopped (42.5) | Not looked for |
| Play a questionable stroke unwatched | Stopped, for it to be watched (23.2.1) | Not looked for |

**Fewer choices and no warnings pull apart** in association croquet: a choice left out, or an aim that is always right,
gives away what the opponent may not say. Assumed, until the user says otherwise:

- A dead ball that is hit is offered for croquet just as a live one is, and nothing marks it. Taking it is the mistake.
- The aim starts at a likely roquet or hoop, without saying that the ball is live. Which ball, when there is more than
  one, is still to be settled, for the aim itself can be a hint.
- A wrong ball cannot be played, in either game, for the app knows whose turn it is. Real players do play one by
  mistake, but on a screen it would only be a mispress.

## To settle

- **Who plays which ball** with three players. In ordinary doubles each player has one ball of their side's, and in
  singles or alternate stroke doubles either may be played (Law 2). Assumed: a player alone against two plays both.
- **"Alternate player"** in Cheltenham's winter rules: by turn, or by stroke. The Laws have a doubles game in which
  partners play alternate strokes (Law 48), which may be what is meant.

## Sources

[Laws of Association Croquet, 7th edition][laws], and the [WCF Rules of Golf Croquet, 6th edition, 2022][rules], the
copies whose digests are in [faults found by playing](2027-01-01-faults-by-playing-design.md) §7. Searched 2027-01-02
for warnings, clips, bisques, extra strokes and the order of play, and not read through.

[laws]: https://worldcroquet.org/wp-content/uploads/2021/02/Laws-7th-Edition-master-new.pdf
[rules]: https://croquet.org.nz/wp-content/uploads/2022/09/CNZ-2022-GC-Rules-web-high-res.pdf
