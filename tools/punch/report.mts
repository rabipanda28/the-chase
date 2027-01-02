import { readFileSync } from 'node:fs';
const rows = process.argv.slice(2).flatMap((f) => readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l)));
const noWay = (k: string) => !/[flp]$/.test(k) || ['leave', 'ramp', 'slogSweep'].includes(k); // names ending in those letters
const TOG = ['straightDrive', 'onDrive', 'offDrive', 'coverDrive', 'squareCut', 'reverseSweep', 'flick', 'pull', 'hook', 'sweep'];
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1), se = (a: number[]) => { const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / Math.max(1, a.length - 1) / (a.length || 1)); };
const f = (x: number, d = 1) => x.toFixed(d), V = (s: number[]) => s[10] / s[0];
const live = rows.filter((r) => !r.wide), way = (k: string) => (TOG.some((t) => k === t + 'p') ? 'punch' : TOG.some((t) => k === t + 'l') ? 'loft' : TOG.some((t) => k === t + 'f') ? 'full' : 'other');
console.log(rows.length, 'balls;', live.length, 'not wides; tries', rows.reduce((a, r) => a + [r.st1, r.A, r.B].flatMap((o: any) => Object.values(o)).reduce((x: number, y: any) => x + y[0], 0), 0));
/** Averages over sensible shots to a ball, each ball weighing the same. */
function table(name: string, rs: any[], shotsOf: (r: any) => string[], src: (r: any) => any) {
  const out: Record<string, number[][]> = { f: [], l: [], p: [] };
  for (const r of rs) { const ss = shotsOf(r); if (!ss.length) continue; for (const w of 'flp') { const t = new Array(11).fill(0); for (const s of ss) src(r)[s + w].forEach((v: number, i: number) => { if (i < 11) t[i] += v; }); out[w].push(t.map((v, i) => (i ? v / t[0] : t[0]))); } }
  const n = out.f.length; if (!n) return; console.log(`\n${name}  (balls ${n})`);
  for (const w of 'flp') { const o = out[w], c = (i: number, k = 100) => f(mean(o.map((x) => x[i])) * k).padStart(5), d = o.map((x, i) => x[10] - out.f[i][10]), dl = o.map((x, i) => x[10] - out.l[i][10]); console.log(`  ${{ f: 'full ', l: 'loft ', p: 'punch' }[w]} runs/100 ${c(1)}  dot ${c(2)}  1s ${c(3)}  2s ${c(4)}  3s ${c(5)}  4s ${c(6)}  6s ${c(7)}  out ${c(8)}  run out ${c(9)}  win% vs full ${f(mean(d), 2)} ±${f(se(d), 2)} vs loft ${f(mean(dl), 2)} ±${f(se(dl), 2)}`); }
}
const sens = (r: any) => TOG.filter((t) => r.tier[t] === 'sensible');
const one = (r: any) => { const c = sens(r).sort((a, b) => r.fit[b] - r.fit[a]); return c.slice(0, 1); }; // the best-fitting shot for the ball
const normal = live.filter((r) => !r.free);
console.log('\n=== SAME SHOT, SAME BALL: the best-fitting shot, 120 tries a way a ball');
table('all', normal, one, (r) => r.st1);
for (const l of ['easy', 'medium', 'hard']) table(l, normal.filter((r) => r.level === l), one, (r) => r.st1);
for (const l of ['yorker', 'fullToss', 'full', 'good', 'back', 'short']) table(l, normal.filter((r) => r.len === l), one, (r) => r.st1);
for (const l of ['spread', 'attack', 'squeeze', 'defend']) table('field ' + l, normal.filter((r) => r.field === l), one, (r) => r.st1);
const rate = (r: any) => r.need / r.left; const needs: [string, (r: any) => boolean][] = [['need < 1 a ball', (r) => rate(r) < 1], ['need 1 to 1.5', (r) => rate(r) >= 1 && rate(r) < 1.5], ['need 1.5 to 2', (r) => rate(r) >= 1.5 && rate(r) < 2], ['need 2+', (r) => rate(r) >= 2]];
for (const [n, p] of needs) table(n, normal.filter(p), one, (r) => r.st1);
table('set batter', normal.filter((r) => r.set), one, (r) => r.st1); table('tailender', normal.filter((r) => !r.set), one, (r) => r.st1);
table('free hits', live.filter((r) => r.free), one, (r) => r.st1);
for (const t of TOG) table(t + ' where it suits', normal.filter((r) => r.tier[t] === 'sensible'), () => [t], (r) => r.st1);

