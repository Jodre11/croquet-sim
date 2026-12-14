# The viewer's comparison mode: design

**Status:** design, 2026-12-13; reviewed 2026-12-14 (three-lens panel), first cut chosen by the user. **Follows:** the
side-on viewer (`2026-11-11-side-on-viewer-design.md`) and the reality scorecard. **Engine:** unchanged (0.59.0 at
review).

## Intent

The user (2026-12-13): "Ultimately, I think I'm going to have to see an animation of these shots and then compare them
side by side with real shots in some way. And then we can decide if they look real." The scorecard holds the model to
Gugan's numbers; the user judges the look (validation by outcome: the right-looking shot, the expected balls, a
playable stroke). The comparison mode puts a real filmed stroke and the model's play of the same stroke side by side,
on one clock, so the user can see where they differ: the hop, the head's path, the turf's reaction, the follow-through,
the balls parting.

The user will source the video from the internet; no clip comes with Gugan's measurements. So the mode reads what it
needs to set up the model's play from the clip itself, by marks the user places on its frames.

## Step 0: look at the footage first

Before the build, the user fetches one or two clips (Sources, below) and notes, for each: the camera's angle to the
stroke, the stated capture rate, any speed ramps, cuts or slowed sections, and the strokes shown. Decisions 2 and 3 are
revisited against what is found; if no clip is near side-on with a stated, constant capture rate, the mode waits.

## Decisions

1. **The clip stays on the user's machine.** It is opened from disk (a file input, played from an object URL), never
   uploaded, fetched by the app or committed.
2. **Side-on clips only.** The camera is taken as square to the stroke's plane; perspective is not corrected. The screen
   states "assumes a side-on camera and a constant capture rate". The stroke's direction comes from the marks (the
   contact point's side of the striker's ball): a clip played right to left is mirrored, so it reads as the canvas does
   (to the right, `draw.ts`'s `px`), and α's sign follows.
3. **Time from two rates.** The capture rate (frames per second filmed, e.g. 1,000 or 8,000) is entered by the user;
   the mode refuses to run without it and never fits it from the motion. The file's playback rate is filled in from the
   media times `requestVideoFrameCallback` reports between frames, and can be edited. One file frame is 1/capture
   seconds of the stroke.
4. **Marks, not tracking.** On paused frames the user clicks, in the video's intrinsic pixels (not the display's):
   - **scale:** the striker's ball's two edges on one frame before contact; the ball's diameter (the engine's, 92 mm,
     taken as regulation) sets metres per pixel, and their midpoint is the ball's centre;
   - **turf:** two points on the turf line, giving the horizontal and the ground's height;
   - **contact:** the frame the face first meets the ball, t = 0 on both clocks;
   - **mallet speed:** the face's leading edge on two frames before contact, at least 1 ms of stroke time apart and
     the later within 2 ms of contact; U is their distance over their time (an average over the span, shown as such);
   - **lean (optional):** two points on the shaft at contact; the shaft's angle from vertical is the face angle α, as
     Gugan defines it.
   No computer vision: marks are cheap, exact enough at 1–2 px, and need no dependency.
5. **The model plays the clip's stroke.** The user picks the stroke type, any of the viewer's map types (drive,
   stop-ac, the three rolls, single-ball). The model plays it at the clip's U, at the clip's α where marked, else the
   type's default lean; everything else is the type's text book. The power is bisected on the planned contact speed
   (`powerFor`, moved into `src/lab` and widened from the rolls to every map type, with the plan as an argument so a
   marked α is played at its own power). Where U is beyond the type's reach, the screen says so and plays nothing. The
   play is the viewer's: the found hold, on the lawn chosen in the viewer's inputs (default Gugan's 13 s).
6. **The marks are saved as a small JSON file** the user downloads and can re-open with the clip:
   `{ capture, playback, type, marks }`, each mark a point in intrinsic pixels and its frame's media time. Nothing is
   committed.
7. **Side by side.** The clip on the left, the side-on canvas on the right, both scaled to the same metres per pixel and
   aligned on the striker's ball's centre at contact.
8. **One clock.** t = 0 is the model's `impactStart` (the face's first contact) and the clip's contact mark. The time
   bar spans the clip's frames: video time = contact's media time + t·capture/playback. Frame step moves by one clip
   frame (1/capture s of stroke time); the model shows its frame at or before that instant (its frames are 4 ms apart in
   the swing and 0.1 ms through the impact, so before contact one pose holds for several clip frames). The viewer's
   "Slow at contact" toggle is set off in this mode: the clip is already slow, and both run at the clip's rate.
