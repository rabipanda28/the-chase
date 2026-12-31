# The Chase: what to build next

Final version, after round 5 of 5, 31 December 2026. From emulated phone screens and the code.

**Release 1 was built on 31 December 2026:** numbers 1 and 2, and the first step of 9. **Release 2 was built the same day:** numbers 5, 3 and 4. **Release 3 was built the same day too:** numbers 6, 7, 10 and 8. In 10, a throw for a second or third run still waits for that run, as it does when they are out, so it can come later than a second after the pick-up. **Release 4 was built the same day as well:** the rest of 9, and 11, with the batters' arms and wrists redone after an owner report. Next: 12, which needs recordings the owner has to choose. The text below is as it was written before that.

**Bowler confidence**, an owner request, was built after Release 4, and so were **umpire errors and reviews**. **Other scenarios** are parked in [SCENARIOS.md](SCENARIOS.md) until the gameplay is right.

## The list

1. Pick up where you left off (small)
2. Shot buttons that help (medium)
3. An ending worth reaching (medium)
4. Today's chase (medium)
5. Shorter waits, better replays (small)
6. Advice your way (small)
7. Know what carrying on costs (small)
8. A last over that builds (small)
9. Learn in the first over (medium)
10. Near misses you can see (medium)
11. Fielders who dive, slide and chase (large)
12. Recorded cricket movement and sound (large)

Ranked by how much each matters. The build order groups related work.

## Suggested build order

**Release 1: never lose a match, never miss a button.** Numbers 1 and 2, and the first step of 9.
You notice: a reload keeps your match, buttons are bigger and on the side the ball goes, and How to play fits one screen.

**Release 2: a reason to finish, and to come back.** Numbers 5, 3, then 4.
You notice: less waiting after a six, batters who celebrate a win, and a new target each day.

**Release 3: tension in the middle.** Numbers 6, 7, 10, then 8.
You notice: you can bat without advice, see the risk of running on, watch throws just miss, and feel the last over build.

**Release 4: easier to start, better to watch.** The rest of 9, then 11.

**Later:** 12.

## How this list was reached

1. **General play:** the first 12 features.
2. **Running:** revised after run outs and changed calls.
3. **Wickets:** the ending and replays moved up, the last over was added, left-handers dropped.
4. **Phone screens:** a reload lost the match. Shot buttons moved up.
5. **Whole matches:** the tester fixed Lofted, the returning How to play page and the ending faults, so they are gone from here. The order held.

## What I saw in round 5

- Advised "straight drive, lofted", I tapped cover drive. It stayed down.
- Holding a shot already lights its area, and sliding off cancels it.
- Shot buttons are 38 points high upright, 34 sideways. Upright, hook is on the far left.
- A last-ball four won it. The picture showed rope and crowd, no batter. The card came 1.6 seconds later.
- How to play is 309 words, over a screen and a half long upright.

**Counted by script in round 4:** on Medium, an average of 2.4 of the 15 shots are out for certain. When advice gets you out, run outs aside, at least 95% of reasons begin "Good match".

**Assumed:** that these changes bring someone back, and that phones often reload the page. No usage figures exist.

## 1. Pick up where you left off

**Small.**

**Problem.** I reloaded mid-match and it was gone. Nothing is saved until a match ends.

**You see.** A gold button on the title: "Resume: need 23 from 14".

**Done when**

- One tap brings back the full score, strike, bowling figures and this over.
- Reloading while choosing a shot brings back the same ball. While choosing runs, it means no run. Choices already made stand.
- Finishing or leaving removes it. A new match asks first.
- It counts once in the career, even after a reload on the last ball.

**Why small.** Ball reports already rebuild a match from its seed and your choices. New: saving each choice, the button, and the cases above.

**Risk.** A rule change can alter an old match. If the saved score no longer agrees, drop it and say so.

## 2. Shot buttons that help

**Medium, mostly layout.**

**Problem.** You use this every ball. Buttons are small, some on the wrong side, and certain wickets are unmarked.

**You see.** Off-side shots left, leg-side right. Certain wickets greyed out. A small gold mark on the batter's strong shots.

**Done when**

- Every button in the panel is at least 44 points high.
- Sideways, every shot is within 280 points of the left or right edge. My guess at a thumb's reach.
- Sliding off a held shot brings the advised area back. A tap plays at once.
- Greyed shots match the rules and can still be played. None on a free hit or no-ball.
- Gold marks match the player data and change with the strike.
- Pitch, batter and ball marker stay visible. Lofted works as now.

**Why medium.** The code knows certain wickets and strong shots. The two phone layouts are the work.

**Risk.** Little height sideways. Try splitting the panel, with the pitch between.

## 3. An ending worth reaching

**Medium. Better after number 5.**

**Problem.** You win and never see your batters celebrate. The card is long, and "Chase again" deals a new match.

**You see.** The winners celebrate; after a tie, nobody does. Then a short card: result, best batter, deciding ball, "Same chase again", "New chase" and "Scorecard".

**Done when**

