import * as THREE from 'three';
import { CREASE_Z, STUMPS_Z } from '../engine/trajectory';
import type { Delivery, Zone } from '../engine/types';

const G = 9.81;
/** How far in front of the popping crease the ball meets the pad. */
export const PAD = 0.18;
/** Ball flight from the hand to the stumps and on to the keeper. t = 0 is release. */
export class Flight {
  readonly v: number; readonly tBounce: number; readonly tStumps: number; readonly pitch: THREE.Vector3 | null;
  private vy1: number; private vy2: number; private x2: number; private v2: number;
  constructor(readonly d: Delivery, readonly from: THREE.Vector3) {
    this.v = (d.kph / 3.6) * 0.93; this.v2 = this.v * (d.kind === 'pace' ? 0.86 : 0.82);
    if (d.length === 'fullToss') {
      this.pitch = null; this.tBounce = Infinity; this.tStumps = (STUMPS_Z - from.z) / this.v;
      this.vy1 = (d.height - from.y + 0.5 * G * this.tStumps ** 2) / this.tStumps; this.vy2 = 0; this.x2 = d.x;
    } else {
      const pz = STUMPS_Z - d.pitchM, tb = (pz - from.z) / this.v, dt = d.pitchM / this.v2;
      this.x2 = d.x - d.move * Math.min(1, d.pitchM / 6); this.pitch = new THREE.Vector3(this.x2, 0.036, pz); this.tBounce = tb; this.tStumps = tb + dt;
      this.vy1 = (0.036 - from.y + 0.5 * G * tb * tb) / tb; this.vy2 = (d.height - 0.036 + 0.5 * G * dt * dt) / dt;
    }
  }
  at(t: number, out = new THREE.Vector3()): THREE.Vector3 {
    if (t <= this.tBounce) {
      const s = t / Math.min(this.tBounce, this.tStumps);
      // A yorker pitches about where it meets the pad, so a turn at the bounce would look like one off the pad. It comes in bending until it is straight, and stays straight.
      const x = this.d.length === 'yorker' ? this.x2 + (this.from.x - this.x2) * (1 - s) ** 2 : this.from.x + (this.x2 - this.from.x) * s;
      return out.set(x, Math.max(0.036, this.from.y + this.vy1 * t - 0.5 * G * t * t), this.from.z + this.v * t);
    }
    const u = t - this.tBounce, s = u / (this.tStumps - this.tBounce); let y = 0.036 + this.vy2 * u - 0.5 * G * u * u;
    if (y < 0.036) { const land = (2 * this.vy2) / G, w = u - land, vb = this.vy2 * 0.45; y = Math.max(0.036, 0.036 + vb * w - 0.5 * G * w * w); }
    return out.set(this.x2 + (this.d.x - this.x2) * s, y, this.pitch!.z + this.v2 * u);
  }
  /** To a ball tracker, a ball that meets the pad before it bounces has not pitched. Where the umpire has it pitched outside leg, which only a pitched ball can be, the bounce is still shown. */
  onTheFull(pitched: Zone) { return !this.pitch || (this.tBounce >= this.timeAt(PAD) && pitched !== 'outside leg'); }
  /** The tracker's path. One that did not pitch goes on from the pad straight to where it was going, with no bounce. */
  tracked(t: number, full: boolean, out = new THREE.Vector3()): THREE.Vector3 {
    const pad = this.timeAt(PAD);
    return full && t > pad ? this.at(pad, out).lerp(this.at(this.tStumps), (t - pad) / (this.tStumps - pad)) : this.at(t, out);
  }
  /** Time at which the ball reaches a depth in front of the popping crease. */
  timeAt(depth: number): number {
    const z = CREASE_Z - depth;
    return !this.pitch || z <= this.pitch.z ? (z - this.from.z) / this.v : this.tBounce + (z - this.pitch.z) / this.v2;
  }
}
