# The viewer's comparison mode: design

**Status:** design, 2026-12-13; reviewed 2026-12-14 (three-lens panel), first cut chosen by the user; amended
2026-12-14 after the user looked at the footage (Step 0), presets restored by the user. **Follows:** the side-on viewer
(`2026-11-11-side-on-viewer-design.md`) and the reality scorecard. **Engine:** unchanged (0.59.0 at review).

## Intent

The user (2026-12-13): "Ultimately, I think I'm going to have to see an animation of these shots and then compare them
side by side with real shots in some way. And then we can decide if they look real." The scorecard holds the model to
Gugan's numbers; the user judges the look (validation by outcome: the right-looking shot, the expected balls, a
playable stroke). The comparison mode puts a real filmed stroke and the model's play of the same stroke side by side,
on one clock, so the user can see where they differ: the face meeting the ball, the balls parting, their spin, the
striker's ball's first lift.

## Step 0: the footage (the user, 2026-12-14)

Bob Kroeger's Series C, "Croquet Shots" (https://www.youtube.com/watch?v=qJITkPx7kDI), 4:3, 480p. Its strokes carry
Gugan 4's names (C1D, C3D, C10D, C3H, C10H, C1F, C3F, C10F, C25F, C3P, C10P, C25P, C3S, C10S, C20S, in that
order), so they are taken to be the CA's 8,000 fps footage that
Gugan measured. Each stroke is shown as:

1. **An overview**, twice: real time, about 45° from the line of the stroke, from behind the side line at shoulder
   height. Not usable for the comparison.
2. **A close-up**, twice: side on, square to the striker's ball, 8,000 fps. A wide, shallow window, 183 to 240 mm wide by 23 to 30 mm tall
   (measured 2026-12-23; the zoom differs between strokes),
   its lower edge at or just below the balls' widest point, so the upper part of the balls is seen and the turf is
   not. The mallet's face (a brass end plate on a carbon-fibre tube) at the right, the striker's ball whole, the
   croqueted ball's back at the left: the strokes run right to left. The balls carry crossed lines, so their spin shows. A white card behind the balls carries
   ruled lines. It begins shortly before contact.

C1D, by the frame counter the original footage carries in its picture (the user, 2026-12-15): contact at about frame
43, parting at about 56 (13 frames, 1.6 ms), the croqueted ball's back leaves the window at about 218, the slow motion ends at about 320 (40 ms in all) with the striker's ball
still whole in the window.

YouTube's player has no frame step the user can rely on, and the mode plays a file from disk, so the clip is the
user's own screen recording of the close-up, or a copy of YouTube's stream.

**The stream, read frame by frame** (2026-12-23; this corrects the amendment of 2026-12-15, which said without checking
that YouTube shows one film frame in 12.8). The counter climbs 25 film frames a second of video, 320 times slower than
life, and shows every film frame: C1D's approach was read number by number. The stream is 30 fps, converted from 25, so
each film frame lasts 1.2 video frames and some video frames blend two neighbours (the counter's last digit doubled).
The impact's 13 film frames span about 16 video frames. What YouTube loses is picture quality: 640 × 480 and compressed.

## Decisions

1. **The clip stays on the user's machine.** It is opened from disk (a file input, played from an object URL), never
   uploaded, fetched by the app or committed.
2. **Side-on close-ups only.** The camera is taken as square to the stroke's plane; perspective is not corrected. The
   screen states "assumes a side-on camera". The stroke's direction comes from the marks (the face's side of the
   striker's ball): a clip played right to left is mirrored, so it reads as the canvas does (to the right, `draw.ts`'s
   `px`), and α's sign follows.
