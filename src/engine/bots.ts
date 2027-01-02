import type { Match } from './match';
import { CONFIG } from './config';
import { contactScore, coverage, gapNear, playShot, skillAgainst } from './outcome';
import { ALL_PLAYERS } from './players';
import { Rng, sigmoid } from './rng';
import { classify, hasWays, isLofted, samePick, SHOT_IDS, SHOTS, type Pick } from './shots';
import type { ShotId } from './types';

export interface Bot {
  shot(m: Match): Pick;
  runs(m: Match): number;
  /** Given out: ask for a review? */
  review?(m: Match): boolean;
}

/** Every way of playing a shot. */
export const waysOf = (shot: ShotId): Pick[] => (SHOTS[shot].loft === 'ground' ? [{ shot, lofted: false }, { shot, lofted: false, punch: true }] : hasWays(shot) ? [{ shot, lofted: false }, { shot, lofted: true }, { shot, lofted: false, punch: true }] : [{ shot, lofted: false }]);

/** Rough value of a shot: chance of clean contact, how open the area is, and what a wicket costs. */
function value(m: Match, { shot: id, lofted: loft, punch }: Pick, outCost: number, swap: number): number {
  const d = m.delivery, cls = classify(id, d), safe = m.freeHit || d.noBall;
  if (cls.tier === 'wrong') return safe ? 0 : -99;
  if (id === 'leave') return d.wide ? 1.6 : 0;
  const lofted = isLofted(id, loft), s = SHOTS[id], st = m.player(m.striker);
  const p = sigmoid(contactScore({ striker: st, strikerBalls: m.batters[m.striker].balls, isSetBatter: m.striker === m.setup.setBatter, bowler: m.bowler.bowl!, field: m.field, players: (x) => ALL_PLAYERS[x], delivery: d, shot: id, lofted, punch, soft: m.soft, difficulty: m.difficulty, repeats: m.repeatsOf(id), recentLofts: m.recentLofts, requiredRate: m.requiredRate, freeHit: m.freeHit }, cls, lofted));
  const angle = s.angle + d.x * 12, inner = coverage(m.field, angle, false), deep = coverage(m.field, angle, true), gap = punch ? coverage(m.field, gapNear(m.field, angle, m.soft ? CONFIG.batting.softPunch.place : CONFIG.batting.punchPlace), false) : 0;
  let runs: number, out: number;
  if (s.bat === 'defence') { runs = 0.08; out = (1 - p) * 0.12; }
  else if (punch) { runs = p * (1.2 - 0.9 * gap) * s.power + 0.1; out = (1 - p) * 0.1; }
  else if (lofted) { const pw = s.power * (0.68 + 0.42 * st.bat.power); runs = p * (4.0 * pw - 1.6 * deep) + 0.25; out = (1 - p) * 0.42 + p * 0.22 * deep; }
  else { runs = p * (2.5 - 1.7 * inner - 0.7 * deep) * s.power + 0.15; out = (1 - p) * 0.2; }
  // How much we want an odd number of runs, times the rough chance of getting it.
  runs += swap * p * (lofted ? 0.12 : s.bat === 'defence' ? 0.15 : punch ? 0.7 * (1 - 0.7 * gap) : 0.6 * (1 - 0.8 * inner));
  return runs - (safe ? 0 : out * outCost);
}

/** Worth, in runs, of who will be facing next. Bigger when they will face several balls. */
function strikeValue(m: Match, runs: number): number {
  const sk = (i: number) => m.player(i).bat.pace + m.player(i).bat.spin + (i === m.setup.setBatter ? 0.3 : 0);
  const facing = m.facesNext(runs), other = facing === m.striker ? m.nonStriker : m.striker;
  const k = m.ballsLeftInOver === 1 ? 6 : m.ballsLeftInOver - 1;
  return (sk(facing) - sk(other)) * 0.3 * Math.min(k, 2.4);
}

