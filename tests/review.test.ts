import { sanitise } from '../src/storage/store';
import { expect, it, describe } from 'vitest';
import { SensibleBot, playOut } from '../src/engine/bots';
import { Match } from '../src/engine/match';
import { decide, reviewLost, track } from '../src/engine/review';
import { rerun, type Choice } from '../src/engine/rerun';
import { Resume } from '../src/storage/resume';
import { Commentary } from '../src/commentary/commentary';
import type { Appeal, Delivery } from '../src/engine/types';

const LV = ['easy', 'medium', 'hard'] as const;
const del = (o: Partial<Delivery>) => ({ kind: 'pace', length: 'good', x: 0, move: 0, height: 0.4, pitchM: 6, kph: 130, hitsStumps: true, wide: false, noBall: false, ...o }) as Delivery;
const box = () => { const d = new Map<string, string>(); return { getItem: (k: string) => d.get(k) ?? null, setItem: (k: string, v: string) => void d.set(k, v), removeItem: (k: string) => void d.delete(k) }; };
/** Plays on until the player is given out with a review to use. */
function given(seed: number, want: (a: Appeal) => boolean = () => true) {
  const m = new Match(LV[seed % 3], seed), b = new SensibleBot(), log: Choice[] = [];
  while (!m.result) {
    m.prepare(); const c = b.shot(m), x: Choice = { ...c }; log.push(x); if (m.play(c.shot, c.lofted, c.punch)) continue;
    if ((m.phase as string) === 'review') { if (want(m.appeal!)) return { m, log }; x.review = false; m.review(false); } else { x.run = b.runs(m); m.run(x.run); }
  }
  return null;
}

describe('ball tracking', () => {
  it('follows the lbw law', () => {
    expect(track(del({}), 'flick')).toEqual({ pitch: 'in line', impact: 'in line', wickets: 'hitting', verdict: 'out' });
    expect(track(del({ x: -0.05, move: 0.15 }), 'flick')).toMatchObject({ pitch: 'outside leg', verdict: 'not out' });
    expect(track(del({ x: 0.05, move: -0.35 }), 'flick')).toMatchObject({ pitch: 'outside off', impact: 'umpire’s call' });
    // A yorker that meets the pad on the full has not pitched, so it cannot have pitched outside leg.
    const full = del({ x: -0.13, pitchM: 1.1, length: 'yorker', height: 0.1 });
    expect(track(full, 'flick')).toMatchObject({ pitch: 'full', wickets: 'umpire’s call', verdict: 'umpire’s call' });
    expect(track(full, 'flick', false)).toMatchObject({ pitch: 'outside leg', verdict: 'not out' });
    const off = del({ x: 0.1, move: -0.4, pitchM: 4 }); expect(track(off, 'flick').verdict).toBe('not out'); expect(track(off, 'leave').verdict).toBe('out');
    expect(track(del({ height: 0.9 }), 'flick')).toMatchObject({ wickets: 'going over', verdict: 'not out' }); expect(track(del({ x: -0.13 }), 'flick').wickets).toBe('umpire’s call'); expect(track(del({ x: -0.2 }), 'flick').wickets).toBe('missing leg');
  });
});

describe('reviews', () => {
  it('puts a wrong decision right, and costs one only when it was no use', () => {
    const a = { how: 'lbw', given: true, truth: 'not out' } as Appeal; expect(decide(a, null).out).toBe(true); expect(decide(a, 'batting').out).toBe(false); expect(reviewLost(decide(a, 'batting'))).toBe(false);
    const c = { ...a, truth: 'umpire’s call' } as Appeal; expect(decide(c, 'batting').out).toBe(true); expect(reviewLost(decide(c, 'batting'))).toBe(false); expect(decide({ ...c, given: false }, 'bowling').out).toBe(false);
    expect(reviewLost(decide({ ...a, truth: 'out' } as Appeal, 'batting'))).toBe(true); expect(decide({ ...a, given: false, truth: 'out' } as Appeal, 'bowling').out).toBe(true);
  });
  it('waits for the player, then the card follows the last word', () => {
    let saved = 0, gone = 0;
    for (let s = 0; s < 150; s++) {
      const g = given(s); if (!g) continue; const { m } = g, w = m.wickets, left = m.reviews.batting, truth = m.appeal!.truth, faced = m.batters[m.striker].balls, who = m.striker, r = m.review(true);
      expect(m.wickets).toBe(truth === 'not out' ? w : w + 1); expect(!!r.wicket).toBe(truth !== 'not out'); expect(m.reviews.batting).toBe(truth === 'out' ? left - 1 : left); expect(m.batters[who].balls).toBe(faced + 1); expect(r.batRuns).toBe(0); if (r.wicket) gone++; else saved++;
    }
    expect(saved).toBeGreaterThan(5); expect(gone).toBeGreaterThan(20);
  });
  it('offers none once they are used up, on a free hit or after a no-ball', () => {
    for (let s = 0; s < 600; s++) { const m = playOut(new Match(LV[s % 3], s), new SensibleBot()); let left = 1; for (const r of m.history) { const a = r.appeal; if (!a) continue; expect(r.reprieve).toBeNull(); expect(r.extraType).not.toBe('noBall'); expect(!!r.wicket).toBe(a.out); if (a.by === 'batting') { expect(left).toBe(1); if (reviewLost(a)) left--; } } expect(m.reviews.batting).toBe(left); }
  });
  it('makes no mistakes under the older rules', () => { for (const rules of [1, 2]) for (let s = 0; s < 60; s++) expect(playOut(new Match('medium', s, undefined, rules), new SensibleBot()).history.every((r) => !r.appeal)).toBe(true); });
  it('rebuilds the ball from the choices, and counts one left waiting as walking off', () => {
    let seen = 0;
    for (let s = 0; s < 90; s++) {
      const g = given(s, () => true); if (!g) continue; seen++; const { m, log } = g, b = box(); new Resume(b).keep('a', m, log, m.history.length); const k = new Resume(b).load(); if (!k || k === 'changed') throw new Error('lost'); expect(k.choices.at(-1)!.review).toBe(false); expect(k.match.history.at(-1)!.wicket).toBeTruthy();
      log[log.length - 1].review = true; const r = m.review(true); expect(rerun(m.difficulty, s, JSON.parse(JSON.stringify(log)) as Choice[]).last).toEqual(r);
      if (!m.result) { new Resume(b).keep('a', m, log, m.history.length); const n = new Resume(b).load(); if (!n || n === 'changed') throw new Error('lost'); expect(n.match.reviews).toEqual(m.reviews); expect(n.match.prepare()).toEqual(m.prepare()); }
    }
    expect(seen).toBeGreaterThan(15);
  });
  it('leaves no gaps in the words', () => { const c = new Commentary(() => 0.4); for (let s = 0; s < 200; s++) { const m = new Match('hard', s), b = new SensibleBot(); while (!m.result) { m.prepare(); const x = b.shot(m); const r = m.play(x.shot, x.lofted, x.punch) ?? ((m.phase as string) === 'review' ? m.review(b.review(m)) : m.run(b.runs(m))); const l = c.ball(m, r) + r.explain; if (r.appeal) expect(l).not.toMatch(/undefined|[{}]|\. \.|\.\./); } } });
});

describe('game speed setting', () => {
  it('is kept between none and 30 per cent', () => {
    for (const [given, kept] of [[undefined, 0], [0.15, 0.15], [0.9, 0.3], [-1, 0], ['fast', 0]] as const) expect(sanitise({ settings: { slow: given } }).settings.slow).toBe(kept);
  });
});
