import { SHOTS } from '../engine/shots';
import type { ShotId } from '../engine/types';

/** How loud the bat on ball is, 0 to 1. `clean` is 1 off the middle and 0.45 mistimed. A thin edge is a small spike, but always one you can see. */
export function spike(shot: ShotId, lofted: boolean, clean: number, edge = false): number {
  if (edge) return 0.12; const s = SHOTS[shot], swing = s.bat === 'defence' ? 0.4 : s.power * (lofted ? 1 : 0.85); return Math.min(1, Math.max(0.12, swing * clean));
}
/** The sound trace as points for a 240 by 44 polyline: a murmur, with a burst at the middle as tall as the contact was loud. A louder one also rings for longer. */
export function trace(k: number): string {
  const w = 4 + 6 * k, tall = 8 + 12 * k ** 0.7;
  return Array.from({ length: 121 }, (_, i) => { const u = i - 56, near = u < 0 ? 1 + u / 3 : 1 - u / w; return `${i * 2},${(22 + Math.sin(i * 12.9898) * 1.2 + (k && near > 0 ? (i % 2 ? 1 : -1) * tall * near : 0)).toFixed(1)}`; }).join(' ');
}
