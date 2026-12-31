import { expect, it } from 'vitest';
import { Commentary } from '../src/commentary/commentary';
import { SensibleBot, playOut } from '../src/engine/bots';
import { Match } from '../src/engine/match';
import { rerun, type Choice } from '../src/engine/rerun';

const LV = ['easy', 'medium', 'hard'] as const;
/** The first ball of a match, as a free hit that is caught. */
function caught(seed: number, rules?: number) { const m = new Match(LV[seed % 3], seed, undefined, rules); m.freeHit = true; m.prepare(); return { m, r: m.play('straightDrive', true) }; }

it('lets them run when a free hit is caught, and scores it', () => {
  let ran = 0, out = 0, safe = 0;
  for (let s = 0; s < 1500; s++) {
    const { m } = caught(s); if (m.phase !== 'running' || m.inPlay!.reprieve !== 'caught') continue; const { runs, wickets, striker } = m, x = m.run(1); ran++;
    expect(x.reprieve).toBe('caught'); if (x.wicket) { out++; expect(x.wicket.how).toBe('run out'); expect(m.runs).toBe(runs + x.extras); expect(m.wickets).toBe(wickets + 1); } else { safe++; expect(m.runs).toBe(runs + 1 + x.extras); expect(m.wickets).toBe(wickets); if (!m.result) expect(m.striker).not.toBe(striker); }
    const line = new Commentary(() => 0.4).ball(m, x); expect(line).not.toMatch(/[{}]|undefined/); if (x.wicket) expect(line).not.toMatch(/lives on|stays|does not count/); else expect(line).toMatch(/one/i);
  }
  expect(ran).toBeGreaterThan(60); expect(safe).toBeGreaterThan(out);
});
it('gives the throw no head start: the ball is in the hands first', () => { for (let s = 0; s < 600; s++) { const { m } = caught(s), old = caught(s, 3).m.history[0]?.hit, h = m.inPlay?.hit; if (h?.held && !h.off && old) { expect(old.kind).toBe('caught'); expect(h.t).toBeGreaterThanOrEqual(old.t); expect(m.options[0].throwTime).toBeGreaterThan(h.t); } } });
it('leaves older matches as they were, and rebuilds new ones', () => {
  for (let s = 0; s < 200; s++) for (const h of playOut(new Match(LV[s % 3], s, undefined, 3), new SensibleBot()).history) expect(h.hit?.held).toBeUndefined();
  let held = 0; for (let s = 0; s < 400; s++) {
    const m = new Match(LV[s % 3], s), b = new SensibleBot(), log: Choice[] = []; while (!m.result) { m.prepare(); const c = b.shot(m), x: Choice = { shot: c.shot, lofted: c.lofted }; log.push(x); if (m.play(c.shot, c.lofted)) continue; if ((m.phase as string) === 'review') { x.review = b.review(m); m.review(x.review); } else { x.run = b.runs(m); m.run(x.run); } }
    if (!m.history.some((h) => h.hit?.held)) continue; held++; expect(rerun(m.difficulty, s, log).match.history).toEqual(m.history);
  } expect(held).toBeGreaterThan(5);
});

it('asks about a run before a catch or a boundary is known, and the answer changes neither', () => {
  const asked: Record<string, number> = { caught: 0, four: 0, six: 0, fielded: 0 };
  for (let s = 0; s < 1200; s++) {
    const go = () => { const m = new Match(LV[s % 3], s); m.prepare(); return { m, r: m.play('onDrive', true) }; }, a = go(); if (a.m.phase !== 'running') continue; const kind = a.m.inPlay!.hit!.kind; asked[kind]++; expect(a.m.chased!.kind).toBe('fielded'); expect(a.m.chased!.fielder).toBeGreaterThanOrEqual(0); expect(a.m.chased!.held && !a.m.delivery.noBall).toBeFalsy();
    if (kind === 'fielded') continue; const w = a.m.wickets, runs = a.m.runs; a.m.call(1); a.m.oneMore(); const x = a.m.complete(); expect(x.runsAttempted).toBe(0); expect(x.risk).toBe(0); expect(a.m.wickets - w).toBe(kind === 'caught' ? 1 : 0); expect(a.m.runs - runs - x.extras).toBe(kind === 'four' ? 4 : kind === 'six' ? 6 : 0); const b = go(); const y = b.m.run(0); expect(y.batRuns).toBe(x.batRuns); expect(y.wicket).toEqual(x.wicket); expect(y.explain).toBe(x.explain);
  }
  for (const k of Object.keys(asked)) expect(asked[k], k).toBeGreaterThan(20);
});
it('makes one more the same as calling it at the start', () => {
  let n = 0; for (let s = 0; s < 900; s++) { const go = (f: (m: Match) => void) => { const m = new Match(LV[s % 3], s); m.prepare(); if (m.play('flick', false) || m.phase !== 'running' || m.options.length < 2) return null; f(m); return m.complete(); }; const a = go((m) => { m.call(1); expect(m.moreRisk()).toBeCloseTo(m.options[1].risk, 6); m.oneMore(); }), b = go((m) => m.call(2)); if (!a) continue; n++; expect(a).toEqual(b); } expect(n).toBeGreaterThan(200);
});

