# Cricket coach's report

Bugs in how players bat, bowl and field, for fixing. The coaching points are in `docs/COACHING.md`; V is the Vitality manual and CA the Cricket Australia booklet. Limits are ours, not the handbooks'.

To see a bug: run `npx vite --port 5173`, then the `look` command given. It saves a picture from the player's right, front and left. SHOTS stands for `forwardDefence,backFootDefence,pull,hook,squareCut,coverDrive,onDrive,sweep`. After an update that changes results, a ball number can show something else: run the tool on the same seeds for a fresh example.

## Round 2, 2 January 2027 (Update 48)

All eight bugs from Round 1 were worked on. Checked on the same eight matches (180 balls), eight new ones (seeds 41-48, 177 balls) and two more for the off-spinner (seeds 32 and 36, 48 balls). Pictures were opened for all eight, and for the two extra fixes. "Before" is Update 47 on the same seeds.

**After this round, before the release**, three of the five new bugs were worked on. Counted by the person who fixed them, not by the coach again:

- **Bug 1, bent front arm:** better, not gone. The ball is met further in front. The usual elbow is 125 degrees on the old seeds and 118 to 120 on seeds 41-48 (107 in this round, 140 in Update 47); the worst is 82. On good length and shorter the head is still over 15 cm on 2 pulls: seed 25, ball 3 (18 cm) and seed 41, ball 28 (21 cm). The bat now climbs 11 to 20 cm on a few full balls (1 of 21, 2 of 24), because the hands no longer drop so low that the batter squats after the shot.
- **Bug 2, overthrow pick-ups:** fixed. 14 and 18 degrees on the two balls below, which were 64 to 69.
- **Bug 5, lofted reverse sweep:** fixed. The knee stays down to the finish in the pictures.
- **Bugs 3 and 4** were left for Update 49.

**Update 49** worked on what was left. Again counted by the person who fixed them, with pictures:

- **Bug 1, bent front arm:** fixed. The chest opens further, so both arms share the reach. The worst elbow is 123 degrees on seeds 21-28 and 92 on seeds 41-48, and the usual one is 166 and about 145. On good length and shorter the head is over 15 cm on 2 pulls: seed 25, ball 3 (16.5 cm) and seed 41, ball 28 (20 cm).
- **Bug 3, front-foot block laid back:** fixed. The two balls lean 22 to 29 degrees (42 and 51 before). To a ball that bounces up the batter stands taller off a shorter stride.
- **Bug 4, hands jerking on the high block:** fixed. The hands go up sooner and stay above the shoulders for more than 0.3 s after the ball. A ball over the head is only fended at, and there the bat can still touch the shirt, as before.

**Version 0.30.0** took on the two things left over, counted by the same person:

- **Block to a bouncer:** the bat went into the shirt on 12 of 38 balls above head height, and now on none of 42. The batter sways back and takes the ball high on an upright blade.
- **Head on the pull to a full ball:** the hands go lower and the arms reach. Seeds 35, 38, 43 and 46, ball 3, move 10, 21, 7 and 3 cm. The first two were 33 and 54, and the last 26. A yorker about 70 cm wide still moves it 30 to 45 cm (54 before): the bat cannot get there from a still head.

None of Round 2's bugs is open. The coach has not looked at these again yet.

| Bug from Round 1 | Before | Now, same seeds | New seeds | Verdict |
|---|---|---|---|---|
| 1. Keeper's eyes on a delivery | 12 of 12 wrong | 0 of 12 | 0 of 17 | Fixed |
| 1. Catches and throws taken | 42 of 44 low ones wrong; seeds 21-24 alone, 34 of 44 at any height | 0 of 70 | 7 of 71 | Fixed, except overthrows (bug 2 below) |
| 2. Bat flat for a high ball | 83 degrees | 31 degrees, same ball | did not come up | Fixed. The hands jerk up (bug 4 below) |
| 3. Bat climbs on a pull or cut kept down | 14 of 21 | 1 of 21, by less than 1 cm | 0 of 24 | Fixed |
| 4. Head moves while pulling | 12 of 13 | 1 of 13 | 3 of 14 | Fixed, but the front arm is now bent (bug 1 below) |
| 5. Overarm from close in | 4 of 4 | 0 of 4 | 0 of 5 | Fixed |
| 6. Off-spinner's back foot | 56 degrees | not bowled | 30 degrees (seed 47), 27 (32, 36) | Fixed |
| 7. Head inside the ball on front-foot shots | 9 of 23 | 0 of 23 | 0 of 24 | Fixed |
| 8. No knee down | 4 of 19 | 3 of 19 | 2 of 15 | Fixed for a fielder who is set. See the note |

