import { generateOvers } from './bowling';
import { CONFIG } from './config';
import { HALCYON, UMBRAL } from './players';
import { Rng } from './rng';
import type { BatterInnings, BowlerFigures, Difficulty } from './types';

export interface MatchSetup {
  firstInnings: { runs: number; wickets: number };
  target: number;
  runs: number;
  wickets: number;
  extras: { wides: number; noBalls: number; byes: number; legByes: number };
  batters: BatterInnings[];
  /** Index of the set batter and the partner. */
  setBatter: number;
  partner: number;
  bowlers: BowlerFigures[];
  lastBowler: string;
}

/** Splits a total into parts that sum exactly, respecting minimums. */
function split(total: number, weights: number[], mins: number[]): number[] {
  const free = total - mins.reduce((a, b) => a + b, 0), W = weights.reduce((a, b) => a + b, 0) || 1;
  if (free < 0) throw new Error('split: minimums exceed total');
  const out = weights.map((w, i) => mins[i] + Math.floor((free * w) / W));
  let rest = total - out.reduce((a, b) => a + b, 0);
  const order = weights.map((_, i) => i).sort((a, b) => weights[b] - weights[a]);
  for (let i = 0; rest > 0; i = (i + 1) % order.length, rest--) out[order[i]]++;
  return out;
}

export function createSetup(difficulty: Difficulty, rng: Rng): MatchSetup {
  for (;;) { try { return attempt(difficulty, rng); } catch { /* unlucky split: draw again */ } }
}

function attempt(difficulty: Difficulty, rng: Rng): MatchSetup {
  const D = CONFIG.difficulty[difficulty];
  const need = rng.int(D.need[0], D.need[1]);
  const first = rng.int(278, 336), target = first + 1, runs = target - need;
  const down = 10 - D.wicketsInHand, partner = 11 - D.wicketsInHand;
  const setBatter = rng.int(2, 5);
  const extras = { wides: rng.int(4, 11), noBalls: rng.int(0, 2), byes: rng.int(0, 3), legByes: rng.int(1, 6) };
  const E = extras.wides + extras.noBalls + extras.byes + extras.legByes;

  const setRuns = rng.int(74, 118), partnerRuns = rng.int(2, 14), rest = runs - E - setRuns - partnerRuns;
  const gone = Array.from({ length: down + 1 }, (_, i) => i).filter((i) => i !== setBatter);
  const scores = split(rest, gone.map((i) => rng.range(0.15, 1.5) * (i < 6 ? 1.2 : 0.6)), gone.map(() => 0));
  if (scores.some((s) => s > setRuns + 12)) throw new Error('retry');

  const balls = 270 + extras.noBalls;
  const setBalls = Math.round(setRuns / rng.range(0.95, 1.2)), partnerBalls = partnerRuns + rng.int(0, 6);
  const goneMin = scores.map((s) => Math.max(1, Math.ceil(s / 1.7)));
  const goneBalls = split(balls - setBalls - partnerBalls, scores.map((s) => s + 4), goneMin);

  const attack = UMBRAL.players.filter((p) => p.bowl), q = Object.fromEntries(attack.map((p) => [p.id, p.bowl!.skill]));
  const { sequence, bowled } = generateOvers(attack.map((p) => p.id), q, rng);
  const used = attack.filter((p) => bowled[p.id] > 0);
  const conceded = runs - extras.byes - extras.legByes;
  const figs = split(conceded, used.map((p) => bowled[p.id] * rng.range(0.8, 1.2) * (1.5 - p.bowl!.skill * 0.6)), used.map((p) => bowled[p.id] * 2));
  const runOuts = rng.chance(0.4) ? 1 : 0;
  const wk: Record<string, number> = Object.fromEntries(used.map((p) => [p.id, 0]));
  const fielders = UMBRAL.players, howOut: string[] = [];
  gone.forEach((_, k) => {
    if (k === 1 && runOuts) { howOut.push(`run out (${rng.pick(fielders).name.split(' ')[1]})`); return; }
    const b = rng.weighted(Object.fromEntries(used.filter((p) => wk[p.id] < 4).map((p) => [p.id, bowled[p.id] * p.bowl!.skill])));
    wk[b]++;
    const bn = fielders.find((p) => p.id === b)!.name.split(' ')[1], f = rng.pick(fielders.filter((p) => p.id !== b)).name.split(' ')[1];
    howOut.push(rng.weighted({ [`c ${f} b ${bn}`]: 6, [`b ${bn}`]: 2, [`lbw b ${bn}`]: 2 }));
  });

  const batters: BatterInnings[] = HALCYON.players.map((p, i) => {
    const g = gone.indexOf(i);
    const r = i === setBatter ? setRuns : i === partner ? partnerRuns : g >= 0 ? scores[g] : 0;
    const b = i === setBatter ? setBalls : i === partner ? partnerBalls : g >= 0 ? goneBalls[g] : 0;
    const bRuns = Math.floor(r * rng.range(0.3, 0.5)), sixes = Math.floor((bRuns * rng.range(0.05, 0.35)) / 6), fours = Math.floor((bRuns - sixes * 6) / 4);
    return { playerId: p.id, runs: r, balls: b, fours: Math.max(0, fours), sixes, status: g >= 0 ? 'out' : i === setBatter || i === partner ? 'batting' : 'yet', howOut: g >= 0 ? howOut[g] : '', startRuns: r, startBalls: b };
  });
  return {
    firstInnings: { runs: first, wickets: rng.int(5, 9) }, target, runs, wickets: down, extras, batters, setBatter, partner,
    bowlers: attack.map((p) => { const k = used.indexOf(p); return { playerId: p.id, balls: bowled[p.id] * 6, runs: k >= 0 ? figs[k] : 0, wickets: wk[p.id] ?? 0 }; }),
    lastBowler: sequence[sequence.length - 1],
  };
}
