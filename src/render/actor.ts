import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { Fault } from '../engine/fault';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Player, Squad } from '../engine/types';
import type { CharacterAssets } from './assets';
import { gloveMaterial, makeBat, makeCap, makeHat, makeHelmet, makeNeck, makePad, segmentPad, type Pad } from './gear';
import { BAT_SWEET, batQuat, clonePose, PoseBuf, Rig, checkedAt, sampleAction, sampleArms, type Action, type Pose } from './rig';

export type Role = 'batter' | 'fielder' | 'keeper' | 'umpire' | 'crowd';
export interface KitColours { shirt: string; trim: string; trousers: string; accent: string }

/** Kit graphics are projected onto the shirt in bind space, so they follow the cloth without needing custom UVs. */
function kitDecal(name: string, num: number, sponsor: string, ink: string): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d')!;
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  // Left half: back. Right half: front.
  g.font = '700 62px "Arial Narrow", Arial, sans-serif'; g.fillText(name.toUpperCase(), 256, 88, 430);
  g.font = '800 250px "Arial Narrow", Arial, sans-serif'; g.fillText(String(num), 256, 285);
  g.font = '800 66px "Arial Narrow", Arial, sans-serif'; g.fillText(sponsor, 768, 262, 400);
  g.beginPath(); g.arc(884, 132, 24, 0, 7); g.lineWidth = 7; g.strokeStyle = ink; g.stroke(); g.beginPath(); g.moveTo(884, 114); g.lineTo(898, 144); g.lineTo(870, 144); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function bodyMaterial(a: CharacterAssets, body: string, head: string, k: KitColours, decal: THREE.Texture | null): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: a.tex(`body_${body}`, true), normalMap: a.tex(`body_${body}_n`), roughness: 0.8 });
  m.normalScale.set(0.9, 0.9);
  const hs = a.heads[head].skin, bs = a.bodies[body].skin;
  const u = {
    uMask: { value: a.tex(`body_${body}_mask`) }, uShirt: { value: new THREE.Color(k.shirt) }, uTrim: { value: new THREE.Color(k.trim) }, uTrousers: { value: new THREE.Color(k.trousers) },
    uAccent: { value: new THREE.Color(k.accent) }, uSkin: { value: new THREE.Vector3(hs[0] / bs[0], hs[1] / bs[1], hs[2] / bs[2]) }, uDecal: { value: decal }, uHasDecal: { value: decal ? 1 : 0 },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind; varying vec3 vBindN;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vBind = (bindMatrix * vec4(position, 1.0)).xyz; vBindN = normal;
      // Athletic arms: a little more forearm, upper arm and shoulder than the everyday bodies these came from.
      { float ax = abs(vBind.x), arm = smoothstep(0.15, 0.22, ax) * step(1.05, vBind.y);
        float grow = 0.0055 + 0.0065 * exp(-pow((ax - 0.27) / 0.07, 2.0)) + 0.0065 * exp(-pow((ax - 0.5) / 0.07, 2.0));
        transformed += normalize(normal) * arm * grow * (1.0 - smoothstep(0.62, 0.68, ax)) / length(bindMatrix[0].xyz); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vBind; varying vec3 vBindN;
      uniform sampler2D uMask, uDecal; uniform vec3 uShirt, uTrim, uTrousers, uAccent, uSkin; uniform float uHasDecal;
      vec3 gMask;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      gMask = texture2D(uMask, vMapUv).rgb;
      float shade = clamp(diffuseColor.r / 0.305, 0.0, 1.6);
      vec3 p = vBind;
      vec3 shirt = uShirt;
      // Panels: darker flanks, a chevron across the chest and a contrast shoulder yoke.
      float flank = smoothstep(0.105, 0.125, abs(p.x)) * (1.0 - smoothstep(1.32, 1.36, p.y)) * step(abs(p.x), 0.24);
      shirt = mix(shirt, shirt * 0.55, flank);
      float yoke = smoothstep(1.415, 1.42, p.y + abs(p.x) * 0.24);
      shirt = mix(shirt, shirt * 0.62, yoke);
      float pipe = smoothstep(1.405, 1.408, p.y + abs(p.x) * 0.24) - smoothstep(1.417, 1.42, p.y + abs(p.x) * 0.24);
      // The piping stops at the shoulder: a stripe running into the elbow reads as a joint in the arm.
      shirt = mix(shirt, uTrim, clamp(pipe, 0.0, 1.0) * (1.0 - smoothstep(0.175, 0.18, abs(p.x))));
      if (uHasDecal > 0.5 && abs(p.x) < 0.2 && p.y > 0.96 && p.y < 1.40) {
        float back = step(vBindN.z, 0.0);
        vec2 duv = vec2(0.25 + (back > 0.5 ? -p.x : p.x) / 0.4 * 0.5, (p.y - 0.96) / 0.44);
        duv.x += back > 0.5 ? 0.0 : 0.5;
        vec4 dc = texture2D(uDecal, duv);
        shirt = mix(shirt, dc.rgb, dc.a);
      }
      vec3 legs = uTrousers;
      float seam = 1.0 - smoothstep(0.006, 0.012, abs(p.z + 0.012)); 
      legs = mix(legs, uTrim, seam * step(0.10, abs(p.x)) * step(0.12, p.y) * step(p.y, 0.86) * 0.9);
      vec3 shoe = mix(vec3(0.82), uShirt, smoothstep(0.03, 0.032, p.y) * (1.0 - smoothstep(0.045, 0.047, p.y)));
      vec3 cloth = shirt * gMask.r + legs * gMask.g + shoe * gMask.b;
      float cm = clamp(gMask.r + gMask.g + gMask.b, 0.0, 1.0);
      diffuseColor.rgb = mix(diffuseColor.rgb * uSkin, cloth * shade, cm);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(0.55, 0.86, clamp(gMask.r + gMask.g, 0.0, 1.0));`);
  };
  m.customProgramCacheKey = () => 'kit';
  return m;
}

/** Trims hair that would poke through a cap or helmet. */
function underHat(m: THREE.MeshStandardMaterial, on: boolean) {
  if (!on) return m;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = (bindMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <map_fragment>', `
      vec3 hq = (vBind - vec3(0.0, 1.72, 0.024)) / vec3(0.104, 0.1, 0.124);
      if (vBind.y > 1.748 || (vBind.y > 1.725 && dot(hq, hq) > 1.02)) discard;
      #include <map_fragment>`);
  };
  m.customProgramCacheKey = () => 'underHat'; return m;
}