- **Bug 4:** on good length and shorter, 1 of 22 pulls is over 15 cm (21 cm). The rest over the limit are full, wide balls that the batter has to reach for.
- **Bug 8:** do not compare this with "9 of 38" in Round 1. The tool now measures the ball's speed better, so fewer balls count as hard hit, and both columns here use the new way. By the old way it is 9 of 38 before and 8 of 38 now. The new long barrier looks right, but it was used only 3 times in 19, and once in 15 on the new seeds. Most of the others get a knee low in the ordinary pick-up. Of the five still counted, three had run 4 to 15 m and two were bowlers with about 0.6 s. None was waiting for the ball. One of the bowlers (seed 21, ball 23) has the knee down in the picture, so that reading is in doubt.

**The two other fixes**
- **Reverse sweep, back leg crammed into the front leg:** fixed. From the normal camera there is now a clear gap between the legs, the front leg no longer leans over after the shot, and the back knee is out to the side. Looked at along the ground, in the air, and to a wider ball.
- **Dive for the crease, pads facing the sky:** fixed. Both pads face the ground all the way through the dive, and turn forward again as the batter gets up.

### 1. The front arm is bent on the pull (medium, came in with the fix for the moving head)
- **Seen:** 10 of 13 pulls on the same seeds, before 4 of 13. New seeds 11 of 14. Cuts have not changed.
- **Should be / is:** long arms (V20). The front elbow is usually 107 degrees, before 140. At worst 64, with the elbow stuck out and the hands close to the body.
- **Replay:** `node tools/coach.cjs look 47 3 Adwentide pull 0.62 medium SHOTS` and `node tools/coach.cjs look 21 5 Wrenfield pull 0.613`
- **Cause:** the new `still` part in `actor.ts` and the new hip positions in `pull` and `pullUp` in `poses.ts`. The head stays back, but the hands stay near the body for a straight ball. Of the same 13 pulls, 12 have a more bent front arm than before and none is straighter.
- **Done when:** the usual front elbow is over 120 degrees, with the head still under 15 cm on good length and shorter, and the bat still climbing less than 6 cm.

### 2. A fielder picking up an overthrow looks ahead, not at the ball (small)
- **Seen:** 6 of 6, all on the new seeds. None came up on the old ones. This is an old gap, not caused by the fixes.
- **Should be / is:** eyes on the ball (V33). The face is 64 to 69 degrees off it.
- **Replay:** `node tools/coach.cjs look 41 4 Hollowmere CATCH 0.3` and `node tools/coach.cjs look 48 9 Reedholm CATCH 0.3 medium SHOTS`
- **Cause:** the overthrow part of `director.ts` clears `who.look` and then plays `CATCH_LOW` without giving the fielder the ball to look at.
- **Done when:** under 35 degrees on these.

### 3. The front-foot block is laid back for a ball that bounces up (small)
- **Seen:** 2 of 4 front-foot blocks. One is on the old seeds and has not changed.
- **Should be / is:** bat angled down beside the pad (V15-16). It is 42 and 51 degrees from upright, with the handle far out in front of the face. Our limit is 35.
- **Replay:** `node tools/coach.cjs look 48 1 Adwentide forwardDefence 0.621 medium SHOTS` and `node tools/coach.cjs look 27 1 Everwend forwardDefence 0.624 medium SHOTS`
- **Cause:** not proven. Likely the hands may not go high enough for this stroke, as it was for the back-foot block, whose fix was to raise that limit.
- **Done when:** the lean is 5 to 35 degrees on both balls.

### 4. Blocking a high ball, the hands jerk up and down (small, rare, came in with the fix)
- **Seen:** once.
- **Should be / is:** hands rise with the ball and stay there (V17). They go from the chest to above the helmet and back to the chest in under a quarter of a second. The bat is upright and meets the ball, so a still picture looks right.
- **Replay:** `node tools/coach.cjs look 28 2 Thornquill backFootDefence 0.54 medium SHOTS`, then the same with 0.6 and 0.72.
- **Cause:** the pull towards the ball in `actor.ts` lasts only an instant, and the hands now have further to go.
- **Done when:** the hands are still above the shoulders 0.1 s after contact.

### 5. In the lofted reverse sweep the back knee leaves the ground at the finish (small)
- **Seen:** on the one ball drawn. The knee joint goes from 11 cm up to 24 cm as the hands finish high. Along the ground it stays at 9 to 15 cm. Not known if it did this before.
- **Should be / is:** not taught in either book. By eye, the knee should stay down.
- **Cause:** not proven. Likely the hips being lifted after the high hands.
- **Done when:** the knee joint stays under 16 cm until the batter gets up.

