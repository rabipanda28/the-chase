import { CONFIG } from '../engine/config';

const R = CONFIG.fielding.boundary, G = 9.81, BALL = 0.036, K = CONFIG.fielding.groundFriction;
/** What the ball can meet beyond the field, in metres from the middle. The stadium is built from the same numbers. */
export const GROUND = {
  rope: { r: R, crest: R + 0.22, out: R + 0.44, h: 0.24 },
  boards: { r: R + 5.5, h: 0.98 },
  wall: { r: R + 8.9, h: 2.1 },
  lower: { r: R + 9, y: 1.7, rows: 20, dr: 0.86, dy: 0.44 },
  upper: { r: R + 24.5, y: 14.2, rows: 22, dr: 0.84, dy: 0.62 },
  sight: { z: R + 7.05, x: 5.5, h: 5.9 },
};
export type Bump = 'rope' | 'boards' | 'wall' | 'stand' | 'ground';
export interface Hit { t: number; on: Bump; speed: number; x: number; y: number; z: number }
type P3 = { x: number; y: number; z: number };

/** Height of the terracing under a point. The front of the upper tier hangs over the back of the lower one. */
export function terrace(r: number, y: number): number {
  const T = y > GROUND.upper.y - 1.2 && r >= GROUND.upper.r - 0.5 ? GROUND.upper : GROUND.lower; return T === GROUND.lower && r < GROUND.wall.r + BALL ? 0 : T.y + Math.min(T.rows - 1, Math.max(0, Math.floor((r - T.r) / T.dr))) * T.dy;
}
const BACK = { lower: GROUND.lower.r + GROUND.lower.rows * GROUND.lower.dr - 0.2, upper: GROUND.upper.r + GROUND.upper.rows * GROUND.upper.dr - 0.2 };

/**
 * The ball after it reaches the rope: it kicks up off the cushion, comes back off the boards, the wall and the sight screens, and lands among the seats.
 * Worked out once in small steps, the same way every time, so a replay shows the same thing.
 */
export class Beyond {
  readonly hits: Hit[] = []; private pts: P3[] = []; readonly restAt: number; private static readonly DT = 1 / 120;
  constructor(from: P3, vel: P3, secs = 5) {
    const dt = Beyond.DT, p = { ...from }, v = { ...vel }; let rest = secs, stopped = false; const side = Math.sin(from.x * 12.9 + from.z * 7.7) > 0 ? 1 : -1;
    const hit = (t: number, on: Bump, speed: number) => { const l = this.hits[this.hits.length - 1]; if (speed > 0.6 && !(l && l.on === on && t - l.t < 0.08)) this.hits.push({ t, on, speed, ...p }); };
    for (let i = 0; i * dt <= secs; i++) {
      this.pts.push({ ...p }); if (stopped) continue; const t = i * dt, r0 = Math.hypot(p.x, p.z), ux = p.x / r0, uz = p.z / r0;
      let vr = v.x * ux + v.z * uz, vt = -v.x * uz + v.z * ux; const n = { x: p.x + v.x * dt, y: p.y + v.y * dt, z: p.z + v.z * dt }, r1 = Math.hypot(n.x, n.z), o = GROUND; let floor = 0, turned = false;
      const face = (on: Bump, bounce: number) => { hit(t, on, Math.abs(vr)); vt = vt * 0.8 + side * Math.abs(vr) * 0.07; vr = -vr * bounce; v.y *= 0.5; turned = true; };
      // The rope is a low foam wedge: it throws the ball upwards and takes most of its pace.
      if (p.y < o.rope.h + BALL && r0 < o.rope.r + 0.02 && r1 >= o.rope.r - BALL && vr > 0 && v.y < 1) { hit(t, 'rope', vr); v.y = Math.min(4.2, Math.max(2.4, 1.35 + vr * 0.2) + Math.max(0, -v.y) * 0.3); vr = Math.max(2.2, vr * 0.8); turned = true; }
      else if (p.y < o.rope.h + BALL && r0 > o.rope.out && r1 <= o.rope.out + BALL && vr < 0) face('rope', 0.25);
      for (const [f, on, e] of [[o.boards, 'boards', 0.2], [o.wall, 'wall', 0.2]] as const) if (!turned && p.y < f.h + BALL) { if (r0 <= f.r - BALL && r1 > f.r - BALL) face(on, e); else if (r0 >= f.r + BALL && r1 < f.r + BALL) face(on, e); }
      if (!turned && Math.abs(p.x) < o.sight.x && p.y < o.sight.h && Math.abs(p.z) <= o.sight.z - BALL && Math.abs(n.z) > o.sight.z - BALL) { hit(t, 'boards', Math.abs(v.z)); v.z *= -0.15; v.y *= 0.5; v.x *= 0.5; n.z = p.z; vr = v.x * ux + v.z * uz; vt = -v.x * uz + v.z * ux; }
      // The front of the upper tier.
      if (!turned && p.y > o.upper.y - 3.6 && p.y < o.upper.y + 0.2 && r0 < o.upper.r - 0.5 && r1 >= o.upper.r - 0.5) face('wall', 0.3);
      const back = p.y > o.upper.y - 1.2 ? BACK.upper : BACK.lower; if (!turned && r0 < back && r1 >= back) face('stand', 0.15);
      if (turned) { v.x = ux * vr - uz * vt; v.z = uz * vr + ux * vt; n.x = p.x + v.x * dt; n.z = p.z + v.z * dt; n.y = Math.max(p.y, BALL) + v.y * dt; }
      floor = terrace(Math.hypot(n.x, n.z), p.y);
      v.y -= G * dt;
      if (n.y <= floor + BALL) {
        n.y = floor + BALL;
        if (floor > 0) {
          // Down among people and seats: it loses nearly everything at once.
          if (vr > 0 || v.y < -1) hit(t, 'stand', Math.hypot(vr, v.y)); v.y = v.y < -2.5 ? Math.min(2.6, -v.y * 0.2) : 0; v.x *= -0.12; v.z *= -0.12; if (v.y === 0) { stopped = true; rest = t; }
        } else if (v.y < -0.9) { hit(t, 'ground', -v.y); v.y *= -0.42; v.x *= 0.93; v.z *= 0.93; } else { v.y = 0; const f = Math.exp(-(K + 0.1) * dt); v.x *= f; v.z *= f; if (Math.hypot(v.x, v.z) < 0.15) { stopped = true; rest = t; } }
      }
      p.x = n.x; p.y = n.y; p.z = n.z;
    }
    this.restAt = rest;
  }
  at<T extends P3>(t: number, out: T): T {
    const f = Math.min(this.pts.length - 1, Math.max(0, t / Beyond.DT)), i = Math.min(this.pts.length - 2, Math.floor(f)), a = this.pts[i], b = this.pts[i + 1], q = f - i;
    out.x = a.x + (b.x - a.x) * q; out.y = a.y + (b.y - a.y) * q; out.z = a.z + (b.z - a.z) * q; return out;
  }
}
