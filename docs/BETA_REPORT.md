# Beta test report

Played as a cricket fan on a phone, in portrait (390x844) and landscape (844x390), across all three difficulties. Each ball was measured frame by frame as well as looked at. To replay a ball, add `?debug&seed=N`, pick the difficulty and make the same choices.

"Before" is the game as I received it. Because the running rule changed (issue 1), a match can take a different course after its first run, so before and after are not always the same ball.

## Fixed

### 1. Calling three made a dangerous single safe (serious, rules)
- **Ball:** 45.2, flick, 1 and run out. Medium, seed 5001, ball 2. Choices: flick; flick, run 3; flick lofted.
- **Looked wrong:** the single carried a 74% risk. I called three, and the batters strolled two while the fielder stood holding the ball for about 6 seconds, then the throw came in for the third. Same on Hard, seed 5004, ball 1.
- **Cause:** only the risk of the last run called was tested. Earlier runs were free.
- **Fix:** the wicket falls on the first run that fails. The chance of being out somewhere is still the risk shown for the last run called, and the same single draw decides it. `src/engine/match.ts`.
- **Checked:** new test over 4,000 seeds. Win rates over 10,000 matches per difficulty: 70.9 / 54.4 / 35.3% (were 69.8 / 53.7 / 34.6%). **This is a rule change, so the owner should know about it.**

### 2. The batter lunged down the pitch as soon as a shot was chosen (serious)
- **Ball:** Hard, seed 7001, ball 2. It happened on every ball.
- **Looked wrong:** a 0.85 m lunge and back in about five frames, before the ball arrived.
- **Cause:** the pull towards the contact point was switched on before the stroke began.
- **Fix:** it starts with the stroke. `src/render/director.ts`. **Checked:** pictures before and after.

### 3. The ball left the picture in portrait (serious)
- **Ball:** 45.3, lofted cover drive, 1. Hard, seed 5004, ball 3. Choices: straight drive, run 3; hook; cover drive lofted, run 1.
- **Looked wrong:** the ball was off the screen for 3.7 seconds.
- **Fix:** the follow camera stands further back in portrait and keeps the ball inside the frame. `src/render/director.ts`. **Checked:** pictures at six moments, before and after.

### 4. Players snapped round, jumped and walked through the stumps (serious)
- **Balls:** Hard, seed 7001, ball 12 (on drive, sent back): the bowler jumped 0.72 m and spun 174 degrees, and the throw passed through the stumps. Hard, seed 5002, ball 3: the bowler jumped 1.03 m.
- **Fix:** fielders, receivers and the bowler set off from where they are and turn at a human rate. Receivers stand clear behind the stumps. `src/render/director.ts`, `src/render/actor.ts`.

### 5. The ball snapped into hands (medium)
- **Balls:** Hard, seed 5002, ball 2 (dropped catch, 0.96 m). Throws snapped 0.5 to 1.46 m into the receiver's hands.
- **Fix:** hands and ball meet. A dropped ball touches the hands, then falls at the feet. A lone keeper or bowler with a safe batter keeps the ball. `src/render/director.ts`.

### 6. Batters ran through fielders beside the pitch (medium)
- **Balls:** Easy, seed 5005, ball 9 (bowler). Easy, seed 9001, ball 9 (keeper, 46.3, back-foot defence, 1).
- **Fix:** the batter goes round where the fielder will stop, and keeps to one side of a keeper running the same way. `src/render/director.ts`. Not completely gone: see below.

### 7. The bat went into the pitch, and misses dragged the batter down (medium)
- **Balls:** yorkers, up to 0.17 m under the ground. Easy, seed 7004, ball 13: a hook at a low ball dropped the batter into a crouch for a frame.
- **Fix:** low balls are met nearer the toe of the bat, and a miss no longer chases a ball the stroke could not reach. `src/render/rig.ts`, `src/render/director.ts`.

### 8. The catch replay missed the catch (medium)
- **Ball:** Easy, seed 5, ball 22, straight drive, caught, landscape. Best shot every ball, highest run under 12% risk.
- **Looked wrong:** mostly sky, with the fielder a speck at the rope.
- **Fix:** the replay cuts to a camera beside the catcher and runs until the ball is held. `src/render/director.ts`. **Checked:** pictures in both orientations.

### 9. Commentary was cut off (medium)
- **Where:** 390x844, winning ball and all-out wicket.
- **Fix:** the two-line limit is gone. `src/ui/style.css`. **Checked:** with a long made-up line, nothing is cut at 390, 360 or 320 wide. I did not replay the original two balls.

### 10. "Lofted: off" beside "Best: ramp, lofted" (small)
- **Ball:** Medium, seed 77, ball 1.
- **Fix:** a shot that always goes in the air is just "Best: ramp". The arrow on its button already says it is lofted. `src/ui/hud.ts`.

### 11. "Reedholm at bowler", and three runs all at 97% (small)
- **Ball:** Medium, seed 77, ball 3.
- **Fix:** it now reads "Reedholm, the bowler", and the same for the keeper. When even a single is 95% risk or more the batters stay put without asking (the limit was 97%, so 96.9% slipped through). On the last ball they are always asked, because a run out may cost nothing. `src/ui/hud.ts`, `src/engine/config.ts`, `src/engine/match.ts`.
- **Checked:** ball 3 no longer asks. The wording is pictured on Medium, seed 9005, ball 4: "Sable, the bowler".

