import * as THREE from 'three';
import { blank, settle, type ArmGoal, type ArmRest } from './arm';

/**
 * Animation core. Every pose source (motion capture clip or keyframed cricket action) produces the same thing:
 * the rotation of each bone relative to the bind pose, in the actor's own space, plus a hip position.
 * That makes any source blendable with any other.
 */
export interface ClipInfo { offset: number; frames: number; fps: number; stride: number; speed: number; root: number[] }
export interface ClipBank { bones: string[]; clips: Record<string, ClipInfo>; data: Int16Array }

export class PoseBuf {
  q: Float32Array;
  hip = new THREE.Vector3();
  bat = new THREE.Vector3();
  batQ = new THREE.Quaternion();
  constructor(n: number) { this.q = new Float32Array(n * 4); for (let i = 0; i < n; i++) this.q[i * 4 + 3] = 1; }
  copy(o: PoseBuf) { this.q.set(o.q); this.hip.copy(o.hip); this.bat.copy(o.bat); this.batQ.copy(o.batQ); }
}

/** Keyframed pose. Actor space: +Z is where the actor faces, +X is their left, metres and degrees. */
export interface Pose {
  hip: number[];      // x y z
  hr: number[];       // hips yaw pitch roll
  ch: number[];       // chest yaw pitch roll
  hd: number[];       // head yaw pitch
  lf: number[];       // left foot x y z yaw pitch(heel up)
  rf: number[];
  lh: number[];       // left hand x y z (free-hand actions)
  rh: number[];
  le: number[];       // elbow direction hints
  re: number[];
  bat: number[];      // grip x y z, blade direction x y z, face normal x y z
  curl: number[];     // finger curl left, right (0 open, 1 fist)
  sw: number[];       // the right arm swung round the shoulder instead of sent to rh: how much, degrees round (0 up, 90 forward, 180 down, 270 back), out to the right, how straight
  sl: number[];       // the same for the left arm, out to the left
}
export interface Key { t: number; p: Partial<Pose>; ease?: 'linear' }
export interface Action { /** How much the last fingers of the bottom hand let go by the time the ball comes: 1 in a block. */ loose?: number; /** How far from the shoulder the grip may be before the body has to follow it: more for the strokes hit with long arms. */ far?: number; /** Hit down on the ball: the bat does not come back up after meeting a low one. */ flat?: boolean; /** A block: the hands go to the height of the ball in good time and the bat is held there after it, not snatched back. */ held?: boolean; /** Hit from a still head, this far to the leg side of where it stood: the arms go to the ball, not the body. */ still?: number; /** Leans back from a ball up at the chest, to free the arms. */ away?: boolean; /** Off the back foot, both feet go across with the body to a ball wide of off stump, and stay there. */ wide?: boolean; /** A punch: the swing stops a little after the ball, at this many seconds into it. */ checked?: number; /** Moves through the keys without easing to a stop at each, and never past one: a foot that is down stays put. */ flow?: boolean; /** How high and how low the hands may go to reach the ball, where a stroke differs from the rest. */ hands?: { top?: number; low?: number; /** How far from the shoulder the grip may be before the body has to follow it: more for the strokes hit with long arms. */ far?: number; /** How much lower the hands go for a ball at the feet, so the bat reaches out to it and the body need not. */ stoop?: number; /** On one knee, where the hands going up never lift the body off it. */ down?: boolean }; /** Down on the back knee, which slides across with the body. */ kneel?: boolean; /** How much of the way the back foot goes across with the body to a wide ball, 0 to 1. */ drag?: number; /** Degrees the chest bends over a ball at the feet, so the batter does not have to squat for it. */ fold?: number; /** The front foot strides out to the pitch of the ball with the body. */ stride?: boolean; /** Room for the bat beside the front leg: how many degrees the front knee opens away from the ball, and how much wider of its line the foot lands. */ room?: [number, number]; dur: number; keys: Key[]; usesBat?: boolean; loop?: boolean; /** Bat held out in the right hand, pointing along the direction given in `bat`. */ carry?: boolean; /** Along the ground on the body, so the feet are free to drag. */ prone?: boolean; /** For the bat: how each elbow turns and how each hand sits on the handle, and how far its face is turned from the way the keys have it, every GRIP_STEP seconds. */ arms?: { L: number[]; R: number[]; B: number[] } }
export const GRIP_STEP = 0.025;
/** Seconds of the full swing that a punch still makes after the ball. Any more and nobody can tell them apart. */
const RUN_ON = 0.07;
/** Where a checked stroke has got to: it runs as usual up to the ball and then comes gently to a stop, never going on into the big finish. */
export const checkedAt = (a: Action, t: number) => (a.checked === undefined || t <= a.checked ? t : a.checked + RUN_ON * (1 - Math.exp(-(t - a.checked) / RUN_ON)));
/** One row out of every `of` at time t, run through smoothly: eased to a stop at every step, the hands went in little jerks. */
function along(v: number[], of: number, a: Action, t: number, out: number[]) {
  const n = v.length / of, u = Math.min(n - 1, Math.max(0, (a.loop ? t % a.dur : t) / GRIP_STEP)), i = Math.min(n - 1, Math.floor(u)), j = Math.min(n - 1, i + 1), q = u - i, V = (r: number, k: number) => v[Math.max(0, Math.min(n - 1, r)) * of + k];
  for (let k = 0; k < of; k++) { const p0 = V(i, k), p1 = V(j, k), lean = (x: number, y: number, z: number) => ((y - x) * (z - y) > 0 ? (z - x) / 2 : 0), m0 = lean(V(i - 1, k), p0, p1), m1 = lean(p0, p1, V(j + 1, k)), c = 3 * (p1 - p0) - 2 * m0 - m1, d = 2 * (p0 - p1) + m0 + m1; out[k] = (p0 + q * (m0 + q * (c + q * d))) * (Math.PI / 180); } return out;
}
/** Elbow turn, hand round the handle and hand along it at time t, in radians. And with `B`, how far the face of the bat is turned. */
export function sampleArms(a: Action, t: number, s: 'L' | 'R' | 'B', out: number[]) {
  const v = a.arms?.[s]; if (!v?.length) { if (s === 'B') out[0] = 0; else { out[0] = 0; out[1] = 330 * (Math.PI / 180); out[2] = 0.7; } return out; } return along(v, s === 'B' ? 1 : 3, a, t, out);
}

