# Review loop: 5 rounds

Order in each round:
1. Beta tester plays (new seeds and a new focus each round), logs bad balls in BETA_REPORT.md, fixes the worst at their cause.
2. Independent check of those fixes: types, tests, build, full matches, stress runs, pictures of the reported balls.
3. If clean, the live game is updated. If not, the fix goes back to the tester first.
4. Product owner reviews that updated version and revises ROADMAP.md (re-rank, sharpen, drop what no longer matters).

Features on the roadmap are documented, not built, unless the owner of the game asks.

Focus by round:
1. General play (tester and product owner started together, the owner on a frozen copy)
2. Running, run outs, "Get back", throws, bat slide and dive
3. Wickets, catches, drops, celebrations, replays
4. Fielders, bowlers, keeper, feet, camera, both phone directions
5. Whole matches start to finish on all levels, plus a recheck of every earlier fix

## Log
- Round 1: started 30 Dec 2026, 21:03 UTC
- Round 1: product owner finished, ROADMAP.md written (12 features); its bugs passed to the tester
- Round 1: tester fixed 11 issues, 5 small ones left open. Checked separately: 71 tests, 3 full matches, 572 stress balls with 0 faults, earlier reported balls replayed. Live game updated.
- Round 2: started. Focus: running, run outs, "Get back", throws, bat slide and dive
- Round 2: tester fixed 7 running issues. Checked separately: 71 tests, 3 full matches, 666 stress balls with 0 faults, earlier reported balls replayed. Live game updated. Product owner reviewing a frozen copy
- Round 3: started. Focus: wickets, catches, drops, celebrations, replays
- Round 2: product owner finished. Roadmap revised; two bugs passed to the round 3 tester
- Round 3: tester fixed 9 issues (wickets, catches, replays). Separate check found and fixed 2 more, then clean. Live game updated. Product owner reviewing a frozen copy
- Round 4: started. Focus: fielders, bowlers, keeper, feet, camera, both phone directions
- Round 3: product owner finished. "An ending worth reaching" up to 2, replays and waits up to 4, "A last over that builds" added, left-handers dropped
- For round 5 (whole matches), from the product owner:
  1. Tie: fielders cheer as if they won. Hard, seed 423, ball 30 (best shots and runs by the bot; po3/end.cjs "ptie:hard:423:30")
  2. All out on the very last ball reads "All out before the finish" beside "50.0 overs". Medium, seed 67, ball 30
  3. Win off the last ball reads "0 balls to spare". Medium, seed 263, ball 30
  4. "Wicket" label covers the celebrating player's face, red on red. Medium, seed 4, ball 1, hook, portrait
