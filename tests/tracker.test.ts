import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Delivery, Length } from '../src/engine/types';
import { Flight, PAD } from '../src/render/flight';

const ball = (length: Length, pitchM: number, x: number): Delivery => ({ kind: 'pace', type: 'yorker', label: '', line: 'middle', length, x, move: 0, pitchM, height: 0.1, kph: 141, hitsStumps: true, wide: false, noBall: false, missedPlan: false, reach: 'low' });
/** Which way it is heading across the pitch at a time, in degrees. */
const heading = (f: Flight, t: number) => { const a = f.at(t - 0.0005), b = f.at(t + 0.0005); return (Math.atan2(b.x - a.x, b.z - a.z) * 180) / Math.PI; };

describe('ball tracker', () => {
  it('keeps a yorker on one line from the pad to the stumps', () => {
    for (const pitchM of [0.9, 1.15, 1.39, 1.41, 1.9]) for (const x of [-0.15, 0, 0.3]) for (const from of [-0.7, 0.45]) {
      const d = ball('yorker', pitchM, x), f = new Flight(d, new THREE.Vector3(from, 2.2, -9.14)), pad = f.timeAt(0.18);
      for (const t of [pad - 0.002, pad + 0.002, f.tBounce - 0.002, f.tBounce + 0.002, f.tStumps - 0.002]) expect(Math.abs(heading(f, t))).toBeLessThan(0.3);
      expect(f.at(0).x).toBeCloseTo(from, 9); expect(f.pitch!.x).toBeCloseTo(x, 9); expect(f.at(f.tStumps).x).toBeCloseTo(x, 9);
    }
  });
  it('does not pitch or bounce a yorker that meets the pad first', () => {
    for (const pitchM of [0.9, 1.15, 1.39]) {
      const f = new Flight(ball('yorker', pitchM, 0), new THREE.Vector3(0.45, 2.2, -9.14)), pad = f.timeAt(PAD);
      expect(f.onTheFull('in line')).toBe(true); expect(f.onTheFull('outside leg')).toBe(false);
      expect(f.tracked(pad, true).distanceTo(f.at(pad))).toBeCloseTo(0, 9); expect(f.tracked(f.tStumps, true).distanceTo(f.at(f.tStumps))).toBeCloseTo(0, 9);
      // Straight from the pad: the middle of the projection is the middle of the line.
      const mid = f.at(pad).lerp(f.at(f.tStumps), 0.5); expect(f.tracked((pad + f.tStumps) / 2, true).distanceTo(mid)).toBeCloseTo(0, 9);
    }
    for (const pitchM of [1.41, 1.9]) expect(new Flight(ball('yorker', pitchM, 0), new THREE.Vector3(0.45, 2.2, -9.14)).onTheFull('in line')).toBe(false);
  });
});
