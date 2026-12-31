import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/engine/config';
import { Beyond, GROUND } from '../src/render/beyond';
const R = CONFIG.fielding.boundary, P = () => ({ x: 0, y: 0, z: 0 });
const run = (sp: number, y: number, vy: number, a = 0.7) => new Beyond({ x: Math.sin(a) * (R - 0.05), y, z: Math.cos(a) * (R - 0.05) }, { x: Math.sin(a) * sp, y: vy, z: Math.cos(a) * sp });
const rad = (b: Beyond, t: number) => { const p = b.at(t, P()); return Math.hypot(p.x, p.z); };
describe('the ball beyond the rope', () => {
  it('kicks up off the rope and comes back off the boards', () => {
    for (const sp of [6, 9, 13, 18, 24]) { const b = run(sp, 0.036, 0), on = b.hits.map((h) => h.on); expect(on[0]).toBe('rope'); if (sp > 8) expect(on).toContain('boards'); let top = 0; for (let t = 0; t < 1; t += 0.02) top = Math.max(top, b.at(t, P()).y); expect(top).toBeGreaterThan(0.24); expect(top).toBeLessThan(1.6); }
  });
  it('never passes through the rope, boards, wall or the seats', () => {
    for (let a = 0; a < 6.28; a += 0.21) for (const sp of [2, 5, 9, 14, 20, 28]) for (const [y, vy] of [[0.036, 0], [0.3, 1], [0.8, -2], [2, 3], [6, -4], [12, -9], [20, 2], [30, -6]]) {
      const b = run(sp, y, vy, a); let was = b.at(0, P()), low0 = 9, jump = 0, through = 0, sunk = 0;
      for (let t = 1 / 120; t < 5; t += 1 / 120) {
        const p = b.at(t, P()), r = Math.hypot(p.x, p.z), r0 = Math.hypot(was.x, was.z), low = Math.max(p.y, was.y); low0 = Math.min(low0, p.y);
        for (const [q, h] of [[GROUND.boards.r, GROUND.boards.h], [GROUND.wall.r, GROUND.wall.h]]) if (low < h - 0.05 && (r - q) * (r0 - q) <= 0) through++;
        if (low < 0.15 && r0 < R && r > GROUND.rope.crest + 0.1) sunk++; jump = Math.max(jump, Math.hypot(p.x - was.x, p.y - was.y, p.z - was.z)); was = p;
      }
      expect(low0).toBeGreaterThan(0.03); expect([through, sunk]).toEqual([0, 0]); expect(jump).toBeLessThan(0.5);
    }
  });
  it('a six ends in the seats, and the same ball always does the same thing', () => {
    const a = run(17, 14, -6), b = run(17, 14, -6); expect(a.hits.some((h) => h.on === 'stand')).toBe(true); expect(a.restAt).toBeLessThan(4); expect(a.at(3, P())).toEqual(b.at(3, P())); expect(rad(a, 4)).toBeGreaterThan(R + 9);
  });
  it('a straight six off the sight screen never rolls back into play', () => {
    for (const sp of [18, 24, 30]) for (const y of [1, 3, 5]) for (const vy of [-14, -9]) { const b = run(sp, y, vy, 0); expect(b.hits.some((h) => h.on === 'boards')).toBe(true); expect(rad(b, 3)).toBeGreaterThan(R - 1); }
  });
});