type Source = { clip: string; speed: number; loop: boolean } | { act: Action };

export class Actor {
  readonly group = new THREE.Group();
  readonly rig: Rig;
  readonly bat: THREE.Object3D | null = null;
  readonly scale: number;
  private src: Source = { clip: 'idle1', speed: 1, loop: true };
  private srcT = 0;
  /** Speed of the action being played, 1 as authored. */
  rate = 1;
  time = 0;
  private from: PoseBuf; private cur: PoseBuf; private next: PoseBuf;
  private fade = 0; private fadeT = 1;
  private pose: Pose = clonePose(); private arms = { L: [0, 0, 0], R: [0, 0, 0], B: [0] };
  /** World position the bat should meet, with the action time of contact. */
  contact: { at: THREE.Vector3; t: number; width: number; /** Where they will be standing by then, if they step across first. */ stand?: { x: number; z: number }; /** How near the ball has pitched: 1 for one a stride gets right to, 0 for one it never will. */ full?: number; /** What went wrong with it, acted out. */ fault?: Fault | null; /** No two strokes quite alike: the elbows, the height and the pace of the finish, each from -1 to 1. */ vary?: readonly number[]; /** Hit off the middle, the bat turns in the hands: -1 or 1 for the way it goes. */ jar?: number } | null = null;
  /** Worked out once for each ball. */
  private across = { of: null as Actor['contact'], stay: 0, drop: 0, swing: false, wide: false, ease: 0, high: 0, hold: 0, eye: 0, by: new THREE.Vector3(), grip: new THREE.Vector3(), turn: new THREE.Quaternion(), tread: 0, slide: 0, fold: 0, tall: 0, sway: 0, reach: 0, line: 0, gone: 0, rise: 0, up: 0, open: 0, foot: null as { x: number; z: number } | null, hands: undefined as Action['hands'] };
  /** Keep the head turned to a world point. */
  look: THREE.Vector3 | null = null;
  /** A batter's eyes, on the ball all the way from the hand on to the bat and for a moment where it was hit. */
  watch: THREE.Vector3 | null = null; private gaze = new THREE.Quaternion(); private keen = 0;
  phase = Math.random() * 10;
  userX?: number; userZ?: number;

