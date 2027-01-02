/** Developer page, /lab.html?set=grips: plans how both arms go through every action that holds a bat. tools/grips.cjs saves the answer in grips.ts. */
import * as THREE from 'three';
import { HALCYON } from '../engine/players';
import { Actor } from './actor';
import { blank, hold, type ArmGoal } from './arm';
import type { CharacterAssets } from './assets';
import { BAT_ACTIONS, CONTACT_T, SHOT_ANIMS } from './poses';
import { GRIPS } from './grips';
import { GRIP_STEP, type Action } from './rig';

const D = Math.PI / 180, NT = 24, NR = 24, SL = [-15, 0, 15, 30, 45, 58], out = blank();
const HEIGHT: Record<string, number> = { pull: 0.95, pullUp: 0.95, hook: 1.5, hookUp: 1.5, squareCut: 0.9, squareCutUp: 1, straightDriveUp: 0.55, offDriveUp: 0.55, coverDriveUp: 0.55, onDriveUp: 0.55, lateCut: 0.75, backFootDefence: 0.8, backFootDrive: 0.9, ramp: 0.55 };
const WIDE: Record<string, number> = { offDrive: 0.25, offDriveUp: 0.25, coverDrive: 0.4, coverDriveUp: 0.4, squareCutUp: 0.5, squareCut: 0.5, lateCut: 0.35, backFootDrive: 0.12 };

/** Strokes that swing on through the ball. A front elbow that is up at contact would have to flip over just after it, so it stays under the shoulder. */
const UNDER = ['offDriveUp', 'flick', 'flickUp', 'sweep', 'sweepUp', 'straightDriveUp', 'coverDriveUp', 'onDriveUp'], under = (k: string, s: string, i: number, y: number) => (s === 'L' && UNDER.includes(k) && i * GRIP_STEP > 0.36 && i * GRIP_STEP < 0.78 ? Math.max(0, y + 0.12) ** 2 * 700 : 0);
/** The back elbow stays by the ribs as the hands come down high. */
const tuck = (k: string, s: string, i: number, y: number) => (s === 'R' && k === 'backFootDrive' && i * GRIP_STEP > 0.36 && i * GRIP_STEP < 0.66 ? Math.max(0, y + 0.16) ** 2 * 900 : 0);

/** Along the ground the top hand leads, with the front elbow up in front of the face as the bat comes down the line, and it goes on up with the hands from there. */
const LEADS = ['backFootDefence', 'backFootDrive', 'straightDrive', 'offDrive', 'coverDrive', 'onDrive'], leads = (k: string, s: string, i: number, y: number) => { const t = i * GRIP_STEP; return s === 'L' && LEADS.includes(k) && t > 0.5 && t < 0.96 ? Math.max(0, 0.02 - Math.max(0, t - CONTACT_T) * 0.3 - y) ** 2 * 900 : 0; };