- The reaction starts at once and lasts 3 to 4 seconds. A tap skips it.
- Players are at least a quarter of the screen high, faces clear of words.
- The last ball's replay becomes a button on the card.
- The card fits an upright phone without scrolling.
- "Same chase again" repeats the situation, not the balls.
- The deciding ball matches the scorecard. Build it last.

**Why medium.** The card hides celebrations that exist. Missing: a camera on them, and the short card.

**Risk.** One seed sets both the situation and the balls. "Same chase again" needs two, also in saves and ball reports. Allow for that in number 1.

## 4. Today's chase

**Medium. Needs number 1, and uses the card from number 3.**

**Problem.** Today's game is like yesterday's.

**You see.** A "Today's chase" button with the target, such as "46 from 30". Afterwards, your result and your week.

**Done when**

- The same date gives the same target, batters and bowlers on any device.
- It changes at midnight on the phone's clock.
- Only the first attempt counts, and can be resumed. Later goes say "practice".

**To decide.** The level: I suggest Medium, Hard at weekends.

**Risk.** A new version could change it. Store it when first opened.

## 5. Shorter waits, better replays

**Small.**

**Problem.** A six takes 24 seconds, 11 of them replay. Most balls cannot be watched again.

**Done when**

- No automatic replay lasts over 6 seconds. Cut the flight, not the strike or catch. A six ends on the batter.
- A tap anywhere skips a replay, but never picks a shot.
- "Bowl" starts the run-up in one tap.
- After a wicket, the batter is seen walking off.
- "Watch again", beside "Bowl", works for any ball, including a changed call.

## 6. Advice your way

**Small. After number 2, or turning advice off leaves you guessing.**

**Problem.** The largest button plays the best shot for you. When it gets you out, the line says "Good match".

**You see.** A "Shot advice" setting: before the shot (as now), afterwards, or off.

**Done when**

- "Afterwards" and "Off" show no green button or lit area. Certain wickets stay greyed.
- "Afterwards" names the best shot only if yours differed.
- A sensible shot that gets you out says why: risky, weak for that batter, or bad luck.
- The setting is remembered. Same odds.

## 7. Know what carrying on costs

**Small.**

**Problem.** You can change a call mid-run, but never see the risk of leaving it alone.

**You see.** A label beside "Stop at 1" and "Get back": "Going for 2, 66% risk". It goes when the fielder throws.

**Done when**

- It shows the risk of what is left to run.
- A run at 40% or more that comes off gets a line about luck.
- Same odds, same time to change the call.

## 8. A last over that builds

**Small. Build after number 5.**

**Problem.** Two to win from one ball looks like any other ball.

**You see.** In a close last over, a low camera and a standing crowd. Before the last ball: "2 to win. Last ball."

**Done when**

- Only in the last over, while sixes could still win it.
- At most 2 extra seconds a ball. One tap skips it.
- The line goes before the ball. No clock. Same odds.

## 9. Learn in the first over

**Medium, but the first step is small. Finish before sharing widely.**

**Problem.** A new player is four taps and about 490 words from the first ball. The rules page lists keyboard keys, its button off the screen.

**Done when**

- First step: on a phone, no keyboard keys, and it fits one upright screen.
- Then: three taps to the first ball, with no page of rules.
- Short tips one at a time: shots, runs, changing the call, gold dots. None cover the ball.

## 10. Near misses you can see

**Medium. Build after number 7.**

**Problem.** When a very risky run comes off, the fielder holds the ball for up to 7 seconds until the batter is home. Rare: under once a match.

**Decided:** it stays here. The cure is a throw that misses, not a quick fix.

**Done when**

- The throw comes within a second of the pick-up.
- The ball just misses or is fumbled. The bails stay on.
- A close survivor gets home by less than half a metre, with a dive.
- Same win rates and odds.
- "Get back" closes at the same moment whether or not the run will survive.

**Risk.** From the code, it now closes sooner when you will be out, which can give the result away. An early throw cures that but leaves less time to turn back. Settle this first.

## 11. Fielders who dive, slide and chase

**Large. Needs new movements, and number 10 first.**

**Problem.** Fielders never dive or slide (project notes).

**Done when**

- Dives only at full stretch. Runs and risk agree with the picture.
- Win rates stay within 2 points.

**Risk.** Balance. Begin with picture-only dives.

## 12. Recorded cricket movement and sound

**Large. Needs outside files the owner chooses.**

**Problem.** Every batter shares one technique, and all sound is made by code.

**Done when**

- Bat meets ball on time for every shot.
- Sources in the README. At most 5 MB more to load.

**Risk.** Good free recordings may not exist.

## What I chose not to do

- **Shot timing or a shot clock.** The owner removed both.
- **A super over.** Ties are too rare.
- **Not now:** left-handers, a series, overthrows, leaderboards, live opponents, bowling, team picking.

## Bugs, for the beta tester

One new, small: hold hook, slide off, and the map keeps hook's area. Medium, seed 14, ball 1. Number 2 covers it. The rest are in BETA_REPORT.md.

## Not tested

A real phone, speed, sound, any browser but Chromium, saving a ball report. This round: one tapped ball each way up, two endings, one Easy match by script without pictures. Numbers 5 and 8 rest on round 3; 7 and 10 on round 2.
