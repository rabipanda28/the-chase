import { CONFIG } from './config';
import { clamp } from './rng';
import type { HitPath, Vec2 } from './types';

/** World frame: pitch along z, striker's stumps at +10.06, bowler's at -10.06, off side at +x (right-handed batters). */
export const STUMPS_Z = 10.06;
export const CREASE_Z = STUMPS_Z - 1.22;
/** Where the bat meets the ball. */
export const CONTACT: Vec2 = { x: 0, z: CREASE_Z - 0.2 };

export const dirOf = (deg: number): Vec2 => { const a = (deg * Math.PI) / 180; return { x: Math.sin(a), z: -Math.cos(a) }; };
export const angleTo = (p: Vec2) => (Math.atan2(p.x - CONTACT.x, -(p.z - CONTACT.z)) * 180) / Math.PI;
export const angleDiff = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
export const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);

export const insideCircle = (p: Vec2) => {
  const r = CONFIG.fielding.circle;
  if (Math.abs(p.z) <= STUMPS_Z) return Math.abs(p.x) <= r;
  return Math.hypot(p.x, Math.abs(p.z) - STUMPS_Z) <= r;
};

/** Distance from the bat to the rope along an angle. */
export function ropeDistance(deg: number): number {
  const d = dirOf(deg), R = CONFIG.fielding.boundary;
  const b = CONTACT.x * d.x + CONTACT.z * d.z;
  const c = CONTACT.x ** 2 + CONTACT.z ** 2 - R * R;
  return -b + Math.sqrt(b * b - c);
}

/** Ball position t seconds after contact: distance along the line, and height. */
export function along(p: HitPath, t: number): { d: number; h: number } {
  const k = CONFIG.fielding.groundFriction;
  if (p.carry > 0 && t < p.hang) {
    const s = t / p.hang;
    return { d: p.carry * (1.18 * s - 0.18 * s * s), h: p.startHeight * (1 - s) + 4 * (p.apex - p.startHeight * 0.5) * s * (1 - s) };
  }
  const t2 = p.carry > 0 ? t - p.hang : t;
  const d = p.carry + (p.roll / k) * (1 - Math.exp(-k * t2));
  // Skipping bounces that die away.
  let h = 0;
  if (p.carry > 0) {
    let amp = clamp(p.apex * 0.16, 0.15, 1.7), dur = Math.sqrt(amp) * 0.9, u = t2;
    for (let i = 0; i < 5; i++) {
      if (u < dur) { h = amp * 4 * (u / dur) * (1 - u / dur); break; }
      u -= dur; amp *= 0.32; dur = Math.sqrt(amp) * 0.9;
    }
  } else if (t < 0.16) h = p.startHeight * (1 - t / 0.16);
  else { const u = (t - 0.16) / 0.32; if (u < 1) h = 0.22 * 4 * u * (1 - u); }
  return { d, h };
}

export function speedAt(p: HitPath, t: number): number {
  const k = CONFIG.fielding.groundFriction;
  if (p.carry > 0 && t < p.hang) return p.carry / p.hang;
  return p.roll * Math.exp(-k * (t - (p.carry > 0 ? p.hang : 0)));
}

export function ballAt(p: HitPath, t: number): { x: number; y: number; z: number } {
  const { d, h } = along(p, t), v = dirOf(p.angle);
  return { x: CONTACT.x + v.x * d, y: Math.max(0.036, h), z: CONTACT.z + v.z * d };
}
