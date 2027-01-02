/** Developer page, /lab.html?set=grips: plans how both arms go through every action that holds a bat. tools/grips.cjs saves the answer in grips.ts. */
import * as THREE from 'three';
import { HALCYON } from '../engine/players';
import { Actor } from './actor';
import { blank, hold, type ArmGoal, type ArmPose, type ArmRest } from './arm';
import type { CharacterAssets } from './assets';
import { BAT_ACTIONS, CONTACT_T, SHOT_ANIMS } from './poses';
import { GRIPS } from './grips';
import { GRIP_STEP, type Action } from './rig';

const D = Math.PI / 180, NT = 24, NR = 24, WIDEST = [-15, 0, 15, 30, 45, 58], out = blank();
/** Strokes planned inside what a real forearm and wrist can do, with the handle no further along the hand than a closed fist has it. */
const HUMAN = ['backFootDrive', 'offDriveUp', 'coverDriveUp', 'flick', 'flickUp'], FIST = [-10, 0, 10, 20, 30, 38]; let SL = WIDEST, real = false;
const HEIGHT: Record<string, number> = { pull: 0.95, pullUp: 0.95, hook: 1.5, hookUp: 1.5, squareCut: 0.9, squareCutUp: 1, straightDriveUp: 0.55, offDriveUp: 0.55, coverDriveUp: 0.55, onDriveUp: 0.55, lateCut: 0.75, backFootDefence: 0.8, backFootDrive: 0.9, ramp: 0.55, flick: 0.5, flickUp: 0.5 };
const WIDE: Record<string, number> = { offDrive: 0.25, offDriveUp: 0.25, coverDrive: 0.4, coverDriveUp: 0.4, squareCutUp: 0.5, squareCut: 0.5, lateCut: 0.35, backFootDrive: 0.12 };

/** Strokes that swing on through the ball. A front elbow that is up at contact would have to flip over just after it, so it stays under the shoulder. */
const UNDER = ['offDriveUp', 'flick', 'flickUp', 'sweep', 'sweepUp', 'straightDriveUp', 'coverDriveUp', 'onDriveUp'], under = (k: string, s: string, i: number, y: number) => (s === 'L' && !real && UNDER.includes(k) && i * GRIP_STEP > 0.36 && i * GRIP_STEP < 0.78 ? Math.max(0, y + 0.12) ** 2 * 700 : 0);
/* Letting a ball go, the front elbow stays down too: left to the wrists alone it stuck out level with the shoulder, and the shirt broke there. */
UNDER.push('leave', 'sway', 'duck', 'upright');
/** The back elbow stays by the ribs as the hands come down high. */
const tuck = (k: string, s: string, i: number, y: number) => (s === 'R' && !real && k === 'backFootDrive' && i * GRIP_STEP > 0.36 && i * GRIP_STEP < 0.66 ? Math.max(0, y + 0.16) ** 2 * 900 : 0);

/** Along the ground the top hand leads, with the front elbow up in front of the face as the bat comes down the line, and it goes on up with the hands from there. */
const LEADS = ['backFootDefence', 'backFootDrive', 'straightDrive', 'offDrive', 'coverDrive', 'onDrive'], leads = (k: string, s: string, i: number, y: number) => { const t = i * GRIP_STEP; return s === 'L' && LEADS.includes(k) && t > 0.5 && t < 0.96 ? Math.max(0, 0.02 - Math.max(0, t - CONTACT_T) * 0.3 - y) ** 2 * 900 : 0; };

