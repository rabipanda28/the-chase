import { Beyond, type Hit } from './beyond';
import * as THREE from 'three';
import { CONFIG } from '../engine/config';
import { beaten, effort, type Effort } from '../engine/effort';
import { costWords, faultOf, FRONT, type Fault } from '../engine/fault';
import type { Match, RunPlan } from '../engine/match';
import { againTime, arrival, rolled, throwTime, type Returning, type RunAnalysis } from '../engine/outcome';
import { ALL_PLAYERS, HALCYON, UMBRAL } from '../engine/players';
import { isLofted, isPunched } from '../engine/shots';
import { angleTo, ballAt, CREASE_Z, dirOf, ropeDistance, STUMPS_Z } from '../engine/trajectory';
import type { Appeal, BallRecord, Cost, Delivery, FieldSetting, HitResult, HowOut, Overthrow, ShotId } from '../engine/types';
import { Actor } from './actor';
import type { CharacterAssets } from './assets';
import { Flight, PAD } from './flight';
import { makeBall } from './gear';
import { ROOM } from './room';
import * as P from './poses';
import { BAT_SWEET, type Action } from './rig';
import { buildStadium, focusShadows, type Stadium } from './stadium';
import type { Stage } from './stage';

/** Nearer the stumps than this, a fielder throws underarm. */
const CLOSE = 12;
/** Everything needed to perform one ball. The same object is used live and for the replay. */
interface Script {
  delivery: Delivery; field: FieldSetting; shot: ShotId; lofted: boolean; punch?: boolean; contact: BallRecord['contact']; /** How the body shows what went wrong. */ fault?: Fault | null; cost?: Cost; hit: HitResult | null;
  /** The dismissal to act out, including one cancelled by a free hit. */
  how: HowOut | null; out: boolean; /** What the umpire had to judge. */ appeal?: Appeal | null; /** Time stops once the finger is up, for the player to ask for a review. */ wait?: boolean; bowler: string; striker: number; nonStriker: number;
  run: { n: number; /** Last run they set off on: the one the wicket falls on, or n. */ to: number; option: RunAnalysis | null; /** Index of the batter run out, or null. */ wicket: number | null; end: 'striker' | 'bowler'; back: RunPlan['back']; /** Set off this much later than usual, having first stayed. */ late: number; /** A throw that ran past the stumps, and what they did about it. */ loose?: Overthrow | null } | null;
}
/** Something the stopped picture shows, and whether it is as it should be. */
export interface Mark { ok: boolean; text: string; p: THREE.Vector3 }
type Cam = 'field' | 'bowl' | 'follow' | 'boundary' | 'side' | 'replay' | 'celebrate' | 'orbit' | 'stumps' | 'catch' | 'batter' | 'runs' | 'leaving' | 'finale' | 'tense' | 'track' | 'nick' | 'still' | 'front';
export type Sfx = 'rope' | 'boards' | 'stand' | 'bat' | 'edge' | 'pad' | 'stumps' | 'bounce' | 'catch' | 'four' | 'six' | 'wicket' | 'drop' | 'throw';

const V = () => new THREE.Vector3(), tmp = V(), tmp2 = V();
/** Ground covered per second by each running clip at normal speed, measured from the feet. */
const PACE = { walk: 1.41, run: 3.13, sprint: 5.64 };
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Share of a run covered after t of T seconds: up to speed, hold it, then ease off to a last short step. */
function travel(t: number, T: number, end = 0.12): number {
  const up = Math.min(0.5, T * 0.25), off = Math.min(0.55, T * 0.3), full = up / 2 + (T - up - off) + (off * (1 + end)) / 2; if (t <= 0) return 0; if (t >= T) return 1;
  const w = Math.max(0, t - (T - off)); return (t < up ? (t * t) / (2 * up) : up / 2 + Math.min(t, T - off) - up + w - ((1 - end) * w * w) / (2 * off)) / full;
}
/** Seconds to turn through an angle. A half turn takes about half a second, not the blink that a small one does. */
const turnFor = (a: number) => THREE.MathUtils.clamp(Math.abs(angle(a)) * 0.17, 0.3, 0.55);
/** Metres covered t seconds into slowing from speed v to a stand over secs. */
const brake = (v: number, t: number, secs: number) => { t = THREE.MathUtils.clamp(t, 0, secs); return v * t * (1 - t / (2 * secs)); };
/** Seconds a batter takes to pull up for the next run once the bat is over the line. */
const PULL_UP = 0.32;
const UP = new THREE.Vector3(0, 1, 0), H1 = new THREE.Vector3(), H2 = new THREE.Vector3();
const ease = (s: number) => { s = Math.min(1, Math.max(0, s)); return s * s * (3 - 2 * s); };

/** Taken in the air, whether or not it counts. */
const inAir = (h: HitResult) => h.kind === 'caught' || !!h.held;
const how0 = (r: BallRecord) => r.wicket?.how ?? r.reprieve ?? '-';

export class Director {
  readonly stadium: Stadium;
  private batters: Record<number, Actor> = {};
  private fielders: Record<string, Actor> = {};
  private umpires: Actor[] = [];
  private ball = makeBall();
  private trail: THREE.Mesh; private guide = new THREE.Group();
  private s: Script | null = null; private flight: Flight | null = null;
  private t = 0; private speed = 1; private running = false; private endAt = Infinity; private onEnd: (() => void) | null = null;
  private events: { t: number; f: () => void; done?: boolean }[] = []; private movers: ((t: number, dt: number) => void)[] = [];
  private tc = 0; private contactPos = V(); private ballMode: (t: number) => void = () => {};
  private walkers = new Map<Actor, { x: number; z: number; yaw: number; speed: number; done: () => void; there?: boolean }>();
  private broken: { w: Stadium['wickets']['striker']; t: number; v: THREE.Vector3[] } | null = null;
  private cam: Cam = 'orbit'; private camT = 0; private camPos = V(); private camLook = V(); private camFov = 30; private cut = true; private camSide = 1; private follow = V();
  private promptAt = Infinity; private onPrompt: (() => void) | null = null;
  private runup: { t: number; from: number; /** Where the run gives way to the action, and how long it takes. */ to: number; secs: number; bowler: Actor; onRelease: () => void } | null = null;
  private star: Actor | null = null; private fired = 0;
  onSfx: (s: Sfx, strength?: number) => void = () => {};
  silent = false;

