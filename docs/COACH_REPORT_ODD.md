# Cricket coach's report: the odd shots

2 January 2027, version 0.30.0. Limits are ours. V is the Vitality manual. Codes such as NZ, PV and SP are from "Strokes the two books leave out" in `docs/COACHING.md`: **summary only**, so a miss against them is not a breach of a manual.

**How it was looked at**
- **Staged balls:** about 90 shots, each to a chosen ball and mostly middled: yorker, full, good, back of a length, short, full toss, wide and straight, as suited the stroke. Thirty or so were drawn from the off side, leg side and front. Ten punches were drawn beside the same stroke played full, from the game's own camera on a 390 by 844 phone screen.
- **Matches:** 344 balls in 15 computer matches (seeds 61-75), with odd shots asked for. 252 strokes were measured, leaves not included.
- All rates below are from matches unless they say "staged".

**To replay**
- STAGE is `cd /tmp/claude-0/s/334917206992/scratchpad/odd-out && SQ=480 V=side-off,front T=-.03,0,.03,.08,.2 node odd.cjs out 1`, followed by shot:way:line:length[:spin]. Line is metres at the stumps and **plus is the off side**.
- MATCH is `node tools/coach.cjs look`. ODD stands for `reverseSweep,sweep,slogSweep,ramp,lateCut,hook,flick,leave,offDrive,coverDrive,flick,reverseSweep,ramp,sweep`.
- Both need the game on port 5182 in this copy. `odd.cjs` and `match.cjs` are in a scratch folder: copy them out if they are to be kept.

## Verdicts

| Shot | Verdict | Why |
|---|---|---|
| Reverse sweep, ground and lofted | Needs fixing | Easy to recognise. To a full ball the bat goes through the front pad (bug 3) |
| Sweep, ground and lofted | Small | Recognisable. Arms cramped (bug 5). Hands snap up to a waist-high ball (bug 4) |
| Slog sweep | Small | Recognisable, big finish. The same two faults |
| Ramp | Fine | Low, still, face up, ball over the keeper. The best of the odd shots |
| Late cut | Fine | A soft guided dab, and the bat stays down |
| Lofted (upper) cut | Fine | Weight back, face open, high finish |
| Hook, ground and lofted | Fine | Steps back, good swing, high finish when lofted |
| Flick, ground and lofted | Needs fixing | Looks like a flick, but the bat goes through the front pad (bug 2) |
| Off drive | Small | Good shape. Bat brushes or enters the pad on some (bug 2) |
| Lofted cover drive | Needs fixing | Bug 2. Good finish |
| Lofted off drive | Small | Bug 2 on some |
| Lofted straight and on drive | Fine | Balanced, full finish. Pad touched on 4 of 16 |
| Lofted pull | Fine | Long arms, high finish |
| Leave | Small | Good outside off. Wrong to a bouncer (bug 6) |
| Punched straight, on, off and cover drive | Fine as a punch | The bat visibly stops low. Cover and off share bug 2 |
| Punched cut and reverse sweep | Small | Shorter, but easily missed (bug 1) |
| Punched pull, hook, flick, sweep | Needs fixing | Look like the full shot (bug 1) |

## Does the bat visibly stop?

Same ball, played full and punched. "Travel" is how far the toe of the bat moves in the 0.32 s after the ball.

| Stroke | Full | Punch | Gap between the two bats at 0.2 s | On a phone |
|---|---|---|---|---|
| Straight drive | 318 cm | 171 cm | 69 cm | Yes: bat low, not over the shoulder |
| On drive | 321 | 177 | 86 | Yes |
| Off drive | 323 | 172 | 72 | Yes |
| Cover drive | 328 | 182 | 79 | Yes |
| Square cut | 226 | 113 | 58 | Partly: bat stays out on the off side |
| Reverse sweep | 178 | 84 | 61 | Partly: bat stays lower |
| Pull | 290 | 148 | 96 | No: same direction, slightly lower |
| Flick | 232 | 142 | 52 | No: same shape, slightly lower |
| Sweep | 244 | 130 | 85 | Barely: most of the gap is towards the camera |
| Hook | 310 | 232 | 75 | No: late for a moment, then the same pose |