/** A free hit where the stroke given is played at the first ball. */
const free = (seed: number, shot: 'reverseSweep' | 'onDrive' | 'sweep', rules?: number) => { const m = new Match(LV[seed % 3], seed, undefined, rules); m.freeHit = true; m.prepare(); m.play(shot, false); return m; };
it('lets them run when bowled off a free hit: byes, and only the far wicket can be broken', () => {
  let ran = 0, byes = 0, chopped = 0, out = 0;
  for (let s = 0; s < 4000; s++) for (const shot of ['onDrive', 'sweep'] as const) {
    const m = free(s, shot), o = m.inPlay; if (o?.reprieve !== 'bowled' || m.phase !== 'running') continue; ran++; expect(o.hit!.kind).toBe('fielded'); for (const x of m.options) expect(x.end).toBe('bowler');
    const bat = m.batters[m.striker], had = bat.runs, runs = m.runs, was = m.extras.byes, x = m.run(1); expect(m.runs).toBe(runs + x.batRuns + x.extras); if (x.wicket) { out++; expect(x.wicket.how).toBe('run out'); continue; }
    if (x.byes) { byes++; expect(bat.runs).toBe(had); expect(m.extras.byes).toBe(was + 1); expect(x.symbol).toMatch(/b$/); } else { chopped++; expect(x.contact).toBe('edge'); expect(bat.runs).toBe(had + 1); }
    expect(new Commentary(() => 0.4).ball(m, x)).not.toMatch(/[{}]|undefined/);
  }
  expect(ran).toBeGreaterThan(80); expect(byes).toBeGreaterThan(50); expect(chopped).toBeGreaterThan(3); expect(out).toBeLessThan(ran / 2);
});
it('has the keeper holding a thin nick off a free hit: a run then is nearly always out', () => {
  let n = 0; for (let s = 0; s < 4000; s++) { const m = free(s, 'onDrive'), h = m.inPlay?.hit ?? m.history[0]?.hit, o = m.inPlay?.reprieve ?? m.history[0]?.reprieve; if (o !== 'caught behind') continue; n++; expect(h!.fielder).toBe(1); expect(h!.kind).toBe('fielded'); if (m.phase === 'running') expect(m.options[0].risk).toBeGreaterThan(0.4); else expect(m.history[0].batRuns).toBe(0); } expect(n).toBeGreaterThan(20);
  for (let s = 0; s < 400; s++) { const m = free(s, 'onDrive', 4), o = m.inPlay ?? m.history[0]; if (o.reprieve === 'bowled' || o.reprieve === 'caught behind') expect(o.hit).toBeNull(); }
});
it('lets them set off after staying, later and so at more risk, and rebuilds it', () => {
  let n = 0, two = 0; for (let s = 0; s < 900; s++) {
    const m = new Match(LV[s % 3], s); m.prepare(); if (m.play('coverDrive', false) || m.phase !== 'running') continue; const at = m.options[0].risk, most = m.options.length; m.call(0); const u = 0.9, r = m.lateRisk(u); if (r === null) { expect(at).toBeGreaterThan(0.2); continue; } n++; expect(r).toBeGreaterThanOrEqual(at); expect(m.lateRisk(u + 0.5) ?? 1).toBeGreaterThanOrEqual(r);
    const p = m.setOff(u); expect(p.n).toBe(1); expect(p.late).toBeCloseTo(u + 0.2 - 0.55); expect(m.setOff(u)).toBe(m.setOff(u)); let run = 1; if (most > 1 && s % 2) { m.oneMore(); run = 2; two++; } const x = m.complete(); expect(rerun(m.difficulty, s, [{ shot: 'coverDrive', lofted: false, run, late: u }]).match.history).toEqual([x]);
  } expect(n).toBeGreaterThan(100); expect(two).toBeGreaterThan(20);
});
