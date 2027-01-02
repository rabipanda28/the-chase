/** Developer page, /lab.html?set=grips: plans how both arms and the face of the bat go through every action that holds a bat. tools/grips.cjs saves the answer in grips.ts. */
import * as THREE from 'three';
import { HALCYON } from '../engine/players';
import { Actor } from './actor';
import { blank, hold, type ArmGoal, type ArmPose } from './arm';
import type { CharacterAssets } from './assets';
import { BAT_ACTIONS, CONTACT_T, SHOT_ANIMS } from './poses';
import { BAT_SWEET, GRIP_STEP, type Action } from './rig';

const D = Math.PI / 180, out = blank(), near = (v: number, to: number) => to + ((((v - to + 540) % 360) + 360) % 360) - 180;
/**
 * Where each hand sits round the handle, in degrees from the way the face looks. The two Vs made by thumb and finger lie one above the other, between the splice and the outside edge,
 * so the back of the top hand looks at mid off and the palm of the bottom one at the bowler. Hands stay there, near enough, from the stance to the finish: it is the bat that turns with them.
 * Left free they went most of the way round the handle and back in every stroke, with the top hand on the wrong way round in the stance, and no wrist looked right.
 */
const HOME = { L: 330, R: 330 };
/** The grid: elbow turn, hand round the handle on either side of its place, and the handle's slant along the hand, up to what a closed fist has. */
const NT = 24, ROUND = [-60, -45, -30, -15, 0, 15, 30, 45, 60], SL = [-10, 0, 10, 20, 30, 38, 46], NR = ROUND.length, NL = SL.length, S0 = NT * NR * NL;
const HEIGHT: Record<string, number> = { pull: 0.95, pullUp: 0.95, hook: 1.5, hookUp: 1.5, squareCut: 0.9, squareCutUp: 1, straightDriveUp: 0.55, offDriveUp: 0.55, coverDriveUp: 0.55, onDriveUp: 0.55, lateCut: 0.75, backFootDefence: 0.8, backFootDrive: 0.9, ramp: 0.55, flick: 0.5, flickUp: 0.5, helicopter: 0.2 };
/** How far across the pitch each stroke is drawn to meet the ball. */
const across = (x: Action) => { const b = x.keys.find((k) => k.t === CONTACT_T)!.p.bat!; return b[0] + (BAT_SWEET * b[3]) / Math.hypot(b[3], b[4], b[5]) + 0.05 * b[6]; };

/** Actions in which the front elbow stays below the chin. */
const UNDER = ['offDriveUp', 'flick', 'flickUp', 'sweep', 'sweepUp', 'paddle', 'straightDriveUp', 'coverDriveUp', 'onDriveUp', 'helicopter', 'leave', 'sway', 'duck', 'upright'];
/** Along the ground the top hand leads, with the front elbow up in front as the bat comes down the line, and it goes on up with the hands from there. */
const LEADS = ['backFootDefence', 'backFootDrive', 'straightDrive', 'offDrive', 'coverDrive', 'onDrive'];
/** What an elbow `y` metres above its shoulder costs. */
const carry = (k: string, s: string, t: number, y: number) => {
  if (s === 'L' && LEADS.includes(k) && t > 0.5 && t < 0.96) return Math.max(0, -0.08 - Math.max(0, t - CONTACT_T) * 0.3 - y) ** 2 * 400 + Math.max(0, y + 0.02) ** 2 * 900;
  if (t < 0.34 || t > 0.8) return 0;
  return s === 'R' ? Math.max(0, y + (k === 'backFootDrive' ? 0.14 : 0.21)) ** 2 * 700 : UNDER.includes(k) ? Math.max(0, y + 0.02) ** 2 * 600 : 0;
};

