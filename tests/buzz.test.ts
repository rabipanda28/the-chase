import { describe, expect, it } from 'vitest';
import { jolt, millis, ticks } from '../src/audio/buzz';
import { SHOT_IDS } from '../src/engine/shots';
import { sanitise } from '../src/storage/store';

describe('vibration', () => {
  it('is harder off the middle than mistimed, and lightest off the edge', () => {
    for (const s of SHOT_IDS.filter((x) => x !== 'leave')) for (const l of [false, true]) { const [a, b, c, d] = [jolt(s, l, 1), jolt(s, l, 0.75), jolt(s, l, 0.45), jolt(s, l, 1, true)]; expect(a).toBeGreaterThan(b); expect(b).toBeGreaterThan(c); expect(c).toBeGreaterThan(d); expect(a).toBeLessThanOrEqual(1); }
  });
  it('is harder for a big hit than a drive along the ground, and softer for a block', () => { const [six, drive, block] = [jolt('straightDrive', true, 1), jolt('straightDrive', false, 1), jolt('forwardDefence', false, 1)]; expect(six).toBeGreaterThan(drive); expect(drive).toBeGreaterThan(block); expect([six, drive, block, 0.12].map(ticks)).toEqual([4, 3, 2, 1]); expect(millis(six)).toBe(70); });
  it('is on for saves from before it existed', () => { expect(sanitise({ settings: { muted: true } }).settings.buzz).toBe(true); expect(sanitise({ settings: { buzz: false } }).settings.buzz).toBe(false); });
});
