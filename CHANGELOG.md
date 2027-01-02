# Changelog

In the form of [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), with [Semantic Versioning](https://semver.org/). Versions below 1.0.0 are the beta. Made by `tools/changelog.cjs`: do not edit it by hand.

## [0.39.0] - 2027-01-02

Batting rebuilt from real positions

### Added

- Helicopter shot. A lofted straight drive, on drive or flick to a fast yorker now finishes with the bat whirling over the head.
- Paddle and glance. A sweep hit firmly is a paddle with no backswing. A flick hit firmly is a glance.
- Every stroke redrawn. Stance, lift, contact and finish of every shot now follow the reference of real batting positions. Results and odds are the same. Ticket 48.

### Fixed

- Taller stance. The batter waits with the knees less bent. Ticket 46.
- Bat and back leg. The bat no longer passes through the back leg on yorkers. Ticket 34.
- Sliding feet. Planted feet stay where they land. The back foot used to slide up to 34 cm.
- Wrists. The strain on the wrists is down by about a fifth.
- No two strokes alike. Small differences from ball to ball, and the bat twists on a hit off the middle.

## [0.38.2] - 2027-01-02

Real wrists, in every shot

### Fixed

- The grip. Both hands now hold the bat the way a real batter does. The top hand had been on back to front, which is why the wrists kept looking wrong.
- Wrists in every shot. Every stroke, leave, duck and sway was planned again within what a real wrist can do. The front elbow is high in the drives.
- Lofted on drive and lofted straight drive. The two reported balls were played again and checked from the side, the front and the normal camera.
- Ramp. The bat is laid under the ball in front of the pad, with the hands together.
- Stance. The bat leans back a little, just off the ground, so the wrists are straight while waiting.

## [0.38.1] - 2027-01-02

Natural drives again, and better leaving

### Fixed

- Flick and drives look natural again. The change that kept the bat out of the back leg made the elbows and feet look odd, so it has been taken out.
- Standing up to a wide bouncer. The batter stays tall and lets a wide one go, instead of sinking under it.
- Up again after ducking. After a duck or a leave the batter comes back up.
- Duck, sway and collar. Arms are less bent in a duck, the knees sink less in a sway, and the gap at the collar is gone.
- Finish of the lofted pull. The batter stays forward over the ball.
- Wrist on the lofted straight drive. The lower wrist no longer twists, and the top one twists less.

## [0.38.0] - 2027-01-02

Slower if you like, simpler shot buttons and batting fixes

### Added

- Slow the game down. A new slider in Settings slows everything on the pitch by up to 30 per cent. Results and odds are the same.
- Off side left, leg side right. The shot buttons have a colour for each side, and on an upright phone they sit in three blocks: off, straight and defence, leg.
- Reporter's name on the board. Tickets made from a report show who sent it, to the owner only.

### Fixed

- Top hand as the bat goes up. It no longer turns most of the way round the handle.
- Bat and back leg. Far fewer yorkers and drives have the bat passing through the back leg.
- Crouch after the pull. The batter stays forward over the ball after pulling along the ground.
- Arm on a leave. Leaving or ducking, the front elbow stays down and the shoulder holds together.
- Yorkers on the ball tracker. A ball that hits the pad before bouncing shows as not pitched, and cannot be ruled as pitching outside leg.

## [0.37.1] - 2027-01-02

Clear field map and a straighter tracker

### Fixed

- Field names off the small map. Position names no longer print on the corner field map. The dots show where the fielders are.
- Ball appeared to turn off the pad. On the ball tracker, a yorker now runs straight from the pad to the stumps.

## [0.37.0] - 2027-01-02

Report the wrists

### Added

- Wrists looked wrong, on the report form. One tap on the report form flags a ball where the hands or wrists looked wrong.

## [0.36.3] - 2027-01-02

Arms and wrists

### Fixed

- Arms reach out on the sweeps. At contact the arms were cramped. Now they reach for the ball on the sweep, slog sweep and, a little less, the reverse sweep.
- Face clear after straight and on drives. The front arm no longer crosses into the helmet after the ball.
- Wrists that look human. On the back-foot drive, lofted off and cover drives and flicks, the wrists no longer twist further than a real one can, apart from a few awkward balls.

## [0.36.2] - 2027-01-02

A clearer field view

### Fixed

- No fielder names on the field. Asked for by a tester. The fielders and the corner map stay. The map has names on a laptop, dots on a phone

## [0.36.1] - 2027-01-02

A proper grip on the bat

### Fixed

- A proper grip on the bat. The handle sits in the closed hand, not at the fingertips, and the gloves cover the fingers

## [0.36.0] - 2027-01-02

Import testers' reports, and the reverse sweep to a wide ball

### Added

- Import reports. A button on the board brings in new reports from your sheet and marks them Closed there

### Fixed

- Reverse sweep to a wide ball. Reported by a tester. The arms no longer come up in front of the face

## [0.35.1] - 2027-01-02

Smaller laptop buttons, bat and pad kept apart, and a proper duck

### Fixed

- Buttons on a laptop. Two short rows in place of half the screen, so the whole pitch shows. Phones are unchanged
- Bat through the front pad. On drives, flicks and reverse sweeps the front leg makes room for the bat
- Leaving a bouncer. The batter ducks, sways or drops the hands, whichever the ball needs
- Coach round 3. Blocks off the back foot go across to a wide ball, and sweeps swing more smoothly

## [0.35.0] - 2027-01-02

Testers' reports arrive by themselves

### Added

- Testers' reports arrive by themselves. The game has its own web page now, rabipanda28.github.io/the-chase. Anyone can play without a Claude account, and reports go straight to your form

## [0.34.0] - 2027-01-02

Reports go straight onto the board

### Added

- Reports go straight onto the board. Report a ball and the ticket is there. Friends on the public link get a ready-written message, one tap to send
- See who reported it. The player's name, and how many matches they have played and won
- The board opens inside the game. From the list of reported balls

## [0.33.0] - 2027-01-02

Back-foot drive and punch

### Added

- Back-foot drive. A new shot, for a ball back of a length near off stump: up on the toes, high elbow, along the ground through the off side.
- Back-foot punch. The same shot with the switch on Punch: the bat stops and the ball goes into the gap.

## [0.32.0] - 2027-01-02

A firmer punch you can see

### Added

- Firmer punch. Quicker off the bat and steered further, so cuts, flicks, pulls and sweeps bring far more twos. It still gets you out less than half as often as hitting full.
- You can see it. An arrow on the shot, the gap on the field map, and the switch shows how the marked shot will be hit.

### Fixed

- A punch no longer looks like the full shot. The bat stops after the ball on every stroke, the pull, hook, flick and sweeps too.

## [0.31.0] - 2027-01-02

New front page, behind the stumps

### Added

- New front page. You stand behind the batter as the bowler runs in, and four real shots play one after another behind the menu. The loading page shows the same view, so one runs into the other. On a slow phone, or with reduced motion on, the picture holds still.

### Fixed

- Loading page shows a baseball. The ball is now a cricket ball: red, with one straight seam. The tab icon had the same fault.

## [0.30.0] - 2027-01-02

Pick your level in today's chase

### Added

- Today's chase at any level. Easy, Medium or Hard, each with its own target. Still one attempt a day.
- Proper version numbers. The game is in beta, so versions are 0.something until it is finished. This is v0.30.0.

### Fixed

- Block to a bouncer. The bat stays upright and no longer brushes the shirt.
- Pull to a full, wide ball. The arms reach for it, so the head and body stay much steadier.

## [0.29.2] - 2027-01-02

Blocks and the pull (was Update 49)

### Fixed

- Front-foot block. A ball that bounces up is blocked standing tall, with the bat angled down.
- High block. The hands go up and stay up, with no jerk.
- Pull. The front arm is long, no longer tucked in.

## [0.29.1] - 2027-01-02

The coach's fixes (was Update 48)

### Fixed

- Eyes on the ball. The keeper and catchers now watch the ball into their hands.
- Pull and cut. Head stays still, and the bat swings down when the shot is kept down.
- High block. Hands go up and the bat hangs down, no longer flat beside the face.
- Close throws. Underarm from a few steps away.
- Hard-hit balls. A fielder who is set goes down on one knee behind the ball.
- Drives. Head over the line of the ball.
- Off-spinner. Back foot no longer points across the body.
- Reverse sweep. The back leg is no longer crammed into the front leg.
- Diving for the crease. The pads face the ground, not the sky.
- Overthrows. Fielders look at the ball they are picking up.

## [0.29.0] - 2027-01-01

Overthrows, mistakes you can see, freeze the shot (was Update 47)

### Added

- Keep it down or take it on. The pull, hook, flick and both sweeps roll over and finish low along the ground, and finish high when lofted.
- Mistakes you can see. A poor shot shows its real reason in the body: front foot short, head falling over, or the bottom hand too hard. The line after the ball says the same.
- Overthrows and backing up. Now and then a wild throw runs past the stumps and you choose: stay, or one more. A captain with someone backing up saves it.
- Freeze the shot. Watch again stops at contact with up to three marks: head, foot and bat. Tap to play on.

### Fixed

- Who faces next. The run buttons named the wrong batter on a no-ball at the end of an over.
- A dive that stopped short. A fielder who had gone round a batter could dive 60 cm from the ball.
- No-ball commentary. It could name the batter who had just been run out.

## [0.28.0] - 2027-01-01

Feet, arms, head and stance (was Update 46)

### Added

- Back and across. On the pull, hook, cut and back-foot block the back foot is down before the bat meets the ball. The block is played tall, on the toes.
- Arms through the ball. The cut and pull are hit with long arms. On ground drives the front elbow is up in front.
- Eyes on the ball. The head follows the ball from the hand to the bat, and stays much stiller on the pull.
- To the pitch of the ball. The stride is longer to a fuller ball, and the front foot lands beside its line.
- Stance and first step. Feet level, bat resting on the ground, and the step and backlift finish together.

### Fixed

- The bat went through the body. On the sweep the bat now goes over the front knee. The same is fixed or much reduced in the other shots.
- Fielder slide looked odd. A fielder now slides on the hip and comes round to throw while sliding.
- Straight drive for six looked wrong. The front boot was on the line of the ball. It now lands beside it.
- Reverse sweep looked wrong. The back knee stays down through the shot, in place of a floating split.

## [0.27.0] - 2027-01-01

Read the bounce, punch, the off drive (was Update 45)

### Added

- Read the bounce. Pull a ball at the waist or chest, hook one at the head. The two buttons show the height, and both shots get harder as the bowler gets quicker.
- Punch, full or lofted. The Lofted switch has a third setting: a short, checked stroke into a gap. Safer and slower, for ones and twos.
- The off drive. A fourth drive, towards mid-off, for a full ball on or just outside off stump.

### Fixed

- Win chance on Hard. The chance shown after a match was about five points too high at the start on Hard. It is right again.

## [0.26.0] - 2027-01-01

See the length (was Update 44)

### Added

- The ball from the side. The ball card now shows the pitch from the side: where the ball bounced and how high it reached the stumps.
- Which length the shot wanted. After a shot to the wrong length, the same picture marks in gold where that shot belongs.

## [0.25.0] - 2027-01-01

Reports that travel by text (was Update 43)

### Added

- Copied reports carry everything. The delivery, score, result, update number, camera view, phone software and graphics chip, as well as the shot and the choices.

### Fixed

- No dead end when copying is blocked. The text now appears on the screen, to select or photograph.

## [0.24.0] - 2027-01-01

Start-up faults that could stop Android (was Update 42)

### Added

- The loading page says what went wrong. With the update number and the phone's software, so a screenshot is enough to go on.

### Fixed

- Could stick on the sunset page. If a phone refused the lettering files, the game never started and gave no message. The lettering now comes with the page, and the game starts without it if it has to.
- Black ground on some graphics chips. Some phones cannot draw in the way the game asked. The game now checks first and draws in a simpler way on those.
- Plain people and empty stands. If the pictures are refused, a second copy is used, as for the players.

## [0.23.2] - 2027-01-01

Restart no longer sticks (was Update 41)

### Fixed

- Match started stuck after Restart. Restarting while a ball was in play left the old ball running inside the new match, which froze it. The old ball is now cleared away first.

## [0.23.1] - 2027-01-01

Feet to leg, and Restart (was Update 40)

### Fixed

- On drive for six looked wrong. To a ball down the leg side the feet stayed on off stump and the hips sagged out over nothing. Both feet now step across. The same fault is fixed in the other drives, the flick, the forward defence, the pull and the hook.
- Restart from the pause menu. Restart takes you back to the start of the same chase, with different balls. It asks first. Today’s chase has no restart, as it is one attempt.

## [0.23.0] - 2027-01-01

A new front page (was Update 39)

### Added

- Release number. The foot of the front page shows which update you are on.

### Fixed

- The landing page looked plain. A sunset poster with the players out in front, palms, our stadium under lights and a big glowing logo. Loading and the front page share it.

## [0.22.0] - 2027-01-01

A full round-arm action (was Update 38)

### Added

- Slingy bowlers. Sable bowls with a low, slingy arm and Reedholm is halfway to it. Only the look changes, not how the ball behaves.

### Fixed

- Bowling arm not going right round. The arm now starts high by the head and goes round in one straight sweep, with the body leaning away from it at release.
- Shoulder looked detached. The sleeve no longer twists to a point when the arm is back. Fixed for fielders throwing too.
- The other arm looked odd. The front arm reaches high, tucks into the ribs and swings out behind.

## [0.21.1] - 2026-12-31

Pads that fit (was Update 37)

### Fixed

- Pad flap inside the thigh. The pads are remade as one solid, ribbed shape. The flap above the knee stands in front of the thigh and gives a little as the leg bends. The keeper has them too.

## [0.21.0] - 2026-12-31

Go back, and your playing style (was Update 36)

### Added

- Go back. After a match the card shows what your choices did and what luck did. After a loss you can go back to the ball that mattered most, with new luck. The real result stands.
- Your playing style. A summary under Career: how bold you are, where you score, what gets you out and what to try next.
- A career that lasts. Your record is copied to a private place with the game, so it comes back even if the phone clears its storage. Only Reset career erases it.

### Fixed

- No more blame for a marked shot. The game no longer criticises a shot it had marked green or orange.

## [0.20.3] - 2026-12-31

Opens on shaky connections (was Update 35)

### Fixed

- A friend could not open the shared game. The players' files are now asked for again if they do not arrive, with a second way to load them, and a Try again button if all else fails.

## [0.20.2] - 2026-12-31

Smoother bowlers and keepers (was Update 34)

### Fixed

- Bowler too fast off their own bowling. The bowler now runs from the follow-through straight after the ball, with no stop and sudden sprint.
- Keeper too fast. The keeper sets off a little sooner and no longer sprints faster than a person can.
- Throws, high catches and the bat. Throws bend past runners and umpires in nearly every case, a catch on the rope is taken overhead with a jump, and the bat no longer dips into the pitch in a forward defence.

## [0.20.1] - 2026-12-31

A proper stride to the drives (was Update 33)

### Fixed

- Feet stuck at the crease on cover drives. The front foot now strides out to the ball, with the head over a bent front knee. Same for the other drives and the forward defence.

## [0.20.0] - 2026-12-31

Snicko you can read, and two strokes (was Update 32)

### Added

- Snicko stays up twice as long. And small spikes are taller.

### Fixed

- Snicko did not show on a review. 45.4, late cut. It is now gold, taller, and held for about five seconds. Walk off and you still see it.
- Cover drive looked wrong. 45.3, cover drive. The batter leans over a low ball instead of squatting for it.
- Bat went through the body. 46.4, reverse sweep. It now goes round the front of the chest.

## [0.19.0] - 2026-12-31

A better bowling action (was Update 31)

### Added

- Bowlers run right through the crease. A leap, a planted foot, a long stride. They used to stop dead at the line.
- A full swing of the arm. Straight, high, and fastest as the ball is let go. Then down across the body.
- Bowlers you can tell apart. Quicker men run in faster. The off spinner is squarer, the leg spinner more side-on with a lower arm.

### Fixed

- Ball stays in the fingers until it is let go
- Nothing drawn over the bowler at release. The path now starts in front of the hand.
- Settings does not close with Done. Fixed in an earlier update. You confirmed it works on your phone.
- Bat and ball sounds not coming through. Closed at your word: Snicko does the job.

## [0.18.0] - 2026-12-31

Safe or bold, smaller tiles, seven reports (was Update 30)

### Added

- A safe shot or a bold one. Green for safe, orange for bold, when the ball gives a real choice.
- Smaller tiles on the phone. More of the pitch in view.
- Reviews unfold. The path grows to the pitch, the pad and the stumps, a line at a time.
- See what the captain changed. Moved fielders slide and glow on the map.
- Fewer words after each ball
- Your week on the title page. Career counts daily wins and days won in a row.

### Fixed

- Square cut in the air was not full blooded. 45.2, 46.2 and 47.5
- Reverse sweep looked wrong. 46.2
- Straight drive looked wrong. 45.6
- Allow running 4. 49.3. Offered when a third is on. Usually a big gamble.
- Was that not too high?. 49.2. It was below head high, so fair. Over head high is now a wide.
- Ball hung in the air after a review

## [0.17.0] - 2026-12-31

Snicko and four reports (was Update 29)

### Added

- Snicko on screen when bat meets ball. A taller spike for a cleaner, harder hit. Replaces vibration. Hidden when there is an appeal.

### Fixed

- Edge went through the stumps. 46.3, flick
- Ball went through the batter. 46.6, leave. They now step clear of a ball they leave or miss.
- Cover drive looked like a flick. 47.5, cover drive
- Fielder touched the rope. 48.3, pull. They now gather inside it. The rules had it as stopped, so it was always a 2.

## [0.16.0] - 2026-12-31

Vibration on contact (was Update 28)

### Added

- The phone shakes when bat meets ball. Harder for a clean, big hit. Lighter for a block, a mistimed shot or an edge. Newer iPhones may not allow it.

## [0.15.0] - 2026-12-31

Settings page (was Update 27)

### Added

- Settings redrawn. Switches and clear choices, Done always in view, and Back to the match when you are playing.

### Fixed

- Menu buttons act as the finger lifts. And the sound can no longer hold a button up.
- A second tap no longer presses the page underneath

## [0.14.0] - 2026-12-31

New loading page (was Update 26)

### Added

- A proper loading page. A picture from the game, and a ball that runs to the rope as it loads.

## [0.13.0] - 2026-12-31

Bat and ball sounds, second try (was Update 25)

### Added

- Sound in ball reports. A Sound button, and each report says whether the sound was working.

### Fixed

- Sound recovers when the phone switches it off

## [0.12.3] - 2026-12-31

Five faults and a wide cover drive (was Update 24)

### Fixed

- Set off after choosing Stay. Until the ball is in a fielder's hands. Leaving late costs more risk.
- Run when bowled on a free hit. They count as byes. After a thin nick the keeper has the ball, so a run is offered only off the last ball.
- Quicker throws on twos and threes. About a second sooner. The batters must cross first, or the wrong one would be out.
- Batters no longer run through the bowler
- Feet stay put when they land. Slips are about a third of what they were.
- Cover drive looked wrong. 45.1, a very wide ball. The front foot now goes to the ball.

## [0.12.2] - 2026-12-31

Bat and ball sounds (was Update 23)

### Fixed

- No bat and ball sounds. 46.5, late cut. Louder and sharper, and no longer muted by an iPhone's silent switch. Not yet heard on a real phone.

## [0.12.1] - 2026-12-31

Stance, drives and varied throws (was Update 22)

### Fixed

- Stance looked odd, one leg hiding the other. 46.1, flick
- Every throw was inch perfect. 45.2, flick. Throws now bounce in or drift wide, and 30% of run-outs are direct hits.
- Flick looked wrong. 46.4, flick
- Lofted cover drive looked wrong. 47.3, cover drive
- Lofted cover drive looked wrong again. 45.5, cover drive
- Fielder or throw looked wrong. 45.6, hook. No note was left. The fielder froze on crossed legs after throwing, so that was fixed.
- Body looked detached in the straight drive. 49.2, straight drive

## [0.12.0] - 2026-12-31

Free-hit running and one more run (was Update 21)

### Added

- Go for one more run while running

### Fixed

- The run question no longer gives the result away
- Could not run when caught on a free hit. 46.4, straight drive
- Commentary was robotic and repetitive. 48.4, hook
- Pull looked like a penknife, not a bat. 48.5, pull
- Pull looked wrong. 46.6, pull

## [0.11.0] - 2026-12-31

Umpire errors and reviews (was Update 20)

### Added

- Umpires make mistakes, and you can review

## [0.10.1] - 2026-12-31

Sharper picture on phones (was Update 19)

### Fixed

- Screen was very blurry. 45.1, pull

## [0.10.0] - 2026-12-31

Bowler confidence (was Update 18)

### Added

- Bowlers gain and lose confidence

## [0.9.0] - 2026-12-31

Release 4 (was Update 17)

### Added

- Three taps to the first ball, with tips as you play
- Fielders who dive, slide and just miss

### Fixed

- Batters' arms and wrists no longer come apart

## [0.8.0] - 2026-12-31

Release 3 (was Update 16)

### Added

- Shot advice before, afterwards or off
- See the risk of running on
- Near misses: throws that just miss or are fumbled
- A last over that builds

## [0.7.0] - 2026-12-31

Release 2 (was Update 15)

### Added

- Shorter replays, Watch again and one-tap Bowl
- Winners celebrate, then a short result card
- Today's chase and Same chase again

### Fixed

- Dive for the line came too late. 45.3, flick

## [0.6.0] - 2026-12-31

Release 1 (was Update 14)

### Added

- Pick up where you left off
- Bigger shot buttons, on the side the ball goes
- Short How to play page

### Fixed

- Keeper and Get back faults
- Batter's body looked odd in the square cut. 46.6, square cut
- Batter looked weird in the square cut. 45.5, square cut

## [0.5.7] - 2026-12-31

Review round 5: whole matches (was Update 13)

### Fixed

- 11 faults over full matches. Among them: Lofted carrying over to other shots, and wrong words on the result card.

## [0.5.6] - 2026-12-30

Review round 4: fielders, feet, camera (was Update 12)

### Fixed

- 9 faults with feet, fielders and cameras. Among them: skating feet, and a run-up you could not see with the phone sideways.

## [0.5.5] - 2026-12-30

Review round 3: wickets and replays (was Update 11)

### Fixed

- 11 wicket, catch and replay faults. Among them: nicks with no ball in the replay, and bails flying off on their own.

## [0.5.4] - 2026-12-30

Review round 2: running and run outs (was Update 10)

### Fixed

- 7 running faults. Among them: the batter missing from the run-out picture, and Get back throwing them sideways.

## [0.5.3] - 2026-12-30

Review round 1: general play (was Update 9)

### Fixed

- 11 faults from the beta tester. Among them: a dangerous single shown as safe, the ball leaving the picture on a phone, and players snapping round.

## [0.5.2] - 2026-12-30

Fielders run on their feet (was Update 8)

### Fixed

- Fielder glided along the ground. 45.6, cover drive

## [0.5.1] - 2026-12-30

Bat slide and dive (was Update 7)

### Fixed

- Batters did not slide the bat in and were run out. 45.1, straight drive
- Hands looked broken in the ramp. 45.2, ramp
- Ball hung in the air in a catch celebration. 45.5, pull
- Same celebration fault on a flick. 45.6, flick
- Bat slides only for the last metre or so

## [0.5.0] - 2026-12-30

Solid boundary, new crowd, running view (was Update 6)

### Added

- More realistic crowd
- Camera follows the ball, with a small picture of the runners

### Fixed

- Ball went through the boundary rope. 45.1, late cut
- Batter ran through the bowler. 46.1, late cut
- Run out given wrongly. 47.2, flick

## [0.4.0] - 2026-12-30

Report a ball (was Update 5)

### Added

- Report a ball from inside the game

## [0.3.0] - 2026-12-30

Call off a run (was Update 4)

### Added

- Get back: cancel a run part-way
- Slimmer display, more of the game showing

### Fixed

- Hands and shots reworked to look more human

## [0.2.0] - 2026-12-30

No shot timer, best shot highlighted (was Update 3)

### Added

- Best shot highlighted

### Fixed

- Shot timing and the shot clock removed

## [0.1.1] - 2026-12-30

Overlapping text fixed (was Update 2)

### Fixed

- Text no longer overlaps on a phone

## [0.1.0] - 2026-12-30

First playable game (was Update 1)

### Added

- The last five overs of a 50-over chase in 3D. 15 shots, fielders, running, replays and commentary.
