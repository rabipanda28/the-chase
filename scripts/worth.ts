/** Plays many matches with changed targets and writes how often each kind of ball happens, for src/engine/worth.ts. Usage: tsx scripts/worth.ts <difficulty> <matches> <out.json>, then tsx scripts/worth.ts join <easy> <medium> <hard>. */
import { readFileSync, writeFileSync } from 'node:fs';
import { SensibleBot } from '../src/engine/bots';
import { Match } from '../src/engine/match';
import { Rng } from '../src/engine/rng';
import type { Difficulty } from '../src/engine/types';
import { cellOf, codeOf, PHASES, RATES, setOf } from '../src/engine/worth';

const [what, ...rest] = process.argv.slice(2), CELLS = PHASES * RATES * 12;
if (what === 'join') {
  const all = Object.fromEntries((['easy', 'medium', 'hard'] as const).map((d, i) => [d, JSON.parse(readFileSync(rest[i], 'utf8'))]));
  writeFileSync(new URL('../src/engine/worth.data.ts', import.meta.url), `import type { Difficulty } from './types';\n/** Made by scripts/worth.ts. For each kind of position: a code for what a ball brought, then how many times in a thousand. */\nexport const BALLS: Record<Difficulty, number[][]> = ${JSON.stringify(all)};\n`);
} else {
  const seen: Record<number, number>[] = Array.from({ length: CELLS }, () => ({})), rng = new Rng(77), bot = new SensibleBot({ noise: 0 });
  for (let i = 0; i < Number(rest[0]); i++) {
    const m = new Match(what as Difficulty, 1e6 + i * 7919); (m.setup as { target: number }).target += rng.int(-22, 30);
    while (!m.result) {
      const b = m.ballsLeft, n = m.runsNeeded, w = m.wicketsInHand, c = cellOf(b, n, w, setOf(m)), was = m.runs; m.prepare(); const k = bot.shot(m);
      const r = m.play(k.shot, k.lofted, k.punch) ?? (m.phase === 'review' ? m.review(bot.review(m)) : m.run(bot.runs(m))); let s = setOf(m); if (r.endOfOver && s < 2) s = s ? 0 : 1;
      const code = codeOf(Math.min(8, m.runs - was), r.legal, !!r.wicket, s); seen[c][code] = (seen[c][code] ?? 0) + 1;
    }
  }
  // A position too rare to count is filled from the nearest one with more wickets or an easier rate.
  const total = (c: number) => Object.values(seen[c]).reduce((a, b) => a + b, 0), out: number[][] = []; let thin = 0;
  const parts = (c: number) => [Math.floor(c / 12 / RATES), Math.floor(c / 12) % RATES, Math.floor((c % 12) / 3), c % 3], far = (a: number, b: number) => { const x = parts(a), y = parts(b); return Math.abs(x[0] - y[0]) * 4 + Math.abs(x[1] - y[1]) * 2 + Math.abs(x[2] - y[2]) + (x[3] === y[3] ? 0 : 5); };
  const near = (c: number) => { let best = 0, d = 1e9; for (let x = 0; x < CELLS; x++) if (total(x) >= 40 && far(c, x) < d) { d = far(c, x); best = x; } return best; };
  for (let c = 0; c < CELLS; c++) {
    let from = c; if (total(c) < 40) { thin++; from = near(c); }
    const t = total(from); out.push(Object.entries(seen[from]).map(([k, v]) => [Number(k), Math.round((v / t) * 1000)]).filter(([, v]) => v >= 2).flat());
  }
  writeFileSync(rest[1], JSON.stringify(out)); console.log(what, 'thin cells', thin, 'of', CELLS);
}
