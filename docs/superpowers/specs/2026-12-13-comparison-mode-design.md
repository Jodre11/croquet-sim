# The viewer's comparison mode: design

**Status:** design, 2026-12-13. **Follows:** the side-on viewer (`2026-11-11-side-on-viewer-design.md`) and the
reality scorecard. **Engine:** unchanged.

## Intent

The user (2026-12-13): "Ultimately, I think I'm going to have to see an animation of these shots and then compare them
side by side with real shots in some way. And then we can decide if they look real." The scorecard holds the model to
Gugan's numbers; the user judges the look (validation by outcome: the right-looking shot, the expected balls, a
playable stroke). The comparison mode puts a real filmed stroke and the model's play of the same stroke side by side
and over each other, on one clock, so the user can see where they differ.

The user will source the video from the internet (2026-12-13); no clip comes with Gugan's measurements. So the mode
reads what it needs from the clip itself, by marks the user places on its frames.

## Decisions (assumptions until the gate)

1. **The clip stays on the user's machine.** It is opened from disk (a file input, played from an object URL), never
   uploaded, fetched by the app or committed. The repo cites, never mirrors: a clip is recorded by its URL, the date it
   was fetched and its file's SHA-256, beside the marks (item 6).
2. **Side-on clips only.** The camera is taken as square to the stroke's plane; perspective is not corrected. The
   error is the clip's, stated on screen ("assumes a side-on camera").
3. **Time from two rates.** The user enters the capture rate (frames per second filmed, e.g. 8,000) and the file's
   playback rate (e.g. 24 or 30). One file frame is 1/capture seconds of the stroke. Frames are stepped with
   `requestVideoFrameCallback`, which reports each presented frame's media time.
4. **Marks, not tracking.** On paused frames the user clicks:
   - **scale:** the striker's ball's two edges on one frame; the ball's diameter (the engine's, 92 mm) sets metres per
     pixel;
   - **turf:** two points on the turf line, giving the horizontal and the ground's height;
   - **contact:** the frame the face first meets the ball, t = 0 on both clocks;
   - **mallet speed:** the face's leading edge on two frames before contact; U is their distance over their time;
   - **lean (optional):** two points on the shaft at contact; the shaft's angle from vertical is the face angle α,
     as Gugan defines it;
   - **balls after (optional):** each ball's centre on two frames after the balls part; w₁ and v₂ as Table 6 reads them.
   No computer vision: marks are cheap, exact enough at 1–2 px, and need no dependency.
5. **The model plays the clip's stroke.** The user picks the stroke type; the model plays it at the clip's U (power
   bisected on the planned contact speed, as `scripts/table6.ts`'s `powerFor`, moved into `src/lab`) and at the clip's α
   where marked, else the type's default lean. Everything else is the type's text book. Gugan's nine Table 6 rolls are
   presets: picking C3H loads U 3.55 m/s and α 23.5°, and shows his figures beside the clip's and the model's.
6. **The marks are saved as a small JSON file** the user downloads and can re-open with the clip:
   `{ url, fetched, sha256, capture, playback, marks }`. A file worth keeping is committed under
   `reference/clips/` (numbers only, no footage); the SHA-256 checks a re-opened clip is the same file.
7. **Two views.** *Side by side*: the clip on the left, the side-on canvas on the right, both scaled to the same metres
   per pixel and aligned on the striker's ball at contact. *Overlay*: the model's mallet, shaft and balls drawn as
   outlines over the video, registered by the scale, the turf line and the striker's ball's centre at contact. A toggle
   switches them.
8. **One clock.** The time bar drives both: model time t, video time = contact's media time + t·capture/playback.
   Frame step moves by one clip frame (1/capture s of stroke time), and the model shows its state at that instant. The
   viewer's automatic slow-down is off in this mode: the clip is already slow, and both run at the clip's rate.
9. **Readout.** A table of U, α, w₁/U and v₂/U for the clip (from its marks), the model, and Gugan where the clip is a
   preset; and the model's flags (re-contacts, turf) at their times, so a catch like C3H's at 6.5 ms can be looked for
   in the clip's frames.

## The screen

A third mode beside the viewer's shot picker: *Compare*. Open clip; the rates; the mark tools in the order of item 4,
each showing its result (mm/px, U, α); the stroke type or preset; Run; then the two views, the shared time bar with
frame step, and the readout. Until the scale, turf and contact marks are placed, Run is disabled and the screen says
which mark is missing.

## The parts

- `src/viewer/compare/calibrate.ts`: pure functions from marks and rates to the clip's scale, ground, t = 0, U, α, w₁
  and v₂; and the mapping between model time and media time.
- `src/viewer/compare/Clip.svelte`: the video element, frame stepping, the mark layer (a canvas over the video).
- `src/viewer/compare/Overlay.ts`: the side-on drawing's world-to-pixel transform taken from the clip's calibration
  instead of the fitted frame (`draw.ts`'s `px`), drawing outlines only.
- `src/lab/powerFor.ts`: `powerFor` moved from `scripts/table6.ts` (the script imports it back), so the browser can
  find the power for a speed.
- `src/viewer/compare/presets.ts`: the Table 6 rolls (U, α, Gugan's figures), read from the one list the scorecard
  uses.

The worker, the play and the drawing are the viewer's; the engine is untouched.

## Testing

- `calibrate.ts` on constructed marks: known scale, speed, angle and time mapping, to floating-point tolerance; marks
  out of order or degenerate (two identical points) rejected with a message.
- `powerFor` in `src/lab` gives the scorecard's powers bit for bit (the scorecard still passes unchanged).
- A smoke test by hand, recorded: open a public side-on clip, place the marks, play C3H's preset beside it, step
  frames through contact, switch to the overlay.

## Sources to try first

Fetched by the user; none checked frame by frame yet.

- The Croquet Association's equipment committee report on high-speed filming of roll and stop shots at 8,000 fps,
  with a DVD of the clips, probably the footage Gugan 4 analysed: https://croquet.org.uk/?d=1475. Whether the DVD can
  still be had is for the CA's office.
- Bob Kroeger's slow-motion clips at 1,000 fps, single-ball shots, on the CA's technical page:
  https://www.croquet.org.uk/?p=tech/exp
- The Toronto Croquet Club's list of slow-motion collections (Kroeger, De-Vene, Chapman):
  https://sites.google.com/site/torontocroquetclub/playing-help/videos-tutorials

## Non-goals

- No automatic tracking, perspective correction or top-down comparison (a top-down clip is a later item).
- No hosting, fetching or committing of footage.
- No engine change, no new scorecard rows (a clip's figures may become rows later, by the user's ruling).

## For the user at the gate

1. Marks by hand (recommended) against automatic tracking: tracking needs a vision library and fails on blurred
   frames; marks take a minute per clip.
2. Whether a clip's marked figures should join the scorecard as rows once trusted.
3. The ball diameter as the scale: the clip's balls are assumed regulation (92 mm).