/** What each fault costs: a forearm within `face` of the head, `rib` of the spine or `apart` of the other one, and an elbow moving (`free`, `soft`, `most`, `hard`). */
const COMMON = { body: 4000, face: 0.22, rib: 0.215, apart: 0.1, free: 0.003, soft: 120, most: 0.01, hard: 2400 }, BACK = { ...COMMON, body: 6000, soft: 300, most: 0.006, hard: 5000 }; let K = COMMON;
/** An arm's task with where the rest of the body is. */
type Placed = ArmGoal & { body: { head: THREE.Vector3; neck: THREE.Vector3; hips: THREE.Vector3; /** The other forearm, once that is planned, elbow and three quarters of the way to the wrist. */ arm?: THREE.Vector3[] } };
const P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), P = new THREE.Vector3(), N = new THREE.Vector3(), E = new THREE.Vector3();
/** Least distance between two straight limbs. */
const gap = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => { let m = 9; E.subVectors(d, c); for (let i = 0; i <= 8; i++) { P.lerpVectors(a, b, i / 8); const q = Math.max(0, Math.min(1, N.subVectors(P, c).dot(E) / Math.max(1e-6, E.lengthSq()))); N.copy(c).addScaledVector(E, q); m = Math.min(m, P.distanceTo(N)); } return m; };
/** The forearm keeps off the helmet, out of the shirt and clear of the other one. */
const touch = (g: Placed, o: ArmPose) => { const b = g.body; return Math.max(0, K.face - gap(o.elbow, o.wrist, b.head, b.head)) ** 2 * K.body + Math.max(0, K.rib - gap(o.elbow, o.wrist, b.hips, b.neck)) ** 2 * K.body + (b.arm ? Math.max(0, K.apart - gap(P1.lerpVectors(o.elbow, o.wrist, 0), P2.lerpVectors(o.elbow, o.wrist, 0.75), b.arm[0], b.arm[1])) ** 2 * K.body : 0); };
/** Going from one step to the next: the roll of the forearm in degrees, and the square of how far the elbow travels in metres. */
const TURN = (d: number) => (d / 30) ** 2 * 0.24 + Math.max(0, Math.abs(d) - 40) ** 2 * 0.03, SHIFT = (d2: number) => Math.max(0, d2 - K.free) * K.soft + Math.max(0, d2 - K.most) * K.hard;
/** The hand away from its place. Once the ball has gone the bottom hand eases its hold. */
const slid = (s: string, t: number, off: number) => (off / (s === 'R' && t > 0.68 ? 32 : 24)) ** 2 * 0.7 + Math.max(0, Math.abs(off) - 40) ** 2 * 0.02;

export interface Grip { L: number[]; R: number[]; /** How far the bat is turned in the hands' hold from where the stroke draws its face, in degrees. */ B: number[] }

