import { describe, expect, it } from 'vitest';
import { dilemma, recommend, SensibleBot } from '../src/engine/bots';
import { goBackTo, lookBack, type Lookback } from '../src/engine/lookback';
import { Match } from '../src/engine/match';
import { rerun, type Choice } from '../src/engine/rerun';
import { Rng } from '../src/engine/rng';
import { played, styleOf, withLook } from '../src/engine/style';
import { worth } from '../src/engine/worth';
import { Backup } from '../src/storage/backup';
import type { Db } from '../src/storage/reports';
import { Resume } from '../src/storage/resume';
import { Store, type MatchSummary } from '../src/storage/store';
import { brief } from '../src/ui/brief';

const bot = new SensibleBot({ noise: 0 });
function bat(d: 'easy' | 'medium' | 'hard', seed: number, noise = 0): { m: Match; log: Choice[] } {
  const m = new Match(d, seed), log: Choice[] = [], b = new SensibleBot({ noise }, new Rng(seed + 3));
  while (!m.result) { m.prepare(); const c: Choice = { ...b.shot(m) }; log.push(c); if (m.play(c.shot, c.lofted, c.punch)) continue; if (m.phase === 'review') m.review((c.review = b.review(m))); else { c.run = b.runs(m); m.run(c.run); } }
  return { m, log };
}
const look = (m: Match, log: Choice[]): Lookback => { const g = lookBack(m, log); let r = g.next(); while (!r.done) r = g.next(); return r.value; };

describe('The chance of winning', () => {
  it('is close to how often sensible batting wins from there', () => {
    for (const d of ['easy', 'medium', 'hard'] as const) { let said = 0, won = 0; const N = 250; for (let i = 0; i < N; i++) { const m = new Match(d, 40000 + i); while (!m.result && m.balls < 9) { m.prepare(); const c = bot.shot(m); if (!m.play(c.shot, c.lofted, c.punch)) { if (m.phase === 'review') m.review(true); else m.run(bot.runs(m)); } } said += worth(m); while (!m.result) { m.prepare(); const c = bot.shot(m); if (!m.play(c.shot, c.lofted, c.punch)) { if (m.phase === 'review') m.review(true); else m.run(bot.runs(m)); } } won += worth(m); } expect(Math.abs(said - won) / N, d).toBeLessThan(0.08); }
  }, 20000);
});

describe('Looking back', () => {
  it('blames luck alone when every choice was the best one', () => { for (let s = 1; s < 9; s++) { const { m, log } = bat('medium', s), l = look(m, log); expect(l.choices).toBe(0); expect(l.start + l.luck).toBeCloseTo(m.result === 'win' ? 100 : m.result === 'tie' ? 50 : 0); if (l.back) expect(l.back.why).toBe('luck'); } });
  it('adds up, finds dear choices and never blames a marked shot', () => {
    let blamed = 0, cost = 0;
    for (let s = 1; s < 15; s++) {
      const { m, log } = bat('hard', s * 31, 1.6), l = look(m, log); cost += l.choices; expect(l.start + l.choices + l.luck).toBeCloseTo(m.result === 'win' ? 100 : m.result === 'tie' ? 50 : 0);
      if (m.result === 'loss') expect(l.back).not.toBeNull(); if (l.back?.why !== 'shot') continue; blamed++; expect(l.back.could - l.back.was).toBeGreaterThanOrEqual(4);
      const at = rerun('hard', s * 31, log.slice(0, l.back.n - 1)).match; at.prepare(); const c = log[l.back.n - 1], two = dilemma(at); for (const k of [recommend(at), two?.safe, two?.bold]) if (k) expect(k.shot === c.shot && k.lofted === c.lofted).toBe(false);
    }
    expect(blamed).toBeGreaterThan(4); expect(cost / 14).toBeLessThan(-8);
  }, 40000);
  it('leaves the match it looks at alone', () => { const { m, log } = bat('easy', 5, 1), was = JSON.stringify([m.history, log]); look(m, log); expect(JSON.stringify([m.history, log])).toBe(was); });
});

describe('Going back', () => {
  it('gives the same ball and field, new luck, and can be saved and rebuilt', () => {
    const { m, log } = bat('medium', 77), n = 12, ends = new Set<string>();
    for (let k = 0; k < 6; k++) {
      const { choices, forks } = goBackTo(m, log, n, 500 + k), b = rerun('medium', 77, choices, undefined, undefined, forks).match; expect(b.history).toEqual(m.history.slice(0, n - 1));
      const { delivery, field } = b.prepare(); expect(delivery).toEqual(m.history[n - 1].delivery); expect(field).toEqual(m.history[n - 1].field);
      const all = choices.slice(); for (;;) { const c: Choice = { ...bot.shot(b) }; all.push(c); if (!b.play(c.shot, c.lofted, c.punch)) { if (b.phase === 'review') b.review((c.review = true)); else b.run((c.run = bot.runs(b))); } if (b.result || b.history.length > n + 3) break; b.prepare(); }
      ends.add(JSON.stringify(b.history.slice(n - 1).map((r) => r.symbol))); let kept = ''; const r = new Resume({ getItem: () => kept, setItem: (_k, v) => { kept = v; }, removeItem: () => { kept = ''; } });
      r.keep('x', b, all, b.history.length, null, 'Lost by 3 runs'); const got = r.load(); expect(got).not.toBe('changed'); expect((got as { match: Match }).match.history).toEqual(b.history); expect((got as { real: string }).real).toBe('Lost by 3 runs');
    }
    expect(ends.size).toBeGreaterThan(2);
  });
  it('can be done again, earlier or at the same ball', () => { const { m, log } = bat('medium', 9), a = goBackTo(m, log, 8, 1), b = rerun('medium', 9, a.choices, undefined, undefined, a.forks).match; expect(goBackTo(b, log, 8, 2).forks).toEqual([{ after: 7, seed: 2 }]); expect(goBackTo(b, log, 5, 3).forks).toEqual([{ after: 4, seed: 3 }]); expect(goBackTo(b, log, 11, 4).forks).toHaveLength(2); });
});

