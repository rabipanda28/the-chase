import type { BallRecord } from '../engine/types';

/**
 * Everything the commentator can say. {B} batter, {F} bowler, {Fi} fielder, {pos} where the fielder is, {K} keeper, {V} who was run out, {N} who comes in,
 * {S} who is on strike now, {where} direction, {shot}, {how}, {n} runs run, {R} "23 runs", {L} "18 balls", {r} and {l} the bare numbers, {o} runs off the over.
 */
export type Bank = readonly string[];
/** What a line may lean on. A line only says what is true of this ball, so the more particular ones carry a test. */
export interface Ctx {
  r: BallRecord; last: BallRecord | null;
  /** The fielder is a proper one, not the bowler or the keeper. */
  out: boolean; deep: boolean; pace: boolean;
  /** Balls in a row, this one included, with no run, and with a boundary. */
  dots: number; hits: number;
  /** First ball this batter has faced since arriving. */
  fresh: boolean;
}
export type Told = readonly [(c: Ctx) => boolean, Bank];

const len = (...l: string[]) => (c: Ctx) => l.includes(c.r.delivery.length), type = (...t: string[]) => (c: Ctx) => t.includes(c.r.delivery.type), shot = (...s: string[]) => (c: Ctx) => s.includes(c.r.shot);
const clean = (c: Ctx) => c.r.contact === 'middled', poor = (c: Ctx) => c.r.contact === 'mistimed' || c.r.contact === 'edge', both = (...f: ((c: Ctx) => boolean)[]) => (c: Ctx) => f.every((g) => g(c));

