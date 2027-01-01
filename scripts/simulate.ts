import { playOut, RandomBot, SensibleBot, type Bot } from '../src/engine/bots';
import { Match } from '../src/engine/match';
import { Rng } from '../src/engine/rng';
import { SHOT_IDS } from '../src/engine/shots';
import type { Difficulty } from '../src/engine/types';

const N = Number(process.argv[2] ?? 10000), quick = process.argv.includes('--quick');
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
const levels = (['easy', 'medium', 'hard'] as Difficulty[]).filter((d) => !only || d === only);
interface Row { win: number; tie: number; allOut: number; runs: number; wkts: number; four: number; six: number; dot: number; out: Record<string, number> }

function run(d: Difficulty, n: number, make: (seed: number) => Bot): Row {
  const r: Row = { win: 0, tie: 0, allOut: 0, runs: 0, wkts: 0, four: 0, six: 0, dot: 0, out: {} };
  let balls = 0;
  for (let i = 0; i < n; i++) {
    const m = playOut(new Match(d, i * 7919 + 13), make(i));
    if (m.result === 'win') r.win++;
    if (m.result === 'tie') r.tie++;
    if (m.wickets === 10) r.allOut++;
    r.runs += m.runs - m.setup.runs; r.wkts += m.wickets - m.setup.wickets;
    for (const h of m.history) { balls++; if (h.batRuns === 4) r.four++; if (h.batRuns === 6) r.six++; if (!h.batRuns && !h.extras) r.dot++; if (h.wicket) r.out[h.wicket.how] = (r.out[h.wicket.how] ?? 0) + 1; }
  }
  r.four /= balls; r.six /= balls; r.dot /= balls; r.runs /= n; r.wkts /= n;
  return r;
}
const pc = (x: number, n = 1) => ((x / n) * 100).toFixed(1).padStart(5) + '%';
const say = (s: string) => console.log(s);

for (const d of levels) {
  const s = run(d, N, (i) => new SensibleBot({}, new Rng(i + 1)));
  const rec = run(d, N, (i) => new SensibleBot({ noise: 0 }, new Rng(i + 1)));
  const noFarm = run(d, N, (i) => new SensibleBot({ farm: false }, new Rng(i + 1)));
  const noPunch = run(d, N, (i) => new SensibleBot({ noPunch: true }, new Rng(i + 1)));
  const allPunch = run(d, N, (i) => new SensibleBot({ allPunch: true }, new Rng(i + 1)));
  const loft = run(d, N, (i) => new SensibleBot({ alwaysLoft: true }, new Rng(i + 1)));
  const rnd = run(d, N, (i) => new RandomBot(new Rng(i + 1)));
  say(`\n${d.toUpperCase()}`);
  say(`  sensible      win ${pc(s.win, N)}  tie ${pc(s.tie, N)}  all out ${pc(s.allOut, N)}  runs ${s.runs.toFixed(1)}  wkts ${s.wkts.toFixed(2)}  4s ${pc(s.four)}  6s ${pc(s.six)}  dots ${pc(s.dot)}`);
  say(`  recommended   win ${pc(rec.win, N)}`);
  say(`  no farming    win ${pc(noFarm.win, N)}`);
  say(`  never punch   win ${pc(noPunch.win, N)}`);
  say(`  always punch  win ${pc(allPunch.win, N)}`);
  say(`  always loft   win ${pc(loft.win, N)}`);
  say(`  random        win ${pc(rnd.win, N)}  runs ${rnd.runs.toFixed(1)}  wkts ${rnd.wkts.toFixed(2)}`);
  const t = Object.values(s.out).reduce((a, b) => a + b, 0);
  say(`  dismissals    ${Object.entries(s.out).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${((v / t) * 100).toFixed(0)}%`).join(', ')}`);
  if (!quick) {
    const n = Math.max(1000, N / 5);
    const each = SHOT_IDS.filter((x) => x !== 'leave').flatMap((only) => [false, true].map((l) => ({ only, l, w: run(d, n, (i) => new SensibleBot({ only, alwaysLoft: l }, new Rng(i + 1))).win / n }))).sort((a, b) => b.w - a.w);
    say(`  one shot only best: ${each.slice(0, 3).map((e) => `${e.l ? 'lofted ' : ''}${e.only} ${(e.w * 100).toFixed(1)}%`).join(', ')}`);
  }
}
