import { describe, expect, it } from 'vitest';
import { SensibleBot } from '../src/engine/bots';
import { dailyOf, dateKey, weekTo } from '../src/engine/daily';
import { deciding } from '../src/engine/decider';
import { Match } from '../src/engine/match';
import type { Choice } from '../src/engine/rerun';
import type { Difficulty } from '../src/engine/types';
import { Resume } from '../src/storage/resume';
import { Store, type Day } from '../src/storage/store';
import { playOut } from '../src/engine/bots';

const box = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const LV: Difficulty[] = ['easy', 'medium', 'hard'], day = (date: string, result: Day['result']): Day => ({ date, difficulty: 'medium', need: 40, result, text: 'Won by 2 wickets' });

describe('today’s chase', () => {
  it('turns over at midnight on this device, and gives one date one chase', () => {
    expect(dateKey(new Date(2026, 11, 31, 23, 59, 59))).toBe('2026-12-31'); expect(dateKey(new Date(2027, 0, 1, 0, 0, 0))).toBe('2027-01-01');
    const seen = new Set<number>(); for (const { key } of Array.from({ length: 60 }, (_, i) => weekTo(dateKey(new Date(2027, 0, 1 + i)))[6])) { const a = dailyOf(key); expect(dailyOf(key)).toEqual(a); seen.add(a); } expect(seen.size).toBe(60);
    for (const l of LV) expect(new Match(l, dailyOf('2027-01-04')).setup).toEqual(new Match(l, dailyOf('2027-01-04')).setup);
  });
  it('asks for more at each harder level, every day', () => { for (const { key } of weekTo('2027-01-07')) { const need = LV.map((l) => { const m = new Match(l, dailyOf(key)); return m.target - m.setup.runs; }); expect(need[0]).toBeLessThan(need[2]); } });
  it('shows seven days in a row, over the turn of the year and a leap day', () => {
    expect(weekTo('2027-01-02').map((d) => d.key)).toEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']); expect(weekTo('2028-03-01')[5].key).toBe('2028-02-29'); expect(weekTo('2027-01-02')[6].day).toBe('S');
  });
  it('keeps the first attempt, uses one up when it is left, and gives it back only when the match was lost', () => {
    const b = box(), s = new Store(b); s.setDay(day('2027-01-02', 'win')); s.setDay(day('2027-01-03', 'playing')); expect(new Store(b).day('2027-01-02')!.result).toBe('win');
    s.leaveDays('2027-01-03'); expect(s.day('2027-01-03')!.result).toBe('playing'); s.leaveDays(); expect(new Store(b).day('2027-01-03')!.result).toBe('left');
    s.setDay(day('2027-01-04', 'playing')); s.freeDays(); expect(s.day('2027-01-04')).toBeNull(); expect(s.data.days).toHaveLength(2);
    s.resetCareer('2027-01-03'); expect(new Store(b).data.days.map((d) => d.date)).toEqual(['2027-01-03']);
  });
  it('drops damaged days', () => { const b = box(); b.setItem('the-chase/v1', JSON.stringify({ days: [null, 4, { date: '<b>', result: 'win' }, day('2027-01-02', 'win'), { ...day('2027-01-03', 'win'), result: 'x' }] })); expect(new Store(b).data.days.map((d) => d.date)).toEqual(['2027-01-02']); });
});

describe('the same chase again', () => {
  it('keeps the situation and changes the balls', () => {
    let differ = 0; for (let i = 0; i < 60; i++) {
      const d = LV[i % 3], a = new Match(d, i), b = new Match(d, i, i + 5000); expect(b.setup).toEqual(a.setup); expect([b.target, b.runs, b.striker, b.nonStriker]).toEqual([a.target, a.runs, a.striker, a.nonStriker]);
      a.prepare(); b.prepare(); if (a.delivery.kph !== b.delivery.kph) differ++; const c = new Match(d, i, i + 5000); expect(playOut(c, new SensibleBot()).history.map((h) => h.symbol)).toEqual(playOut(new Match(d, i, i + 5000), new SensibleBot()).history.map((h) => h.symbol));
    }
    expect(differ).toBeGreaterThan(55);
  });
  it('can be picked up after a reload, with the day it counts for', () => {
    const s = new Resume(box()), m = new Match('medium', 8, 99), log: Choice[] = []; for (let i = 0; i < 6 && !m.result; i++) { m.prepare(); const c: Choice = { shot: 'flick', lofted: false }; log.push(c); if (!m.play('flick', false)) { if (m.phase === 'review') c.review = false; else c.run = 0; m.run(0); } }
    s.keep('a', m, log, m.history.length, '2027-01-02'); const r = s.load(); if (!r || r === 'changed') throw new Error('lost'); expect(r.daily).toBe('2027-01-02'); expect(r.match.ballSeed).toBe(99); expect(r.match.runs).toBe(m.runs); r.match.prepare(); m.prepare(); expect(r.match.delivery).toEqual(m.delivery);
  });
});

describe('the deciding ball', () => {
  it('is a ball of the match that helped the side that won', () => {
    const n = { win: 0, loss: 0, tie: 0 }; for (let i = 0; i < 900; i++) {
      const m = playOut(new Match(LV[i % 3], i), new SensibleBot()), r = deciding(m)!; expect(m.history).toContain(r); n[m.result!]++;
      if (m.result === 'win') expect(!r.wicket && r.scoreAfter.runs > (m.history[r.n - 2]?.scoreAfter.runs ?? m.setup.runs)).toBe(true);
      if (m.result === 'loss') expect(r.wicket || r.batRuns < 4 || r === m.history[m.history.length - 1]).toBeTruthy(); // A four off the last ball can still fall short.
    }
    expect(n.win).toBeGreaterThan(100); expect(n.loss).toBeGreaterThan(100);
  }, 60000);
});
