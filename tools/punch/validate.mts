/** Checks the estimates against real endings: from the same ball, play one of several picks, then follow the advice to the end. npx tsx validate.mts <rows.jsonl> <level> <tries> */
import { readFileSync } from 'node:fs';
const R = '../../src/engine/';
const { Match } = await import(R + 'match.ts'), { SensibleBot, playOut } = await import(R + 'bots.ts'), { Rng } = await import(R + 'rng.ts');
const [file, level, n] = process.argv.slice(2), K = Number(n), rows = readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((r) => r.level === level);
const T = ['straightDrive', 'onDrive', 'offDrive', 'coverDrive', 'squareCut', 'reverseSweep', 'flick', 'pull', 'hook', 'sweep'], P = (k: string) => T.some((t) => k === t + 'p'), V = (s: number[]) => s[10] / s[0];
const pick = (k: string) => { const t = T.find((t) => k.startsWith(t) && k.length === t.length + 1); return t ? { shot: t, lofted: k.endsWith('l'), ...(k.endsWith('p') ? { punch: true } : {}) } : { shot: k, lofted: false }; };
const adv = new SensibleBot({ noise: 0 }), by = new Map<number, any[]>(); for (const r of rows) by.set(r.seed, [...(by.get(r.seed) ?? []), r]);
const top = (r: any, ok: (k: string) => boolean) => Object.keys(r.A).filter(ok).sort((a, b) => V(r.A[b]) + V(r.B[b]) - V(r.A[a]) - V(r.B[a]))[0];
const end = (m: any, c: any, seed: number) => { let w = 0; for (let i = 0; i < K; i++) { const t = m.copy(new Rng((seed + i * 104729) >>> 0)); if (!t.play(c.shot, c.lofted, c.punch)) { if (t.phase === 'review') t.review(adv.review(t)); else t.run(adv.runs(t)); } if (!t.result) playOut(t, adv); w += t.result === 'win' ? 1 : t.result === 'tie' ? 0.5 : 0; } return (w / K) * 100; };
const G: Record<string, number[][]> = { 'advice is a punch': [], 'punch rated best': [], 'advice is not a punch': [] };
for (const [seed, rs] of by) {
  const m = new Match(level as any, seed), b = new SensibleBot({}, new Rng(seed + 5)), pk = new Rng(seed + 9); let j = 0;
  while (!m.result && j < rs.length) {
    m.prepare(); if (pk.chance(0.25)) { const r = rs[j++]; if (r.left !== m.ballsLeft || r.need !== m.runsNeeded) throw Error('lost'); const alt = top(r, (k) => !P(k)), pun = top(r, P), best = top(r, () => true); const s = seed * 31 + j * 7777 + Number(process.argv[5] ?? 0);
      const g = P(r.rec) ? 'advice is a punch' : 'advice is not a punch', full = P(r.rec) ? r.rec.slice(0, -1) + 'f' : r.rec; const both = (k: string) => (V(r.A[k]) + V(r.B[k])) / 2;
      if (g === 'advice is a punch') G[g].push([end(m, pick(r.rec), s + 1), end(m, pick(full), s + 2), end(m, pick(alt), s + 3), both(r.rec), both(full), both(alt)]);
      else if (j % 4 === 0) G[g].push([end(m, pick(r.rec), s + 1), end(m, pick(r.rec), s + 2), end(m, pick(alt), s + 3), both(r.rec), both(r.rec), both(alt)]);
      if (pun && P(best)) { const f = pun.slice(0, -1) + 'f'; G['punch rated best'].push([end(m, pick(pun), s + 4), end(m, pick(f), s + 5), end(m, pick(alt), s + 6), both(pun), both(f), both(alt)]); } }
    const c = b.shot(m); if (!m.play(c.shot, c.lofted, c.punch)) { if (m.phase === 'review') m.review(b.review(m)); else m.run(b.runs(m)); }
  }
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length, se = (a: number[]) => { const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1) / a.length); };
for (const g in G) { const a = G[g]; if (a.length < 2) continue; const d = (i: number, j: number) => { const x = a.map((r) => r[i] - r[j]); return `${mean(x).toFixed(2)} ±${se(x).toFixed(2)}`; }; console.log(level.padEnd(7), g.padEnd(22), `n ${a.length}x${K} | the pick minus same shot full: played out ${d(0, 1)}, estimate ${d(3, 4)} | the pick minus best non-punch: played out ${d(0, 2)}, estimate ${d(3, 5)}`); }
