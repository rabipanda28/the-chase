# The bowling action: what to fix

31 December 2026. Looked at frame by frame on an emulated phone (375 x 708, low quality, upright), from the normal camera and close from the side. Five bowlers: Sable (quick, 146), Fenn (fast-medium), Reedholm (slower ball, 108), Hollowmere (off spin), Quickthorn (leg spin).

**In short.** The bowler runs in well, then stops dead at the crease and bowls standing still. The arm slows down as the ball leaves, then folds up beside the head. Fix those two and it will look like bowling.

Times are seconds before (-) or after (+) release. Speeds are measured from the game's own joints.

## What you see most

The game waits at release while you choose a shot, so **the release pose is on screen longer than any other**. The bowler is only about 70 of 708 points tall, so the shape of the body and arm matters. Fingers hardly do.

Replays start at release and look at the batter, so the action is never in one. All of this is about the live ball.

## What is already right

- Back foot lands before front foot, for pace and spin.
- Front leg braced at release: knee 169 degrees for pace, 163 for spin.
- Side-on as the back foot lands, chest to the batter at release.
- Front arm goes up, then pulls down.
- Bowling arm straight and within about 11 degrees of upright at release.
- In the run-up itself, feet slip under 10 cm a step.

## What looks wrong

Pictures are in `/tmp/claude-0/s/334917206992/scratchpad/po_bowl/`. That folder is temporary. Line numbers move as people edit, so function names are given too.

