# A game of golf croquet

**Status:** design, 2027-01-02, for the user to read; nothing built. **From:** [the user's
ideas](2027-01-02-game-ideas.md). **Follows:** [the rehearsal](2027-01-01-rehearsal-design.md) and [faults found by
playing](2027-01-01-faults-by-playing-design.md).

Golf croquet comes first (the user, 2027-01-02). Association croquet has a design of its own after it, and takes over
the players, the score, the pegs on the hoops and the way a match is kept.

## 1. What it is

Two to four people play a whole game on one device, handed round. The app knows whose turn it is, which hoop is next and
what the score is. It puts the balls where the Rules have them, calls the faults once they are made, and asks the
players only what the Rules leave to them. The rehearsal stays as it is, as "Practice".

A turn is one shot, made as now: the aim, the set-up and the swing.

## 2. Starting a match

"Play a game" is beside the title, in the practice screens. It opens one page:

1. **Two sides,** each with one player or two. Names are typed at first, and picked from the saved players later (§8).
2. **The length:** 7, 13 or 19 points (Rule 1.4.1). 13 is chosen to begin with (assumed).
3. **The lawn's speed,** which then stays for the match (assumed).
4. **Who starts:** "Toss a coin", or either side by name, for those who have tossed their own.

The side that starts has blue and black, and the other red and yellow (Rules 1.1.3 and 5.1.2). Each of two partners
keeps to one ball (1.1.2); the first named has blue or red, and a button swaps them. A player alone has both of the
side's balls. One against two is not in the Rules, and is played the same way (assumed).

## 3. A turn

**1. Whose turn.** A bar across the top, always there: "Ann plays blue. Hoop 5", and the score. The player's own grip
and top hand are taken up, so the button for the swing is on their side of the screen.

**2. The aim** starts at the hoop:

- **at its middle,** where the ball lies on the side it is run from, within 45° of straight (assumed);
- **at a spot 1 m in front of it,** from anywhere else, as the first shot of a match is aimed now.

Under the view is a row of buttons, "Aim at: Hoop 5, Red, Black, Yellow", which turns the player to face any of them.
The app recommends none. What else is in the way is for the player to see.

Only the aim can be moved. The balls lie where they lie, except in the corner or a penalty area, where the ball being
played can be dragged within a yard (§4). "Play red", "Take croquet", the presets and the lawn's settings are not there.

**3. The shot** is set up, swung and shown as now.

**4. What came of it.** The panel after the shot says what each ball did, any fault and its Rule, and any point. Then it
asks what has to be asked (§5 and §6), and has one large button for the next turn: "Next: Bob plays red".

"Watch again" and "Watch in slow motion" are there as now.

| The shot | What happens |
| --- | --- |
| Misses, and touches nothing | It was no stroke: swing again (6.3.2) |
| Misses, and touches another ball | A fault, and so a stroke (11.2.8) |
| Cannot be worked out by the app, or meets the top of a hoop | It does not count: swing again. This is the app's limit, and it says so |
| Runs a hoop that is not next, or the wrong way | No point, which is told afterwards (7.9.1) |

**To leave a ball where it is,** "Do not play this ball" counts as the turn (Rule 6.3.1(c)). It asks once more first.

## 4. Where the balls are

- **In from the corner.** Each ball is first played from within a yard of corner IV (5.2.1). Until then it waits outside
  the lawn, in nobody's way (6.4.1). Now the three that wait lie on the lawn.
- **Off the lawn.** A ball that goes off comes back where it crossed the boundary, touching it, and not on the yard-line
  (6.6.1). Until its turn it lies just outside, beside that spot, where no ball can hit it (6.5.5 and 6.6.2(b)).
- **With another ball on that spot,** the Rules put the two in contact, on the side its owner picks (6.6.4). The app
  puts it just clear, on the nearer side, as it does now: a departure, and rare.
