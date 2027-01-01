# The shot a swing plays, and how it is seen

**Status:** design, 2026-12-31, for a trial. **Follows:** `2026-12-31-swing-capture-design.md`, whose hit this plays.

## 1. The user's decisions (2026-12-31)

- After the swing there is some time to work out what happens, from what the swing was taken to be.
- **The top half of the screen is side on**: the mallet comes through and hits the ball. It stays until the striker's ball
  is rolling as it should, so that any jump or skid is seen there. Then it is no longer needed.
- **The bottom view follows the action.** One ball on its own is followed from behind. With a split, a cut or more balls
  moving it stops going forward and draws back to keep them in sight, until the others have stopped; then it closes in on
  those still moving.
- **A close rush keeps the side-on view** while there is still spin and height, for a fast striker's ball hit slightly on
  the up can bounce off the rushed ball.
- **The mallet's head is seen from above** in the bottom view, so that a player sees how a ball was hit off centre. Its
  shaft is left out, for it would hide the ball.
- **Neither view is in slow motion.** The shot is played at full speed, and may then be watched again slowly.

## 2. From the hit to the stroke

`src/viewer/swung.ts` plays the stroke as it is set up, with these from the hit:

| Of the hit | What it changes |
| --- | --- |
| Strength | The stroke's power |
| The line it came through on | The aim: the balls lie where they were, so a croquet stroke's split changes with it |
| How far off the ball's middle | Where on the face the ball is met (`contact.side`, new to the lab) |
| How high | Likewise, up the face |
| A stop: a tap, or a hand that goes no further than the ball | A drive becomes the lab's stop shot from half a stop up; a single ball is pushed that much less |

- **Off the flat of the face** (25.6 mm either side of its middle) the engine refuses the contact. The ball is then sent
  off square to the mallet's rounded edge, with only as much of its speed as goes that way, met at the flat's own edge. It
  is a stand-in, not the engine's.
- **A miss plays nothing**: over the ball, or wide of it.
- **The follow-through is not used**, beyond a stop: how far the hand goes on, and whether it speeds up, are told but
  change nothing yet.
- **Rolls and hammers** have rules of their own (swing capture design §9 and §10).

## 3. What is seen

- `FramedPlay.settled` is when the striker's ball has settled: the start of its first half second or more of rolling, or
  lying still. A meeting sooner than that is still to come, which is what keeps a close rush in view; a long roquet's
  comes after the side-on view has gone, and does not bring it back.
- `src/viewer/strikeScene.ts` draws the side-on view, going along with the striker's ball. The lawn's stripes and the
  balls' shadows show the speed and the height. It widens to have a ball up to 2.5 m ahead as well.
- `src/viewer/follow.ts` is the bottom view. Until the ball is hit it is straight down on it from 0.6 m, along the aim as
  it was set up, so that a mallet off that line is seen to be; from behind the ball, a hit 10 mm off centre would be a
  pixel or two. Over the 0.7 s after the hit it goes behind the balls to follow them. It watches whichever balls are
  moving, and takes 1.2 s to go from some to others. It depends only on the time shown, so a replay is the same.
- `src/viewer/headScene.ts` draws the head there, beneath the balls, with the line along its top over the middle of its
  face. It fades from 0.1 s after the ball has gone, over 0.4 s. A ball caught with the edge is played by its stand-in
  (§2), but the head is drawn where it was swung. The aim as it was set up is a dotted line beside it, and fades with it.
- `src/viewer/Struck.svelte` is the screen: both views, the map in its corner, and at the end "Watch in slow motion",
  "Watch again", "Swing again" and "Play on" (three stages design §3). "Swing again" is there throughout. The slow replay has the swing at a quarter of its speed
  and the strike at a tenth, until the ball rolls, and then goes on at full speed.
- A shot played from the swing's detail is seen in the same way, its mallet on the line set up.
- The swing's screen has the balls as the lab has them laid out, and says how far each went. The arcs of how far each
  strength goes are for a single ball clear of the others only.

## 4. Assumptions, to be tuned by trying

The half second, the 2.5 m, the 1.2 s, the view from above and how soon it is left, the replay's speeds, half a stop for a
stop shot, and the edge's stand-in.
