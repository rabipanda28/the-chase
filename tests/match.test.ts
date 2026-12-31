import { Rng } from '../src/engine/rng';
import { describe, expect, it } from 'vitest';
import { playOut, SensibleBot } from '../src/engine/bots';
import { Match } from '../src/engine/match';
import { ball, force, hit } from './helpers';

const fresh = (seed = 1) => { const m = new Match('easy', seed); m.striker = m.setup.setBatter; m.nonStriker = m.setup.partner; return m; };

describe('strike rotation', () => {
  it('swaps on odd runs and not on even runs', () => {
    const m = fresh(), a = m.striker, b = m.nonStriker;
    force(m, { runs: 1 }); expect(m.striker).toBe(b);
    force(m, { runs: 2 }); expect(m.striker).toBe(b);
    force(m, { runs: 3 }); expect(m.striker).toBe(a);
    force(m, { hit: hit('four') }); expect(m.striker).toBe(a);
  });
  it('swaps at the end of the over, so a single off the last ball keeps the strike', () => {
    const m = fresh(), a = m.striker, b = m.nonStriker;
    for (let i = 0; i < 5; i++) force(m, { runs: 0 });
    expect(m.facesNext(1)).toBe(a); expect(m.facesNext(0)).toBe(b);
    const r = force(m, { runs: 1 });
    expect(r.endOfOver).toBe(true); expect(m.striker).toBe(a); expect(m.nonStriker).toBe(b);
  });
  it('brings the new batter in on strike after a catch, unless the over is up', () => {
    const m = fresh(), partner = m.nonStriker;
    force(m, { hit: hit('caught'), out: { how: 'caught', fielder: 3 } });
    expect(m.striker).toBe(partner + 1); expect(m.nonStriker).toBe(partner);
    for (let i = 0; i < 4; i++) force(m, { runs: 0 });
    force(m, { hit: hit('caught'), out: { how: 'caught', fielder: 3 } });
    expect(m.striker).toBe(partner); expect(m.nonStriker).toBe(partner + 2);
  });
});

describe('run outs', () => {
  it('scores the completed runs and puts the new batter at the broken wicket', () => {
    const m = fresh(), partner = m.nonStriker, before = m.runs;
    const r = force(m, { runs: 1, risk: 1 });
    expect(r.wicket?.how).toBe('run out'); expect(m.runs).toBe(before);
    // Striker was run out at the bowler's end, so the partner is now at the striker's end.
    expect(m.striker).toBe(partner); expect(m.nonStriker).toBe(partner + 1);
    const s = m.runs, r2 = force(m, { runs: 2, risk: 1 });
    expect(r2.batRuns).toBe(1); expect(m.runs).toBe(s + 1); expect(r2.wicket?.how).toBe('run out');
  });
  it('takes the wicket on the first run that fails, so calling more never makes a dangerous single safe', () => {
    let one = 0, two = 0, out = 0; const N = 4000;
    for (let seed = 1; seed <= N; seed++) {
      const m = fresh(); m.prepare(); const x = m as unknown as { pending: unknown; phase: string; luck: number; rng: Rng }; (m as unknown as { rng: Rng }).rng = new Rng(seed);
      x.pending = { outcome: { tier: 'sensible', contact: 'good', lofted: false, hit: hit('fielded'), out: null, reprieve: null, explain: '' }, shot: 'flick', lofted: false }; x.phase = 'running';
      m.options = [0.5, 0.8, 0.9].map((risk, i) => ({ runs: i + 1, risk, time: 3 * (i + 1), throwTime: 4, end: i % 2 ? 'striker' as const : 'bowler' as const, victim: 'striker' as const }));
      const p = m.call(3), r = m.complete(); if (p.fall === 1) { one++; expect(r.batRuns).toBe(0); expect(r.throwEnd).toBe('bowler'); } if (p.fall === 2) { two++; expect(r.batRuns).toBe(1); expect(r.throwEnd).toBe('striker'); }
      if (r.wicket) out++; else expect(r.batRuns).toBe(3);
    }
    expect(one / N).toBeCloseTo(0.5, 1); expect(two / N).toBeCloseTo(0.3, 1); expect(out / N).toBeCloseTo(0.9, 1);
  });
  it('still counts on a free hit, and is not credited to the bowler', () => {
    const m = fresh(); m.prepare(); m.freeHit = true;
    const w = m.bowlers.find((b) => b.playerId === m.bowlerId)!.wickets;
    expect(force(m, { runs: 1, risk: 1 }).wicket?.how).toBe('run out');
    expect(m.bowlers.find((b) => b.playerId === m.bowlerId)!.wickets).toBe(w);
  });
  it('gets more likely with slower runners and more runs', () => {
    const m = new Match('medium', 5);
    for (let i = 0; i < 400 && m.phase !== 'over'; i++) { m.prepare(); if (!m.play('forwardDefence')) { const o = m.options; for (let k = 1; k < o.length; k++) expect(o[k].risk).toBeGreaterThanOrEqual(o[k - 1].risk - 1e-9); m.run(0); } }
  });
});

