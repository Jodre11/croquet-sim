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

### To settle

- **Who plays which ball.** Assumed: in doubles each player keeps to one ball of their side's pair, and a player alone
  plays both.
- **What a different mallet changes:** only how it looks, or how the ball goes too. The strokes were fitted to the one
  mallet, so the second needs them checked again for each mallet offered.
- **"Alternate player"** in Cheltenham's winter rules: by turn, or by stroke.