/** What each fault costs in those strokes: degrees past the limit, a forearm within `face` of the head, `rib` of the spine or `apart` of the other one, a forearm rolling more than `turn` in a step, a hand going round the handle, an elbow moving (`free`, `soft`, `most`, `hard`) or held too high. */
const COMMON = { strain: 0.05, body: 4000, face: 0.22, rib: 0.19, apart: 0.1, turn: 80, spin: 0.5, free: 0.01, soft: 60, most: 0.03, hard: 800, hang: 600 }, BACK = { ...COMMON, body: 6000, free: 0.004, soft: 300, most: 0.015, hard: 3000 }; let K = COMMON;
/** How far past a real arm this is: degrees of forearm roll from thumb-up, of wrist bend, and of bend to the thumb's side or away from it. */
const strain = (r: ArmRest, g: ArmGoal, o: ArmPose) => {
  if (!real) return 0; const w = o.wrist.clone().sub(o.elbow).normalize(), u = o.elbow.clone().sub(g.shoulder).normalize(), F = r.finger.clone().applyQuaternion(o.handQ).normalize(), A = r.across.clone().applyQuaternion(o.handQ).normalize(), P = r.palm.clone().applyQuaternion(o.handQ).normalize(), un = new THREE.Quaternion().setFromUnitVectors(F, w); A.applyQuaternion(un); P.applyQuaternion(un);
  const fold = u.clone().negate().addScaledVector(w, u.dot(w)).normalize(), roll = Math.atan2(A.dot(new THREE.Vector3().crossVectors(w, fold)), A.dot(fold)) / D, flex = Math.asin(Math.max(-1, Math.min(1, F.dot(P)))) / D, tilt = Math.atan2(F.dot(A), F.dot(w)) / D;
  const e = [Math.abs(roll) - 86, Math.abs(flex) - 60, -tilt - 38, tilt - 22]; let c = e.reduce((v, x) => v + Math.max(0, x) ** 2, 0) * K.strain;
  // The forearm keeps off the helmet and out of the shirt.
  return c + touch(g, o);
};
const touch = (g: ArmGoal, o: ArmPose) => { const b = (g as Placed).body; return real && b ? Math.max(0, K.face - gap(o.elbow, o.wrist, b.head, b.head)) ** 2 * K.body + Math.max(0, K.rib - gap(o.elbow, o.wrist, b.hips, b.neck)) ** 2 * K.body + (b.arm ? Math.max(0, K.apart - gap(P1.lerpVectors(o.elbow, o.wrist, 0), P2.lerpVectors(o.elbow, o.wrist, 0.75), b.arm[0], b.arm[1])) ** 2 * K.body : 0) : 0; };
/** An arm's task with where the rest of the body is. */
type Placed = ArmGoal & { body?: { head: THREE.Vector3; neck: THREE.Vector3; hips: THREE.Vector3; /** The other forearm, once that is planned, elbow and three quarters of the way to the wrist. */ arm?: THREE.Vector3[] } };
const P1 = new THREE.Vector3(), P2 = new THREE.Vector3();
/** Least distance between two straight limbs. */
const P = new THREE.Vector3(), N = new THREE.Vector3(), E = new THREE.Vector3(), gap = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => { let m = 9; E.subVectors(d, c); for (let i = 0; i <= 8; i++) { P.lerpVectors(a, b, i / 8); const q = Math.max(0, Math.min(1, N.subVectors(P, c).dot(E) / Math.max(1e-6, E.lengthSq()))); N.copy(c).addScaledVector(E, q); m = Math.min(m, P.distanceTo(N)); } return m; };
/** Inside those limits the back elbow still stays down by the side and the front one below the chin: how high each may come before it costs, in metres from its shoulder. */
const hang = (k: string, s: string, i: number, y: number) => { const t = i * GRIP_STEP; if (!real || t < 0.34 || t > 0.8) return 0; return s === 'R' ? Math.max(0, y + (k === 'backFootDrive' ? 0.1 : 0.14)) ** 2 * K.hang : UNDER.includes(k) ? Math.max(0, y + 0.02) ** 2 * K.hang : 0; };

/**
 * Out of the stance the top hand keeps its place on the handle, near enough, and the arm does the turning. Planned stroke by stroke like the rest, it went most of the way round the
 * handle as the bat went up, and most of the way back. So every action leaves the stance from one grip and comes to one grip at the first of the backlift, and from there
 * goes over to its own by `OWN` steps. Both grips are elbow turn, round the handle and along it, in degrees.
 */
const STANCE_GRIP = [85, 65, 58], LIFT_GRIP = [63, -10, 55], OPENING = { ...COMMON, spin: 1.2, strain: 0.1 }, OPEN_SLANT = [0, 10, 20, 30, 38, 48, 58], OWN: Record<string, number> = { forwardDefence: 11, ramp: 12 };

