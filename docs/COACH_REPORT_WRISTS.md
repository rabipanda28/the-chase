# Coach's report: hands and wrists

2 January 2027, version 0.33.0. The owner said the batters often look as if they hold a scalpel, not a bat, and that the two hands do not look right for the stroke. They are right, and it happens on every stroke. Nothing in the game was changed for this report.

## Why it looks like a scalpel

1. **The handle is not in the hands.** It runs through the knuckles and out of the back of the hand, and the fist closes on air beside it. The knuckles sit 0.7 cm from the middle of the handle, where about 3 cm is right (half a handle plus the flesh of the palm). The fingertips are 4 to 4.5 cm away, where about 3 is right, so there is over a centimetre of daylight. The hand also lies along the handle instead of across it: by more than 40 degrees in 57% of frames for the top hand and 68% for the bottom hand. A full grip is about 25 to 35. That is how a pen is held.
2. **The hands are not fixed to the handle.** Nothing in the arm planner says which way round a hand goes, so each hand turns round the handle to wherever the arm is most comfortable. The top hand turns about 230 degrees between stance and backlift, before every ball. In the stance, both blocks and most drives it is the wrong way round: palm to the bowler, where the back of the glove should be. It is on the wrong side in 59% of all frames, the bottom hand in 21%.

The two are linked. The planner lays the hand along the handle because that saves bending the wrist. Put the hand across it and the arms in many strokes cannot reach without over-bending, so the poses need work too (step 3).

## Faults, worst first

Angles are in degrees from a straight, thumb-up forearm. Roll: plus is palm down, minus is palm up. Side bend: plus is towards the thumb. Our limits, from general knowledge and not the handbook: roll 90, bend 65 to 70, side bend 25 to the thumb and 42 the other way. "Contact" is 0.62 s into the stroke. The handbook speaks only of the grip (hands together, top hand tight, bottom hand loose, V12) and the top hand being in control (V16, V18).

| | Stroke and hand | Measured | Should be |
|---|---|---|---|
| 1 | All strokes, both hands | Handle through the knuckles, fingers closed on air | Handle in the palm, fingers and thumb round it |
| 2 | All strokes, top hand, stance to backlift | Turns about 230 round the handle | Stays put |
| 3 | Lofted drives (all four) and both flicks, top hand, contact | Roll 164 to 176, bend up to 76 | Within 90 and 65 |
| 4 | Front-foot drives, bottom hand, contact | Roll 135 to 145 palm up, bend 53 to 68 | Palm behind the handle, roll within 90 |
| 5 | Back-foot drive and punch, both hands, contact | Bottom hand roll 146; the hands slant opposite ways (67 and -48), leaving a wide gap | Hands touching |
| 6 | Stance, straight/off/on drives, both blocks, top hand | Palm to the bowler: 93 to 141 from the right way round | Back of the glove to the bowler or mid-off |
| 7 | Late cut, both hands, contact | The blade faces back towards the keeper; top hand 164 out | Face open towards point |
| 8 | Lofted cover drive, top hand | Flips 171 in one frame, at contact | No hand turns more than about 10 on the bat in a frame |
| 9 | Drives after the ball, both hands | Top hand turns on to 250 to 490 in all, bottom hand about 330 | The wrists roll and the bat turns with them |
| 10 | Ramp and sweeps, top hand, contact | 171 (ramp) and 114 to 116 (sweep, slog sweep) out | Within about 50 |
| 11 | Reverse sweep, bottom hand, contact | 176 out | Within about 50 with the usual grip; some players do swap hands |
| 12 | Gloves | The last joint of every finger and the palm are bare skin | Covered |

Close to right at contact: pull, hook, square cut and leave, apart from the grip itself. The top hand there is 60 to 107 out, but the wrists are near human range. In the pull the wrists do not visibly roll over the ball, because the hands slide instead.

**At phone size** the finger detail is lost. What does show is two separate white blobs beside the handle instead of one stack, the gap in the back-foot punch and the front-foot drives, and the zigzag in the forward block.

## The fix, in order

All of it is how the batter is drawn. Nothing in `src/engine` reads poses or grips, so it cannot change the odds. Line numbers are for 0.33.0.

**Step 1. Put the handle in the hand.** Small, and the biggest gain. Tried on screen with today's arm plans.
- `src/render/arm.ts` 23 and 30, `hold()`: the wrist goes 0.080 back along the hand (now 0.085) *and* 0.030 behind the handle on the back-of-hand side (now 0).
- `src/render/rig.ts` 375 to 383, `curl()`: on a bat, bend the fingers index [20, 95, 125], middle [55, 120, 160], ring [60, 110, 150], little [50, 105, 130] instead of [68, 145, 195] for all. Close the thumb round the handle over the index finger; now it only turns 45 about the hand. Keep the old curl for catching, fielding and carrying the bat.
- Hold the slant to 28 or less where the hand is placed (`hold()`, or after `settle()`).
- `src/render/actor.ts` 155: add the third joint (`k < 3`, with a rounded tip) and a palm piece.

