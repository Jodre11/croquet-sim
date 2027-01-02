# A game of association croquet

**Status:** design, 2027-01-02; what is built is marked in §10. **From:** [the user's
ideas](2027-01-02-game-ideas.md) and [the notes](2027-01-02-association-croquet-notes.md) made from them. **Follows:**
[golf croquet](2027-01-02-golf-croquet-design.md), whose players, set-up page, bar and way of keeping a match it takes
over.

## 1. What it is

The same as golf croquet: two to four people on one device, handed round, and the app keeps the game. What is new is that
a turn goes on for as long as the player earns it, each ball has its own hoop to make, and the player has choices.

**The app stands in for an honest opponent.** It says what the Laws have an opponent say, when they say it, and keeps
quiet where they must keep quiet. That settles most of what the notes left open (§4).

## 2. Starting

"Play a game" asks which game, and the page is then the same but for:

- **The length** (Laws 1.1 and 51): 26, 22, 18 or 14 points. 22 and 18 start at hoop 3 and hoop 5; 14 ends with the peg
  after hoop 6. 14 is chosen to begin with, for a whole game is long on a screen (assumed).
- **Who starts.** That side has blue and black (assumed: the Laws let the winner of the toss choose the lead or the
  balls, 10.2).

## 3. A turn

**1. Which ball.** At the start of a turn the player picks "Play blue" or "Play black", and may change it until the shot
(Law 12.2.1). In the first four turns each side brings in its two balls, from anywhere on either baulk-line (11.1, 11.2).

**2. The aim** starts by a rule that never looks at whether a ball is live, so that it gives nothing away:

- **at the ball's next hoop,** where that can be run from there: within 45° of straight, and within 4 m (assumed);
- **else at the nearest ball,** but for the one that croquet was just taken from;
- **else at a spot in front of the hoop,** as in golf croquet.

"Aim at" has the hoop, the peg and every other ball, always all of them.

**3. The shot,** as now.

**4. What comes next.** The panel after the shot says what each ball did, any hoop scored and any fault. Then:

| The shot | The panel |
| --- | --- |
| Hit no ball and scored no hoop | "Next: Bob's turn". The turn is over (7.6.1) |
| Scored its hoop, and hit no ball | "Play on" (19.1) |
| Was a croquet stroke, and hit no other ball | "Play on" (19.1) |
| Hit a ball | "Take croquet from red" in large, then "Play on" and "My turn is over" |
| Was a croquet stroke that sent either ball off | "Next: Bob's turn" (18.7), but not if the striker's ball made a roquet or its hoop, or the croqueted ball was pegged out |
| Pegged out the striker's ball, or one it roqueted | "Next: Bob's turn" (7.6.3) |
| Was a fault | The other side chooses whether the balls go back, and the turn is over (29.3) |
| Missed the ball altogether | It counts (8.3.3) |

**5. Taking croquet.** The ball is put against the other, on the side it came from. The player takes it round, then aims,
as in practice.

## 4. Who says what

The Laws give the opponent a duty to speak, with three exceptions:

| About to, or having | An opponent | The app |
| --- | --- | --- |
| Run a wrong hoop | Must not warn (23.3.1) | Says afterwards that it scored nothing, and which was next |
| Take croquet from a dead ball | Must not warn (23.3.3) | Offers it like any other. Once it is played, says so: the turn ends and the balls go back (28.4) |
| Play a wrong ball | Must not warn (23.3.2) | Cannot happen: only the side's own balls are offered |
| Not take croquet after a roquet | Must stop them (23.2.2, 28.6) | "Croquet has to be taken from red first" |
| Play on when the turn is over | Must stop them (23.2.2, 26) | "The turn is over", and why |
| Stop when the turn is not over | Must tell them (38.1) | "Your turn is not over". They may still leave the ball where it lies, which ends it (8.8) |
| Commit a fault | Not before it (23.2.2) | Afterwards, as now |

So the panel after hitting a ball is the same whether the ball was live or dead, and the player has to remember. This is
unlike offside in golf croquet, which the other side may let pass: here an error that has happened must be pointed out at
once (55.2.2), so the app does it.

