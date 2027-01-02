import { CONFIG } from './config';
import type { ShotOutcome } from './outcome';
import type { Rng } from './rng';
import type { Appeal, Delivery, ShotId, Zone } from './types';

const HALF = 0.1143, BALL = 0.036, HIGH = 0.711;

/** Where the ball pitched, where it met the pad and where it was going. The same numbers draw the ball, so the tracking always agrees with the picture. */
/** `onFull` lets a ball that meets the pad before it bounces count as not having pitched. Matches from before rules 10 do not. */
export function track(d: Delivery, shot: ShotId, onFull = true): { pitch: Zone; impact: Zone; wickets: Zone; verdict: Appeal['truth'] } {
  const toss = d.length === 'fullToss', p = toss ? d.x : d.x - d.move * Math.min(1, d.pitchM / 6), at = toss ? d.x : p + (d.x - p) * Math.max(0, 1 - 1.4 / d.pitchM), ax = Math.abs(d.x);
  const pitch: Zone = toss || (onFull && d.pitchM < 1.4) ? 'full' : p < -HALF ? 'outside leg' : p > HALF ? 'outside off' : 'in line';
  // Struck outside off stump is not out, as long as a shot was played.
  const impact: Zone = at > HALF + BALL / 2 ? 'outside off' : at > HALF - BALL / 2 ? 'umpire’s call' : 'in line';
  const wickets: Zone = ax > HALF + BALL ? (d.x < 0 ? 'missing leg' : 'missing off') : d.height > HIGH + BALL ? 'going over' : ax > HALF || d.height > HIGH ? 'umpire’s call' : 'hitting';
  const off = impact === 'outside off' && shot !== 'leave';
  const verdict = pitch === 'outside leg' || off || (wickets !== 'hitting' && wickets !== 'umpire’s call') ? 'not out' : (impact === 'umpire’s call' && shot !== 'leave') || wickets === 'umpire’s call' ? 'umpire’s call' : 'out';
  return { pitch, impact, wickets, verdict };
}

/** Was there an appeal the umpire had to think about, and what did they say? Null for a ball nobody could argue with. */
export function appealFor(o: ShotOutcome, d: Delivery, shot: ShotId, safe: boolean, rng: Rng, onFull = true): Appeal | null {
  if (safe || o.reprieve || o.hit) return null; const U = CONFIG.umpire;
  const how = o.out?.how, missed = o.contact === 'miss' && !o.out && !d.wide, t = track(d, shot, onFull);
  const low = Math.abs(d.x) <= HALF + BALL && d.height < 0.95, legSide = d.x < 0 && d.x > -0.3 && d.height < 0.75;
  if (how === 'lbw' || (missed && (d.hitsStumps || ((low || legSide) && rng.chance(U.padShare))))) {
    const chance = t.verdict === 'out' ? U.lbw.out : t.verdict === 'umpire’s call' ? U.lbw.call : U.lbw.notOut, given = rng.chance(how ? chance : chance * U.lbw.doubt);
    const knows = rng.chance(U.partnerRight), yes = t.verdict === 'umpire’s call' ? rng.chance(0.5) : (t.verdict === 'not out') === knows;
    return { how: 'lbw', given, truth: t.verdict, pitch: t.pitch, impact: t.impact, wickets: t.wickets, edge: false, says: yes ? 'not out' : 'out', by: null, out: given };
  }
  const nick = how === 'caught behind'; if (!nick && !(missed && d.x > 0.1 && d.x < 0.5 && d.height < 1.25)) return null;
  const given = rng.chance(nick ? U.behind.nick : U.behind.missed); if (!nick && !given) return null;
  return { how: 'caught behind', given, truth: nick ? 'out' : 'not out', pitch: t.pitch, impact: t.impact, wickets: t.wickets, edge: nick, says: nick === rng.chance(U.batterRight) ? 'out' : 'not out', by: null, out: given };
}

/** Does the fielding captain ask for a review of a not out? They see more of it than the umpire, but not everything. */
export const captainReviews = (a: Appeal, rng: Rng) => rng.chance(a.truth === 'out' ? CONFIG.umpire.captain.out : a.truth === 'not out' ? CONFIG.umpire.captain.notOut : CONFIG.umpire.captain.call);

/** Settles it. On umpire's call the first decision stands and the review is kept. */
export function decide(a: Appeal, by: 'batting' | 'bowling' | null): Appeal { return { ...a, by, out: by && a.truth !== 'umpire’s call' ? a.truth === 'out' : a.given }; }
export const reviewLost = (a: Appeal) => !!a.by && a.out === a.given && a.truth !== 'umpire’s call';

/** What the tracking showed, in a few words. */
export function finding(a: Appeal): string {
  if (a.how === 'caught behind') return a.edge ? 'there was an edge' : 'it missed the bat';
  if (a.truth === 'out') return 'it was hitting the stumps';
  if (a.truth === 'umpire’s call') return 'umpire’s call';
  return a.pitch === 'outside leg' ? 'it pitched outside leg stump' : a.wickets === 'missing leg' || a.wickets === 'missing off' || a.wickets === 'going over' ? `it was ${a.wickets === 'going over' ? 'going over the top' : `${a.wickets} stump`}` : 'it hit them outside off stump';
}
export function story(a: Appeal, left: number): string {
  const f = finding(a);
  if (!a.by) return a.given && a.truth === 'not out' ? `. The umpire got it wrong: ${f}${left ? '. A review would have saved it' : ', and there was no review left'}` : !a.given && a.truth === 'out' ? `. The umpire got it wrong: ${f}` : '';
  if (a.out !== a.given) return `. Overturned on review: ${f}`;
  return a.truth === 'umpire’s call' ? `. Reviewed: umpire’s call, so it stays ${a.given ? 'out' : 'not out'}` : `. Review lost: ${f}`;
}