Up to the ball, a punch and a full shot are identical: same backlift and same speed. All the difference comes after it, when the eye has gone to the ball. The bat also never quite stops. It drifts another 18 to 40 cm between 0.2 and 0.32 s. The batter is only about 55 pixels tall on the phone.

## Bugs, worst first

### 1. A punched pull, hook, flick or sweep looks like the full shot (serious for the punch option)
- **Seen:** staged, 4 of 10 punches cannot be told apart at phone size, and 2 more only just.
- **Should be / is:** the bat visibly stops (V18 for drives; the phone-size test is ours). See the table.
- **Replay:** `cd /tmp/claude-0/s/334917206992/scratchpad/odd-out && V=own T=0,.06,.12,.18,.25,.35 node odd.cjs out 1 hook:full:0:head hook:punch:0:head pull:full:.05:short pull:punch:.05:short`
- **Cause:** `checkedAt` in `src/render/rig.ts` lets every stroke run on by the same 0.15 s. That is before the big finish of a drive, but most of the way round for a cross-bat shot. `director.ts` changes nothing else for a punch.
- **Done when:** on every stroke the toe of a punched bat travels under 40% as far as the full one in 0.32 s (now 47 to 75%), and under 10 cm from 0.2 to 0.32 s. Bat still meets the ball. A shorter backlift would help most, as it shows before the ball is hit.

### 2. The bat goes through the front pad on cover drives and flicks (medium)
- **Seen:** blade inside the front leg or pad on 21 of 25 cover drives that met the ball (13 of 13 to a full ball), 19 of 35 flicks, 9 of 26 off drives, 4 of 19 straight and 2 of 16 on drives. By more than 3 cm: 11, 10, 7, 3 and 2. Worst 9 cm. Full, lofted and punched alike.
- **Should be / is:** front foot beside the ball with room for the bat (V18). At contact the blade is hidden behind the pad, then comes out on the other side. On a flick off the legs it passes right through. Live it lasts two or three frames and looks as if the bat vanishes. Stopped or slowed, it is plain.
- **Replay:** MATCH `62 10 Orrisdale coverDrive 0.61 medium ODD`. STAGE `flick:full:-.25:full coverDrive:full:.35:full`
- **Cause:** the front-foot placing in `evaluate()` in `src/render/actor.ts`. For the flick, the foot is not placed at all when the ball is more than about 24 cm to leg (`T5.x < 0.24`), and is held to 24 cm of movement otherwise, so the leg stays in the bat's way. For the cover drive, likely the toe is placed beside the ball but the bent knee leans across its line; not proven.
- **Done when:** the middle of the blade stays 9 cm or more from the shin bone and 10 cm from the thigh bone on nine balls in ten, with head within 15 cm of the line and the foot within 30 cm of the ball, as now.

### 3. The reverse sweep goes through the front pad to a full ball (medium)
- **Seen:** 8 of 15 that met the ball, 2 by more than 3 cm, worst 6 cm. Staged, a good-length ball was clear.
- **Should be / is:** over the front knee, then down on the ball (general websites only). In the pictures the blade is on the leg side of the pad 0.03 s before contact, behind it at contact, and on the off side 0.02 s after. So the known "graze" is a real pass through, visible for about three frames. At phone size it is easy to miss.
- **Replay:** MATCH `61 1 Brightwater reverseSweep 0.612 medium ODD`. STAGE `reverseSweep:full:.1:sfull:spin`
- **Cause:** `reverseSweep` and `reverseSweepUp` in `poses.ts`. The bat is over the pad at 0.57 s and has to be down beyond it by 0.62; to a low ball the hands drop too soon.
- **Done when:** no ball is inside the pad by the measure in bug 2, and the back knee still stays down.