### Watch, not reported as bugs
- **Back leg bent on drives:** 5 of 23, before 3 of 23, and 10 of 24 on the new seeds. Moving the head over the ball may cost a little here. It looks fine in pictures.
- **Front arm in the overarm throw:** 28 of 64 over our limit of 30 degrees, before 29 of 66, and 37 of 60 on the new seeds. Usually 30 or 31, so it sits on the limit. It looks fine.
- **Left elbow in the sweep:** reported to jump about 35 cm in one frame just before contact. On the ball drawn, frame by frame, it moved 14 cm at most and no jump could be seen.

### The measuring tool was changed
The changes are fair and hide nothing that was found.
- **Speed of a hard-hit ball:** the old way read about 55% too fast, because the drawn ball is pulled on to the hands at the end. Against the ball's speed just before, the new way is usually within 10%. It still reads high for the very fastest. It does halve the number of balls counted, which is why old and new counts must not be mixed.
- **Long barrier and underarm throw:** the knee, hands and eyes are checked on the barrier as on any pick-up. Leaving the overarm checks out of an underarm throw is right.
- **Gap:** the underarm throw is only checked for a hand below the shoulder. Add two checks: throwing-side foot ahead, and hips low (V36).

### Not checked
- Whether an underarm throw arrives on time, diving and sliding stops, stumpings, running, and left-handers.
- Real dives in a match: the dive was played on its own. The real size on a phone was not checked either.
- The hook, flick, late cut and ramp were not looked at this time.

## Round 1, 1 January 2027 (Update 46)

199 balls from eight computer matches on medium: seeds 21-24 as the computer plays them, 25-28 starting with SHOTS. The same seeds were watched just before Update 46 (224 balls), shown as "before". Worst first.

**Counted again on Update 47** (same seeds, 180 balls, numbers only, no new pictures):

| Bug | Update 46 | Update 47 |
|---|---|---|
| 1. Keeper taking a delivery | 16 of 18 | 12 of 12 |
| 1. Catches and throws taken below eye level | 49 of 50 | 42 of 44 |
| 2. Bat flat beside the face for a high ball | seen once | same ball again |
| 3. Bat climbs on a pull or cut kept down | 16 of 19 | 14 of 21. Its face no longer points up: 2 of 21, was 14 of 19 |
| 4. Head moves while pulling | 18 of 18 | 12 of 13 |
| 5. Overarm from close in | 7 of 7 | 4 of 4 |
| 6. Off-spinner's back foot | 5 of 5 | no off-spin was bowled; that action has not changed |
| 7. Head inside the ball on front-foot shots | 11 of 28 | 9 of 23 |
| 8. No knee down | 7 of 41 | 9 of 38 |

### 1. The keeper and catchers do not watch the ball into their hands (serious, easy to see)
- **Seen:** keeper taking a delivery, 16 of 18 (before 32 of 33). Catches and throws taken below eye level, 49 of 50. At eye level or above, 14 of 31. Most are the keeper, taking throws.
- **Should be / is:** eyes on the ball until it is held (V33-34, V38). The keeper's face is about 76 degrees off the ball, looking straight ahead even with the gloves overhead. Low takes are about 47 degrees off.
- **Replay:** `node tools/coach.cjs look 27 14 Greaves KEEPER_TAKE 0.433 medium SHOTS` and `node tools/coach.cjs look 26 13 Greaves CATCH 0.417 medium SHOTS`
- **Cause:** for deliveries, `director.ts` never gives the keeper the ball to look at, and `KEEPER_TAKE` in `poses.ts` holds the head level. For the rest, `turnHead()` in `actor.ts` tips the head at most 29 degrees up and 34 down, and then goes 80% of the way.
- **Done when:** the keeper's gaze is under 50 degrees and a catcher's under 35 on nine takes in ten, and no neck looks broken. Eyes can do part of the work, so look at pictures too.

### 2. Blocking a high ball, the bat lies flat beside the face (serious, rare)
- **Seen:** once, in 4 back-foot blocks where bat met ball. The same ball did it before.
- **Should be / is:** bat angled down to drop the ball (V17). The bat is 83 degrees from upright, held out level at head height. The back foot has not stepped back either.
- **Replay:** `node tools/coach.cjs look 28 2 Thornquill backFootDefence 0.622 medium SHOTS`
- **Cause:** not proven. Likely the pull towards the contact point, which asks the bat to reach a ball the drawn stroke cannot.
- **Done when:** up to chest height the lean is 5 to 35 degrees. Above that, the hands rise with the bat pointing down, or the batter sways out of the way.

### 3. A pull or cut that is kept down still swings upwards (medium)
- **Seen:** the bat climbs on 16 of 19 (all 11 pulls), before 31 of 43. Its face points upwards on 14 of 19, before 26 of 43.
- **Should be / is:** high to low, face slightly closed (V19-20). The bat rises about 28 cm just after contact.
- **Replay:** `node tools/coach.cjs look 27 3 Everwend pull 0.612 medium SHOTS`
- **Cause:** likely the same drawn stroke is used for a pull kept down and one in the air. See `docs/TECHNIQUE.md`.
- **Done when:** a pull or cut kept down climbs less than 6 cm, the lofted ones still go up, and the bat still meets the ball.

