import type { Match } from './match';
import type { BallRecord } from './types';

/** Rough chance of getting the runs from here: what the balls left are worth with these wickets in hand, against what is needed. */
function chance(need: number, balls: number, wickets: number): number {
  if (need <= 0) return 1; if (!balls || !wickets) return need === 1 ? 0.5 : 0;
  const mean = 1.5 * balls * Math.min(1, 0.55 + 0.12 * wickets), z = (mean - need + 0.5) / (1.8 * Math.sqrt(balls)); return 1 / (1 + Math.exp(-1.7 * z));
}
/** The ball that did most to bring about the result: the biggest swing towards the side that won, or either way in a tie. */
export function deciding(m: Match): BallRecord | null {
  const towards = m.result === 'win' ? 1 : m.result === 'loss' ? -1 : 0; let best: BallRecord | null = null, most = -Infinity;
  let was = chance(m.target - m.setup.runs, m.totalBalls, 10 - m.setup.wickets);
  for (const r of m.history) { const s = r.scoreAfter, now = chance(m.target - s.runs, m.totalBalls - s.balls, 10 - s.wickets), swing = towards ? (now - was) * towards : Math.abs(now - was); if (swing >= most) { most = swing; best = r; } was = now; }
  return best;
}