3. **Time from the film's frame counter** (amended 2026-12-15; first distinct frames found by pixel difference,
   then one film frame per YouTube frame at a frame rate entered by hand; the counter needs neither the picture to
   change nor YouTube's 25-to-30 fps conversion to be known). The user types the counter's
   reading on two or more frames of the recording; a least-squares line through them gives the film frame at any
   recording time, whatever YouTube, the playback speed or the screen recorder did, with the readings' largest miss
   shown as a check. Film frames are 1/capture seconds (8,000 for Series C, entered). Contact is typed as a film
   frame (the counter's, e.g. 43 for C1D), since YouTube blends some film frames. Readings are taken where the
   counter's last digit is clean. Frame step moves the recording
   by one of its own frames, at its frame rate (entered).
4. **Marks, not tracking.** On paused frames the user clicks, in the video's intrinsic pixels (not the display's):
   - **counter:** the frame counter's reading on two or more frames (item 3);
   - **scale:** the striker's ball's two edges on one frame before contact; the ball's diameter (the engine's, 92 mm,
     taken as regulation) sets metres per pixel, and their midpoint is the ball's centre and its height in the window;
   - **window (check):** the close-up's frame is "about 200 x 40 millimetre (mm) when expanded to life-size" (Gugan 4);
     the screen shows the window's width at the ball's scale beside 200 mm. The card's ruled lines are not used:
     the user cannot read their spacing, and Gugan does not state it. The user finds Gugan's size about right (2026-12-14);
   - **contact:** the film frame the face first meets the ball, t = 0 on both clocks;
   - **face:** two points on the brass face's edge at contact, giving the face angle α from vertical, as Gugan
     defines it; optional with a preset;
   - **mallet speed:** the face's edge on two frames before contact, as far apart as the clip allows; U is their
     distance over their time (an average over the span, shown as such); optional with a preset.
   There is no turf mark: the turf is not in the window. A ball's rise or fall shows, as Gugan read it, in "the change
   in length of the chord intercepted by the upper edge of the image"; the model's pane is cropped to the same window,
   so its chord shows the same. Marks are exact enough at 1–2 px and need no dependency.
5. **The model plays the clip's stroke.** The user picks a preset or a stroke type:
   - **a preset**, one of Gugan's filmed strokes the repo holds: Table 5's drives, stops and single-ball strokes
     (`scripts/filmedStrokes.ts`) and Table 6's rolls (`scripts/table6.ts`). It sets the type, U, the balls' gap
     (Table 5) and α where the repo holds it (Table 6's face angles), else the type's default lean; a marked face angle
     or speed overrides it;
   - **a stroke type**, any of the viewer's map types, at the marked U and α (default lean where α is not marked).
   Everything else is the type's text book. The power is bisected on the planned contact speed (`powerFor`, moved into
   `src/lab` and widened from the rolls to every map type, with the plan as an argument so α is played at its own
   power; it is found in the worker). Where U is beyond the type's reach, the screen says so and plays nothing. The
   play is the viewer's default: the type's preset hold (as the viewer and the scorecard play a stroke's defaults), on
   the lawn chosen in the viewer's inputs, with the balls' gap from the preset (`StrokeExtras.gap`). C25P reaches its U
   at its own 32° lean, though not at the text book's 36°.
6. **The marks are saved as a small JSON file** the user downloads and can re-open with the clip:
   `{ rates, choice, flip, marks }`: the counter's readings, contact's film frame, and points in intrinsic pixels.
   Nothing is committed.
7. **Side by side, one above the other.** The clip above, the side-on canvas below at the same width (the close-up
   is a 5:1 strip, too small for marks at half the width), both scaled to the same metres per pixel and aligned on the
   striker's ball's centre at contact. The canvas is cropped to the clip's window (its height and reach
   about the striker's ball), so both show the same piece of the stroke. A note says the filmed mallet (brass face,
   carbon tube) is not the model's, so its shape is not read as a difference.
8. **One clock.** t = 0 is the model's first touch (the frame before the first force on the face; amended 2026-12-23) and
   the clip's contact mark. It was `impactStart`, the impact phase's start, which is 5 ms before the touch in the stops
   and 10 ms in the full and pass rolls, so the two panes were out of step there. The time
   bar spans the clip's section (about 40 ms). The model is drawn interpolated linearly between its two neighbouring
   frames (its frames are 4 ms apart in the swing, 0.1 ms through the impact and 2 ms after it, against the clip's
   0.125 ms). The viewer's slow-down does not apply: Compare plays at the clip's pace in the recording, ¼ or 1/16.
