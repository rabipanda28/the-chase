## Round 3, 2 January 2027 (version 0.30.0)

680 balls on medium. Seeds 61-63 as the computer plays them. Seeds 64-69, and the old seeds 25, 27, 28, 35, 38, 43, 46, 47 and 48, starting with SHOTS. Six runs of up to 24 balls of one stroke: back-foot block 70-72, pull 73-75, cut 76-78, front-foot block 79-81, cover drive 82-84. Besides the tool, every frame of each stroke was read for hand speed, hips, feet and the distance from bat to body. Pictures were opened for at least two examples of bugs 1 to 4, and one each for 5, 6 and 7, which also rest on the frame-by-frame figures. "Update 48" below means the same seeds run on that version.

The reverse sweep, ramp, sweeps, punches, late cut, hook, flick and lofted versions were left to another review.

In the commands, SHOTS is the usual list and `N x stroke` means the stroke's name N times with commas between, for example `forwardDefence,forwardDefence,forwardDefence` for 3.

### The claimed fixes

| Claim | Verdict | What was seen |
|---|---|---|
| Front arm long in the pull | Fixed for most balls | 47 pulls: usual elbow 166 degrees, 11 under 130, 2 under 100. The bent ones are mostly straight or leg-side balls at hip height, and short ones. Seed 47, ball 3 is still 92 and the elbow sticks out in the picture |
| Front-foot block not leaning back to a rising ball | Partly | 27:1 is 21 degrees and 48:1 is 28, and both look right. But on seeds 79-81, back of a length is over 35 on 6 of 12 (up to 47; Update 48 had 10 of 12, up to 63), and a short ball is over 35 on 15 of 15. See bug 1 |
| Hands steady in the high block (28:2) | Fixed | The hands go up over about 0.15 s, get there before the ball and stay above the helmet to 0.91, about 0.3 s after it. No jerk |
| Bat clear of the shirt in a block to a bouncer | Fixed for the back-foot block only | 15 blocks to a ball above 1.2 m, up to 1.68 m. Clear in the pictures of 28:2, 70:6, 70:13 and 71:6, and the bat never comes nearer than 23 cm to the spine on any of the 15. On the front-foot block it goes through the shirt and neck (bug 1) |
| Head steadier on the pull | Fixed for balls hit cleanly, with one exception | Good length or shorter, hit cleanly: 3 of 22 over 15 cm, by 1 to 2 cm. Full balls 35:3, 43:3 and 46:3 move 13, 11 and 7 cm. 38:3, full and wide, still moves 25 cm, and 75:7 moves 28. These are 3 to 4 cm more than the fixer's figures. Four very wide yorkers moved 36 to 53 cm, a little over the accepted 30 to 45. Edged and mistimed pulls move up to 29 cm on other balls; part of that is the drawn mistake |

### 1. Blocking a short ball off the front foot, the bat lies flat through the neck and shirt (serious)
- **Seen:** 15 of 15 short balls on seeds 79-81. Update 48 was the same, 15 of 15, so it was missed, not caused. These blocks were asked for; the computer did not choose one in seeds 61-63.
- **Should be / is:** bat straight and angled down (V15-16). It is 75 to 111 degrees from upright: level at chin height, handle out in front, blade going back past or through the neck and shoulder. After the ball it drops through the chest. Back of a length is milder: 6 of 12 over 35 degrees, up to 47.
- **Replay:** `node tools/coach.cjs look 81 8 Adwentide forwardDefence 0.613 medium` with 8 x forwardDefence, and `node tools/coach.cjs look 80 3 Thornquill forwardDefence 0.62 medium` with 3 x forwardDefence
- **Cause:** `forwardDefence` in `poses.ts` has `hands: { top: 1.39 }`. In `aim()` in `rig.ts` a ball too high for that limit tilts the bat across instead of lifting the hands. The back-foot block was given 1.98. Perhaps play the back-foot block when the ball is above the waist, as `strokeOf` already swaps drives; raising the limit alone would put a stretched front foot under raised arms.
- **Done when:** the lean is 5 to 35 degrees on every block on seeds 79-81, and the bat stays over 20 cm from the spine. Full and good length must stay at 21 degrees.