  constructor(private a: CharacterAssets, readonly player: { name: string; number: number; look: Player['look'] }, colours: KitColours, readonly role: Role, sponsor: string) {
    const root = SkeletonUtils.clone(a.scene); const L = player.look, body = `body_${L.sleeves}`, keep = new Set([body, `head_${L.head}`, `hair_${L.head}`]);
    const drop: THREE.Object3D[] = [];
    root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isMesh) { const n = m.name; if (!keep.has(n)) { drop.push(m); return; } m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
      if (n === body) m.material = bodyMaterial(a, L.sleeves, L.head, colours, role === 'umpire' || role === 'crowd' ? null : kitDecal(player.name.split(' ').slice(-1)[0], player.number, sponsor, colours.accent));
      else if (n.startsWith('head_')) m.material = underHat(new THREE.MeshStandardMaterial({ map: a.tex(n, true), normalMap: a.tex(`${n}_n`), roughness: 0.56 }), role !== 'crowd');
      else { m.material = underHat(new THREE.MeshStandardMaterial({ map: a.tex(n, true), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.75 }), role !== 'crowd'); if (role !== 'umpire') m.visible = role === 'fielder' || role === 'crowd'; m.castShadow = false; } } });
    drop.forEach((d) => d.parent!.remove(d));
    this.group.add(root);
    this.rig = new Rig(this.group, a.bones);
    const n = a.bones.length; this.from = new PoseBuf(n); this.cur = new PoseBuf(n); this.next = new PoseBuf(n);
    this.scale = L.height; this.gear(colours);
    this.group.scale.setScalar(this.scale); root.scale.x = root.scale.z = 0.6 + 0.4 * L.build;
  }

  private gear(c: KitColours) {
    const R = this.rig, P = (n: string) => R.restP[R.i(n)];
    const head = R.mount('Head');
    for (const [bone, part] of [['Spine2', 'chest'], ['Neck', 'neck']] as const) R.mount(bone).add(makeNeck(this.a.heads[this.player.look.head].skin, part));
    if (this.role === 'crowd') return;
    if (this.role === 'batter') head.add(makeHelmet(c.shirt, c.trim));
    else if (this.role === 'umpire') head.add(makeHat('#ece7da'));
    else head.add(makeCap(c.shirt, c.trim));
    if (this.role === 'batter' || this.role === 'keeper') {
      for (const s of ['L', 'R'] as const) { const pad = makePad(s === 'L' ? 1 : -1, this.role === 'batter' ? '#e9e6dd' : '#ded9cc', P(`${s} Calf`), this.role === 'keeper'); R.mount(`${s} Calf`).add(pad.group); this.pads.push({ s, bends: pad.bends }); }
      // Gloves: a pad on the back of the hand and rolls along each finger.
      const keeper = this.role === 'keeper', mat = gloveMaterial(keeper ? '#d6d0c0' : '#ece9e0'), acc = gloveMaterial(c.trim);
      for (const s of ['L', 'R'] as const) {
        const hand = P(`${s} Hand`), f2 = P(`${s} Finger2`), f1 = P(`${s} Finger1`), f4 = P(`${s} Finger4`), dir = f2.clone().sub(hand).normalize(), ac = f1.clone().sub(f4).normalize();
        const palm = new THREE.Vector3().crossVectors(dir, ac).normalize(); if (P(`${s} Finger22`).clone().sub(f2).dot(palm) < 0) palm.negate();
        const out = palm.clone().multiplyScalar(-0.011), back: THREE.BufferGeometry[] = [];
        for (let i = 0; i < 4; i++) back.push(segmentPad(hand.clone().lerp(f1.clone().lerp(f4, i / 3), 0.1), f1.clone().lerp(f4, i / 3), keeper ? 0.024 : 0.0225, out));
        // A batter's palm and the ball of the thumb are covered too: a closed hand shows them.
        if (!keeper) { for (let i = 0; i < 4; i++) { const k = f1.clone().lerp(f4, i / 3); back.push(segmentPad(hand.clone().lerp(k, 0.15), hand.clone().lerp(k, 0.9), 0.02, palm.clone().multiplyScalar(0.007))); } const th = P(`${s} Finger0`); back.push(segmentPad(hand, th, 0.026, palm.clone().multiplyScalar(0.006)), segmentPad(th, hand.clone().lerp(f1, 0.85), 0.021, new THREE.Vector3())); }
        // The back of the hand, a rounded heel over the joint and a close cuff that belongs to the forearm: when the wrist bends the glove bends with it.
        const fore = P(`${s} Forearm`), arm = hand.clone().sub(fore).normalize(), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), arm);
        const heel = new THREE.SphereGeometry(0.041, 14, 10).scale(1, 1.05, 0.92).applyQuaternion(turn).translate(hand.x, hand.y, hand.z);
        const m = new THREE.Mesh(mergeGeometries([...back, heel].map((g) => g.toNonIndexed())), mat); m.castShadow = true; R.mount(`${s} Hand`).add(m);
        const tube = (r0: number, r1: number, len: number, off: number) => new THREE.CylinderGeometry(r0, r1, len, 18, 1, false).applyQuaternion(turn).translate(hand.x - arm.x * off, hand.y - arm.y * off, hand.z - arm.z * off);
        const wrap = new THREE.Mesh(tube(0.0405, 0.045, 0.075, 0.034), mat), band = new THREE.Mesh(tube(0.0452, 0.0462, 0.02, 0.046), acc); wrap.castShadow = true; R.mount(`${s} Forearm`).add(wrap, band);
        for (let f = 0; f <= 4; f++) for (let k = 0; k < 2; k++) {
          const x = `${s} Finger${f}${k || ''}`, y = `${s} Finger${f}${k + 1}`; R.mount(x).add(new THREE.Mesh(segmentPad(P(x), P(y), keeper ? 0.021 : 0.0195, out.clone().multiplyScalar(0.45)), k === 1 && !keeper ? acc : mat));
        }
        if (!keeper) for (let f = 0; f <= 4; f++) { const x = P(`${s} Finger${f}2`), on = x.clone().sub(P(`${s} Finger${f}1`)).setLength(0.02); R.mount(`${s} Finger${f}2`).add(new THREE.Mesh(segmentPad(x, x.clone().add(on), 0.0185, out.clone().multiplyScalar(0.3)), acc)); }
      }
    }
    if (this.role === 'batter') { (this as { bat: THREE.Object3D }).bat = makeBat(c.trim); this.group.add(this.bat!); }
  }

  private pads: { s: 'L' | 'R'; bends: Pad['bends'] }[] = [];
  /** The flap over each knee gives a little towards the thigh as the leg bends. */
  private flaps() {
    for (const { s, bends } of this.pads) { this.rig.rotation(this.cur, `${s} Calf`, Q1).invert().multiply(this.rig.rotation(this.cur, `${s} Thigh`, Q2)); for (const b of bends) b.node.quaternion.identity().slerp(Q1, 0.25 * b.share); }
  }

  /** Switch animation, blending from whatever is showing now. */
  play(s: Source, fade = 0.22, at = 0) {
    if ('clip' in s && 'clip' in this.src && this.src.clip === s.clip && this.fadeT >= this.fade) { this.src = s; return; }
    this.from.copy(this.cur); this.src = s; this.rate = 1; this.srcT = at; this.fade = fade; this.fadeT = 0;
  }
  clip(name: string, speed = 1, fade = 0.25, loop = true) { this.play({ clip: name, speed, loop }, fade, loop && !name.startsWith('cheer') ? this.phase : 0); }
  act(action: Action, fade = 0.18, at = 0) { this.rig.strays.L.fill(NaN); this.rig.strays.R.fill(NaN); this.play({ act: action }, fade, at); }
  get playing() { return this.src; }
  get actTime() { return this.srcT; }

  update(dt: number) {
    this.time += dt; this.srcT += dt * ('clip' in this.src ? this.src.speed : this.rate); this.fadeT += dt;
    this.rig.step = dt * 2.4; this.evaluate(this.next);
    if (this.fadeT < this.fade) { const s = this.fadeT / this.fade; Rig.mix(this.from, this.next, s * s * (3 - 2 * s), this.cur); } else this.cur.copy(this.next);
    if (this.look) { this.turnHead(dt); this.keen = 0; } else { this.seen = false; this.eyes(dt); }
    this.plant(dt);
    this.rig.apply(this.cur); this.flaps();
    if (this.bat) { this.bat.position.copy(this.cur.bat); this.bat.quaternion.copy(this.cur.batQ); }
  }

  private feet = (['L', 'R'] as const).map((s) => ({ s, on: false, /** Where the animation alone would have the toe. */ was: new THREE.Vector3(), /** How far the drawn foot is from there. */ off: new THREE.Vector3(), step: 1, from: new THREE.Vector3(), lift: 0 }));
  private body = new THREE.Vector3(NaN, 0, 0);
  /**
   * A foot on the ground stays where it was put down while the body goes over it. If the body is carried further than the leg can follow,
   * the player takes a step, one foot at a time, rather than sliding.
   */
  private plant(dt: number) {
    const body = this.group.localToWorld(P1.copy(this.cur.hip)), vx = (body.x - this.body.x) / dt, vz = (body.z - this.body.z) / dt, v = Math.hypot(vx, vz), s = this.src, prone = 'act' in s && s.act.prone, /** Getting into place for the ball: a foot carried back or across with the body is stepping, not standing. */ into = 'act' in s && !!s.act.usesBat && !!this.contact && this.srcT < this.contact.t - 0.05;
    if (dt <= 0 || !(v < 14) || prone) {
      const still = dt <= 0 && body.distanceToSquared(this.body) < 0.01; this.body.copy(body);
      for (const f of this.feet) { if (!still) { f.on = false; f.off.set(0, 0, 0); f.step = 1; f.lift = 0; } this.jointWorld(`${f.s} Toe0`, f.was); if (still) this.shift(f.s, f.off, f.lift); }
      return;
    }
    // While one movement hands over to the next, a foot that is down stays down, then steps to its new place.
    this.body.copy(body); const [l, r] = this.feet, fading = this.fadeT < this.fade, stand = v < 1.2, far = stand ? 0.13 : 0.3;
    for (const f of this.feet) {
      const toe = this.jointWorld(`${f.s} Toe0`, P2), mx = toe.x - f.was.x, mz = toe.z - f.was.z, low = toe.y < (f.on ? 0.045 : 0.03) * this.scale, other = f === l ? r : l;
      // A foot swinging through close to the ground is moving faster than the body. One that is down is not.
      const u = v > 0.2 && !into ? (mx * vx + mz * vz) / dt / v - v : Math.hypot(mx, mz) / dt, down = low && (u < (f.on ? 1.2 : 0.5) || (fading && stand)); f.was.copy(toe);
      if (f.step < 1) {
        // Part of a step: up, and down again a little ahead of the body.
        f.step = Math.min(1, f.step + dt / STEP); const e = f.step * f.step * (3 - 2 * f.step), lead = 'act' in s ? 0 : Math.min(0.24, v * 0.11) / Math.max(v, 0.01);
        f.off.set(vx * lead, 0, vz * lead).multiplyScalar(e).addScaledVector(f.from, 1 - e); f.lift = Math.sin(Math.PI * f.step) * Math.min(0.12, 0.07 + v * 0.03); f.on = f.step >= 1 && down;
      } else if (down) {
        if (f.on) { f.off.x -= mx; f.off.z -= mz; } f.on = true; f.lift *= Math.exp(-dt * 20);
        if (f.off.length() > far && other.step >= 1) { f.step = 0; f.from.copy(f.off); }
        f.off.clampLength(0, 0.55);
      } else {
        // Changing stance, or stepping into a stroke: the foot is picked up to move, not pushed along the turf.
        const up = low && (v < 2.5 || fading || into) ? (into ? Math.min(0.09, 0.03 + u * 0.05) : Math.min(0.055, 0.015 + u * 0.04)) : 0; f.on = false; f.off.multiplyScalar(Math.exp(-dt * 11)); f.lift += (up - f.lift) * (1 - Math.exp(-dt * (up > f.lift ? (into ? 45 : 25) : into ? 18 : 11)));
      }
      // Never through the turf, whatever two half-mixed poses add up to.
      const got = this.shift(f.s, f.off, Math.max(f.lift, -toe.y));
      // The body has gone on further than this leg can stay behind: step, from where the foot really is, rather than drag it.
      if (got < 1 && f.on && f.step >= 1 && other.step >= 1 && v < 2.5) { f.off.multiplyScalar(got); f.step = 0; f.from.copy(f.off); }
    }
  }
  /** The point in a running action where the legs are nearest to how they are now, so one stride flows into the next. */
  inStep(act: Action): number {
    const p = clonePose(), near = (t: number) => { sampleAction(act, t, p); let e = 0; for (const f of this.feet) { const q = f.s === 'L' ? p.lf : p.rf, toe = this.rig.joint(this.cur, `${f.s} Foot`, P2); e += (toe.z - q[2]) ** 2 + (toe.y - 0.1 - q[1]) ** 2 + (f.on && q[1] > 0.03 ? 0.3 : 0); } return e; };
    let best = 0, least = Infinity; for (let i = 0; i < 16; i++) { const t = (act.dur * i) / 16, e = near(t); if (e < least) { least = e; best = t; } } return best;
  }
  private shift(s: 'L' | 'R', off: THREE.Vector3, lift: number): number {
    if (off.lengthSq() < 1e-7 && lift < 1e-3) return 1;
    return this.rig.reachFoot(this.cur, s, P2.copy(off).setY(lift).applyAxisAngle(UP, -this.group.rotation.y).divideScalar(this.scale));
  }

  private evaluate(o: PoseBuf) {
    const s = this.src;
    if ('clip' in s) {
      this.rig.clip(this.a, s.clip, this.srcT, s.loop, o);
      // The captured runner surges and lags 9 cm within every stride. Added to a steady run it looked like a lurch.
      if (s.clip === 'sprint' || s.clip === 'run') o.hip.z *= 0.35;
      if (this.bat) {
        // Carry the bat in the right hand.
        const h = this.rig.joint(o, 'R Hand', T1), q = this.rig.rotation(o, 'R Forearm', Q1), f = T2.copy(this.rig.restP[this.rig.i('R Hand')]).sub(this.rig.restP[this.rig.i('R Forearm')]).normalize().applyQuaternion(q);
        const d = T3.set(f.x * 0.5, f.y * 0.5 - 0.35, f.z * 0.5 + 0.55).normalize(); o.bat.copy(h).addScaledVector(f, 0.07).addScaledVector(d, -0.12); batQuat(d, T2.set(-1, 0, 0.2), o.batQ);
      }
      return;
    }
    const since = this.contact && s.act.usesBat ? this.srcT - this.contact.t : -1, [elbow = 0, lift = 0, pace = 0] = this.contact?.vary ?? [];
    const at = checkedAt(s.act, this.srcT + Math.max(0, since) * 0.06 * pace), p = sampleAction(s.act, at, this.pose);
    if (since > 0) this.strike(s.act, p, at, since, lift);
    let w = 0, move = 0; this.tilt = 0;
    if (this.contact && s.act.usesBat) {
      // The bat meets the ball in an instant, but the body gets across to it in good time and comes back slowly.
      const u = this.srcT - this.contact.t; w = Math.exp(-((u / this.contact.width) ** 2)); if (s.act.held) w = Math.max(w, THREE.MathUtils.smoothstep(u, -0.24, -0.02) * (1 - THREE.MathUtils.smoothstep(u, 0.22, 0.8)) * (1 - THREE.MathUtils.smoothstep(this.contact.at.y, 1.5, 1.65))); /* One over the head is only fended at. */ move = THREE.MathUtils.smoothstep(u, -0.4, -0.1) * (1 - THREE.MathUtils.smoothstep(u, 0.08, 0.5)); T4.copy(this.contact.at); this.group.worldToLocal(T4);
      this.across.tread = THREE.MathUtils.smoothstep(u, -0.4, -0.08) * (1 - THREE.MathUtils.smoothstep(u, 0.35, 0.7)); this.across.gone = THREE.MathUtils.smoothstep(u, -0.42, -0.1); /* Across to a wide one, they stay there for the rest of the stroke. Drawn back at once, the back foot dragged along the turf. */ if (this.across.wide && u > 0 && this.across.of === this.contact && this.across.by.x < -0.06) move = this.across.tread = 1; this.across.slide = this.across.tread * (s.act.kneel ? 1 : s.act.drag ?? 0); this.across.rise = s.act.kneel ? THREE.MathUtils.smoothstep(u, -0.34, -0.07) * (1 - THREE.MathUtils.smoothstep(u, 0, 0.3)) : 0; this.across.stay = s.act.flat && u > 0 ? 1 - THREE.MathUtils.smoothstep(u, 0.14, 0.5) : 0; this.across.ease = THREE.MathUtils.smoothstep(u, 0, 0.07);
    }
    if (move && this.across.of !== this.contact) {
      const at = clonePose(), c = this.contact!; sampleAction(s.act, c.t, at); this.across.of = this.contact; this.across.hands = s.act.hands; this.across.swing = s.act.still !== undefined; this.across.wide = !!s.act.wide; this.across.high = 0;
      const g = this.group.position, { x, z } = g; if (c.stand) { g.x = c.stand.x; g.z = c.stand.z; } T5.copy(c.at); this.group.worldToLocal(T5); g.x = x; g.z = z; this.across.line = T5.y < 0.6 ? T5.x : 9; this.across.fold = (s.act.fold ?? 0) * (1 - THREE.MathUtils.smoothstep(T5.y, 0.1, 0.75)); this.bend(at, this.across.fold); this.across.high = s.act.flat ? THREE.MathUtils.smoothstep(T5.y, 1, 1.25) : 0; if (s.act.away) this.away(at, this.across.high); this.across.tall = s.act.held && s.act.stride ? THREE.MathUtils.smoothstep(T5.y, 0.5, 0.85) : 0; this.stand(at, this.across.tall); this.across.up = s.act.kneel ? THREE.MathUtils.smoothstep(T5.y, 0.6, 0.95) : 0; this.kneel(at, this.across.up); this.across.sway = s.act.held && !s.act.stride ? THREE.MathUtils.smoothstep(T5.y, 1.4, 1.6) : 0; this.sway(at, this.across.sway); this.rig.solve(at, true, o, null, T5, 1, undefined, 0, this.across); this.across.foot = null; this.across.open = T5.y < 0.9 ? s.act.room?.[0] ?? 0 : 0;
      this.across.eye = 0;
      if (s.act.stride && c.fault !== 'head') {
        // The head goes to the line of the ball, and the body under it, when the hands could have reached without.
        const eye = this.rig.joint(o, 'Head', T2), over = T5.x - eye.x, by = THREE.MathUtils.clamp(over - Math.sign(over) * 0.18, -0.15, 0.12); if (Math.abs(over) > 0.18) { this.across.by.x += by; this.across.grip.x -= by; this.across.eye = by; }
      }
      if (s.act.still !== undefined && !c.fault) {
        // The head stays near where it was in the stance, and the arms make up the difference. Reaching for the ball is settled again after this, so it never comes off the end of the bat.
        const eye = this.rig.joint(o, 'Head', T2), x = eye.x + 0.05 - s.act.still, z = eye.z + 0.15, far = Math.hypot(x, z), k = far > 0.09 ? Math.min(0.9, far - 0.09) / far : 0;
        this.across.by.x -= x * k; this.across.grip.x += x * k; this.across.by.z -= z * k; this.across.grip.z += z * k;
      }
      if (s.act.stride && T5.y < 0.75 && T5.x < (s.act.room ? 0.66 : 0.24)) {
        // To the pitch of the ball: the foot lands beside its line, just inside it so the bat has room to come through, and as far behind it as the stroke is played with.
        const yaw = (at.lf[3] * Math.PI) / 180, x = T5.x + 0.19 + (s.act.room?.[1] ?? 0) - 0.134 * Math.sin(yaw), z = at.lf[2] + T5.z - (at.bat[2] + BAT_SWEET * at.bat[5] + 0.05 * at.bat[8]); this.across.foot = { x: THREE.MathUtils.clamp(x - at.lf[0], -0.62, s.act.room ? 0.66 : 0.24), z: THREE.MathUtils.clamp(z - at.lf[2] - (c.fault === 'foot' ? 0.5 : 0), c.fault === 'foot' ? -0.54 : -0.25, 0.4) };
      } else if (c.fault === 'foot') this.across.foot = { x: 0, z: -0.3 }; // Too high to reach for, and still caught short.
      this.across.reach = s.act.stride ? THREE.MathUtils.clamp(at.hip[2] + this.across.by.z + 0.34 - at.lf[2], 0, 0.42) * (c.fault === 'foot' ? 0 : 1) : 0;
    }
    if (this.contact?.fault && s.act.usesBat) this.slip(p, this.contact.fault, this.srcT - this.contact.t);
    if (move && this.across.of === this.contact) this.bend(p, this.across.fold * move);
    if (this.contact && this.across.of === this.contact && s.act.usesBat) { this.stand(p, this.across.tall * this.across.gone); this.kneel(p, this.across.up * this.across.gone); this.sway(p, this.across.sway * this.across.gone); if (s.act.away) this.away(p, this.across.high * this.across.gone); const u = this.srcT - this.contact.t, { high } = this.across; this.across.hold = u > 0 ? high * (1 - THREE.MathUtils.smoothstep(u, 0, 0.32)) : 0; this.across.ease *= 1 - high; }
    if (s.act.usesBat) { sampleArms(s.act, at, 'L', this.arms.L); sampleArms(s.act, at, 'R', this.arms.R); sampleArms(s.act, at, 'B', this.arms.B); const k = THREE.MathUtils.smoothstep(since, -0.3, -0.1); this.arms.L[0] += 0.07 * elbow * k; this.arms.R[0] -= 0.07 * elbow * k; this.rig.loose = (s.act.loose ?? 0) * k; }
    this.rig.solve(p, !!s.act.usesBat, o, this.arms, w > 0.01 ? T4 : undefined, w, this.across.of === this.contact ? this.across : undefined, move, undefined, s.act.far);
    if (s.act.carry && this.bat) { T3.set(p.bat[3], p.bat[4], p.bat[5]).normalize(); this.rig.joint(o, 'R Hand', T1); this.rig.joint(o, 'R Finger2', o.bat).lerp(T1, 0.2).addScaledVector(T3, -0.13); batQuat(T3, T2.set(p.bat[6], p.bat[7], p.bat[8]), o.batQ); }
    else if (!s.act.usesBat && this.bat) { this.rig.joint(o, 'R Hand', o.bat); batQuat(T3.set(-0.2, -0.8, 0.4), T2.set(-1, 0, 0), o.batQ); }
  }

  /** From the ball on: the bat is held up by it for a frame while the body goes on, turns in the hands if it was hit off the middle, and finishes a little higher or lower each time. */
  private held = clonePose();
  private strike(act: Action, p: Pose, at: number, u: number, lift: number) {
    const late = (1 - THREE.MathUtils.smoothstep(u, 0.02, 0.12)) / 60; if (late) { const b = sampleAction(act, at - Math.min(late, u), this.held).bat; for (let i = 0; i < 9; i++) p.bat[i] = b[i]; }
    const jar = (this.contact!.jar ?? 0) * 0.07 * Math.min(1, u / 0.02) * Math.exp(-u / 0.09);
    if (jar > 0.002 || jar < -0.002) { T1.set(p.bat[3], p.bat[4], p.bat[5]).normalize(); T2.set(p.bat[6], p.bat[7], p.bat[8]).applyAxisAngle(T1, jar); p.bat[6] = T2.x; p.bat[7] = T2.y; p.bat[8] = T2.z; }
    if (!act.held && act.checked === undefined) p.bat[1] += 0.05 * lift * THREE.MathUtils.smoothstep(u, 0.1, 0.36) * (1 - THREE.MathUtils.smoothstep(u, 0.7, 1));
  }
  /** A mistake the eye can see: the head going over to the off side with the shoulders, or the bottom hand turning the face to leg before the ball is there. */
  private tilt = 0;
  private slip(p: Pose, fault: Fault, u: number) {
    if (fault === 'head') { const k = THREE.MathUtils.smoothstep(u, -0.3, -0.03) * (1 - THREE.MathUtils.smoothstep(u, 0.35, 0.8)); this.tilt = 0.5 * k; p.ch[2] += 20 * k; p.hr[2] += 8 * k; p.hip[0] -= 0.05 * k; }
    if (fault === 'foot') { const k = THREE.MathUtils.smoothstep(u, -0.4, -0.1) * (1 - THREE.MathUtils.smoothstep(u, 0.3, 0.7)); p.hip[2] -= 0.13 * k; }
    if (fault === 'hand') {
      const k = THREE.MathUtils.smoothstep(u, -0.16, -0.01) * (1 - THREE.MathUtils.smoothstep(u, 0.2, 0.5)); if (!k) return; p.ch[0] += 7 * k;
      const d = T1.set(p.bat[3], p.bat[4], p.bat[5]).normalize(), n = T2.set(p.bat[6], p.bat[7], p.bat[8]); n.addScaledVector(d, -n.dot(d)).normalize(); const way = T3.crossVectors(d, n).x >= 0 ? 1 : -1; n.applyAxisAngle(d, way * 1.25 * k); const was = T3.copy(d); d.z += 0.35 * k; d.normalize(); const g = was.sub(d).multiplyScalar(BAT_SWEET); n.addScaledVector(d, -n.dot(d)).normalize(); p.bat = [p.bat[0] + g.x, p.bat[1] + g.y, p.bat[2] + g.z, d.x, d.y, d.z, n.x, n.y, n.z] as Pose['bat'];
    }
  }
  /** From a ball up at the head the chest leans back, out of the way of the bat. */
  private sway(p: Pose, by: number) { if (!by) return; p.hip[2] -= 0.05 * by; p.hr[1] -= 7 * by; p.ch[1] -= 20 * by; }
  /** To cut a ball up at the chest the shoulders go back from it. With the chest over the ball there was no room for the arms. */
  private away(p: Pose, by: number) { if (by) { p.hr[1] -= 12 * by; p.ch[1] -= 26 * by; } }
  /** A ball that bounces up is blocked standing taller, off a shorter stride, with the hands still in front of the chest and not up beside the face. */
  private stand(p: Pose, by: number) { if (by) { p.hip[1] += 0.12 * by; p.hip[2] -= 0.14 * by; p.hr[1] -= 8 * by; p.ch[1] -= 16 * by; p.lf[2] -= 0.3 * by; } }
  /** Swept from waist height, the batter only crouches: the back knee stays well off the ground. */
  private kneel(p: Pose, by: number) { if (by) { p.hip[1] += 0.2 * by; p.hip[2] -= 0.08 * by; p.ch[1] -= 8 * by; } }
  private bend(p: Pose, by: number) { if (by) { p.ch[1] += by; p.hr[1] += by * 0.35; } }

  /** The head comes round to the ball smoothly and then stays with it, as far as a neck will go, whatever the body under it is doing. */
  private eyes(dt: number) {
    this.keen = THREE.MathUtils.clamp(this.keen + (this.watch ? dt / 0.22 : -dt / 0.3), 0, 1); if (!this.keen) return;
    const i = this.rig.i('Head') * 4, cq = Q1.fromArray(this.cur.q, this.rig.i('Spine2') * 4);
    if (this.watch) {
      const h = this.rig.joint(this.cur, 'Head', T1); T2.copy(this.watch); this.group.worldToLocal(T2).sub(h); T2.z = Math.max(T2.z, 0.3); const far = Math.hypot(T2.x, T2.z); // One right under the nose is looked down at, not turned round after.
      // Within half a turn of the chest and not so far down that the chin is through the collar. The eyes do the rest.
      const f = T3.set(0, 0, 1).applyQuaternion(cq), cy = Math.atan2(f.x, f.z), down = Math.asin(THREE.MathUtils.clamp(-f.y, -1, 1)); let yaw = Math.atan2(T2.x, T2.z) - cy; yaw = THREE.MathUtils.clamp(Math.atan2(Math.sin(yaw), Math.cos(yaw)), -1.35, 1.35) + cy;
      Q2.setFromEuler(E.set(THREE.MathUtils.clamp(Math.atan2(-T2.y, far) - 0.1, -0.3, Math.min(0.95, down + 0.7)), yaw, 0, 'YXZ')); if (this.tilt) Q2.premultiply(Q3.setFromAxisAngle(T3.set(0, 0, 1), this.tilt));
      if (this.keen - dt / 0.22 <= 0) this.gaze.copy(Q2); else this.gaze.slerp(Q2, 1 - Math.exp(-dt * 18));
    }
    const k = this.keen * this.keen * (3 - 2 * this.keen); Q3.fromArray(this.cur.q, i).slerp(this.gaze, k * 0.95).toArray(this.cur.q, i); const nk = this.rig.i('Neck') * 4; Q2.copy(cq).slerp(Q3, 0.5); Q3.fromArray(this.cur.q, nk).slerp(Q2, k).toArray(this.cur.q, nk);
  }
  /** A fielder's eyes stay on the ball until it is safely held: right down to the boots, or as far back as a neck goes. */
  private turnHead(dt: number) {
    const i = this.rig.i('Head') * 4, h = this.rig.joint(this.cur, 'Head', T1); h.y += 0.08; T2.copy(this.look!); this.group.worldToLocal(T2);
    // In the last few metres they look to where they will take it, and watch it in there.
    if ('act' in this.src && !this.src.act.usesBat) { this.rig.joint(this.cur, 'L Finger2', T4).lerp(this.rig.joint(this.cur, 'R Finger2', T5), 0.5); const d = T4.distanceTo(T2); if (d < 6) T2.lerp(T4, THREE.MathUtils.smoothstep(6 - d, 0, 5)); }
    T2.sub(h); if (Math.hypot(T2.x, T2.z) < 0.3) T2.z = Math.max(T2.z, 0.25); // Overhead or at the chest: no turning round after it.
    const cq = Q1.fromArray(this.cur.q, this.rig.i('Spine2') * 4), f = T3.set(0, 0, 1).applyQuaternion(cq), cy = Math.atan2(f.x, f.z), down = Math.asin(THREE.MathUtils.clamp(-f.y, -1, 1));
    let yaw = Math.atan2(T2.x, T2.z) - cy; yaw = THREE.MathUtils.clamp(Math.atan2(Math.sin(yaw), Math.cos(yaw)), -1.25, 1.25) + cy;
    Q2.setFromEuler(E.set(THREE.MathUtils.clamp(-Math.atan2(T2.y, Math.hypot(T2.x, T2.z)), Math.max(-0.95, down - 1.0), Math.min(1.2, down + 0.75)), yaw, 0, 'YXZ'));
    // The head comes round over a few frames rather than in one.
    if (!this.seen) this.gaze.fromArray(this.cur.q, i); this.seen = true; this.gaze.slerp(Q2, 1 - Math.exp(-Math.max(dt, 0) * 20));
    Q3.copy(this.gaze).toArray(this.cur.q, i); const nk = this.rig.i('Neck') * 4; Q2.copy(cq).slerp(Q3, 0.5).toArray(this.cur.q, nk);
  }
  private seen = false;

  /** Moves the actor's origin forward without moving the body, so an action that travels can hand over to a clip. */
  shiftRoot(z: number) {
    const yaw = this.group.rotation.y, w = z * this.scale; this.group.position.x += Math.sin(yaw) * w; this.group.position.z += Math.cos(yaw) * w;
    for (const b of [this.from, this.cur, this.next]) { b.hip.z -= z; b.bat.z -= z; }
  }
  /** The body keeps its pace while one movement fades into the next, rather than hanging back where the last one ended. */
  drift(by: number, on: boolean) { if (on && this.fadeT < this.fade) { this.from.hip.z += by / this.scale; this.from.bat.z += by / this.scale; } }
  /** Puts the origin back under the hips, wherever a travelling action has carried them. */
  settle() { this.shiftRoot(this.cur.hip.z); }
  /** World position of a joint in the pose now showing. */
  jointWorld(name: string, out = new THREE.Vector3()) { return this.group.localToWorld(this.rig.joint(this.cur, name, out)); }
  batPoint(along: number, out = new THREE.Vector3()) { return this.group.localToWorld(out.set(0, -along, 0.02).applyQuaternion(this.cur.batQ).add(this.cur.bat)); }
  place(x: number, z: number, yaw?: number) { this.group.position.set(x, 0, z); if (yaw !== undefined) this.group.rotation.y = yaw; }
  face(x: number, z: number) { this.group.rotation.y = Math.atan2(x - this.group.position.x, z - this.group.position.z); }
}
/** Seconds one shuffling step takes. */
const STEP = 0.2;
const UP = new THREE.Vector3(0, 1, 0), P1 = new THREE.Vector3(), P2 = new THREE.Vector3();
const T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), T3 = new THREE.Vector3(), T4 = new THREE.Vector3(), T5 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), E = new THREE.Euler();

export const kitOf = (s: Squad): KitColours => s.colours;
