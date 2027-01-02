# The Chase

A 3D cricket run chase for the browser. Five overs left, one set batter, and only the tail for company.

## Run it

Needs Node 20 or newer.

```
npm install
npm run dev
```

Open the address it prints (normally http://localhost:5173). For a production copy, run `npm run build` and then `npm run preview`, or put the `dist` folder on any static host. Opening `index.html` straight from disk will not work, because browsers block the character files. If those files do not arrive, the game tries again, then uses a copy packed as a script by `vite.config.ts`.

| Command | What it does |
|---|---|
| `npm test` | 168 automated tests |
| `node tools/changelog.cjs` | Works out the version from the log on the board and writes `CHANGELOG.md` |
| `npm run simulate` | 10,000 matches per difficulty for every strategy, about 2 minutes on 4 cores. Writes `balance-report.txt`. On Windows without a Unix shell, use `npx tsx scripts/simulate.ts 10000` |
| `node tools/coach.cjs 1,2,3,4` | Watches four computer matches and lists batting, bowling and fielding faults against `docs/COACHING.md`. Needs `npx vite --port 5173` running. The `cricket-coach` agent uses it and writes `docs/COACH_REPORT.md` |

## Versions

[Semantic Versioning](https://semver.org/). The game is in beta, so the version is below 1.0.0: `0.MINOR.PATCH`. Something new raises the middle number, and only fixes raise the last. Leaving beta makes it 1.0.0. After that, something new is a minor version, fixes a patch, and a change that older saved matches or careers could not be read with is a major one. Updates 1 to 49 came before this and were numbered afterwards: Update 49 is 0.29.2.

## Controls

| Key | Action |
|---|---|
| ← ↓ → ↑ | Off side, straight, leg side, behind. The same arrow again moves along the row |
| 1 to 5 | Play that shot from the chosen side |
| Enter | Play the recommended shot, or the one the arrows are on. Between balls: skip ahead. In a replay: skip it |
| Letters | Every shot has its own key, printed on it: Q W E R, G A S D F, H J K L ; and T Y |
| Space | Full, lofted or punched, one after the other, from the run-up onwards. It resets each ball |
| X | Play the bold shot, when there is one |
| 0 to 4 | Runs, once the ball is in play . During a run, a smaller number changes the call |
| R | Between balls: watch the last ball again |
| P or Esc, M | Pause, mute |

Everything can also be clicked or tapped. The arrows match the picture: the camera is behind the bowler, so a right-hander's off side is on the left and "straight" is down, back towards you.

## The first over

A new player is three taps from the first ball, with no page of rules. Four short tips come one at a time, when they are first of use: picking a shot, calling a run (that first question has no countdown), changing the call, and the gold dot. Each is given once, except the one about changing the call, which can show three times. Anyone with a finished match in their record, or who had already opened How to play, does not get them. How to play has a "Show tips again" button.

## Reading the ball

- **Height and pace.** Off the seamers the pull is for a ball between waist and chest, and the hook for one at the chest or the head. The wrong one of the two is a poor choice ("Too high to pull"). Both get harder as the bowling gets quicker, from nothing at 128 km/h to the most at 148. The two buttons show the height, and "too high", "too low" or "quick" in orange. Spinners do not bounce high enough for it to matter.
- **Full, lofted or punched.** A punch is a short, checked stroke along the ground. Contact is surer, edges and misses are fewer, and the batter steers it up to 24 degrees into the widest gap in the ring, which the map marks. It brings twos and almost never reaches the rope. Any shot that can be lofted can be punched, and the back-foot drive too. Played out on the computer, it scores as well as hitting full and gets you out less than half as often, but punching every full shot still wins 3 to 9 fewer matches in 100 than following the advice ([the study](docs/PUNCH.md)).
- **The back-foot drive** is for a ball back of a length near off stump, along the ground between mid-off and cover. Punched, it is the back-foot punch. It is never lofted. Wider than that, the cut scores more. It changed nobody's chances: 71%, 55% and 38% won with it, 71%, 55% and 37% without (5,000 matches a level).
- **The off drive** goes towards mid-off, between the straight drive and the cover drive, for a full ball on or just outside off stump.
- With advice followed, the computer wins 71%, 55% and 38% of matches on the three levels. Before all of these changes it was 71%, 56% and 38%. Matches begun before them keep the older rules (`RULES` in `match.ts`).

## A safe shot or a bold one

On about one ball in five there is a real choice, and two shots are marked: **Safe** in green and **Bold** in orange. The bold one finds the rope at least 12 times more in 100, and gets you out more often too. `dilemma()` in `bots.ts` plays each shot 160 times against this ball and field to find out, on its own luck, so the match is not touched. Always going bold wins about 7 fewer matches in 100 than always playing safe. Saving it for when the chase is slipping away wins about as many as safe. With no real choice there is one **Best** button, as before.

## Between balls

When the captain has moved the field, the fielders slide across the map and glow, and the bowler's card says why in a few words. After a ball the second line appears only when it adds something: a wicket, a poor choice, a well-hit ball that went straight to someone. The full reason is always kept in the record and in ball reports (`src/ui/brief.ts`).

The ball card shows the pitch from the side: where the ball bounced and how high it reached the stumps (`src/ui/length.ts`). When a shot was a poor choice because of the length, and not the line, the same picture after the ball marks in gold the lengths that shot is for.

## Umpire errors and reviews

The umpire can get an lbw or a catch behind wrong, both ways. Roughly one match in six has a wrong decision. Nothing else is in doubt, and a free hit or no-ball never is. Odds are in `CONFIG.umpire`.

- Given out with a review left, you choose **Review** or **Walk off**. There is no clock. The batter (for a catch) or their partner (for an lbw) says what they think: the batter is right 92 times in 100, the partner about 75.
- Each side has one review for these last five overs. It is kept if the decision changes or it is umpire's call. The fielding captain can use theirs on a not out.
- The third umpire shows the edge, then where the ball pitched, hit the pad and was going. `track()` in `review.ts` works these out from the same numbers that draw the ball, so the path and the words agree. For an lbw the path grows a part at a time, each part arriving with its line, and stops at the finding that settles it. For a catch the picture is held close as the ball passes the bat.
- Without a review a wrong decision stands, and the line after the ball says so.
- A match left at the question comes back with the batter having walked off, as one left at the run choice comes back with no run.

## Bowler confidence

Each bowler has confidence, from rattled to on top, shown as five bars on their card between balls. Fours and sixes lower it, wickets raise it a lot, and dot balls a little. A run-out helps only slightly, since it is mostly the fielder's work. It moves back towards steady with every ball they bowl. It changes their control: on Medium a steady bowler misses the ball they meant to bowl, or bowls a wide, about a quarter of the time, a rattled one about half, and one on top about a tenth. It belongs to the bowler, so it is still there when they come back for another over. Everyone starts these five overs steady, whatever their earlier figures. The numbers are under `confidence` in `config.ts`.

Matches carry a rules number (`RULES` in `match.ts`). One saved before confidence, umpire errors, running on a free-hit catch, a fourth run or height wides existed still plays out under the rules it began with.

## Fielders at full stretch

`src/engine/effort.ts` reads each finished result and says when a fielder must have dived or slid to reach the ball, or only just failed to stop a four. It changes no result, so the odds are the same as without it.

## The batters' arms

The bat follows a hand-keyed path. How both arms reach the handle is worked out beforehand, a fortieth of a second at a time, so that elbows and wrists stay within what a person can do and never jump. Each hand keeps a real batting grip, its V between the splice and the outside edge, and where a backlift or finish asks for more than wrists allow, the face of the bat turns with the hands. At the ball the face is where the stroke needs it. The plans are in `src/render/grips.ts`, and at run time `src/render/arm.ts` only fits them to where the ball really is. After changing a batting pose in `poses.ts`, run `npx vite --port 5173`, then `node tools/grips.cjs` (about a minute), or `node tools/grips.cjs pull,hook` for just those.

The stance, lift, contact and finish of every stroke follow a reference of real batting positions supplied by the owner, and `src/render/poses.ts` holds the result. In each stroke the front foot lands first, then hips, chest, hands and the toe of the bat follow. The strokes change nothing but the picture: results and odds come from the engine.

- A lofted straight drive, on drive or flick to a fast yorker is played as a **helicopter shot**. A sweep hit firmly is a **paddle**, with no backswing, and a flick hit firmly is a **glance** that stops early.
- No two strokes are quite alike: elbows, pace and the height of the finish vary a little from ball to ball, drawn from the ball itself so a replay shows the same stroke. A hit off the middle twists the bat slightly.
- The switch hit is in the reference but not in the game. It would be a new shot with its own odds and the hands the other way round.

## Today's chase

One chase a day, set by the date on the device's own clock, so the same date gives everyone the same target, players and balls. You pick Easy, Medium or Hard, each with its own target, and get one attempt a day at one level. That attempt counts from the walk out to bat: it can be resumed after a reload, and leaving it uses it up. If an update of the game means it cannot be resumed, it may be played again. Later goes are practice, with other balls.

A match has two seeds: `seed` sets the situation, and `ballSeed`, when there is one, the balls. "Same chase again" keeps the first and draws a new second. `?seed=1&balls=2` opens a chosen pair.

The deciding ball on the result card is the one that moved the chance of winning most towards the side that won (`src/engine/decider.ts`). It is a rough estimate from runs, balls and wickets left.

## Advice, risk and luck

**Best shot** in Settings can be shown before the shot, after it (only when yours differed) or not at all. It never changes the odds. Shots that are certain wickets stay crossed out.

While the batters run, "Going for 2" shows the risk of leaving the call alone. When luck saves a run that the throw would have beaten, the throw still comes at the moment it would for a run-out, and then misses or is fumbled, so neither the camera nor the "Get back" button gives the result away.

In the last over, while sixes could still win it, there is a short build-up before each ball: about two seconds, skipped by the tap that bowls.

## Reporting a ball

**Report** (or `B`) pauses the game and flags a ball: this one or any earlier one in the match, what was wrong, and a note. The list is under Pause, on the title screen and on the result screen. Reports are kept in the browser. On claude.ai they are also copied to the page's database, collection `reports`, one document each. Anywhere else, use Copy as text.

Each report holds the match seed and every choice up to that ball, so `rerun()` in `src/engine/rerun.ts` plays the same ball again. That holds only for the engine it was made with (`device.build`); the finished ball is stored too, in case the engine has changed since. Set `status` to `fixed` on a document and the player sees it as fixed.

## Building from the board

On [the board](https://claude.ai/artifact/SBV6xcvQ3Nc1uyx4WkXxXm) (`docs/board/index.html`) everything the owner asks for has a ticket, not only features and fixes: `WORK` holds the reviews, research, design and ways of working, and what is not released yet. A ticket has a number, a type, a part of the game, who asked and who is on it. The owner sees **Build** on each backlog feature or fault. It fires a saved task in the owner's Claude account, "The Chase: build from the board", which has no schedule and wakes the Claude Code session that builds the game. The task's prompt holds the steps, from latest `main` to publishing both pages. Nobody else sees the button, and the task answers only to the owner's account.

Progress is in the board's database, `builds/<card id>`, readable and writable by the owner only: the page writes `sending`, `sent` or `unsure`, the session writes `building`, `live` or `stopped` with a `message`. The card id is its title in lower case with hyphens. A fourth value of `1` on a card in `TODO` hides the button, for work only the owner can move on. If the session or the task is replaced, change `BUILD` in the page. The page must declare `db`, with `builds` closed to everyone but the owner, and `mcp` with `fire_trigger` of Claude Code Remote.

## Config

Every tunable number is in `src/engine/config.ts`: targets, wickets, contact odds, bowling control, fielding, running, camera timing and quality settings. Players are in `src/engine/players.ts`. Run `npm run simulate` after changing either.

Useful address options: `?seed=123` replays an exact match situation, `?quality=low` starts in low quality, and `?auto=1&difficulty=hard` lets the computer bat.

## How it is built

| Folder | Job |
|---|---|
| `src/engine` | The whole match in plain TypeScript: rules, outcome engine, AI captain, bowling, setup, bots. No browser code |
| `src/render` | Three.js: stadium, characters, animation, cameras. `director.ts` performs what the engine decided |
| `src/commentary`, `src/audio`, `src/storage`, `src/ui` | Words, sound, saved data, screens |
| `src/game.ts` | Joins them |
| `src/engine/lookback.ts`, `worth.ts`, `style.ts` | Looking back on a match, the chance of winning from any position, and the player's style |
| `tools` | Scripts that built the character files, the crowd picture and the batters' arm plans |

The engine and the 3D layer share the same ball-path function, so the ball on screen goes where the engine says. After each ball `director.audit` compares the picture with the scorecard: which wicket is down, whether the ball crossed the rope, whether the batters made their ground, whether the catch was in the hands.

## Balance

10,000 matches per figure. "Sensible" is an automated player that picks good shots and farms the strike.

| | Easy | Medium | Hard |
|---|---|---|---|
| Sensible player wins | 70.9% | 54.4% | 35.3% |
| Always playing the recommended shot | 71.4% | 56.7% | 37.8% |
| Same player, ignoring the strike | 63.2% | 46.0% | 23.5% |
| Same player, always lofting | 61.3% | 46.9% | 30.7% |
| Best single-shot strategy | 43.8% (hook) | 1.3% (sweep) | 0.1% (slog sweep) |
| Random player | 0.0% | 0.0% | 0.0% |

The single-shot player defends or leaves when its shot would be absurd, which is why it survives as long as it does on Easy. The sensible player varies its choices a little.

## Assets and licences

| What | Source | Licence |
|---|---|---|
| Bodies, faces, hair, and motion capture for running, walking, idling, clapping, celebrating | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), edited and re-dressed by `tools/build_characters.py` | MIT, text in `public/assets/LICENSE-Microsoft-Rocketbox.txt` |
| Crowd | Rendered in Blender from 32 Rocketbox people by `tools/crowd_atlas.py` | MIT, as above |
| Barlow and Barlow Condensed fonts | Fontsource packages | SIL Open Font License 1.1 |
| Three.js | npm | MIT |
| Bats, pads, helmets, stumps, stadium, pitch, grass, kit designs, sponsors, sounds | Made for this game in code | Part of this project |
| Batting, bowling, fielding and umpiring movements | Hand-keyed for this game | Part of this project |

The teams, players and sponsors are invented. No real cricketer or actor was used as a model for any character here.

## Where to improve realism

People load through one layer, `src/render/assets.ts`. Replace these files in `public/assets` and the rest of the game keeps working:

1. **`clips.bin` and `characters.json`: cricket motion capture.** This is the biggest gain available. The strokes and bowling actions are hand-keyed poses in `src/render/poses.ts`, not captured from cricketers. Mixamo has free clips but needs a login, so none are included. Add clips in `tools/build_characters.py`, then play them from `SHOT_ANIMS`, `BOWL_PACE` and `BOWL_SPIN` in `poses.ts`. Keep the moment of contact and release at 0.62 s (`CONTACT_T`, `RELEASE_T`).
2. **`characters.glb` and `tex/*.webp`: better people.** Any model works if it is retargeted to the same bone names, with meshes called `body_short`, `body_long`, `head_<id>` and `hair_<id>`. Higher resolution faces and real cloth shirts would show most in replays.
3. **`tex/people.webp`: the crowd.** One sheet of 32 people in 6 poses: two ways of sitting, two moments of clapping, two of cheering. `people_s.webp` is the half-size copy used on low quality.
4. **Turf and pitch.** These are drawn in code in `src/render/stadium.ts`. Scanned grass and clay textures (Poly Haven and ambientCG have free CC0 ones) would help the close-up replays.
5. **Sound.** Everything is synthesised in `src/audio/audio.ts`. Real recordings of a crowd and a bat would be a clear step up.

## Decisions made

- Halcyon Lights always bat and Umbral Reach always bowl.
- Snicko stays up for four seconds. When there is an appeal for a catch behind it waits for the third umpire, or until you walk off, so it never gives the answer away.
- Bowlers run in at a speed that suits them, not the ball, so a slower ball does not show early. Off spin is bowled squarer and higher, leg spin more side-on with a lower arm.
- All batters are right-handed and all bowlers bowl right-arm, so the picture and the text always agree.
- A ball over head high (1.75 m at the batter) is a wide, however straight. A bouncer below that is fair.
- A fourth run is offered whenever the third is less than a 50% risk. It is usually a big gamble.
- Byes and leg byes appear in the first 45 overs but not in the chase. Wides are always one run. About one throw in every three matches goes wild and runs past the stumps: a fielder behind the line of it backs it up, or there may be another run in it. Wild throws only follow a run the batters have safely made, never a ball they stayed on. They never reach the rope.
- Beyond the rope the ball is solid against everything (`src/render/beyond.ts`): it hops over the rope, comes back off the boards, wall and sight screens, and lands among the seats.
- A run with less than a 5% chance of a run-out is shown as Safe, and is safe.
- Batters look ahead and run round the bowler or anyone stopping in their path. A fielder who is only crossing checks or hurries, so the two miss each other. The keeper runs up to the stumps as soon as the ball is hit elsewhere.
- Batters run upright and reach the bat down only for the last metre or so before the line, on every run. If the throw is close they dive full length, also when sent back. A batter beaten by yards pulls up instead of diving. The picture counts the grounded bat, not the body, as home.
- Everyone's stride is matched to how fast they are really moving, and a foot on the ground stays where it was put down until it is lifted (`plant` in `src/render/actor.ts`), so nobody glides. Someone moved further than the leg can follow takes a step. A fielder running on to the ball picks it up in stride, then turns to throw.
- While they run, the main camera follows the ball and the field map becomes a live picture of the batters. For a run out it goes side on, far enough back to show the stumps and the batter together.
- After a wicket the dismissed batter walks off and crosses with the next one. The hands of a catcher go to the height of the ball, and a stumping is done with the gloves. On a narrow screen the replays of wickets use their own cameras, so the ball stays in the picture. In a run out the wicket stays clear of the small running picture.
- A fielder with time to spare brings the ball in. A run-out throw is shown a little later than the soonest it could come, so the batter is in sight of the line. The time allowed to change the call, and its risk, come from the plan and not from what is drawn.
- On a free hit, or off the no-ball itself, the batter can only be run out. A catch does not end the ball: they can run, and the fielder throws once it is in their hands. An absurd shot is then just a poor shot. The same goes for being bowled: the ball runs off the stumps, the runs are byes unless the bat touched it, and only the far wicket can be broken. After a thin nick the keeper already has the ball, so a run is offered only off the last ball, where there is nothing to lose.
- Having chosen to stay, you can still set off until the ball is in a fielder's hands. They leave later, so the risk shown is higher.
- On a second or third run the throw is timed so the batters have crossed when the wicket falls. Any sooner and, under the laws, the other batter would be out.
- After calling a run you can change it until the fielder throws: get back to where that run began, or finish it and take no more. Completed runs count. A wicket falls on the first run that fails, so calling three never makes a dangerous single safe. The luck of the throw is drawn once when you call, so changing the call is never a free second chance.
- About one match in three has a wild throw that misses the stumps. If nobody is backing up, the game waits while you choose to stay or take one more, with the real risk shown. If a reload comes before the choice, the batters stay.
- A poor shot shows what really cost it: front foot short, head falling over, or the bottom hand too hard. The reason is the biggest part of the same sum that set the odds. If that was only the batter's lack of skill, no reason is given.
- Watch again stops at contact, with up to three marks on the head, foot and bat. The replays that play by themselves do not stop, so no ball needs an extra tap.
- If even a single would be suicidal, the batters stay put without asking.
- There is no clock on choosing a shot. The ball is held at the point of release until you pick. On a phone held sideways the shot panel appears only then, so the run-up can be seen. Running between the wickets still has a short timer.
- A match in progress is saved in the browser after every choice, as its seed and the choices so far, and rebuilt from them. A reload while choosing runs counts as no run, so it can never undo a bad call. Leaving the match drops it. If a later version of the game would rebuild it to a different score, it is dropped and the title says so.
- On a phone the off-side shots are on the left and the leg-side shots on the right, whoever is batting (all the batters are right-handed). Struck-through shots are out for certain to that ball and can still be played. None are struck through on a free hit or after a no-ball. A gold dot marks a shot the batter plays well.
- "Get back" closes at the same moment whether or not the throw will beat the batters. It used to close sooner when they were going to be out, which gave the result away.
- The recommended shot is marked in green. If it is best lofted or punched, only that shot is hit that way; every other shot follows your own switch. It uses the engine's own odds for the ball, the field, the wickets left, the rate needed and the strike. It is good advice, not a guarantee.
- A shot played over and over gets less effective, and the captain moves a fielder there.
- Leaving a match early does not count in your career record. "Highest score" is a batter's full innings, including runs made before you took over.
- The game is 30 legal balls from over 46, so bowlers' earlier overs, the scorecard and extras are generated to add up exactly.
- Superpowers are flavour only. `Player.powers` is there for later and nothing reads it.

## Known limitations

- **Frame rate is not measured on a real graphics card.** It was built and tested on a machine with software drawing only. A frame costs about 0.6 ms of script time, 200 draw calls and 390,000 triangles, which should suit 60 fps on a typical laptop, but that is an estimate. There is a low quality setting, which phones start on. Either way the picture is drawn at up to twice (low) or two and a half times (high) the CSS size, and drops only if frames come slowly and fewer pixels really help (`src/render/sharpness.ts`).
- It looks like a good sports game from the main camera, not like real footage. Up close, faces do not move, kit does not ripple, and fingers are simple.
- Strokes are hand-keyed. They read as the right shot, but lack the weight of captured movement. Every batter shares one technique.
- Feet can still slip a little when one movement hands over to another, most of all while the bat is run in.
- Phones can stop a page's sound for a call, a lock screen or speech and not give it back. The game keeps a silent player running so an iPhone treats it as something being played, starts a new sound engine if the old one sticks, and meanwhile plays the bat and ball as ready-made clips. A ball report says how the sound was doing. None of this has been tried on a real iPhone here.
- A Snicko trace shows on the left for two seconds when bat meets ball: tallest for a big hit off the middle, less for a drive along the ground, a block or a mistimed shot, smallest for an edge (`src/ui/snick.ts`). It is drawn from the strength of the contact, not from recorded sound. When there is an appeal it stays hidden, so it cannot give the review away. It replaced vibration, which newer iPhones may not allow.
- On a miss or a leave the batter steps just clear of the ball, using the body widths in `src/render/room.ts`. Run `node tools/room.cjs` after changing a batting pose. The ball can still graze a pad or a sleeve by a few centimetres.
- Synthesised sound is serviceable, not lifelike, and was checked by code, not by ear. The voice depends on your browser and system, and some have none.
- The crowd is flat pictures of modelled people. It holds up in boundary shots, but nobody in it is truly three-dimensional.
- The phone layout works in portrait but shows less detail. It was checked in an emulated window, not on a phone.
- Tested in Chromium only.