- **Played from the boundary and straight off again:** the turn is over, any ball it moved goes back, and no point
  counts (6.7).

## 5. Points, hoops and faults

**The hoops** are in the order and the directions of the Rules' Diagram 3:

| Point | Hoops |
| --- | --- |
| 1 to 6 | 1, 2, 5 and 6 northwards; 3 and 4 southwards |
| 7 to 12 | 2, 1, 4, 3, 6, 5, each the other way |
| 13 to 18, in a 19-point game | 3, 4, 1, 2, 11, 12, each in its own direction (1.4.4) |
| The last | 1 in a 7-point game, 3 in the others (1.4.2 to 1.4.4) |

**A point** is for the side whose ball runs the hoop, whoever hit it (1.3.2 and 7.1.1). Of two balls through in one
shot, the one that was nearer before it scores (7.5.1). One shot may score two hoops (7.5.2). A run may be finished in a
later turn (7.3.4), which the app already remembers.

**After a fault** the other side is asked: "Leave the balls" or "Put them back" (11.4.2). Left, only a point for the
other side counts; put back, none does (11.4.3). Either way the next ball in order is played. A ball put back in the
corner or a penalty area is played from there again (5.4 and 17.1.2).

A mark in the lawn is a fault only if it could affect a later shot (11.2.10). The app's lawn keeps no marks, so it is
told of and not called.

**The game ends** once a side has more than half of the points, when the shot and anything to be asked about it are over
(1.4.1): "Ann wins 7–4". Then "Play again", with the side that lost starting, with either of its balls (5.3.2), or "Back
to practice".

## 6. Balls too far ahead (offside)

After a point, a ball that is already more than halfway to the next hoop is offside (Rule 8). It is no fault: the Rules
let the other side choose whether to send it back.

**The other side has to notice it** (the user, 2027-01-02). The app never says that a ball is offside, or that one might
be.

- **"Call offside"** is a button in the bar, there on every turn and always the same, so that it gives nothing away.
- **Pressed, it asks which ball.** Only the side that does not own a ball may call it (8.4.1), so the ball says who is
  calling.
- **If it is offside,** that side chooses: "Leave it, send it to the west side, or send it to the east side?"
- **If it is not,** the app says why: it is not past the halfway line, or how it got there. Anyone may ask that in a real
  game (14.1). A wrong call costs nothing.
- **It may be called until** the calling side plays its next stroke (8.4.1). If the ball has been played meanwhile, that
  stroke is taken back with any point it scored, and the ball is played again from where it is sent (8.4.4).
- **If nobody calls it,** play goes on and the app says nothing.

How the app judges a call:

- **Offside** is all of the ball past the halfway line of Rule 8.1.3, on the next hoop's side, as the turn that scored
  the point ends (8.2.1). A ball that went off counts from where it crossed the boundary.
- **Not if** it got there by the shot just played, by a stroke of the other side's, or by touching one of their balls in
  the turn it last moved (8.3.1). That is lost if its owner made a fault in the stroke that last moved it, or has chosen
  not to play it since (8.3.2).

**Sent back,** it waits outside the lawn until its turn. Its owner then plays it from anywhere within a yard of the
middle of that side (17.1.1).

The app needs to know of each ball who last moved it, and what it touched then. That is kept from the first turn.

## 7. What the screen shows

- **The score,** at the top right of the map and in the bar: a blue and black mark with its points, and a red and yellow
  one with its points.
- **Pegs on the hoops.** A hoop that is won gets a peg in the winners' colour on its top, blue or red, in every view
  that draws hoops. It gets one each time it is won, from the left as the map has it: up to three in a 13-point game and
  four in a 19. On the map they are dots beside the hoop, big enough to read on a phone.
- **The next hoop** is marked on the map, with an arrow for the way it is run. Anyone may ask which it is in a real
  game (14.1), so this is no warning.
- **Nothing is said beforehand** of a fault, a ball in the way, or a hoop that cannot be run, and nothing at all of a
  ball that is offside (§6).