console.log('\n=== WHEN IS IT THE BEST? chosen on 400 tries, measured on another 400 (so luck is not counted as skill)');
function best(name: string, rs: any[]) {
  const pick = (r: any, ok: (k: string) => boolean) => Object.keys(r.A).filter(ok).sort((a, b) => V(r.A[b]) - V(r.A[a]))[0];
  let isP = 0, recP = 0, sig = 0, big = 0, shotP = 0, shotN = 0, both = 0; const gain: number[] = [], gainIf: number[] = [], adv: number[] = [], lossRec: number[] = [], recPf: number[] = [], recPalt: number[] = [], recPgen: number[] = [];
  for (const r of rs) {
    const b = pick(r, () => true), q = pick(r, (k) => way(k) !== 'punch'), g = way(b) === 'punch' ? V(r.B[b]) - V(r.B[q]) : 0; gain.push(g);
    if (way(b) === 'punch') { isP++; gainIf.push(g); const sd = (k: string) => { const s = r.B[k], m = V(s); return (s[11] / s[0] - m * m) / s[0]; }; if (g > 2 * Math.sqrt(sd(b) + sd(q))) sig++; if (g >= 1) big++; if (way(r.rec) === 'punch') both++; }
    if (way(r.rec) === 'punch') { recP++; const base = r.rec.slice(0, -1); recPf.push(V(r.B[r.rec]) - V(r.B[base + 'f'])); recPalt.push(V(r.B[r.rec]) - V(r.B[q])); }
    lossRec.push(V(r.B[b]) - V(r.B[r.rec]));
    const base = TOG.find((t) => r.rec === t + 'f' || r.rec === t + 'l' || r.rec === t + 'p'); if (base) { shotN++; if (way(pick(r, (k) => k.slice(0, -1) === base)) === 'punch') shotP++; }
  }
  const n = rs.length, pc = (x: number, d = n) => `${f(x / d * 100)}%`;
  console.log(`${name.padEnd(18)} n ${n} | advice says punch ${pc(recP)} | punch truly the best of everything ${pc(isP)} (clearly, 2 se: ${pc(sig)}; by 1 point or more: ${pc(big)}) | advice agrees on ${both}/${isP} | best way for the advised shot ${pc(shotP, shotN)} of ${shotN} | gain when best ${f(mean(gainIf), 2)} ±${f(se(gainIf), 2)} | gain over all balls ${f(mean(gain), 3)} ±${f(se(gain), 3)} | when advised: over same shot full ${f(mean(recPf), 2)} ±${f(se(recPf), 2)}, over best non-punch ${f(mean(recPalt), 2)} ±${f(se(recPalt), 2)} | advice gives away ${f(mean(lossRec), 2)} ±${f(se(lossRec), 2)}`);
}
best('all', rows); for (const l of ['easy', 'medium', 'hard']) best(l, rows.filter((r) => r.level === l));
for (const l of ['yorker', 'fullToss', 'full', 'good', 'back', 'short']) best(l, rows.filter((r) => r.len === l)); for (const l of ['spread', 'attack', 'squeeze', 'defend']) best('field ' + l, rows.filter((r) => r.field === l));
for (const [n, p] of needs) best(n, rows.filter(p)); best('need <= 1, 6 left', rows.filter((r) => r.left <= 6 && rate(r) <= 1)); best('pace', rows.filter((r) => r.kind === 'pace')); best('spin', rows.filter((r) => r.kind === 'spin')); best('set', rows.filter((r) => r.set)); best('tailender', rows.filter((r) => !r.set)); best('safe/bold offered', rows.filter((r) => r.safe)); best('last of over', rows.filter((r) => r.inOver <= 2)); best('early in over', rows.filter((r) => r.inOver > 2));
console.log('\nSafe choice is a punch:', rows.filter((r) => r.safe && way(r.safe) === 'punch').length, 'of', rows.filter((r) => r.safe).length, 'safe/bold balls; Bold is ever a punch:', rows.some((r) => r.bold && way(r.bold) === 'punch'));
const shown = rows.filter((r) => way(r.safe || r.rec) === 'punch'); console.log('Marked shot on screen (safe, or best) is a punch:', f(shown.length / rows.length * 100), '%');
const cnt: Record<string, number> = {}; rows.forEach((r) => { const k = r.safe || r.rec; cnt[k] = (cnt[k] ?? 0) + 1; }); console.log('Marked:', Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
