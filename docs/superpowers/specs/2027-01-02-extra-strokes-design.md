# Extra strokes in golf croquet

2027-01-02. Step 6 of the golf croquet design (2027-01-02-golf-croquet-design.md §11).

Extra strokes let a weaker player have an even game with a stronger one. They are golf croquet's bisques: a set number of
shots that a player may take straight after one of their own. The rule is the WCF Rules' Rule 20 and Appendix 3, 6th
edition.

## 1. Setting up

- **"Extra strokes"** is a choice as a game is set up: none, which is how it starts, or by handicap.
- **By handicap,** each player has a handicap from −6 (strongest) to 20 (weakest), moved by a button either way. It
  starts at a saved player's own, and at 10 for anyone else (assumed). A saved player's is kept with their grip.
- **How many each player has** is worked out from the tables and shown before the game starts.
- **One against one** (20.2): the weaker player has them, by the difference.
- **Two against two** (20.3): the strongest of the four is set against the weaker player of the other side, and the two
  left against each other. The weaker of each two has them, by half the difference.
- **Where both partners have them** and both halves are odd (20.3.6), half is taken off one, whom the players are to
  name. The app takes it off the stronger of the two (assumed).
- **One against two** is not in the Rules. The one counts as two players of the same handicap, and has both players'
  strokes to use with either ball (assumed).

## 2. Playing one

- **After a shot,** once any fault has been answered (20.8), a player who has some left is offered "Play an extra
  stroke", beside going on to the next turn. Going on is saying no.
- **It is played with the same ball** from where it lies (20.5.2), and may be followed by another.
- **It scores no point for its own side,** but may for the other (20.4). The app says so after the shot, and not before.
- **Changing their mind:** until it is played it can be given up, and is not used (20.6.4).
- **If the app was closed,** or the other side was too quick, it can still be taken from "More" until the other side has
  played. It asks first whether the player has already said no (20.6.5).
- **Not after a ball that was not played** (6.3.1(c)), which goes straight on (assumed).
- **How many are left** is beside the score for both sides to see (20.11).

## 3. With offside

- A side's own extra stroke is a stroke, so it ends that side's time to call (8.2.2).
- Where an offside ball has been played and then given an extra stroke, both are taken back, and the extra stroke is
  not used.

## 4. In the code

- **`src/match/extras.ts`,** new: the two tables and how many strokes each player has.
- **`Game.receives`** has those numbers, a list for each side with one for each of its players. A match set up without
  them has none.
- **`Turn.extra`** says that the player went on to an extra stroke, so that the next turn is the same ball's. How many
  are left is the number received less the turns that say so; taking back a shot needs nothing more.

## 5. Left out

- The warning to the other side (20.6.1): the offer comes before they can play.
- Time limits (20.12) and hoops contested out of order (20.9), neither of which the app has.