export const NEUTRAL: Pose = {
  hip: [0, 0.89, 0], hr: [0, 0, 0], ch: [0, 4, 0], hd: [0, 4],
  lf: [0.12, 0, 0, 10, 0], rf: [-0.12, 0, 0, -10, 0],
  lh: [0.3, 0.86, 0.12], rh: [-0.3, 0.86, 0.12], le: [0.5, -0.3, -0.8], re: [-0.5, -0.3, -0.8],
  bat: [0, 0.86, 0.2, 0, -1, 0, 0, 0, 1], curl: [0.35, 0.35], sw: [0, 0, 0, 0.98], sl: [0, 0, 0, 0.98],
};
const KEYS = Object.keys(NEUTRAL) as (keyof Pose)[];

/** Catmull-Rom through the keys, with values carried forward when a key leaves them out. */
export function sampleAction(a: Action, t: number, out: Pose): Pose {
  const full = resolve(a), n = full.length;
  if (a.loop) t %= a.dur;
  let i = 0;
  while (i < n - 2 && t >= full[i + 1].t) i++;
  const k1 = full[i], k2 = full[Math.min(n - 1, i + 1)], k0 = full[Math.max(0, i - 1)], k3 = full[Math.min(n - 1, i + 2)];
  const span = Math.max(1e-5, k2.t - k1.t), s = Math.min(1, Math.max(0, (t - k1.t) / span)), s2 = s * s, s3 = s2 * s;
  if (a.flow) {
    const slope = (x: number, y: number, h: number, k: number) => (x * y <= 0 ? 0 : (3 * (h + k)) / ((2 * k + h) / x + (k + 2 * h) / y));
    const h0 = k1.t - k0.t, h2 = k3.t - k2.t;
    for (const key of KEYS) { const o = out[key], a0 = k0.p[key], a1 = k1.p[key], a2 = k2.p[key], a3 = k3.p[key]; for (let j = 0; j < o.length; j++) {
      const d = (a2[j] - a1[j]) / span, m1 = (h0 > 0 ? slope((a1[j] - a0[j]) / h0, d, h0, span) : d) * span, m2 = (h2 > 0 ? slope(d, (a3[j] - a2[j]) / h2, span, h2) : d) * span;
      o[j] = (2 * s3 - 3 * s2 + 1) * a1[j] + (s3 - 2 * s2 + s) * m1 + (-2 * s3 + 3 * s2) * a2[j] + (s3 - s2) * m2;
    } }
    return out;
  }
  for (const key of KEYS) {
    const o = out[key], a0 = k0.p[key], a1 = k1.p[key], a2 = k2.p[key], a3 = k3.p[key];
    for (let j = 0; j < o.length; j++) {
      const m1 = k1.t > k0.t ? ((a2[j] - a0[j]) / (k2.t - k0.t || 1)) * span : 0;
      const m2 = k3.t > k2.t ? ((a3[j] - a1[j]) / (k3.t - k1.t || 1)) * span : 0;
      o[j] = (2 * s3 - 3 * s2 + 1) * a1[j] + (s3 - 2 * s2 + s) * m1 * 0.8 + (-2 * s3 + 3 * s2) * a2[j] + (s3 - s2) * m2 * 0.8;
    }
  }
  return out;
}
const cache = new WeakMap<Action, { t: number; p: Pose }[]>();
function resolve(a: Action) {
  let r = cache.get(a);
  if (!r) {
    let cur: Pose = NEUTRAL;
    r = a.keys.map((k) => { cur = { ...cur, ...k.p } as Pose; return { t: k.t, p: cur }; });
    cache.set(a, r);
  }
  return r;
}
export const clonePose = (): Pose => structuredClone(NEUTRAL);

const D = Math.PI / 180;
const e = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3();
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();

/** Rotation that takes frame (dirA, sideA) to (dirB, sideB). */
function frameQ(dirA: THREE.Vector3, sideA: THREE.Vector3, dirB: THREE.Vector3, sideB: THREE.Vector3, out: THREE.Quaternion) {
  basis(dirA, sideA, m1); basis(dirB, sideB, m2);
  return out.setFromRotationMatrix(m2.multiply(m1.transpose()));
}
function basis(dir: THREE.Vector3, side: THREE.Vector3, m: THREE.Matrix4) {
  X.copy(dir).normalize(); Y.copy(side).addScaledVector(X, -side.dot(X));
  if (Y.lengthSq() < 1e-8) Y.set(X.y, -X.x, 0.01).cross(X);
  Y.normalize(); Z.crossVectors(X, Y);
  return m.makeBasis(X, Y, Z);
}

/** What the body must do to reach a ball: how far the hips go from the stroke as authored, and which way the blade tilts. */
export interface Across { /** The feet go with the body to a wide ball. */ wide?: boolean; /** Settles a stroke whose bat comes round with the line of the ball. */ swing?: boolean; /** How much of the way down to a low ball the bat still keeps, once it has gone, and how far down that was. */ stay?: number; drop?: number; /** How far that has come in since the ball was hit, 0 to 1. */ ease?: number; /** How much of the way up to a high ball the hands still keep: they come down with the swing, not in a snatch. */ hold?: number; /** How much of the ground made was only to bring the head over the ball. */ eye?: number; /** Where a ball low enough to meet the front foot goes by, across the pitch from the batter's place. */ line?: number; /** How far the front foot has gone across with the body, 0 to 1. */ tread?: number; /** A stride drawn from the ball: how far from where it is drawn the front foot lands, across and down the pitch, and how much of the way it has gone. */ foot?: { x: number; z: number } | null; gone?: number; /** On one knee, how much of the way up to a high ball the hands have gone: ahead of the swing, or they would have to leap there in the last of it. */ rise?: number; /** How high the hands are at contact. */ top?: number; /** Degrees the front knee opens to let the bat past. */ open?: number; /** How much longer the stride is than drawn. */ reach?: number; by: THREE.Vector3; /** How far the back knee has gone across, 0 to 1. */ slide?: number; hands?: Action['hands']; /** What the ball changed about the stroke at contact: where the hands are and which way the blade points. */ grip: THREE.Vector3; turn: THREE.Quaternion }
export const BAT_SWEET = 0.66;
/** Round a bat handle: how far each joint of the four fingers is bent from a flat hand, first finger to last, in degrees, and which way each bone of the thumb points: along the hand, towards the first finger, and out of the palm. */
const WRAP = [[20, 95, 125], [55, 120, 160], [60, 110, 150], [50, 105, 130]], THUMB = [[19, 10, 20], [15, 3, 26], [26, -3, 5]];
/** Handle top to toe. */
const BAT_TOE = 0.86;