### 4. Sweeping a ball at waist height, the hands snap up in front of the face (medium, rare)
- **Seen:** front elbow moves 29 to 34 cm in one frame on 4 match balls: one sweep and one slog sweep to a ball back of a length, one reverse sweep to a full toss and one to a short ball. Staged, 28 cm on 2 more.
- **Should be / is:** one smooth swing down from a high lift (SP). The hands go from chest to helmet in about two frames and hide the face.
- **The known 36 cm jump:** on good and full balls it is 11 to 22 cm a frame, spread over several frames, and reads as a natural turn of the elbow. **Not visible.** On these waist-high balls it is.
- **Replay:** MATCH `61 14 Wrenfield sweep 0.57 medium ODD`, then the same with 0.535. STAGE with `T=-.1,-.083,-.067,-.05,-.033,0`, `sweep:full:-.15:back:spin`
- **Cause:** the pull towards the ball in `evaluate()` in `actor.ts` lasts 0.075 s, while `DOWN` in `poses.ts` keeps the batter on one knee. The hands have to make up all the height at once. The blocks had the same fault, and `held` fixed it.
- **Done when:** under 20 cm a frame on these balls, by raising the hands earlier or by staying taller.

### 5. The arms are cramped on the sweep and slog sweep (small)
- **Seen:** staged, front elbow 41 to 101 degrees at contact on all 13 drawn or measured; about 45 to a straight good-length ball.
- **Should be / is:** arms long (NZ, PV, SP, summary only). The hands are against the chest with the elbow stuck out.
- **Replay:** STAGE `sweep:full:0:sgood:spin slogSweep:auto:0:sgood:spin`
- **Cause:** the contact pose in `sweep` and `slogSweep` in `poses.ts`. They have no longer reach set (`hands.far`), unlike the cut, pull and hook.
- **Done when:** front elbow over 120 degrees on good length, without the bat going through the pad (now 0 of 12).

### 6. Leaving a bouncer, the batter steps forward and stands still (small)
- **Seen:** staged, 1 of 1 at head height.
- **Should be / is:** our view by eye, no source: sway or duck. Here the batter steps forward and watches it go past the ear. Eyes are 59 degrees off the ball. The leave outside off looks right.
- **Replay:** STAGE `leave:auto:0:head`
- **Cause:** `LEAVE` in `poses.ts` is the only leave, used at every height.
- **Done when:** above chest height the head goes back or down out of the line.

### 7. After a straight or on drive the front arm goes into the helmet (small)
- **Seen:** staged, 1 straight drive and 1 on drive, both along the ground. The forearm is 9 to 10 cm too close to the head at 0.2 s. An off drive, 2 cm. None on lofted drives or punches.
- **Should be / is:** hands finish high in front (V18). The chin is buried in the elbow. Hard to see on a phone.
- **Replay:** STAGE `straightDrive:full:.05:full onDrive:full:-.1:full`
- **Cause:** likely the 0.82 s key of `drive()` in `poses.ts`. Not proven.
- **Done when:** the forearm is 14 cm or more from the middle of the head all through.

## Watch, not bugs
- **Slog sweep, back knee:** 18 to 23 cm up at the finish, staged. We asked for 16 in the reverse sweep. It looks down in the pictures.
- **Late cut, front elbow:** 34 to 72 degrees at contact. It looks like a dab.
- **Feet:** no sliding was seen in the pictures. The numbers for the back foot dragging through a lofted cover drive are a drag on the toe.
- No elbow was seen bending backwards, no bat went through the ground or the chest, and no legs crossed.

## The measuring tool
- **`tools/coach.cjs` skips every punched stroke.** A punch is a fresh copy of the action, so `nameOf` does not know it. Earlier rounds therefore never measured one. Matching on `act.keys` fixes it; `match.cjs` does this.
- It has no check for the bat against the pad. `match.cjs` has one to copy. It treats the leg as a tube and the blade as a line, so 1 to 2 cm is within its error.

## Short list
- **New:** the seven above.
- **Still open from before:** reverse sweep and pad (bug 3). Sweep elbow (now bug 4, only on waist-high balls).
- **Fixed since last time:** the lofted reverse sweep's back knee now stays down, 8 to 12 cm after contact on the one measured.
- **Not checked:** left-handers, missed and edged odd shots, the replay camera, landscape screens, a real phone, running. Few in matches: 1 punched sweep, 2 lofted reverse sweeps. No lofted sweep came up, so that is staged only. Punches were drawn to one ball each.