### 2. Cover driving a straight full ball, the bat is behind the front leg (serious)
- **Seen:** 12 of 12 full balls and yorkers on middle or leg stump (seeds 66, 68 and 82-84). On 6 of 6 good-length ones the foot is on the ball's line too; no picture was opened of those. Off stump is tighter than it should be, wider is fine. Straight, off and on drives are fine.
- **Should be / is:** front foot beside the ball, leaving room for the bat (V18, V43). The foot lands on the ball's line, from 9 cm on its leg side to 17 cm past it on the off side, where a wider ball gets about 23 cm of room. The pad stands between the bat and the bowler, so the ball meets the pad in the picture and the bat would have to come through the leg.
- **Replay:** `node tools/coach.cjs look 68 6 Everwend coverDrive 0.616 medium SHOTS`, and `node tools/coach.cjs look 83 8 Thornquill coverDrive 0.612 medium` with 8 x coverDrive
- **Cause:** from reading the code, not tested. In `actor.ts` the front foot may move at most 0.24 m to leg (`clamp(x - at.lf[0], -0.62, 0.24)`). The cover drive is drawn with that foot 0.16 m to the off side, so for a ball on middle it needs about 0.45.
- **Gap in the tool:** "front foot beside the ball" only checks that the foot is near, not which side it is on, and skips yorkers.
- **Done when:** the ball is at least 15 cm to the off side of the foot on these balls, and the legs are not crossed.

### 3. Cutting or pulling a short ball along the ground: cramped arms, then the hands fall away from it (medium)
- **Seen:** the hands drop over 20 cm in the 0.07 s after contact on 7 of 7 cuts and 4 of 5 pulls to a ball above 1.1 m. Also on Update 48 (27:12). The computer plays this cut itself (27:12, 28:13, 35:11).
- **Should be / is:** long arms, high to low (V18-20). On the cut the front elbow is 40 to 102 degrees and the hands are tucked under the chin. Then they fall up to 48 cm while the ball is still beside the face, so it looks like a miss. The lofted cut does not drop.
- **Also:** in the cut the back foot goes to leg, not across to off (V18-19): 5 of 5 kept down on seeds 64-69, by 20 to 61 cm.
- **Replay:** `node tools/coach.cjs look 28 13 Thornquill squareCut 0.617 medium SHOTS`, then with 0.66. And `node tools/coach.cjs look 78 7 Wrenfield squareCut 0.66 medium` with 7 x squareCut
- **Cause:** the `flat` part. After contact the `across.stay` line in `rig.ts` pulls the hands down to their drawn height within 0.07 s. That was meant for low balls; for a high one there is far to fall. The cramped arms: cause not proven, probably the body not moving away from a high ball.
- **Done when:** the hands drop less than 20 cm in the 0.07 s after contact, and the front elbow is over 100 degrees on cuts above 1.1 m. A low pull or cut must still not climb more than now.

### 4. Blocking a wide ball, the batter topples sideways over planted feet (medium)
- **Seen:** 9 of 9 back-foot blocks to a ball more than 60 cm outside off (seeds 70-71), and once on the front foot, doing the splits (64:1). Same on Update 48.
- **Should be / is:** back foot back and across, feet together, tall (V17). The feet stay on the stumps and the hips go 21 to 39 degrees out to the side; the head is up to 56 cm outside the feet.
- **Replay:** `node tools/coach.cjs look 71 10 Thornquill backFootDefence 0.622 medium` with 10 x backFootDefence, and `node tools/coach.cjs look 64 1 Fellgate forwardDefence 0.62 medium SHOTS`
- **Cause:** `rig.ts`, by reading: both feet step across for a ball down leg ("To one down the leg side both feet step across"), but there is nothing like it on the off side for a back-foot stroke. On the front foot, `actor.ts` only moves the foot to a ball below 0.75 m and less than about 0.24 m to leg, and this one was 0.95 m high.
- **Done when:** the hips are under 20 degrees from above the feet, or beyond arm's reach the bat plays and misses.