export const FOUR: Bank = ["Four! {B} finds the rope {where}.", "Gone! {where}, and nobody's stopping that.", "{B} picks the gap, and it's four {where}.", "Oh, that's a lovely {shot}. Four.", "Beats the field all ends up. Four, {where}.", "Shot! Don't bother chasing it.", "That's raced away. Four more to the total.", "Threaded it. There was barely a gap there, and {B} found it.", "Four! The crowd liked that one.", "{F} can only stand and watch. Four {where}.", "Placement, not power. {B} has four.", "Exactly what this chase was crying out for. Four, {where}."];
export const FOURS: Told[] = [
  [both(clean, (c) => !c.r.lofted), ["Right out of the middle! Four before anyone moved.", "Listen to that off the bat. Four, all along the ground.", "Timed to perfection. {B} hardly hit it."]],
  [(c) => c.r.lofted, ["Up and over the infield, and it's four {where}.", "In the air, but nobody's near it. Four!", "{B} takes the aerial route and gets four for it.", "Brave. Over the top, and away to the rope."]],
  [len('short', 'back'), ["Short, and {B} was waiting for it. Four!", "{F} dropped short and paid for it. Four."]],
  [len('full', 'fullToss'), ["Too full from {F}, and that's been put away.", "Overpitched, and {B} says thank you very much. Four."]],
  [type('yorker', 'wideYorker'), ["{F} went for the yorker, and {B} still found the rope. That's special."]],
  [type('slowerBall'), ["The slower ball, and {B} saw it coming. Four!"]],
  [shot('offDrive'), ["Past mid-off, and not a soul moved. Four.", "A full face of the bat, and away past mid-off for four."]],
  [shot('coverDrive'), ["Oh, you could frame that cover drive. Four."]],
  [shot('backFootDrive'), ["Up on the toes and off the back foot, through the covers. Four.", "Back foot, high elbow, and away. That's a proper shot. Four."]],
  [shot('straightDrive'), ["Straight back where it came from, only quicker. Four."]],
  [shot('squareCut'), ["Room to swing the arms, and {B} cuts it for four."]],
  [shot('pull', 'hook'), ["Swivels, and swats it away for four."]],
  [shot('sweep', 'slogSweep'), ["Down on one knee, and swept away for four."]],
  [shot('reverseSweep'), ["The reverse sweep! Cheeky, and it's four."]],
  [shot('ramp'), ["Over the keeper's head! The nerve of it. Four."]],
  [shot('lateCut'), ["So late, so soft, and so clever. Four."]],
  [shot('flick'), ["Just a flick of the wrists, and it's four."]],
  [(c) => c.hits > 1, ["Another one! {F} is getting taken apart here.", "And again! {B} isn't letting {F} settle.", "Back to back boundaries! What a time to do it."]],
  [(c) => c.fresh, ["First ball, and it's four! {B} hasn't come out here to wait around."]],
  [(c) => !!c.last && c.last.batRuns === 0 && !c.last.wicket && !c.last.extras, ["That's the answer to the dot ball. Four!", "The pressure was building, and {B} has just let it all out. Four."]],
];
export const FOUR_POOR: Bank = ["Not where {B} was aiming, but they all count. Four.", "Ugly, lucky, and worth four.", "Four, and {B} is looking anywhere but at {F}.", "Nobody will remember how it got there. Four.", "{F} did everything right there, and it's still gone for four."];
export const FOUR_POORS: Told[] = [[(c) => c.r.contact === 'edge', ["Off the edge, and it runs away for four! {F} can't believe it.", "{F} finds the edge and gets nothing for it. Cruel game, this. Four.", "Thick edge, four runs. That's how it goes some days."]]];
export const SIX_POOR: Bank = ["Didn't even get hold of it, and it's still gone all the way. Six!", "Not the cleanest, but who cares? Six!", "Is it enough? It is, just about! Six for {B}."];
export const SIX: Bank = ["Six! That's in the crowd, {where}.", "That is enormous! {B} has cleared the rope by miles.", "Up it goes... and it's not coming back. Six!", "{B} got all of that. Every last bit. Six!", "Into the stands! Somebody's taking that ball home.", "Oh, that's massive. Six more.", "{B} has absolutely smoked that. Six!", "The fielders are just spectators. Six!", "Gone! Way, way back. Six for {B}.", "You don't see many cleaner than that. Six!", "That could turn this whole chase. Six!", "{F} turns round, looks up, and doesn't like it. Six."];
export const SIXES: Told[] = [
  [type('slowerBall'), ["The slower ball, and {B} waited, and waited, and launched it. Six!"]],
  [type('yorker', 'wideYorker'), ["{F} missed the yorker by an inch and it's gone the distance. Six!"]],
  [type('bouncer'), ["{F} tried the bouncer. {B} tried the top tier. Six!"]],
  [len('short', 'back'), ["Short, and it's been sent into orbit. Six!"]],
  [len('full', 'fullToss'), ["Right in the slot, and {B} doesn't miss those. Six!"]],
  [shot('pull', 'hook'), ["Picked up off the hip and dumped in the crowd. What a {shot}!"]],
  [shot('straightDrive'), ["Straight back over {F}'s head, and it just keeps going. Six!"]],
  [shot('ramp'), ["Ramped for six! Who even thinks of that at a time like this?"]],
  [shot('slogSweep'), ["Down on one knee and into the seats. Six!"]],
  [(c) => !c.pace, ["No pace on it, so {B} put some on. Six!"]],
  [(c) => c.hits > 1, ["And another! {B} is turning this on its head.", "Not again! {F} has nowhere to hide. Six!"]],
  [(c) => c.fresh, ["First ball! Six! {B} clearly had a plan."]],
];
export const ONE: Bank = ["Just the one, {where}.", "{B} nudges it away and they trot through.", "A quiet single.", "One more. They all add up.", "{B} takes the single and gets off strike.", "Nice and calm. One run.", "Worked away {where} for one.", "Quick call, quick single.", "Easy one there.", "They pinch a single.", "One, and nobody's complaining.", "Soft hands, and a run for it."];
export const ONES: Told[] = [
  [(c) => c.out && c.deep, ["Out to {Fi} at {pos}. Only one in it.", "{Fi} is back on the rope, so it's just a single.", "Good shot, but straight to {Fi} in the deep. One."]],
  [(c) => c.out && !c.deep, ["Past {Fi} just far enough for a single.", "They take on {Fi} at {pos}, and get through for one."]],
  [poor, ["Didn't come off as {B} wanted, but they'll take one.", "Bit of a mishit. They scamper a single all the same."]],
  [type('yorker'), ["Good yorker, and {B} does well just to get a run out of it."]],
  [shot('forwardDefence', 'backFootDefence'), ["Dropped at the feet, and they're off! Cheeky single."]],
  [(c) => c.dots === 0 && !!c.last && c.last.hit?.kind === 'six', ["After the big one, a gentle single. Smart batting."]],
];
export const TWO: Bank = ["Two! They ran that hard.", "Back for the second, and they're in comfortably.", "Turn, and go again. Two runs.", "{B} wanted two from the moment it left the bat.", "Two more. You can't fault the running.", "In the gap {where}, and there's time for two.", "Great legs, those two. A couple more.", "Push, turn, sprint. Two."];
export const TWOS: Told[] = [[(c) => c.out && c.deep, ["{Fi} has to come round from {pos}, and that's all the time they need. Two.", "They test {Fi}'s arm from {pos}, and come back for two."]], [poor, ["Never middled it, but it's landed in no man's land. Two."]]];
export const THREE: Bank = ["Three! They've run themselves ragged.", "They keep going... and it's three! Terrific running.", "Three runs, and four very tired legs.", "They never stopped. Three.", "That's three. Someone fetch those two a drink."];
export const FOUR_RUN: Bank = ["Four, and they've run every one of them!", "They've come back for a fourth! You don't see that every day.", "All run four. Nobody has any breath left."];
export const STAY: Bank = ["Straight to {Fi}. No run.", "{Fi} is onto it, and they think better of it.", "Not worth the risk. They stay where they are.", "{B} has a look, and that's all.", "Tempting, but no.", "{Fi} does the job, and there's nothing in it.", "No! Wait there. Sensible call.", "They weigh it up and leave it.", "{Fi} cuts it off, and that's a run saved.", "Good fielding from {Fi}. Dot ball."];
export const STAYS: Told[] = [[(c) => c.out && c.deep && c.r.options[0]?.risk < 0.1, ["There was one there, you'd think. They've turned it down.", "Out to {Fi}, and they don't run. {B} must want the strike."]], [clean, ["Beautifully hit. Straight at {Fi}.", "Middled it, and got nothing for it. That's cricket."]]];
export const BACK: Bank = ["They set off, and turn back. No run.", "Yes! No! Get back! They're home, just.", "Sent back, with {Fi} swooping. No run.", "Half way there, and all the way back again. Nothing doing.", "A bit of a mix-up, but they both scramble back.", "They fancied it until they saw {Fi}. Back they go."];
export const BACK_ONE: Bank = ["They turn for a second, then think again. Just the one.", "One run. They wanted another and had to scurry back.", "One, and a nervous dash back to stop it there."];
export const BACK_TWO: Bank = ["They set off for a third and turn back. Two runs.", "Two. The third was never on, and back they went.", "Greedy for three, but they get back and settle for two."];
/** A very risky run that came off. */
export const LUCK: Bank = ["They got away with that one!", "That was a gamble, and it paid off.", "Heart in mouth stuff!", "I couldn't look.", "A good throw and that's a wicket.", "Don't try that too often."];
export const DOT: Bank = ["Straight to the field. No run.", "Good ball. {F} wins that one.", "Nothing doing.", "Tight from {F}. No room at all.", "No run, and {F} walks back happy.", "Can't get it away.", "{F} is giving nothing away here.", "Dot ball."];
export const DOTS: Told[] = [
  [type('yorker', 'wideYorker'), ["Yorker! What do you do with that?", "Right in the blockhole. Superb from {F}."]], [type('slowerBall'), ["Took the pace off, and {B} was through it too soon."]],
  [(c) => c.r.contact === 'good', ["Hit well enough, but there's a fielder there."]], [clean, ["Cracking shot, straight at {Fi}. No reward."]], [poor, ["{B} didn't get hold of that at all.", "Off the toe of the bat, and it dribbles to {Fi}."]],
  [(c) => c.dots === 2, ["Two dots in a row. {F} is on top here."]], [(c) => c.dots > 2, ["Another dot. That's {d} on the bounce, and you can feel it tightening."]],
];
export const DEFEND: Bank = ["Solid.", "{B} is happy to block that one.", "Dead bat. No run.", "Respect shown. That was a decent ball.", "Kept out, nothing more.", "{B} sees it off.", "Straight bat, soft hands, no trouble."];
export const DEFENDS: Told[] = [[type('yorker'), ["Yorker, and {B} digs it out! Good defending."]], [(c) => c.r.delivery.hitsStumps, ["That was hitting. {B} had to play it, and played it well."]], [(c) => c.dots > 2, ["Blocked again. They can't keep doing this for long."]]];
export const LEAVE: Bank = ["{B} lets it go.", "Left alone.", "{B} wants no part of that one.", "Through to {K}. Good leave.", "Watched all the way through to {K}.", "Nothing there to hit, so {B} doesn't."];
export const MISS: Bank = ["Swing and a miss!", "Past the edge! So close.", "Whoosh. Fresh air from {B}.", "Beaten! {F} lets {B} know about it.", "{B} threw everything at that, and hit nothing.", "How did that miss everything?", "Played at it, missed it, forget about it.", "{K} takes it, and {F} has head in hands."];
export const MISSES: Told[] = [[type('slowerBall'), ["Slower ball! {B} had finished the shot before it arrived."]], [type('yorker', 'wideYorker'), ["Under the bat! That's a cracking yorker."]], [type('bouncer'), ["Bouncer! {B} swings and it flies past."]], [(c) => !c.pace, ["Done by the spin! {B} was nowhere near it."]], [(c) => c.r.delivery.kph >= 140, ["Too quick! {kph} clicks, and {B} was late on it."]], [(c) => c.last?.contact === 'miss', ["Missed again! {F} has {B} in all sorts of trouble."]]];
export const BOWLED: Bank = ["Timber! {F} hits the stumps!", "Knocked over! {B} looks back, and wishes it wasn't true.", "Clean through {B}! {F} is off and running.", "Gone! The stumps are lit up and so is {F}.", "Missed it, and {F} didn't. Bowled!"];
export const BOWLEDS: Told[] = [[type('yorker'), ["Yorker! Stumps! Goodnight! {F} nails it, and {B} is gone."]], [type('slowerBall'), ["Fooled by the slower ball, and bowled! Brilliant from {F}."]], [(c) => !c.pace, ["Beaten by the spin, and bowled! {B} has to go."]], [(c) => c.r.lofted, ["Big swing, big miss, big problem. {B} is bowled!"]], [(c) => c.hits === 0 && !!c.last && c.last.batRuns >= 4, ["Hit for a boundary, then hits the stumps! What a comeback from {F}."]]];
export const LBW: Bank = ["Big appeal, and up goes the finger! {B} is lbw.", "That looked plumb, and it's given. {B} has to go.", "Struck in front! {F} has {B} leg before.", "Trapped! That's hitting, and that's out."];
/** What the umpire said, without saying whether it was right. */
export const GIVEN: Bank = ["Big appeal, and up goes the finger! {B} is given out, {how}.", "They all go up, and so does the finger. {B}, {how}.", "Everyone's shouting, and the umpire agrees. {B} is given, {how}.", "The finger's up! {B} is given out, {how}."];
export const TURNED: Bank = ["Big appeal for {how}! Not out, says the umpire.", "They all go up. The umpire isn't interested.", "Loud shout! Shake of the head. Not out.", "{F} is pleading, but the umpire isn't having it."];
export const SAVED_BY: Bank = ["Overturned! {B} stays.", "The big screen says not out. {B} is still in!", "Good review! The umpire has to change that one, and {B} bats on.", "Reprieve! {B} was half way out of the door."];
export const FOUND_OUT: Bank = ["They review it, and it's out! {B} has to go.", "Not out at first, but the replay says otherwise. {B} is gone.", "Well, that's a brilliant review. {B} thought that was over."];
export const NO_USE: Bank = ["The review doesn't help. {B} is out, {how}.", "Out it stays. {B} has to go.", "Worth a try, but no. {B} is on the way off."];
export const THEY_WASTE: Bank = ["Umbral Reach review it, and it stays not out.", "They go upstairs and get nothing. {B} bats on.", "That was hope more than anything. Review gone, {B} still here."];
export const CAUGHT: Bank = ["Up in the air... {Fi} is under it... taken! {B} is gone.", "Straight to {Fi}, and that's the end of {B}.", "Caught! {Fi} makes no mistake.", "{B} goes for one too many. {Fi} holds on.", "Oh no. {B} knew as soon as it left the bat. Caught.", "Safe as houses. {Fi} takes it, and {F} has the wicket.", "That's out! {F} has the big moment, thanks to {Fi}.", "{Fi} settles, waits, and swallows it. {B} has to go."];
export const CAUGHTS: Told[] = [[(c) => c.out && c.deep, ["Didn't quite have the legs! {Fi} takes it at {pos}.", "It's going... it's going... no! {Fi} has it at {pos}."]], [poor, ["Never got hold of it. {Fi} says thank you."]], [(c) => (c.r.hit?.path.apex ?? 0) > 12, ["Miles up in the air! {Fi} calls, waits, and catches."]], [type('slowerBall'), ["The slower ball does it! Up it goes, and {Fi} does the rest."]], [(c) => c.fresh, ["First ball, and gone! {B} has to turn straight round."]], [(c) => !!c.last && c.last.batRuns >= 4, ["One too many! After the last one went for {q}, this one goes to {Fi}."]], [clean, ["Hit beautifully, and hit straight to {Fi}. Cruel."]]];
export const BEHIND: Bank = ["Nicked, and taken by {K}! {B} is caught behind.", "Thin edge, and {K} does the rest. Out!", "Feathered it! {B} knows, and doesn't hang around.", "There's a noise, there's a catch, and there's a wicket. {K} takes it."];
export const STUMPED: Bank = ["Down the pitch, beaten, stumped! Lightning from {K}.", "{K} whips off the bails. {B} was miles out.", "Past the bat, and {K} does the rest. Stumped!", "Lured out, and left stranded. {B} is stumped."];
/** A throw that ran past the stumps: {n} is what the ball was worth in the end. */
export const WILD: Bank = ["Overthrow! Nobody behind it, and they take {n}.", "That throw is wild, and it costs them. {n} in all.", "{Fi} misses the stumps by a distance. They go again, and it's {n}.", "Oh, that's sloppy. An overthrow, and {n} to the total."];
export const WILD_STAY: Bank = ["A wild throw, but they stay where they are. {n}.", "Overthrow, and they think better of it. {n}."];
export const WILD_SAVED: Bank = ["Wild from {Fi}, but it is well backed up. {n}.", "Poor throw, good backing up. Just {n}."];
export const WILD_OUT: Bank = ["They go again on the overthrow, and {V} is run out! One run too many.", "Greedy! {V} is run out going for the overthrow."];
export const RUNOUT: Bank = ["Run out! {V} is short, and that's a disaster.", "What a throw from {Fi}! {V} is run out.", "They took on {Fi}, and they lost. {V} has to go.", "They'll be sick about that. {V} is run out.", "Diving... not enough! {V} is run out.", "Never a run there, and {V} pays for it."];
export const DROP: Bank = ["Dropped! {Fi} had both hands to it.", "Put down! {B} gets another go.", "Oh, {Fi}! That has to be taken.", "In... and out! {Fi} can't believe it.", "How costly will that be? {Fi} has spilled {B}.", "Down it goes! {F} is staring at {Fi}. You can guess why."];
export const DROPS: Told[] = [[(c) => c.r.batRuns > 0, ["Dropped, and they've run {n} as well! Dreadful for {F}."]]];
export const WIDE: Bank = ["Wide. That's a free run.", "Too wide, and the arms go out.", "Wide called. {F} will have to bowl it again.", "{F} loses the radar. Wide.", "Well wide. A little gift.", "Wide, and {F} isn't happy about it."];
export const NOBALL: Bank = ["No-ball! And that means a free hit.", "{F} has overstepped. Free hit coming up.", "And it's a no-ball! Free swing next up.", "No-ball. {S} can have a proper go at the next one."];
/** Caught off a free hit, and they ran. */
export const RAN: Bank = ["It doesn't count, and they run {n}.", "Not out off this ball, so they keep going and take {n}.", "No wicket for that, and they help themselves to {n}."];
export const SAVED: Bank = ["Out, says everybody except the law. {B} is safe.", "Any other ball and that's the wicket. {B} lives on.", "Doesn't count! {B} stays.", "But you can't be out like that here. {B} gets away with it."];
/** The dismissal happened, and does not count. */
export const REPRIEVE: Record<string, Bank> = {
  bowled: ["{F} hits the stumps!", "Through {B}, and the stumps are lit up!", "There go the bails!"], lbw: ["Struck in front!", "Right on the pads!"], caught: ["{Fi} takes the catch!", "Up in the air, and {Fi} holds on!", "Straight to {Fi}!"],
  'caught behind': ["Nicked, and {K} takes it!", "A thin edge, through to {K}."], stumped: ["{K} whips off the bails!"],
};
/** On the ball that ends the match there is no next one to talk about. */
export const NOBALL_END: Bank = ["It was a no-ball as well.", "{F} had overstepped, too."];
export const WIDE_END: Bank = ["Wide! {F} strays at the worst possible moment.", "Too wide, and the arms go out."];
export const WIN: Bank = ["They've done it! Halcyon Lights win, and what a chase that was.", "That's the winning run! Halcyon Lights are home.", "It's all over! Halcyon Lights have pulled it off!", "Listen to this place! Halcyon Lights win it.", "And breathe. Halcyon Lights have won."];
export const LOSS_BALLS: Bank = ["That's the last ball, and Halcyon Lights fall short.", "Out of balls. Umbral Reach have defended it."];
export const LOSS_OUT: Bank = ["That's the last wicket! Umbral Reach win it.", "All out! Umbral Reach have closed it down.", "It ends there. Nobody left to bat, and Umbral Reach have it."];
export const TIE: Bank = ["Scores level, and that's the end. It's a tie!", "Nobody wins, nobody loses. A tie! You couldn't write it."];