**Step 2. Fix the hands to the handle.** In `hold()`, `round` 0 means the fingers point the way the face looks.
- `arm.ts` 49: add a steep cost outside top hand -60 give or take 50, and bottom hand -50 give or take 40. Side bend limits become 25 to the thumb and 42 the other way (now 25 both ways).
- `src/render/plan.ts` 11: `SL` from [-15, 0, 15, 30, 45, 58] to [20, 28, 35]; line 62's cap of 58 to 35.
- `arm.ts`, `CLIP` above `settle()`: [25, 20, 15] to [25, 10, 5].
- `rig.ts` 48, the fallback when there is no plan: 1.6 and -0.5 to about -1.05 and -0.87.
- Then run `node tools/grips.cjs` again.

**Step 3. Poses in `src/render/poses.ts`, one stroke at a time.**
- Stance (line 8) bat: [-0.1, 0.84, 0.2, 0, -0.93, -0.37, -0.8, 0, 1]. Hands by the front thigh, toe by the back foot.
- Late cut (93), contact bat: [-0.29, 0.93, 0.01, -0.45, -0.5, -0.74, -0.85, 0.1, 0.45]; at 0.85: [-0.14, 0.94, -0.44, -0.4, -0.4, -0.82, -0.85, 0.1, 0.4].
- Flicks (124), contact bat: [-0.04, 0.98, 0.69, 0.02, -0.97, -0.24, 0.3, 0.1, 0.95].
- On drive (63), contact bat: [0.14, 0.92, 0.68, -0.12, -0.94, -0.31, 0.5, 0.1, 0.9].
- After the ball the face has to turn with the hands, towards leg. New face directions at 0.82 (the last three numbers of `f1`): straight 0.9, 0.35, -0.26; off 0.84, 0.54, 0.07; cover 0.58, 0.73, 0.35; on 0.62, 0.31, -0.72. Back-foot drive at 0.86: 0.89, 0.45, 0.06.
- Lofted drives at 0.84: straight 0.89, 0.07, -0.44; off 0.96, 0.11, -0.25; cover 0.98, 0.13, 0.13; on 0.67, 0.07, -0.74.
- No tested numbers yet for the drives at 0.5 and 0.7, square cut, ramp, reverse sweep or slog sweep. In the trial the front elbow went in front of the face in the ramp and under the chin in the cut.

## A warning about steps 1 and 2

They make the hands look right and the joint numbers worse. Moments more than 15 degrees past our limits, top hand then bottom hand:

| | Top | Bottom |
|---|---|---|
| The game's plan today | 6 to 7% | 7% |
| Step 1 with today's plans | 42% | 41% |
| Trial of steps 1 and 2, with the stance, late cut, flick, on drive and ramp poses changed | 48% | 31% |

Close up at contact the trial still looks far more like batting, as the cuff hides much of the bend. But elbows moved up to 61 cm in a twentieth of a second in places, so it would jerk. The trial's plan is a sketch: do not copy it. Step 1 can go in by itself. Step 2 needs step 3 with it, one stroke at a time, watched in motion. Start with the back-foot block, back-foot drive and punch, pull, hook and leave: with a fixed grip those were at most 4 over the limits at contact.

## Done when

- The handle is 2.5 to 3.5 cm from the knuckle bones, and the finger bones 2.8 to 3.7 cm from its middle.
- Neither hand turns more than 50 on the handle from the right grip, nor more than 10 in a frame.
- At contact no wrist is more than 15 past the limits.
- Ball still met on the middle of the bat, feet and head unchanged in `tools/coach.cjs`.

## Not checked

- Movement as video: stills and frame-by-frame numbers only.
- On the phone view today: cover, straight and back-foot punch drives, forward block, pull, cut, late cut, sweep, ramp, leave. Not hook, flick, slog sweep, reverse sweep, on or off drive, back-foot block or any lofted stroke: those were seen or measured on the developer page only.
- Punches: only the back-foot one was looked at. The others use the same pose up to the ball.
- The bottom hand being looser than the top: there is one grip for both, and it was not judged.
- Left-handers, running with the bat, keeper's gloves, mistimed shots, a real iPhone, speed on a phone, and the coach tool's usual match run.
- The step 1 change was tried over the top of the finished pose, not in the game's own code. The other two agents' changes were not seen.