### 5. The front-foot block is snatched, not placed (medium)
- **Seen:** 9 of 9 on seeds 27, 28, 48 and 64-69. Same on Update 48 (3 of 3).
- **Should be / is:** a soft, controlled block with the top hand in charge (V15-16). The bat goes from the backlift to upright in about three frames, its toe at 48 m/s (usual), twice a straight drive's 23 and nearly four times the back-foot block's 13. Then it waits, almost still, for about 0.1 s until the ball comes.
- **Replay:** `node tools/coach.cjs look 65 1 Fellgate forwardDefence 0.448 medium SHOTS`, then 0.464 and 0.481
- **Cause:** `forwardDefence` in `poses.ts`: the lift is held to 0.41 and the finished block is set at 0.5.
- **Done when:** the toe stays under 25 m/s, and the bat still meets every ball.

### 6. After a low cut the batter sags (small)
- **Seen:** the hips drop over 10 cm just after contact on 18 of 24 cuts below 1.1 m, 21 at most. On 19 of 40 pulls too, 14 at most; that looks natural in the picture. Same on Update 48.
- **Should be / is:** by eye: balance held through the shot. The knees give way after the ball has gone.
- **Replay:** `node tools/coach.cjs look 28 5 Thornquill squareCut 0.692 medium SHOTS`, against 0.626
- **Cause:** likely the same line as bug 3: as the hands are held low, `lean()` pulls the hips down after them.
- **Done when:** under 10 cm.

### 7. The leg-spinner's stride is as short as the off-spinner's (small)
- **Seen:** every ball measured: leg spin 0.94 m (21 balls), off spin 0.93 m (6 balls). Pace is 1.5 to 1.6.
- **Should be / is:** short for finger spin, long for wrist spin (V30).
- **Replay:** `node tools/coach.cjs look 62 27 Quickthorn BOWL_LEG 0.476`
- **Cause:** `varied()` in `poses.ts` makes both from `BOWL_SPIN` and has no setting for the stride.
- **Done when:** leg spin is clearly longer, say over 1.15 m (our figure), with the front leg still braced and the foot not sliding.

### Watch, not reported as bugs
- **Pull to a full ball:** the bat climbs 9 to 26 cm after contact on 12 of 12 full balls and yorkers in the main runs. The ball is at the boots, so the bat has to come up; it looks fine in the one picture opened.
- **Face not turned down to a yorker:** 20 of 25 over our 40 degrees, usually about 50. The head is bowed in the pictures and eyes do the rest. On other lengths 2 of 113 are over 45. A limit of 55 for yorkers would be fairer.
- **Front arm in the overarm throw:** 28 of 54 over 30 degrees. Still on the limit, still looks fine.
- **Knee down for a hard hit ball:** 2 of 17 without. The long barrier came up twice and looks right.
- **Back leg bent on front-foot shots:** 4 of 23. The two looked at (62:19, 62:24) look fine.

### Checked and fine (seeds 61-69)
- **Bowling:** all 185 deliveries inside every limit. Pictures of pace and leg spin agree.
- **Fielding:** ready position 986 of 986, eyes on the pick-up 127 of 127, eyes on the catch 67 of 67, underarm from close in 11 of 11.
- **Keeping:** 25 of 25 deliveries watched into the gloves.
- **Batting:** head over the line on 23 of 23 front-foot shots. Nothing wrong seen in the good-length straight drives.

### Not checked
- Overthrow pick-ups (Round 2, bug 2) were not picked out on their own. Dives, slides, stumpings, walking in, backing up, calling and running were not judged. Pictures of the sling, skid and off-spin actions were not opened.
- Easy and hard, left-handers (none bat), replays, and the real size on a phone.
- The fixer's own test of 42 bouncers was not repeated.

**In short:** New bugs: 7. Bugs 1 and 3 to 6 were already there on Update 48; 2 and 7 were not compared. None was shown to come from the fixes. Still open from before: the rising ball on the front foot, in part (now bug 1). Fixed: hands in the high block, back-foot block to a bouncer, and for most balls the front arm and the head in the pull.