describe('extras', () => {
  it('a wide scores one and is not a legal ball', () => {
    const m = fresh(), s = m.runs, faced = m.batters[m.striker].balls;
    const r = force(m, { contact: 'none', delivery: { wide: true, x: 1.1, hitsStumps: false } });
    expect(r.extraType).toBe('wide'); expect(m.runs).toBe(s + 1); expect(m.balls).toBe(0); expect(m.batters[r.striker].balls).toBe(faced);
  });
  it('a no-ball scores one plus the bat, is re-bowled and brings a free hit', () => {
    const m = fresh(), s = m.runs;
    const r = force(m, { hit: hit('six'), delivery: { noBall: true } });
    expect(m.runs).toBe(s + 7); expect(r.batRuns).toBe(6); expect(m.balls).toBe(0); expect(m.freeHit).toBe(true);
    force(m, { contact: 'none', delivery: { wide: true, hitsStumps: false } });
    expect(m.freeHit, 'a wide does not use up the free hit').toBe(true);
    expect(force(m, { runs: 0 }).freeHit).toBe(true); expect(m.freeHit).toBe(false);
  });
});

describe('results', () => {
  const need = (m: Match, n: number) => { m.runs = m.target - n; };
  it('win', () => { const m = fresh(); need(m, 4); force(m, { hit: hit('four') }); expect(m.result).toBe('win'); expect(m.phase).toBe('over'); });
  it('win on a wide', () => { const m = fresh(); need(m, 1); force(m, { contact: 'none', delivery: { wide: true, hitsStumps: false } }); expect(m.result).toBe('win'); });
  it('loss when the balls run out', () => { const m = fresh(); need(m, 40); for (let i = 0; i < 30; i++) force(m, { runs: 0 }); expect(m.result).toBe('loss'); });
  it('tie when level after the last ball', () => { const m = fresh(); need(m, 2); for (let i = 0; i < 29; i++) force(m, { runs: 0 }); force(m, { runs: 1 }); expect(m.result).toBe('tie'); });
  it('loss when all out, tie when all out level', () => {
    for (const [n, res] of [[20, 'loss'], [1, 'tie']] as const) { const m = fresh(); need(m, n); while (m.phase !== 'over') force(m, { out: { how: 'bowled', fielder: 0 }, contact: 'miss' }); expect(m.wickets).toBe(10); expect(m.result).toBe(res); }
  });
});

describe('whole matches', () => {
  it('are reproducible from the seed', () => {
    const f = () => playOut(new Match('medium', 77), new SensibleBot()).history.map((h) => h.symbol).join('');
    expect(f()).toBe(f());
  });
  it('always reconcile', () => {
    for (let s = 0; s < 400; s++) {
      const m = playOut(new Match((['easy', 'medium', 'hard'] as const)[s % 3], s), new SensibleBot());
      const e = m.extras, sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
      expect(sum(m.batters.map((b) => b.runs)) + e.wides + e.noBalls + e.byes + e.legByes).toBe(m.runs);
      expect(sum(m.bowlers.map((b) => b.runs)) + e.byes + e.legByes).toBe(m.runs);
      expect(sum(m.batters.map((b) => b.balls))).toBe(270 + m.balls + e.noBalls);
      expect(m.batters.filter((b) => b.status === 'out').length).toBe(m.wickets);
      expect(sum(m.bowlers.map((b) => b.balls))).toBe(270 + m.balls);
    }
  }, 60000);
});

