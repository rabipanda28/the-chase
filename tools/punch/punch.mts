/** Throwaway. npx tsx punch.ts <level> <seed0> <seconds> <out.jsonl> [nofilter overrides as JSON of CONFIG.batting]
 * Samples balls from matches played by the sensible computer player, then plays each shot and way many times from exactly that position. */
import { appendFileSync } from 'node:fs';
const R = '../../src/engine/';
const { Match } = await import(R + 'match.ts'), { SensibleBot, recommend, waysOf, dilemma } = await import(R + 'bots.ts'), { Rng } = await import(R + 'rng.ts');
const { SHOT_IDS, classify, hasWays } = await import(R + 'shots.ts'), { worth } = await import(R + 'worth.ts'), { CONFIG } = await import(R + 'config.ts');
const [level, s0, secs, out, over] = process.argv.slice(2);
if (over) Object.assign(CONFIG.batting, JSON.parse(over));
const bot = new SensibleBot({ noise: 0 }), W = ['f', 'l', 'p'];
// Sums: n, runs, dot, one, two, three, four, six, bat wicket, run out, value, value squared
function many(m: any, c: any, n: number, seed: number): number[] {
  const a = new Array(12).fill(0);
  for (let i = 0; i < n; i++) {
    const t = m.copy(new Rng((seed + i * 104729) >>> 0)); const r = t.play(c.shot, c.lofted, c.punch) ?? (t.phase === 'review' ? t.review(bot.review(t)) : t.run(bot.runs(t)));
    const v = worth(t) * 100, b = r.batRuns; a[0]++; a[1] += b; if (!r.wicket && b === 0) a[2]++; if (!r.wicket && b >= 1 && b <= 3 && r.hit?.kind === 'fielded') a[2 + b]++; if (b === 4) a[6]++; if (b === 6) a[7]++;
    if (r.wicket) a[r.wicket.how === 'run out' ? 9 : 8]++; a[10] += v; a[11] += v * v;
  }
  return a.map((x) => Math.round(x * 100) / 100);
}
const end = Date.now() + Number(secs) * 1000; let k = 0, balls = 0;
for (let g = 0; Date.now() < end; g++) {
  const seed = Number(s0) + g * 7919, m = new Match(level as any, seed), b = new SensibleBot({}, new Rng(seed + 5)), pick = new Rng(seed + 9);
  while (!m.result && Date.now() < end) {
    m.prepare(); const d = m.delivery;
    if (pick.chance(0.25)) {
      const rec = recommend(m), two = dilemma(m), s1 = 1000003 * ++k, st1: Record<string, number[]> = {}, tier: Record<string, string> = {}, fit: Record<string, number> = {}; const best: [string, number][] = [];
      for (const id of SHOT_IDS) { const cl = classify(id, d); if (cl.tier === 'wrong') continue; tier[id] = cl.tier; fit[id] = +cl.fit.toFixed(2); let top = -1; waysOf(id).forEach((c: any, i: number) => { const a = many(m, c, 120, s1 + i * 7 + id.length * 31); st1[id + (hasWays(id) ? W[i] : '')] = a; top = Math.max(top, a[10] / a[0]); }); best.push([id, top]); }
      best.sort((a, b) => b[1] - a[1]); const ids = [...new Set([...best.slice(0, 3).map((x) => x[0]), rec.shot])], A: Record<string, number[]> = {}, B: Record<string, number[]> = {};
      for (const id of ids) waysOf(id as any).forEach((c: any, i: number) => { const key = id + (hasWays(id as any) ? W[i] : ''); A[key] = many(m, c, 400, s1 + 5e6 + i * 13 + id.length * 37); B[key] = many(m, c, 400, s1 + 9e7 + i * 17 + id.length * 41); });
      const key = (c: any) => c.shot + (hasWays(c.shot) ? (c.punch ? 'p' : c.lofted ? 'l' : 'f') : '');
      appendFileSync(out, JSON.stringify({ level, seed, len: d.length, kind: d.kind, line: d.line, free: m.freeHit || d.noBall, wide: d.wide, field: m.field.mode, left: m.ballsLeft, need: m.runsNeeded, wk: m.wicketsInHand, set: m.striker === m.setup.setBatter, inOver: m.ballsLeftInOver, w: worth(m) * 100, rec: key(rec), safe: two && key(two.safe), bold: two && key(two.bold), tier, fit, st1, A, B }) + '\n'); balls++;
    }
    const c = b.shot(m); if (!m.play(c.shot, c.lofted, c.punch)) { if (m.phase === 'review') m.review(b.review(m)); else m.run(b.runs(m)); }
  }
}
console.log(level, balls, 'balls');