**1. The run stops dead.** Seen in all five. The quicks go from 5.4 metres a second to nothing in one frame, at -0.62. They then leap straight up, stand on one leg, and move only about half a metre before release. Spinners go from 2.6 to nothing. Real quicks still average [5.3](https://www.semanticscholar.org/paper/Relationships-between-fast-bowling-technique-and-in-Worthington-King/2dc2c38ced666ac1553b628593d30127223f8e16) metres a second as the back foot lands.
- Picture: `sable_side.png`, -0.62 to -0.34.
- Cause: `updateRunup` in `director.ts` (190-191) stops the body at a fixed spot. The hips in `BOWL_PACE` and `BOWL_SPIN` (`poses.ts` 140 and 150) barely travel.

**2. The arm slows down at release, then folds.** The hand peaks at 12 metres a second, but is down to under 4 as the ball leaves. Then the elbow closes from 166 to 31 degrees within 0.08, so the hand goes past the ear. It looks like scratching, not bowling. Same for spin.
- Picture: `sable_bowlc.png`, `reed_bowlc.png`, `leg_bowlc.png`, all at +0.05.
- Cause: the hand is placed at a few points in space and goes nearly straight from one to the next, cutting past the head. `poses.ts`, `rh` in the release key (145, 154) and the key after it.

**3. The ball is not in the hand.** It trails by up to 21 cm at 60 frames a second and 39 cm at 30. It is a clear gap in the arm swing.
- Picture: `sable_side.png`, -0.10 and -0.05. `leg_side.png`, -0.08.
- Cause: the ball is placed before the body moves (`updateRunup`, 192, then `actors`, 783). The body also moves one frame on after release, so the held picture has the ball 6 to 15 cm from the hand. It is hung on the knuckle, not the fingers.

**4. Spinners appear to throw it.** The elbow bends to 126 degrees, then snaps to 166 in the last 0.06. The laws allow about 15 degrees of straightening. This is 40.
- Seen in the measurements for both spinners. From the normal camera it shows as a bent arm: `leg_bowlc.png`, -0.10.
- Cause: `rh` between the keys at 0.48 and 0.62 in `BOWL_SPIN`. The hand passes too close to the shoulder.

**5. The feet do not carry the weight.** Pace: the back foot slides about 40 cm *backwards* just before the front foot lands. The front foot then leaves the ground at +0.08 and the back foot lands at +0.37, so the bowler floats for 0.3.
- Picture: `sable_side.png`, -0.34 to -0.20, then +0.07 to +0.20.
- Cause: `rf` at 0.44 and `lf` at 0.78 and 1.05 in `BOWL_PACE`.

**6. The follow-through is thin.** The quick straightens up on the spot, arms hanging, at +0.6. The spinner hardly moves and ends standing square. In both, the hips crawl, then speed up again when the jog starts.
- Picture: `sable_bowlc.png` and `leg_side.png`, +0.3 and +0.6.
- Cause: last keys of both actions, and the jog in `build` (`director.ts` 353-355).

**7. The guide covers the hand at release.** The pale strip is drawn over the bowling arm. On a good length ball the red ring sits on the hand too. This is the picture you look at longest.
- Picture: `leg_bowlc.png` and `reed_bowlc.png`, at 0.
- Cause: `showGuide` (`director.ts` 204 and 209) draws on top of everything.

**8. Everyone bowls the same.** The three quicks match to within 2 cm, and so do the two spinners from the back-foot stride on. All quicks run in at 5.4, whether they bowl 131 or 146.
- Picture: compare `off_side.png` with `leg_side.png`.
- Cause: one action each for pace and spin, and one speed (`bowl`, 176). No wrist moves at all: the hand copies the forearm (`rig.ts` 273).

**9. The run-up has no build.** Full speed from the first frame. The first step slides 30 to 48 cm, and the bowler jumps 0.7 to 2.5 m to the mark. Held upright, the shot panel hides this. Not checked on its side.
- Seen in the measurements only. Cause: `bowl` (180) and `showField` (113).

## What to build, in order

### 1. Keep the ball in the hand (small)

Place the ball after the body has moved, in the fingers, and hold the body still on the release frame.

- Ball within 5 cm of the fingers on every frame up to release, at 30 and 60 frames a second.
- On the held frame, ball and hand touch.

Do this first. It stands alone, and a faster arm would make the gap worse.

### 2. Bowl through the crease (medium)

The run carries into a leap forward, a planted back foot, a long stride and a braced front leg. Fixes 1 and 5. **The biggest gain.**

- No frame-to-frame change in hip speed above 1 metre a second.
- Quicks: at least 4.5 as the back foot lands, 3 as the front foot lands, 2 at release. Spinners: at least 1.5 until the front foot lands.
- Quicks: back foot lands about 0.30 before release, front foot about 0.10. Today it is 0.47 and 0.19. These are my targets by eye, not from a study.
- A foot that is down slips under 5 cm. The back foot never moves backwards.
- Front foot stays down until at least +0.15. After release, both feet are never off the ground for more than 0.1.
- The head drops no more than 12 cm from back-foot landing to release.
- Front foot lands where it does now: heel behind the line, and over it for a no-ball.
- Release point within 10 cm of today's. No longer from tap to release than today.

### 3. A full swing of the arm (small)

The arm goes round the shoulder in one circle, fastest at release, down across the body to the far hip. Fixes 2 and 4.

- Hand fastest within 0.03 of release: 14 metres a second or more for pace, 9 for spin.
- Elbow straightens no more than 15 degrees from shoulder height to release.
- Elbow stays above 140 degrees until the hand is below the chest.
- The wrist stays at least 35 cm from the head joint. Today it comes within 20 for pace and 11 for leg spin.
- Arm still within 15 degrees of upright at release.

I tried three extra hand keys on the quick, in the browser only. The hand reached 20 at release and the arm stayed straight until +0.10 (`trial.png`). The chest and hips need values in those keys too, or the body pauses.

### 4. Follow through (small, after 2 and 3)

Quick: back leg comes through, chest over the front knee, two or three slowing steps to the off side. Spinner: turns on the front foot, back leg comes round, then settles.

- Hip speed only falls after release until the bowler stops, unless they go to field.
- The bowling hand finishes outside the far hip.
- Quicks are clear of the middle of the pitch by their third step.
- Return catches, fielding, appeals and celebrations start as smoothly as today.

### 5. Clear the hand at release (small)

- No strip, ring or line over the bowler on the held frame. Start the drawn path just in front of the hand.
- Line, length and the stumps marker read as clearly as now.
- The review picture does not change.

### 6. Bowlers you can tell apart (medium, last)

Vary what shows at 70 points tall, not the fingers.

- Speed of run-up goes with the bowler: Sable quickest, Reedholm slowest.
- Off spin: more upright and chest-on. Leg spin: more side-on, arm slightly lower, bigger turn after release.
- With names and numbers hidden, a tester picks quick, off spin and leg spin from the side strips.
- Numbers 2, 3 and 4 above still pass for each.

A run-up that builds from a walk to full speed fits here. Leave it out if it makes each ball longer.

## For the builder

- The bowler's starting spot is worked out in three places in `director.ts`: `bowl` (179), `updateRunup` (188) and `replay` (288). Change them together, or replays will start with a jump.
- Distance covered at the end of the action is written again in `build` (353), as 1.7 and 0.72.
- Keep `RELEASE_T` at 0.62 and the length at 1.35. Other timings lean on them.
- The bowl camera moves in slowly and should stay as it is. Check the umpire does not hide the new, longer stride.

**How to check.** `node m.cjs measure`, then `python3 an.py sable`, gives every number here. `node m.cjs pics sable side -0.5 -0.2 0 0.05` takes the pictures. Both are in the pictures folder.

## What not to touch

- **Results, odds and saved matches.** This is drawing only. Nothing in `src/engine` changes.
- **The slower ball and cutter.** They should look like the quick ball. That is the bowler's trick, and the card already names the ball.
- **The wait at release.** No shot timer.
- **Text.** Nothing new on screen.
- **Finger and wrist detail.** Too small to see on a phone.
- **Left-arm bowlers, new replays of the bowler, recorded movement.** Not part of this.

## Not checked

A real phone, the game on its side, high quality, no-balls, and how smoothly it runs on the owner's phone. The deliveries were set up by me, and the bowlers put on by hand.
