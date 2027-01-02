# Is the punch worth having?

Measured on 2 January 2027 at v0.30.0, for the owner, who could not see the benefit. Scripts are in `tools/punch`.

**Verdict: as it is, barely.** For the same shot to the same ball, a punch costs about 0.4 points of winning chance against hitting it full. It is the best choice of all on 8 balls in 100, and clearly the best on 2.

| Per 100 balls | Runs | Dots | 1s | 2s | 4s | 6s | Out | Win chance against full |
|---|---|---|---|---|---|---|---|---|
| Full | 80 | 54 | 20 | 10 | 8.7 | 0 | 4.9 | |
| Lofted | 152 | 18 | 16 | 13 | 10.8 | 10.5 | 29.8 | -2.6 |
| Punched | 54 | 50 | 40 | 6 | 0.2 | 0 | 1.9 | -0.4 |

(1,840 balls, each tried 120 times each way. "Out" leaves out run-outs.)

- **Where it is best:** a tailender, an attacking field, a yorker.
- **Whole matches** (8,000 at each level): following the advice wins 73.0, 56.5 and 36.8 in 100 on Easy, Medium and Hard. Without the punch: 69.8, 53.8 and 35.7.

## What was done: v0.32.0

The owner chose option 3 with option 1. A middled punch leaves the bat at 20 to 27 m/s (16 to 21 before) and can be steered 24 degrees (14 before). Matches begun under rules 8 or earlier keep the old punch.

| Per 100 balls | Runs | 1s | 2s | 4s | Out | Run out | Win chance against full |
|---|---|---|---|---|---|---|---|
| Full | 73 | 17 | 11 | 7.3 | 4.1 | 1.1 | |
| Punched | 77 | 30 | 19 | 1.3 | 1.6 | 1.9 | level |

(399 balls, each tried 120 times each way.) Following the advice now wins 72.5, 56.8 and 38.0 in 100 (2,500 matches a level). Without the punch: 71.0, 55.6 and 36.4. The bat now travels 16 to 42% as far after the ball as in the full shot, where it was 47 to 74%, and then it holds. The shot tile carries an arrow and the map shows the gap it is going for.

Everything below is the study as it was before the change.

## Why it is hard to see

1. What it gives is a wicket that does not fall, about one every three matches. What you see is a slower ball and no fours.
2. A plain block does the same job as well or better.
3. The pull, hook, flick and sweep look the same punched as full ([the coach's report](COACH_REPORT_ODD.md), bug 1).
4. The screen hardly says so. It is two taps away, nothing marks it on the shot tile, and the switch still reads Full when the marked shot is a punch.

## Options, for the owner to choose

1. **Show it better.** A mark on the tile, a switch that agrees, a visible stop. The benefit stays small.
2. **Mark it less often.** The advice marks a punch on 1 ball in 5, more than it deserves.
3. **Make it firmer** (recommended, with 1). The ball comes off quicker and the batter steers it further, up to 24 degrees: twos into the gaps, without the risk. In a trial, twos went from 6 to about 18 in 100 balls, and wins stayed within 1 point of today at every level. Needs new rules (RULES 9), so that saved matches still rebuild.
4. **Remove it.** Wins fall by 1 to 3 points unless the rest is retuned.

Measured with the computer's batting, not people's. The option 3 numbers are a first trial.