/** With names given only those are planned again, on the backlift already saved. With `open` among the names, all they get is the way out of the stance, on the rest as saved. */
export function plan(a: CharacterAssets, only?: string[]) {
  const act = new Actor(a, HALCYON.players[3], HALCYON.colours, 'batter', 'X'), res: Record<string, { L: number[]; R: number[] }> = {}, worst: Record<string, string> = {};
  /** What each arm is asked to do at every step, for balls a little to either side. */
  const goals = (k: string, x: Action, s: 'L' | 'R') => { const n = Math.round(x.dur / GRIP_STEP) + 1, z = SHOT_ANIMS[k as 'pull']?.z; return Array.from({ length: n }, (_, i) => (z === undefined ? [0] : [-0.15, 0, 0.15]).map((dx) => { act.contact = z === undefined ? null : { at: new THREE.Vector3(-(WIDE[k] ?? 0.05) + dx, (HEIGHT[k] ?? 0.35) + dx * (k.startsWith('flick') ? 1.6 : 0.6), z), t: CONTACT_T, width: 0.09 }; act.act(x, 0, Math.min(x.dur - 1e-4, i * GRIP_STEP)); act.update(0); const J = (j: string) => act.group.worldToLocal(act.jointWorld(j)), head = J('Head'); head.y += 0.09; return Object.assign(act.rig.goals[s]!, { body: { head, neck: J('Neck'), hips: J('Pelvis') } }); })); };
  /** The cheapest step from every state, looking either way. */
  const S0 = NT * NR * SL.length; const TURN = (d: number) => (d / 30) ** 2 * 0.12 + Math.max(0, Math.abs(d) - (real ? K.turn : 60)) ** 2 * 0.02;
  /** Metres squared an elbow travels in one step: free up to a hand's breadth, dear past what an arm can do. */
  const SHIFT = (d2: number) => (real ? Math.max(0, d2 - K.free) * K.soft + Math.max(0, d2 - K.most) * K.hard : Math.max(0, d2 - 0.02) * 12 + Math.max(0, d2 - 0.06) * 260);
  const costs = (rest: ReturnType<typeof act.rig.armRest>, g: ArmGoal[], roll: Float32Array) => Float64Array.from({ length: S0 }, (_, q) => { const t = Math.floor(q / NR / SL.length) * (360 / NT) * D, f = (Math.floor(q / SL.length) % NR) * (360 / NR) * D, l = SL[q % SL.length] * D; let c = 0; for (const o of g) c += hold(rest, o, t, f, l, out) + strain(rest, o, out); hold(rest, g[g.length >> 1], t, f, l, out); roll[q * 4] = out.roll; const e = out.elbow.sub(g[g.length >> 1].shoulder); roll[q * 4 + 1] = e.x; roll[q * 4 + 2] = e.y; roll[q * 4 + 3] = e.z; return c / g.length; });
  const step = (best: Float64Array, to: Float32Array, from: Float32Array, bk?: Int32Array) => { const nb = new Float64Array(S0); for (let q = 0; q < S0; q++) { const l = q % SL.length, f = Math.floor(q / SL.length) % NR, t = Math.floor(q / NR / SL.length); let m = Infinity, w = 0;
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (let c = -1; c <= 1; c++) { const l0 = l + c; if (l0 < 0 || l0 >= SL.length) continue; const p = ((t + a + NT) % NT) * NR * SL.length + ((f + b + NR) % NR) * SL.length + l0, v = best[p] + a * a * 0.1 + b * b * (real ? K.spin : 0.07) + c * c * 0.05 + TURN(to[q * 4] - from[p * 4]) + SHIFT((to[q * 4 + 1] - from[p * 4 + 1]) ** 2 + (to[q * 4 + 2] - from[p * 4 + 2]) ** 2 + (to[q * 4 + 3] - from[p * 4 + 3]) ** 2); if (v < m) { m = v; w = p; } }
    nb[q] = m; if (bk) bk[q] = w; } return nb; };
  /** The samples of a plan between the given ones again, those held: going round the handle is dear and the wrist is kept inside what one can do. */
  const again = (rest: ArmRest, G: ArmGoal[][], path: number[][], held: number[]) => {
    const was = { real, K, SL }; real = true; K = OPENING; SL = OPEN_SLANT;
    const first = held[0], J = held[held.length - 1], n = NT * NR * SL.length, rolls = G.slice(0, J + 1).map(() => new Float32Array(n * 4)), table = rolls.map((x, i) => costs(rest, G[i], x));
    const grid = (q: number) => [Math.floor(q / NR / SL.length) * (360 / NT), (Math.floor(q / SL.length) % NR) * (360 / NR), SL[q % SL.length]];
    const near = (q: number, to: number[]) => grid(q).reduce((c, v, j) => c + ((j < 2 ? ((((v - to[j] + 540) % 360) + 360) % 360) - 180 : v - to[j]) / 15) ** 2, 0) * 8;
    for (let h = 1; h < held.length; h++) { const a = held[h - 1], z = held[h]; if (z - a < 2) continue;
      let b = Float64Array.from({ length: n }, (_, q) => near(q, path[z])); const back: Int32Array[] = [];
      for (let i = z - 1; i >= a; i--) { const bk = new Int32Array(n), nb = step(b, rolls[i], rolls[i + 1], bk); for (let q = 0; q < n; q++) nb[q] += i === a ? near(q, path[a]) : table[i][q]; b = nb; back[i] = bk; }
      let q = 0; for (let i = 1; i < n; i++) if (b[i] < b[q]) q = i;
      for (let i = a; i < z; i++) { if (i > a) path[i] = grid(q); q = back[i][q]; }
    }
    for (let i = J - 1; i >= 0; i--) for (const j of [0, 1]) path[i][j] = path[i + 1][j] + ((((path[i][j] - path[i + 1][j] + 540) % 360) + 360) % 360) - 180;
    const at = (i: number, v: number[]) => { const g = G[i][G[i].length >> 1]; hold(rest, g, v[0] * D, v[1] * D, v[2] * D, out); return { roll: out.roll, e: out.elbow.clone().sub(g.shoulder) }; };
    const local = (i: number, v: number[]) => { let c = 0; for (const o of G[i]) c += hold(rest, o, v[0] * D, v[1] * D, v[2] * D, out) + strain(rest, o, out); c /= G[i].length; c += (Math.max(0, v[2] - 58) ** 2 + Math.max(0, -v[2]) ** 2) * 0.02; const me = at(i, v); for (const j of [i - 1, i + 1]) if (path[j]) { const o = path[j], m = at(j, o); c += ((v[0] - o[0]) / 15) ** 2 * 0.15 + ((v[1] - o[1]) / 15) ** 2 * OPENING.spin / 3 + Math.max(0, Math.abs(v[1] - o[1]) - 65) ** 2 * 0.1 + ((v[2] - o[2]) / 15) ** 2 * 0.05 + TURN(me.roll - m.roll) + SHIFT(me.e.distanceToSquared(m.e)); } return c; };
    for (const st of [8, 4, 2, 1]) for (let it = 0; it < 6; it++) for (let i = first + 1; i < J; i++) { if (held.includes(i)) continue; let c = local(i, path[i]); for (let j = 0; j < 3; j++) for (const d of [st, -st]) { const v = [...path[i]]; v[j] += d; const m = local(i, v); if (m < c) { c = m; path[i] = v; } } }
    // Where the hand has a long way to go in a short time it is shared between the steps, not done in one.
    for (let it = 0; it < 20; it++) for (let i = first + 1; i < J; i++) { const [a, v, z] = [path[i - 1][1], path[i][1], path[i + 1][1]]; if (!held.includes(i) && Math.max(Math.abs(v - a), Math.abs(z - v)) > 74) path[i][1] = (a + z) / 2; }
    ({ real, K, SL } = was);
  };
  /** The way out of the stance for the top hand, laid over the front of a plan. */
  const opening = (k: string, rest: ArmRest, G: ArmGoal[][], path: number[][]) => {
    if (k === 'guard') return path.forEach((_, i) => { path[i] = [...STANCE_GRIP]; });
    const first = Math.round((k === 'trigger' ? 0.45 : 0.3) / GRIP_STEP), J = k === 'trigger' ? first : OWN[k] ?? 10;
    path[0] = [...STANCE_GRIP]; path[first] = [...LIFT_GRIP]; if (k === 'trigger') for (let i = first; i < path.length; i++) path[i] = [...LIFT_GRIP];
    again(rest, G, path, J > first ? [0, first, J] : [0, first]);
  };
  /** What each way of holding the bat at the top of the backlift costs the strokes that follow it, so that one backlift suits them all. */
  const ahead = (s: 'L' | 'R') => { const sum = new Float64Array(S0), rest = act.rig.armRest(s); for (const [k, x] of Object.entries(SHOT_ANIMS)) { const G = goals(k, x.act, s), first = Math.round(0.3 / GRIP_STEP); let b = new Float64Array(S0), late = new Float32Array(S0 * 4); for (let i = G.length - 1; i > first; i--) { const c = costs(rest, G[i], late), early = new Float32Array(S0 * 4); costs(rest, G[i - 1], early); for (let q = 0; q < S0; q++) c[q] += b[q]; b = step(c, early, late) as Float64Array<ArrayBuffer>; } for (let q = 0; q < S0; q++) sum[q] += b[q]; } return sum; };
  const pins: Record<string, { from: number[]; lift: number[] }> = {};
  const reopen = only?.includes('open');
  if (only) for (const s of ['L', 'R'] as const) { const g = GRIPS.trigger[s]; pins[s] = { from: g.slice(0, 3), lift: g.slice(-3) }; }
  for (const [k, x] of [['trigger', BAT_ACTIONS.trigger], ...Object.entries(BAT_ACTIONS).filter(([k]) => k !== 'trigger')] as [string, Action][]) {
    if (only && !only.includes(k)) { res[k] = GRIPS[k]; continue; }
    if (reopen) { const G = goals(k, x, 'L'), old = GRIPS[k].L, path = G.map((_, i) => old.slice(i * 3, i * 3 + 3)); opening(k, act.rig.armRest('L'), G, path); res[k] = { L: path.flat().map((v) => Math.round(v)), R: GRIPS[k].R }; continue; }
    real = HUMAN.includes(k); K = k === 'backFootDrive' ? BACK : k.endsWith('DriveUp') ? { ...COMMON, face: 0.3 } : COMMON; SL = real ? FIST : WIDEST; const r = { L: [] as number[], R: [] as number[] }; let bad = 0, at = '';
    let front: THREE.Vector3[][][] = []; for (const s of ['L', 'R'] as const) {
      const G = goals(k, x, s), N = G.length, rest = act.rig.armRest(s); if (real && s === 'R') G.forEach((w, i) => w.forEach((g, j) => ((g as Placed).body!.arm = front[i][j]))); const S = NT * NR * SL.length, home = (s === 'L' ? 100 : -30);
      const cost = (g: ArmGoal[], t: number, f: number, l: number) => { let c = 0; for (const o of g) c += hold(rest, o, t * D, f * D, l * D, out) + strain(rest, o, out); const off = (((f - home + 540) % 360) + 360) % 360 - 180; return c / g.length + (off / 90) ** 2 * 0.12; };
      const pin = pins[s], want: (number[] | null)[] = G.map((_, i) => (!pin ? null : k === 'guard' ? pin.from : i === 0 ? pin.from : Math.abs(i * GRIP_STEP - 0.3) < 0.01 ? pin.lift : null));
      const val = (i: number, q: number) => { const v = [Math.floor(q / NR / SL.length) * (360 / NT), (Math.floor(q / SL.length) % NR) * (360 / NR), SL[q % SL.length]], p = want[i]; if (p) { const d = (a: number, b: number) => { const e = (((a - b + 540) % 360) + 360) % 360 - 180; return (e / 15) ** 2; }; return (d(v[0], p[0]) + d(v[1], p[1]) + ((v[2] - p[2]) / 15) ** 2) * 8; } const off = (((v[1] - home + 540) % 360) + 360) % 360 - 180; return table[i][q] + (off / 90) ** 2 * 0.12 + under(k, s, i, rolls[i][q * 4 + 2]) + tuck(k, s, i, rolls[i][q * 4 + 2]) + leads(k, s, i, rolls[i][q * 4 + 2]) + hang(k, s, i, rolls[i][q * 4 + 2]); };
      const rolls = G.map(() => new Float32Array(S * 4)), table = G.map((g, i) => costs(rest, g, rolls[i])); const then = pin ? null : ahead(s); let best = Float64Array.from({ length: S }, (_, q) => val(0, q)); const back: Int32Array[] = [];
      for (let i = 1; i < N; i++) {
        const bk = new Int32Array(S), nb = step(best, rolls[i], rolls[i - 1], bk); for (let q = 0; q < S; q++) nb[q] += val(i, q);
        best = nb; back.push(bk);
      }
      if (then) best = best.map((v, i) => v + then[i] / 5);
      let q = 0; for (let i = 1; i < S; i++) if (best[i] < best[q]) q = i;
      const path: number[][] = []; for (let i = N - 1; i >= 0; i--) { path.unshift([Math.floor(q / NR / SL.length) * (360 / NT), (Math.floor(q / SL.length) % NR) * (360 / NR), SL[q % SL.length]]); if (i) q = back[i - 1][q]; }
      const near = (v: number, to: number) => to + ((((v - to + 540) % 360) + 360) % 360) - 180; path[0][1] = near(path[0][1], home); path[0][0] = near(path[0][0], pin ? pin.from[0] : 0); for (let i = 1; i < N; i++) for (const j of [0, 1]) path[i][j] = near(path[i][j], path[i - 1][j]);
      want.forEach((p, i) => { if (p) path[i] = [near(p[0], path[i][0]), near(p[1], path[i][1]), p[2]]; });
      // Off the grid and smooth.
      const at3 = (i: number, v: number[]) => { const g = G[i][G[i].length >> 1]; hold(rest, g, v[0] * D, v[1] * D, v[2] * D, out); return { roll: out.roll, e: out.elbow.clone().sub(g.shoulder) }; };
      const local = (i: number, v: number[]) => { let c = cost(G[i], v[0], v[1], v[2]) + (v[2] > (real ? 40 : 58) ? (v[2] - (real ? 40 : 58)) ** 2 * 0.01 : real && v[2] < -10 ? (v[2] + 10) ** 2 * 0.01 : 0); for (const o of [path[i - 1], path[i + 1]]) if (o) c += ((v[0] - o[0]) / 15) ** 2 * 0.1 + Math.max(0, Math.abs(v[0] - o[0]) - 32) ** 2 * 0.05 + ((v[1] - o[1]) / 15) ** 2 * 0.06 + Math.max(0, Math.abs(v[1] - o[1]) - 40) ** 2 * 0.05 + ((v[2] - o[2]) / 15) ** 2 * 0.04 + Math.max(0, Math.abs(v[2] - o[2]) - 45) ** 2 * 0.05; const me = at3(i, v); c += under(k, s, i, me.e.y) + leads(k, s, i, me.e.y) + hang(k, s, i, me.e.y); for (const j of [i - 1, i + 1]) if (path[j]) { const o = at3(j, path[j]); c += TURN(me.roll - o.roll) + SHIFT(me.e.distanceToSquared(o.e)); if (real) for (const g of [G[i][G[i].length >> 1], G[j][G[j].length >> 1]]) for (const f of [0.33, 0.67]) { hold(rest, g, (v[0] + (path[j][0] - v[0]) * f) * D, (v[1] + (path[j][1] - v[1]) * f) * D, (v[2] + (path[j][2] - v[2]) * f) * D, out); c += touch(g, out) * 0.5; } } return c; };
      for (const st of [8, 4, 2, 1]) for (let it = 0; it < 8; it++) for (let i = 0; i < N; i++) { if (want[i]) continue; let c = local(i, path[i]); for (let j = 0; j < 3; j++) for (const d of [st, -st]) { const v = [...path[i]]; v[j] += d; const n = local(i, v); if (n < c) { c = n; path[i] = v; } } }
      if (s === 'L') opening(k, rest, G, path);
      if (real && s === 'L') front = G.map((w, i) => w.map((g) => { hold(rest, g, path[i][0] * D, path[i][1] * D, path[i][2] * D, out); return [out.elbow.clone(), out.elbow.clone().lerp(out.wrist, 0.75)]; }));
      if (k === 'trigger') pins[s] = { from: path[0], lift: path[N - 1] };
      r[s] = path.flat().map((v) => Math.round(v)); path.forEach((v, i) => { const c = cost(G[i], v[0], v[1], v[2]); if (c > bad) { bad = c; hold(rest, G[i][G[i].length >> 1], v[0] * D, v[1] * D, v[2] * D, out); at = `${s} ${(i * GRIP_STEP).toFixed(2)} cost ${c.toFixed(2)} roll ${out.roll.toFixed(0)} flex ${out.flex.toFixed(0)} tilt ${out.tilt.toFixed(0)} twist ${out.twist.toFixed(0)}`; } });
    }
    res[k] = r; worst[k] = at;
  }
  return { res, worst };
}
