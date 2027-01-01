import { describe, expect, it } from 'vitest';
import { Commentary } from '../src/commentary/commentary';
import { SensibleBot } from '../src/engine/bots';
import { Match } from '../src/engine/match';
import { Rng } from '../src/engine/rng';
import type { Difficulty } from '../src/engine/types';
import { Store } from '../src/storage/store';

/** Plays matches and hands over every ball as it finishes. */
function each(n: number, f: (m: Match, line: string) => void) {
  for (const d of ['easy', 'medium', 'hard'] as Difficulty[]) for (let s = 1; s <= n; s++) {
    const m = new Match(d, s), b = new SensibleBot({}, new Rng(s)), r = new Rng(s + 9), t = new Commentary(() => r.next());
    while (!m.result) { m.prepare(); const c = b.shot(m); const x = m.play(c.shot, c.lofted, c.punch) ?? m.run(b.runs(m)); f(m, t.ball(m, x)); }
  }
}

describe('the end of a match and of an over', () => {
  it('never promises another ball once the match is over', () => {
    let extras = 0;
    each(500, (m, line) => { if (m.result) { if (m.history.at(-1)!.extraType) extras++; expect(line).not.toMatch(/free hit|bowl it again|to win|needed/i); } });
    expect(extras).toBeGreaterThan(5);
  }, 60000);
  it('shows the over of the ball just bowled, also when a new over starts with a wide', () => {
    let wides = 0;
    each(200, (m) => {
      const last = m.history.at(-1)!, over = m.thisOver; expect(over.at(-1)).toBe(last); expect(over.every((h) => h.over === last.over)).toBe(true);
      if (last.extraType === 'wide' && over.length === 1 && last.over > 0) wides++;
    });
    expect(wides).toBeGreaterThan(3);
  }, 60000);
  it('remembers that How to play has been seen, even after the career is reset', () => {
    const kept = new Map<string, string>(), box = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
    const a = new Store(box); expect(a.data.settings.tips).toEqual([]); a.set({ tips: ['shot'] }); a.resetCareer(); expect(new Store(box).data.settings.tips).toEqual(['shot']);
  });
});
