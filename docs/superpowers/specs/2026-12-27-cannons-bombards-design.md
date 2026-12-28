# Cannons and bombards: design

**Date:** 2026-12-27. **Status:** built. **Roadmap:** the last of the ball–ball contact stages.

## 1. What they are

- **Cannon:** a croquet stroke with three balls in contact. The third ball touches the croqueted ball and may not touch
  the striker's.
- **Bombard:** "simply a croquet shot where the croquet or other ball hits a ball detached on the lawn" (the user,
  2026-12-27).

## 2. Source

Allen Parker, "Cannons for Beginners", SWAN issues 14–17, <https://swfcroquet.org.uk/?p=263>, read 2026-12-27 through a
summarising reader, so its figures are second-hand here. S is the striker's ball, C the croqueted ball, R the third.

| Cannon | Balls | Aim and stroke | Where they go |
|---|---|---|---|
| Wafer | R on the rush line, 1/16 inch from S; both touch C | Along the rush line, harder than a rush | R to the hoop; C some yards into court |
| Corner, for hoop 1 | S–C points 1–2 yards left of hoop 2; R–C square to it | Between hoops 1 and 6; stop shot or drive | C to hoop 2, R to hoop 1 |
| Halfpenny | S–R gap 10 mm | At R; a drive | R just past its hoop, C well up the lawn |
| Banana | C's edge over the line from S to R | At R; a gentle tap | C to one side; S and R within a foot |

The Australian referees' manual has a section on double taps after banana cannons. It refused the reader, so it is not
used here.

## 3. The model

Nothing was added to the engine: its impact already took any number of balls, and its roll-out already plays balls
meeting on the lawn. The lab gains one input, `StrokeExtras.third`:

- `apart`: the gap from the croqueted ball. Under 2 mm it is a cannon, otherwise a bombard.
- `turn`: the direction from the croqueted ball, off the line on from the striker's ball. In line is 0°, the corner
  cannon 90°, the wafer about 120°.

So one slider runs through every three-ball cannon in the table. It stops 0.5 mm short of the striker's ball. A ball to
bombard may lie up to 90° off the line, so that a split shot's striker's ball can be the one that hits it.

Three shots start from it: the wafer, the corner cannon for hoop 1, and a bombard 3 m on.

"Cannons normally occur in a corner but, not exclusively" (the user, 2026-12-28). So both cannons are laid out in
corner 1, the croqueted ball on the corner spot, and may be dragged anywhere from there. The corner cannon's first two
balls point a yard and a half left of hoop 2, within Parker's range; the wafer's third ball is rushed to hoop 4. That
the wafer is for hoop 4 is an assumption.

## 4. Against the source

On the 10 s lawn, from each shot's start:

| Shot | S | C | R |
|---|---|---|---|
| Wafer | 8.1 m | 3.2 m, 52° off the aim | 17.4 m, 1° off the aim |
| Corner | 6.2 m | 22.0 m, 3 m from hoop 2 | 6.7 m, 2 m from hoop 1 |
| Halfpenny, power 1.4 | 8.3 m | 7.0 m | 10.4 m, 3° off the aim |
| Banana, gentle | 1.0 m | 0.9 m | 1.1 m; S and R end 0.4 m apart |
| Bombard, 3 m on | 1.6 m | 3.2 m | 0.7 m |

Each does what the source says of it, with nothing tuned but the start's strength and, for the corner cannon, its aim
within the range Parker gives.

## 5. Open points

- **The corner cannon double-taps.** The striker's ball runs 39 mm, meets the third ball and slows, and the mallet
  reaches it again 12 ms after contact. The judge calls it a possible fault under Law 29.1.6.1. As a drive, aims 15° to
  30° off the croqueted ball all do it, and so does every brake and stop tried; at 35° the ball leaves the face's edge.
  The user does not know whether real ones do the same: they are "normally played with enough power that it's not
  really obvious to the naked eye" (2026-12-27). So nothing contradicts the model, and nothing confirms it; the stroke
  and the judge stay as they are until there is film or a source.
- **The gap between touching balls matters more here.** The lab's 0.75 mm was fitted to straight stop shots. In a wafer
  at power 1.64 the croqueted ball goes 3.6 m with it and 6.4 m with the balls 0.05 mm apart; the third ball goes
  19.7 m and 18.1 m. The corner cannon's croqueted ball goes 22.0 m and 24.0 m. The one gap is kept for every croquet
  stroke.
- **Four-ball cannons** are played too (the user, 2026-12-28): `third.fourth` lies `turn` off the line, touching the
  croqueted ball or the third. The impact took a fourth ball as it was. Nothing it does has been held against a source.