describe('A shot the game marked', () => {
  it('is not criticised', () => {
    let seen = 0; for (let s = 0; s < 60; s++) { const { m } = bat('hard', s); for (const r of m.history) { if (r.tier !== 'risky') continue; seen++; const t = brief(r, '', true); expect(t).not.toBe(brief(r)); expect(t).not.toMatch(/too (full|short|wide|straight)|Risky in the air|not (the|a) (ball|length|line)/); } } expect(seen).toBeGreaterThan(5);
  });
});

const won: MatchSummary = { difficulty: 'hard', result: 'win', needed: 55, wicketsLeft: 2, ballsLeft: 1, sixes: 3, runsScored: 56, best: { name: 'Ada B', runs: 90, balls: 80 }, date: '2027-01-02' };
const box = () => { const o: Record<string, string> = {}; return { o, getItem: (k: string) => o[k] ?? null, setItem: (k: string, v: string) => { o[k] = v; }, removeItem: (k: string) => { delete o[k]; } }; };
const cloud = () => { const d = new Map<string, Record<string, unknown>>(); const db: Db = { collection: (c) => ({ get: async () => ({ docs: [...d].filter(([k]) => k.startsWith(`${c}/`)).map(([k, v]) => ({ id: k.split('/')[1], exists: true, data: () => v })) }) }), doc: (p) => ({ set: async (v) => { d.set(p, v); }, delete: async () => { d.delete(p); } }) }; return { d, db }; };

describe('The career', () => {
  it('from before is kept, and new matches add to it', () => {
    const b = box(), old = { career: { total: { wins: 4, losses: 6, ties: 1 }, by: { medium: { wins: 4, losses: 6, ties: 1 } }, highScore: { name: 'Old O', runs: 70, balls: 50 }, mostSixes: 5, mostRuns: 40, daily: { wins: 2, run: 1, best: 2, last: '2026-12-30' } } }; b.setItem('the-chase/v1', JSON.stringify(old));
    const s = new Store(b); expect(s.data.career.total.matches).toBe(11); s.record(won, { daily: '2026-12-31' }); const r = new Store(b).data.career; expect(r.total).toEqual({ matches: 12, wins: 5, losses: 6, ties: 1 }); expect(r.highScore!.runs).toBe(90); expect(r.mostSixes).toBe(5); expect(r.daily).toEqual({ wins: 3, run: 2, best: 2, last: '2026-12-31' });
  });
  it('comes back after the phone clears its storage, once each', async () => {
    const c = cloud(), a = new Store(box()); await new Backup(a).connect(c.db); a.record(won, { id: 'm1', daily: '2027-01-02', text: 'Won' }); a.record({ ...won, result: 'loss' }, { id: 'm2' }); await new Promise((r) => setTimeout(r, 5));
    const f = new Store(box()); await new Backup(f).connect(c.db); expect(f.data.career).toEqual(a.data.career); expect(f.day('2027-01-02')!.text).toBe('Won'); await new Backup(f).connect(c.db); expect(f.data.career.total.matches).toBe(2);
  });
  it('adds up what two devices played, and stays erased once erased', async () => {
    const c = cloud(), x = box(), a = new Store(box()), b = new Store(x); a.record(won); b.record(won); b.record(won); const A = new Backup(a); await A.connect(c.db); await new Backup(b).connect(c.db); expect(b.data.career.total.matches).toBe(3);
    b.resetCareer(); await new Promise((r) => setTimeout(r, 5)); expect([...c.d.keys()]).toEqual(['career/reset']); expect(b.data.career.total.matches).toBe(0);
    const late = new Store(box()); expect(late.adopt(a.papers())).toBe(true); await new Backup(late).connect(c.db); expect(late.data.career.total.matches).toBe(0); b.record(won); expect(new Store(x).data.career.total.matches).toBe(1);
  });
  it('plays on when the database refuses, or holds rubbish', async () => {
    const s = new Store(box()), no = { collection: () => ({ get: async () => { throw new Error('denied'); } }), doc: () => { throw new Error('denied'); } } as unknown as Db; await new Backup(s).connect(no); s.record(won); expect(s.data.career.total.matches).toBe(1);
    expect(s.adopt([null, 4, { kind: 'match', id: '<b>', at: 9e15 }, { kind: 'match', id: 'q', at: 9e15, m: { difficulty: 'silly' } }])).toBe(false); expect(s.data.career.total.matches).toBe(1);
  });
});

describe('The playing style', () => {
  it('needs a match, then says something true of it', () => {
    expect(styleOf([])).toBeNull(); const all = [3, 4, 5, 6].map((s) => { const { m, log } = bat('medium', s, 1); return withLook(played(m, log), look(m, log)); }), s = styleOf(all)!;
    expect(s.matches).toBe(4); expect(s.where.reduce((a, b) => a + b, 0)).toBeGreaterThan(97); expect(s.name && s.line && s.next).toBeTruthy(); expect(JSON.stringify(s)).not.toMatch(/NaN|undefined|Infinity/);
    const b = new Store(box()); b.record(won, { id: 'z', played: all[0] }); b.look('z', all[1]); expect(b.played).toEqual([all[1]]);
  }, 20000);
});