  constructor(private stage: Stage, private assets: CharacterAssets, private match: () => Match | null) {
    this.stadium = buildStadium(assets, stage.scene, stage.quality === 'high');
    stage.scene.add(this.ball, this.guide); this.ball.visible = false;
    this.trail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.004, 1, 8).rotateX(Math.PI / 2).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22, depthWrite: false })); stage.scene.add(this.trail); this.trail.visible = false;
    UMBRAL.players.forEach((p) => { this.fielders[p.id] = this.add(new Actor(assets, p, UMBRAL.colours, p.role === 'keeper' ? 'keeper' : 'fielder', 'KORVA')); });
    const ump = { shirt: '#c9cdd2', trim: '#8d1f2c', trousers: '#191b22', accent: '#fff' };
    [['Male_Adult_14', 0.98], ['Male_Adult_12', 1.02]].forEach(([h, s]) => this.umpires.push(this.add(new Actor(assets, { name: 'Umpire', number: 0, look: { head: h as string, sleeves: 'long', height: s as number, build: 1.05 } }, ump, 'umpire', ''))));
    this.umpires[0].place(-0.1, -STUMPS_Z - 1.9, 0); this.umpires[0].act(P.UMP_READY); this.squareLeg();
    UMBRAL.players.forEach((p, i) => { const a = this.fielders[p.id], an = (i / 11) * 6.28; a.place(Math.sin(an) * 14, Math.cos(an) * 14, an + Math.PI); a.clip(['idle1', 'idle2', 'look', 'breathe'][i % 4]); });
  }
  private add(a: Actor) { this.stage.scene.add(a.group); a.update(0); return a; }
  private batter(i: number): Actor {
    if (!this.batters[i]) { this.batters[i] = this.add(new Actor(this.assets, HALCYON.players[i], HALCYON.colours, 'batter', 'NOVEX')); this.batters[i].group.visible = false; }
    return this.batters[i];
  }
  setQuality(high: boolean) { this.stadium.setQuality(high); }

  /** The second umpire, back at square leg. */
  private squareLeg() { const u = this.umpires[1]; u.place(-21, STUMPS_Z - 0.6, Math.PI / 2); u.clip('idle2', 1, 0); }
  /** They get out of the way of a fielder running from one place to another. */
  private makeWay(x0: number, z0: number, x1: number, z1: number, t0: number) {
    const u = this.umpires[1], { x, z } = u.group.position, dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); if (L < 1) return; const q = ((x - x0) * dx + (z - z0) * dz) / L, off = ((x - x0) * dz - (z - z0) * dx) / L, go = 1.5 - Math.abs(off); if (q < -1 || q > L + 1 || go < 0.3) return;
    const side = off < 0 ? -1 : 1, ux = (dz / L) * side, uz = (-dx / L) * side, yaw = Math.atan2(ux, uz), secs = Math.max(0.5, go / 2.4); this.ev(t0, () => this.locomote(u, go / secs, 0.12)); this.ev(t0 + secs, () => u.clip('idle2', 1, 0.3));
    this.movers.push((t) => { if (t < t0 || t > t0 + secs + 0.6) return; const e = travel(t - t0, secs), a = ease((t - t0) / 0.2) * (1 - ease((t - t0 - secs) / 0.5)); u.place(x + ux * go * e, z + uz * go * e, Math.PI / 2 + angle(yaw - Math.PI / 2) * a); });
  }
  /** The dismissed batter turns and goes. They cross with the next one on the way in. */
  walkOff(i: number) {
    const a = this.batters[i]; if (!a?.group.visible) return; const { x, z } = a.group.position; this.speed = 1; a.contact = null; a.look = null; a.watch = null;
    this.walkTo(a, x + 24, z * 0.5, Math.PI / 2, 15, () => { a.group.visible = false; }, false); this.star = a; this.setCam('leaving');
  }

  /* ---------- Between balls ---------- */

  /** Nothing of a ball that was still in play may carry on into the new match. */
  newMatch() { this.stop(); this.onPrompt = null; this.endAt = Infinity; this.judged = false; this.walkers.clear(); this.speed = 1; this.held = false; this.ball.visible = false; this.s = null; this.flight = null; this.star = null; for (const b of Object.values(this.batters)) b.group.visible = false; const m = this.match()!; const gone = m.history[m.history.length - 1]?.wicket?.batter ?? 0; this.placeBatters(m.striker < 0 ? gone : m.striker, m.nonStriker < 0 ? gone : m.nonStriker, true); } // All out: nobody is left to come in, so the last one stands there still.

  /** Moves everyone into position and shows the field. */
  showField(field: FieldSetting, bowlerId: string, wide: boolean) {
    this.stop(); this.speed = 1; this.clearGuide(); this.ball.visible = false; this.stadium.wickets.striker.reset(); this.stadium.wickets.bowler.reset(); this.broken = null;
    const m = this.match()!;
    this.placeBatters(m.striker, m.nonStriker, false);
    for (const s of field.spots) {
      const a = this.fielders[s.playerId]; a.look = null; a.watch = null; a.phase = Math.random() * 8;
      if (s.slot === 'bowler') { this.walkTo(a, 0.85, -this.runLength(bowlerId) - CREASE_Z - 1.5, 0, 2.2, () => a.clip('breathe')); continue; }
      const yaw = Math.atan2(-s.x, STUMPS_Z - s.z);
      this.walkTo(a, s.x, s.z, s.slot === 'keeper' ? Math.PI : yaw, 2.2, () => (s.slot === 'keeper' ? a.act(P.KEEPER_READY, 0.4) : a.clip(['idle1', 'look', 'breathe', 'idle2'][Math.floor(a.phase) % 4], 1, 0.4)));
    }
    this.umpires[0].act(P.UMP_READY, 0.4); this.squareLeg();
    this.setCam(wide ? 'field' : 'side');
  }
  private runLength(id: string) { return ALL_PLAYERS[id].bowl!.kind === 'pace' ? 13.5 : 4.6; }

  private placeBatters(st: number, ns: number, snap: boolean) {
    for (const [i, b] of Object.entries(this.batters)) if (Number(i) !== st && Number(i) !== ns && !this.walkers.has(b)) b.group.visible = false;
    const S = this.batter(st), N = this.batter(ns);
    for (const [a, x, z, yaw, act] of [[S, 0, CREASE_Z, Math.PI, P.GUARD], [N, -1.25, -CREASE_Z + 0.25, 0, null]] as const) {
      const ready = () => (act ? a.act(act, 0.4) : a.clip('idle1', 1, 0.4)); a.contact = null; a.look = null; a.watch = null;
      if (!a.group.visible || snap) { a.group.visible = true; const walk = !snap; a.place(walk ? x + 5.5 : x, walk ? z * 0.62 : z, yaw); if (walk) this.walkTo(a, x, z, yaw, 2.4, ready); else ready(); }
      else this.walkTo(a, x, z, yaw, 1.8, ready);
    }
  }
  private walkTo(a: Actor, x: number, z: number, yaw: number, secs: number, done: () => void, cut = true) {
    let d = Math.hypot(x - a.group.position.x, z - a.group.position.z);
    if (d < 0.25) { a.place(x, z, yaw); done(); this.walkers.delete(a); return; }
    // The picture has just cut to a new camera. Whoever has a long way to go is already most of the way there, not tearing across the ground.
    if (cut && d > secs * 3.4) { const q = 1 - (secs * 3.4) / d; a.place(a.group.position.x + (x - a.group.position.x) * q, a.group.position.z + (z - a.group.position.z) * q, Math.atan2(x - a.group.position.x, z - a.group.position.z)); d *= 1 - q; }
    const sp = Math.max(1.4, d / secs); this.locomote(a, sp); this.walkers.set(a, { x, z, yaw, speed: sp, done });
  }
  private locomote(a: Actor, sp: number, fade = 0.2) {
    const c = sp < 2.3 ? 'walk' : sp < 4.6 ? 'run' : 'sprint'; a.clip(c, Math.min(1.7, sp / PACE[c] / a.scale), fade);
  }
  /** Keeps every pair of legs in time with the ground: the stride follows how fast the player is really moving. */
  private was = new Map<Actor, { x: number; z: number; v: number; t: number; still?: number }>();
  private strides(dt: number) {
    for (const a of [...Object.values(this.fielders), ...Object.values(this.batters)]) { const g = a.group.position, m = this.moved.get(a); if (!m) this.moved.set(a, { x: g.x, z: g.z, vx: 0, vz: 0 }); else if (dt > 1e-4) { m.vx = (g.x - m.x) / dt; m.vz = (g.z - m.z) / dt; m.x = g.x; m.z = g.z; if (Math.hypot(m.vx, m.vz) > 14) m.vx = m.vz = 0; } }
    for (const a of [...Object.values(this.fielders), ...Object.values(this.batters)]) {
      const g = a.group.position, w = this.was.get(a), s = a.playing; if ('act' in s && s.act === P.SLIDE_BAT && w && this.t > w.t) { const v = Math.hypot(g.x - w.x, g.z - w.z) / Math.max(dt, 1e-4); if (v < 14) a.rate = THREE.MathUtils.clamp(v / 6.25 / a.scale, 0.05, 1.6); }
      if (!w || !('clip' in s) || this.t < w.t || this.t - w.t > dt * 1.5) { this.was.set(a, { x: g.x, z: g.z, v: -1, t: this.t }); continue; }
      // A leap in one frame is an animation handing over, not a stride.
      const raw = Math.hypot(g.x - w.x, g.z - w.z) / Math.max(dt, 1e-4); if (raw > 14) { w.x = g.x; w.z = g.z; w.t = this.t; continue; }
      const now = Math.min(9, raw), v = w.v < 0 ? now : w.v + (now - w.v) * Math.min(1, dt * 18); w.x = g.x; w.z = g.z; w.v = v; w.t = this.t;
      if (!(s.clip in PACE)) { if (v > 0.8) this.locomote(a, v, 0.15); continue; }
      const c0 = s.clip as keyof typeof PACE;
      // Come to a stand: out of the running stride, not frozen in the middle of it.
      if (v < 0.25) { s.speed = 0.35; if ((w.still = (w.still ?? 0) + dt) > 0.12) a.clip('idle1', 1, 0.3); continue; }
      w.still = 0;
      // Pushing off: keep the stride they set off with, slowed to suit, rather than walk, then run, then sprint inside half a second.
      if (now > v + 0.15 && c0 !== 'walk') { s.speed = v / PACE[c0] / a.scale; continue; }
      const c = c0, want = c === 'walk' ? (v > 2.5 ? 'run' : c) : c === 'run' ? (v > 4.7 ? 'sprint' : v < 1.7 ? 'walk' : c) : v < 3.9 ? 'run' : c, speed = Math.min(1.9, v / PACE[want] / a.scale);
      if (want !== c) a.clip(want, speed, 0.16); else s.speed = speed;
    }
  }
  /** How fast everyone was moving in the last frame, so a change of plan starts from there and not from a dead stop. */
  private moved = new Map<Actor, { x: number; z: number; vx: number; vz: number }>();
  private velocity(a: Actor) { return this.moved.get(a) ?? { x: 0, z: 0, vx: 0, vz: 0 }; }
  /** Turns a player on the spot over a moment instead of all at once. */
  private turn(a: Actor, x: number, z: number, t0: number, secs = 0.4) {
    t0 = Math.max(t0, this.t); let from = NaN; this.movers.push((t) => { if (t < t0 || t > t0 + secs + 0.1) return; if (isNaN(from)) from = a.group.rotation.y; const to = Math.atan2(x - a.group.position.x, z - a.group.position.z); a.group.rotation.y = from + angle(to - from) * ease((t - t0) / secs); });
  }
  private finishWalks() { for (const [a, w] of this.walkers) { a.place(w.x, w.z, w.yaw); if (!w.there) w.done(); } this.walkers.clear(); }

  /* ---------- Bowling ---------- */

  /** Runs the bowler in. Resolves at the moment of release with time held. */
  bowl(d: Delivery, field: FieldSetting, bowlerId: string): Promise<void> {
    this.finishWalks(); this.setCam('bowl');
    const m = this.match()!, bowler = this.fielders[bowlerId], L = this.runLength(bowlerId), pace = d.kind === 'pace', quick = ALL_PLAYERS[bowlerId].bowl!.kph, v = pace ? THREE.MathUtils.clamp(4.8 + (quick - 108) * 0.024, 4.8, 5.8) : 2.6; // From how fast they are, not how fast this ball is: a slower one must not show.
    const s: Script = { delivery: d, field, shot: 'leave', lofted: false, contact: 'none', hit: null, how: null, out: false, bowler: bowlerId, striker: m.striker, nonStriker: m.nonStriker, run: null };
    this.s = s; this.ball.visible = true; this.trail.visible = false;
    const start = this.mark(bowler, d), kind = pace ? 'pace' : 'spin', to = start + P.BOWL_FROM[kind] * bowler.scale, secs = (to - start + L) / v;
    bowler.place(0.55, start - L, 0); this.locomote(bowler, v, 0.3);
    this.batter(s.striker).act(P.GUARD, 0.3);
    this.creep = []; for (const f of field.spots) if (f.slot !== 'bowler' && f.slot !== 'keeper' && !f.deep) { const a = this.fielders[f.playerId]; this.creep.push({ a, t: -secs - P.RELEASE_T + 0.3 + a.phase * 0.06 }); }
    return new Promise((res) => { this.held = false; this.runup = { t: -secs - P.RELEASE_T, from: start - L, to, secs, bowler, onRelease: res }; });
  }

  /** Starts the run-up further in, with this many seconds left before the action. */
  wind(left: number) { for (let i = 0; i < 600 && this.runup && this.runup.t < -P.RELEASE_T - left; i++) { this.updateRunup(1 / 60); this.actors(1 / 60); } if (this.runup) this.inFingers(this.runup.bowler); }

  /** Where the action is measured from: the front foot lands on the line, or over it for a no-ball. */
  private mark(b: Actor, d: Delivery) { return -CREASE_Z - 0.78 * b.scale - (d.noBall ? -0.22 : 0.08); }
  private action(id: string) { const b = ALL_PLAYERS[id].bowl!; return b.kind === 'pace' ? (b.action === 'sling' ? P.BOWL_SLING : b.action === 'skid' ? P.BOWL_SKID : P.BOWL_PACE) : /leg/i.test(b.style) ? P.BOWL_LEG : /off/i.test(b.style) ? P.BOWL_OFF : P.BOWL_SPIN; }
  /** The ball rests on the fingers, a little beyond the last joint drawn. */
  private inFingers(a: Actor) { a.jointWorld('R Hand', H1); a.jointWorld('R Finger2', H2); this.ball.position.copy(H2).addScaledVector(H2.sub(H1).normalize(), 0.035); }
  private creep: { a: Actor; t: number }[] = [];
  private updateRunup(dt: number) {
    const r = this.runup!, d = this.s!.delivery, kind = d.kind === 'pace' ? 'pace' : 'spin', act = this.action(this.s!.bowler), start = this.mark(r.bowler, d), before = r.t;
    r.t += dt; if (before < -P.RELEASE_T + 0.12) r.bowler.drift((r.to - r.from) / r.secs * dt, before >= -P.RELEASE_T); for (const c of this.creep) if (before < c.t && r.t >= c.t) c.a.act(P.READY, 0.6);
    if (r.t < -P.RELEASE_T) { const s = 1 - (-r.t - P.RELEASE_T) / r.secs; r.bowler.place(0.55, r.from + (r.to - r.from) * s, 0); }
    // The action carries the hips on from where the run has brought them, so nothing stops at the crease.
    else if (before < -P.RELEASE_T) { r.bowler.place(0.55, r.to, 0); r.bowler.shiftRoot(-P.BOWL_FROM[kind]); r.bowler.act(act, 0.12, r.t + P.RELEASE_T - dt); r.bowler.drift(((r.to - r.from) / r.secs) * (r.t + P.RELEASE_T), true); this.batter(this.s!.striker).act(P.TRIGGER, 0.25); this.batter(this.s!.nonStriker).act(P.BACKUP, 0.4); }
    if (r.t >= 0) {
      r.bowler.place(0.55, start, 0); r.bowler.act(act, 0, P.RELEASE_T); r.bowler.update(0); this.inFingers(r.bowler); tmp.copy(this.ball.position);
      this.flight = new Flight(d, tmp.clone()); this.t = 0; this.running = false; this.runup = null; this.speed = 0; this.showGuide(); r.onRelease();
    }
  }

  /** Trajectory line, pitch marker and stump-line marker. */
  /** `plain` is for a review: one colour whatever the ball is doing, no marks, and nothing drawn until `unroll` says so. */
  private showGuide(plain = false) {
    this.clearGuide(); const f = this.flight!, d = f.d, col = plain ? '#0a86ff' : d.wide ? '#ffb400' : d.hitsStumps ? '#ff2a12' : '#0a86ff', pts: THREE.Vector3[] = [];
    const end = f.tStumps, off = plain ? 0 : f.tStumps * 0.06, full = plain && this.unpitched; for (let i = 0; i <= 60; i++) pts.push(f.tracked(off + ((end - off) * i) / 60, full));
    const mat = (o: number, c = col, over = true) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.15), transparent: true, opacity: o, depthWrite: false, depthTest: !over, side: THREE.DoubleSide, fog: false });
    const curve = new THREE.CatmullRomCurve3(pts); this.guide.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 90, 0.034, 8), mat(0.8, col, plain)), new THREE.Mesh(new THREE.TubeGeometry(curve, 90, 0.09, 8), mat(0.16, col, plain)));
    if (plain) { const at = [0]; for (let i = 1; i <= 60; i++) at.push(at[i - 1] + pts[i].distanceTo(pts[i - 1])); this.path = { at: at.map((v) => v / at[60]), end, tubes: this.guide.children.map((c) => (c as THREE.Mesh).geometry), full, t: 0, from: 0, to: 0, secs: 1, u: 1 }; }
    if (f.pitch && !full) { for (const [a, b, o] of [[0, 0.34, 0.55], [0.3, 0.38, 1], [0.38, 0.42, 1], [0, 0.1, 1]]) { const r = new THREE.Mesh(new THREE.RingGeometry(a, b, 36).rotateX(-Math.PI / 2), mat(o, a === 0.38 || b === 0.1 ? '#ffffff' : col, plain)); r.position.copy(f.pitch).setY(plain ? 0.02 : 0.05); r.scale.z = 2.2; r.visible = !plain; r.userData.at = Math.min(f.tBounce, f.timeAt(PAD) - 0.03); this.guide.add(r); } }
    const e = f.at(end), x = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.085, 28), mat(1)); x.position.copy(e).setZ(STUMPS_Z - 0.05); x.visible = !plain; x.userData.at = end; this.guide.add(x);
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(0.2286, 20.1).rotateX(-Math.PI / 2), mat(0.13, '#ffffff', plain)); lane.position.y = plain ? 0.012 : 0.04; this.guide.add(lane); this.guide.children.forEach((c, i) => { c.renderOrder = c === lane ? 50 : 51 + i; });
  }
  private path: { /** How far along the drawn path each sixtieth of the time is. */ at: number[]; end: number; full: boolean; tubes: THREE.BufferGeometry[]; t: number; from: number; to: number; secs: number; u: number } | null = null;
  /** The path grows as far as where it pitched, the pad or the stumps, taking this many seconds. */
  unroll(to: 'pitch' | 'pad' | 'stumps', secs: number) { const p = this.path, f = this.flight!; if (!p) return; const pad = f.timeAt(PAD); p.from = p.t; p.to = to === 'pitch' ? (!p.full && f.pitch ? Math.min(f.tBounce, pad - 0.03) : pad * 0.6) : to === 'pad' ? pad : p.end; p.secs = secs; p.u = 0; }
  /** All of the part being drawn, at once: a tap has moved things on. */ unrolled() { if (this.path && this.path.u < 1) this.grow(this.path.secs); }
  private grow(dt: number) {
    const p = this.path; if (!p || (p.u >= 1 && p.t > 0)) return; p.u = Math.min(1, p.u + dt / p.secs); p.t = p.from + (p.to - p.from) * p.u; const i = Math.min(59.999, (p.t / p.end) * 60), k = Math.floor(i), far = p.at[k] + (p.at[k + 1] - p.at[k]) * (i - k);
    for (const g of p.tubes) g.setDrawRange(0, Math.round(far * 90) * 48); this.flight!.tracked(p.t, p.full, this.ball.position); this.guide.children.forEach((c) => { if (c.userData.at !== undefined) c.visible = p.t >= c.userData.at - 0.002; });
  }
  clearGuide() { this.path = null; this.guide.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); this.guide.clear(); }

  /* ---------- Performing the outcome ---------- */

  /** Play from release. Calls prompt when the batters must decide on running, if the ball is in play. */
  play(m: Match, rec: BallRecord | null, shot: ShotId, { lofted, punch }: { lofted: boolean; punch?: boolean }, prompt: (() => void) | null): Promise<void> {
    const o = m.inPlay, s = this.s!;
    s.shot = shot; s.punch = isPunched(shot, punch); s.lofted = rec ? rec.lofted : !s.punch && isLofted(shot, lofted);
    if (rec) { s.contact = rec.contact; s.hit = rec.hit; s.how = rec.wicket?.how ?? rec.reprieve; s.out = !!rec.wicket; } else { s.contact = o!.contact; s.hit = o!.hit; s.how = o!.out?.how ?? null; s.out = !!o!.out; }
    s.cost = rec ? rec.cost : o!.cost; s.fault = faultOf(s.cost, shot, s.delivery);
    const a = (s.appeal = rec ? rec.appeal : m.appeal); s.wait = !rec && !!a; if (a) { s.how = a.how; s.out = a.given; }
    this.clearGuide(); this.build(s); if (rec?.hit?.kind === 'fielded') { s.run = { n: 0, to: 0, option: null, wicket: null, end: 'striker', back: null, late: 0 }; this.buildRunning(s, this.tc); } this.running = true; this.speed = 1;
    if (prompt && s.wait) this.onPrompt = prompt; else if (prompt) { this.promptAt = this.tc + CONFIG.presentation.runPromptAt; this.onPrompt = prompt; if (s.hit?.kind === 'fielded') this.endAt = Infinity; }
    return new Promise((res) => { this.onEnd = res; });
  }
  speed1() { this.speed = 1; }
  /** The player asked for a review: no celebration. */
  halt() { if (!this.running) return; this.running = false; this.events = []; this.movers = []; this.speed = 1; const f = this.onEnd; this.onEnd = null; f?.(); }
  /** The third umpire's replay, stopped where the ball meets the pad or passes the bat. `out` is how it will end. */
  review(out: boolean): Promise<void> { const s = this.s!; s.out = out; s.wait = false; this.judged = true; const p = this.replay(); this.judged = false; this.endAt = s.appeal!.how === 'lbw' ? this.flight!.timeAt(PAD) + 0.02 : this.tc + 0.012; if (s.appeal!.how !== 'lbw') this.ev(this.tc - 0.12, () => this.setCam('nick')); return p.then(() => { this.speed = 0; }); }
  /** The appeal has been dealt with, so nobody appeals again. */ private judged = false;
  /** The verdict is in: the ball goes on to the gloves or drops, and the batter finishes the stroke, from where the third umpire stopped the picture. */
  finish(): Promise<void> { this.setCam('side'); this.ballMode(this.t); /* Tracking has had the ball: it goes back to where it was. */ this.silent = true; this.running = true; this.speed = 1; this.endAt = this.t + (this.s!.out ? 2.6 : 1.5); return new Promise((res) => { this.onEnd = () => { this.silent = false; res(); }; }); }
  /** The ball under review had not pitched when it met the pad. */
  get unpitched() { const a = this.s?.appeal; return a?.how === 'lbw' && !!this.flight?.onTheFull(a.pitch); }
  /** Ball tracking, seen from down the pitch with nobody in the way. The path itself comes a part at a time, from `unroll`. */
  track(on: boolean) {
    const s = this.s!, a = s.appeal; if (a?.how !== 'lbw') return; for (const p of [this.batter(s.striker), this.batter(s.nonStriker), this.fielders[s.field.spots[1].playerId], this.fielders[s.bowler]]) p.group.visible = !on;
    if (on) {
      this.showGuide(true); // A white ring where it met the pad.
      const pad = new THREE.Mesh(new THREE.RingGeometry(0.055, 0.085, 28), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.flight!.at(this.flight!.timeAt(PAD), pad.position); pad.renderOrder = 60; pad.visible = false; pad.userData.at = this.flight!.timeAt(PAD); this.guide.add(pad); this.grow(0); this.setCam('track'); } else this.clearGuide();
  }
  /** Tells the performance what was decided and how it ended. */
  commitRuns(plan: RunPlan) { this.applyPlan(plan); this.buildRunning(this.s!, Math.max(this.t, this.tc)); this.speed = 1; }
  /** They stayed, and now they go after all. */
  setOff(plan: RunPlan) { this.events.length = this.runEvents; this.movers.length = this.runMovers; this.ballMode = this.inFlight; this.commitRuns(plan); }
  /** Stopped or sent back: the batters change what they do, and the throw is planned again. */
  changeRuns(plan: RunPlan) { const now = Math.max(this.t, this.tc); this.applyPlan(plan); this.buildThrow(this.s!, now); }
  private applyPlan(p: RunPlan) {
    const s = this.s!, out = p.out ? (p.option!.victim === 'striker' ? s.striker : s.nonStriker) : null, run = { n: p.n, to: p.fall || p.n, option: p.option, wicket: out, end: p.option?.end ?? 'bowler' as const, back: p.back, late: p.late };
    if (s.run) Object.assign(s.run, run); else s.run = run; if (s.hit?.kind !== 'fielded') return; s.how = p.out ? 'run out' : null; s.out = p.out;
  }

  /** When a batter should finish run k. */
  private due(k: number, i: number, isS: boolean) { return this.tc + arrival(k, HALCYON.players[i].bat.speed, isS) + (this.s!.run?.late ?? 0); }
  /** The run (1 to 4) a batter is on at time t, and whether they have set off on it. */
  private legOf(t: number, i: number, isS: boolean, n: number, t0: number) { const half = CONFIG.running.turnTime * 0.5, arr = (k: number) => this.due(k, i, isS); let k = 1; while (k < n && t > arr(k) + half) k++; return { k, started: t > (k === 1 ? t0 : arr(k - 1) + half) }; }

  /** Where the plan has a batter at time t, for judging the risk. What is drawn also shows them pulling up and turning, which must not alter the odds. */
  private planned(i: number, isS: boolean, k: number, t: number): number {
    const home = isS ? 1 : -1, dir = (k % 2 ? -1 : 1) * home, n = isS ? 0 : 1, arr = (j: number) => this.due(j, i, isS), line = CREASE_Z + 0.15 - P.REACH.run;
    const from = k === 1 ? this.runFrom[n] : arr(k - 1) + CONFIG.running.turnTime * 0.5, q = THREE.MathUtils.clamp((t - from) / (arr(k) - from), 0, 1), zA = k === 1 ? this.runZ[n] : -dir * line; return zA + (dir * line - zA) * (q < 0.2 ? (q * q) / 0.36 : (q - 0.1) / 0.9);
  }
  /** What the player may still change: finish run `stop` and no more, or turn back during run `back`. Null once the throw is on its way. */
  recall(): { stop: number | null; back: number | null; /** On the last run called, with time to turn for another. */ more: boolean; u: number; from: { striker: Returning; nonStriker: Returning } } | null {
    const s = this.s, r = s?.run; if (!this.running || !s || !r || r.back || this.t > this.armAt - 0.05) return null;
    if (!r.n) return { stop: null, back: null, more: false, u: this.t - this.tc, from: { striker: { dist: 0, turning: false }, nonStriker: { dist: 0, turning: false } } };
    const S = this.legOf(this.t, s.striker, true, r.to, this.runFrom[0]), N = this.legOf(this.t, s.nonStriker, false, r.to, this.runFrom[1]), k = Math.max(S.k, N.k);
    const where = (i: number, isS: boolean, l: { k: number; started: boolean }): Returning => { const side = (isS ? 1 : -1) * ((k - 1) % 2 ? -1 : 1), gap = CREASE_Z + 0.15 - this.planned(i, isS, l.k, this.t) * side, turning = l.k === k && l.started; const left = gap - P.REACH.run; return { dist: left < 0.15 ? 0 : left, turning }; };
    const from = { striker: where(s.striker, true, S), nonStriker: where(s.nonStriker, false, N) }, far = Math.max(S.k === k ? from.striker.dist : 0, N.k === k ? from.nonStriker.dist : 0);
    const o = { stop: k < r.n ? k : null, back: far <= 12.5 ? k : null, more: k === r.n && r.n < 4 && this.t < Math.min(this.due(r.n, s.striker, true), this.due(r.n, s.nonStriker, false)) - 0.1, u: this.t - this.tc, from }; return o.stop || o.back || o.more ? o : null;
  }

  /** The runs called for, as things stand. */
  get goingFor() { return this.s?.run?.n ?? 0; }
  get canReplay() { return !!this.s && !!this.flight; }
  /** A replay is on: true for one the player asked for, which also shows the running. */
  private again: { watch: boolean; /** Stopped at contact: null until then, true while it is, false once it plays on. */ stop?: boolean } | null = null;
  /** Same script, same clock, different camera. The strike and the catch are slow, the flight between them is cut. */
  replay(watch = false): Promise<void> {
    const s = this.s!; this.finishWalks(); this.silent = true; this.again = { watch }; this.events = []; this.movers = [];
    for (const f of s.field.spots) { const a = this.fielders[f.playerId]; if (f.slot === 'bowler') continue; a.look = null; a.watch = null; a.place(f.x, f.z, f.slot === 'keeper' ? Math.PI : Math.atan2(-f.x, STUMPS_Z - f.z)); a.act(f.slot === 'keeper' ? P.KEEPER_READY : P.READY, 0); }
    const b = this.fielders[s.bowler]; b.place(0.55, this.mark(b, s.delivery), 0); b.act(this.action(s.bowler), 0, P.RELEASE_T);
    for (const [i, x, z, y] of [[s.striker, 0, CREASE_Z, Math.PI], [s.nonStriker, -1.25, -CREASE_Z + 0.25, 0]] as const) { const a = this.batter(i); a.group.visible = true; a.contact = null; a.look = null; a.watch = null; a.place(x, z, y); a.act(i === s.striker ? P.TRIGGER : P.BACKUP, 0, 0.6); }
    for (const [i, a] of Object.entries(this.batters)) if (Number(i) !== s.striker && Number(i) !== s.nonStriker) a.group.visible = false;
    this.stadium.wickets.striker.reset(); this.stadium.wickets.bowler.reset(); this.broken = null; this.umpires[0].act(P.UMP_READY, 0); this.squareLeg(); this.ball.visible = true; this.star = null;
    this.t = 0; this.build(s); this.ball.position.copy(this.flight!.from); if (s.run) this.buildRunning(s, this.tc + CONFIG.presentation.runPromptAt);
    this.camSide = -this.camSide; this.running = true; this.speed = 1;
    if (this.lost(s)) { while (this.t < 60 && (this.t < this.throwArrive - 1.3 || (s.run!.loose?.out && !this.extra))) this.step(1 / 30, false); this.setCam('stumps'); } else this.setCam('replay');
    this.speed = CONFIG.presentation.replaySpeed; const whole = this.endAt;
    if (!(watch && s.run?.n && !s.out)) this.endAt = Math.min(this.endAt, this.replayEnd(s));
    // A six is left in the air to end on the batter. It still lands, unseen, so the picture agrees with the card. So does a four still on its way to the rope.
    return new Promise((res) => { this.onEnd = () => { if (s.hit?.kind === 'six' || s.hit?.kind === 'four') while (this.t < whole) this.step(1 / 20, false); this.silent = false; this.again = null; res(); }; });
  }
  /** A replay the player asked for stops where the bat meets the ball, once, for them to look at the shot. */
  private get stops() { return !!this.again!.watch && this.again!.stop === undefined && this.cam === 'replay' && this.s!.shot !== 'leave'; }
  get still() { return !!this.again?.stop; }
  playOn() { if (!this.again?.stop) return; this.again.stop = false; this.marks = []; this.setCam('replay'); }
  /** What the stopped picture shows, each at a place on the body. */
  marks: Mark[] = [];
  /** Up to three things about the shot, measured on the picture itself. A fault is marked only when it is the one that cost the shot, and a good thing only when it is plainly there. */
  private judge(): Mark[] {
    const s = this.s!, a = this.batter(s.striker), b = this.ball.position, out: Mark[] = [], words = costWords(s.cost, s.shot, s.delivery), bad = (p: THREE.Vector3) => out.push({ ok: false, text: words[0].toUpperCase() + words.slice(1), p }), good = (text: string, p: THREE.Vector3) => out.push({ ok: true, text, p });
    const head = a.jointWorld('Head').clone(), toe = a.jointWorld('L Toe0').clone(), top = a.batPoint(0).clone(), end = a.batPoint(0.86).clone(), mid = a.batPoint(0.5).clone(), side = Math.abs(top.x - end.x) / top.distanceTo(end), high = b.y > 0.85, front = FRONT.includes(s.shot), straight = front || s.shot === 'backFootDefence' || s.shot === 'backFootDrive'; head.y += 0.08;
    if (s.fault === 'head') bad(head); else if (straight && !high && b.x - head.x > -0.06 && b.x - head.x < 0.36 && b.z - head.z > -0.48) good('Head over the ball', head); else if (!straight && !s.cost) good('Head still', head);
    if (s.fault === 'foot') bad(toe); else if (front && !high && b.z - toe.z > -0.16 && b.z - toe.z < 0.42 && Math.abs(b.x - toe.x) < 0.42) good('Foot to the ball', toe);
    if (s.fault === 'hand') bad(mid); else if (straight && side < 0.2 && top.y - end.y > 0.75 * top.distanceTo(end)) good('Straight bat', mid);
    return out;
  }
  /** Where each mark is on the screen, from 0 to 1. */
  get marked() { const c = this.stage.camera; return this.marks.map((m) => { tmp.copy(m.p).project(c); return { ...m, x: (tmp.x + 1) / 2, y: (1 - tmp.y) / 2 }; }); }
  /** How fast the replay goes at this moment, and where it cuts to next. */
  private pace() {
    const s = this.s!, hit = s.hit, t = this.t, slow = CONFIG.presentation.replaySpeed, P2 = this.again!; if (this.lost(s)) { this.speed = slow; return; }
    if (this.cam === 'replay') {
      this.speed = t < this.tc - 0.4 ? 0.7 : !hit || t < this.tc + 0.3 ? slow : 1;
      if (hit && this.far(hit) && t > this.tc + 0.42) { const to = this.tc + this.gatherPoint(hit) - 0.6; while (this.t < to) this.step(1 / 30, false); this.setCam('catch'); }
      else if (hit?.kind === 'six' && t > this.tc + 1.1) this.setCam('batter');
      else if (P2.watch && s.run?.n && hit?.kind === 'fielded' && t > this.tc + 1.1) this.setCam('runs');
    }
    if (this.cam === 'catch') this.speed = 0.5; else if (this.cam === 'batter' || this.cam === 'runs') this.speed = 1;
  }
  /** Caught well away from the bat, so the replay goes to the catch. */
  private far(h: HitResult) { return h.kind === 'caught' && Math.hypot(h.at.x, h.at.z - CREASE_Z) > 7; }
  /** Somebody was run out, on a run that was called or on an overthrow. */
  private lost(s: Script) { return !!s.run && (s.run.wicket !== null || !!s.run.loose?.out); }
  private replayEnd(s: Script) { if (s.hit?.kind === 'six') return this.tc + 2.7; if (s.hit && this.far(s.hit)) return this.tc + this.gatherPoint(s.hit) + 0.75;
     return this.lost(s) ? this.throwArrive + 0.7 : s.hit?.kind === 'caught' ? this.tc + this.gatherPoint(s.hit) + 0.95 : s.hit ? this.tc + Math.min(s.hit.t + 0.5, 4.6) : this.tc + 1.1; }
  /** Ends a replay early. It still runs on to its last frame unseen, so a broken wicket is never left standing. */
  skip() { if (this.running) { const quiet = this.silent; this.silent = true; for (let i = 0; i < 400 && this.t < this.endAt - 0.05; i++) this.step(1 / 20, false); this.silent = quiet; this.running = false; const f = this.onEnd; this.onEnd = null; f?.(); } }
  private stop() { this.running = false; this.again = null; this.silent = false; this.marks = []; this.onEnd = null; this.events = []; this.movers = []; this.promptAt = Infinity; this.runup = null; this.ballMode = () => {}; this.trail.visible = false; }

  private throwArrive = 0; private faults: string[] = [];
  private ev(t: number, f: () => void) { this.events.push({ t, f }); }
  private sfx(s: Sfx, k = 1) { if (!this.silent) this.onSfx(s, k); }

  private build(s: Script) {
    const f = this.flight!, d = s.delivery, st = this.batter(s.striker), keeper = this.fielders[s.field.spots[1].playerId], bowler = this.fielders[s.bowler];
    this.events = []; this.movers = []; this.stretch = null; this.faults = []; this.promptAt = Infinity; this.star = null; this.offEarly = false; this.heading = null; this.keeperSide.clear(); this.keeperGo = 0; this.passing.clear(); this.receiver = null; this.deadAt = Infinity;
    // Which stroke to act out. A missed deadline shows an instinctive block or leave.
    const stroke = s.shot === 'leave' ? s.shot : P.strokeOf(s.shot, s.lofted, f.at(f.timeAt(P.SHOT_ANIMS[s.shot].z)).y / st.scale, { yorker: !!f.pitch && d.kind === 'pace' && d.length === 'yorker', punch: !!s.punch });
    const by = f.at(f.timeAt(0.1)), how = P.leaveOf(by.y / st.scale, by.x), anim = stroke === 'leave' ? { act: P.LEAVES[how], z: 0.3 } : s.punch ? { ...P.SHOT_ANIMS[stroke], act: { ...P.SHOT_ANIMS[stroke].act, checked: P.CONTACT_T } } : P.SHOT_ANIMS[stroke];
    let depth = anim.z;
    if (f.pitch && d.kind === 'pace' && d.length === 'yorker' && !anim.act.kneel) depth = Math.min(depth, 0.35);
    // Further down the pitch to a fuller ball: 1 for one pitched right up, 0 for a good length that no stride will get to.
    const full = f.pitch ? THREE.MathUtils.clamp((6.6 - d.pitchM) / 3.6, 0, 1) : 0.5; if (anim.act.stride && depth === anim.z) depth += -0.08 + 0.26 * full;
    // A pull at one pitched right up is met later and nearer the body, or the batter would have to dive after it.
    if (f.pitch && (stroke === 'pull' || stroke === 'pullUp')) depth = Math.max(0.2, depth - 0.3 * THREE.MathUtils.smoothstep(full, 0.3, 0.75));
    const tc = (this.tc = f.timeAt(depth)); const cp = f.at(tc, this.contactPos), touches = (!!s.hit && !s.hit.off) || s.contact === 'edge';
    // Miss: the bat goes close to the ball but not to it.
    const target = cp.clone(); if (!touches && s.contact === 'miss') target.add(new THREE.Vector3(d.x > 0.2 ? -0.16 : 0.13, cp.y > 0.5 ? -0.15 : 0.16, 0));
    // One over the head is taken high on the blade, near the splice. Reaching up to middle it, the hands run out of height and the toe tips back into the chest.
    if (stroke === 'backFootDefence' || stroke === 'backFootDrive') target.y -= 0.85 * Math.max(0, target.y - 1.36 * st.scale);
    // Nor does a miss chase a ball the stroke was never going to reach: a hook at a full one swings over the top.
    if (!touches && stroke !== 'leave') { const b = anim.act.keys.find((k) => k.t === P.CONTACT_T)?.p.bat; if (b) { const high = b[1] + (BAT_SWEET * b[4]) / Math.hypot(b[3], b[4], b[5]); target.y = THREE.MathUtils.clamp(target.y, high - 0.3, high + 0.3); } }
    // The pull towards the ball belongs to the stroke alone. Set any earlier it drags the waiting batter down the pitch.
    const stand = { x: st.group.position.x, z: st.group.position.z };
    // The same ball always looks the same, here and in the replay.
    const own = (k: number) => { const v = Math.sin((d.x * 131 + d.pitchM * 17 + cp.y * 53 + k * 7.3) * 12.9898) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
    const begin = Math.max(0, tc - P.CONTACT_T); st.contact = null; this.ev(begin, () => { st.contact = stroke === 'leave' ? null : { at: target, t: P.CONTACT_T, width: 0.075, stand, full, fault: s.fault, vary: [1, 2, 3].map(own), jar: touches && (s.contact === 'mistimed' || s.contact === 'edge') ? Math.sign(own(4)) : 0 }; st.act(anim.act, 0.16, P.CONTACT_T - tc + this.t - this.lastDt); }); // On the ball's clock, not the frame's: a frame late and the bat has gone past.
    // A cut needs the arms free. With the ball close to the body the batter steps away to leg to make the room, rather than playing it from behind the hip.
    if (s.shot === 'squareCut' || s.shot === 'lateCut') {
      const b = anim.act.keys.find((k) => k.t === P.CONTACT_T)!.p.bat!, reach = -(b[0] + (BAT_SWEET * b[3]) / Math.hypot(b[3], b[4], b[5])) * st.scale, x0 = st.group.position.x, by = THREE.MathUtils.clamp(cp.x - x0 - reach, -0.45, 0);
      if (by < -0.05) { stand.x += by; this.movers.push((t) => { if (t >= begin && t <= tc + 0.05) st.place(x0 + by * ease((t - begin) / (tc - begin - 0.06)), st.group.position.z); }); }
    }
    // A ball that beats the bat goes past the batter, not through them: they step just clear of its line.
    else if (!s.hit && s.how !== 'lbw' && s.how !== 'stumped' && !(s.contact === 'miss' && d.hitsStumps && !s.how)) {
      const b = f.at(f.timeAt(0.1)), x0 = st.group.position.x, x = (b.x - x0) / st.scale, room = ROOM[stroke === 'leave' ? how : stroke]?.[Math.round((b.y / st.scale - 0.1) / 0.2)];
      if (room && x > room[0] && x < room[1]) { const off = x - room[0], leg = x - room[1], by = (off < -leg ? off : leg) * st.scale; stand.x += by; this.movers.push((t) => { if (t >= begin && t <= tc + 0.05) st.place(x0 + by * ease((t - begin) / (tc - begin - 0.06)), st.group.position.z); }); }
    }
    st.look = null;
    // Eyes on the ball out of the hand, down to where it meets the bat, and a moment longer: the head lifts after the shot, not before it.
    if (stroke !== 'ramp') { const eye = this.ball.position.clone(); this.ev(0.02, () => { st.watch = eye; }); this.movers.push((t) => { eye.copy(f.at(Math.min(tc, t + 0.06), tmp)); /* A little ahead of it, as eyes are. */ if (t > tc + 0.2 && st.watch === eye) st.watch = null; }); }
    this.ev(0.02, () => { bowler.look = null; keeper.look = this.ball.position; });
    // No bounce to hear from a ball that hits the pad on the full.
    if (f.pitch && !(f.tBounce >= f.timeAt(PAD) && (s.how === 'lbw' || (s.contact === 'miss' && d.hitsStumps && !s.how)))) this.ev(f.tBounce, () => this.sfx('bounce'));
    // Bowler follows through and jogs to a halt.
    const on = d.kind === 'pace' ? 1.2 : 0.4; this.ev(1.35 - P.RELEASE_T, () => { if (this.offEarly) return; this.stepOut(bowler); bowler.clip('walk', 0.9, 0.3); });
    let bz = NaN, lead = 0, called = false; this.bowlerGo = Infinity; this.hipZ = NaN;
    this.movers.push((t) => { const u = t - (1.35 - P.RELEASE_T), hz = bowler.jointWorld('Pelvis', H1).z; this.hipV = isNaN(this.hipZ) ? 0 : (hz - this.hipZ) / Math.max(this.lastDt, 1e-4); this.hipZ = hz; if (this.receiver === bowler || t >= this.bowlerGo) called = true; if (u < 0 || called) return; if (isNaN(bz)) { bz = bowler.group.position.z; lead = this.lastDt; } const q = Math.min(1, (u + lead) / 0.9); bowler.place(0.55 + q * 0.5, bz + 2 * on * (q - q * q * 0.5) * 0.5, 0); if (u >= 0.9 && u - this.lastDt < 0.9 && !this.offEarly && 'clip' in bowler.playing) bowler.clip('idle1', 1, 0.35); });

    // Ball: hand to bat, then whatever follows.
    const kz = keeper.group.position.z, tk = f.tStumps + (kz - 0.55 - STUMPS_Z) / (f.v * 0.8);
    const toKeeper = (from: THREE.Vector3, t0: number, nick = false) => {
      const kp = f.at(tk), side = d.x > -0.05 ? 1 : -1, wide = nick ? (side > 0 ? 0.35 : -0.25) : 0; kp.y = THREE.MathUtils.clamp(kp.y, 0.3, 2.0); kp.x += wide; kp.z = kz - 0.5;
      // An edge has turned enough to miss the stumps by a ball's width, never through them.
      if (nick) { const q = (STUMPS_Z - from.z) / (kp.z - from.z); if ((from.x + (kp.x - from.x) * q) * side < 0.17) kp.x = from.x + (0.17 * side - from.x) / q; }
      const kx = THREE.MathUtils.clamp(kp.x, -2.2, 2.2);
      this.ev(tk - 0.42, () => { const dx = kx - keeper.group.position.x, move = Math.abs(dx) > 0.45 ? dx - Math.sign(dx) * 0.3 : 0, x0 = keeper.group.position.x, tt = this.t; if (move) this.movers.push((t) => keeper.place(x0 + move * ease((t - tt) / 0.36), kz, Math.PI)); const k = keeper.scale; keeper.act(s.how === 'stumped' ? P.KEEPER_STUMP(-(dx - move) / k, kp.y / k, (x0 + move) / k, (kz - STUMPS_Z) / k) : P.KEEPER_TAKE(-(dx - move), kp.y / k), 0.12); });
      this.ev(tk, () => this.sfx('catch', 0.5));
      this.ballMode = (t) => { if (t < t0) f.at(t, this.ball.position); else if (t < tk) { const q = (t - t0) / (tk - t0); if (wide) this.ball.position.lerpVectors(from, kp, q); else { f.at(t, this.ball.position); this.ball.position.lerp(kp, q * q * q); } } else this.hold(keeper); };
      return kp;
    };

    if (s.hit?.off === 'keeper') { this.ev(tc, () => this.sfx('edge')); toKeeper(cp.clone(), tc, true); this.gatherer = keeper; this.stretch = null; this.heading = null; this.inGloves = tk; if (!s.run) this.endAt = Infinity; }
    else if (s.hit) this.buildHit(s, tc);
    else if (s.how === 'bowled') {
      const hitT = s.contact === 'edge' ? tc + (f.tStumps - tc) * 1.25 : f.tStumps, chop = s.contact === 'edge', end = f.at(f.tStumps);
      if (chop) this.ev(tc, () => this.sfx('edge'));
      end.y = Math.min(end.y, 0.66); end.x = THREE.MathUtils.clamp(end.x, -0.1, 0.1);
      this.ballMode = (t) => { if (t < (chop ? tc : hitT)) f.at(t, this.ball.position); else if (t < hitT) this.ball.position.lerpVectors(cp, end, (t - tc) / (hitT - tc)); else { const u = t - hitT; this.ball.position.set(end.x + u * 1.5, Math.max(0.036, end.y + u * 1.4 - 4.9 * u * u), STUMPS_Z + 0.1 + Math.min(4, u * 5)); } };
      this.ev(hitT, () => { this.break('striker', end.x); this.sfx('stumps'); }); this.ending(s, hitT);
    } else if (s.how === 'lbw' || (s.contact === 'miss' && d.hitsStumps && !s.how)) {
      // Into the pads, or blocked when no shot was chosen.
      const padT = f.timeAt(PAD), pp = f.at(padT); this.ev(padT, () => this.sfx('pad', 0.6));
      this.ballMode = (t) => { if (t < padT) f.at(t, this.ball.position); else { const u = t - padT; this.ball.position.set(pp.x + 0.5 * Math.min(u, 1.2), Math.max(0.036, pp.y + u * 0.7 - 4.9 * u * u), pp.z - Math.min(1.1, u * 1.2)); } };
      if (!this.judged) for (const a of [bowler, keeper]) this.ev(padT + 0.25, () => { if (a === bowler) { this.offEarly = called = true; if ('act' in a.playing && this.t < 1.35) this.stepOut(a); this.coast(a, 0.45); } a.act(P.APPEAL, 0.2); a.look = tmp.set(0, 1.5, -STUMPS_Z - 2).clone(); });
      this.ending(s, padT + 0.4);
    } else {
      const nick = s.how === 'caught behind' && s.appeal?.edge !== false; if (nick) this.ev(tc, () => this.sfx('edge'));
      toKeeper(cp.clone(), tc, nick);
      if (s.how === 'stumped') { this.ev(tk + P.STUMP_T.hit - P.STUMP_T.take, () => { this.break('striker', 0, -1); this.sfx('stumps'); }); // Far enough down that the back foot is clearly out, even for a stroke played off it.
        const foot = Math.min(...anim.act.keys.flatMap((k) => [k.p.lf?.[2] ?? 0, k.p.rf?.[2] ?? 0])), out = Math.max(0.75, 0.55 - foot * st.scale), secs = 0.64 + (out - 0.75) * 0.3; stand.x = 0; stand.z = CREASE_Z - out;
        this.movers.push((t) => { const u = ease((t - tc - 0.05 + secs) / secs); st.place(0, CREASE_Z - out * u, Math.PI); }); this.ending(s, tk + 0.25); }
      else { if (s.appeal && !s.out && !this.judged) for (const a of [bowler, keeper]) this.ev(tk + 0.2, () => { if (a === bowler) { this.offEarly = called = true; if ('act' in a.playing && this.t < 1.35) this.stepOut(a); this.coast(a, 0.45); } a.act(a === keeper ? P.APPEAL_BALL() : P.APPEAL, 0.2); }); this.ending(s, tk); }
    }
  }

  /** Ball held in both hands. */
  /** In both hands while they are together, in the right once they part. */
  private held = false; private holder: Actor | null = null; private hold(a: Actor) { this.held = true; this.holder = a; a.jointWorld('L Finger2', H1); a.jointWorld('R Finger2', H2); const apart = ease((H1.distanceTo(H2) - 0.14) / 0.12); this.ball.position.lerpVectors(H1, H2, 0.5); if (apart > 0) this.ball.position.lerp(a.jointWorld('R Finger22', H1).lerp(H2, 0.5), apart); }
  private hands(a: Actor, l: THREE.Vector3, r: THREE.Vector3) { a.jointWorld('L Finger2', l); a.jointWorld('R Finger2', r); return l.lerp(r, 0.5); }
  /** How far a batter still is from the line, with the bat counted once it is on the ground. Negative is home. */
  private short(a: Actor, side: number) { const tip = a.batPoint(0.86, H1), body = CREASE_Z - a.group.position.z * side; return tip.y < 0.3 ? Math.min(body, CREASE_Z - tip.z * side) : body; }

  /** The bowler broke off the follow-through to field the ball. */
  private offEarly = false;
  /** When the bowler sets off for a ball that is theirs to field, and how fast the action is carrying the hips along the pitch. */
  private bowlerGo = Infinity; private hipV = 0; private hipZ = NaN;
  /** Out of the bowling action without a dead stop: the body keeps the pace the action gave it. */
  private stepOut(a: Actor) { a.settle(); const g = a.group.position; this.moved.set(a, { x: g.x, z: g.z, vx: 0, vz: this.hipV }); }
  /** Whoever last went to the stumps for the throw. */
  private receiver: Actor | null = null;
  /** Where the fielder going for the ball will take it. */
  private heading: { a: Actor; x: number; z: number; /** Where they started, across the pitch. */ from: number; until: number; /** Where they plan to be at time t. */ at: (t: number, out: THREE.Vector3) => THREE.Vector3 } | null = null;
  private lastDt = 0.016; private gatherer: Actor | null = null;

  /** A dive or a slide for this ball, if the rules left the fielder no easier way. */
  private stretch: Effort = null;
  /** When the keeper takes a thin nick. */
  private inGloves = 0;
  private buildHit(s: Script, tc: number) {
    this.stretch = effort(s.hit!, s.field); if (this.stretch && ballAt(s.hit!.path, this.gatherPoint(s.hit!)).y > (this.stretch === 'dive' ? 0.75 : 0.4)) this.stretch = null; // Bouncing past at waist height: nobody goes to ground for that.
    const h = s.hit!, cp = this.contactPos.clone(), f = this.flight!, boundary = h.kind === 'four' || h.kind === 'six', cr = boundary ? 0 : this.gatherPoint(h);
    // Bowled on a free hit: the ball goes on through the stumps, and only then runs away.
    const chop = s.contact === 'edge', offAt = h.off ? (f.tStumps - tc) * (chop ? 1.25 : 1) : 0, end = f.at(f.tStumps); end.y = Math.min(end.y, 0.66); end.x = THREE.MathUtils.clamp(end.x, -0.1, 0.1); const free = ballAt(h.path, offAt);
    if (h.off) { this.ev(tc + offAt, () => { this.break('striker', end.x); this.sfx('stumps'); }); if (chop) this.ev(tc, () => this.sfx('edge')); }
    else this.ev(tc, () => { this.sfx(chop ? 'edge' : 'bat', s.contact === 'middled' ? 1 : s.contact === 'good' ? 0.75 : 0.45); });
    const pos = (u: number) => { if (h.off) { if (u < offAt) return chop ? tmp.lerpVectors(cp, end, u / offAt) : f.at(tc + u, tmp); const b = ballAt(h.path, u), q = 1 - ease((u - offAt) / 0.5); tmp.set(b.x + (end.x - free.x) * q, Math.max(0.036, b.y + (end.y - free.y) * q), b.z + (end.z - free.z) * q); return u > offAt + 0.05 ? clear(tmp, u) : tmp; }
      const b = ballAt(h.path, u), q = 1 - ease(u / 0.5); return tmp.set(b.x + (cp.x) * q, Math.max(0.036, b.y + (cp.y - h.path.startHeight) * q), b.z + (cp.z - (CREASE_Z - 0.2)) * q); return clear(tmp, u); };
    const back = dirOf(h.path.angle), past = back.z > 0.2 && back.x * ((s.field.spots[1].z - CREASE_Z) / back.z) < s.field.spots[1].x ? -1 : 1;
    // A straight hit passes beside the bowler's stumps and the umpire, never through them.
    const lean = dirOf(h.path.angle).x < 0 ? -1 : 1, clear = (p: THREE.Vector3, u: number) => { const gap = 0.55 - p.x * lean; if (gap > 0 && p.y < 2.4) p.x += lean * gap * Math.exp(-(((p.z + STUMPS_Z + 1) / 5) ** 2)) * Math.min(1, Math.max(0, stopU - u) / 0.35) * Math.min(1, (2.4 - p.y) / 0.6);
      // Nor through the striker's stumps, on the way behind.
      if (!h.off && p.y < 0.95) { const need = 0.19 - Math.abs(p.x); if (need > 0) p.x += (p.x < 0 || (p.x === 0 && past < 0) ? -1 : 1) * need * Math.exp(-(((p.z - STUMPS_Z) / 0.6) ** 2)) * Math.min(1, (0.95 - p.y) / 0.15); }
      // Nor through the keeper, when it is not theirs to take.
      if (h.fielder !== 1 && p.y < 2.2) { const k = this.fielders[s.field.spots[1].playerId].group.position, off = p.x - k.x, room = 0.7 - Math.abs(off); if (room > 0) p.x += past * room * Math.exp(-(((p.z - k.z) / 2.5) ** 2)); } return p; };
    const stopU = boundary ? 99 : cr, dropU = h.dropped ? this.reachable(h, h.tDrop) : 0; const taker = boundary ? null : this.fielders[s.field.spots[h.fielder].playerId]; this.gatherer = taker;
    // Past the rope the ball is a solid thing among solid things.
    const handL = V(), handR = V(); let over: Beyond | null = null, u0 = Infinity;
    if (boundary) {
      const R = CONFIG.fielding.boundary - 0.05, r = (u: number) => { const p = pos(u); return Math.hypot(p.x, p.z); }; let a = 0, b = 0; while (b < 14 && r(b) < R) { a = b; b += 1 / 60; } for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (r(m) < R) a = m; else b = m; }
      u0 = a; const p1 = pos(u0).clone(), p0 = pos(u0 - 0.02).clone(); over = new Beyond(p1, p1.clone().sub(p0).multiplyScalar(50));
      for (const x of over.hits) this.ev(tc + u0 + x.t, () => this.bump(x));
    }
    // The last moment closes on the hands, wherever they have got to.
    const meet = (u: number, secs: number) => { if (taker && u > stopU - secs) this.ball.position.lerp(this.hands(taker, handL, handR), ease(1 - (stopU - u) / secs)); };
    this.ballMode = (t) => {
      this.ball.visible = true; if (t < tc) { f.at(t, this.ball.position); return; }
      const u = t - tc;
      if (h.dropped && u > dropU && u < stopU && taker) {
        // Out of the hands and down at their feet, a little in front, where they can stoop for it.
        const w = u - dropU, a = ballAt(h.path, dropU), y = taker.group.rotation.y, out = 0.22 * Math.min(1, w / 0.55); this.ball.position.set(a.x + Math.sin(y) * out, Math.max(0.036, a.y + w * 0.6 - 4.9 * w * w), a.z + Math.cos(y) * out); meet(u, 0.2); return;
      }
      if (u < stopU) {
        if (over && u >= u0) over.at(u - u0, this.ball.position); else this.ball.position.copy(pos(u));
                meet(u, inAir(h) ? 0.2 : 0.12);
        return;
      }
      if (taker) this.hold(taker);
    };
    if (taker) {
      const spot = s.field.spots[h.fielder], g = ballAt(h.path, h.dropped ? dropU : cr), high = g.y > 1.15, flying = inAir(h) || h.dropped, keeper = h.fielder === 1;
      const actT = h.dropped ? dropU : cr, far = Math.hypot(g.x - spot.x, g.z - spot.z), pace = far / Math.max(0.3, actT - CONFIG.fielding.reaction), full = this.stretch, reach = full === 'dive' ? P.STRETCH.reach * taker.scale : full ? 0.42 : high ? 0.32 : 0.5;
      // On the move they take it in front of them, facing the way they are running. Otherwise they face the bat, as does a bowler with no time to turn.
      // Hit hard, with time to get behind it and set: a knee goes down.
      const near = Math.max(0, actT - 0.05), then = ballAt(h.path, near), rush = Math.hypot(g.x - then.x, g.z - then.z) / (actT - near || 1), down = !full && !flying && !keeper && h.fielder !== 0 && rush > 9.5 && actT > 0.62 && far / (actT - 0.3 - CONFIG.fielding.reaction) < 6.5;
      const quick = h.fielder === 0 && actT < 0.78, dir = full || (!quick && !down && far > 1.2 && pace > (flying ? 4.5 : 2.2)) ? Math.atan2(g.x - spot.x, g.z - spot.z) : Math.atan2(0 - g.x, CREASE_Z - g.z);
      const tx = g.x - Math.sin(dir) * reach, tz = g.z - Math.cos(dir) * reach, sx = spot.x, sz = spot.z, dd = Math.hypot(tx - sx, tz - sz); this.makeWay(sx, sz, tx, tz, tc + 0.15);
      const lead = full === 'dive' ? P.STRETCH.take : full ? 0.24 : flying ? P.CATCH_T : down ? P.BARRIER_T : 0.2, t1 = full ? tc + actT : tc + Math.max(Math.min(0.38, actT - 0.03), actT - (flying ? 0.28 : down ? 0.3 : 0.18)), t0 = Math.min(tc + CONFIG.fielding.reaction, Math.max(tc + 0.02, t1 - 0.32), t1 - 0.05, h.fielder === 0 ? Math.max(tc + 0.1, t1 - Math.hypot(tx - 0.55, tz + 8) / 5.5) : Infinity); /* A bowler is already moving, so for one hit back at them they go at once instead of bursting after it. */ this.keeperGo = keeper ? (tx < 0.15 ? -1 : 1) : 0; this.heading = keeper ? null : { a: taker, x: tx, z: tz, from: taker.group.position.x, until: tc + actT + 0.6, at: (t, out) => (moving ? out.set(X0 + (tx - X0) * along(t), 0, Z0 + (tz - Z0) * along(t)) : out.copy(taker.group.position)) };
      // A fielder whose way crosses that of a batter on the run checks for a moment, or hurries, so the two miss each other. They still reach the ball on time.
      let hold: { a: number; b: number; c: number; d: number } | null = null, looked = false;
      const along = (t: number) => travel(t - t0 - (hold ? hold.d * ease((t - hold.a) / (hold.b - hold.a)) * (1 - ease((t - hold.b) / (hold.c - hold.b))) : 0), t1 - t0, full ? 1 : 0.12);
      const giveWay = () => {
        looked = true; const r = s.run!, now = this.t, runners = ([[s.nonStriker, false, -1.35], [s.striker, true, 1.15]] as const).filter(([, , lane]) => (X0 - lane) * (tx - lane) < 0); if (!runners.length) return;
        /** How close the two come, short of a sprint no fielder has in them. */
        const room = () => {
          let near = 9, was = along(now); for (let t = now + 0.03; t < t1; t += 0.03) {
            const q = along(t), v = ((q - was) * gone) / 0.03; was = q; if (v < -0.01 || v > 8) return -1;
            for (const [i, isS, lane] of runners) near = Math.min(near, Math.hypot(X0 + (tx - X0) * q - lane, Z0 + (tz - Z0) * q - this.planned(i, isS, this.legOf(t, i, isS, r.to, this.runFrom[isS ? 0 : 1]).k, t)));
          } return near;
        };
        let best = room(), pick = hold; if (best >= 1) return;
        for (const d of [-0.1, 0.1, -0.2, 0.2, -0.3, 0.3, 0.4, 0.5, 0.6, 0.7]) for (const up of [0.25, 0.4, 0.6, 0.8]) { const b = now + up; if (b > t1 - 0.2) continue; hold = { a: now, b, c: t1 - 0.03, d }; const n = room(); if (n > best + 0.05 && best < 1) { best = n; pick = hold; } }
        hold = pick;
      };
      let moving = false, X0 = sx, Z0 = sz, yaw0 = 0, way = dir, gone = dd, cx = 0, cz = 0, tb = 0; if (h.fielder === 0) this.bowlerGo = t0; const pass = new Map<Actor, number>(), aside = V();
      this.movers.push((t) => {
        if (t < t0 || t > tc + actT) { if (full && moving && t < tc + actT + 0.45) { const T = t1 - t0, on = brake(gone / (T - Math.min(0.5, T * 0.25) / 2), t - tc - actT, 0.36); taker.place(tx + Math.sin(dir) * on, tz + Math.cos(dir) * on, full === 'slide' ? taker.group.rotation.y : dir); } else if (!full && t > tc + actT && t < tc + actT + 0.1) taker.place(tx, tz, dir); return; }
        if (!moving) {
          // From wherever the body really is: a bowler may still be in the follow-through.
          moving = true; tb = t - this.lastDt; if (h.fielder === 0) { if ('act' in taker.playing && !this.offEarly) this.stepOut(taker); this.offEarly = true; X0 = taker.group.position.x; Z0 = taker.group.position.z; ({ vx: cx, vz: cz } = this.velocity(taker)); }
          yaw0 = taker.group.rotation.y; gone = Math.hypot(tx - X0, tz - Z0); way = !quick && gone > 1.2 ? Math.atan2(tx - X0, tz - Z0) : dir; if ((gone > 0.6 || this.offEarly) && t < tc + actT - lead) this.locomote(taker, THREE.MathUtils.clamp(gone / (t1 - t0), 1.6, 7.6), 0.15);
        }
        if (!looked && s.run?.n && gone > 1.2 && !keeper) giveWay();
        const e3 = along(t), stop = Math.min(0.35, t1 - t0), on = brake(1, t - tb, stop), off = (stop / 2) * e3, swing = angle(way - yaw0), yaw = yaw0 + swing * ease((t - t0) / Math.min(turnFor(swing), (t1 - t0) * 0.6));
        // Round a batter in the way, not through them. The side is chosen once.
        let px = X0 + (tx - X0) * e3 + cx * (on - off), pz = Z0 + (tz - Z0) * e3 + cz * (on - off); const ux = Math.sin(way), uz = Math.cos(way), want = H1.set(0, 0, 0);
        if (gone > 1.2) for (const [b, lane] of [[this.batter(s.striker), 1.15], [this.batter(s.nonStriker), -1.35]] as const) {
          if (!keeper && s.run?.n && this.t > this.runFrom[lane > 0 ? 0 : 1] - 0.05 && Math.abs(tx - lane) >= 1.06) { // Only crossing: the batter holds their line, so it is the fielder who leans clear.
            const u = Math.min(0.12, t1 - t), g = b.group.position, dx = px + aside.x - g.x, dz = pz + aside.z - g.z - this.velocity(b).vz * u, d = Math.hypot(dx, dz) || 1; if (d < 1.3) { want.x += (dx / d) * (1.3 - d) * Math.min(1, (t1 - t) / 0.2); want.z += (dz / d) * (1.3 - d) * Math.min(1, (t1 - t) / 0.2) * 1.3; } continue; }
          if (!keeper && ((s.run?.n && this.t > this.runFrom[lane > 0 ? 0 : 1] - 0.05) || (this.t > t0 + 0.4 && Math.abs(tx - lane) < 1.05 && Math.abs(b.group.position.z - tz) < 3.5))) continue; // A running batter goes round someone stopping beside their path instead: only one of the two may swerve.
          const dx = b.group.position.x - px, dz = b.group.position.z - pz, along = Math.abs(dx * ux + dz * uz), off = dx * uz - dz * ux; if (along > 2.4 || Math.abs(off) > 1.1) { if (along > 3) pass.delete(b); continue; }
          if (!pass.has(b)) pass.set(b, keeper && lane > 0 ? -this.keeperGo : off > 0 ? -1 : 1); const side = pass.get(b)!, push = Math.max(0, 0.95 + off * side) * (1 - ease((along - 0.3) / 2.1)) * Math.min(1, (t1 - t) / 0.2); if (push > 0) { want.x += uz * side * push; want.z -= ux * side * push; }
        }
        aside.addScaledVector(want.sub(aside).multiplyScalar(Math.min(1, this.lastDt * 8)).clampLength(0, 2.5 * this.lastDt), 1); const back = full ? 1 - ease((t - t1 + 0.4) / 0.4) : 1; /* Full length has to end at the ball, however far round they went. */ px += aside.x * back; pz += aside.z * back;
        taker.place(px, pz, yaw + angle(dir - yaw) * ease((t - t1 + 0.32) / 0.36)); taker.look = this.ball.position;
      });
      this.ev(tc + actT - lead, () => {
        // Hands go out from where the follow-through has carried them, not from where it began.
        if (h.fielder === 0 && 'act' in taker.playing && !this.offEarly) { this.offEarly = true; this.stepOut(taker); }
        taker.act(full === 'dive' ? P.DIVE_STOP(Math.max(0.06, g.y / taker.scale)) : full ? P.SLIDE_STOP : flying ? P.catchAt(g.y / taker.scale) : down ? P.BARRIER : P.PICKUP, 0.12);
      });
      if (full) {
        this.ev(tc + actT, () => { const gap = this.hands(taker, H1, H2).distanceTo(tmp.set(g.x, Math.max(0.036, g.y), g.z)); if (gap > 0.6) this.faults.push(`${full} ended ${gap.toFixed(2)} m from the ball`); });
        this.ev(tc + actT + (h.kind === 'caught' ? 0.6 : full === 'slide' ? 0.34 : 0.27), () => { taker.look = null; taker.act(P.GET_UP, 0.2); });
      }
      if (h.kind === 'fielded' && !keeper) this.comeUp(this.fielders[s.field.spots[1].playerId], tc + 0.15);
      if (h.dropped) { this.ev(tc + dropU, () => this.sfx('drop')); this.ev(tc + stopU - 0.25, () => taker.act(P.PICKUP, 0.2)); }
      if (inAir(h)) this.ev(tc + cr, () => { this.sfx('catch'); const b = ballAt(h.path, cr); this.hold(taker); const g = this.ball.position.distanceTo(tmp.set(b.x, b.y, b.z)); if (g > 1) this.faults.push(`catch taken ${g.toFixed(2)} m from the ball`); });
      if (h.kind === 'caught') { this.star = taker; this.ending(s, tc + cr); }
      else if (!s.run) this.endAt = Infinity;
    } else {
      // Nobody gets there: the two nearest riders chase and pull up.
      const late = this.lunge(h, s.field), near = s.field.spots.map((p, i) => ({ p, i, a: Math.abs(((angleTo(p) - h.path.angle + 540) % 360) - 180) })).filter((x) => x.i > 1 && x.p !== late?.p).sort((x, y) => x.a - y.a).slice(0, 2), v = dirOf(h.path.angle), rd = ropeDistance(h.path.angle) - 1.5;
      for (const { p } of near) { const a = this.fielders[p.playerId], tx = v.x * rd, tz = CREASE_Z + v.z * rd, dd = Math.hypot(tx - p.x, tz - p.z), go = Math.min(dd - 0.5, 6.4 * Math.max(0.2, h.t - 0.5)), ux = (tx - p.x) / dd, uz = (tz - p.z) / dd; if (go < 1) continue; this.makeWay(p.x, p.z, p.x + ux * go, p.z + uz * go, tc + 0.15);
        this.ev(tc + 0.35, () => { this.locomote(a, 6.4, 0.2); }); this.turn(a, tx, tz, tc + 0.35, 0.28); const T0 = tc + 0.35, T1 = T0 + go / 5.6 + 0.3; this.movers.push((t) => { if (t < T0 || t > T1) return; const q = go * travel(t - T0, T1 - T0, 0); a.place(p.x + ux * q, p.z + uz * q); }); this.ev(T1, () => a.clip('idle2', 1, 0.4)); }
      // So near that they throw themselves at it, and it runs past their hands to the rope.
      if (late) { const a = this.fielders[late.p.playerId], { p, x, z, dir } = late, T0 = tc + CONFIG.fielding.reaction, T1 = tc + late.at, dd = Math.hypot(x - p.x, z - p.z), v = dd / (T1 - T0 - Math.min(0.5, (T1 - T0) * 0.25) / 2); let y0 = NaN;
        this.movers.push((t) => { if (t < T0 || t > T1 + 0.5) return; if (isNaN(y0)) { y0 = a.group.rotation.y; this.locomote(a, v, 0.15); } const q = travel(t - T0, T1 - T0, 1) * dd + brake(v, t - T1, 0.4); a.place(p.x + Math.sin(dir) * q, p.z + Math.cos(dir) * q, y0 + angle(dir - y0) * ease((t - T0) / 0.3)); });
        this.ev(T1 - P.STRETCH.take, () => { a.look = null; a.watch = null; a.act(P.DIVE_STOP(), 0.12); }); this.ev(T1 + 1.0, () => a.act(P.GET_UP, 0.25)); this.ev(T1 + 1.7, () => a.clip('idle2', 1, 0.4)); }
      const T = tc + h.t; this.ev(T, () => { this.sfx(h.kind === 'six' ? 'six' : 'four'); this.umpires[0].act(h.kind === 'six' ? P.UMP_SIX : P.UMP_FOUR, 0.3); });
      const settled = tc + u0 + over!.restAt; this.endAt = THREE.MathUtils.clamp(settled + 0.5, T + (h.kind === 'six' ? 1.9 : 1.7), T + (h.kind === 'six' ? 3.2 : 2.3));
    }
    // Everyone not involved watches the ball.
    for (const p of s.field.spots) { const a = this.fielders[p.playerId]; if (a !== taker) this.ev(tc + 0.3 + a.phase * 0.02, () => { a.look = this.ball.position; }); }
    this.ev(tc + 0.55, () => { this.batter(s.striker).look = this.ball.position; this.batter(s.nonStriker).look = this.ball.position; });
    // A ball that is up a long time is watched with the bat lowered, not from a frozen follow-through.
    this.ev(tc + 1.35, () => { const b = this.batter(s.striker); if (h.kind === 'fielded' || s.run?.n || !('act' in b.playing) || this.endAt < tc + 2) return; b.settle(); b.clip('idle1', 1, 0.6); });
  }

  /** With the ball gone elsewhere the keeper runs up to the stumps at once, as they do for any ball in the field, instead of waiting for the call and then flying there. */
  private comeUp(a: Actor, t0: number) {
    let from: { x: number; z: number; yaw: number; d: number; T: number } | null = null, done = false;
    this.movers.push((t) => {
      if (t < t0 || done) return; if (this.receiver === a) { done = true; return; }
      const x = 0.35, z = STUMPS_Z + 0.85;
      if (!from) { const g = a.group.position, d = Math.hypot(x - g.x, z - g.z); if (d < 1) { done = true; return; } from = { x: g.x, z: g.z, yaw: a.group.rotation.y, d, T: d / 6.5 + 0.35 }; this.locomote(a, 6, 0.2); }
      const f = from, u = t - t0, q = travel(u, f.T), way = Math.atan2(x - f.x, z - f.z); a.place(f.x + (x - f.x) * q, f.z + (z - f.z) * q, f.yaw + angle(way - f.yaw) * ease(u / 0.3));
      if (u > f.T) { done = true; a.act(P.READY, 0.35); }
    });
  }

  private bump(x: Hit) { const k = Math.min(1, x.speed / 14); if (x.on === 'ground') { if (x.speed > 2) this.sfx('bounce'); } else this.sfx(x.on === 'wall' ? 'boards' : x.on, 0.3 + 0.7 * k); }

  /** Where a fielder who just fails to cut off a four ends up: at full length, the hands short of the ball. */
  private lunge(h: HitResult, field: FieldSetting) {
    const i = beaten(h, field); if (i < 0) return null; const p = field.spots[i], long = P.STRETCH.reach * this.fielders[p.playerId].scale + 0.42;
    // Where along its last few metres they come nearest.
    let best: { x: number; z: number; dir: number; at: number; p: typeof p } | null = null, least = 8.4;
    for (let u = h.t - 0.02; u > h.t - 0.8; u -= 0.04) { const b = ballAt(h.path, u), dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz); if (Math.hypot(b.x, b.z) > CONFIG.fielding.boundary - 0.7 || d < long + 1.5) continue; const T = u - CONFIG.fielding.reaction, v = (d - long) / (T - Math.min(0.5, T * 0.25) / 2); if (v < least && v > 0) { least = v; best = { x: b.x - (dx / d) * long, z: b.z - (dz / d) * long, dir: Math.atan2(dx, dz), at: u + 0.04, p }; } }
    return best;
  }
  /** When the hands meet the ball, in seconds after contact. */
  private gatherPoint(h: HitResult): number {
    // A diving catch is taken just off the turf.
    if (this.stretch === 'dive' && inAir(h)) { let u = h.t; while (u < h.path.hang - 0.02 && ballAt(h.path, u).y > 0.38) u += 0.01; const a = ballAt(h.path, h.t), b = ballAt(h.path, u); if (Math.hypot(a.x - b.x, a.z - b.z) < 3) return u; }
    if (inAir(h) || h.fielder === 0) return inAir(h) ? this.reachable(h, h.t) : this.toBowler(h, h.t);
    // Close to the rope they go to meet it, so there is no doubt that they stopped it inside. Never faster than they can run.
    const p = this.s!.field.spots[h.fielder], out = (u: number) => { const b = ballAt(h.path, u); return Math.hypot(b.x, b.z); }; let u = h.t;
    while (h.fielder > 1 && u > h.t - 0.6 && out(u) > CONFIG.fielding.boundary - 2.2) { const b = ballAt(h.path, u - 0.02); if (Math.hypot(b.x - p.x, b.z - p.z) / Math.max(0.3, u - 0.02 - CONFIG.fielding.reaction) > 6.6) break; u -= 0.02; }
    return u;
  }
  /** A ball hit hard straight back is on the bowler before they can go and meet it. It is let through the last metre or two to them. */
  private toBowler(h: HitResult, t: number): number {
    let u = t; if (h.fielder === 0 && t < 0.75) while (u < t + 0.08 && ballAt(h.path, u).z > -7.9) u += 0.01;
    return u;
  }
  /** The first moment from t that a falling ball is low enough for the hands. */
  private reachable(h: HitResult, t: number): number {
    // Only if it comes down where they are. One still climbing past them is taken, or put down, at full stretch, not chased to where it lands.
    if (h.fielder === 0 && t < 0.7) return this.toBowler(h, t);
    const out = (v: number) => { const b = ballAt(h.path, v); return Math.hypot(b.x, b.z); }; let u = t; while (u < h.path.hang - 0.02 && ballAt(h.path, u).y > 1.78 && (h.kind !== 'caught' || out(u + 0.01) < CONFIG.fielding.boundary - 1.2)) u += 0.01; /* At the rope it is taken overhead, before it can go past them. */ const a = ballAt(h.path, t), b = ballAt(h.path, u); return Math.hypot(a.x - b.x, a.z - b.z) > 4 ? t : u;
  }

  private runFrom: [number, number] = [0, 0]; private runZ: [number, number] = [0, 0]; private armAt = Infinity; private runEvents = 0; private runMovers = 0; private inFlight: (t: number) => void = () => {};

  /** Batters give anyone in their path a metre: the bowler, a fielder at the stumps, the umpire. */
  /** When the keeper goes for the ball: the side of the striker they pass on, the ball's side. The striker takes the other. */ private keeperGo = 0; private keeperSide = new Map<Actor, number>(); /** The side each batter has chosen to pass a fielder going for the ball. */ private passing = new Map<Actor, number>();
  private round(a: Actor, x: number, z: number, side: number): number {
    const keeper = this.fielders[this.s!.field.spots[1].playerId];
    let dx = 0; const near = (o: Actor) => { const go = this.heading?.a === o && this.t < this.heading.until ? this.heading : null;
      // Someone going for a ball beside the lane: look ahead to where the two will meet, and pass on whichever side is nearer.
      if (go && Math.abs(go.x - x) >= 1.06) return; // Only crossing: they let the batter through.
      if (go) {
        const vz = this.velocity(a).vz; let lo = Infinity, hi = -Infinity, soon = 0;
        for (let u = 0; u <= 1; u += 0.05) { const bz = z + vz * u; if (Math.abs(bz) > CREASE_Z && u) break; const q = go.at(this.t + u, H2); if (Math.abs(q.z - bz) < 1) { if (hi < lo) soon = u; lo = Math.min(lo, q.x); hi = Math.max(hi, q.x); } else if (hi >= lo) break; }
        if (hi < lo) { if (Math.abs(o.group.position.z - z) > 4) this.passing.delete(a); }
        else if (x > lo - 1.05 && x < hi + 1.05) { const gx = a.group.position.x, way = this.passing.get(a) ?? (hi + 1.05 - gx < gx - lo + 1.05 ? 1 : -1); this.passing.set(a, way); const need = ((way > 0 ? hi + 1.05 : lo - 1.05) - x) * (1 - ease((soon - 0.15) / 0.65)); if (Math.abs(need) > Math.abs(dx)) dx = need; return; } else return;
      }
      const p = o.group.position, along = Math.abs(p.z - z); if (along > 4 || Math.abs(p.x - x) > 1.05) return; const by = a.group.position.x - p.x; let way = (go && this.passing.get(a)) || (Math.abs(by) > 0.2 && Math.abs(p.z - a.group.position.z) < 2 ? Math.sign(by) : (p.x - x) * side > 0.35 ? -side : side); // Already beside them: stay on that side.
      // The keeper runs the same way as the batter, so whichever side they start on is the side they keep.
      if (o === keeper) { const off = a.group.position.x - p.x; if (!this.keeperSide.has(a)) this.keeperSide.set(a, Math.abs(off) > 0.25 && Math.abs(p.z - a.group.position.z) < 2.5 ? Math.sign(off) : way); way = this.keeperGo && a === this.batter(this.s!.striker) ? -this.keeperGo : this.keeperSide.get(a)!; } const need = (p.x + way * 1.05 - x) * (along < 1 ? 1 : 1 - ease((along - 1) / 3)); if (Math.abs(need) > Math.abs(dx)) dx = need; };
    for (const f of Object.values(this.fielders)) if (f.group.visible) near(f); near(this.umpires[0]); return x + dx;
  }
  private run(a: Actor, x: number, z: number, side: number, yaw?: number) {
    const px = a.group.position.x, pz = a.group.position.z, nx = this.round(a, x, z, side), h = this.lastDt, vx = this.velocity(a).vx, gx = px + THREE.MathUtils.clamp(THREE.MathUtils.clamp((nx - px) * 9, -5.5, 5.5), vx - 32 * h, vx + 32 * h) * h, dz = z - pz, was = a.group.rotation.y; a.place(gx, z, yaw);
    if (yaw !== undefined) { const want = yaw + (Math.abs(dz) > 0.02 ? THREE.MathUtils.clamp(Math.atan((gx - px) / dz), -0.5, 0.5) : 0), lim = 10 * this.lastDt; a.group.rotation.y = was + THREE.MathUtils.clamp(angle(want - was), -lim, lim); }
    for (const f of Object.values(this.fielders)) if (f.group.visible && Math.hypot(f.group.position.x - gx, f.group.position.z - z) < 0.45 && Math.abs(dz) > 0.02) { this.faults.push(`batter ran through a fielder at x ${gx.toFixed(1)} z ${z.toFixed(1)}`); break; }
  }

  private buildRunning(s: Script, now: number) {
    const run = s.run!, tc = this.tc; this.armAt = Infinity; this.missed = null;
    this.deadAt = s.hit!.kind === 'fielded' ? Infinity : tc + (s.hit!.kind === 'caught' ? this.gatherPoint(s.hit!) : s.hit!.t) + 0.15;
    if (run.n) {
      for (const [a, i, isS] of [[this.batter(s.striker), s.striker, true], [this.batter(s.nonStriker), s.nonStriker, false]] as const) {
        const home = isS ? 1 : -1, lane = isS ? 1.15 : -1.35; let leg = 0, down = 0, zL = 0, tL = 0, late = 0;
        /** The end of the last run: where, how fast, when, and how long they take to stop. */
        let end: { k: number; z: number; v: number; t: number; dir: number; secs: number } | null = null;
        let back: { x: number; z: number; v: number; d: number; end: number } | null = null, beaten: { x: number; z: number; v: number; t: number } | null = null;
        const speed = HALCYON.players[i].bat.speed, arr = (k: number) => this.due(k, i, isS), x0 = a.group.position.x, z0 = a.group.position.z, t0 = Math.max(now, tc + run.late + (isS ? CONFIG.running.callDelay : 0.3)); this.runFrom[isS ? 0 : 1] = t0; this.runZ[isS ? 0 : 1] = z0;
        const goal = (dir: number) => dir * (CREASE_Z + 0.15 - (down === 2 ? P.REACH.dive : P.REACH.run)), face = (dir: number) => (dir > 0 ? 0 : Math.PI), side0 = Math.sign(lane);
        // The bat goes down only for the last metre or so before the line, or full length if the throw is close.
        const reach = (t: number, due: number, final: boolean) => { if (down || t >= due) return; const o = run.option!, tight = final && (o.victim === 'striker') === isS && (Math.abs(this.throwArrive - (tc + o.time) - 0.08) < 0.37 || (!!this.missed && tc + o.time - this.throwArrive < 0.6));
          // The dive is timed to the throw: down and sliding as the wicket is broken, not still in the air.
          if (due - t >= (tight ? THREE.MathUtils.clamp(due - this.throwArrive + 0.34, 0.38, 0.58) : 0.38)) return; if (tight || due - t < 0.2) { down = tight ? 2 : 1; zL = a.group.position.z; tL = t - this.lastDt; a.act(tight ? P.DIVE : P.SLIDE_BAT, tight ? 0.14 : 0.12, tight ? 0 : a.inStep(P.SLIDE_BAT)); } };
        const slide = (dir: number, t: number, due: number) => zL + (goal(dir) - zL) * ((t - tL) / Math.max(0.05, due - tL));
        /** On over the line and slowing to a stand. The bat stays down until the body is across. */
        const runOn = (t: number, dir: number, x: number) => {
          const e = end!, u = (t - e.t) / e.secs; if (e.secs === PULL_UP && !late) late = t; // Told to stop when already pulling up to turn: a last step or two over the line.
          this.run(a, x, e.z + dir * (brake(e.v, t - e.t, e.secs) + (late ? 0.8 * ease((t - late) / 0.7) : Math.max(0, CREASE_Z + 0.25 - e.z * dir - (e.v * e.secs) / 2) * ease(u))), side0, face(dir));
          if (leg < 90 && t - e.t > (down === 2 ? 1.25 : 0.2) && (down === 2 || a.group.position.z * dir > CREASE_Z)) { leg = 90; if (run.wicket !== i) { if (down === 2) a.clip('idle1', 1, 0.7); else if (late) a.clip('walk', 1, 0.2); else this.locomote(a, 4, 0.2); } }
          if (leg === 90 && u >= 0.95 && down !== 2 && (!late || t - late > 0.65)) { leg = 91; if (run.wicket !== i) a.clip('idle1', 1, 0.35); }
        };
        const stopIn = (v: number) => THREE.MathUtils.clamp((2 * (down === 2 ? 2.1 : 2.8)) / v, 0.5, 1.1) * (v < 4 ? 0.5 : 1);
        let xs: { x: number; z: number; v: number } | null = null, xd = 0;
        this.movers.push((t) => {
          const X = this.extra; if (X && t >= X.from) {
            // Off again on the overthrow, from wherever they had got to.
            const dir = home * (X.n % 2 ? 1 : -1), due = X.home[isS ? 0 : 1], lost = !!run.loose?.out && (run.loose.victim === 'striker') === isS, zB = dir * (CREASE_Z + 0.15 - P.REACH.run); if (!xs) { xs = { x: a.group.position.x, z: a.group.position.z, v: this.velocity(a).vz }; a.look = null; a.watch = null; this.locomote(a, 6.4, 0.2); }
            if (lost && t > this.throwArrive + 0.05) { beaten ??= { x: a.group.position.x, z: a.group.position.z, v: this.velocity(a).vz, t: t - this.lastDt }; this.run(a, beaten.x, beaten.z + brake(beaten.v, t - beaten.t, 1.1), side0, face(dir)); return; }
            const T = due - X.from, q = THREE.MathUtils.clamp((t - X.from) / T, 0, 1), e = q < 0.2 ? (q * q) / 0.36 : (q - 0.1) / 0.9, xl = xs.x + (lane - xs.x) * ease((t - X.from) / 0.6), pace = Math.abs(zB - xs.z) / (0.9 * T);
            if (!xd && due - t < 0.38) { xd = 1; a.act(P.SLIDE_BAT, 0.12, a.inStep(P.SLIDE_BAT)); }
            if (t <= due) { this.run(a, xl, xs.z + (zB - xs.z) * e + brake(xs.v, t - X.from, 0.25) * (1 - e), side0, face(dir)); return; }
            const secs = stopIn(pace), over = brake(pace, t - due, secs); if (xd === 1 && t - due > 0.2) { xd = 2; this.locomote(a, 4, 0.2); } this.run(a, xl, zB + dir * over, side0, face(dir)); if (xd === 2 && t - due > secs) { xd = 3; a.clip('idle1', 1, 0.35); } return;
          }
          const b = run.back, xx = x0 + (lane - x0) * ease((t - t0) / 0.6);
          // Run out with yards to go: no use diving now, so they pull up.
          if (!beaten && run.wicket === i && !down && t > this.throwArrive + 0.05 && !end?.k) beaten = { x: a.group.position.x, z: a.group.position.z, v: this.velocity(a).vz, t: t - this.lastDt };
          // Caught, or over the rope: nothing left to run for.
          if (!beaten && t > this.deadAt && !down && end?.k !== run.to) { if (t0 > this.deadAt - 0.1) return; beaten = { x: a.group.position.x, z: a.group.position.z, v: this.velocity(a).vz, t: t - this.lastDt }; }
          if (beaten) { this.run(a, beaten.x, beaten.z + brake(beaten.v, t - beaten.t, 1.1), side0, face(beaten.v)); return; }
          if (b && t >= tc + b.u) {
            // Called back: brake, turn, and run for the crease this run started from.
            const me = isS ? b.striker : b.nonStriker, side = home * ((run.n - 1) % 2 ? -1 : 1), t1 = tc + b.u, wait = me.turning ? CONFIG.running.returnTurn : 0, u = t - t1;
            if (!back) { back = { x: xx, z: a.group.position.z * side, v: this.velocity(a).vz * side, d: goal(side) * side - a.group.position.z * side < 0.3 ? 0 : me.dist, end: t1 + wait + me.dist / speed }; leg = 80; down = 0; end = null; late = 0; a.look = null; a.watch = null; if (back.d) a.clip('run', 0.9, 0.14); else if (CREASE_Z - back.z > 0.1) a.act(P.SLIDE_BAT, 0.12); else a.clip(CREASE_Z + 0.3 - back.z > 0.2 ? 'walk' : 'idle1', 1, 0.2); }
            const c = back;
            if (!c.d) {
              // Barely out of the ground: a step or two back in, with the bat grounded over the line first.
              const far = Math.max(0, CREASE_Z + 0.3 - c.z - c.v * 0.1); this.run(a, c.x, side * (c.z + brake(c.v, u, 0.2) + far * ease((u - 0.05) / 0.85)), side0, far > 0.45 && u > 0.05 ? face(side) : undefined); if (leg === 80 && u > 0.9) { leg = 81; a.clip('idle1', 1, 0.35); } return;
            }
            if (t < c.end) {
              const go = wait * 0.45, T = c.end - t1 - go, up = wait ? Math.min(0.4, T * 0.5) : 0, w = Math.max(0, u - go), D = goal(side) * side - c.z - (wait ? c.v * 0.13 : 0), v = D / (T - up / 2); reach(t, c.end, v > 4.5);
              if (leg === 80 && u > go) { leg = 81; this.locomote(a, v, 0.14); }
              const z = down ? slide(side, t, c.end) : side * (c.z + (wait ? brake(c.v, u, 0.26) : 0) + v * (w < up ? (w * w) / (2 * up) : w - up / 2));
              this.run(a, c.x, z, side0, face(side)); return;
            }
            if (!end) { const v = down ? Math.abs(goal(side) - zL) / Math.max(0.05, c.end - tL) : speed; end = { k: 0, z: goal(side), v, t: c.end, dir: side, secs: stopIn(v) }; }
            runOn(t, side, c.x); return;
          }
          if (t < t0) return; const r = run, { k } = this.legOf(t, i, isS, r.to, t0), from = k === 1 ? t0 : arr(k - 1) + CONFIG.running.turnTime * 0.5, to = arr(k), dir = (k % 2 ? -1 : 1) * home;
          if (k !== leg && leg < 80) { leg = k; down = 0; a.look = null; a.watch = null; this.locomote(a, Math.min(7.4, 17.7 / (to - from)), k === 1 ? 0.3 : 0.16); } // Out of a stroke that has taken the body well back, a quick change would throw them forward.
          reach(t, to, k === r.to);
          // Off from the crease, or from wherever they pulled up after the last run. The two overlap, so they never stand frozen at the turn.
          const e0 = end && end.k < k ? end : null, zA = e0 ? e0.z + e0.dir * brake(e0.v, 9, PULL_UP) : z0, run1 = down === 2 ? P.REACH.dive : P.REACH.run, zB = dir * (CREASE_Z + 0.15 - run1);
          if (t <= to) { const q = Math.max(0, (t - from) / (to - from)), e1 = q < 0.2 ? (q * q) / 0.36 : (q - 0.1) / 0.9; this.run(a, xx, down ? slide(dir, t, to) : (e0 ? e0.z + e0.dir * brake(e0.v, t - e0.t, PULL_UP) : z0) + (zB - zA) * e1, side0, face(dir) - (k > 1 ? (Math.PI / 2) * (1 - ease((t - from) / 0.2)) : 0)); return; }
          if (!end || end.k !== k) { const v = down ? Math.abs(zB - zL) / Math.max(0.05, to - tL) : Math.abs(zB - zA) / (0.9 * (to - from)); end = { k, z: zB, v, t: to, dir, secs: k < r.to ? PULL_UP : stopIn(v) }; }
          if (k < r.to) { const w = (t - to) / (CONFIG.running.turnTime * 0.5); if (w > 0.4 && down) { down = 0; a.clip('run', 0.8, 0.14); } this.run(a, xx, zB + dir * brake(end.v, t - to, PULL_UP), side0, face(dir) + (Math.PI / 2) * ease((w - 0.25) / 0.75)); }
          else runOn(t, dir, xx);
        });
      }
    }
    this.runEvents = this.events.length; this.runMovers = this.movers.length; this.inFlight = this.ballMode;
    this.buildThrow(s, now);
  }

  /** Pick up, throw, gather. Built again if the batters change their minds before the throw. */
  private buildThrow(s: Script, now: number) {
    this.events.length = this.runEvents; this.movers.length = this.runMovers; this.ballMode = this.inFlight; this.extra = null; this.chase = null; this.answer = null;
    if (s.hit!.kind !== 'fielded') { this.throwArrive = Infinity; this.armAt = this.deadAt - 0.25; return; } // No throw to come.
    const r = s.run!, h = s.hit!, tc = this.tc, S = this.batter(s.striker), N = this.batter(s.nonStriker), taker = this.gatherer!, arm = ALL_PLAYERS[s.field.spots[h.fielder].playerId].field.arm, end = r.n ? r.end : 'striker', out = r.wicket !== null;
    const sp = (i: number) => HALCYON.players[i].bat.speed; if (r.back) now = Math.max(now, tc + r.back.u);
    const last = !r.n ? 0 : r.back ? tc + r.back.u + Math.max(...([['striker', s.striker], ['nonStriker', s.nonStriker]] as const).map(([w, i]) => 0.4 + r.back![w].dist / sp(i))) : Math.max(this.due(r.to, s.striker, true), this.due(r.to, s.nonStriker, false));
    const stumpsZ = end === 'striker' ? STUMPS_Z : -STUMPS_Z, throwM = Math.hypot(h.at.x, h.at.z - stumpsZ), gT = h.off === 'keeper' ? this.inGloves : tc + (h.held ? Math.max(h.t, this.gatherPoint(h)) : h.t); const lob = r.n && !r.back && throwM > 10 ? Math.min(1.7, throwM / 10) : 0; this.missed = null; let arrive = tc + (r.back ? r.option!.throwTime : throwTime(h, end, arm)), soonest = Infinity;
    if (r.option && r.n) { const vict = tc + r.option.time; // Completed runs count, so the wicket can only fall during the last run.
        const v = r.option.victim === 'striker', prev = r.back ? now : r.to > 1 ? this.due(r.to - 1, v ? s.striker : s.nonStriker, v) : now; const at = (q: number) => Math.min(Math.max(arrive, prev + (vict - prev) * q, now > tc + 1 ? now + 0.35 + throwM / 36 : 0), vict - 0.16);
        // No standing about with the ball: it is thrown soon after the pick-up, looped in if there is time, or just as the batters cross on the run it will end if that is later. Any sooner and the wrong one would be out.
        const show = Math.min(at(0.8), Math.max(at(0.57), gT + 0.9 + lob)); soonest = Math.max(Math.min(at(0.62), show), Math.min(gT + 0.75, vict - 0.16)); if (out) arrive = show; else if (arrive < vict + 0.04) {
          // The throw would have beaten them and luck saved them. It comes just when it would for a run-out, and misses or goes down. If it was that close anyway, they are home by a whisker.
          const early = show; if (early > vict - 0.3 || !r.option.risk) arrive = vict + 0.08; else { arrive = early; this.missed = taker === (end === 'striker' ? this.fielders[s.field.spots[1].playerId] : this.fielders[s.bowler]) || Math.floor(h.t * 1000) % 2 ? 'wide' : 'dropped'; }
        } }
    let miss = this.missed; const flat = throwM / 36, miss0 = this.missed, least = out || miss0 ? Math.min(gT + 0.75, tc + r.option!.time - 0.16) : 0; arrive = out || miss0 ? Math.max(arrive, least) : Math.max(arrive, gT + 0.75, now + 0.35 + flat); this.throwArrive = arrive; let wild: Overthrow | null = null;
    const receiver = end === 'striker' ? this.fielders[s.field.spots[1].playerId] : this.fielders[s.bowler], self = receiver === taker, release = (at: number) => Math.max(gT + 0.12, Math.min(now + 0.3, at - 0.12), Math.min(Math.max(gT + 0.8, at - Math.max(0.35, throwM / 21, lob)), at - 0.12, at - throwM / 36)), wind = (rel: number) => Math.max(gT + 0.05, rel - 0.3, r.back ? Math.min(now, rel - 0.05) : 0), relT = release(arrive), armT = wind(relT), from = V(); let released = false;
    // The throw is shown a little later than the soonest it could come, so the batter is in sight of the line. That buys no extra time to change the call.
    // It closes at the same moment whether or not the throw will beat them, so the button never gives the result away.
    this.armAt = r.option && r.option.risk > 0 ? Math.min(armT, wind(release(soonest))) : armT;
    this.waited = armT - gT; const prev = this.ballMode, to = new THREE.Vector3(0, out || miss === 'wide' ? 0.6 : 0.95, stumpsZ), past = V(), lazy = !r.n; if (lazy) this.armAt = Math.max(gT + 0.15, now);
    // No two throws are alike, and none of this changes a result. Most run-outs from range are gathered and swept into the stumps; other throws bounce in, or drag whoever is taking them to one side.
    const hz = Math.sign(stumpsZ), luck = (k: number) => { const v = Math.sin(h.t * 917.3 + h.at.x * 37.7 + h.at.z * 11.9 + k * 78.2) * 43758.5; return v - Math.floor(v); }, sweepIn = P.STUMP_T.hit - P.STUMP_T.take;
    const swept = out && !self && throwM > 14 && throwM / Math.max(0.01, arrive - sweepIn - relT) < 38 && luck(1) < 0.82, near = swept && (stumpsZ - h.at.z) * hz < 0 ? -1 : 1, // -1: the ball comes from behind the stumps, so they wait for it on the pitch side.
      loose = !out && !miss && !self && throwM > 10;
    const hop = (loose || swept) && throwM > 24 && luck(2) < 0.55, off = loose && luck(3) < 0.6 ? (luck(4) < 0.5 ? -1 : 1) * (0.35 + 0.85 * luck(5)) : 0, takeY = loose ? (hop ? 0.35 + 0.6 * luck(6) : 0.5 + 1.1 * luck(6)) : swept ? (hop ? 0.45 : 0.6) + 0.3 * luck(6) : 0.62, takeT = swept ? arrive - sweepIn : arrive;
    this.thrown = lazy || self ? '' : `${swept ? 'gathered' : out ? 'direct' : miss ? miss : 'safe'}${hop ? ' hop' : ''}${off ? ' wide of them' : ''}`;
    if (loose || swept) to.set((hz > 0 ? 0.35 : 0.42) + off, takeY, stumpsZ + hz * near * 0.4);
    if (lazy) { this.ev(gT + (this.stretch ? 1.05 : 0.55), () => { taker.clip('idle1', 1, 0.3); }); this.ballMode = (t) => prev(t); this.endAt = gT + (this.stretch ? 1.5 : 1.15); return; }
    if (this.receiver && this.receiver !== receiver) { // The throw is going to the other end now: whoever was running in to take it eases to a halt.
      if (this.receiver !== taker) this.coast(this.receiver); }
    this.holdUp(taker, Math.max(gT + (this.stretch ? 0.95 : 0.4), this.t), armT - 0.2, stumpsZ);
    if (!self) {
      this.ev(Math.max(now, tc + 0.6), () => { const rx = end === 'striker' ? 0.35 : 0.42, rz = stumpsZ + hz * near * 0.85, x0 = receiver.group.position.x, z0 = receiver.group.position.z, y0 = receiver.group.rotation.y, t0 = this.t - this.lastDt, far = Math.hypot(rx - x0, rz - z0), t1 = Math.max(t0 + 0.4, Math.min(arrive - (swept ? P.STUMP_T.hit : 0.35), t0 + 0.35 + far / 5.4)), { vx, vz } = this.velocity(receiver), step1 = arrive - 0.15, step0 = Math.max(relT + 0.12, step1 - 0.8); this.receiver = receiver; if (off) this.ev(Math.max(step0, t1), () => this.locomote(receiver, Math.abs(off) / (step1 - step0))); if (far > 0.3) this.locomote(receiver, Math.min(6.5, far / (t1 - t0))); this.movers.push((t) => { const q = travel(t - t0, t1 - t0, 0), on = brake(1, t - t0, 0.3), run = far > 0.6 ? Math.atan2(rx - x0, rz - z0) : y0, to = swept ? (hz * near > 0 ? Math.PI : 0) : Math.atan2(h.at.x - rx, h.at.z - rz); const y = y0 + angle(run - y0) * ease((t - t0) / turnFor(run - y0)); receiver.place(x0 + vx * on + (rx - x0 - vx * 0.15) * q + (off ? off * ease((t - step0) / (step1 - step0)) : 0), z0 + vz * on + (rz - z0 - vz * 0.15) * q, y + angle(to - y) * ease((t - t1 + 0.35) / Math.max(0.4, turnFor(to - y)))); }); if (swept) this.ev(arrive - P.STUMP_T.hit, () => { const k = receiver.scale, g = receiver.group.position, side = hz * near > 0 ? -1 : 1; receiver.look = this.ball.position; receiver.act(P.KEEPER_STUMP(((to.x - g.x) * side) / k, takeY / k, (-g.x * side) / k, Math.abs(g.z - stumpsZ) / k), 0.12); });
        else this.ev(arrive - 0.35, () => { receiver.look = this.ball.position; if (!wild) receiver.act(loose ? P.catchAt(takeY / receiver.scale) : P.CATCH_LOW, 0.2, 0.05); }); });
      if (this.stretch === 'slide') this.turn(taker, 0, stumpsZ, gT + 0.06, THREE.MathUtils.clamp(armT - gT, 0.45, 0.75)); /* Round on the slide and up facing the throw, not a spin on one knee. */ else this.turn(taker, 0, stumpsZ, Math.max(gT + (this.stretch ? 0.32 : 0.1), armT - 0.22)); this.ev(armT, () => { taker.look = null; taker.act(throwM < CLOSE ? P.THROW_UNDER : P.THROW, 0.12); this.sfx('throw', 0.4); }); this.ev(armT + P.THROW.dur, () => { if (!('clip' in taker.playing)) { taker.look = this.ball.position; taker.clip('idle1', 1, 0.45); } });
    } else { this.turn(taker, 0, stumpsZ, gT + 0.15); this.ev(gT + 0.4, () => { if (out || miss) { taker.look = null; taker.act(throwM < CLOSE ? P.THROW_UNDER : P.THROW, 0.12); } else taker.clip('idle1', 1, 0.3); }); }
    // Too late to run anyone out alone, with nobody behind the stumps to throw to: they keep hold of it.
    if (miss === 'wide') {
      // A hand's width from the stumps, on the side away from whoever is waiting behind them.
      past.set(-h.at.x, 0, stumpsZ - h.at.z).normalize(); const w = 0.27 * (past.z * 0.38 - past.x * 0.85 * Math.sign(stumpsZ) > 0 ? -1 : 1); to.x += past.z * w; to.z -= past.x * w;
    }
    // The call is final as the arm goes back, and only then is it known whether the throw goes wild.
    if (!self && !out && r.n && !r.back) this.ev(armT, () => {
      wild = r.loose === undefined ? (r.loose = this.again ? null : this.onThrow?.() ?? null) : r.loose; if (!wild) return;
      const w = wild, dx = w.at.x, dz = w.at.z - stumpsZ, L = Math.hypot(dx, dz) || 1, wide = 0.75 * (Math.abs(dz) > Math.abs(dx) ? 1 : -Math.sign(stumpsZ) * Math.sign(dx)); miss = 'wide'; this.missed = null;
      to.set((dz / L) * wide, 0.75, stumpsZ - (dx / L) * wide); this.endAt = Infinity; this.overrun(s, w, arrive, last, taker, receiver);
    });
    let spill: THREE.Vector3 | null = null; const land = V(), sides = new Map<Actor, number>();
    if (self && !out && !miss) this.ballMode = prev; else
    this.ballMode = (t) => {
      if (t < relT) { released = false; if (t < armT) prev(t); else { taker.jointWorld('R Finger2', this.ball.position); } return; }
      if (!released) { released = true; from.copy(this.ball.position); }
      if (t < takeT) { const q = (t - relT) / (takeT - relT), L = from.distanceTo(to), pitch = 0.8, u = (q - pitch) / (1 - pitch);
        if (!hop) { this.ball.position.lerpVectors(from, to, q); this.ball.position.y += 4 * Math.min(5, Math.max(L * 0.055, lob ? 1.226 * (takeT - relT) ** 2 : 0)) * q * (1 - q); }
        else { land.lerpVectors(from, to, 0.84).setY(0.036); if (u < 0) { const w = q / pitch; this.ball.position.lerpVectors(from, land, w); this.ball.position.y += 4 * Math.min(4, L * 0.045) * w * (1 - w); } else { this.ball.position.lerpVectors(land, to, u); this.ball.position.y += 0.5 * u * (1 - u); } }
        this.pastBodies(from, to, q, [S, N, ...this.umpires], sides, takeT - relT);
        if ((!out || swept) && miss !== 'wide') {
          // Into the hands, and over the bails on the way if the stumps are in between.
          const b = this.ball.position; b.addScaledVector(this.hands(receiver, H1, H2).sub(to), hop ? Math.max(0, u) ** 2 : q * q); const over = 0.84 - b.y; if (over > 0) b.y += over * Math.exp(-(((b.z - stumpsZ) / 0.2) ** 2) - (b.x / 0.25) ** 4);
        } }
      else if (swept) this.hold(receiver); else if (out) { const u = t - arrive; this.ball.position.set(to.x + u, Math.max(0.036, 0.6 + u - 4.9 * u * u), to.z + Math.sign(stumpsZ) * Math.min(3, u * 4)); } else if (wild) { spill ??= this.ball.position.clone(); this.runaway(t, arrive, spill, wild); } else if (miss) {
        // On past the stumps and along the ground, or out of the hands and down by the feet.
        spill ??= this.ball.position.clone(); const u = t - arrive, far = miss === 'wide' ? 5.5 * (1 - Math.exp(-1.7 * u)) : 1.1 * (1 - Math.exp(-3 * u)), fall = spill.y + (miss === 'wide' ? 0 : 1.1 * u) - 4.9 * u * u, dir = miss === 'wide' ? past : H1.set(-0.8, 0, -Math.sign(stumpsZ) * 0.6);
        this.ball.position.set(spill.x + dir.x * far, Math.max(0.036, fall), spill.z + dir.z * far);
      } else this.hold(receiver);
    };
    if (r.n) this.ev(arrive, () => { const who = r.option!.victim === 'striker' ? S : N, short = this.short(who, hz); if (miss) return; if (out ? short < 0.1 : short > 0.05) this.faults.push(`${out ? 'run out but home by' : 'safe but short by'} ${Math.abs(short).toFixed(2)} m, run ${r.to} of ${r.n}${r.back ? ' sent back' : ''}, ${(this.t - tc - r.option!.time).toFixed(2)} s after they were due, bat ${who.batPoint(0.86, H1).y.toFixed(2)} m up`); });
    if (out) { this.ev(arrive, () => { this.break(end, 0, swept ? -near : 1); this.sfx('stumps'); }); this.star = taker; this.ending(s, arrive + 0.1); }
    else this.endAt = Math.max(last + 0.55, arrive + (miss ? 1 : 0.35));
    // A tight one goes to the stumps, in or out, so the picture does not tell before the bails do.
    if (out || miss || (r.option!.risk > 0 && Math.abs(arrive - tc - r.option!.time) < 0.3)) this.ev(Math.max(now + 0.01, arrive - 1.4, armT), () => { if (this.cam !== 'replay' && this.cam !== 'stumps') this.setCam('stumps'); });
    this.breakEnd = end;
  }
  /** Asked as the ball leaves the hand: does the throw go wild? */
  onThrow: (() => Overthrow | null) | null = null;
  /** Asked once it is past the stumps and there may be another run in it. */
  onWild: ((w: Overthrow) => void) | null = null;
  /** The run on the overthrow: when they set off, when each is home, who has the ball and when it is at the stumps. */
  private extra: { from: number; home: [number, number]; n: number } | null = null;
  private chase: { a: Actor; got: number; rel: number; arrive: number; to: THREE.Vector3; from: THREE.Vector3; taker: Actor | null; out: boolean } | null = null;
  /** The ball on its way past the stumps, in the hands of whoever got to it, and then thrown in. */
  private runaway(t: number, arrive: number, spill: THREE.Vector3, w: Overthrow) {
    const c = this.chase, b = this.ball.position, got = c?.got ?? arrive + w.t; if (!c || t < got) { const u = t - arrive, q = rolled(u) / rolled(got - arrive), y = spill.y + 1.2 * u - 4.9 * u * u; b.set(spill.x + (w.at.x - spill.x) * q, Math.max(0.036 + 0.05 * Math.abs(Math.sin(u * 9)) * Math.exp(-2 * u), y), spill.z + (w.at.z - spill.z) * q); const near = ease((t - got + 0.2) / 0.2); if (c && near > 0) b.lerp(this.hands(c.a, H1, H2), near); return; }
    if (t < c.rel || (!c.taker && !c.out)) { this.hold(c.a); c.from.copy(b); return; } this.held = false;
    if (t < c.arrive) { const q = (t - c.rel) / (c.arrive - c.rel), L = c.from.distanceTo(c.to); b.lerpVectors(c.from, c.to, q); b.y += L * 0.18 * q * (1 - q); if (c.taker) b.addScaledVector(this.hands(c.taker, H1, H2).sub(c.to), q * q); }
    else if (c.out) { const u = t - c.arrive, e = Math.sign(c.to.z); b.set(c.to.x + u, Math.max(0.036, 0.6 + u - 4.9 * u * u), c.to.z + e * Math.min(3, u * 4)); } else if (c.taker) this.hold(c.taker);
  }
  /** What everyone does about a wild throw. */
  private overrun(s: Script, w: Overthrow, arrive: number, last: number, thrower: Actor, receiver: Actor) {
    const call = CONFIG.running.wildCall, base = Math.max(arrive + call - 0.15, last + 0.25), at = (u: number) => base + u - call, got = Math.max(at(w.t), arrive + 1), who = this.fielders[s.field.spots[w.by].playerId];
    this.chase = { a: who, got, rel: Infinity, arrive: Infinity, to: V(), from: V(), taker: null, out: false };
    this.ev(arrive + 0.02, () => { receiver.look = this.ball.position; if (who !== receiver) this.turn(receiver, w.at.x, w.at.z, this.t, 0.35); });
    // Whoever is nearest gets to it, running on to the ball and not stopping dead at it.
    this.ev(arrive + 0.15, () => {
      this.movers.length = this.runMovers; // What they were doing about the throw is over.
      const t0 = this.t - this.lastDt, x0 = who.group.position.x, z0 = who.group.position.z, d = Math.hypot(w.at.x - x0, w.at.z - z0), go = Math.max(0, d - 0.35), y0 = who.group.rotation.y, to = Math.atan2(w.at.x - x0, w.at.z - z0), { vx, vz } = this.velocity(who); who.look = null; who.watch = null; this.locomote(who, go / Math.max(0.5, got - t0), 0.18);
      this.heading = { a: who, x: w.at.x, z: w.at.z, from: x0, until: got, at: (t, o) => { const q = go * travel(t - t0, got - t0, 0.15); return o.set(x0 + Math.sin(to) * q, 0, z0 + Math.cos(to) * q); } };
      this.movers.push((t) => { const q = go * travel(t - t0, got - t0, 0.15), on = brake(1, t - t0, 0.3), past = brake(0.6, t - got, 0.45); who.place(x0 + Math.sin(to) * (q + past) + vx * on, z0 + Math.cos(to) * (q + past) + vz * on, t < got ? y0 + angle(to - y0) * ease((t - t0) / 0.3) : who.group.rotation.y); });
    });
    this.ev(got - 0.3, () => { who.look = this.ball.position; who.act(P.CATCH_LOW, 0.2, 0.05); });
    const done = (secs: number) => { this.endAt = Math.max(this.t + 0.1, secs); }, settle = () => { this.ev(got + 0.6, () => { if (!('clip' in who.playing)) who.clip('idle1', 1, 0.4); }); done(got + 0.7); };
    const answer = (x: Overthrow) => { s.run!.loose = x; if (x.took) this.again1(s, x, at, got, who, done); else settle(); };
    if (w.saved) { settle(); return; }
    if (w.took !== undefined) { this.ev(base, () => answer(w)); return; } // Seen again.
    this.ev(base, () => { this.speed = 0; this.answer = (x) => { this.answer = null; this.speed = 1; answer(x); }; this.onWild?.(w); });
  }
  private answer: ((w: Overthrow) => void) | null = null;
  /** The player has said whether to take another. */
  another(w: Overthrow) { this.answer?.(w); }
  /** One more run, and the throw that follows it. */
  private again1(s: Script, w: Overthrow, at: (u: number) => number, got: number, who: Actor, done: (t: number) => void) {
    const home = (i: number) => at(againTime(HALCYON.players[i].bat.speed)), h: [number, number] = [home(s.striker), home(s.nonStriker)], out = !!w.out, due = w.victim === 'striker' ? h[0] : h[1], z = w.end === 'striker' ? STUMPS_Z : -STUMPS_Z;
    const far = Math.hypot(w.at.x, w.at.z - z), least = got + 0.5 + far / 36, arrive = out ? Math.max(least, due - 0.3) : Math.max(at(w.throwTime), least, due + 0.1), rel = Math.max(got + 0.4, arrive - Math.max(0.3, far / 24)), c = this.chase!, mate = this.fielders[w.end === 'striker' ? s.field.spots[1].playerId : s.bowler], taker = mate === who || out ? null : mate;
    this.extra = { from: this.t, home: h, n: s.run!.to }; Object.assign(c, { rel, arrive, out, taker }); c.to.set(out ? 0 : 0.4, out ? 0.6 : 0.95, z + (out ? 0 : Math.sign(z) * 0.4)); this.throwArrive = arrive;
    // The one who chased it may be the one who would take the throw: then they keep hold of it, unless there is a wicket to throw down.
    const wind = Math.max(got + 0.15, rel - 0.3); this.turn(who, 0, z, got + 0.05, 0.3); if (out || taker) this.ev(wind, () => { who.look = null; who.act(far < CLOSE ? P.THROW_UNDER : P.THROW, 0.12); this.sfx('throw', 0.4); }); this.ev(wind + P.THROW.dur + 0.1, () => { if (!('clip' in who.playing)) who.clip('idle1', 1, 0.45); });
    if (mate !== who) { const g = mate.group.position, x0 = g.x, z0 = g.z, x1 = 0.4, z1 = z + Math.sign(z) * 0.85, d = Math.hypot(x1 - x0, z1 - z0), t0 = this.t, T = Math.min(arrive - 0.4 - t0, 0.5 + d / 5); if (d > 0.5 && T > 0.3) { this.locomote(mate, d / T); this.movers.push((t) => { const q = travel(t - t0, T, 0); mate.place(x0 + (x1 - x0) * q, z0 + (z1 - z0) * q, t < t0 + T ? Math.atan2(x1 - x0, z1 - z0) : mate.group.rotation.y); }); } this.turn(mate, w.at.x, w.at.z, t0 + Math.max(0.1, T), 0.3); if (taker) this.ev(arrive - 0.35, () => { mate.look = this.ball.position; mate.act(P.CATCH_LOW, 0.2, 0.05); }); }
    if (w.risk > 0) this.ev(Math.max(this.t + 0.5, arrive - 1.3), () => { this.breakEnd = w.end; if (this.cam !== 'replay' && this.cam !== 'stumps') this.setCam('stumps'); });
    if (out) { s.out = true; s.how = 'run out'; this.breakEnd = w.end; this.ev(arrive, () => { this.break(w.end, 0, 1); this.sfx('stumps'); }); this.star = who; this.ending(s, arrive + 0.1); } else done(Math.max(arrive + 0.4, Math.max(...h) + 0.55));
  }
  /** A throw is aimed past whoever is in its way, not through them. Each is passed on one side all along. q is the share of the way it has come. */
  private pastBodies(from: THREE.Vector3, to: THREE.Vector3, q: number, who: Actor[], sides: Map<Actor, number>, secs: number) {
    const b = this.ball.position, L = Math.hypot(to.x - from.x, to.z - from.z); if (L < 6) return; const ux = (to.x - from.x) / L, uz = (to.z - from.z) / L, end = Math.min(1, q / 0.15, (1 - q) / 0.12) * THREE.MathUtils.clamp((2.3 - b.y) / 0.4, 0, 1); let by = 0;
    for (const a of who) {
      const g = a.group.position; if (Math.hypot(g.x - to.x, g.z - to.z) < 2) continue; /* Standing beside whoever is taking it: no way round. */ const along = (g.x - b.x) * ux + (g.z - b.z) * uz, m = this.velocity(a), soon = Math.max(0, along) / (L / secs), off = (b.x - g.x - m.vx * soon) * uz - (b.z - g.z - m.vz * soon) * ux; if (Math.abs(along) > 8) continue; // Where they will be as it goes by.
      if (!sides.has(a)) sides.set(a, off < 0 ? -1 : 1); const way = sides.get(a)!, need = Math.max(0, 0.6 - off * way) * Math.exp(-((along / 3) ** 2)); if (need > Math.abs(by)) by = need * way;
    }
    b.x += uz * by * end; b.z -= ux * by * end;
  }
  /** How the throw failed, when luck saved a run it would have beaten. */
  /** When a catch or a boundary ends the running. */
  private deadAt = Infinity;
  private missed: 'wide' | 'dropped' | null = null;
  /** How the throw came in, for the checks. */
  thrown = ''; /** Seconds from the pick-up to the throw. */ waited = 0;
  private breakEnd: 'striker' | 'bowler' = 'striker';
  /** Someone running in whose plan has changed eases to a halt. */
  private coast(a: Actor, secs = 0.6) {
    const { x, z } = a.group.position, { vx, vz } = this.velocity(a); let t0 = NaN; if (Math.hypot(vx, vz) < 0.8) { if ('clip' in a.playing) a.clip('idle1', 1, 0.3); return; }
    this.movers.push((t) => { if (isNaN(t0)) t0 = t - this.lastDt; if (t - t0 > secs + 0.1) return; const q = brake(1, t - t0, secs); a.place(x + vx * q, z + vz * q); }); this.ev(this.t + 0.55, () => { if ('clip' in a.playing) a.clip('idle1', 1, 0.35); });
  }
  /** A fielder with the ball and time to spare watches the runners, and brings it in if they are a long way out. Nobody stands like a statue. */
  private holdUp(a: Actor, t0: number, t1: number, stumpsZ: number) {
    if (t1 - t0 < 0.7) { if (this.t >= t0) this.coast(a); return; }
    this.ev(t0, () => {
      a.look = V().set(0, 1.2, stumpsZ); const x = a.group.position.x, z = a.group.position.z, d = Math.hypot(x, z - stumpsZ), T = t1 - t0, go = Math.min(d * 0.3, 3.6 * (T - 0.4)), { vx, vz } = this.velocity(a);
      if (d < 9) { a.clip('idle1', 1, 0.35); return; } const y0 = a.group.rotation.y, to = Math.atan2(-x, stumpsZ - z); a.clip('run', 0.5, 0.25);
      this.movers.push((t) => { if (t > t1 + 0.05) return; const q = go * travel(t - t0, T, 0), on = brake(1, t - t0, 0.3); a.place(x + Math.sin(to) * q + vx * on, z + Math.cos(to) * q + vz * on, y0 + angle(to - y0) * ease((t - t0) / 0.4)); });
    });
  }

  /** Reactions after the ball is dead. */
  private ending(s: Script, t: number) {
    if (!s.out) { this.endAt = t + (s.how ? 1.5 : 0.95); if (s.delivery.wide && !s.hit) this.ev(t + 0.2, () => this.umpires[0].act(P.UMP_WIDE, 0.3)); else if (s.delivery.noBall) this.ev(t + 0.2, () => this.umpires[0].act(P.UMP_NOBALL, 0.3)); return; }
    const bowler = this.fielders[s.bowler], keeper = this.fielders[s.field.spots[1].playerId], ro = s.how === 'run out', star = this.star ?? (s.how === 'caught behind' || s.how === 'stumped' ? keeper : bowler);
    this.ev(t + 0.1, () => this.sfx('wicket')); this.ev(t + 0.5, () => { if (s.how !== 'bowled') this.umpires[0].act(P.UMP_OUT, 0.35); });
    for (const f of s.field.spots) { const a = this.fielders[f.playerId]; this.ev(a === bowler && s.how === 'bowled' ? Math.max(t + 0.35, 1.35 - P.RELEASE_T + 0.8) : a === star && !ro && this.stretch === 'dive' ? t + 1.15 : t + 0.35 + a.phase * 0.03, () => { a.look = null; a.watch = null; if (a === star || a === bowler) a.act(a === star && !ro ? P.APPEAL_BALL() : P.APPEAL, 0.25); else a.clip(['cheer1', 'cheer2', 'cheer3', 'clap'][Math.floor(a.phase) % 4], 1, 0.3); }); }
    const v = s.run?.wicket ?? s.striker; this.ev(t + 1.0, () => { const b = this.batter(v); b.contact = null; b.look = null; b.watch = null; b.clip('sad', 1, 0.5); });
    if (s.wait) this.promptAt = t + 1.6;
    this.star = ro ? null : star; if (!ro) this.ev(t + (s.wait ? 1.9 : 1.05), () => { if (this.cam !== 'replay' && this.cam !== 'catch') this.setCam('celebrate'); }); this.endAt = t + (s.wait ? 3.9 : 3.4);
  }

  private break(end: 'striker' | 'bowler', x: number, way = 1) {
    const w = this.stadium.wickets[end], out = (end === 'striker' ? 1 : -1) * way; // They fly the way the ball was going: outwards, unless a keeper swept it in from behind.
    for (const b of w.bails) ((b as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = 6;
    this.broken = { w, t: 0, v: [...w.bails.map((_, i) => new THREE.Vector3((i ? 1 : -1) * (0.6 + Math.random()), 2.4 + Math.random(), out * (1.6 + Math.random()))), ...w.stumps.map((_, i) => new THREE.Vector3((Math.abs(x - (i - 1) * 0.095) < 0.08 ? 1 : 0.25), out, 0))] };
  }

  /* ---------- Frame ---------- */

  /** Everything stands still while a tip is read. */
  frozen = false;
  update(dt: number) {
    if (this.frozen) dt = 0;
    dt = Math.min(dt, 0.1); const sdt = dt * this.speed;
    for (const [a, w] of this.walkers) { const p = a.group.position, dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz), st = w.speed * dt; const y = a.group.rotation.y, turn = 9 * dt; if (d <= st) {
        // There: then turn to face the right way, rather than spinning round in one frame.
        a.place(w.x, w.z, y + THREE.MathUtils.clamp(angle(w.yaw - y), -turn, turn)); if (!w.there) { w.there = true; w.done(); } if (Math.abs(angle(w.yaw - y)) <= turn) this.walkers.delete(a);
      } else a.place(p.x + (dx / d) * st, p.z + (dz / d) * st, y + THREE.MathUtils.clamp(angle(Math.atan2(dx, dz) - y), -turn, turn)); }
    if (this.runup) { this.updateRunup(dt); if (this.runup) { this.actors(dt); this.inFingers(this.runup.bowler); } }
    else if (this.running) { if (this.again) { if (!this.again.stop) this.pace(); if (this.stops && this.t + dt * this.speed >= this.tc) { this.step(Math.max(1e-4, this.tc - this.t), true); this.again.stop = true; this.speed = 0; this.marks = this.judge(); this.setCam('still'); } else if (!this.again.stop) this.step(dt * this.speed, true); } else this.step(sdt, true); }
    else {
      // The ball is dead: whoever was still on the run stands up rather than running on the spot.
      if (this.speed) for (const a of [...Object.values(this.fielders), ...Object.values(this.batters)]) { const p = a.playing; if ('clip' in p && p.clip in PACE && !this.walkers.has(a)) a.clip('idle1', 1, 0.35); }
      this.actors(this.speed === 0 ? 0 : dt); if (this.held && this.ball.visible && this.holder) this.hold(this.holder); // It moves with the hands that have it.
    }
    this.grow(dt); this.stadium.update(dt); this.camera(dt); this.fired += dt;
  }
  private actors(dt: number) { for (const a of Object.values(this.fielders)) a.update(dt); for (const b of Object.values(this.batters)) if (b.group.visible) b.update(dt); for (const u of this.umpires) u.update(dt); }
  private step(dt: number, live: boolean) {
    this.t += dt; this.lastDt = dt;
    for (let i = 0; i < this.events.length; i++) { const e = this.events[i]; if (!e.done && e.t <= this.t) { e.done = true; e.f(); } }
    for (const m of this.movers) m(this.t, dt);
    this.strides(dt);
    this.actors(dt); this.insideRope(); tmp2.copy(this.ball.position); this.held = false; this.ballMode(this.t); { const j = tmp2.distanceTo(this.ball.position); if (j > 60 * dt + 0.6) this.faults.push(`ball jumped ${j.toFixed(1)} m at t ${this.t.toFixed(2)} (contact ${this.tc.toFixed(2)}) ${tmp2.toArray().map((v) => v.toFixed(1))} > ${this.ball.position.toArray().map((v) => v.toFixed(1))}`); } this.ball.rotation.x -= dt * 22;
    const v = tmp.copy(this.ball.position).sub(tmp2), sp = v.length() / Math.max(dt, 1e-4); this.trail.visible = this.ball.visible && !this.held && sp > 9 && sp < 90 && this.t > 0.03;
    if (this.trail.visible) { this.trail.position.copy(this.ball.position); this.trail.lookAt(tmp2.copy(this.ball.position).add(v)); this.trail.scale.set(1, 1, Math.min(2.6, sp * 0.05)); }
    if (this.broken) { const b = this.broken; b.t += dt; b.w.bails.forEach((m, i) => { m.position.x += b.v[i].x * dt; m.position.y = Math.max(0.01, 0.717 + b.v[i].y * b.t - 4.9 * b.t * b.t); if (m.position.y > 0.011) { m.position.z += b.v[i].z * dt; m.rotation.x += dt * 14; m.rotation.z += dt * 9; } }); b.w.stumps.forEach((m, i) => { const k = b.v[i + 2]; m.rotation.x = k.y * Math.min(1.35 * k.x, b.t * 5 * k.x); }); }
    if (!live) return;
    if (this.t >= this.promptAt) { this.promptAt = Infinity; this.speed = CONFIG.presentation.runDecisionSlow; const f = this.onPrompt; this.onPrompt = null; f?.(); }
    if (this.t >= this.endAt && this.onEnd) { this.running = false; this.endAt = Infinity; const f = this.onEnd; this.onEnd = null; f(); }
  }

  /** Whoever has the ball keeps their feet and hands on the field of play. Over the rope it would be a boundary. */
  private insideRope() {
    const h = this.s?.hit, a = this.gatherer; if (!h || !a || !this.running || h.kind === 'four' || h.kind === 'six' || this.t < this.tc + h.t - 0.9) return; const g = a.group.position; if (Math.hypot(g.x, g.z) < CONFIG.fielding.boundary - 3) return;
    let over = 0; for (const n of ['L Toe0', 'R Toe0', 'L Foot', 'R Foot', 'L Finger2', 'R Finger2', 'L Calf', 'R Calf', 'Pelvis']) { a.jointWorld(n, H1); if (H1.y < 0.5) over = Math.max(over, Math.hypot(H1.x, H1.z) + 0.25 - CONFIG.fielding.boundary); }
    if (over > 0) { const k = 1 - (over * ease((this.t - this.tc - h.t + 0.9) / 0.6)) / Math.hypot(g.x, g.z); // Eased in on the way to the ball, or they hop sideways.
      a.place(g.x * k, g.z * k); a.group.updateMatrixWorld(true); }
  }

  /** Share of the screen height by which the picture is raised, so the shot panel never hides the pitch. */
  lift = 0; private liftNow = 0;
  setCam(c: Cam) { this.cam = c; this.camT = 0; this.cut = true; }
  get view(): string { return this.cam; }

  /** A second camera behind the bowler's end that stays on both batters while the main one follows the ball. */
  readonly runCam = new THREE.PerspectiveCamera(19, 1.25, 1, 300);
  get showRun() { return this.running && this.t < this.deadAt + 0.6 && !this.silent && !!this.s?.run?.n && this.t > this.tc; }
  private aimRun() { const c = this.runCam; c.position.set(4.2, 9.5, -33); c.lookAt(-0.15, 0.55, -0.6); c.fov = 18.5; }

  /** Following never means losing: the ball stays well inside the frame, however narrow the screen or fast the throw. */
  private keepBall() {
    const d = H1.copy(this.camLook).sub(this.camPos), L = d.length(); d.divideScalar(L); const right = H2.crossVectors(d, UP).normalize(), b = tmp.copy(this.ball.position).sub(this.camPos), deep = b.dot(d); if (deep < 1) return;
    const h = Math.tan((this.camFov * Math.PI) / 360), w = h * this.stage.camera.aspect, x = b.dot(right) / deep / w, y = b.dot(tmp2.crossVectors(right, d)) / deep / h;
    this.camLook.addScaledVector(right, (x - THREE.MathUtils.clamp(x, -0.6, 0.6)) * w * L).addScaledVector(tmp2, (y - THREE.MathUtils.clamp(y, -0.5, 0.45)) * h * L);
  }

  private camera(dt: number) {
    this.aimRun();
    this.camT += dt; const p = tmp, l = tmp2, s = this.s, hit = s?.hit, inPlay = this.running && !!hit && this.t > this.tc; let fov = 30, k = 5;
    if (this.cam === 'bowl' && inPlay && this.t > this.tc + 0.16) { this.cam = 'follow'; this.camT = 0; this.follow.copy(this.ball.position); }
    if (this.cam === 'follow' && hit && (hit.kind === 'four' || hit.kind === 'six') && this.t > this.tc + hit.t * 0.62) this.setCam('boundary');
    switch (this.cam) {
      case 'orbit': { const a = this.fired * 0.045 + 0.4; p.set(Math.sin(a) * 47, 9 + Math.sin(this.fired * 0.07) * 3, Math.cos(a) * 47); l.set(0, 3.5, 0); fov = 46; break; }
      // The front page: low behind the stumps, with the bowler running in past the batter. The menu covers the turf at the foot.
      case 'front': { const tall = this.stage.camera.aspect < 1; p.set(tall ? 0.75 : 0.85, 0.42, 12.9); l.set(tall ? -0.25 : -4.6, tall ? 1.05 : 1.2, 0); fov = tall ? 48 : 40; break; }
      case 'field': { const q = Math.min(1, this.camT / 4); p.set(-3 + 6 * q, 40 - q * 2, -86); l.set(0, 0, 4); fov = this.stage.camera.aspect < 1 ? 74 : 46; break; }
      case 'side': { p.set(-7.5, 1.7, 1.5 + this.camT * 0.1); l.set(0, 1.0, CREASE_Z); fov = 25; break; }
      case 'bowl': { const q = ease(this.camT / 3.2), wide = this.stage.camera.aspect < 1.2 ? 1.5 : 1; p.set(1.5, 10.2 - q * 1.0, -56 + q * 3); l.set(0.05, 0.75 + (1 - q) * 0.3, 3.5); fov = (12.4 - q * 1.1) * wide; k = 9; break; }
      case 'follow': { this.follow.lerp(this.ball.position, 1 - Math.exp(-dt * 7)); const d = Math.hypot(this.follow.x, this.follow.z); p.set(1.5, 10 + Math.min(9, d * 0.12), -58); l.copy(this.follow); l.y = Math.max(0.8, l.y * 0.8); const L = p.distanceTo(l); const half = this.stage.camera.aspect < 1 ? Math.min(13.5, 6.2 / this.stage.camera.aspect) : 9.5; fov = THREE.MathUtils.clamp((2 * Math.atan(half / L) * 180) / Math.PI, 9, 44); k = 4.5;
        break; }
      case 'boundary': { const an = hit ? hit.path.angle + (hit.path.angle > 0 ? -15 : 15) : 0, v = dirOf(an), r = ropeDistance(an) + (hit?.kind === 'six' ? 3 : 2); p.set(v.x * r, hit?.kind === 'six' ? 5.5 : 1.9, CREASE_Z + v.z * r); this.follow.lerp(this.ball.position, this.cut ? 1 : 1 - Math.exp(-dt * 9)); l.copy(this.follow); l.y = Math.max(0.6, l.y * 0.62); fov = hit?.kind === 'six' ? 52 : 34; k = 30; break; }
      case 'replay': {
        const six = hit && this.t > this.tc + 0.25; p.set(5.6 * this.camSide, 1.25, CREASE_Z - 4.6); const wide = this.stage.camera.aspect < 1 ? 29 : 24; l.set(s ? this.batter(s.striker).group.position.x * 0.8 : 0, 0.95, CREASE_Z - (wide > 24 ? 0.1 : 0.3)); fov = wide; // On a narrow screen a little wider, to hold the whole backlift.
        if (six) { const u = ease((this.t - this.tc - 0.25) / 0.5); this.follow.copy(this.ball.position); this.follow.y *= 0.6; l.lerp(this.follow, u); fov = wide + (42 - wide) * u; } if (s?.how && !hit) {
          // A narrow screen needs the wider lens to hold bat, stumps and gloves. A nick is seen from down the pitch, with the keeper beyond the batter.
          const tall = this.stage.camera.aspect < 1; p.set(3.4 * this.camSide, 0.75, STUMPS_Z - 5.8); l.set(0, tall ? 0.75 : 0.6, STUMPS_Z - (tall ? 1.3 : 0.6)); fov = tall ? 46 : 27;
          if (s.how === 'caught behind' && tall) { const z = this.fielders[s.field.spots[1].playerId].group.position.z; p.set(2.2 * this.camSide, 1.5, STUMPS_Z - 9.8); l.set(-0.6 * this.camSide, 1.05, (STUMPS_Z + z) / 2); fov = 37; }
        } k = 12; break; }
      case 'stumps': {
        // Side on, and far enough back to hold both the stumps and the batter coming in, however narrow the screen. It closes in with them.
        const z = this.breakEnd === 'striker' ? 1 : -1, aspect = this.stage.camera.aspect, tall = aspect < 1, r = s?.run, who = r?.option ? this.batter(r.wicket ?? (r.option.victim === 'striker' ? s!.striker : s!.nonStriker)).group.position.z * z : 7;
        const near = THREE.MathUtils.clamp(who - 0.9, 2.2, tall ? 6.4 : 5), far = 11.5, mid = (near + far) / 2; fov = tall ? 50 : 38;
        const back = Math.max(tall ? 9 : this.showRun ? 8 : 6.2, (far - near) / 2 / (Math.tan((fov * Math.PI) / 360) * aspect));
        // While the small picture is up at the top right, the stumps stay on the left and, on a wide screen, everyone stands below it.
        const from = this.showRun ? -1 : this.camSide; p.set(-back * from * z, tall ? 1.4 + back * 0.09 : 1.35, z * mid); l.set(0, tall ? 0.6 : 0.7 + (this.showRun ? back * 0.095 : 0), z * mid); k = 6; break;
      }
      case 'catch': {
        // Beside the fielder on the infield side, on them all the way, so the ball drops into the picture.
        const at = hit!.at, d = Math.hypot(at.x, at.z - CREASE_Z), ix = -at.x / d, iz = (CREASE_Z - at.z) / d, g = this.gatherer!.group.position, up = THREE.MathUtils.clamp(this.ball.position.y, 1.6, 8);
        p.set(at.x + ix * 7 + iz * 3.6 * this.camSide, 1.5, at.z + iz * 7 - ix * 3.6 * this.camSide); l.set(g.x, 0.85 + up * 0.22, g.z); fov = 24 + up * 3.2; k = 14; break;
      }
      // The replay of a six ends on the one who hit it.
      case 'batter': { const g = this.batter(s!.striker).group, yaw = g.rotation.y + 0.45 * this.camSide; p.set(g.position.x + Math.sin(yaw) * 5, 1.5, g.position.z + Math.cos(yaw) * 5 + this.camT * 0.1); l.copy(g.position).setY(1.15); fov = 32; k = 6; break; }
      // Between balls in a tight last over: from the turf in front of the batter, with the crowd on its feet behind.
      case 'tense': { const q = ease(this.camT / 3), tall = this.stage.camera.aspect < 1; p.set(-1.9 + 0.5 * q, 0.35, CREASE_Z - 6.4 + 0.9 * q); l.set(0, tall ? 1.15 : 1.0, CREASE_Z); fov = tall ? 34 : 24; k = 8; break; }
      case 'still': { const tall = this.stage.camera.aspect < 1, h = this.batter(s!.striker).jointWorld('Pelvis', H1), z = h.z * 0.6 + this.ball.position.z * 0.4; p.set(h.x + 3.9, 1.25, z - 1); l.set(h.x, tall ? 0.72 : 0.85, z); fov = tall ? 46 : 34; break; }
      case 'nick': { // Close on the bat as the ball goes past it, from down the pitch and a little to the off side.
        const at = this.flight!.at(this.tc), tall = this.stage.camera.aspect < 1; p.set(at.x + 1.1, at.y + 0.45, at.z - 3.4); l.set(at.x - 0.08, at.y + (tall ? 0.02 : 0), at.z); fov = tall ? 25 : 18; k = 7; break; }
      case 'track': { const tall = this.stage.camera.aspect < 1; p.set(0.12, 3.2, STUMPS_Z - 15); l.set(tall ? 0 : -0.5, tall ? -1.44 : -0.6, STUMPS_Z); fov = tall ? 24 : 17; k = 6; break; }
      case 'runs': p.copy(this.runCam.position); l.set(-0.15, 0.55, -0.6); fov = this.stage.camera.aspect < 1 ? 24 : 18.5; break;
      case 'leaving': { const g = this.star!.group; p.set(g.position.x + 6.2, 1.55, g.position.z - 2.6); l.copy(g.position).setY(1.05); fov = 33; k = 8; break; }
      case 'finale': { const tall = this.stage.camera.aspect < 1; p.set(7.6 - this.camT * 0.12, 1.65, this.stageZ - 1.6 + this.camT * 0.2); l.set(0, tall ? 0.85 : 0.75, this.stageZ); fov = tall ? 40 : 25; k = 6; break; }
      case 'celebrate': { const a = this.star ?? this.fielders[s!.bowler], g = a.group, yaw = g.rotation.y + 0.35; p.set(g.position.x + Math.sin(yaw) * 4.6, 1.75, g.position.z + Math.cos(yaw) * 4.6 - this.camT * 0.12); l.copy(g.position).setY(1.35); fov = 34; k = 4; break; }
    }
    const f = this.cut ? 1 : 1 - Math.exp(-dt * k); this.camPos.lerp(p, this.cam === 'boundary' || this.cam === 'orbit' ? 1 : f); this.camLook.lerp(l, f); this.camFov += (fov - this.camFov) * f; this.cut = false; if (this.cam === 'follow' || (this.cam === 'catch' && this.ball.position.y < 3 && Math.hypot(hit!.at.x, hit!.at.z - CREASE_Z) < 18) || (this.cam === 'replay' && inPlay && this.t > this.tc + 0.25)) this.keepBall();
    const c = this.stage.camera; c.position.copy(this.camPos); c.lookAt(this.camLook); this.liftNow += ((this.cam === 'bowl' ? this.lift : 0) - this.liftNow) * (1 - Math.exp(-dt * 6)); c.fov = this.camFov; if (this.liftNow > 0.002) c.setViewOffset(1000 * c.aspect, 1000, 0, 1000 * this.liftNow, 1000 * c.aspect, 1000); else c.clearViewOffset(); c.updateProjectionMatrix();
    // Keep the ball readable at a distance, as a long broadcast lens would.
    const far = c.position.distanceTo(this.ball.position) * Math.tan((this.camFov * Math.PI) / 360); this.ball.scale.setScalar(this.held ? 1 : Math.max(1, (far * 0.0075) / 0.036)); this.trail.scale.x = this.trail.scale.y = this.ball.scale.x;
    const tight = this.cam === 'bowl' || this.cam === 'side' || this.cam === 'replay' || this.cam === 'stumps' || this.cam === 'celebrate' || this.cam === 'catch' || this.cam === 'batter' || this.cam === 'leaving' || this.cam === 'finale' || this.cam === 'tense' || this.cam === 'track' || this.cam === 'nick' || this.cam === 'still' || this.cam === 'front';
    focusShadows(this.stage.scene, this.cam === 'field' || this.cam === 'orbit' ? tmp.set(0, 0, 0) : this.cam === 'bowl' ? tmp.set(0, 0, 0) : this.camLook, this.cam === 'field' || this.cam === 'orbit' ? 68 : tight ? 17 : 30);
  }

  /** Compares what was just shown with the scorecard. Returns a list of disagreements, which should always be empty. */
  audit(_m: Match, r: BallRecord): string[] {
    const id = `ball ${r.n}`, e: string[] = this.faults.map((f) => `${id}: ${f} [${r.shot} ${r.contact} ${r.hit?.kind ?? how0(r)} f${r.hit?.fielder}]`), w = this.stadium.wickets, down = !!this.broken, bp = this.ball.position, how = r.wicket?.how ?? r.reprieve;
    const shouldFall = how === 'bowled' || how === 'stumped' || how === 'run out'; if (down !== shouldFall) e.push(`${id}: wicket ${down ? 'fell' : 'stood'} but the card says ${how ?? 'not out'}`);
    if (this.broken && how === 'run out' && this.broken.w !== w[r.throwEnd]) e.push(`${id}: wrong wicket broken`);
    const out = Math.hypot(bp.x, bp.z); if ((r.hit?.kind === 'four' || r.hit?.kind === 'six') && out < CONFIG.fielding.boundary - 6) e.push(`${id}: ${r.hit.kind} but the ball is ${out.toFixed(1)} m out`);
    if (r.runsAttempted && r.hit?.kind === 'fielded') for (const [i, home] of [[r.striker, 1], [r.nonStriker, -1]] as const) { const z = this.batter(i).group.position.z, done = (r.sentBack ? r.sentBack - 1 : r.runsAttempted) + (r.overthrow?.took ? 1 : 0), side = done % 2 ? -home : home; if (Math.sign(z) !== side) e.push(`${id}: ${r.runsAttempted} attempted but batter ${i} is at z ${z.toFixed(1)}`); else if (!r.wicket && Math.abs(z) < CREASE_Z) e.push(`${id}: batter ${i} never made the crease (${z.toFixed(1)})`); }
    return e;
  }
  private stageZ = 0;
  /** The end of the match. The winners come together in front of a camera of their own. Nobody has won a tie, so nobody cheers. */
  finale(result: 'win' | 'loss' | 'tie') {
    const won = result === 'win', tie = result === 'tie', s = this.s, taker = result === 'loss' && s?.out ? this.star : null; this.stop(); this.finishWalks(); this.speed = 1; this.ball.visible = false; this.stadium.setExcitement(won ? 1 : 0.4);
    const F = Object.values(this.fielders), B = Object.values(this.batters).filter((b) => b.group.visible), m = this.match()!, bowler = this.fielders[s?.bowler ?? m.bowlerId] ?? F[0], away = (a: Actor) => Math.hypot(a.group.position.x, a.group.position.z);
    for (const a of [...F, ...B]) { a.contact = null; a.look = null; a.watch = null; } this.stageZ = won || tie ? 0 : -3;
    /** In from a few steps away to a place in the picture, then the reaction. */
    const come = (a: Actor, x: number, z: number, fx: number, fz: number, yaw: number, react: string | Action, secs = 1.1) => { a.place(fx, fz, Math.atan2(x - fx, z - fz)); this.walkTo(a, x, z, yaw, secs, () => (typeof react === 'string' ? a.clip(react, 1, 0.3) : a.act(react, 0.2)), false); };
    const cast: Actor[] = [];
    if (won) B.slice(0, 2).forEach((b, i) => { const k = i ? 1 : -1; cast.push(b); come(b, 0.1 * k, k * 0.62, 0, k * 1.7, Math.PI / 2 - k * 0.75, P.TRIUMPH(true, i * 0.16), 0.45); });
    else if (tie) { [...B.slice(0, 2), bowler].forEach((a, i) => { cast.push(a); a.place([0, 0.4, -1.4][i], [-0.75, 0.8, 0.1][i], Math.PI / 2 + [0.5, -0.4, 0.1][i]); a.clip(['idle1', 'idle2', 'idle2'][i], 1, 0); }); }
    else {
      const star = taker && F.includes(taker) ? taker : bowler, near = F.filter((f) => f !== star).sort((a, b) => away(a) - away(b)).slice(0, 4); cast.push(star, ...near); star.place(0.2, -3, Math.PI / 2); star.act(P.TRIUMPH(false), 0.2);
      near.forEach((f, i) => { const [x, z] = [[-0.5, -1.95], [-0.5, -4.05], [-1.5, -2.5], [-1.5, -3.6]][i]; come(f, x, z, x - 0.8, -3 + (z + 3) * 1.8, Math.atan2(1.5 - x, -3 - z), i === 1 ? P.TRIUMPH(false, 0.2) : ['cheer1', '', 'clap', 'cheer1'][i], 0.5 + i * 0.1); });
      B.forEach((b, i) => { b.place(i ? -1.4 : 0, i ? 6.9 : CREASE_Z, Math.PI); b.clip('sad', 1, 0); });
    }
    // Everyone else stands back, clear of the lens.
    F.filter((f) => !cast.includes(f)).forEach((f, i) => { const g = f.group.position; if (g.x > -7 && g.x < 13 && Math.abs(g.z - this.stageZ) < 11) f.place(-9 - (i % 3) * 1.6, this.stageZ - 6 + i * 1.7, Math.PI / 2); f.clip(tie ? 'idle2' : won ? (f.phase > 5 ? 'sad' : 'idle2') : ['cheer1', 'cheer3', 'clap'][Math.floor(f.phase) % 3], 1, 0.4); });
    this.umpires[0].act(P.UMP_READY, 0.3); this.setCam('finale');
  }

}
