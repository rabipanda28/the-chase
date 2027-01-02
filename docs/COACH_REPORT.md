# Cricket coach's report

Bugs in how players bat, bowl and field, for fixing. The coaching points are in `docs/COACHING.md`; V is the Vitality manual and CA the Cricket Australia booklet. Limits are ours, not the handbooks'.

To see a bug: run `npx vite --port 5173`, then the `look` command given. It saves a picture from the player's right, front and left. SHOTS stands for `forwardDefence,backFootDefence,pull,hook,squareCut,coverDrive,onDrive,sweep`. After an update that changes results, a ball number can show something else: run the tool on the same seeds for a fresh example.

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
