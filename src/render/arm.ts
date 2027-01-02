import * as THREE from 'three';

/**
 * One arm holding a bat. The hand has to be on the handle, and everything between it and the shoulder has to be something a person can do:
 * the forearm rolls only so far, the wrist bends only so far, and the elbow stays out of the ribs and does not ride up past the shoulder.
 * The solver looks for the elbow and the grip that ask least of those joints.
 */
export interface ArmRest { /** Shoulder to elbow and elbow to wrist, in the bind pose. */ upper: THREE.Vector3; fore: THREE.Vector3; finger: THREE.Vector3; across: THREE.Vector3; palm: THREE.Vector3 }
export interface ArmGoal {
  side: 1 | -1; shoulder: THREE.Vector3; /** The middle of the grip on the handle. */ at: THREE.Vector3; /** Along the handle to the blade, and the way the face looks. */ dir: THREE.Vector3; face: THREE.Vector3;
  /** The chest: which way is up, across to the player's left, and out in front. */ chest: THREE.Quaternion; /** Where the stroke would like the elbow. */ hint: THREE.Vector3;
}
export interface ArmPose { elbow: THREE.Vector3; wrist: THREE.Vector3; upperQ: THREE.Quaternion; foreQ: THREE.Quaternion; handQ: THREE.Quaternion; /** Degrees the hand is rolled about the forearm from where it rests. */ roll: number; /** What is asked of the joints, in degrees: forearm turned palm up or down from the thumb on top, wrist bent forwards or back, and wrist bent to the thumb's side or, below nothing, the little finger's. */ turn: number; flex: number; tilt: number; /** Degrees the upper arm is turned in the shoulder. */ twist: number; cost: number }

const D = Math.PI / 180, V = () => new THREE.Vector3();
const X = V(), Y = V(), Z = V(), MA = new THREE.Matrix4(), MB = new THREE.Matrix4();
function basis(dir: THREE.Vector3, side: THREE.Vector3, m: THREE.Matrix4) { X.copy(dir).normalize(); Y.copy(side).addScaledVector(X, -side.dot(X)).normalize(); Z.crossVectors(X, Y); return m.makeBasis(X, Y, Z); }
const frame = (a: THREE.Vector3, as: THREE.Vector3, b: THREE.Vector3, bs: THREE.Vector3, out: THREE.Quaternion) => { basis(a, as, MA); basis(b, bs, MB); return out.setFromRotationMatrix(MB.multiply(MA.transpose())); };
/** Nothing inside the limit, then steeply more. */
const past = (x: number, lim: number) => { const o = Math.abs(x) - lim; return o > 0 ? o * o : 0; };

/** From the wrist to the middle of the handle: forward along the hand, and out from the palm to where a handle lies across the roots of the fingers. Run through the knuckles themselves, the handle was held by the fingertips. */
const DEEP = 0.03; export const PALM = Math.sqrt(0.085 ** 2 - DEEP ** 2);
/** How far along the hand the handle may slant before it stops looking like a fist: past the first it gives way gently, and it never gets to the second. */
const SLANT = 46 * D, MOST = 55 * D, fist = (x: number) => (x < SLANT ? x : MOST - (MOST - SLANT) * Math.exp((SLANT - x) / (MOST - SLANT)));
/** What a batter's joints do without strain. The wrist bends much further to the little finger's side than to the thumb's. */
export const LIMIT = { turn: 78, flex: 52, thumb: 18, little: 36 };