- Round 4: tester fixed 9 issues (feet, fielders, bowler, keeper, replays). Checked separately: 73 tests, 3 full matches, 488 stress balls with 0 faults, cost 0.2 ms more a frame. Live game updated. Product owner reviewing a frozen copy
- Round 5: started. Focus: whole matches on every level, recheck of every earlier fix
- Round 4: product owner finished. Mid-match reload confirmed to lose the match. "Shot buttons that help" up to 2. Three bugs (Lofted carrying over, Lofted lost in the run-up, "How to play" returning) passed to the round 5 tester
- Round 5: tester fixed 11 issues and rechecked every earlier fix. Checked separately: 76 tests (one had too tight a time limit, raised), 3 full matches, 499 stress balls with 0 faults, Lofted checked by real taps. Live game updated. Product owner doing the final review
- Round 5: product owner finished. Final roadmap: 12 features in three releases. Loop complete
- After the loop: Release 1 built (resume a match, shot buttons, short How to play), plus the keeper and "Get back" fixes. 82 tests, 3 full matches, 247 stress balls, 95 keeper balls, 0 faults
- Two owner reports fixed in the same update: the square cut (hands behind the hip when the ball was close; the batter now steps to leg to make room, late cut too) and neck skin showing through the shirt when looking up. Upright replays are framed a little wider
- Release 2 built: replays of at most 6 seconds with the flight cut, Watch again, one-tap Bowl, the walk off, the winners' celebration, a short result card, Same chase again and Today's chase. 90 tests, 3 full matches, 211 stress balls, 177 replays, 0 faults
- Owner report fixed in the same update: the dive for the line came late, with the batter in the air as the wicket broke. It is now timed to the throw. Rechecked with 170 stress balls and 124 replays, 0 faults
- Release 3 built: shot advice before, afterwards or off; why a sensible shot got you out; the risk of carrying on; throws that just miss or are fumbled instead of a fielder holding the ball; a last over that builds. 95 tests. 3,000 matches ball for ball the same as before, so the odds have not moved
- Owner report fixed: the batter's forearms and wrists came apart in the shot. The hands were being pulled behind the ribs on the way down, so the arms vanished and snapped round. The hands now stay in front of the chest and both arms are planned through every stroke
- Release 4 built: three taps to the first ball, four tips, and fielders who dive, slide and just miss. 101 tests, 3,000 matches ball for ball the same as before, 3 full matches, 369 stress balls, 206 replays, 830 bat-on-ball checks, 0 faults
- Bowler confidence built, an owner request. Wins over 10,000 matches a level: Easy 70.9% to 69.6%, Medium 54.4% to 54.9%, Hard 35.3% to 36.4%. 106 tests, 2 full matches, 193 stress balls, 0 faults. Matches saved earlier keep their old rules. Ten scenarios written up and parked
- Owner report: the screen was very blurry on a phone. Low quality, where phones start, drew one pixel in nine on a 3x screen; it now draws four in nine, and steps down only if the phone is slow and it helps. The picture also kept its old size if the page changed size without an event; it is now checked every frame. Not reproduced: why it looked worse than the version before, as three versions drew the same ball equally sharply
- Umpire errors and reviews built, an owner request. Wins over 10,000 matches a level: Easy 69.6% to 69.6%, Medium 54.9% to 54.8%, Hard 36.4% to 36.3%. 117 tests, matches under the older rules the same ball for ball over 3,000, 2 full matches, 873 stress balls, 192 replays, 0 faults
- Four owner requests built together. A catch off a free hit or a no-ball stays live, so the batters may run. The run question is now also asked for balls that end up caught or over the rope, so it no longer gives the result away. "Go for 2" sends running batters for one more, beside "Get back". The pull was rebuilt as a full swing over the ball, and no stroke squats down to a low ball any more. The commentary was rewritten with several times as many lines: a sentence heard in the last 25 balls comes back 5% of the time instead of 52%, and the sum is read out on 7% of balls instead of 35%. Wins over 8,000 matches a level: Easy 69.4% to 70.1%, Medium 54.8% to 55.0%, Hard 36.1% to 36.6%. 123 tests, 636 stress balls, 88 replays, 0 faults
- Seven owner reports fixed together. The stance is slightly open so both legs show. The drives finish with the arms in front as the batter rises over a bent front leg, where a lofted cover drive used to drop onto one knee. No arm passes through the ribs or helmet in any of the fourteen strokes. Throws now vary: some bounce in, some drag the keeper or bowler to one side, and most run-outs from range are gathered and swept into the stumps. Direct hits are 30% of run-outs where nearly all were before. A fielder who has thrown stands up straight instead of freezing on crossed legs. Results and odds are untouched. 123 tests, 448 stress balls, 239 replays; one ball with the known rare fault of a batter brushing through the bowler
- Owner report: no bat or ball sound. Edges, mistimed hits and the ball pitching were only 1 to 8 dB above the crowd, and mostly made of low notes a phone speaker barely gives. All are redone above 500 Hz, edges and mistimed hits are 6 to 10 dB louder, and the crowd dips for a moment at contact. An iPhone on silent also muted the game but not the spoken commentary; the game now asks to play as media. Measured by code, not heard on a phone
- Five known faults and one owner report fixed together. You can set off after staying. Bowled on a free hit leaves the ball live, for byes; a thin nick does too, but the keeper has it. The throw on a second run leaves about 1.4 s after the pick-up in the middle case, from 2.6 s; it cannot come sooner, as the batters must have crossed. Batters and a bowler going for the ball no longer meet. A foot that is down stays down between movements, then steps: nine in ten landings slip under 10 cm, from 28 cm. Report: on a very wide full ball the front foot now strides to the ball instead of the batter toppling over it. Wins over 8,000 matches a level moved by 0.1 at most. Matches under rules 1 to 4 the same ball for ball over 3,000 each
- Owner report: bat and ball still silent on the phone. The last fix only raised the level. Now a silent player holds the phone's sound route open, a stuck sound engine is replaced on the next taps, and clips cover the gap. Checked by breaking the engine on purpose in Chromium, not on an iPhone. Reports now carry the state of the sound
- Loading page: a picture taken from the game (`tools/cover.cjs`), shown from `index.html` before the code arrives, with a ball that runs to the rope. The pictures add about 190 KB, one of the two per device
- Owner report: Done in Settings does not close it. Not reproduced in Chromium or WebKitGTK. Menu buttons now act as the finger lifts, not on the click that follows; the sound can no longer hold a button up; a second tap within a third of a second of a page change is ignored. Settings redrawn with switches and choices, and from a paused match the main button goes back to the match
- Vibration on contact, by how clean and how hard the shot is, with a switch in Settings. Not in replays. iPhones have only a tick, so harder is more ticks, and newer iOS may give none
- Four owner reports and a Snicko. An edge now always misses the stumps on its way to the keeper. On a miss or a leave the batter steps clear of the ball, from measured body widths. The cover drive finishes side-on, towards cover. A fielder with the ball stays inside the rope, and near it goes in to meet a ball on the ground; one catch had carried a fielder 43 cm over. No result changes. The Snicko replaces vibration: a trace at contact, as tall as the hit was hard, held back when there is an appeal
- Update 30: roadmap 1 to 5 built, seven owner reports closed, smaller tiles on an upright phone. Rules 6 (a fourth run; over head high is a wide): wins the same as rules 5 over 4,400 matches a level on Medium (56.6%) and Hard (38.7%). 135 tests, 14 strokes within 4.4 cm of the ball, 40 stress balls and 8 fourth-run balls with 0 faults. The bowling action was reviewed: docs/BOWLING.md
- Update 31: the bowling action rebuilt from docs/BOWLING.md, all six items. Drawing only, no change to results. Hip speed never changes by more than 0.6 m/s in a frame, the hand is fastest within 0.03 s of release (15 to 16 m/s pace, 13 to 14 spin), the ball is within 4 cm of the fingers, the front foot lands within 1 cm of where it did. 135 tests, 235 automatic balls, 0 faults. Two targets narrowly missed: quicks' heads drop 13 cm, not 12, and quicks let go 14 cm from the old spot, not 10. The leg spinner lets go 23 cm away, because the arm is lower
- The owner confirmed that Done closes Settings on their iPhone, and closed the bat and ball sound report as not needed now there is Snicko
- Round 2: product owner finished. Always bold loses to always safe, and bold only when it is needed about ties with safe, so the README claim was corrected. Top three next: show the price of the bold shot, stop scolding a shot the game marked, share Today's chase
- Update 32: three owner reports. Snicko held for about 5 s in a review (it was 3), gold and taller, shown after walking off too, 4 s on other balls (it was 2). Drives bend at the waist for a low ball: hips no lower than 63 cm, from 51. The reverse sweep's bat no longer cuts into the chest (9 cm before). 135 tests, bat within 4.1 cm of the ball on 14 strokes