/** With names given only those are planned again, on the backlift already saved. */
export function plan(a: CharacterAssets, only?: string[]) {
  const act = new Actor(a, HALCYON.players[3], HALCYON.colours, 'batter', 'X'), res: Record<string, { L: number[]; R: number[] }> = {}, worst: Record<string, string> = {};
  /** What each arm is asked to do at every step, for balls a little to either side. */
  const goals = (k: string, x: Action, s: 'L' | 'R') => { const n = Math.round(x.dur / GRIP_STEP) + 1, z = SHOT_ANIMS[k as 'pull']?.z; return Array.from({ length: n }, (_, i) => (z === undefined ? [0] : [-0.15, 0, 0.15]).map((dx) => { act.contact = z === undefined ? null : { at: new THREE.Vector3(-(WIDE[k] ?? 0.05) + dx, (HEIGHT[k] ?? 0.35) + dx * 0.6, z), t: CONTACT_T, width: 0.09 }; act.act(x, 0, Math.min(x.dur - 1e-4, i * GRIP_STEP)); act.update(0); return act.rig.goals[s]!; })); };
  /** The cheapest step from every state, looking either way. */
  const S0 = NT * NR * SL.length; const TURN = (d: number) => (d / 30) ** 2 * 0.12 + Math.max(0, Math.abs(d) - 60) ** 2 * 0.02;
  /** Metres squared an elbow travels in one step: free up to a hand's breadth, dear past what an arm can do. */
  const SHIFT = (d2: number) => Math.max(0, d2 - 0.02) * 12 + Math.max(0, d2 - 0.06) * 260;
  const costs = (rest: ReturnType<typeof act.rig.armRest>, g: ArmGoal[], roll: Float32Array) => Float64Array.from({ length: S0 }, (_, q) => { const t = Math.floor(q / NR / SL.length) * (360 / NT) * D, f = (Math.floor(q / SL.length) % NR) * (360 / NR) * D, l = SL[q % SL.length] * D; let c = 0; for (const o of g) c += hold(rest, o, t, f, l, out); hold(rest, g[g.length >> 1], t, f, l, out); roll[q * 4] = out.roll; const e = out.elbow.sub(g[g.length >> 1].shoulder); roll[q * 4 + 1] = e.x; roll[q * 4 + 2] = e.y; roll[q * 4 + 3] = e.z; return c / g.length; });
  const step = (best: Float64Array, to: Float32Array, from: Float32Array, bk?: Int32Array) => { const nb = new Float64Array(S0); for (let q = 0; q < S0; q++) { const l = q % SL.length, f = Math.floor(q / SL.length) % NR, t = Math.floor(q / NR / SL.length); let m = Infinity, w = 0;
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (let c = -1; c <= 1; c++) { const l0 = l + c; if (l0 < 0 || l0 >= SL.length) continue; const p = ((t + a + NT) % NT) * NR * SL.length + ((f + b + NR) % NR) * SL.length + l0, v = best[p] + a * a * 0.1 + b * b * 0.07 + c * c * 0.05 + TURN(to[q * 4] - from[p * 4]) + SHIFT((to[q * 4 + 1] - from[p * 4 + 1]) ** 2 + (to[q * 4 + 2] - from[p * 4 + 2]) ** 2 + (to[q * 4 + 3] - from[p * 4 + 3]) ** 2); if (v < m) { m = v; w = p; } }
    nb[q] = m; if (bk) bk[q] = w; } return nb; };
  /** What each way of holding the bat at the top of the backlift costs the strokes that follow it, so that one backlift suits them all. */
  const ahead = (s: 'L' | 'R') => { const sum = new Float64Array(S0), rest = act.rig.armRest(s); for (const [k, x] of Object.entries(SHOT_ANIMS)) { const G = goals(k, x.act, s), first = Math.round(0.3 / GRIP_STEP); let b = new Float64Array(S0), late = new Float32Array(S0 * 4); for (let i = G.length - 1; i > first; i--) { const c = costs(rest, G[i], late), early = new Float32Array(S0 * 4); costs(rest, G[i - 1], early); for (let q = 0; q < S0; q++) c[q] += b[q]; b = step(c, early, late) as Float64Array<ArrayBuffer>; } for (let q = 0; q < S0; q++) sum[q] += b[q]; } return sum; };
  const pins: Record<string, { from: number[]; lift: number[] }> = {};
  if (only) for (const s of ['L', 'R'] as const) { const g = GRIPS.trigger[s]; pins[s] = { from: g.slice(0, 3), lift: g.slice(-3) }; }
  for (const [k, x] of [['trigger', BAT_ACTIONS.trigger], ...Object.entries(BAT_ACTIONS).filter(([k]) => k !== 'trigger')] as [string, Action][]) {
    if (only && !only.includes(k)) { res[k] = GRIPS[k]; continue; }
    const r = { L: [] as number[], R: [] as number[] }; let bad = 0, at = '';
    for (const s of ['L', 'R'] as const) {
      const G = goals(k, x, s), N = G.length, rest = act.rig.armRest(s), S = NT * NR * SL.length, home = (s === 'L' ? 100 : -30);
      const cost = (g: ArmGoal[], t: number, f: number, l: number) => { let c = 0; for (const o of g) c += hold(rest, o, t * D, f * D, l * D, out); const off = (((f - home + 540) % 360) + 360) % 360 - 180; return c / g.length + (off / 90) ** 2 * 0.12; };
      const pin = pins[s], want: (number[] | null)[] = G.map((_, i) => (!pin ? null : k === 'guard' ? pin.from : i === 0 ? pin.from : Math.abs(i * GRIP_STEP - 0.3) < 0.01 ? pin.lift : null));
      const val = (i: number, q: number) => { const v = [Math.floor(q / NR / SL.length) * (360 / NT), (Math.floor(q / SL.length) % NR) * (360 / NR), SL[q % SL.length]], p = want[i]; if (p) { const d = (a: number, b: number) => { const e = (((a - b + 540) % 360) + 360) % 360 - 180; return (e / 15) ** 2; }; return (d(v[0], p[0]) + d(v[1], p[1]) + ((v[2] - p[2]) / 15) ** 2) * 8; } const off = (((v[1] - home + 540) % 360) + 360) % 360 - 180; return table[i][q] + (off / 90) ** 2 * 0.12 + under(k, s, i, rolls[i][q * 4 + 2]) + tuck(k, s, i, rolls[i][q * 4 + 2]) + leads(k, s, i, rolls[i][q * 4 + 2]); };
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
      const local = (i: number, v: number[]) => { let c = cost(G[i], v[0], v[1], v[2]) + (v[2] > 58 ? (v[2] - 58) ** 2 * 0.01 : 0); for (const o of [path[i - 1], path[i + 1]]) if (o) c += ((v[0] - o[0]) / 15) ** 2 * 0.1 + Math.max(0, Math.abs(v[0] - o[0]) - 32) ** 2 * 0.05 + ((v[1] - o[1]) / 15) ** 2 * 0.06 + Math.max(0, Math.abs(v[1] - o[1]) - 40) ** 2 * 0.05 + ((v[2] - o[2]) / 15) ** 2 * 0.04 + Math.max(0, Math.abs(v[2] - o[2]) - 45) ** 2 * 0.05; const me = at3(i, v); c += under(k, s, i, me.e.y) + leads(k, s, i, me.e.y); for (const j of [i - 1, i + 1]) if (path[j]) { const o = at3(j, path[j]); c += TURN(me.roll - o.roll) + SHIFT(me.e.distanceToSquared(o.e)); } return c; };
      for (const st of [8, 4, 2, 1]) for (let it = 0; it < 8; it++) for (let i = 0; i < N; i++) { if (want[i]) continue; let c = local(i, path[i]); for (let j = 0; j < 3; j++) for (const d of [st, -st]) { const v = [...path[i]]; v[j] += d; const n = local(i, v); if (n < c) { c = n; path[i] = v; } } }
      if (k === 'trigger') pins[s] = { from: path[0], lift: path[N - 1] };
      r[s] = path.flat().map((v) => Math.round(v)); path.forEach((v, i) => { const c = cost(G[i], v[0], v[1], v[2]); if (c > bad) { bad = c; hold(rest, G[i][G[i].length >> 1], v[0] * D, v[1] * D, v[2] * D, out); at = `${s} ${(i * GRIP_STEP).toFixed(2)} cost ${c.toFixed(2)} roll ${out.roll.toFixed(0)} flex ${out.flex.toFixed(0)} tilt ${out.tilt.toFixed(0)} twist ${out.twist.toFixed(0)}`; } });
    }
    res[k] = r; worst[k] = at;
  }
  return { res, worst };
}
