import { dilemma, recommend, SensibleBot } from './bots';
import { Match, type Fork } from './match';
import { finishCall, type Choice } from './rerun';
import { Rng } from './rng';
import { SHOTS } from './shots';
import { worth } from './worth';

/** A match looked back on. Everything is in points out of a hundred chances of winning. */
export interface Lookback {
  /** The chance when they walked out. */ start: number;
  /** What their choices did to it, against the game's own best choices. Below nothing means they cost something. */ choices: number;
  /** The rest: how the balls fell. With `start` and `choices` it makes 100 for a win and nothing for a loss. */ luck: number;
  /** The ball worth going back to. */ back: Back | null;
  /** Balls that offered a safe shot and a bold one, and how often they took the bold one. */ bold: { offered: number; taken: number };
}
export interface Back { /** Which ball, from 1. */ n: number; /** Over and ball, as 47.3. */ at: string; why: 'shot' | 'run' | 'luck'; /** What they did, and what was better. Empty when it was luck. */ did: string; better: string; /** Chance of winning after each. For luck: before the ball, and after it. */ was: number; could: number }

const bot = new SensibleBot({ noise: 0 }), TRIES = 260;
interface Pick { shot: Choice['shot']; lofted: boolean }
const alike = (a: Pick, b: Pick) => a.shot === b.shot && (SHOTS[a.shot].loft !== 'toggle' || a.lofted === b.lofted);
const named = (c: Pick) => `${SHOTS[c.shot].name.toLowerCase()}${SHOTS[c.shot].loft === 'toggle' && c.lofted ? ', lofted' : ''}`;
const ran = (n: number) => (n ? `run ${n}` : 'stay');

/** The chance of winning after this shot, on average over many tries of it, running sensibly. */
function shotWorth(m: Match, c: Pick, tries: number, seed: number): number {
  let sum = 0;
  for (let i = 0; i < tries; i++) { const t = m.copy(new Rng(seed + i * 104729)); if (!t.play(c.shot, c.lofted)) { if (t.phase === 'review') t.review(bot.review(t)); else t.run(bot.runs(t)); } sum += worth(t); }
  return (sum / tries) * 100;
}
function runWorth(m: Match, c: Choice, tries: number, seed: number): number {
  let sum = 0; for (let i = 0; i < tries; i++) { const t = m.copy(new Rng(seed + i * 104729)); finishCall(t, c); sum += worth(t); } return (sum / tries) * 100;
}

/**
 * Plays the match again and weighs each choice against the game's own. Reviews are left to luck: only the third umpire knew.
 * It yields after every small piece of work, so that it can be spread over many frames.
 */
export function* lookBack(from: Match, choices: Choice[]): Generator<void, Lookback> {
  const m = new Match(from.difficulty, from.seed, from.ballSeed, from.rules, from.forks), start = worth(m) * 100;
  const balls: { n: number; at: string; shot: number; run: number; before: number; after: number; marked: boolean; pos: Match; live: Match | null; c: Choice; best: Pick; runs: number }[] = [], bold = { offered: 0, taken: 0 };
  for (const c of choices) {
    if (m.result) break; const before = worth(m) * 100; m.prepare(); const pos = m.copy(new Rng(1)), best = recommend(m), at = `${45 + Math.floor(m.balls / 6)}.${m.ballInOver + 1}`, seed = 1000 + m.history.length * 7717;
    const two = dilemma(m), marked = alike(c, best) || (!!two && (alike(c, two.safe) || alike(c, two.bold))); if (two) { bold.offered++; if (alike(c, two.bold)) bold.taken++; } yield;
    let shot = 0, run = 0, live: Match | null = null, runs = 0;
    if (!alike(c, best)) { const a = shotWorth(pos, c, TRIES, seed); yield; shot = a - shotWorth(pos, best, TRIES, seed); yield; }
    if (!m.play(c.shot, c.lofted)) {
      if (m.phase === 'review') m.review(!!c.review);
      else { live = m.copy(new Rng(1)); runs = bot.runs(m); if (runs !== (c.run ?? 0) || c.change || c.late !== undefined) { run = runWorth(live, c, TRIES, seed) - runWorth(live, { ...c, run: runs, late: undefined, change: undefined }, TRIES, seed); yield; } finishCall(m, c); }
    }
    balls.push({ n: m.history.length, at, shot, run, before, after: worth(m) * 100, marked, pos, live, c, best, runs });
  }
  const end = worth(m) * 100, sum = balls.reduce((a, b) => a + b.shot + b.run, 0); let back: Back | null = null;
  // The dearest few are weighed again with fresh luck, so that the one named did not just come out badly the first time. A shot the game itself marked is never blamed.
  const blamed = balls.flatMap((b) => [{ b, why: 'shot' as const, cost: b.marked ? 0 : -b.shot }, { b, why: 'run' as const, cost: -b.run }]).filter((x) => x.cost > 2.5).sort((a, b) => b.cost - a.cost).slice(0, 3);
  for (const { b, why } of blamed) {
    const seed = 900001 + b.n * 7717, k = TRIES * 3; let was: number, could: number;
    if (why === 'shot') { was = shotWorth(b.pos, b.c, k, seed); yield; could = shotWorth(b.pos, b.best, k, seed); } else { was = runWorth(b.live!, b.c, k, seed); yield; could = runWorth(b.live!, { ...b.c, run: b.runs, late: undefined, change: undefined }, k, seed); } yield;
    if (could - was >= 4 && (!back || could - was > back.could - back.was)) back = { n: b.n, at: b.at, why, did: why === 'shot' ? named(b.c) : b.c.change?.to === 'back' ? 'turn back' : ran(b.c.change ? b.c.change.k : b.c.run ?? 0), better: why === 'shot' ? named(b.best) : ran(b.runs), was, could };
  }
  if (!back && m.result !== 'win' && balls.length) { const b = balls.reduce((a, x) => (x.after - x.before < a.after - a.before ? x : a)); back = { n: b.n, at: b.at, why: 'luck', did: '', better: '', was: b.before, could: b.after }; }
  return { start, choices: sum, luck: end - start - sum, back, bold };
}

/** The choices and new luck that take a match back to just before ball n. */
export function goBackTo(m: Match, choices: Choice[], n: number, seed: number): { choices: Choice[]; forks: Fork[] } {
  return { choices: choices.slice(0, n - 1), forks: [...m.forks.filter((f) => f.after < n - 1), { after: n - 1, seed }] };
}
