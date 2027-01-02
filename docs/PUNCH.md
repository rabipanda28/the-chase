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
