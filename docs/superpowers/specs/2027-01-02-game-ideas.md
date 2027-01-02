# Ideas for playing a game

**Status:** the user's ideas as they give them, from 2027-01-02, to design the game from. Nothing here is built.
**Follows:** `2027-01-01-rehearsal-design.md`, whose §8 leaves turns, clips, scoring and pegging out to the games.

## Players and sides (the user, 2027-01-02)

- A match has 2 to 4 players, in two sides of 1 or 2.
- Each player has their own grip, their own handedness, and possibly their own mallet.

### What the app has now

| For each player | Now |
| --- | --- |
| Grip, which hand is on top, centre or side style | One choice for the whole app (`Holding` in `src/viewer/grips.ts`). It is only drawn, and does not change the shot |
| Mallet | One, built in (`MALLET` in `src/engine/swing/profile.ts`). The player cannot change it |

## Saved players and guests (the user, 2027-01-02)

- The app keeps a list of players with their grip, handedness and mallet, as these seldom change.
- Someone not on the list is added for the round as a guest. Some players are saved, and some are always guests.

Assumed, until the user says otherwise:

- A match is set up by picking from the list, or "Add a guest".
- A guest starts with the usual grip and mallet, which can be changed, and is forgotten when the match is over.
- A guest can be saved to the list at any time, so nothing has to be decided when they are added.
- A change to a saved player's grip or mallet during a match is kept for next time.
- A match not finished keeps its guests, so that it can be gone on with.
- The list is kept on the device only, as the lawn is (`src/viewer/kept.ts`), so another device has its own.

## Pegs and clips on the hoops (the user, 2027-01-02)

- **Golf croquet:** a peg goes on a hoop once it is won, showing which side won it.
- **Association croquet:** clips on the hoops show which hoop is next for each ball.

Nothing of either is drawn now. `src/viewer/draw.ts` draws the centre peg with the extension that holds its clips.

Assumed, until the user says otherwise:

- They show in every view that draws the hoops, the lawn map included, where they have to be big enough to read.
- In association croquet each ball has a clip of its own colour, on the crown for its first six hoops and on an upright
  for the last six. To be checked against the Laws when this is designed.
- The app moves them itself as hoops are run and won.

## To settle

- **Who plays which ball.** Assumed: in doubles each player keeps to one ball of their side's pair, and a player alone
  plays both.
- **What a different mallet changes:** only how it looks, or how the ball goes too. The strokes were fitted to the one
  mallet, so the second needs them checked again for each mallet offered.
- **"Alternate player"** in Cheltenham's winter rules: by turn, or by stroke.