describe('changing the call while running', () => {
  /** A match standing at the point where the batters have to decide, with a chosen hit. */
  const ready = (risks: number[], seed = 5) => {
    const m = new Match('easy', seed); m.prepare(); m.delivery = ball(); const h = hit('fielded'); h.t = 1.6; h.at = { x: 30, z: 0 };
    const x = m as unknown as { pending: unknown; phase: string };
    x.pending = { outcome: { tier: 'sensible', contact: 'good', lofted: false, hit: h, out: null, reprieve: null, explain: 'Test' }, shot: 'flick', lofted: false }; x.phase = 'running';
    m.options = risks.map((risk, i) => ({ runs: i + 1, risk, time: 3 * (i + 1), throwTime: 4, end: 'bowler' as const, victim: 'striker' as const })); return m;
  };
  const at = (striker: number, nonStriker: number) => ({ striker: { dist: striker, turning: true }, nonStriker: { dist: nonStriker, turning: true } });
  it('sent back early in a single: no run, same striker, one ball used', () => {
    const m = ready([0]), st = m.striker, runs = m.runs, left = m.ballsLeft; m.call(1); expect(m.runs).toBe(runs);
    m.sendBack(1, 1, at(1.5, 3)); const r = m.complete();
    expect([r.batRuns, r.wicket, m.striker, m.runs, m.ballsLeft]).toEqual([0, null, st, runs, left - 1]); expect(r.sentBack).toBe(1);
  });
  it('sent back from the second keeps the first, and the strike changes', () => {
    const m = ready([0, 0]), st = m.striker, runs = m.runs; m.call(2); m.sendBack(2, 1.2, at(1, 1)); const r = m.complete();
    expect(r.batRuns).toBe(1); expect(m.runs).toBe(runs + 1); expect(m.striker).not.toBe(st);
  });
  it('can settle for one, or two, having called three', () => {
    for (const k of [1, 2]) { const m = ready([0, 0, 0]), runs = m.runs; m.call(3); m.stopAt(k, 1); const r = m.complete(); expect(r.batRuns).toBe(k); expect(r.sentBack).toBe(0); expect(m.runs).toBe(runs + k); }
  });
  it('turning too late can still be run out, and only completed runs count', () => {
    let outs = 0; for (let seed = 1; seed < 80; seed++) { const m = ready([0.9, 0.9], seed), runs = m.runs; m.call(2); m.sendBack(2, 2.2, at(12, 12)); const r = m.complete(); if (r.wicket) { outs++; expect(r.wicket.how).toBe('run out'); expect(r.batRuns).toBe(1); expect(m.runs).toBe(runs + 1); expect(r.explain).toContain('Sent back from the second and run out'); } }
    expect(outs).toBeGreaterThan(20);
  });
  it('gets riskier the further they have gone, and changing the call never re-rolls the luck', () => {
    const m = ready([0.5]); const risk = [1, 4, 8, 12].map((d) => m.returnRisk(1, 1.8, at(d, d)).risk); expect([...risk].sort((a, b) => a - b)).toEqual(risk); expect(risk[0]).toBeLessThan(0.02); expect(risk[3]).toBeGreaterThan(0.3);
    for (let seed = 1; seed < 60; seed++) { const a = ready([0.4, 0.7], seed), b = ready([0.4, 0.7], seed); const one = a.call(1).out; b.call(2); expect(b.stopAt(1, 1).out).toBe(one); }
  });
  it('ignores a second change, and calls that make no sense', () => {
    const m = ready([0, 0]); m.call(2); const p = m.sendBack(1, 0.8, at(1, 1)); expect(m.sendBack(1, 1.4, at(9, 9))).toBe(p); expect(m.stopAt(1, 1)).toBe(p); expect(m.complete().batRuns).toBe(0);
    const n = ready([0]); const q = n.call(1); expect(n.stopAt(1, 1)).toBe(q); expect(n.stopAt(0, 1)).toBe(q); expect(n.sendBack(2, 1, at(1, 1))).toBe(q);
  });
});
