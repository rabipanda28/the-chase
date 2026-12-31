import { describe, expect, it } from 'vitest';
import { SHOT_IDS } from '../src/engine/shots';
import { spike, trace } from '../src/ui/snick';

const tall = (k: number) => Math.max(...trace(k).split(' ').map((p) => Math.abs(+p.split(',')[1] - 22)));
describe('the Snicko trace', () => {
  it('is taller off the middle than mistimed, and smallest off the edge', () => {
    for (const s of SHOT_IDS.filter((x) => x !== 'leave')) for (const l of [false, true]) { const v = [spike(s, l, 1), spike(s, l, 0.75), spike(s, l, 0.45), spike(s, l, 1, true)]; for (let i = 1; i < 4; i++) { expect(v[i - 1]).toBeGreaterThan(v[i]); expect(tall(v[i - 1])).toBeGreaterThan(tall(v[i])); } }
  });
  it('is taller for a big hit than a drive along the ground, and smaller for a block', () => { const [six, drive, block] = [spike('straightDrive', true, 1), spike('straightDrive', false, 1), spike('forwardDefence', false, 1)]; expect(six).toBeGreaterThan(drive); expect(drive).toBeGreaterThan(block); });
  it('still shows a thin edge above the murmur, and stays in its box', () => { expect(tall(0.12)).toBeGreaterThan(2.5 * tall(0)); expect(tall(1)).toBeLessThan(22); });
});
