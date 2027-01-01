import type { Match } from './match';
import type { Difficulty } from './types';
import { BALLS } from './worth.data';

/** Where the set batter is: facing, at the other end, or gone. */
export type Set = 0 | 1 | 2;
export const PHASES = 5, RATES = 7;
/** How late it is, and how steep. Close to the end the exact number needed matters, so it is used as it is. */
export const phase = (left: number) => (left === 1 ? 0 : left <= 3 ? 1 : left <= 6 ? 2 : left <= 12 ? 3 : 4);
export const steep = (left: number, need: number) => { if (left === 1) return Math.min(7, need) - 1; const r = need / left; return r < 0.5 ? 0 : r < 1 ? 1 : r < 1.5 ? 2 : r < 2 ? 3 : r < 2.7 ? 4 : r < 4 ? 5 : 6; };
export const cellOf = (left: number, need: number, wickets: number, set: Set) => (((phase(left) * RATES + steep(left, need)) * 4 + wickets - 1) * 3 + set);
/** What one ball can bring, as one number: runs, whether it counts, a wicket, and where the set batter then is before any change of ends for the over. */
export const codeOf = (runs: number, legal: boolean, wicket: boolean, set: Set) => runs + 9 * (Number(legal) + 2 * (Number(wicket) + 2 * set));
export const setOf = (m: Match): Set => (m.striker === m.setup.setBatter ? 0 : m.nonStriker === m.setup.setBatter ? 1 : 2);

const LIFT: Record<Difficulty, number> = { easy: 0.22, medium: 0.24, hard: 0.2 };
const NEED = 90, tables: Partial<Record<Difficulty, Float32Array>> = {}, at = (b: number, n: number, w: number, s: number) => ((b * (NEED + 1) + n) * 5 + w) * 3 + s;
/** Works back from the last ball: the chance from every position, given how often each kind of ball happened in computer-played matches. */
function table(d: Difficulty): Float32Array {
  const t = new Float32Array(31 * (NEED + 1) * 15), cells = BALLS[d];
  for (let b = 0; b <= 30; b++) for (let n = 0; n <= NEED; n++) for (let w = 0; w <= 4; w++) for (let s = 0; s < 3; s++) {
    let v = 0;
    if (!n) v = 1; else if (!b || !w) v = n === 1 ? 0.5 : 0;
    else {
      const c = cells[cellOf(b, n, w, s as Set)]; let sum = 0;
      for (let i = 0; i < c.length; i += 2) {
        const k = c[i], p = c[i + 1], legal = Math.floor(k / 9) % 2, out = Math.floor(k / 18) % 2; let to = Math.floor(k / 36);
        if (legal && (b - 1) % 6 === 0 && to < 2) to = 1 - to;
        v += p * t[at(b - legal, Math.max(0, n - (k % 9)), w - out, to)]; sum += p;
      }
      v /= sum;
    }
    t[at(b, n, w, s)] = v;
  }
  return t;
}
/** The chance of winning from here, 0 to 1, for someone who bats sensibly. A tie counts as half. */
export function worth(m: Match): number {
  if (m.result) return m.result === 'win' ? 1 : m.result === 'tie' ? 0.5 : 0;
  const v = (tables[m.difficulty] ??= table(m.difficulty))[at(m.ballsLeft, Math.min(NEED, m.runsNeeded), Math.min(4, m.wicketsInHand), setOf(m))];
  // Checked against 4,000 matches a level, the early chances came out a little low (on Hard, 5,000).
  const z = LIFT[m.difficulty] * Math.min(1, Math.max(0, (m.ballsLeft - 4) / 10)); return v <= 0 || v >= 1 ? v : 1 / (1 + (1 / v - 1) * Math.exp(-z));
}
