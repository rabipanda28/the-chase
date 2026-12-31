import { describe, expect, it } from 'vitest';
import { SensibleBot } from '../src/engine/bots';
import { confidenceOf, moodOf } from '../src/engine/confidence';
import { Match } from '../src/engine/match';
import { rerun, type Choice } from '../src/engine/rerun';
import type { BallRecord } from '../src/engine/types';
import { Resume } from '../src/storage/resume';

const ball = (o: object) => ({ bowlerId: 'a', batRuns: 0, wicket: null, extraType: null, hit: null, ...o }) as unknown as BallRecord;
const four = ball({ batRuns: 4, hit: { kind: 'four' } }), six = ball({ batRuns: 6, hit: { kind: 'six' } }), out = ball({ wicket: { how: 'bowled' } }), dot = ball({}), one = ball({ batRuns: 1 });
const mood = (...h: BallRecord[]) => moodOf(confidenceOf(h, 'a'));

function play(seed: number, rules: number | undefined, stop = 99) {
  const m = new Match('medium', seed, undefined, rules), b = new SensibleBot(), log: Choice[] = [];
  while (!m.result && log.length < stop) { m.prepare(); const c = b.shot(m), x: Choice = { shot: c.shot, lofted: c.lofted }; log.push(x); if (!m.play(c.shot, c.lofted)) { if ((m.phase as string) === 'review') { x.review = b.review(m); m.review(x.review); continue; } x.run = b.runs(m); m.run(x.run); } }
  return { m, log };
}

describe('bowler confidence', () => {
  it('falls with boundaries, rises with wickets, and comes back', () => {
    expect(mood()).toBe('steady'); expect(mood(four)).toBe('shaky'); expect(mood(four, six)).toBe('rattled'); expect(mood(out)).toBe('confident'); expect(mood(out, out)).toBe('on top');
    expect(mood(four, six, out)).toBe('steady'); expect(mood(four, dot, dot, one, one, dot)).toBe('steady'); expect(confidenceOf([six, six, six, six], 'a')).toBe(-1);
  });
  it('belongs to one bowler', () => { expect(confidenceOf([four, six], 'b')).toBe(0); });
  it('makes them miss their plan more, or less, often', () => {
    const n = { low: [0, 0], mid: [0, 0], high: [0, 0] };
    for (let s = 1; s <= 500; s++) { const { m } = play(s, 2); m.history.forEach((h, k) => { const v = confidenceOf(m.history.slice(0, k), h.bowlerId), e = v <= -0.6 ? n.low : v >= 0.4 ? n.high : Math.abs(v) < 0.2 ? n.mid : null; if (e) { e[0]++; if (h.delivery.missedPlan) e[1]++; } }); }
    const r = (e: number[]) => e[1] / e[0]; expect(r(n.low)).toBeGreaterThan(r(n.mid) * 1.4); expect(r(n.high)).toBeLessThan(r(n.mid) * 0.8);
  });
  it('rebuilds the same match from its choices', () => { for (let s = 1; s < 30; s++) { const { m, log } = play(s, undefined); expect(rerun('medium', s, log).match.history).toEqual(m.history); } });
  it('leaves a match saved before it existed as it was', () => {
    let moved = 0;
    for (let s = 1; s < 40; s++) {
      const { m, log } = play(s, 1, 15); if (m.result) continue; let box: string | null = null; const r = new Resume({ getItem: () => box, setItem: (_k, v) => { box = v; }, removeItem: () => { box = null; } });
      r.keep('x', m, log, m.history.length); const old = JSON.parse(box!); delete old.rules; box = JSON.stringify(old);
      const back = r.load(); if (!back || back === 'changed') throw new Error(`seed ${s} was dropped`); expect(back.match.history).toEqual(m.history); expect(back.match.rules).toBe(1); back.match.prepare(); m.prepare(); expect(back.match.delivery).toEqual(m.delivery);
      if (JSON.stringify(rerun('medium', s, log).match.history) !== JSON.stringify(m.history)) moved++;
    }
    expect(moved).toBeGreaterThan(10);
  });
});
