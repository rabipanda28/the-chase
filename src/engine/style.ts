import type { Lookback } from './lookback';
import type { Match } from './match';
import type { Choice } from './rerun';
import { SHOTS } from './shots';
import type { ShotId } from './types';

/** How one match was batted, small enough to keep for every match. */
export interface Played {
  /** Balls that a shot was played at, and how many of those went in the air. */ balls: number; lofted: number;
  /** For each shot: times played, runs from it, times out to it. */ shots: Partial<Record<ShotId, [number, number, number]>>;
  /** Runs made in front on the off side, straight, on the leg side, and behind the wicket. */ where: [number, number, number, number];
  /** Runs that came in fours and sixes, and those that were run. */ rope: number; ran: number;
  /** Runs worth taking that were turned down, runs taken at real risk, and run outs. */ stayed: number; dared: number; runOuts: number;
  /** Filled in once the match has been looked back on. */ bold?: { offered: number; taken: number }; choices?: number;
}
const side = (s: ShotId) => { const a = SHOTS[s].angle, b = Math.abs(a); return b > 105 ? 3 : b < 25 ? 1 : a > 0 ? 0 : 2; };

export function played(m: Match, choices: Choice[]): Played {
  const p: Played = { balls: 0, lofted: 0, shots: {}, where: [0, 0, 0, 0], rope: 0, ran: 0, stayed: 0, dared: 0, runOuts: 0 };
  m.history.forEach((r, i) => {
    if (r.shot !== 'leave') {
      p.balls++; if (r.lofted) p.lofted++; const s = (p.shots[r.shot] ??= [0, 0, 0]); s[0]++; s[1] += r.batRuns; if (r.wicket && r.wicket.how !== 'run out') s[2]++; p.where[side(r.shot)] += r.batRuns;
    }
    if (r.hit?.kind === 'four' || r.hit?.kind === 'six') p.rope += r.batRuns; else p.ran += r.batRuns;
    if (choices[i]?.run === 0 && r.hit?.kind === 'fielded' && (r.options[0]?.risk ?? 1) < 0.05) p.stayed++;
    if (r.runsAttempted && r.risk >= 0.2) p.dared++; if (r.wicket?.how === 'run out') p.runOuts++;
  });
  return p;
}
export const withLook = (p: Played, l: Lookback): Played => ({ ...p, bold: l.bold, choices: Math.round(l.choices) });

export interface Style { matches: number; name: string; line: string; /** Shares of runs in a hundred: off side, straight, leg side, behind. */ where: [number, number, number, number]; facts: { title: string; text: string }[]; /** The one thing to try. */ next: string }
const S = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`, times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`), pc = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/** Every match added up and put into words. Null with nothing to go on. */
export function styleOf(all: Played[]): Style | null {
  const n = all.length, sum = (f: (p: Played) => number) => all.reduce((a, p) => a + f(p), 0), balls = sum((p) => p.balls); if (!n || !balls) return null;
  const shots: Partial<Record<ShotId, [number, number, number]>> = {}; for (const p of all) for (const [k, v] of Object.entries(p.shots) as [ShotId, [number, number, number]][]) { const s = (shots[k] ??= [0, 0, 0]); s[0] += v[0]; s[1] += v[1]; s[2] += v[2]; }
  const list = (Object.entries(shots) as [ShotId, [number, number, number]][]).map(([id, v]) => ({ id, n: v[0], runs: v[1], outs: v[2] })), name = (id: ShotId) => SHOTS[id].name.toLowerCase();
  const runs = sum((p) => p.rope + p.ran), rope = pc(sum((p) => p.rope), runs), air = pc(sum((p) => p.lofted), balls), looked = all.filter((p) => p.bold), offered = looked.reduce((a, p) => a + p.bold!.offered, 0), taken = looked.reduce((a, p) => a + p.bold!.taken, 0), bold = pc(taken, offered);
  const stayed = sum((p) => p.stayed), dared = sum((p) => p.dared), runOuts = sum((p) => p.runOuts), cost = looked.length ? -looked.reduce((a, p) => a + (p.choices ?? 0), 0) / looked.length : 0;
  // How hard they go for it, from the choices they were offered where there were enough, and otherwise from how much they hit in the air.
  const push = offered >= 4 ? bold : Math.min(100, air * 1.6), quick = dared / n >= 1.5 || runOuts / n >= 0.5, title = push >= 60 ? (quick ? 'All-out attacker' : 'Big hitter') : push >= 30 ? (quick ? 'Busy finisher' : 'Cool finisher') : quick ? 'Quick runner' : 'Careful builder';
  const line = `${push >= 60 ? 'You go for the rope when you get the chance' : push >= 30 ? 'You pick your moments to attack' : 'You keep it safe and wait'}, and ${quick ? 'you run hard between the wickets' : 'you take few risks with your running'}.`;
  const best = list.filter((s) => s.runs).sort((a, b) => b.runs - a.runs)[0], worst = list.filter((s) => s.outs >= 2).sort((a, b) => b.outs / b.n - a.outs / a.n)[0], facts: Style['facts'] = [];
  if (offered) facts.push({ title: 'Safe or bold', text: `${taken ? `Bold ${times(taken)}` : 'Never bold'} in ${S(offered, 'chance')}. ${air}% of your shots go in the air.` });
  if (best) facts.push({ title: 'Best shot', text: `The ${name(best.id)}: ${S(best.runs, 'run')} from ${S(best.n, 'ball')}.` });
  if (worst) facts.push({ title: 'What gets you out', text: `The ${name(worst.id)}: out ${times(worst.outs)} in ${S(worst.n, 'ball')}.` });
  if (runs) facts.push({ title: 'Runs', text: `${rope}% in fours and sixes, the rest run.` });
  facts.push({ title: 'Running', text: `${dared ? `Took a real risk ${times(dared)}` : 'No real risks'}, ${runOuts ? `run out ${times(runOuts)}` : 'never run out'}.${stayed ? ` Turned down ${S(stayed, 'safe run')}.` : ''}` });
  if (looked.length) facts.push({ title: 'Choices', text: cost < 3 ? 'About as good as the game’s own best shots.' : `They cost you about ${Math.round(cost)} points a match, each worth one chance in 100 of winning.` });
  const next = runOuts / n >= 0.4 ? 'Take fewer risky runs: they are costing you wickets.' : stayed / n >= 3 ? 'Take more of the safe singles you turn down.' : worst && worst.outs / worst.n > 0.2 ? `Save the ${name(worst.id)} for when you need it.` : push >= 75 && offered >= 4 ? 'Try the safe shot when you are ahead of the rate.' : offered >= 4 && push < 20 ? 'Try the bold shot when the rate climbs.' : cost >= 8 ? 'After a loss, use Go back to see which choice cost you most.' : 'Keep going: nothing stands out as a weakness.';
  const w = [0, 1, 2, 3].map((i) => sum((p) => p.where[i])), t = w.reduce((a, b) => a + b, 0);
  return { matches: n, name: title, line, where: w.map((x) => pc(x, t)) as Style['where'], facts, next };
}