9. **Readout.** U and α for the clip (from its marks) and the model; and the model's flags (re-contacts, turf) at their
   times, from the viewer's `followFlags`, so a catch like C3H's (6.5–7.5 ms at engine 0.58.0; re-checked at the
   current engine before quoting) can be looked for in the clip's frames.

## The screen

A *Compare* toggle in the viewer's header switches the screen; the viewer's shot inputs are hidden in Compare (the lawn
is kept), and its auto-replay does not run there. Open clip; the rates; the mark tools in the order of item 4, each
showing its result (mm/px, U, α); the stroke type; Run; then the two panes, the shared time bar with frame step, and the
readout. Until the scale, turf, contact and mallet-speed marks are placed, Run is disabled and the screen says which
mark is missing.

## The parts

- `src/viewer/compare/calibrate.ts`: pure functions from marks and rates to the clip's scale, ground, direction, t = 0,
  U and α; and the mapping between model time and media time.
- `src/viewer/compare/Clip.svelte`: the video element, frame stepping, the mark layer (a canvas over the video).
- `src/viewer/compare/Compare.svelte`: the screen; the side-on pane is the viewer's drawing at the clip's scale.
- `src/lab/powerFor.ts`: `powerFor` moved from `scripts/table6.ts` (the script imports it back), taking any map type
  and a plan (default the text book).

The worker, the play and the drawing are the viewer's; the engine is untouched.

## Testing

- `calibrate.ts` on constructed marks: known scale, speed, angle, direction and time mapping, to floating-point
  tolerance; marks out of order, too close in time, or degenerate (two identical points) rejected with a message.
- `powerFor` in `src/lab` gives the scorecard's powers bit for bit with the default plan (the scorecard still passes
  unchanged); with a changed lean it meets U.
- A smoke test by hand, recorded: open a public side-on clip, place the marks, play the clip's own stroke at its marked
  U and α beside it, step frames through contact.

## Sources to try first

Fetched by the user; none checked frame by frame yet.

- Bob Kroeger's YouTube series, linked from Gugan 4; Series C, "Croquet Shots": https://www.youtube.com/watch?v=qJITkPx7kDI
  (Series A–F cover other material). Capture rate to be read from the video's own captions or notes.
- The Croquet Association's equipment committee report on high-speed filming of roll and stop shots at 8,000 fps, with
  a DVD of the clips, probably the footage Gugan 4 analysed: https://croquet.org.uk/?d=1475 (the site refused automated
  fetching, 2026-12-13). Whether the DVD can still be had is for the CA's office.

## Later, not in this cut

- An overlay of the model's outlines on the video (the user chose side by side first; an overlay mixes in the filmed
  player's mallet, stance and ball placement).
- Gugan's Table 6 rolls as presets with his figures beside the clip's, once his footage is in hand; this needs `ROLLS`
  moved into `src/lab` with each roll's α.
- Marks for the balls after contact (w₁, v₂), committed clip records under `reference/clips/` cited by URL, date and
  SHA-256, and clip figures as scorecard rows: each by the user's ruling.

## Non-goals

- No automatic tracking, perspective correction or top-down comparison.
- No hosting, fetching or committing of footage.
- No engine change, no new scorecard rows.
