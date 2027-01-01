import { describe, expect, it } from 'vitest';
import { RandomBot, playOut } from '../src/engine/bots';
import { Match } from '../src/engine/match';
import { Rng } from '../src/engine/rng';
import { offLength, strip, wants } from '../src/ui/length';

describe('the length strip', () => {
  const balls = Array.from({ length: 60 }, (_, i) => playOut(new Match('medium', 400 + i), new RandomBot(new Rng(i))).history).flat();
  it('draws every kind of ball without a broken number, and keeps it inside the picture', () => {
    const seen = new Set<string>();
    for (const r of balls) {
      seen.add(r.delivery.length);
      for (const s of [strip(r.delivery), strip(r.delivery, r.shot)]) { expect(s).not.toMatch(/NaN|undefined|Infinity/); for (const [, y] of s.matchAll(/cy="([-\d.]+)"/g)) { expect(Number(y)).toBeGreaterThan(2); expect(Number(y)).toBeLessThan(36); } }
    }
    expect(seen.size).toBe(6);
  });
  it('marks the length a shot wanted only when the length was the trouble', () => {
    const off = balls.filter(offLength); expect(off.length).toBeGreaterThan(20);
    for (const r of off) { expect(r.tier).not.toBe('sensible'); expect(wants(r.shot, r.delivery)).not.toContain(r.delivery.length); }
  });
});
