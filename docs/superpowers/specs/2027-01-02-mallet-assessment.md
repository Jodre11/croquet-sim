# A mallet of the player's own: what it would take

**Status:** assessed 2027-01-02, and left out for now by the user the same day; nothing built. **For:** `2027-01-02-game-ideas.md`, where each player has their own
mallet.

## 1. The answer

It can be done, and at a modest cost. The engine already takes another mallet: `canonicalSetup` and `mapSetup` have a
`mallet` option, and the hands move with the shaft's length. The work is in the app, which is built round one mallet.

| | Can it be done? | What it does to the ball |
| --- | --- | --- |
| Shaft length, 32 to 42 in | Yes | Little, for the same head speed. A short one swings slower at full strength |
| Weight, head 0.85 to 1.1 kg | Yes | Much: it changes the ratios of the drive, the stop and the half roll, and a little the full and pass rolls' |
| Head length, 9 to 13.5 in | Yes | Next to nothing, but the stop shot has to lean back less with a long one |

## 2. What was tried

The app's text-book strokes were played on a 10 s lawn with the mallet's values changed before the engine loaded. The
end weights kept their share (the moment goes as the mass times the length squared), and the shaft's weight went with
its length. Today's mallet has a 36 in shaft, a 1.0 kg head 11 in long, and weighs 1.325 kg in all.

How far the striker's ball goes at strength 1, with the ratio of the croqueted ball's travel to it:

| Mallet | Single ball | Drive | AC stop | Half roll | Full roll |
| --- | --- | --- | --- | --- | --- |
| Today's | 7.54 m | 1.66 m, 3.4 | 1.26 m, 4.6 | 1.85 m, 1.9 | 3.32 m, 1.0 |
| 32 in shaft | 6.66 m | 1.46 m, 3.4 | 1.10 m, 4.7 | 1.62 m, 2.0 | 3.22 m, 1.1 |
| 42 in shaft | 7.62 m | 1.71 m, 3.4 | 1.32 m, 4.5 | 1.99 m, 1.9 | 3.45 m, 1.0 |
| 0.85 kg head | 7.03 m | 1.23 m, 4.3 | 0.94 m, 5.8 | 1.42 m, 2.3 | 2.89 m, 1.1 |
| 1.1 kg head | 7.83 m | 1.95 m, 3.0 | 1.49 m, 4.1 | 2.14 m, 1.8 | 3.59 m, 1.0 |
| 9 in head | 7.52 m | 1.65 m, 3.4 | 1.25 m, 4.7 | 1.85 m, 2.0 | 3.32 m, 1.0 |
| The user's: 42 in shaft, 13.5 in head | 7.64 m | 1.72 m, 3.3 | 1.35 m, 4.4 (§3) | 2.00 m, 1.9 | 3.46 m, 1.0 |

## 3. What broke

- **Shafts of 32 and 34 in:** some strokes were refused, as their default backswing is a fixed height that a short shaft
  cannot reach. With the backswing cut to what the body allows, as the app's own shots do, all four that failed at 32 in
  play.
- **Heads of 13 in and more:** the AC stop leans back 6°, which puts the back of a long head in the lawn. At 13 in a
  soft stop cannot be played, and at 13.5 in none can. At 5° back both play, so the lean has to follow the head's
  length.

## 4. Shaft length

- **Why it does so little:** the head rises to knee height whatever the shaft, so a long one comes down no faster. A
  short one meets the body's limit on the swing's angle first, and at 32 in the head is 7% slower at strength 1.
- **The model has no player's height.** Every player has the same knees, legs and shoulders. On the lawn a shaft is
  chosen to suit the player (the USCA has 32 in under 5 ft 4 in, and 36 in above 5 ft 11 in), and what it changes is how
  they stand, and how the swing feels and keeps its line. None of that is modelled.
- **So** a shaft length alone would be honest about the hands, the drawing and the top of the swing, and say nothing of
  comfort or accuracy. To have a short player's short shaft swing as well as a tall one's long shaft needs the player's
  height to set the body's limits. That is a separate step, with its own sources to find.

## 5. How far to believe it

- No film was found among the project's sources that plays the same stroke with the mallet's shaft or weight varied.
  What weight does here follows from the model's mechanics, and is not checked against one.
- Weight is the one to be careful with. A 10% heavier head takes the drive from 3.4 to 3.0, which a player would notice.
- The head's weight is not what a player knows, which is the whole mallet's. The shaft's share would be taken off it,
  0.325 kg for 36 in.
- Strength 1.5 was tried as well. The AC stop is beyond the grip there with today's mallet too.

## 6. The work

1. **One mallet passed round, in place of one built in.** Eight files of the app and the lab read it as they load:
   `App.svelte`, `canonical.ts`, `setUp.ts`, `play.ts`, `swung.ts`, `headScene.ts`, `cast.ts` and `Compare.svelte`. The
   spans of the hands, the swing screen's reach and the drawings have to follow it, and each shot sent to be played has
   to carry it. This is most of the cost, and nothing changes for the player.
2. **The two repairs of §3,** and checks of every stroke at the ends of each span.
3. **The mallet's settings:** shaft length, whole weight and head length, in inches, pounds and ounces, kept with the
   player. Out of the span is not offered.
4. **The grips swept for today's mallet** (`public/viewer/grips.json`) say nothing of another. They are left out for
   one.

It is two pull requests: 1 and 2, then 3 and 4. The second should wait for the list of players, as a mallet is a
player's.

Left out: the faces' material, the end weighting, and the player's height (§4).

**Recommended:** build it, all three together, for the first step costs the same for one as for three. Do it after the
players' list is designed. Its own risk is that step 1 alters today's shots by mistake, so those must come out the same
to the last digit before anything else changes.