/** What it asks of the arm to hold the bat with the elbow turned to `turn`, the hand `round` the handle and slanted along it by `slant`. */
export function hold(r: ArmRest, g: ArmGoal, turn: number, round: number, slant: number, out: ArmPose): number {
  const n = V().copy(g.face).addScaledVector(g.dir, -g.face.dot(g.dir)).normalize(), b = V().crossVectors(g.dir, n);
  const perp = n.multiplyScalar(Math.cos(round)).addScaledVector(b, Math.sin(round)), f = perp.clone().multiplyScalar(Math.cos(slant)).addScaledVector(g.dir, Math.sin(slant));
  out.wrist.copy(g.at).addScaledVector(f, -PALM).addScaledVector(V().crossVectors(g.dir, perp), DEEP * Math.sign(V().crossVectors(r.finger, r.across).dot(r.palm)));
  const la = r.upper.length(), lb = r.fore.length(), to = V().copy(out.wrist).sub(g.shoulder), want = to.length(), dist = Math.min(Math.max(want, 0.12), la + lb - 0.004); to.normalize();
  const pole = V().copy(g.hint).addScaledVector(to, -g.hint.dot(to)); if (pole.lengthSq() < 1e-6) pole.set(0, 0, 1).addScaledVector(to, -to.z); pole.normalize().applyAxisAngle(to, turn);
  const c = (la * la + dist * dist - lb * lb) / (2 * la * dist), sn = Math.sqrt(Math.max(0, 1 - c * c));
  out.elbow.copy(g.shoulder).addScaledVector(to, la * c).addScaledVector(pole, la * sn); const end = V().copy(g.shoulder).addScaledVector(to, dist);
  const u = V().copy(out.elbow).sub(g.shoulder), w = end.sub(out.elbow), h0 = V().crossVectors(r.upper, r.fore).normalize(), h1 = V().crossVectors(u, w); if (h1.lengthSq() < 1e-7) h1.crossVectors(pole, to); h1.normalize();
  frame(r.upper, h0, u, h1, out.upperQ); frame(r.fore, h0, w, h1, out.foreQ); frame(r.finger, r.across, f, g.dir, out.handQ);
  // How the hand sits on the forearm, compared with one at rest: first the roll about the forearm, then what is left for the wrist.
  w.normalize(); const rel = new THREE.Quaternion().copy(out.foreQ).invert().premultiply(out.handQ); let a = 2 * Math.atan2(rel.x * w.x + rel.y * w.y + rel.z * w.z, rel.w); a = Math.atan2(Math.sin(a), Math.cos(a));
  const q = new THREE.Quaternion().setFromAxisAngle(w, a).multiply(out.foreQ), P = V().copy(r.palm).applyQuaternion(q), A = V().copy(r.across).applyQuaternion(q), F = V().copy(r.finger).applyQuaternion(q);
  out.roll = a / D; out.flex = (Math.atan2(f.dot(P), f.dot(F))) / D; out.tilt = (Math.atan2(f.dot(A), f.dot(F))) / D;
  const fold = V().copy(u).negate().addScaledVector(w, u.dot(w)).normalize(); out.turn = (g.side * Math.atan2(A.dot(V().crossVectors(w, fold)), A.dot(fold))) / D;
  const inv = new THREE.Quaternion().copy(g.chest).invert(), e = V().copy(out.elbow).sub(g.shoulder).applyQuaternion(inv), up = out.elbow.y - g.shoulder.y;
  // How far the upper arm is wrung in the shoulder.
  const t = inv.multiply(out.upperQ), ua = V().copy(r.upper).normalize(); let tw = 2 * Math.atan2(t.x * ua.x + t.y * ua.y + t.z * ua.z, t.w); tw = Math.atan2(Math.sin(tw), Math.cos(tw)) / D; out.twist = tw;
  // Neither elbow nor forearm goes through the ribs, which are an oval about the middle of the chest.
  let ribs = 0; const wr = V().copy(out.wrist).sub(g.shoulder).applyQuaternion(new THREE.Quaternion().copy(g.chest).invert());
  for (const q of [0, 0.35, 0.7]) { const x = e.x + (wr.x - e.x) * q + 0.21 * g.side, y = e.y + (wr.y - e.y) * q, z = e.z + (wr.z - e.z) * q; if (y > 0.12 || y < -0.62) continue; ribs += Math.max(0, 1 - Math.hypot(x / 0.21, z / 0.185)) ** 2; }
  // The elbow in the chest's own frame: not pulled across the body, less so the higher it is, nor far behind it.
  const inside = Math.max(0, -e.x * g.side - 0.07 - Math.max(0, -e.y) * 0.35), behind = Math.max(0, -e.z - 0.16);
  let cost = past(out.turn, LIMIT.turn) * 0.02 + past(out.flex, LIMIT.flex) * 0.02 + past(out.tilt, out.tilt > 0 ? LIMIT.thumb : LIMIT.little) * 0.025 + (out.turn / 90) ** 2 * 0.3 + (out.flex / 60) ** 2 * 0.3 + ((out.tilt + 8) / 30) ** 2 * 0.25;
  // The top hand's elbow may come up high in a straight bat; the bottom hand's stays below its shoulder.
  cost += Math.max(0, up - (g.side > 0 ? 0.02 : -0.13)) ** 2 * (g.side > 0 ? 260 : 60) + ribs * 160 + past(tw, 65) * 0.003 + (tw / 90) ** 2 * 0.15 + inside * inside * (g.side > 0 ? 400 : 1500) + behind * behind * 300 + Math.max(0, want - la - lb) ** 2 * 900; return (out.cost = cost);
}
export const blank = (): ArmPose => ({ elbow: V(), wrist: V(), upperQ: new THREE.Quaternion(), foreQ: new THREE.Quaternion(), handQ: new THREE.Quaternion(), roll: 0, turn: 0, flex: 0, tilt: 0, twist: 0, cost: 0 });

const TRY = blank(), CLIP = [25, 20, 15].map((x) => x * D);
/** Starts from the planned grip and eases it to suit where the ball really was, without straying far from the plan. */
export function settle(r: ArmRest, g: ArmGoal, plan: readonly number[], out: ArmPose, /** How far the last frame strayed from its plan, and how far that may change in this one. Without it the best answer could hop from one side to the other and the elbow flip over between two frames. */ held?: { off: number[]; step: number }): ArmPose {
  plan = [plan[0], plan[1], fist(plan[2])]; const p = [plan[0], plan[1], plan[2]], pull = (q: number[]) => { let c = 0; for (let k = 0; k < 3; k++) { const o = Math.abs(q[k] - plan[k]) / CLIP[k]; c += o * o * 3 + Math.max(0, o - 1) ** 2 * 60; } return c; }, val = (q: number[]) => hold(r, g, q[0], q[1], q[2], TRY) + pull(q);
  // Steps down the slope of the cost: small and always the same, so neighbouring moments give neighbouring answers.
  let step = 0.25; for (let i = 0; i < 7; i++) {
    const c = val(p), d = [0, 0, 0]; let len = 0; for (let k = 0; k < 3; k++) { p[k] += 0.02; d[k] = (val(p) - c) / 0.02; p[k] -= 0.02; len += d[k] * d[k]; }
    if (len < 1e-6) break; len = Math.sqrt(len); const m = Math.min(step, len * 0.35) / len, q = p.map((x, k) => x - Math.max(-CLIP[k], Math.min(CLIP[k], d[k] * m))); if (val(q) < c) { for (let k = 0; k < 3; k++) p[k] = q[k]; } else step *= 0.4;
  }
  if (held) for (let k = 0; k < 3; k++) { const o = p[k] - plan[k]; held.off[k] = isNaN(held.off[k]) ? o : held.off[k] + Math.max(-held.step, Math.min(held.step, o - held.off[k])); p[k] = plan[k] + held.off[k]; }
  hold(r, g, p[0], p[1], p[2], out); return out;
}