## Earlier fixes, checked again
- The reported gliding fielder (Hard, seed 2113910801, ball 6) runs with a proper stride, and the audit is clean.
- Catches, celebrations with the ball in hand, ramp catches, diving run outs and sixes looked right in the pictures I took.

## Measured, six matches at the same seeds
| | Before (79 balls) | After (70 balls) |
|---|---|---|
| Sudden turns | 40 | 0 |
| Ball snaps | 18 | 2 |
| Body jumps | 15 | 2 |
| Bat in the ground | 11 | 0 |
| Body in the stumps | 7 | 0 |
| Ball through a player | 3 | 3 |

The three left under "ball through a player" are overlaps of 3 to 4 cm.

## Not fixed
- **A batter can still run through the bowler** on a defensive push close to the pitch: 1 ball in the last 360 of the stress run (forward defence, single). That run picks its calls at random, so I have no choices to replay it with.
- **A very rare flat four leaves the bat at about 260 km/h.** It was there before. Slowing it would change fielding results, so I left it.
- Feet skate a little as a batter slides the bat in and as fielders set off or stop.
- "Get back" can still show a jump of about 0.25 m (Easy, seed 9001, ball 16).
- The ball moved about 0.5 m in one frame on two balls: as the keeper took a ball (Hard, seed 9006, around ball 9), and a ramp for four at the boards (Medium, seed 9005, ball 2).

## Not checked
- A real phone, its frame rate, and sound. Everything ran in a desktop browser with software drawing.
- A stumping, and the end-of-match screens, were not looked at closely.

# Round 2: running between the wickets

Forced runs of 1, 2 and 3 on every kind of fielded ball, about half of them changed part-way ("Get back" or "Stop at"), early, midway and late, on all three levels. Every frame was measured on the old and new versions. To replay a ball, use its seed and level and make the listed call.

## Fixed (all in `src/render/director.ts`)