**"Ask about the game"** is a button that is always there. A player may ask the state of the game at any time, and the
opponent must answer as fully as they can (Law 54), which covers what has been roqueted (Glossary). It tells of each ball the hoop it is for, and which balls croquet has
been taken from since the striker's last hoop. The app never offers it, or opens it by itself.

## 5. Hoops, the peg and the score

- **Each ball has its own next hoop,** in the order golf croquet's first twelve have, then the peg (2.4, 2.5).
- **Any ball that runs its own hoop scores it,** whoever hit it: the striker's, or another that is peeled through.
- **Only the striker's own hoop** earns another shot and makes the other balls live again (9.5.3, 20.7).
- **A hoop and a roquet in one shot** (Law 21): with the other ball clear beyond the hoop before the shot, both count.
  With a live ball in the hoop or before it, only the roquet does. With a dead one there, only the hoop.
- **A rover,** a ball through all its hoops, is pegged out by hitting the peg, by its own shot or by another rover's
  (22.1), but not after a roquet in that shot (22.2.1). It leaves the lawn, and the game goes on without it.
- **The side whose balls are both pegged out first wins** (7.3.1).

**Clips** (5.4.2): one in each ball's colour on its next hoop, on the crown for the first six and on an upright for the
last six, in every view that draws hoops, and on the peg for a rover. On the map they are bars beside the hoop, as pegs
are: filled for the crown, and outlined for an upright (assumed). They move as the hoop is scored, and not at the end of
the turn as in the Laws: the device is handed over between, and nobody else can move them.

**The score** is each side's points, in the bar and on the map.

## 6. Where the balls are

As in practice, and as the Laws have it: balls come in to the yard-line after each shot, but for the striker's ball
inside it, which waits for the end of the turn (14.1, 14.2). Balls not yet in play wait outside the lawn.

**Departures:** the app puts balls that would touch just clear of each other, so a turn never starts with croquet from a
ball already touching (18.1.3), and a roquet makes no cannon (18.4). Both come later, in step 7.

## 7. Advanced and handicap play

### Advanced and super-advanced singles (step 3)

The user asked for both (2027-01-02). "Which rules" on the set-up page has Level, Advanced and Super-advanced. The side
coming in gets more as the other's ball scores more lift hoops, for itself, in the turn just ended:

| | Advanced (Law 39) | Super-advanced (Laws 40 and 41) |
| --- | --- | --- |
| Lift hoops | 7 and 10, which are 1-back and 4-back | 4, 7 and 10 |
| One of them scored | A lift: either ball, from anywhere on either baulk-line | The same |
| Two together in one turn, the partner ball not through the first of them before | A lift, or a contact: either ball put against any other, and croquet taken at once | The same, for two that follow each other |
| All three in one turn, the partner ball not through hoop 4 before | | Those, or a free placement: either ball, from anywhere on the lawn. None once any ball has been pegged out, by either side |
| Ends | The side that has pegged out any ball has no more lifts or contacts (39.6) | The same (40.8) |
| The first stroke | | If it neither leaves the lawn nor hits a hoop or the peg, the other side may have the ball put on either baulk-line, as its owner chooses (41.1) |

- **Shortened games.** At 22 points advanced play is the same (52.1); at 18, from hoop 5, there are lifts but no contact
  (52.2); at 14, either hoop 4 gives a lift alone (52.3), or hoops 3 and 4 a lift or a contact (52.4). The app has the
  first at 14 (assumed). Super-advanced play is for 26 points only (40.11), so choosing it sets that length.
- **Playing as the balls lie** is always allowed. A lift once begun may be moved until the shot, but the ball lifted is
  then the one to be played, and may not be put back to where it lay (39.8.1).
- **Who says so.** An opponent has no duty to point a lift out, only to answer when asked (54). So in these games "Take
  a lift" is there at the start of every turn, earned or not, and where it was not the app says why (assumed). The same
  goes for a contact and a free placement. "Ask about the game" tells what there is.

These lifts are earned by hoops alone. Only a wiring lift (step 6) needs the app to judge what a ball can hit.

