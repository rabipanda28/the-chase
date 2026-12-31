import { describe, expect, it } from 'vitest';
import { Sharpness } from '../src/render/sharpness';
const run = (ms: (ratio: number) => number, n = 1200) => { const s = new Sharpness(); s.start(3, 2, 1.25); for (let i = 0; i < n; i++) s.frame(ms(s.ratio)); return s.ratio; };
describe('sharpness', () => {
  it('stays sharp on a phone that keeps up', () => expect(run(() => 16.7)).toBe(2));
  it('stays sharp when held to 30 frames a second', () => expect(run(() => 33.3)).toBe(2));
  it('gives up pixels where that helps, but never goes blurry', () => { expect(run((r) => 12 * r * r)).toBeLessThan(2); expect(run((r) => 40 * r * r)).toBe(1.25); });
  it('takes no notice of pauses', () => expect(run(() => 900)).toBe(2));
  it('draws no more than the screen has', () => { const s = new Sharpness(); s.start(1, 2.5, 1.25); expect(s.ratio).toBe(1); for (let i = 0; i < 500; i++) s.frame(60); expect(s.ratio).toBe(1); });
});