/* What gets said after the ball, now and then. */
export const EQ: Bank = ["{R} from {L}.", "So, {r} needed from {l}.", "{r} to get, {l} to get them in.", "It's down to {r} off {l}.", "That leaves {r} from {l}."];
export const IN: Bank = ["{N} is next. {R} from {L}.", "Out comes {N}, with {r} still needed.", "It's {N} now, and there's work to do.", "Big moment for {N}, walking out to this.", "Now then, {N}. No time to settle in."];
export const LAST_PAIR: Bank = ["Last pair. {R} from {L}. One mistake ends it.", "That's nine down. {R} needed, and nobody left in the hutch."];
export const TOP: Bank = ["{F} has {w} now.", "That's {w} for {F}. What a spell."];
export const MARK: Bank = ["And that's {m} for {B}! What an innings.", "{m} up for {B}, and the place is on its feet.", "That brings up {m} for {B}. Superb."];
export const OVER_BIG: Bank = ["{o} off the over! That's changed things.", "Huge over, {o} from it.", "{F} won't enjoy looking at that over. {o} off it."];
export const OVER_QUIET: Bank = ["Only {o} off the over. {F} will take that all day.", "Cracking over from {F}. Just {o}.", "Just {o} from it. Umbral Reach's over."];
export const OVER_NONE: Bank = ["Not one run off the over! Outstanding from {F}."];
export const OVER: Bank = ["{o} off the over.", "That's the over, {o} from it.", "{o} from {F}'s over."];
export const TIGHT: Bank = ["Hold on to your hats.", "Nobody's sitting down.", "Six balls to settle it.", "Who wants it more?", "It all comes down to this over."];
export const STEEP: Bank = ["They need a big one, and soon.", "Singles won't do it for much longer.", "The rate's up to {rate}. Somebody has to take a risk.", "It's slipping away from them, this."];
export const EASY: Bank = ["They're cruising.", "No need to panic from here.", "Halcyon Lights have this under control.", "Just don't do anything silly now."];
export const LEVEL: Bank = ["It's still anyone's game.", "This is beautifully poised.", "You wouldn't want to call it."];
export const ON_STRIKE: Bank = ["And {S} is back on strike, which is just what they wanted.", "That gets {S} down the business end."];
export const EXPOSED: Bank = ["That leaves {S} to face, though.", "So it's over to {S}."];
export const DRY: Bank = ["{d} without a run. The crowd's gone quiet.", "{d} dots in a row now. Something has to give."];
export const AFTER_HIT: Bank = ["Good reply, after the last one.", "That'll calm the nerves.", "Just what the captain wanted after that boundary."];
export const HOT: Bank = ["What do you bowl to that?", "Umbral Reach need a chat about this.", "You can feel this turning.", "This is some hitting."];
export const BIG_OVER: Bank = ["{o} off this over already.", "That's {o} from the over so far, and it isn't finished."];
export const NEWCOMER: Bank = ["{B} is off the mark.", "That'll settle the nerves for {B}."];

