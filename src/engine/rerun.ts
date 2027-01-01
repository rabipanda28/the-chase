import { Match, type Fork } from './match';
import type { Returning } from './outcome';
import type { BallRecord, Difficulty, ShotId } from './types';

/** Everything the player decided on one ball. With the seed, a list of these rebuilds a match exactly. */
export interface Choice { shot: ShotId; lofted: boolean; /** Punched, along the ground. */ punch?: boolean; /** Took another on an overthrow. */ more?: boolean; run?: number; /** They stayed at first, and set off at this many seconds after contact. */ late?: number; /** Given out, and asked for a review or did not. */ review?: boolean; change?: { to: 'stop' | 'back'; k: number; u: number; from: { striker: Returning; nonStriker: Returning } } }

/** Runs as the player called it, with any change of mind on the way. */
export function finishCall(m: Match, c: Choice): BallRecord {
  if (c.late === undefined) m.call(c.run ?? 0); else { m.call(0); m.setOff(c.late); for (let n = 1; n < (c.run ?? 0); n++) m.oneMore(); }
  if (c.change) { const { to, k, u, from } = c.change; if (to === 'stop') m.stopAt(k, u); else m.sendBack(k, u, from); } const w = m.wild(); if (w && !w.saved && c.more !== undefined) m.another(c.more); return m.complete();
}

/** Plays the choices again. Returns the match just after the last one, so a reported ball can be studied. */
export function rerun(difficulty: Difficulty, seed: number, choices: Choice[], balls?: number, rules?: number, forks?: Fork[]): { match: Match; last: BallRecord | null } {
  const m = new Match(difficulty, seed, balls, rules, forks); let last: BallRecord | null = null;
  for (const c of choices) {
    if (m.result) break; m.prepare(); last = m.play(c.shot, c.lofted, c.punch);
    if (last) continue; if (m.phase === 'review') { if (c.review === undefined) break; last = m.review(c.review); continue; } if (c.run === undefined) break;
    last = finishCall(m, c);
  }
  return { match: m, last };
}

/** Rebuilds a match to carry on with. A ball left waiting for the call of runs counts as no run, and one left waiting for a review as walking off. */
export function restore(difficulty: Difficulty, seed: number, saved: Choice[], balls?: number, rules?: number, forks?: Fork[]): { match: Match; choices: Choice[] } {
  const choices = saved.map((c) => ({ ...c })), first = rerun(difficulty, seed, choices, balls, rules, forks).match; if (first.phase !== 'running' && first.phase !== 'review') return { match: first, choices };
  if (first.phase === 'review') choices[choices.length - 1].review = false; else choices[choices.length - 1].run = 0; return { match: rerun(difficulty, seed, choices, balls, rules, forks).match, choices };
}