### Bisques (step 5)

From the players' handicaps, one receives the difference, which may end in a half (42.2.1). After any turn of their own,
the panel has "Take a bisque (3 left)" and "Take the half-bisque" beside "Next: Bob's turn", always when there are any.
Either is another turn with the same ball (42.1), and no ball scores in a half. After a fault the opponent chooses first
(42.8). A striker may not peg their own ball out alone until the partner ball is a rover too, or an opponent's ball is
out (Law 43).

Association croquet's handicaps are not golf croquet's, so a saved player has one of each.

## 8. Doubles (step 4)

**Each side says how it plays,** once, as the game is set up, and the two may differ (the user, 2027-01-02):

- **One ball each** (Law 45), which is the more common and is chosen to begin with. The first named has blue or red, as
  in golf croquet, and who plays follows from the ball the side picks. It lets a strong player peel a partner.
- **Alternate strokes** (Law 48): either ball is for both, and the partners play stroke about, through a turn and on into
  the next (48.1). The side says who plays first. After that the app has it from the strokes, a ball left where it lies
  being one of them, and always names whose stroke is next: an opponent has to stop anyone about to play out of turn
  (48.4.1).

An event may allow only one of them, so the set-up can fix the choice for both sides.

**The most peels.** With one ball each, most competitions limit how many hoops a player may peel a partner through, and
the number is theirs (the user, 2027-01-02). The set-up has it: no limit, or a number for each player. The Laws have one
only in handicap play: four, or three in a game of 22 or 18 points and two in one of 14 (47.3, 53.2). Those are chosen to
begin with there, and no limit in level play (assumed). The Laws do not say what becomes of a peel over the limit: the
app gives no point for it (assumed). Alternate strokes have no limit (50.3).

## 9. In the code

- **`src/match/association.ts`,** new: the whole of §3 to §6 with no screen in it. A game is its length and the list of
  its strokes; whose turn it is, the points, the dead balls and where the balls lie are worked out from that. Taking back
  a shot is leaving off the last stroke.
- **A stroke** keeps the balls as they were struck as well as where they stopped, for a croquet stroke is set up by hand.
- **The screens** of golf croquet are shared where they are the same: the turn's three stages, the bar's menu and the
  set-up page. Each game has its own panel after a shot.
- **Three balls or two.** `mayLie` and what is kept want all four accounted for, so a ball that is pegged out has to be
  known to be out.

## 10. Order of work

1. **The Laws of level play** in `association.ts`, tested stroke by stroke. Nothing to see yet.
2. **Level singles on the screen,** with clips, pegging out and the game kept.
3. **Advanced and super-advanced singles** (§7).
4. **Doubles,** in both forms (§8), level and advanced.
5. **Bisques** (§7).
6. **Wiring lifts** (Law 16). The app has to judge what a ball can hit, which nothing does yet.
7. **Balls left touching, and cannons** (18.1.3, 18.4).
8. **Short croquet,** smaller lawns and Cheltenham's winter rules.

**Done when** two people can play a 14-point game to its end on a tablet and on a phone, by touch alone. In it croquet is
taken, a ball is peeled, a dead ball is played by mistake, a fault is answered each way, a ball is pegged out with the
game going on, and the app is closed and opened halfway through a turn.

## 11. To check with the user

Everything marked "assumed", and these most:

1. **A dead ball is offered for croquet like a live one,** and "My turn is over" is the player's to say (§4). It is the
   strict reading of the Laws; a beginner may find it hard.
2. **A 14-point game** to begin with.
3. **Level singles first,** then advanced, doubles and bisques.

## 12. Sources

[Laws of Association Croquet, 7th edition][laws], the copy whose digest is in
[faults found by playing](2027-01-01-faults-by-playing-design.md) §7. Laws 1 to 3, 7 to 29, 38 to 54 and 57 read
2027-01-02, in part for 28 and 29. The commentary on them was not read.

[laws]: https://worldcroquet.org/wp-content/uploads/2021/02/Laws-7th-Edition-master-new.pdf