export class Rig {
  readonly names: string[];
  private bones: THREE.Bone[];
  private restQ: THREE.Quaternion[] = [];
  readonly restP: THREE.Vector3[] = [];
  private parent: number[];
  private rootQ = new THREE.Quaternion();
  private rootM = new THREE.Matrix4();
  private pos: THREE.Vector3[];
  private Q: THREE.Quaternion[];
  private idx: Record<string, number>;
  private W: THREE.Quaternion[];

  constructor(group: THREE.Object3D, names: string[]) {
    this.names = names;
    group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const byName: Record<string, THREE.Bone> = {};
    group.traverse((o) => { if ((o as THREE.Bone).isBone) byName[clean(o.name)] = o as THREE.Bone; });
    this.bones = names.map((n) => { const b = byName[clean(n)]; if (!b) throw new Error(`Bone missing from character model: ${n}`); return b; });
    this.idx = Object.fromEntries(names.map((n, i) => [n.replace('Bip01 ', ''), i]));
    this.parent = this.bones.map((b) => this.bones.indexOf(b.parent as THREE.Bone));
    for (const b of this.bones) {
      const m = new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld), p = new THREE.Vector3(), q = new THREE.Quaternion();
      m.decompose(p, q, v1); this.restQ.push(q.clone()); this.restP.push(p.clone());
    }
    const pm = new THREE.Matrix4().multiplyMatrices(inv, this.bones[0].parent!.matrixWorld);
    pm.decompose(v1, this.rootQ, v2); this.rootQ.invert(); this.rootM.copy(pm).invert();
    this.pos = names.map(() => new THREE.Vector3());
    this.Q = names.map(() => new THREE.Quaternion());
    this.W = names.map(() => new THREE.Quaternion());
  }
  i(n: string) { return this.idx[n]; }
  bone(n: string) { return this.bones[this.idx[n]]; }

  /** A node that follows a bone but is authored in bind-pose space. */
  mount(boneName: string): THREE.Object3D {
    const b = this.bone(boneName), o = new THREE.Object3D(), i = this.idx[boneName];
    const s = new THREE.Vector3(); b.getWorldScale(s);
    const rest = new THREE.Matrix4().compose(this.restP[i], this.restQ[i], new THREE.Vector3(0.01, 0.01, 0.01));
    o.matrixAutoUpdate = false; o.matrix.copy(rest.invert()); b.add(o);
    return o;
  }

  clip(bank: ClipBank, name: string, t: number, loop: boolean, out: PoseBuf) {
    const c = bank.clips[name], n = c.frames - 1, dur = n / c.fps;
    let u = loop ? ((t % dur) + dur) % dur : Math.min(Math.max(t, 0), dur);
    u *= c.fps; const f = Math.min(n - 1, Math.floor(u)), s = u - f, w = c.stride / 2, o0 = c.offset / 2 + f * w, o1 = o0 + w, d = bank.data, nb = bank.bones.length;
    for (let b = 0; b < nb; b++) {
      const k = b * 4; let dot = 0;
      for (let j = 0; j < 4; j++) dot += d[o0 + k + j] * d[o1 + k + j];
      const sg = dot < 0 ? -1 : 1; let len = 0;
      for (let j = 0; j < 4; j++) { const x = d[o0 + k + j] * (1 - s) + d[o1 + k + j] * s * sg; out.q[k + j] = x; len += x * x; }
      len = 1 / Math.sqrt(len || 1); for (let j = 0; j < 4; j++) out.q[k + j] *= len;
    }
    const h = nb * 4;
    out.hip.set(d[o0 + h] * (1 - s) + d[o1 + h] * s, d[o0 + h + 1] * (1 - s) + d[o1 + h + 1] * s, d[o0 + h + 2] * (1 - s) + d[o1 + h + 2] * s).multiplyScalar(1e-4);
  }

  private set(i: number, q: THREE.Quaternion, out: PoseBuf) { this.Q[i].copy(q); q.toArray(out.q, i * 4); }
  private place(i: number) { const p = this.parent[i]; this.pos[i].copy(this.restP[i]).sub(this.restP[p]).applyQuaternion(this.Q[p]).add(this.pos[p]); }

  /** Full-body IK from a keyframed pose. batTarget, if given, pulls the bat's sweet spot onto the ball by the given weight. across is the ground the body has to make to reach it, and move how much of that it has made. */
  solve(p: Pose, usesBat: boolean, out: PoseBuf, arms: { L: number[]; R: number[]; B: number[] } | null, batTarget?: THREE.Vector3, weight = 0, across?: Across, move = 0, went?: Across, long = 0.52) {
    const I = this.idx, hipQ = q1.setFromEuler(e.set(p.hr[1] * D, p.hr[0] * D, p.hr[2] * D, 'YXZ')).clone();
    const chQ = q2.setFromEuler(e.set(p.ch[1] * D, p.ch[0] * D, p.ch[2] * D, 'YXZ')).clone();
    const hdQ = q3.setFromEuler(e.set(p.hd[1] * D, p.hd[0] * D, 0, 'YXZ')).clone();
    const hip = this.pos[0].set(p.hip[0], p.hip[1], p.hip[2]);

    let grip: THREE.Vector3 | null = null; const dir = new THREE.Vector3(), nrm = new THREE.Vector3();
    /** Swings the hands and blade towards the ball by the given weight. */
    const aim = (grip: THREE.Vector3, dir: THREE.Vector3, weight: number) => {
      if (!batTarget || weight <= 0) return;
      // The hands stay between knee and shoulder, and near the height the stroke is played at: for a lower ball the toe drops, not the batter into a squat. A ball too high for the stroke tilts the bat across rather than throwing the arms up.
      const least = -((went?.hands?.top ?? 1.24) - batTarget.y) / BAT_SWEET, low = (went?.hands?.low ?? Math.max(0.55, Math.min(p.bat[1], 1.3) - 0.25)) - (went?.hands?.stoop ?? 0) * (1 - THREE.MathUtils.smoothstep(batTarget.y, 0.1, 0.5)), most = (batTarget.y - low) / BAT_SWEET, y = THREE.MathUtils.clamp(dir.y, Math.min(least, 0.75), Math.max(-0.97, Math.min(0.97, Math.max(most, least))));
      const off = Math.abs(y - dir.y);
      if (off > 0.001) {
        v3.set(dir.x, 0, dir.z); if (v3.length() < 0.25) v3.set(batTarget.x - p.hip[0], 0, batTarget.z - p.hip[2]); v3.normalize();
        v3.multiplyScalar(Math.sqrt(1 - y * y)); v3.y = y; dir.lerp(v3, weight * Math.min(1, off / 0.12)).normalize();
      }
      // A ball at the feet is dug out with the toe, so the blade never goes into the pitch.
      const on = dir.y < -0.05 ? THREE.MathUtils.clamp(BAT_TOE - (batTarget.y - 0.02) / -dir.y, BAT_SWEET, BAT_TOE - 0.02) : BAT_SWEET;
      grip.lerp(v1.copy(batTarget).addScaledVector(dir, -on).addScaledVector(v2.copy(nrm).normalize(), -0.05), weight);
    };
    if (usesBat) { grip = new THREE.Vector3(p.bat[0], p.bat[1], p.bat[2]); dir.set(p.bat[3], p.bat[4], p.bat[5]).normalize(); nrm.set(p.bat[6], p.bat[7], p.bat[8]); }
    const torso = () => {
      this.set(0, hipQ, out);
      for (const [n, s] of [['Spine', 0.25], ['Spine1', 0.62], ['Spine2', 1]] as const) { const i = I[n]; this.place(i); this.set(i, v0q.copy(hipQ).slerp(chQ, s), out); }
      this.place(I['Neck']); this.set(I['Neck'], v0q.copy(chQ).slerp(hdQ, 0.5), out);
      this.place(I['Head']); this.set(I['Head'], hdQ, out);
      for (const s of ['L', 'R']) { const c = I[`${s} Clavicle`]; this.place(c); this.set(c, chQ, out); this.place(I[`${s} UpperArm`]); }
    };
    torso();
    // Lean in if the hands cannot reach the bat.
    const far = (across ?? went)?.hands?.far ?? long, down = (across ?? went)?.hands?.down, lean = (grip: THREE.Vector3, dir: THREE.Vector3) => {
      // After a cut or a pull at a low ball the hips go forward after the hands rather than sitting down after them.
      const sit = 1 - (across?.swing ? 0.4 : 0.65) * (across?.stay ?? 0);
      for (let k = 0; k < 2; k++) {
        v3.copy(grip).addScaledVector(dir, 0.08).sub(this.pos[I['L UpperArm']]); const a = v3.length() - far;
        v4.copy(grip).addScaledVector(dir, 0.2).sub(this.pos[I['R UpperArm']]); const b = v4.length() - far;
        const w = a > b ? v3 : v4, over = Math.max(a, b);
        if (over > 0) { w.normalize(); hip.x += w.x * over * 0.8; hip.z += w.z * over * 0.8; hip.y = Math.max(0.42, hip.y + (down ? Math.min(0, w.y) : w.y) * over * 0.5 * (w.y < 0 ? sit : 1)); torso(); }
      }
    };
    /**
     * Two hands on one bat can only be in front of the chest. The shoulders turn after them first; then whatever is still beside or behind the ribs
     * is brought round to the front, by the hands in the swing and by the body when the bat has to be where the ball is.
     */
    const local = new THREE.Vector3(), mid = new THREE.Vector3(), front = (grip: THREE.Vector3, dir: THREE.Vector3, weight: number) => {
      const see = () => local.copy(grip).addScaledVector(dir, 0.135).sub(mid.copy(this.pos[I['L UpperArm']]).add(this.pos[I['R UpperArm']]).multiplyScalar(0.5)).applyQuaternion(v0q.copy(chQ).invert());
      see(); const az = Math.atan2(local.x, Math.max(local.z, 0.14)), turn = Math.sign(az) * 36 * D * (1 - Math.exp(-Math.max(0, Math.abs(az) - 0.45) / 0.6));
      if (turn) { chQ.premultiply(v0q.setFromAxisAngle(v3.set(0, 1, 0), turn)); hipQ.premultiply(v0q.setFromAxisAngle(v3, turn * 0.4)); torso(); }
      for (let k = 0; k < 2; k++) {
        see(); const x = THREE.MathUtils.clamp(local.x, -0.27, 0.3), least = 0.33 - 0.09 * (x / 0.3) ** 2, z = local.z + Math.log1p(Math.exp((least - local.z) * 40)) / 40; v4.set(x - local.x, 0, z - local.z).applyQuaternion(chQ);
        if (!k) grip.addScaledVector(v4, 1 - weight); if (weight > 0) { hip.x -= v4.x * weight * 0.8; hip.z -= v4.z * weight * 0.8; torso(); } else break;
      }
    };
    if (grip) {
      if (across && move) {
        // The body covers the ground ahead of the bat, hands and all.
        hip.addScaledVector(across.by, move); grip.addScaledVector(across.by, move); torso();
      }
      if (across) {
        // What the ball changes about the stroke is settled once, for the moment of contact, then comes in and goes out smoothly. Aimed afresh every frame, the blade flicked over and the body jolted after the hands.
        const drawn = grip.y + dir.y * BAT_SWEET; grip.addScaledVector(across.grip, weight); grip.y += across.grip.y * Math.max(0, (across.hold ?? 0) - weight); dir.applyQuaternion(v0q.identity().slerp(across.turn, weight)); /* Never above where they meet the ball: added to a bat still up in its swing, this put both arms in front of the face. */ if (across.rise) grip.y += Math.max(0, Math.min(Math.max(0, across.grip.y) * Math.max(0, across.rise - weight), (across.top ?? 9) - grip.y));
        if (across.stay) grip.y -= Math.max(0, grip.y - Math.max(0.66, drawn + (across.drop ?? 0) * across.stay - dir.y * BAT_SWEET)) * (across.ease ?? 1); grip.y = Math.max(grip.y, 0.02 - dir.y * BAT_TOE);
      } else {
        if (went) { went.grip.copy(grip); v4.copy(dir); if (went.swing && batTarget) dir.applyAxisAngle(v3.set(0, 1, 0), THREE.MathUtils.clamp((batTarget.x + 0.38) * 1.25, went.hands?.stoop ? -0.45 : 0, 0.7)); /* The straighter the ball, the more the bat points down the pitch: pointing across, it would put the hands out to leg and take the body with them. */ went.drop = batTarget ? Math.min(0, batTarget.y - grip.y - dir.y * BAT_SWEET) : 0; }
        aim(grip, dir, weight); if (went) { went.top = grip.y; went.grip.sub(grip).negate(); went.turn.setFromUnitVectors(v4, dir); }
      }
      went?.by.copy(hip); lean(grip, dir); front(grip, dir, batTarget ? weight : 0); if (across) grip.y = Math.max(grip.y, 0.02 - dir.y * BAT_TOE); /* Bringing the hands round in front can lower them. */ lean(grip, dir); if (went) { went.by.sub(hip).negate(); went.grip.sub(went.by); }
    }
    const stride = THREE.MathUtils.smoothstep(p.lf[2] - p.rf[2], 0.3, 0.5);
    // A back foot already up on its toe trails after the hips. Left where it was, it would drag them down onto the front knee.
    if (grip && p.rf[4] > 2) {
      const i = I['R Thigh'], rf = p.rf; this.place(i); const at = this.pos[i], up = at.y - rf[1] - 0.1 - Math.sin(rf[4] * D) * 0.13, far = Math.sqrt(Math.max(0.01, 0.78 ** 2 - up * up)), x = rf[0] - at.x, z = rf[2] - at.z, now = Math.hypot(x, z);
      if (now > far) { const k = (1 - far / now) * Math.min(1, (rf[4] - 2) / 14); p = { ...p, rf: [rf[0] - x * k, rf[1], rf[2] - z * k, rf[3], rf[4]] }; }
    }
    // To a wide ball off the front foot, that foot strides across with the body. Left behind, it had the batter toppling sideways over it.
    if (grip && across?.foot) { const k = across.gone ?? 0; p = { ...p, lf: [p.lf[0] + across.foot.x * k, p.lf[1], p.lf[2] + across.foot.z * k, p.lf[3], p.lf[4]] }; }
    else if (grip && across?.tread && stride) { const by = Math.min(0, across.by.x + 0.06) * across.tread * stride; if (by) p = { ...p, lf: [p.lf[0] + by, p.lf[1], p.lf[2], p.lf[3], p.lf[4]] }; }
    // To one down the leg side both feet step across, the back one not quite so far. With the feet left on off stump the hips sagged out to leg over nothing. The front one lands inside the line, out of the way of the ball and the bat.
    if (grip && across?.tread && !across.foot && across.by.x > 0.06) { const by = across.by.x - 0.06, k = across.tread, up = Math.sin(Math.PI * k) * Math.min(0.07, by * 0.25); p = { ...p, lf: [p.lf[0] + Math.max(0, Math.min(by, (across.line ?? 9) - 0.19 - p.lf[0])) * k, p.lf[1], p.lf[2], p.lf[3], p.lf[4]], rf: [p.rf[0] + by * 0.8 * k, p.rf[1] + up, p.rf[2], p.rf[3], p.rf[4]] }; }
    // Blocking a wide one off the back foot, the back foot goes across to it and the front one follows. With the feet left at home the batter toppled sideways out to the ball.
    if (grip && across?.wide && across.by.x < -0.06) { const by = across.by.x + 0.06, k = across.tread!, step = (from: number) => { const q = THREE.MathUtils.smoothstep(k, from, from + 0.7); return [by * 0.95 * q, Math.sin(Math.PI * q) * Math.min(0.09, -by * 0.25)]; }, [rx, ry] = step(0), [lx, ly] = step(0.3); p = { ...p, lf: [p.lf[0] + lx, p.lf[1] + ly, p.lf[2], p.lf[3], p.lf[4]], rf: [p.rf[0] + rx, p.rf[1] + ry, p.rf[2], p.rf[3], p.rf[4]] }; }
    // And as far down the pitch as the body goes, so the head and the front knee are over the foot. With the foot left at the crease the batter hung out over it from the waist.
    if (grip && across?.reach && !across.foot) p = { ...p, lf: [p.lf[0], p.lf[1], p.lf[2] + across.reach * across.tread!, p.lf[3], p.lf[4]] };
    if (grip && across?.slide) { const by = Math.min(0, across.by.x - (across.eye ?? 0) + 0.06) * across.slide * 0.8; if (by) p = { ...p, rf: [p.rf[0] + by, p.rf[1], p.rf[2], p.rf[3], p.rf[4]] }; }
    // Keep the hips within reach of the feet.
    for (const [s, f] of [['L', p.lf], ['R', p.rf]] as const) {
      this.place(I[`${s} Thigh`]);
      v1.set(f[0], f[1] + 0.1 + Math.sin(Math.max(0, f[4]) * D) * 0.13, f[2]).sub(this.pos[I[`${s} Thigh`]]);
      const over = v1.length() - 0.788; if (over > 0) { hip.y += v1.normalize().y * over; torso(); }
    }
    for (const [s, f] of [['L', p.lf], ['R', p.rf]] as const) {
      const heel = Math.sin(Math.max(0, f[4]) * D) * 0.13, yaw = f[3] * D;
      const ankle = v5.set(f[0] - Math.sin(yaw) * heel * 0.3, f[1] + 0.1 + heel, f[2] - Math.cos(yaw) * heel * 0.3);
      // The knee faces the way the front of the hips does: face down in a dive, that is at the ground, pads and all.
      const knee = v4.set(Math.sin(yaw) * 0.8 + Math.sin(p.hr[0] * D) * 0.35 + (s === 'L' ? 1 : -1) * 0.12 * Math.cos(p.hr[0] * D), 0.15 - 1.5 * THREE.MathUtils.smoothstep(p.hr[1], 42, 74), Math.cos(yaw) * 0.8 + Math.cos(p.hr[0] * D) * 0.35);
      if (s === 'L' && across?.open) knee.applyAxisAngle(v1.set(0, 1, 0), across.open * (across.tread ?? 0) * D);
      this.limb(`${s} Thigh`, `${s} Calf`, `${s} Foot`, ankle, knee, out);
      const fq = v0q.setFromEuler(e.set(f[4] * D, yaw, 0, 'YXZ')); this.set(I[`${s} Foot`], fq, out);
      this.place(I[`${s} Toe0`]); this.set(I[`${s} Toe0`], q1.setFromEuler(e.set(f[4] > 0 ? 0 : f[4] * D, yaw, 0, 'YXZ')), out);
    }
    if (grip) {
      // The face turns with the hands.
      dir.normalize(); nrm.addScaledVector(dir, -nrm.dot(dir)).normalize(); if (arms) nrm.applyAxisAngle(dir, arms.B[0]);
      out.bat.copy(grip); batQuat(dir, nrm, out.batQ);
      // Top hand is the left, bottom hand the right (right-handed batter).
      for (const [s, along] of [['L', 0.08], ['R', 0.19]] as const) {
        const at = new THREE.Vector3().copy(grip).addScaledVector(dir, along), k = s === 'L' ? 1 : -1; this.shoulder(s, at, chQ, out);
        const goal: ArmGoal = (this.goals[s] = { side: k, shoulder: this.pos[I[`${s} UpperArm`]].clone(), at, dir: dir.clone().normalize(), face: nrm.clone(), chest: chQ, hint: new THREE.Vector3(0.5 * k, -0.9, -0.2).applyQuaternion(chQ) });
        const u = I[`${s} UpperArm`], f = I[`${s} Forearm`], h = I[`${s} Hand`], a = settle(this.armRest(s), goal, arms?.[s] ?? [0, 0, 0.8], this.arm, arms && this.step > 0 ? { off: this.strays[s], step: this.step } : undefined);
        this.set(u, a.upperQ, out); this.pos[f].copy(a.elbow); this.set(f, a.foreQ, out); this.place(h); this.set(h, a.handQ, out); this.fist(s, out);
        // The two bones of a forearm share the roll of the hand along their length, so the skin does not wring at the wrist.
        const w = new THREE.Vector3().copy(this.pos[h]).sub(this.pos[f]).normalize(); this.set(f, v0q.setFromAxisAngle(w, a.roll * D * 0.6).multiply(this.Q[f]), out);
      }
    } else {
      for (const [s, h, hint, c] of [['L', p.lh, p.le, p.curl[0]], ['R', p.rh, p.re, p.curl[1]]] as const) {
        const to = v5.set(h[0], h[1], h[2]).clone(), swing = s === 'R' ? p.sw : p.sl, loose = Math.min(1, Math.max(0, swing[0])); if (loose > 0.001) { const [w, deg, out1, far] = swing, r = deg * D, at = new THREE.Vector3(s === 'R' ? -out1 : out1, Math.cos(r), Math.sin(r)).normalize(), u = I[`${s} UpperArm`], f = I[`${s} Forearm`], len = (this.restP[f].distanceTo(this.restP[u]) + this.restP[I[`${s} Hand`]].distanceTo(this.restP[f])) * far; this.place(this.idx[`${s} Clavicle`]); this.place(u); const near = this.pos[u].clone().addScaledVector(at, len); this.shoulder(s, near, chQ, out); to.lerp(near.copy(this.pos[u]).addScaledVector(at, len), w); } else this.shoulder(s, to, chQ, out); this.limb(`${s} UpperArm`, `${s} Forearm`, `${s} Hand`, to, this.elbow(s, v4.fromArray(hint), chQ, 0.3), out, 0.004 - 0.0034 * loose, { chest: chQ, much: loose });
        const i = I[`${s} Hand`]; this.set(i, v0q.copy(this.Q[I[`${s} Forearm`]]), out); this.curl(s, c, out);
      }
    }
    out.hip.copy(hip);
  }

  /** Lifts and draws the shoulder towards where the hand is going, as a real one moves, so the arm does not look pinned on. */
  private shoulder(s: string, target: THREE.Vector3, chQ: THREE.Quaternion, out: PoseBuf) {
    const c = this.idx[`${s} Clavicle`], g = s === 'L' ? 1 : -1; this.place(c); this.set(c, chQ, out); const u = this.idx[`${s} UpperArm`]; this.place(u);
    const d = new THREE.Vector3().copy(target).sub(this.pos[u]), up = THREE.MathUtils.clamp((d.y + 0.12) / 0.6, -0.2, 1) * 24 * D; d.applyQuaternion(q3.copy(chQ).invert());
    const fwd = THREE.MathUtils.clamp(d.z / 0.5, -0.6, 1) * 15 * D, across = THREE.MathUtils.clamp((-d.x * g) / 0.4, 0, 1) * 9 * D;
    this.set(c, v0q.copy(chQ).multiply(q3.setFromEuler(e.set(0, -g * (fwd + across), g * up, 'YXZ'))), out); this.place(u);
  }
  /** Elbows hang down and a little out unless a stroke really needs them elsewhere. */
  private elbow(s: string, hint: THREE.Vector3, chQ: THREE.Quaternion, natural: number) {
    const n = new THREE.Vector3(s === 'L' ? 0.5 : -0.5, 0, -0.2).applyQuaternion(chQ); n.y -= 0.9; return hint.normalize().multiplyScalar(1 - natural).addScaledVector(n.normalize(), natural);
  }
  /** How far each arm strayed from its plan in the last frame, and how much that may change in the next, in radians. */
  readonly strays = { L: [NaN, NaN, NaN], R: [NaN, NaN, NaN] }; step = 0;
  /** What the arms were last asked to do, for the tool that plans them. */
  goals: Partial<Record<'L' | 'R', ArmGoal>> = {}; private arm = blank(); private rests: Partial<Record<'L' | 'R', ArmRest>> = {};
  armRest(s: 'L' | 'R'): ArmRest { return (this.rests[s] ??= (() => { const P = (n: string) => this.restP[this.idx[`${s} ${n}`]], h = this.handRest(s); return { upper: P('Forearm').clone().sub(P('UpperArm')), fore: P('Hand').clone().sub(P('Forearm')), finger: h.finger, across: h.across, palm: h.palm }; })()); }
  private limb(a: string, b: string, c: string, target: THREE.Vector3, hint: THREE.Vector3, out: PoseBuf, /** How far short of dead straight it stops. */ slack = 0.004, /** For an arm: it rolls in the shoulder only as far as a real one does. Always for one swung right round, and for any other before the sleeve would tear. */ free?: { chest: THREE.Quaternion; much: number }) {
    const I = this.idx, ia = I[a], ib = I[b], ic = I[c];
    this.place(ia);
    const A = this.pos[ia], rA = v1.copy(this.restP[ib]).sub(this.restP[ia]), rB = v2.copy(this.restP[ic]).sub(this.restP[ib]);
    const la = rA.length(), lb = rB.length(), to = v3.copy(target).sub(A), dist = Math.min(Math.max(to.length(), Math.abs(la - lb) + 0.02), la + lb - slack);
    to.normalize();
    const pole = new THREE.Vector3().copy(hint).addScaledVector(to, -hint.dot(to)); if (pole.lengthSq() < 1e-6) pole.set(0, 0, 1); pole.normalize();
    const cosA = (la * la + dist * dist - lb * lb) / (2 * la * dist), sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const mid = new THREE.Vector3().copy(A).addScaledVector(to, la * cosA).addScaledVector(pole, la * sinA), end = new THREE.Vector3().copy(A).addScaledVector(to, dist);
    // Hinge axis in the bind pose and in the target pose.
    const h0 = new THREE.Vector3().crossVectors(rA, rB).normalize(), u = new THREE.Vector3().copy(mid).sub(A), w = new THREE.Vector3().copy(end).sub(mid);
    const h1 = new THREE.Vector3().crossVectors(to, pole).negate(); // bends towards the pole
    h1.crossVectors(u, w); if (h1.lengthSq() < 1e-7) h1.crossVectors(pole, to); h1.normalize();
    frameQ(rA, h0, u, h1, v0q);
    if (free) {
      // The roll that the bend of the elbow asks for, over and above just pointing the arm. On a straight arm that can be half a turn, which wrings the sleeve to a point.
      const plain = new THREE.Quaternion().setFromUnitVectors(rA.clone().normalize(), u.clone().normalize().applyQuaternion(new THREE.Quaternion().copy(free.chest).invert())).premultiply(free.chest), ax = u.clone().normalize();
      const d = new THREE.Quaternion().copy(v0q).multiply(plain.clone().invert()), turn = 2 * Math.atan2(d.x * ax.x + d.y * ax.y + d.z * ax.z, d.w), roll = Math.atan2(Math.sin(turn), Math.cos(turn)), much = Math.max(free.much, THREE.MathUtils.smoothstep(Math.abs(roll), 1.6, 2.4)), eased = new THREE.Quaternion().setFromAxisAngle(ax, Math.sin(roll) * 0.7).multiply(plain);
      const upper = v0q.clone().slerp(eased, much), fore = frameQ(rB, h0, w, h1, new THREE.Quaternion()), from = rB.clone().normalize().applyQuaternion(upper), bent = new THREE.Quaternion().setFromUnitVectors(from, w.clone().normalize()).multiply(upper);
      this.set(ia, upper, out); this.pos[ib].copy(mid); this.set(ib, fore.slerp(bent, much), out); this.pos[ic].copy(end); return;
    }
    this.set(ia, v0q, out); this.pos[ib].copy(mid);
    this.set(ib, frameQ(rB, h0, w, h1, v0q), out); this.pos[ic].copy(end);
  }

  /** Moves the ankle of a finished pose by the given amount, bending at the knee. If the leg is too short, the heel comes up and the toe stays where it is. */
  reachFoot(p: PoseBuf, s: 'L' | 'R', by: THREE.Vector3): number {
    const I = this.idx, it = I[`${s} Thigh`], ic = I[`${s} Calf`], ia = I[`${s} Foot`];
    const hip = this.joint(p, `${s} Thigh`, new THREE.Vector3()), knee = this.joint(p, `${s} Calf`, new THREE.Vector3()), ankle = this.joint(p, `${s} Foot`, new THREE.Vector3()), toe = this.joint(p, `${s} Toe0`, new THREE.Vector3());
    const la = knee.distanceTo(hip), lb = ankle.distanceTo(knee), sole = ankle.distanceTo(toe), full = Math.max(la + lb - 0.004, ankle.distanceTo(hip)), toe1 = new THREE.Vector3(), end = new THREE.Vector3(); let got = 1;
    for (let part = 1; part > 0.02; part -= 0.04) {
      got = part;      toe1.set(by.x * part, by.y, by.z * part); end.copy(ankle).add(toe1); toe1.add(toe);
      for (let k = 0; k < 6 && end.distanceTo(hip) > full; k++) { end.sub(hip).setLength(full).add(hip); end.sub(toe1).setLength(sole).add(toe1); }
      // Further than the leg can go even on tiptoe: not so far, then, rather than hanging in the air.
      if (end.distanceTo(hip) < full + 0.006) break;
    }
    const to = end.clone().sub(hip), far = Math.min(full, Math.max(to.length(), Math.abs(la - lb) + 0.02)); to.normalize(); end.copy(hip).addScaledVector(to, far);
    // The knee keeps to the side it was on. A straight leg bends the way the thigh faces.
    const was = ankle.clone().sub(hip).normalize(), pole = knee.clone().sub(hip); pole.addScaledVector(was, -pole.dot(was)).addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(q1.fromArray(p.q, it * 4)), 0.03);
    const cos = THREE.MathUtils.clamp((la * la + far * far - lb * lb) / (2 * la * far), -1, 1), side = pole.clone().addScaledVector(to, -pole.dot(to)).normalize();
    const knee1 = hip.clone().addScaledVector(to, la * cos).addScaledVector(side, la * Math.sqrt(1 - cos * cos));
    const swing = (i: number, a: THREE.Vector3, b: THREE.Vector3) => { frameQ(a, pole, b, pole, q2); q2.multiply(q1.fromArray(p.q, i * 4)).toArray(p.q, i * 4); };
    swing(it, knee.clone().sub(hip), knee1.clone().sub(hip)); swing(ic, ankle.clone().sub(knee), end.clone().sub(knee1));
    q2.setFromUnitVectors(toe.sub(ankle).normalize(), toe1.sub(end).normalize()).multiply(q1.fromArray(p.q, ia * 4)).toArray(p.q, ia * 4);
    return got;
  }

  private hands: Record<string, { finger: THREE.Vector3; across: THREE.Vector3; palm: THREE.Vector3 }> = {};
  private handRest(s: string) {
    return (this.hands[s] ??= (() => {
      const P = (n: string) => this.restP[this.idx[`${s} ${n}`]];
      const finger = P('Finger2').clone().sub(P('Hand')).normalize(), across = P('Finger1').clone().sub(P('Finger4')); // little finger to index
      across.addScaledVector(finger, -across.dot(finger)).normalize();
      const palm = new THREE.Vector3().crossVectors(finger, across);
      const tip = P('Finger22').clone().sub(P('Finger2')); if (tip.dot(palm) < 0) palm.negate();
      return { finger, across, palm };
    })());
  }
  private curl(s: string, c: number, out: PoseBuf) {
    const r = this.handRest(s), hq = this.Q[this.idx[`${s} Hand`]], axis = new THREE.Vector3().crossVectors(r.finger, r.palm).applyQuaternion(hq);
    for (let f = 1; f <= 4; f++) for (let k = 0; k < 3; k++) {
      const a = c * [68, 145, 195][k] * D;
      this.set(this.idx[`${s} Finger${f}${k || ''}`], v0q.setFromAxisAngle(axis, a).multiply(hq), out);
    }
    const ta = r.finger.clone().applyQuaternion(hq);
    for (let k = 0; k < 3; k++) this.set(this.idx[`${s} Finger0${k || ''}`], v0q.setFromAxisAngle(ta, (s === 'L' ? 1 : -1) * c * 45 * D).multiply(hq), out);
  }

  /** How far the last three fingers of the bottom hand have let go: 0 for a full grip, 1 for a block. */
  loose = 0;
  /** A hand closed on the bat: each finger wraps the handle, the first two a little looser, and the thumb comes over the top to shut it in. */
  private fist(s: string, out: PoseBuf) {
    const r = this.handRest(s), hq = this.Q[this.idx[`${s} Hand`]], axis = v3.crossVectors(r.finger, r.palm);
    for (let f = 1; f <= 4; f++) for (let k = 0; k < 3; k++) this.set(this.idx[`${s} Finger${f}${k || ''}`], v0q.setFromAxisAngle(axis, WRAP[f - 1][k] * D * (s === 'R' && f > 1 ? 1 - 0.28 * this.loose : 1)).premultiply(hq), out);
    for (let k = 0; k < 3; k++) {
      const a = this.restP[this.idx[`${s} Finger0${k ? 1 : ''}`]], b = this.restP[this.idx[`${s} Finger0${k ? 2 : 1}`]], [x, y, z] = THUMB[k];
      this.set(this.idx[`${s} Finger0${k || ''}`], v0q.setFromUnitVectors(v4.copy(b).sub(a).normalize(), v5.set(0, 0, 0).addScaledVector(r.finger, x).addScaledVector(r.across, y).addScaledVector(r.palm, z).normalize()).premultiply(hq), out);
    }
  }

  /** Blends two poses. */
  static mix(a: PoseBuf, b: PoseBuf, s: number, out: PoseBuf) {
    for (let k = 0; k < a.q.length; k += 4) THREE.Quaternion.slerpFlat(out.q as unknown as number[], k, a.q as unknown as number[], k, b.q as unknown as number[], k, s);
    out.hip.lerpVectors(a.hip, b.hip, s); out.bat.lerpVectors(a.bat, b.bat, s); out.batQ.slerpQuaternions(a.batQ, b.batQ, s);
  }

  /** Writes a pose to the skeleton. */
  apply(p: PoseBuf) {
    const n = this.bones.length;
    for (let i = 0; i < n; i++) {
      const w = this.W[i].fromArray(p.q, i * 4).multiply(this.restQ[i]), par = this.parent[i];
      this.bones[i].quaternion.copy(par < 0 ? this.rootQ : q1.copy(this.W[par]).invert()).multiply(w);
    }
    this.bones[0].position.copy(p.hip).applyMatrix4(this.rootM);
  }

  /** Joint position in actor space for a finished pose. */
  joint(p: PoseBuf, name: string, out: THREE.Vector3): THREE.Vector3 {
    const chain: number[] = []; for (let i = this.idx[name]; i >= 0; i = this.parent[i]) chain.push(i);
    out.copy(p.hip);
    for (let k = chain.length - 2; k >= 0; k--) { const i = chain[k], par = chain[k + 1]; out.add(v1.copy(this.restP[i]).sub(this.restP[par]).applyQuaternion(q1.fromArray(p.q, par * 4))); }
    return out;
  }
  rotation(p: PoseBuf, name: string, out: THREE.Quaternion) { return out.fromArray(p.q, this.idx[name] * 4); }
}
const v0q = new THREE.Quaternion();
const clean = (n: string) => n.replace(/[^A-Za-z0-9]/g, '');

/** Bat mesh convention: handle top at the origin, blade along -Y, face towards +Z. */
export function batQuat(dir: THREE.Vector3, face: THREE.Vector3, out: THREE.Quaternion) {
  Y.copy(dir).negate().normalize(); Z.copy(face).addScaledVector(Y, -face.dot(Y)); if (Z.lengthSq() < 1e-6) Z.set(0.01, 0, 1).addScaledVector(Y, -Y.z); Z.normalize(); X.crossVectors(Y, Z);
  return out.setFromRotationMatrix(m1.makeBasis(X, Y, Z));
}
