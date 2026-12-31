# The set-up as a chain: design

**Status:** built, 2026-12-27. **Supersedes:** the inputs of the side-on viewer (`2026-11-11-side-on-viewer-design.md`
§2's Inputs, Grip and found hold) and of `2026-11-12-hands-from-lean-design.md` §5. That design's law, the hands from the
lean, still sets the named strokes' hands. **Engine:** 0.72.0 (§5).

## 1. Why

The viewer's inputs were a flat list, and the lean set the hands. A player settles a stroke the other way round. The
user (2026-12-26): "First a series of 4 that build, the predecessors [affecting] the [successors]. Top hand position.
Bottom hand position (cannot be higher) than the [top] hand. One and Two define the default lean and the bounds of
adjust, there-of. The combination so far affects the default foot position and the playable variations from the default.
… Other parameters would adjust the swing rather [than] the swing setup."

The request came from a rush. The feet did nothing in a single-ball stroke, so the viewer could not show the common
fault of standing too close, where the ball "bobbles" and pops off the top of the other.

## 2. The chain

1. **Aim:** the balls (a croquet stroke, one ball, or one ball at another), the split, the other ball's distance and the
   cut, the lawn, facing away, trying to jump. "The ball set up and aim are decided before the hand position." Changing
   it moves nothing after it, except a lean or feet the striker can no longer take.
2. **Set-up:** top hand, bottom hand, lean, feet, and the height the ball is met at ("2 could include fine adjustment of
   contact point or height"). Each step's usual value and span follow from the steps before it. Moving one sets all after
   it back to usual, the swing included ("if the top hand is moved all the other settings reset to their defaults"), but
   for the feet, which move nothing else (§3).
3. **Swing:** the grip, back and down, through the ball, the finish, and a folded "fine tuning". These settings do not
   reset one another.

There is no finger-or-fist input: "It only limits the position of the bottom hand." The bottom hand runs from a hand's
breadth below the top one down to the brass ring; lower would touch the head, a fault (Law 29.1.1).

## 3. The feet

The feet move alone (the user, 2026-12-29: "We should be able to adjust the feet, within the limits, without changing the
rest of the mallet"). The hands, the lean, the height the ball is met at and the swing stay as they are, and what moves
is the lowest point of the hands' arc, which is where the player stands.

So they tell on the ball only where the hands travel through it (`feetTell`): the rolls, and the single ball with top. On
every other named shot the hands are still as the ball is met, and the play is the same to the bit wherever the feet are.
The picture says so.

| Feet | Single ball with top: roll off the mallet | Pass roll: ratio | Full roll: ratio | Half roll: ratio |
| --- | --- | --- | --- | --- |
| 20 cm back | further than offered | 0.92 | 1.06 | 1.94 |
| 10 cm back | 46 %, the ball off the flat of the face | 0.96 | 1.07 | 1.93 |
| usual | 14 % | 0.94 | 1.01 | 1.94 |
| 10 cm forward | 9 % | 0.86 | 1.00 | 1.94 |
| 20 cm forward | 6 % | 0.84 | 1.00 | 1.94 |

None of this is checked against film.

Since 2026-12-31 the feet also swing the arms in a single ball that is swung through, and hold the mallet up to 10 mm
higher for it: the user's "Putting the feet back kind of implies that you're going to swing through the ball"
(`2026-12-27-mallet-topspin-design.md` §6). The hands, the lean, the strength and the rest of the swing still stay. The
table's first column is from before that: its feet moved with the arms' part kept.

Until 2026-12-29 moving the feet kept the swing and met the ball earlier or later in it, so that the lean and the height at
contact followed: a single ball met 12 cm nearer the player left with 40 % of rolling. The same stroke is still played,
by leaning the mallet and meeting the ball higher on the face. Standing too close on a rush, which the request came from,
is shown so too, and no longer by the feet alone.

## 4. A named shot is a preset

"The defined strokes are a preset of parameters. All other strokes in the playable envelope should be reachable but we
discount some unnecessary soft strokes like the 2cm pass roll."

- What a stroke's name set in the profile is now an input as well (`SwingMake`, `StrokeExtras.top` and `bottom`). The
  name still says whether the stroke is a croquet stroke. Given none of these, a play is bit-identical
  (`tests/lab/playPin.test.ts`).
- The usual lean and swing for a pair of hands are straight lines between the drive and the filmed half, full and pass
  rolls, by how far down the bottom hand is. A shot's own habits (the AC stop's lean back, its brake, its jab) are its
  differences from those, and stay as its hands move.
- `tests/lab/setUp.test.ts` checks that each of the nineteen presets starts exactly as it plays by name, and that the controls
  reach every preset from every other.
- A push given to a stroke whose preset has none scales with speed as the rolls' does (`PUSH_REF_SPEED`).

## 5. Smoothness, and the arms' brace

"The progression of shot variation through the envelope should remain smooth"; "Some fluctuations at the edges seem
plausible where faults may become a factor."

Between the half and the full roll, hands a fraction of a millimetre apart changed the ratio by 5 %. The cause was in the
engine. The arms started the strike either already bearing the whole push or bearing none of it, by whether the ball was
met one 5 µs step before the planned contact or on it. From 0.72.0 they bear a share in proportion to how early the push
begins: none for a push on time, all of it for one begun 10 ms before, as the full and pass rolls' is (`bracedShare`).
The straight line between is an assumption. Every named shot plays as it did, to the bit.

| Share of the way, half to full roll | Ratio, 0.71.0 | Ratio, 0.72.0 |
| --- | --- | --- |
| 0.6230 | 1.460 | 1.421 |
| 0.6245 | 1.385 | 1.419 |
| 0.6260 | 1.458 | 1.421 |

Moving the hands from the drive to the pass roll in 60 steps, straight, the ratio falls from 3.39 to 1.00 at the full
roll and then stays between 1.00 and 1.02. No step is flagged. Two places are steeper than their neighbours, and both
were there in 0.71.0:

- **Lean 17–18°, 5 %:** the mallet starts to touch the ball a third time, lightly at first.
- **Lean 7–8°, 5 %, back and forth:** the friction of the mallet's second touch. If its first 5 µs step grips, the touch
  grips nearly throughout; if that step slides, `frictionStep` keeps it sliding for half the touch, and the ball leaves
  with more spin. Friction there is within 2 % of its limit, so a hair decides. Left as it is: the rule was set to make
  results independent of the time step, and changing it would move every named shot.

The named pass roll's ratio is 0.94 because it is played with a 4° split, and the hands do not change the aim.

## 6. Assumptions

None of these has a source yet; each is for the user or a coaching text to correct.

- The lean may stand 25° behind to 20° ahead of the hands' usual one, within −10° to 45° (70° facing away).
- The feet are offered 0.45 m either way, but no further than 0.5 m behind the ball or 0.6 m ahead of it.
- The ball is met at most 25 mm off the face's centre: just inside the flat of the face.
- The top hand goes no lower than the filmed rolls' fit at no power, 0.45 of the shaft. There is no model of the arms'
  reach.
- The bottom hand keeps its share of the way down when the top hand moves.
- The usual feet stand under the middle of the push. A shot that stands elsewhere, as the jump does, comes to stand there
  as its bottom hand goes down to the half roll's.
- The swing's spans (`SWING_SPANS`).

## 7. Left out

- **The found hold.** The viewer no longer searches for a grip that plays; the lean's hold is a swing setting. The map's
  scripts keep the search.
- **The band tables.** The viewer no longer loads `public/viewer/bands-*.bin`. The files stay, as the map's packed record
  and its tests' data.
- **Dragging a hand** on the canvas to change the lean, which the user wants later.