export const NEW_OVER: Bank = ["{F} to bowl. {style}.", "Here's {F}. {style}.", "It's {F} with the ball now.", "The captain turns to {F}.", "{F} is back at the top of the mark.", "Right, {F} next. Let's see."];
export const LAST_OVER: Bank = ["{F} again, for the last time.", "One left in {F}'s spell, and this is it.", "{F} bowls the last of the spell."];
export const FREE: Bank = ["Free hit. Only a run out can cost a wicket here.", "Free hit! {S} can swing at anything.", "Free hit. No excuse for holding back."];
export const MOOD: Record<string, Bank> = {
  under: ["{F} is feeling the pressure. The bad ball may not be far away.", "{F} doesn't look so sure now.", "Has {F} got an answer here?", "The captain's come over for a word with {F}.", "{F} is searching for it a bit."],
  rattled: ["{F} is rattled now, and struggling to land it.", "{F} has lost it a bit here. Cash in!", "{F} looks like someone who'd rather be fielding.", "There's a loose one coming from {F}. You can sense it."],
  growing: ["{F} is growing in confidence.", "{F} has a spring in the step now.", "{F} is finding a rhythm.", "Watch {F}. This is getting better and better."],
  top: ["{F} is right on top. Don't expect many loose ones.", "{F} is flying. Watch out for this.", "Everything {F} tries is working."],
};