/** With names given only those are planned again. */
export function plan(a: CharacterAssets, only?: string[]) {
  const act = new Actor(a, HALCYON.players[3], HALCYON.colours, 'batter', 'X'), res: Record<string, Grip> = {}, worst: Record<string, string> = {};
  /** What each arm is asked to do at every step, for balls a little to either side. */
  const goals = (k: string, x: Action, s: 'L' | 'R', B: number[]) => {
    const n = Math.round(x.dur / GRIP_STEP) + 1, z = SHOT_ANIMS[k as 'pull']?.z, G: Placed[][] = Array.from({ length: n }, () => []), arms = x.arms; x.arms = { L: [], R: [], B };
    // Each ball is played right through: what it changes about the stroke is settled before the ball is met and lasts to the finish.
    for (const dx of z === undefined ? [0] : [-0.15, 0, 0.15]) {
      act.contact = z === undefined ? null : { at: new THREE.Vector3(across(x) + dx, (HEIGHT[k] ?? 0.35) + dx * (k.startsWith('flick') ? 1.6 : 0.6), z), t: CONTACT_T, width: 0.09 };
      for (let i = 0; i < n; i++) { act.act(x, 0, Math.min(x.dur - 1e-4, i * GRIP_STEP)); act.update(0); const J = (j: string) => act.group.worldToLocal(act.jointWorld(j)), head = J('Head'); head.y += 0.09; G[i].push(Object.assign(act.rig.goals[s]!, { body: { head, neck: J('Neck'), hips: J('Pelvis') } }) as Placed); }
    }
    x.arms = arms; return G;
  };

  /** Which way the bat faces: as the stroke draws it at the ball and in the stance, and otherwise whichever way two hands that keep their places can best hold it. */
  const faces = (k: string, x: Action, lift: number | null) => {
    // For every way of facing it: the least each hand asks with its forearm turned each of these ways, so that no plan has a forearm turning on past where one stops.
    const n = Math.round(x.dur / GRIP_STEP) + 1, M = 24, Z = 5, w = (f: number) => near(f * 15, 0), hands: Record<string, number[][][]> = {};
    for (const s of ['L', 'R'] as const) { const rest = act.rig.armRest(s), G = goals(k, x, s, [0]); hands[s] = G.map((list, i) => {
      const g = list[list.length >> 1], t = i * GRIP_STEP, tab = Array.from({ length: M }, (_, f) => { const m = new Array(Z).fill(1e9); for (let e = 0; e < 360; e += 15) for (const l of [0, 15, 30, 45]) { const c = hold(rest, g, e * D, f * 15 * D, l * D, out) + carry(k, s, t, out.elbow.y - g.shoulder.y); for (let z = 0; z < Z; z++) m[z] = Math.min(m[z], c + Math.max(0, Math.abs(out.turn - (z - 2) * 45) - 24) ** 2 * 0.02); } return m; });
      return Array.from({ length: M }, (_, f) => Array.from({ length: Z }, (_, z) => Math.min(...[-45, -30, -15, 0, 15, 30, 45].map((o) => tab[((Math.round((HOME[s] + w(f) + o) / 15) % M) + M) % M][z] + slid(s, t, o))))); }); }
    const hit = k in SHOT_ANIMS, own = (i: number, f: number) => { const t = i * GRIP_STEP, phi = w(f); let c = (Math.abs(phi) / 90) * 0.3; if (k === 'guard' || t < 0.01) c += (phi / 8) ** 2; else if (lift !== null && Math.abs(t - 0.3) < 0.01) c += ((near(phi, lift) - lift) / 6) ** 2; if (hit && t > 0.49 && t < 0.67) c += (phi / 12) ** 2 * (t < 0.54 ? 0.6 : t > 0.64 ? 0.1 : 3); return c; };
    const N3 = M * Z * Z, at = (i: number, q: number) => { const f = Math.floor(q / Z / Z); return own(i, f) + hands.L[i][f][Math.floor(q / Z) % Z] + hands.R[i][f][q % Z]; }, roll = [0, 0.6, 5];
    let best = Array.from({ length: N3 }, (_, q) => at(0, q)); const back: Int32Array[] = [];
    for (let i = 1; i < n; i++) { const b = new Int32Array(N3), nb = new Array(N3); for (let q = 0; q < N3; q++) { const f = Math.floor(q / Z / Z), l = Math.floor(q / Z) % Z, r = q % Z; let m = 1e9, j = 0;
      for (let d = -3; d <= 3; d++) for (let u = Math.max(0, l - 2); u <= Math.min(Z - 1, l + 2); u++) for (let v = Math.max(0, r - 2); v <= Math.min(Z - 1, r + 2); v++) { const p = (((f + d + M) % M) * Z + u) * Z + v, c = best[p] + d * d * 0.35 + roll[Math.abs(u - l)] + roll[Math.abs(v - r)]; if (c < m) { m = c; j = p; } } b[q] = j; nb[q] = m + at(i, q); } best = nb; back.push(b); }
    let q = best.indexOf(Math.min(...best)); const B = [w(Math.floor(q / Z / Z))]; for (let i = n - 2; i >= 0; i--) { q = back[i][q]; B.unshift(near(w(Math.floor(q / Z / Z)), B[0])); } const off = 360 * Math.round(B[0] / 360); for (let i = 0; i < n; i++) B[i] -= off;
    // Smooth, but true where the ball is met.
    const pin = (i: number) => { const t = i * GRIP_STEP; return i === 0 || k === 'guard' || (lift !== null && Math.abs(t - 0.3) < 0.01) || (hit && t > 0.56 && t < 0.64); };
    for (let i = 0; i < n; i++) if (pin(i)) B[i] = lift !== null && Math.abs(i * GRIP_STEP - 0.3) < 0.01 && k !== 'guard' ? near(lift, B[i]) : near(0, B[i]);
    for (let q = 0; q < 12; q++) { const o = [...B]; for (let i = 1; i < n - 1; i++) if (!pin(i)) B[i] = (o[i - 1] + 2 * o[i] + o[i + 1]) / 4; } return B.map((v) => Math.round(v));
  };

  const pins: Partial<Record<'L' | 'R', { from: number[]; lift: number[] }>> = {}; let lift: number | null = null;
  const grid = (s: 'L' | 'R', q: number) => [Math.floor(q / NR / NL) * (360 / NT), HOME[s] + ROUND[Math.floor(q / NL) % NR], SL[q % NL]];
  // The backlift first: every stroke leaves the stance and comes to the top of it the same way.
  for (const [k, x] of [['trigger', BAT_ACTIONS.trigger], ...Object.entries(BAT_ACTIONS).filter(([k]) => k !== 'trigger')] as [string, Action][]) {
    if (only && k !== 'trigger' && !only.includes(k)) continue;
    K = k === 'backFootDrive' ? BACK : k.endsWith('DriveUp') ? { ...COMMON, face: 0.3 } : k === 'sweepUp' || k === 'slogSweep' ? { ...COMMON, face: 0.26 } : COMMON; const B = faces(k, x, k === 'trigger' ? null : lift), r: Grip = { L: [], R: [], B }; if (k === 'trigger') { const t0 = Math.round(0.45 / GRIP_STEP), m = B[B.length - 1]; for (let i = t0; i < B.length; i++) B[i] = m; lift = m; }
    let bad = 0, at = '', front: THREE.Vector3[][][] = [];
    for (const s of ['L', 'R'] as const) {
      const G = goals(k, x, s, B), n = G.length, rest = act.rig.armRest(s), pin = pins[s]; if (s === 'R') G.forEach((w, i) => w.forEach((g, j) => (g.body.arm = front[i][j])));
      const want = G.map((_, i) => (!pin ? null : k === 'guard' || i === 0 ? pin.from : Math.abs(i * GRIP_STEP - 0.3) < 0.01 ? pin.lift : null));
      const ask = (i: number, v: number[]) => { let c = 0; for (const o of G[i]) { c += hold(rest, o, v[0] * D, v[1] * D, v[2] * D, out) + touch(o, out); c += carry(k, s, i * GRIP_STEP, out.elbow.y - o.shoulder.y); } return c / G[i].length + slid(s, i * GRIP_STEP, v[1] - HOME[s]); };
      const spot = (i: number, v: number[]) => { const g = G[i][G[i].length >> 1]; hold(rest, g, v[0] * D, v[1] * D, v[2] * D, out); return { roll: out.turn, e: out.elbow.clone().sub(g.shoulder) }; };
      const rows = G.map(() => new Float32Array(S0 * 4)), table = G.map((_, i) => Float64Array.from({ length: S0 }, (_, q) => { const v = grid(s, q), p = want[i], c = p ? (((near(v[0], p[0]) - p[0]) / 15) ** 2 + ((v[1] - p[1]) / 15) ** 2 + ((v[2] - p[2]) / 15) ** 2) * 8 : ask(i, v), m = spot(i, v); rows[i].set([m.roll, m.e.x, m.e.y, m.e.z], q * 4); return c; }));
      let best = table[0]; const back: Int32Array[] = [];
      for (let i = 1; i < n; i++) {
        const nb = new Float64Array(S0), bk = new Int32Array(S0), to = rows[i], from = rows[i - 1];
        for (let q = 0; q < S0; q++) { const l = q % NL, f = Math.floor(q / NL) % NR, t = Math.floor(q / NR / NL); let m = Infinity, w = 0;
          for (let a = -2; a <= 2; a++) for (let b = Math.max(-1, -f); b <= Math.min(1, NR - 1 - f); b++) for (let c = Math.max(-1, -l); c <= Math.min(1, NL - 1 - l); c++) { const p = ((t + a + NT) % NT) * NR * NL + (f + b) * NL + l + c, v = best[p] + a * a * 0.2 + b * b * 0.8 + c * c * 0.1 + TURN(to[q * 4] - from[p * 4]) + SHIFT((to[q * 4 + 1] - from[p * 4 + 1]) ** 2 + (to[q * 4 + 2] - from[p * 4 + 2]) ** 2 + (to[q * 4 + 3] - from[p * 4 + 3]) ** 2); if (v < m) { m = v; w = p; } }
          nb[q] = m + table[i][q]; bk[q] = w; }
        best = nb; back.push(bk);
      }
      let q = 0; for (let i = 1; i < S0; i++) if (best[i] < best[q]) q = i;
      const path: number[][] = []; for (let i = n - 1; i >= 0; i--) { path.unshift(grid(s, q)); if (i) q = back[i - 1][q]; }
      path[0][0] = near(path[0][0], pin ? pin.from[0] : 0); for (let i = 1; i < n; i++) path[i][0] = near(path[i][0], path[i - 1][0]); want.forEach((p, i) => { if (p) path[i] = [near(p[0], path[i][0]), p[1], p[2]]; });
      // Off the grid and smooth.
      const local = (i: number, v: number[]) => { let c = ask(i, v) + Math.max(0, v[2] - 46, -10 - v[2]) ** 2 * 0.05; const me = spot(i, v);
        for (const j of [i - 1, i + 1]) if (path[j]) { const o = path[j], m = spot(j, o); c += ((v[0] - o[0]) / 15) ** 2 * 0.2 + Math.max(0, Math.abs(v[0] - o[0]) - 32) ** 2 * 0.05 + ((v[1] - o[1]) / 15) ** 2 * 0.5 + ((v[2] - o[2]) / 15) ** 2 * 0.15 + TURN(me.roll - m.roll) + SHIFT(me.e.distanceToSquared(m.e)); } return c; };
      for (const st of [8, 4, 2, 1]) for (let it = 0; it < 6; it++) for (let i = 0; i < n; i++) { if (want[i]) continue; let c = local(i, path[i]); for (let j = 0; j < 3; j++) for (const d of [st, -st]) { const v = [...path[i]]; v[j] += d; const m = local(i, v); if (m < c) { c = m; path[i] = v; } } }
      if (s === 'L') front = G.map((w, i) => w.map((g) => { hold(rest, g, path[i][0] * D, path[i][1] * D, path[i][2] * D, out); return [out.elbow.clone(), out.elbow.clone().lerp(out.wrist, 0.75)]; }));
      if (k === 'trigger') { const t0 = Math.round(0.45 / GRIP_STEP), m = path[n - 1]; for (let i = t0; i < n; i++) path[i] = [...m]; pins[s] = { from: path[0].map(Math.round), lift: m.map(Math.round) }; }
      r[s] = path.flat().map((v) => Math.round(v)); path.forEach((v, i) => { const c = ask(i, v); if (c > bad) { bad = c; hold(rest, G[i][G[i].length >> 1], v[0] * D, v[1] * D, v[2] * D, out); at = `${s} ${(i * GRIP_STEP).toFixed(2)} cost ${c.toFixed(1)} turn ${out.turn.toFixed(0)} flex ${out.flex.toFixed(0)} tilt ${out.tilt.toFixed(0)} round ${(v[1] - HOME[s]).toFixed(0)}`; } });
    }
    res[k] = r; worst[k] = at;
  }
  return { res, worst };
}