/** Plays the right shot for the ball, looks for gaps, takes risks when the rate demands it and farms the strike. */
export class SensibleBot implements Bot {
  constructor(private o: { farm?: boolean; only?: ShotId; alwaysLoft?: boolean; /** Never punches, or only ever punches where it can. */ noPunch?: boolean; allPunch?: boolean; noise?: number } = {}, private rng = new Rng(1)) {}
  shot(m: Match) {
    const perBall = m.runsNeeded / m.ballsLeft, weak = skillAgainst(m.player(m.striker), m.delivery.kind) < 0.7;
    // A wicket costs more when few are left, and less when the rate is climbing.
    let cost = 9 / Math.max(0.7, perBall) / Math.sqrt(Math.max(1, m.wicketsInHand - 1)) * 0.95;
    if (!weak) cost *= 10;
    if (this.o.only) {
      const cls = classify(this.o.only, m.delivery);
      if (m.delivery.wide) return { shot: 'leave' as ShotId, lofted: false };
      return cls.tier === 'wrong' ? { shot: m.delivery.hitsStumps ? 'forwardDefence' as ShotId : 'leave' as ShotId, lofted: false } : { shot: this.o.only, lofted: !!this.o.alwaysLoft };
    }
    const swap = this.o.farm ?? true ? strikeValue(m, 1) - strikeValue(m, 0) : 0;
    let best: Pick = { shot: 'forwardDefence', lofted: false }, bv = -1e9;
    for (const id of SHOT_IDS) for (const c of this.o.alwaysLoft && hasWays(id) ? [{ shot: id, lofted: true }] : waysOf(id)) {
      if (this.o.noPunch && c.punch) continue; const v = value(m, c, cost, swap) + this.rng.gauss(this.o.noise ?? 0.35);
      if (v > bv) { bv = v; best = c; }
    }
    return this.o.allPunch && hasWays(best.shot) ? { ...best, lofted: false, punch: true } : best;
  }
  /** Believes what they are told, and has nothing to lose with the last pair in or the last balls coming. */
  review(m: Match) { return m.appeal!.says === 'not out' || m.wicketsInHand === 1 || m.ballsLeft <= 2; }
  runs(m: Match) {
    const opts = m.options, farm = this.o.farm ?? true, need = m.runsNeeded, perBall = need / m.ballsLeft;
    let best = 0, bv = -1e9;
    for (let n = 0; n <= opts.length; n++) {
      const risk = n ? opts[n - 1].risk : 0;
      let v = n * (1 - risk) - risk * (4.5 / Math.max(0.8, perBall) + 2);
      if (farm) {
        v += strikeValue(m, n);
      }
      if (n >= need && risk < 0.5) v += 20;
      if (v > bv) { bv = v; best = n; }
    }
    return best;
  }
}

const adviser = new SensibleBot({ noise: 0 });
/** The best choice for this ball, from the same odds the engine uses: contact, field, wickets left, rate needed and strike. */
export const recommend = (m: Match) => adviser.shot(m);

export class RandomBot implements Bot {
  constructor(private rng: Rng) {}
  shot() { return { shot: this.rng.pick(SHOT_IDS), lofted: this.rng.chance(0.5) }; }
  runs(m: Match) { return this.rng.int(0, m.options.length); }
}

export function playOut(m: Match, bot: Bot): Match {
  while (m.phase !== 'over') {
    m.prepare();
    const c = bot.shot(m);
    if (m.play(c.shot, c.lofted, c.punch)) continue; if (m.phase === 'review') m.review(bot.review?.(m) ?? false); else m.run(bot.runs(m), true);
  }
  return m;
}

/** A cautious batter's answer: the same odds, with a wicket priced as dear whatever the rate asks. */
function safest(m: Match): Pick {
  let best: Pick = { shot: 'forwardDefence', lofted: false }, bv = -1e9;
  for (const id of SHOT_IDS) for (const c of waysOf(id)) { const v = value(m, c, CAREFUL, 0); if (v > bv) { bv = v; best = c; } }
  return best;
}
const CAREFUL = 14, TRIES = 160;
export interface Odds { /** Four or six. */ rope: number; out: number }
/** How often this shot to this ball finds the rope or gets them out, from playing it over and over. The match's own luck is not touched. */
export function oddsOf(m: Match, { shot, lofted, punch }: Pick, tries = TRIES): Odds {
  const rng = new Rng(7919 * m.history.length + 11), st = m.player(m.striker); let rope = 0, out = 0;
  for (let i = 0; i < tries; i++) {
    const o = playShot({ striker: st, strikerBalls: m.batters[m.striker].balls, isSetBatter: m.striker === m.setup.setBatter, bowler: m.bowler.bowl!, field: m.field, players: (x) => ALL_PLAYERS[x], delivery: m.delivery, shot, lofted, punch, soft: m.soft, difficulty: m.difficulty, repeats: m.repeatsOf(shot), recentLofts: m.recentLofts, requiredRate: m.requiredRate, freeHit: m.freeHit }, rng);
    if (o.out) out++; else if (o.hit?.kind === 'four' || o.hit?.kind === 'six') rope++;
  }
  return { rope: rope / tries, out: out / tries };
}
/** A safe shot and a bold one, when this ball offers a real choice: the bold one finds the rope at least 12 times more in a hundred. Otherwise null. */
export function dilemma(m: Match, tries = TRIES): { safe: Pick; bold: Pick } | null {
  // With the last ball, or sixes needed, there is no safe way left.
  if (m.delivery.wide || m.ballsLeft === 1 || m.runsNeeded > m.ballsLeft * 4) return null;
  const safe = safest(m), all: (Pick & { v: number })[] = [];
  for (const id of SHOT_IDS) { const l = SHOTS[id].loft; if (l === 'never' || SHOTS[id].bat === 'defence' || classify(id, m.delivery).tier === 'wrong') continue; all.push({ shot: id, lofted: l === 'toggle', v: value(m, { shot: id, lofted: l === 'toggle' }, 3, 0) }); }
  const s = oddsOf(m, safe, tries); let bold: Pick | null = null, bv = -1; if (s.out > 0.2) return null; // Not safe enough to be called so.
  for (const c of all.sort((a, b) => b.v - a.v).slice(0, 3)) { if (samePick(c, safe)) continue; const o = oddsOf(m, c, tries), v = o.rope - o.out * 0.5; if (o.rope >= s.rope + 0.12 && o.out < 0.45 && o.out >= s.out && v > bv) { bv = v; bold = { shot: c.shot, lofted: c.lofted }; } }
  return bold && { safe, bold };
}
