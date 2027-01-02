# The sound of a shot

2027-01-02. The knocks of a shot are heard as it is shown: the mallet on a ball, a ball on a ball, a hoop or the peg.

## 1. What was decided (the user, 2027-01-02)

- **The sounds are our own,** made by the app to measure as recordings do. No recording is in the app or the repository.
- **Only what an ear picks out is played.** A ball rattling through a hoop is not to sound like a machine gun.
- **Through a hoop,** knocks no more than 5 ms apart are heard as one. Of three ways tried by ear, this sounded best.
- **They are heard from wherever the view is,** not from the player's head, so that the sound stays with the action.
- **No thud from the lawn** is played under a hard hit, unless evidence of one is found.

## 2. Which knocks there are

`src/lab/knocks.ts` lists every knock of the strike and of the roll after it: when, what met what, where, and how fast
the two closed just before. `FramedPlay.knocks` has them.

- **How fast they close** sets how loud and how bright a knock is. The engine has a ball touch a hoop's wire again
  about 1.5 ms after it first does, closing at almost nothing. That second touch comes out silent by itself.
- **The mallet's speed** is taken along its head, whichever end meets the ball.
- **The mallet on a hoop or the peg** is listed at the speed of its head.

## 3. What each sounds like

`src/viewer/knockSound.ts` makes each knock from a few notes, each dying away within a few hundredths of a second.

- **A harder hit is brighter.** A strike's mean pitch is 625 + 355·ln(speed / 1.25) Hz, the speed in m/s. That follows
  the fifteen filmed strikes of Series C, of 1.25 to 8.85 m/s (youtube.com/watch?v=qJITkPx7kDI), whose pitch goes
  closely with the logarithm of the speed (r = 0.93). The speeds used are kept within 1 to 9 m/s.
- **A ball on a ball** is a little duller than a strike at the same speed, a hoop the same, and the peg brighter (§5).
- **How loud** it is goes with the closing speed, and falls by half as the distance doubles (both assumed).
- **The distance** is from the eye of the view. Nothing counts as nearer than 1.7 m, about a standing player's ear from a
  ball at their feet (assumed), or a close view would be far too loud.
- **Too faint to hear** is under a three-hundredth of the loudest (assumed), and is not played.
- **No delay** is put in for a far-off knock, for the sound to go with the picture.

## 4. Playing them

- **As the shot is shown,** at full speed and in slow motion, `Struck.svelte` makes each knock ready a quarter of a
  second early, so that it is heard on time however unevenly the picture is drawn. Knocks less than a tenth of a second
  apart are made ready together, so that the time between them is exact.
- **Slow motion** spreads the knocks out and leaves the sound of each as it is.
- **Not while swinging:** the shot is worked out after the swing, and is heard as it is then shown.
- **"Turn sound off"** is at the top in practice and under "More" in a game. It starts on, and the choice is kept on the
  device.
- **Browsers** allow sound only once something has been pressed, which a swing does. Where it is still not allowed the
  shot is shown without.
- **An iPhone's silent switch** is obeyed.

## 5. What was measured

Films were measured and not kept in the repository. They are cited as they were on 2027-01-02.

| What | Strike | What was hit | Film |
| --- | --- | --- | --- |
| A hoop, close to, 11 hits | 973 Hz | 954 Hz | youtube.com/watch?v=AuO9ZQx1Tag |
| A hoop from 12 yards, 5 hits | 1,246 Hz | 1,344 Hz | youtube.com/watch?v=EAPbkXAOft8 |
| A ball from 7 yards, 5 hits | 884 Hz | 847 Hz | youtube.com/watch?v=tRei17vxm4w |
| A ball from 13 yards, 2 hits | 1,373 Hz | 959 Hz | youtube.com/watch?v=3cLKhyed2DI |
| The peg from 13 yards, 6 hits | 1,080 to 1,200 Hz | 1,325 to 1,510 Hz | youtube.com/watch?v=zExYAo2uVnw |

- **A hoop does not ring.** It is a knock much like the others, and a slightly longer one.
- **Two balls close together** (youtube.com/watch?v=WUmr6UnTDWA): the strike and the ball's knock are 27 ms apart over a
  wide gap, 8 ms over a small one, and one sound when nearly touching. The engine has 8 ms over 2 cm.
- **The sounds made** measure within 1% of the strikes' fit, and within about 5% for a ball and a hoop.
- **What is not known:** the speeds in these five films, whether the ball aimed at in the roquets was fixed down, and how
  loud one kind is beside another, for the microphone was nearer to some. All four kinds are as loud at one speed
  (assumed).

## 6. Left out

- The thud of a hard hit in the lawn, and a ball landing after a jump.
- Left and right: a sound comes from the middle wherever it is in the view.