### 1. In a run out on a phone, the batter was not in the picture (serious)
- **Balls:** 45.1, flick, 1 called, W. Medium, seed 25009, ball 1. Also 45.6, back-foot defence, 2 called, 1W. Medium, seed 25001, ball 7 (keeper's end).
- **Looked wrong:** the bails came off with nobody near, then the batter dived in half a second later. In portrait the batter was in the picture in 6 of 283 run outs.
- **Cause:** the side-on camera was fixed and too narrow. The throw arrived with the batter only about halfway down the pitch, and the dive did not check whether the wicket had already gone.
- **Fix:** the camera holds the stumps and the batter together and closes in as they arrive. The throw is shown a little later. A beaten batter pulls up. The time allowed to change the call is worked out as before.
- **Checked:** in the picture in every run out measured since. Late dives: 226 before, none after. Pictures in portrait, landscape and the replay.

### 2. "Get back" threw the batter sideways by up to a metre (serious)
- **Balls:** 45.2, forward defence. Hard, seed 23023, ball 2, 2 called, back at 2.18 s (0.97 m). Also Easy, seed 9001, ball 16, left open by round 1 (0.27 m).
- **Cause:** the step round the bowler was dropped the moment they reached the line.
- **Fix:** one path all the way. They brake, turn and speed up, where they used to go from a stand to full speed in one frame. They dive if it is close. "Stop at 1" had the same kind of jump (Hard, seed 23041, ball 2, 0.62 m).

### 3. A batter ran through the bowler (serious)
- **Balls:** forward defence, single. Medium, seed 22014, ball 8. Also Hard, seed 23023, ball 2, and Easy, seed 21014, ball 1.
- **Cause:** the batter avoided where the bowler would stop, not where the two would meet.
- **Fix:** the batter looks up to a second ahead and picks the nearer side. Not completely gone: see below.

### 4. Batters stopped dead at each turn (medium)
- **Ball:** 46.1, straight drive, 3. Easy, seed 21018, ball 7.
- **Looked wrong:** full speed to a stand in one frame, then frozen for a quarter of a second, sometimes with a leg in the air.
- **Fix:** they slow over the line, turn and push off again. Arrival times are the same.

### 5. A fielder stood like a statue with the ball (medium)
- **Ball:** 45.1, late cut, 2 called, 1W. Hard, seed 23033, ball 1: 3.2 seconds without moving.
- **Fix:** they bring it in, watching the stumps. How long they hold it is a rules question: see below.

### 6. Throws sped up into the hands (medium)
- **Ball:** 45.4, cover drive, 3 called, stopped at 2. Easy, seed 21016, ball 4: about 210 km/h over the last few metres.
- **Fix:** the throw is aimed at the hands from the start.

### 7. The bowler shot 26 m backwards after a dropped return catch (serious, rare)
- **Ball:** 46.3, straight drive, dropped, 2 called, W. Medium, seed 52036, ball 9.
- **Cause:** the game waited for a rising ball to come down to hand height, and moved the bowler to where it did. About 1 in 370 catches and drops.
- **Fix:** a ball still climbing is taken or dropped where they are. **Checked:** pictures. In this one the hands stay low as the ball goes down.

## Measured, same seeds and calls chosen the same way
| | Before (792 balls, 557 with runs) | After (706 balls, 480 with runs) |
|---|---|---|
| Sudden changes of a batter's speed | 1,114 | 14 |
| Balls with a batter touching a fielder | 7 | 0 |
| Dives after the wicket fell | 226 | 0 |
| Sudden changes of a fielder's speed | 126 | 4 |

Fixes 1 to 6 only: fix 7 came later. No rule or odds changed. On 147 balls played on both versions, the results, the time allowed to change the call and the "Get back" risk were identical.

## Not fixed
- **Touching is rare, not gone.** Easy, seed 51022, ball 1: forward defence, the keeper and the striker chase the same way. One more, a mistimed straight drive to the bowler, came up in a random stress run and cannot be replayed.
- The bowler still jerks when cutting across the non-striker (Medium, seed 42035, ball 8).
- Feet still skate a little as batters set off, and in the bat slide. Not improved.
- A batter called back within the first half metre still checks sharply (Medium, seed 42001, ball 7).
- The striker's body jumps up to 0.5 m as a flick is played (Medium, seed 52026, ball 2). Not running, so left for a batting round.
- A hard return catch still climbing above the bowler's head is drawn into hands that are too low: 1.3 m away on one ball of a random stress run. Before fix 7 the bowler flew to the ball instead.
- One six ended with the ball 55 m out, back inside the rope (random stress run, not looked into).

## For the owner to decide
- **Long holds.** When a very risky run survives, the fielder has to keep the ball for up to 7 seconds (Easy, seed 21018, ball 7: ball in hand at 1.2 s, all run 3). A real fielder would throw. A missed shy at the stumps would explain it, but that is a new event, not a fix.

## Not checked
- A real phone, touch and sound.

# Round 3: wickets and what follows

Every kind of wicket, drop and six, on new seeds at all three levels, live and in the replay, in portrait (390x844) and landscape (844x390). 170 balls were measured frame by frame on the old and new versions. Unless it says otherwise the ball is ball 1 of the match: use the seed and level, and play the shot named.

## Fixed

### 1. The replay of a nick showed no ball, no catch and no keeper in portrait (serious)
- **Ball:** 45.1, cover drive, caught behind. Easy, seed 61005.
- **Looked wrong:** the batter's back, three stumps, and nothing else. A leg-before replay (Easy, seed 61187, square cut lofted) also lost the ball, and a slip catch (Easy, seed 61317, flick lofted) was a speck.
- **Cause:** the close cameras were set for a wide screen, and the cut to the catcher only happened beyond 16 m.
- **Fix:** a narrow screen sees a nick from down the pitch with the keeper beyond the batter, a wider lens for the other wickets, a cut to slip and close catches, and the ball kept in the frame as it leaves the bat. `src/render/director.ts`.

### 2. The bails flew off by themselves in a stumping (serious)
- **Balls:** Easy, seed 61094, straight drive lofted. Medium, seed 62168, reverse sweep.
- **Looked wrong:** the keeper took the ball and stood there, then the wicket fell with nobody touching it. On a hook the back foot was 3 cm out when the card said stumped.
- **Fix:** the keeper sweeps the ball into the stumps, the bails go the way the gloves went, and the batter is at least 0.33 m out on all 25 stumpings found. `src/render/poses.ts`, `src/render/director.ts`.

### 3. The bowler stopped celebrating after a second, or never started (serious)
- **Balls:** lbw, Easy, seed 61187, square cut lofted. Bowled, Medium, seed 62204, leave.
- **Looked wrong:** in the close-up they stood with arms at their sides, like a statue.
- **Cause:** the end of the follow-through switched them back to standing still.
- **Fix:** the celebration wins, and it has some life in it. `src/render/director.ts`, `src/render/poses.ts`.

### 4. The dismissed batter vanished (medium)
- **Ball:** any wicket. The old batter froze in the shot, then was gone, and the new one ran in past the lens.
- **Fix:** they turn and walk off, and cross with the next batter coming in. When the field has not changed, the pause after a wicket is 1.1 seconds longer so the new batter can arrive. It can still be skipped. `src/render/director.ts`, `src/game.ts`.

### 5. The striker's body jumped as the ball was hit (serious, left open by round 2)
- **Balls:** Medium, seed 52026, ball 2, the one round 2 reported, and Medium, seed 62015, flick lofted (0.44 m in one frame). It was not only the flick: cover, straight and on drives to a wide or rising ball did it too, at up to 36 m/s.
- **Cause:** the body was dragged to the ball in the same instant as the bat, and the blade could swap sides in one frame.
- **Fix:** the body gets across in the third of a second before contact. `src/render/rig.ts`, `src/render/actor.ts`. **Checked:** 210 strokes at three levels, fastest now 6.4 m/s. The bat still meets the ball (middle case 3 cm, as before).

### 6. Catches drawn into hands at the wrong height (medium, left open by round 2)
- **Balls:** Easy, seed 61195, late cut, caught (0.74 m below the ball). Hard, seed 63261, straight drive, dropped return catch (0.51 m). Slip catches at the ankles were 0.3 m too high.
- **Cause:** there were only two heights for the hands.
- **Fix:** the hands go where the ball is, with a jump if it is above reach. `src/render/poses.ts`. The 1.34 m ball was a random one with no choices recorded, so it could not be replayed. In 8,533 simulated catches and drops the highest was 2.49 m, which the jump reaches.

### 7. A six could roll back inside the rope (small, left open by round 2)
- **Ball:** Easy, seed 61431, straight drive lofted: 52 m out at the end. It happened to 17 of 1,601 sixes, all hit straight.
- **Cause:** the sight screen threw the ball back at a third of its speed.
- **Fix:** the screen takes the pace off it. `src/render/beyond.ts`, with a new test.

### 8. The small running picture hid the wicket falling (serious, from the product owner's review)
- **Ball:** 45.1, best shot, 3 called, run out. Hard, seed 41, 844x390. Confirmed: the keeper's head and hands were covered. Portrait was already clear.
- **Fix:** while the small picture is up, the stumps are on the left and everyone stands below it. **Checked:** 16 run outs at 844x390: something at the wicket was covered in 16 before, 0 after. 0 of 16 in portrait. `src/render/director.ts`.

### 9. "They stay put" after a batter was sent back (small, from the product owner's review)
- **Ball:** 45.1, flick, 1 called, "Get back" at once. Medium, seed 25009. Confirmed.
- **Cause:** the words only looked at the runs scored. The same list also said "Sent back" when nobody had set off.
- **Fix:** separate lines for being sent back on the first, second and third run, with a new test. `src/commentary/commentary.ts`.

## Measured, the same 170 balls
| | Before | After |
|---|---|---|
| Balls where the striker's body jumped | 47 (up to 0.37 m) | 1 (0.06 m) |
| Catches and drops with the hands over 0.25 m from the ball | 13 of 106 | 0 of 106 |
| Seconds of a caught-behind replay without the ball | 2.2 | 0.0 |
| Seconds of an lbw replay without the ball | 1.4 | 0.0 |

72 replays skipped at the start, midway and late, in both orientations: the wicket, the batters and the next ball were right every time. No rule or odds changed.

## Not fixed
- **The non-striker runs through the bowler** picking up a dropped return catch. Medium, seed 62120, on drive lofted, 1 called. It was there before.
- **In a high catch replay the ball is out of the picture for about 3 seconds** of slow motion while the camera waits with the fielder. Better than before (4.5) for deep catches. For close catches it went up from 1.8 to 2.8, in exchange for seeing the catch itself.
- Some players still shift about 0.18 m in one frame as they pull up at the end of a sprint.
- In portrait the next batter is seen only for the last steps.
- A stumped batter slides down the pitch rather than stepping.

## Not checked
- A real phone, touch and sound.

### Found while checking round 3
- A comment in `src/game.ts` had swallowed the check that stops play when the match is left during the pause before a ball. Put back.
- A batter called back a step or two out walked back with the bat up, and could be shown short although safe (0.10 m, once in 289 random balls; it could not be made to happen again on demand). The bat is now grounded first. `src/render/director.ts`. Pictures before and after.

# Round 4: feet, fielders, bowlers and the keeper

194 balls on new seeds at three levels, measured frame by frame from the run-up to the next ball on the old and new versions, with the same choices. Another 130 first balls were chosen for the bowler fielding them. "Ball 1" means the first ball of that seed. Longer choice lists give the shots and runs called.

## Fixed

### 1. Feet skated (serious, left open by rounds 1 and 2)
- **Balls:** every ball. Clear on Medium, seed 72001, ball 2 (late cut, 1), the non-striker running the bat in.
- **Cause:** the running pictures were only matched to the player's average speed, so any change of speed slid the foot on the ground.
- **Fix:** a foot that is down stays where it was put down while the body goes over it, and the knee and ankle make up the difference. If the body goes further than the leg can follow, the player takes a step. The run into the bat slide starts on the right foot. `src/render/actor.ts`, `src/render/rig.ts`, `src/render/poses.ts`.
- **Checked:** slide while a foot is down is about 65% less, see the table. Pictures of a batter, a bowler and a fielder, before and after.

### 2. Between balls, fielders tore back to their places (serious, new)
- **Ball:** Medium, seed 72000, after ball 1. After any ball hit to the outfield.
- **Looked wrong:** up to 62 m/s across the wide field view, and a spin in one frame on arrival.
- **Cause:** every walk back took 2.2 seconds, however far it was.
- **Fix:** the camera has just cut, so anyone far away starts most of the way there, then jogs in and turns to face. `src/render/director.ts`.

### 3. The non-striker ran through the bowler (serious, left open by round 3)
- **Balls:** Medium, seed 62120, ball 1, on drive lofted, 1 called. Also Easy, seed 61207, and Medium, seed 62371, ball 1, straight drive lofted, 1 called. The jerk in Medium, seed 42035, ball 8 was the same fault.
- **Cause:** the bowler swerved round where the batter was, not where they were going, and was then flung to the other side.
- **Fix:** the bowler checks for a moment or hurries, so the two miss each other, and still reaches the ball on time. `src/render/director.ts`. **Checked:** pictures, and 0 touches in the 130 chosen balls.

### 4. The keeper dawdled, then flew to the stumps (medium, new)
- **Ball:** Hard, seed 73001, ball 3. Choices: late cut, 1; late cut, 3; late cut lofted, 3, the first and last sent back about a second after the call. 15 m/s.
- **Fix:** the keeper runs up as soon as the ball is hit elsewhere, and whoever takes the throw gets there early and waits. `src/render/director.ts`.

### 5. High catch replays (medium, left open by round 3)
- **Ball:** Hard, seed 63242, ball 1, slog sweep lofted, caught in the deep.
- **Fix:** slow motion starts again when the falling ball comes into the picture, not before. `src/render/director.ts`.
- **Checked:** ball out of the picture for 1.5 s on average in portrait (was 3.0) for deep catches, 1.3 (was 2.7) in the ring, 1.0 (was 2.3) close in. It is less waiting, not a better view: the camera still looks at the fielder.

### 6. A stumped batter slid down the pitch (medium, left open by round 3)
- **Ball:** Easy, seed 61094, ball 1, straight drive lofted.
- **Fix:** they start earlier and stride out. The nearest foot is at least 0.38 m out on all 25 stumpings found. `src/render/director.ts`. **Checked:** pictures.

### 7. The body lurched in every sprinting stride (small, the 0.18 m shift left open by round 3)
- **Balls:** Hard, seed 75005, ball 1, forward defence, 3 called. Medium, seed 73101, ball 6.
- **Cause:** the captured runner surges and lags 9 cm in each stride, added to an already quick run.
- **Fix:** about two thirds of that is taken out. `src/render/actor.ts`. **Checked:** none on those seeds now.

### 8. The run-up could not be seen on a phone held sideways (serious, new)
- **Ball:** Hard, seed 76020, ball 1, 844x390. Any ball.
- **Looked wrong:** the greyed-out shot panel covered the bowler until the last stride.
- **Fix:** the panel appears when the ball is released, which is when it can first be used. Portrait is unchanged. `src/ui/style.css`. **Checked:** pictures.

### 9. Running on the spot (small, new)
- Players who had stopped, or were still moving as the ball went dead, kept a slow running stride. They stand up now. `src/render/director.ts`.

## Measured, the same 64 balls (seeds 90000 to 92002)
| | Before | After |
|---|---|---|
| Metres slid with a foot on the ground, everyone added up | 1,656 | 596 |
| The same, per second on the ground: batters | 0.39 | 0.17 |
| Bowler | 0.60 | 0.22 |
| Fielder going for the ball | 0.26 | 0.10 |
| Frames with a player moving faster than 10.5 m/s | 40,654 | 8 |

The results of all 64 balls were the same on both versions. No rule or odds changed. The bat still meets the ball (middle case 3 cm).

## Not fixed
- **Feet still slip a little on landing**, most in the last strides with the bat out: the leg swings quickly there and looks hurried if you slow it down.
- **A batter sent back can still run through the bowler:** 1 ball in about 2,000 random ones (back-foot defence). No choices recorded, so it cannot be replayed.
- **A very fast return catch** still flings the bowler sideways at up to 15 m/s: Easy, seed 61361, and Medium, seed 62010, ball 1, straight drive, 1 called.

## Not checked
- A real phone, touch, frame rate and sound.

# Round 5: whole matches, and every earlier fix again

Whole matches from the title screen to the result and on to the next one, tapped through the real buttons, in portrait (390x844) and landscape (844x390) at three levels. After every ball a separate count, made only from the ball symbols, was compared with the score, overs, balls left, strike, batters, bowler, over dots and words on the screen, and at the end with every line of the scorecard. "Ball 30" cases were reached by letting the computer bat the first 29.

## Fixed

### 1. A tie was celebrated by the fielders (medium, from the product owner)
- **Ball:** Hard, seed 423, ball 30.
- **Fix:** some applaud, the rest stand, and the crowd claps instead of groaning. `src/render/director.ts`, `src/game.ts`. **Checked:** what each fielder is doing, before and after, and a picture. The result card covers most of it.

### 2. Wrong words on the result card (small, from the product owner)
- **Balls:** Medium, seed 67, ball 30: "All out before the finish" after 50.0 overs. Medium, seed 263, ball 30: "0 balls to spare".
- **Fix:** "All out off the very last ball." and "Won off the very last ball." `src/ui/screens.ts`. **Checked:** pictures.

### 3. "Wicket" was printed over the celebrating player's face (medium, from the product owner)
- **Ball:** Medium, seed 4, ball 1, hook, caught. Landscape was worse than portrait: the face was hidden completely.
- **Fix:** the label sits low, on a dark panel. `src/ui/style.css`, `src/ui/hud.ts`. **Checked:** pictures of all six kinds of wicket in both directions, before and after.

### 4. A very fast return catch flung the bowler sideways (medium, left open by round 4)
- **Balls:** Easy, seed 61361, and Medium, seed 62010, ball 1, straight drive, 1 called. Also Hard, seed 5002, ball 3.
- **Cause:** the bowler had a third of a second to run 2.7 m to where the ball was met. They were first pulled back half a metre, and the running then cancelled the catching hands.
- **Fix:** a ball hit that hard is let through the last metre or two to the bowler, who takes it facing the bat. `src/render/director.ts`. **Checked:** 15.7 and 13 m/s before, under 6 after. Hands to ball 0.32 to 0.38 m before, about 0.1 or less after. Pictures. The result does not change.

### 5. Lofted advice spilled over to other shots (serious, from the product owner)
- **Ball:** Medium, seed 14, ball 1. Advice "straight drive, lofted"; tapping cover drive sent that up too.
- **Fix:** the advice lofts the advised shot only, and that button carries the arrow. Any other shot follows the player's own switch, and the switch shows only what the player chose. `src/ui/hud.ts`, `src/game.ts`. **Checked:** by tap, Enter and arrow keys, before and after.

### 6. Lofted chosen in the run-up was thrown away (medium, from the product owner)
- **Ball:** Medium, seed 62015, ball 1, portrait.
- **Fix:** it is kept for that ball. If the advice is to keep it down, the button says so: "Best: square cut, not lofted". **Checked:** by tap and with Space. The next ball starts with it off.

### 7. "How to play" opened again on every visit (medium, from the product owner)
- **Fix:** it is remembered once seen, and stays on the menu. `src/game.ts`, `src/storage/store.ts`. **Checked:** start, reload, start again. New test.

### 8. "6 balls to come" after the last ball (small, new)
- **Balls:** Medium, seed 101, last ball. Any match that ended with an over.
- **Also:** when an over began with a wide or a no-ball, the board went back to the over before and left the extra out until the next ball. Medium, seed 202, ball 13 (no-ball). Choices: flick, 1; square cut lofted, 0; pull lofted; hook lofted, 2; straight drive lofted; late cut, 1; late cut, 2; hook; straight drive; square cut, 2; square cut, 1; flick, 0; on drive.
- **Fix:** the board shows the over of the ball just bowled. `src/engine/match.ts`, `src/ui/hud.ts`. New test.

### 9. "Free hit coming up" when the match was over (small, new)
- **Balls:** Easy, seed 201, ball 5: all out on a no-ball. Choices: cover drive, 1; straight drive; pull, 3; straight drive lofted; pull, 2. About 1 win in 27 came off a no-ball, and "will have to bowl it again" could follow a winning wide.
- **Fix:** no promise of another ball at the end. `src/commentary/commentary.ts`, `src/game.ts`. New test.

### 10. A cancelled wicket was described as a dot ball (small, new)
- "Straight to the field. No run." for a catch at midwicket on a free hit, or "Beaten. Greaves takes it" with the stumps lying flat.
- **Fix:** it says what happened, then that it does not count. `src/commentary/commentary.ts`. **Checked:** 654 such balls in 9,000 simulated matches.

### 11. "55 (26)" broke over two lines on the card in portrait (small, new)
- **Fix:** more room for that column. `src/ui/style.css`. **Checked:** pictures.

No rule or odds changed.

## Every earlier fix, checked again

Recorded balls were replayed with their choices. Since round 1 changed the running rule, some matches take another course: those are marked.

| Round and fix | Result |
|---|---|
| 1.1 Three-run call | Held. Medium 5001 ball 2: run out on the second, 1W, no long wait |
| 1.2 Lunge as a shot is chosen | Held. Hard 7001 ball 2, 4 m/s at most |
| 1.3 Ball out of the picture | Held. Hard 5004 ball 3, 0.0 s |
| 1.4 Snaps and jumps | Held on Hard 5002 ball 3, after fix 4 above. Hard 7001 ball 12 no longer exists: that match now ends sooner |
| 1.5 Ball snapping into hands | Held. Hard 5002 ball 2 |
| 1.6 Batters through fielders | Held. Easy 5005 ball 9, Easy 9001 ball 9 |
| 1.7 Bat in the ground, crouch on a miss | Crouch held, Easy 7004 ball 13. Bat in the ground not measured again |
| 1.8 Catch replay | Held, both directions, with the round 4 meter. Easy 5 ball 22 itself not replayed |
| 1.9 Commentary cut off | Held in the pictures taken |
| 1.10, 1.11 "Best: ramp", "Reedholm, the bowler", all at 97% | First and last held, Medium 77 balls 1 and 3. The bowler wording was not seen again |
| 2.1 Batter in the run-out picture | Held on all 11 recorded run outs |
| 2.2 "Get back" sideways throw | Held. Hard 23023 ball 2. Easy 9001 ball 16. Hard 23041 ball 2 has another choice list now |
| 2.3 Batter through the bowler | Held for the bowler, Medium 22014 ball 8 and Easy 21014 ball 1. The keeper case left open then is still open, see below |
| 2.4 Dead stops at the turn | No jerk. Easy 21018 ball 7 |
| 2.5 Fielder like a statue | Hard 23033 ball 1 plays cleanly. Stillness was not timed again |
| 2.6 Throw speeding up | Held, 20 m/s. Easy 21016 ball 4 has another choice list now |
| 2.7 Bowler flying back 26 m | Held. Medium 52036 ball 9, which fix 4 made smoother (hands 0.03 m from the ball, was 1.10) |
| 3.1 Replay of a nick | Held. 0.03 s without the ball, leg before 0.00 |
| 3.2, 4.6 Stumpings | Held. 25 of 25, nearest foot at least 0.38 m out |
| 3.3 Bowler celebrating | Held, pictures |
| 3.4 Dismissed batter walks off | Held, pictures |
| 3.5 Body jump at contact | Held. Medium 52026 ball 2 and Medium 62015, 1.8 m/s. Bat to ball 3 cm in the middle case over 156 strokes |
| 3.6 Catching height | Held. Easy 61195, Hard 63261 |
| 3.7 Six rolling back in | Held. Easy 61431, and its test |
| 3.8 Small picture over the wicket | Held in the landscape run outs listed |
| 3.9 Words when sent back | Held. Medium 25009 |
| 4.1, 4.2, 4.7 Feet, walking back, lurch | Held. Same 64 balls: 594 m slid (596 in round 4), 8 fast frames (8) |
| 4.3 Non-striker and bowler | Held. 0 touches in 130 balls |
| 4.4 Keeper to the stumps | Held. Hard 73001 ball 3 |
| 4.5 High catch replays | Held. 1.54 s deep, 1.30 ring, in portrait |
| 4.8 Run-up in landscape | Held, pictures |
| 4.9 Running on the spot | Not looked at on its own |
| Replays skipped at the start, midway and late | Held. 72 of 72 |
| The owner's gliding fielder, Hard 2113910801 ball 6 | Held |

## Whole-match numbers
- 15 matches by tap on the finished version, 156 runs called: 0 disagreements. 5 were won: 3 by a boundary, 1 by a single, 1 by a single off the last ball. 10 were lost, all out or out of balls.
- Pausing at seven moments in a ball, then carrying on or leaving: 28 of 28 clean.
- Ties were checked in the engine, and on the one ball in fix 1, not by tapping a whole match.

## Still open, all rounds
**For the owner to decide**
- A fielder has to hold the ball for up to 7 seconds when a very risky run survives (Easy, seed 21018, ball 7). A missed throw would explain it, but that is a new event.

**Rare**
- A batter sent back can still run through the bowler: about 1 ball in 2,000. No choices recorded.
- **Fixed after round 5.** **The striker still runs through the keeper** when both chase a ball straight in front of the stumps. Easy, seed 51022, ball 1, forward defence, 2 called, back at 4.49 s. It is the same on the version before this round, and this ball can be replayed every time.
- A flat four can leave the bat at about 260 km/h. Slowing it would change fielding.
- The ball moved half a metre in one frame on two balls in round 1 (Hard, seed 9006, about ball 9; Medium, seed 9005, ball 2). Not replayed since.

**Small**
- Feet slip a few centimetres on landing, most while the bat is run in.
- The bowler can still reach about 9 m/s for a moment to a firm push (Medium, seed 77005, ball 1, straight drive).
- A batter called back in the first half metre checks sharply (Medium, seed 42001, ball 7).
- In a high catch replay the ball is out of the picture for 1 to 1.5 seconds.
- In portrait the next batter is seen only for the last steps.
- To keep a lofted recommended shot down, Lofted has to be tapped on and off again.

**Never checked in any round**
- A real phone, real touch, frame rate and sound. Any browser but Chromium.

---

# Round after update 29

Played at 375x708 on Low, all three difficulties, with the balls also measured frame by frame. The strokes below change only how a ball looks. No result or chance was touched.

## Fixed

### 1. After a review the ball hung in the air until the next ball (serious)
- **Balls:** 45.1, reverse sweep, caught behind, overturned. Medium, seed 90, ball 1. 45.1, square cut, lbw, overturned. Medium, seed 39, ball 1.
- **Cause:** the third umpire's picture stops at the bat or the pad, and nothing carried on after the verdict.
- **Fix:** once the verdict has been shown the ball goes on to the gloves or drops off the pad, and the batter finishes the stroke. `finish()` in `src/render/director.ts`, called from `src/game.ts`.
- **Checked:** both balls followed frame by frame. About 100 appeals, out and not out, asked for by either side or by nobody: the ball was in the gloves or on the ground after every one. The old game left it hanging after all 13 reviews measured.

### 2. Wide reverse sweep: the batter did the splits (serious, reported by the owner)
- **Ball:** 46.2, reverse sweep, 2. Medium, seed 2844464365, ball 8, rules 5. Choices: square cut; flick; square cut, run 1; square cut lofted, run 3; cover drive lofted, run 2, sent back; flick, run 1; straight drive lofted, run 2; reverse sweep, run 2.
- **Fix:** in all three sweeps the back knee slides across with the body, and the hands go lower to a low ball. The reverse sweep finishes with the arms further out. `src/render/rig.ts`, `src/render/actor.ts`, `src/render/poses.ts`.

### 3. Lofted square cut was a dab (serious, reported by the owner)
- **Ball:** 45.2, square cut lofted, 6. Medium, seed 2844464365, balls 1179459492, ball 2, rules 5. Choices: flick, run 1; square cut lofted.
- **Fix:** it has its own stroke: weight back, arms free, bat thrown up through the ball to a high finish. `src/render/poses.ts`.

### 4. Lofted straight drive to a full toss was played from a crouch with a flat bat (serious, reported by the owner)
- **Ball:** 45.6, straight drive lofted, 3. Same match as 3, ball 6. Choices: flick, run 1; square cut lofted, run 1; pull lofted, run 2; hook, run 1; square cut, run 1; straight drive lofted, run 3.
- **Fix:** lofted straight, cover and on drives stand tall and swing through to a high finish. A drive along the ground to a waist-high ball is played the same way. `src/render/poses.ts`, `src/render/director.ts`.

### 5. The batter's body jolted sideways as the ball was hit (serious)
- **Balls:** Medium, seed 1898914021, ball 8 (on drive, edged). Easy, seed 127124658, ball 7 (hook, lbw). Seen on most strokes.
- **Cause:** once the ball had gone, the bat was still aimed at the empty spot where it had been.
- **Fix:** what the ball changes about a stroke is worked out once, for the moment of contact, then comes in and goes out smoothly. The stroke also starts on the ball's clock instead of the next frame. `src/render/rig.ts`, `src/render/actor.ts`, `src/render/director.ts`.
- **Checked:** over 16 ball positions, the fastest the hips move fell from 16.0 to 5.6 m/s in the on drive and from 9.1 to 5.7 in the straight drive. Middle of the bat to the ball at contact: 3.4 cm at most over more than 230 struck balls (7.1 cm before).

### 6. Smaller ones, all in `src/render/director.ts`
- A fielder near the rope hopped 24 cm sideways in one frame. It is eased in now. Medium, seed 5101, ball 2.
- The square-leg umpire steps out of a fielder's way. Hard, seed 917043448, ball 4.
- A batter who set off late no longer jumps 0.8 m when the ball is caught or goes for six. Hard, seed 389296763, ball 2.
- A ball played behind passes beside the stumps, not through them. Medium, seed 6101, ball 7.

The last two were not replayed on the reported ball after the fix.

## Not fixed
- The keeper can still sprint at about 10 m/s to reach the stumps for a throw (15.7 before).
- A running batter's hips or legs, or an umpire, can still be brushed by a throw, by up to 10 cm.
- In the forward defence the toe of the bat still dips up to 6 cm into the pitch just before contact.
- A steeply dropping catch can be flagged by the self-check as just over 1 m from the hands. In the one looked at, the ball reached the hands within the next few frames.

## Not checked
- A whole match to its last ball, celebrations and landscape.
- Real phones. Everything here ran in a desktop browser at phone size.

---

# Round 2 after the new bowling action

Played at 375x708 on Low (iPhone portrait), and at 844x390. Balls were also measured frame by frame. All changes are to the drawing. No result, chance or saved match was touched.

To replay a ball here, use the difficulty, seed and ball given with the choices made by `pick()` in the round's test script. They are not the owner's choices.

## Fixed, all in `src/render/director.ts` unless named

### 1. The bowler stopped dead before fielding their own bowling (serious)
- **Ball:** straight drive, caught and bowled. Medium, seed 91004, ball 2. Also Easy, seed 92003, ball 2, forward defence.
- **Looked wrong:** at the end of the follow-through the hips went from 2 m/s to nothing in one frame. The bowler stood, then sprinted. Every ball the bowler fielded did this.
- **Fix:** the bowler carries on out of the action at the pace it gave them, slows as they would, and turns that into the run at the ball. The same goes for breaking off to appeal for lbw.
- **Checked:** the biggest change of speed in one frame was 1.3 m/s over the last 179 balls, for the bowler and for whoever fielded it. It was 2.1 m/s before.

### 2. The bowler burst after a ball hit back past them (serious)
- **Ball:** straight drive. Medium, seed 21100, ball 10, chosen by the automatic player. 10.9 m/s at 0.77 s.
- **Fix:** they set off sooner and let the ball come a little closer.
- **Checked:** the test that showed it 5 times now shows none in 491 balls over three runs, including the seed that did.

### 3. The keeper sprinted at over 10 m/s
- **Ball:** Hard, seed 93009, ball 6 (10.5 m/s). Medium, seed 91006, ball 7 (9.2 m/s).
- **Fix:** the keeper sets off for the stumps a tenth of a second sooner, so there is less left to run when the throw comes.
- **Checked:** 8.5 m/s at most over the same 172 balls, 7.8 over the last 179.

### 4. The toe of the bat went into the pitch before a forward defence
- **Ball:** Easy, seed 92003, ball 2: 4.5 cm down.
- **Fix:** bringing the hands round in front of the chest could lower them. The toe is now held above the turf after that. `src/render/rig.ts`, one line. It applies to every stroke at a ball.
- **Checked:** never below 1 cm on any ball since. Not in the pictures.

### 5. A catch on the rope snapped down 1.9 m into the hands (serious)
- **Ball:** cover drive, caught at deep cover. Hard, seed 98003, ball 2. This was the "steep catch" left over from last time.
- **Cause:** the fielder waited for the ball to drop to head height, but it was over the rope by then and they may not cross it.
- **Fix:** near the rope it is taken overhead, with a jump if needed.
- **Checked:** same ball replayed and looked at. No fault from the self-check, and none in 179 more balls.

### 6. Throws went through a runner or the umpire
- **Ball:** Hard, seed 93009, ball 6, 2 cm into the umpire. Medium, seed 91010, ball 6, 10 cm from the striker.
- **Fix:** a throw bends past anyone in its way, on one side, allowing for where a runner will be.
- **Part fixed:** see below.

### 7. Smaller
- A bowler or keeper spun round at 15 radians a second to run to the stumps. It is 9 now: a half turn takes half a second.
- The bowler twitched back 1.4 cm, feet and all, as the game slowed for the run call. Easy, seed 92003, ball 3.

## Looked at and fine
- Sable, Fenn, Hollowmere and Quickthorn, from run-up to follow-through, from the normal camera and from the side. Two of them bowled a no-ball. The ball is in the hand up to release and the action reads as bowling.
- Return catch, bowled celebration, and the replay of a bowled.
- Safe and Bold, tiles, run call, changing the call, end of match and result card, portrait and landscape. Four matches by real taps: no text cut off, nothing off the screen, no error.
- Two matches to the last of the 30 balls by the automatic script, forward defence and leave only. Result card shown, no disagreement.
- Fourth run: 8 balls, all as the card said.

## Not fixed
- A throw can still go through a batter who stands within 2 metres of whoever is taking it. Once in the last 179 balls: Easy, seed 96005, ball 5, cover drive, sent back.
- The bowler reaches 10 m/s for a tenth of a second running to one very high return catch, to miss the non-striker. Medium, seed 91004, ball 2.
- On a caught-behind reverse sweep or sweep the batter's hips still jolt by up to 12 cm in a frame. Medium, seed 91006, ball 8. Measured before Update 32, which changed the reverse sweep. Not looked at since.
- When a fielder goes from a run to a sprint, a planted foot can slide up to 45 cm.
- The bat and ball trace can still be on screen over the winners at the end. I only saw it with the clock sped up; it may be gone in real time.

## Not checked
- Fielders moving on the map, and the review unfolding, were not looked at this round. Reviews were played through without a fault.
- The bowler close up with the phone on its side.
- A real phone, frame rate and sound.