### 4. The batter's head moves while pulling (medium)
- **Seen:** 18 of 18, before 35 of 35.
- **Should be / is:** head still while the feet move (V20). It moves about 27 cm between release and contact, 51 at worst.
- **Replay:** `node tools/coach.cjs look 25 3 Thornquill pull 0.623 medium SHOTS`
- **Cause:** not proven. Likely the hip positions in `pull` in `poses.ts`.
- **Done when:** under 15 cm on good length and shorter.

### 5. Full overarm throws from a few steps away (medium)
- **Seen:** 7 of 7 throws from under 12 m, before 8 of 8.
- **Should be / is:** underarm when close in, staying low (V36). The full throw is used at every distance.
- **Replay:** `node tools/coach.cjs look 25 1 Drumgoole THROW 0.267 medium SHOTS`
- **Cause:** `THROW` is the only throwing movement in `poses.ts`. `buildThrow()` in `director.ts` always uses it.
- **Done when:** a throw from under 12 m has the hand below the shoulder when it lets go, and still arrives when the engine says.

### 6. The off-spinner's back foot points across while the body faces the batter (small)
- **Seen:** 5 of 5, Tariq Hollowmere. No off-spin was bowled before.
- **Should be / is:** back foot, hips and shoulders agree (V26-27, CA27). The foot is 56 degrees away from the hips, against 20 to 32 for the others. The handbook wants a finger spinner side-on (V30), and this body is chest-on.
- **Replay:** `node tools/coach.cjs look 26 26 Hollowmere BOWL_OFF 0.241 medium SHOTS`
- **Cause:** `varied()` in `poses.ts`. `BOWL_OFF` turns the hips and chest to 62% of the basic spin action, but the feet keep their old angle.
- **Done when:** the gap is under 35 degrees, by turning the foot or the body, and the foot does not spin while planted.

### 7. Drives: the head is still a little inside the ball (small)
- **Seen:** 11 of 28 front-foot shots, before 29 of 42.
- **Should be / is:** head over the line (V15, V43). Usually 14 cm away now, 18 before; 25 at worst.
- **Replay:** `node tools/coach.cjs look 25 1 Fellgate forwardDefence 0.616 medium SHOTS`
- **Done when:** under 15 cm on balls up to a stump outside off. Reaching for a wider one is fine.

### 8. No knee down behind a hard hit ball (small)
- **Seen:** 7 of 41 balls hit straight at a fielder, before 12 of 42.
- **Should be / is:** a long barrier, one knee down beside the other heel (V35). These fielders squat with a gap between the feet.
- **Replay:** `node tools/coach.cjs look 25 15 Reedholm PICKUP 0.183 medium SHOTS`
- **Cause:** `PICKUP` in `poses.ts` is used for every stop on the ground.
- **Done when:** a fielder already in line and waiting has a knee within 22 cm of the ground.

### Fixed by Update 46
| Bug | Before | Now |
|---|---|---|
| Back-foot shots hit without stepping back | 49 of 78 | 1 of 57 (the high block in bug 2) |
| Front foot far from the ball on drives | 19 of 42 | 0 of 28 |
| Top-hand elbow low on drives | 12 of 42 | 0 of 28 |
| Feet staggered in the stance | 222 of 224 | 1 of 199 |
| Bat off the ground in the stance | 219 of 224 | 0 of 199 |

Much better: bent arms on pulls and cuts. The back arm is long on 39 of 44 (before 0 of 54). The front arm is usually 116 degrees (before about 65), near our limit of 130 and fine in pictures. Batters' faces are turned to the ball on 118 of 153 (before 72 of 192).

### Checked and fine
- **Bowling:** apart from bug 6, every delivery measured passed every point, by six bowlers. Pictures of four of the actions agree: high arm, braced front leg, no throwing, a full follow-through.
- **Fielders' ready position:** low, balanced and facing the batter every time.
- **Two hands on the ball:** every catch and pick-up.
- **Throwing arm:** elbow at a right angle, level with the shoulder. The front arm points about 30 degrees off target, right at our limit, and looks fine.

### Different from the handbook, not reported as bugs
- The stance is deeper than a junior is taught, knees at about 97 degrees and lower than before. It looks like a modern international's.
- The back foot moves to leg on the upper cut, which makes room.

### Not checked
- Plain finger spin was not bowled. Dives, slides, stumpings, walking in, backing up, calling and running between the wickets were not judged.
- Grip, backlift and finger positions were not looked at closely. Only right-handers bat.
- The hook, flick, late cut, sweeps and ramp are not taught in either book.