**Cannot happen:** a wrong ball (Rule 10) or two shots at once (Rule 12), for the app offers one ball at a time.

**"Take back the last shot"** is in a menu, for a slip of the finger. It asks "Do both sides agree?" (assumed). It goes
back one shot at a time, as far as the start.

## 8. Players

- **Saved players:** a name, a grip, which hand is on top, and centre or side. They are kept on the device.
- **Guests** are typed in for one match, and can be saved at any time.
- **Grip and hand** are changed on the player's own turn, and kept for a saved player.

The grip only changes how the hands are drawn. The top hand also decides which side of the screen the swing's button is
on.

## 9. Left for later

- **Extra strokes** for weaker players (Rule 20), which are golf croquet's bisques: the last step of §11.
- **A match of three or five games** (1.5.1): "Play again" does for now.
- **Time limits, advantage play** (Rules 19 and 21) and the alternative colours.
- **Playing against the app,** or from two devices.
- **Calling a deadlock** (15.3).

## 10. In the code

- **`src/match/golf.ts`,** new: the whole of the Rules above, with no screen in it. A match is its set-up and the list
  of its turns; the score, the next hoop, whose turn it is and who may be sent back are worked out from that, so that
  taking back a shot is leaving off the last turn.
- **What it is told of a shot** is what the app has: what each ball did at the hoops and where it went off
  (`FramedPlay.court`), what hit what (`hits`), and the faults. Two things are missing: which way a hoop was run
  (`Deed` does not say), and whether a fault was certain (`Telling` has only its words).
- **The boundary.** `playedOn` and `struckBy` in `src/lab/laid.ts` bring balls in to the yard-line whatever the game.
  They need golf croquet's way too.
- **Fewer than four balls on the lawn.** `mayLie` and `keptLawn.ts` want all four, and `App.svelte` lists four by name.
  The engine takes however many it is given.
- **`App.svelte` is over 1,000 lines.** The match gets components of its own, and what both modes share of a shot is
  moved out of it, not copied.
- **Kept on the device** after each turn, under a key of its own, so that a match can be left and gone on with. Practice
  keeps its own lawn. What is read back is checked, as the lawn is.

## 11. Order of work

Each is a pull request, and usable when merged:

1. **Golf croquet's boundary and corner** (§4), in practice too when the lawn is set for it.
2. **A match:** §2, §3, §5 and the score, with typed names, and kept between visits.
3. **Pegs on the hoops,** and the next hoop marked (§7).
4. **Offside** (§6).
5. **Saved players** (§8).
6. **Extra strokes.** They need handicaps on the players, the Rules' tables and a question after each turn, and a short
   design of their own.

Until step 4 a match is played without offside, and says so as it is set up.

Tests: `golf.ts` is tested turn by turn without a screen. That covers each game length to its last hoop, each row and
bullet of §3 to §6, and every exemption in Rule 8.3. What is kept is read back whole, damaged and half finished.

**Done when** two people can play a 7-point game to its end on a tablet and on a phone, by touch alone. In it a ball
goes off and comes back, a fault is made and answered each way, a ball is sent back, and the app is closed and opened
halfway.

## 12. To check with the user

The user said "Build it" on 2027-01-02, with no change to the three below. Everything marked "assumed" above, and these most:

1. **One device handed round.** Two devices, or an opponent played by the app, would each be a project of its own.
2. **A 13-point game** to begin with, and not a shorter 7.
3. **"Take back the last shot"** in a match at all.

## 13. Sources

[WCF Rules of Golf Croquet, 6th edition, 2022][rules], the copy whose digest is in
[faults found by playing](2027-01-01-faults-by-playing-design.md) §7. Rules 1 to 21 and Diagram 3 read 2027-01-02.

[rules]: https://croquet.org.nz/wp-content/uploads/2022/09/CNZ-2022-GC-Rules-web-high-res.pdf
