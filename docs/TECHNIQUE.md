# How each shot is played: the manual against our batter

1 January 2027. The batting pages of Discovery Vitality's junior coaching manual (p. 12 to 20, 43 and 58 to 60), put in our own words, next to what our batter does.

**In short.** The front-foot block is good. The biggest gaps are off the back foot: the foot moves after the ball has been hit, and the arms are bent where they should be long. The head does not follow the ball, every drive has the same stride, and five strokes look the same along the ground and in the air.

**How it was measured.** 854 balls from computer matches on Medium, yorkers and full tosses left out, replayed through the game's own batter and read from its joints at the moment of contact. One batter was used for all of them, so sizes are for that height. Figures are the middle value of 10 to 60 balls a stroke. The back foot was also checked in three real matches. Elbows and knees: 180 degrees is straight.

## Stance, guard and backlift

| The manual | Ours | |
|---|---|---|
| Hands close together in the middle of the handle | Together, left over right | Right |
| Top hand tight, bottom hand loose | Both grip the same for every shot | Gap |
| Head upright, eyes level, in the bowler's channel | Level, and over middle stump | Right |
| Hips side-on, shoulders a little open | Side-on | Right |
| Feet parallel, shoulder width | Front foot 26 cm further to leg than the back one | Gap |
| Knees slightly bent | 108 and 112 degrees, a deep bend | Gap |
| Bat on the ground | Toe 8 cm above it | Gap |
| Leg, middle and leg, or middle guard | Everyone stands in the same place | On the form: Take guard |
| Lift towards second slip, face open to point | Towards the slips, face open | Right |
| Step finished as the bat reaches the top | The bat goes up first, the feet move after | Gap |

## Front-foot block

| The manual | Ours | |
|---|---|---|
| Big step forward | 60 cm | Right |
| Let it come, play it under the eyes | Head 2 cm from the line, ball 7 cm behind the eyes | Right |
| Full face, bat angled down | Square, 21 degrees down | Right |
| Top hand in control | Front elbow above the shoulder | Right |
| Weight over the front foot, front knee bent, back leg straight | About 60% of the way forward, 135 and 169 degrees | Right |
| Bat beside the pad, no gap | Middle of the bat 15 cm from the knee joint | Right |

## Back-foot block

| The manual | Ours | |
|---|---|---|
| Back foot back and across to cover off stump | Usually still planted at contact, then steps back and to leg | Gap |
| Up on the toes, feet together | Flat-footed, feet about 30 cm apart | Gap |
| Full face, bat angled down, top hand in control | Square, elbow high, but 51 degrees over: the hands are held at chest height, so a higher ball tips the bat back | Part |

## Drives

| The manual | Ours | |
|---|---|---|
| Front foot out to the ball | About 55 cm whatever the length | Gap |
| Front foot beside the ball | Inside the line by 16 cm (straight), 11 (on), 47 (cover) | Gap on the cover drive |
| Head over the ball | Inside the line by 9 cm (straight), 2 (on), 31 (cover) | Gap on the cover drive |
| Same body position as the block, weight forward | Yes, back leg near straight | Right |
| Top hand in control | Front elbow below the shoulder by 16 cm (straight), 27 (on) | Gap |
| Straight through the ball | Face points where the ball goes | Right |
| Hands finish high | Level with the neck along the ground, 20 cm above it lofted | Right |
| A check, or a full swing | Full swing only | On the form: Punch, full or lofted |
| Four drives | Three, no off drive | On the form: The off drive |

The bat meets every drive 66 to 72 cm in front of the crease. A full ball has pitched about 1.5 to 1.7 m beyond the front foot.

## Cut and pull

| The manual | Ours | |
|---|---|---|
| Back and across to off stump | Cut: back in time, but to leg, to make room. Pull and hook: often after contact | Gap |
| Arms fully extended | Cut 57 and 93 degrees, pull 67 and 90 (front, back) | Gap |
| Level swing, high to low | Comes down to the ball, then rises: 10 cm (cut) and 18 cm (pull) within 0.06 s | Part |
| Face slightly closed | Points up 18 degrees (cut), 3 (pull) | Gap |
| Pull: head must not move with the feet | Moves 31 cm from release to contact, 21 of them in the last 0.15 s | Gap |
| Pull: weight centred | About a third of the way from back foot to front | Part |
| Cut: head towards point | Turned well round towards the ball | Right |
| Cut: not to balls too close to off stump, or too full | Punished in the odds | Right |
| Pull: waist to chest high, not against the quick bowlers | Height and pace do not matter | On the form: Read the bounce |

The pull, hook, sweep, reverse sweep and flick have one action each, lofted or not. The cut and the drives have two.

## Everything else

- **Eyes on the ball.** Nothing turns the head towards the ball from the start of the stroke until about half a second after contact. At contact the face points about 41 degrees away from it on the pull and 30 on the cut. Eyes can make up some of that, so it matters most in replays.
- **Mistakes.** A mistimed ball is played with the same movement as a middled one. *Changed in Update 47: see below.*
- **Not in the manual:** the hook, flick, late cut, sweeps and ramp, so there is nothing to mark them against.

## The feet, in real matches

Pulls, hooks and back-foot blocks in three computer-played matches, replays left out: 16 of 26 were hit with the back foot still where it stood in the stance. It then went back 21 to 43 cm. The step back is in the drawn stroke. The rule in `plant()` in `src/render/actor.ts`, which stops feet sliding, holds the foot down until later.

Ideas that follow from this are in `docs/ideas/index.html`, under "How each shot is played".

## Since this was measured

The tables above are the batter as first measured, before any of the work that followed.

- **Update 46** closed the gaps in stance, backlift, the back foot, the arms, the head and the stride.
- **Update 47.** The pull, hook, flick and both sweeps roll over and finish low along the ground, and finish high when lofted. The face of the ground cut is 7 degrees down (it pointed 18 up). A poor shot shows what cost it: `costOf()` in `src/engine/outcome.ts` reads the biggest part of the same sum that set its chance, `src/engine/fault.ts` turns that into a movement and a few words, and `slip()` in `src/render/actor.ts` draws it. When the biggest part was only the batter's lack of skill, nothing is said.
- **Update 48.** The head goes over the line of the ball on every front-foot shot. In the pull it stays near where it was in the stance, the ball is met further in front, and the bat points more down the pitch the straighter the ball is. A pull or cut kept down finishes below where it met the ball. A high ball is blocked with the hands up and the bat hanging down.
- **Update 49.** Both blocks go to the height of the ball in good time and the bat is held there. A front-foot block to a ball that bounces up is played taller, off a shorter stride. The front arm is long in the pull.