9. **Readout.** U and α from the clip's marks, the model's, and Gugan's where a preset is picked, with his ball speeds
   and spins for the stroke (w₁, v₂, and Ω for the rolls) beside the model's; and the model's flags (re-contacts) at
   their times, from the viewer's `followFlags`, so a catch like C3H's (6.5–7.5 ms at engine 0.58.0; re-checked at the
   current engine before quoting) can be looked for in the clip's frames.
   **Read at the same time** (amended 2026-12-23). The model's figures were first read where its impact phase ended,
   5 ms after contact in a drive but 80 ms or more in the full rolls and C3P, by when the turf had slowed the
   croqueted ball. They are now slopes over stated times after contact, shown in the readout: w₁ and Ω₁ over 10–20 ms
   in the rolls and 6–16 ms otherwise; v₂ over 2.5–6 ms, and again over 6–16 ms in the rolls and 6–12 ms otherwise;
   Ω₂ over 3–10 ms. A *Film* column gives Series C's own figures over the same times, with their errors (`film.ts`, from
   `docs/superpowers/probes/compare/2026-12-23-series-c.md`). Gugan's stay as he gives them, at his own times.
10. **The model's balls show their spin** (added in the build): each frame carries each ball's angle turned about the
    axis across aim, and the side-on drawing draws two crossed diameters on each ball, in the viewer too, so the model's
    spin reads as the clip's crossed lines do.

## The screen

A *Compare* toggle in the viewer's header switches the screen; the viewer's shot inputs are hidden in Compare (the lawn
is kept), and its auto-replay does not run there. Open clip; the two rates; the counter's readings; the mark tools in the order of item 4,
each showing its result (mm/px, U, α); the preset or stroke type; Run; then the two panes, the shared time bar with
frame step, and the readout. Until the counter's readings, scale and contact are given (and, without a preset, the mallet
speed), Run is disabled and the screen says which mark is missing.

## The parts

- `src/viewer/compare/calibrate.ts`: pure functions from marks and the capture rate to the clip's scale, direction,
  t = 0, U and α; and the mapping between model time and film frames.
- `src/viewer/compare/clock.ts`: film frames from the recording's media time (decision 3).
- `src/viewer/compare/between.ts`: the model's frame interpolated at a time (decision 8).
- `src/viewer/compare/presets.ts`, `figures.ts` and `film.ts`: the presets, the model's figures for the readout, and
  Series C's measured ones.
- `src/viewer/compare/Clip.svelte`: the video element, frame stepping, the mark layer (a canvas over the video).
- `src/viewer/compare/Compare.svelte`: the screen; the side-on pane is the viewer's drawing at the clip's scale.
- `src/lab/powerFor.ts`: `powerFor` moved from `scripts/table6.ts` (the script imports it back), taking any map type
  and a plan (default the text book).
- `src/lab/filmed.ts`: Table 5's and Table 6's strokes as data, moved from `scripts/filmedStrokes.ts` and
  `scripts/table6.ts` (both import them back), with Table 6's face angles as data rather than comments
  (`src/engine/swing/profile.ts`); no script or test code reaches the browser.

The worker, the play and the drawing are the viewer's; the engine is untouched.

## Testing

- `calibrate.ts` on constructed marks: known scale, speed, angle, direction and time mapping, to floating-point
  tolerance; marks out of order, too close in time, or degenerate (two identical points) rejected with a message.
- `clock.ts`, `between.ts`, `presets.ts` and the drawing's transform and spin lines, on constructed cases.
- `powerFor` in `src/lab` gives the scorecard's powers bit for bit with the default plan (the scorecard still passes
  unchanged); with a changed lean it meets U. The moved data leaves the scorecard unchanged.
- A browser check on a synthetic clip (`scripts/compareTestClip.ts`) and the user's smoke test on C1D, recorded in
  `docs/superpowers/probes/compare/2026-12-14-smoke.md`: contact and parting about 13 film frames apart.

## Sources

- Bob Kroeger's YouTube series, linked from Gugan 4. Series C, "Croquet Shots": https://www.youtube.com/watch?v=qJITkPx7kDI
  (Step 0). Series A, B, D, E and F cover other material.
- The Croquet Association's equipment committee report on high-speed filming at 8,000 fps, with a DVD of the clips:
  https://croquet.org.uk/?d=1475 (the site refused automated fetching, 2026-12-13). The DVD's files would replace a
  screen recording.

## Later, not in this cut

- An overlay of the model's outlines on the video (the user chose side by side first; an overlay mixes in the filmed
  mallet and ball placement).
- Marks for the balls after contact (the clip's own w₁, v₂), committed clip records under `reference/clips/` cited by
  URL, date and SHA-256, and clip figures as scorecard rows: each by the user's ruling.

## Non-goals

- No automatic tracking, perspective correction, overview angle or top-down comparison.
- No hosting, fetching or committing of footage.
- No engine change, no new scorecard rows.
