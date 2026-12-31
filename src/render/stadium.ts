import { picture } from './assets';
import * as THREE from 'three';
import { CONFIG } from '../engine/config';
import { CREASE_Z, STUMPS_Z } from '../engine/trajectory';
import type { CharacterAssets } from './assets';
import { GROUND } from './beyond';
import { makeWicket, type Wicket } from './gear';

const R = CONFIG.fielding.boundary;

function noiseTexture(size = 512): THREE.DataTexture {
  // Tileable fractal value noise in four channels of increasing frequency.
  const d = new Uint8Array(size * size * 4); let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  [8, 32, 96, 256].forEach((f, ch) => {
    const g = Array.from({ length: f * f }, rnd), at = (x: number, y: number) => g[((y + f) % f) * f + ((x + f) % f)];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = (x / size) * f, v = (y / size) * f, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
      d[(y * size + x) * 4 + ch] = 255 * ((at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t);
    }
  });
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

function grassMaterial(noise: THREE.Texture): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.95 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uN = { value: noise };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D uN;').replace('#include <map_fragment>', `
      vec2 w = vW.xz; float r = length(w);
      vec4 n1 = texture2D(uN, w * 0.012), n2 = texture2D(uN, w * 0.09), n3 = texture2D(uN, w * 0.61 + n1.xy * 0.2);
      float aa = fwidth(w.x) * 0.25 + 0.02;
      // Mown bands along the pitch, crossed at a shallower contrast.
      float sx = sin(w.x * 0.571 + (n1.y - 0.5) * 0.25), sz = sin((w.y + 2.75) * 0.571);
      float band = smoothstep(-0.12 - aa, 0.12 + aa, sx), band2 = smoothstep(-0.12 - aa, 0.12 + aa, sz);
      vec3 dark = vec3(0.052, 0.118, 0.022), light = vec3(0.092, 0.182, 0.036);
      vec3 g = mix(dark, light, band * 0.62 + band2 * 0.38);
      g *= 0.72 + 0.34 * n1.x + 0.22 * n2.y + 0.42 * (n3.a - 0.5) + 0.35 * (n3.b - 0.5);
      g = mix(g, vec3(0.17, 0.16, 0.055), smoothstep(0.52, 0.95, n1.x * 0.5 + n2.x * 0.5) * 0.35);
      // Worn ground around the square and the bowlers' run-ups.
      float square = (1.0 - smoothstep(9.0, 12.5, abs(w.x) + n2.x * 1.5)) * (1.0 - smoothstep(12.0, 13.5, abs(w.y) + n2.y));
      float strip = smoothstep(0.42, 0.5, abs(fract(w.x / 3.05 + 0.5) - 0.5)); 
      g = mix(g, vec3(0.19, 0.2, 0.075) * (0.8 + 0.4 * n3.b) * (1.0 - 0.2 * strip), square * 0.62);
      float run = (1.0 - smoothstep(0.5, 1.4, abs(abs(w.x) - 0.9))) * smoothstep(11.0, 13.0, abs(w.y)) * (1.0 - smoothstep(19.0, 27.0, abs(w.y)));
      g = mix(g, vec3(0.2, 0.17, 0.08), run * 0.3 * (0.6 + 0.6 * n2.z));
      g *= mix(1.0, 0.62, smoothstep(${(R + 1).toFixed(1)}, ${(R + 2).toFixed(1)}, r));
      diffuseColor.rgb = g;`)
      .replace('#include <normal_fragment_maps>', `
      vec2 hn = vec2(texture2D(uN, w * 0.73).a - texture2D(uN, w * 0.73 + vec2(0.004, 0.0)).a, texture2D(uN, w * 0.73).a - texture2D(uN, w * 0.73 + vec2(0.0, 0.004)).a);
      normal = normalize(normal + (viewMatrix * vec4(hn.x, 0.0, hn.y, 0.0)).xyz * 1.6 * exp(-length(vViewPosition) * 0.03));`);
  };
  return m;
}

function pitchTexture(): THREE.CanvasTexture {
  const W = 512, H = 3584, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!; // 3.05 m x 21.35 m
  const px = W / 3.05, X = (m: number) => W / 2 + m * px, Yy = (z: number) => H / 2 + z * px;
  g.fillStyle = '#b39c6c'; g.fillRect(0, 0, W, H);
  let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9000; i++) { const v = r(); g.fillStyle = v < 0.45 ? `rgba(96,76,42,${r() * 0.12})` : v < 0.85 ? `rgba(232,214,168,${r() * 0.13})` : `rgba(98,108,48,${r() * 0.2})`; g.fillRect(r() * W, r() * H, 2 + r() * 9, 3 + r() * 40); }
  // Dead grass towards the edges.
  for (const e of [0, W]) { const gr = g.createLinearGradient(e, 0, e ? W - 70 : 70, 0); gr.addColorStop(0, 'rgba(96,108,44,.75)'); gr.addColorStop(1, 'rgba(96,108,44,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  // Rough outside the line, good-length wear and footmarks.
  const blot = (x: number, z: number, rx: number, rz: number, a: number) => { for (let i = 0; i < 130; i++) { const u = r() * 6.28, q = Math.sqrt(r()); g.fillStyle = `rgba(${70 + r() * 30},${52 + r() * 22},28,${a * r()})`; g.beginPath(); g.ellipse(X(x + Math.cos(u) * rx * q), Yy(z + Math.sin(u) * rz * q), 2 + r() * 9, 3 + r() * 14, 0, 0, 7); g.fill(); } };
  for (const k of [-1, 1]) { blot(0.45 * k, k * (CREASE_Z - 0.2), 0.32, 0.8, 0.28); blot(-0.35 * k, k * (CREASE_Z - 0.3), 0.26, 0.7, 0.2); blot(0, k * 4, 0.5, 1.4, 0.07); blot(0.2, k * (CREASE_Z - 0.1), 0.35, 0.3, 0.3); }
  g.strokeStyle = 'rgba(66,48,26,.4)'; for (let i = 0; i < 60; i++) { g.lineWidth = 0.7 + r(); let x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (r() - 0.5) * 34; y += (r() - 0.35) * 40; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(120,96,56,${0.15 + r() * 0.2})`; g.beginPath(); g.arc(X((r() - 0.5) * 0.9), Yy((r() < 0.5 ? -1 : 1) * (2 + r() * 5)), 4 + r() * 3, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(245,243,234,.93)'; const line = (x0: number, z0: number, x1: number, z1: number) => g.fillRect(X(Math.min(x0, x1)), Yy(Math.min(z0, z1)), Math.abs(x1 - x0) * px, Math.abs(z1 - z0) * px);
  for (const k of [-1, 1]) { line(-1.5, k * CREASE_Z, 1.5, k * (CREASE_Z - 0.05)); line(-1.32, k * STUMPS_Z, 1.32, k * (STUMPS_Z - 0.05)); for (const x of [-1.32, 1.32]) line(x - 0.025, k * (CREASE_Z - 0.0), x + 0.025, k * 10.67); for (const x of [-0.89, 0.89]) line(x - 0.02, k * CREASE_Z, x + 0.02, k * STUMPS_Z); }
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(160,136,90,${r() * 0.4})`; const k = r() < 0.5 ? 1 : -1; g.fillRect(X((r() - 0.5) * 2.4), Yy(k * (CREASE_Z + (r() - 0.4) * 1.5)), 2, 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}

const ADS = ['NOVEX POWER', 'KORVA', 'AXIOM BATS', 'TALLOW & PINE', 'BRIGHTWAY AIR', 'THE CHASE', 'ORRIS TEA', 'FENWICK TOOLS'];
function adTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 4096; c.height = 64; const g = c.getContext('2d')!; const cols = [['#0b2a5c', '#fff'], ['#b3121f', '#fff'], ['#f3efe4', '#16202c'], ['#0c5a44', '#f6e9c8'], ['#e9a21c', '#1b1b1b'], ['#0a0d14', '#f0b545'], ['#5b1d57', '#fff'], ['#143d63', '#ffd34d']];
  ADS.forEach((a, i) => { g.fillStyle = cols[i][0]; g.fillRect(i * 512, 0, 512, 64); g.fillStyle = cols[i][1]; g.font = '800 42px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(a, i * 512 + 256, 34, 480); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

export interface Stadium {
  group: THREE.Group;
  /** Left out of the small running picture, which never looks at the stands. */
  people: THREE.Object3D[];
  wickets: { striker: Wicket; bowler: Wicket };
  setExcitement(v: number): void;
  update(dt: number): void;
  screen(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): void;
  setQuality(high: boolean): void;
}

export function buildStadium(a: CharacterAssets, scene: THREE.Scene, high: boolean): Stadium {
  const G = new THREE.Group(); scene.add(G);
  const noise = noiseTexture(), concrete = new THREE.MeshStandardMaterial({ color: '#5d6066', roughness: 0.95 });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(R + 9, 96).rotateX(-Math.PI / 2), grassMaterial(noise)); ground.receiveShadow = true; G.add(ground);

  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(3.05, 21.35).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: pitchTexture(), roughness: 0.92, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); pitch.position.y = 0.006; pitch.receiveShadow = true; G.add(pitch);

  // 30-yard circle markers and the rope.
  const C = CONFIG.fielding.circle, disc = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.12, 0.012, 14), new THREE.MeshStandardMaterial({ color: '#f4f2ea', roughness: 0.6 }), 64), M = new THREE.Matrix4(); let k = 0;
  for (const s of [-1, 1]) for (let i = 0; i <= 20; i++) { const t = (i / 20) * Math.PI; disc.setMatrixAt(k++, M.makeTranslation(Math.cos(t) * C, 0.008, s * (STUMPS_Z + Math.sin(t) * C))); }
  for (const s of [-1, 1]) for (let i = 1; i < 5; i++) disc.setMatrixAt(k++, M.makeTranslation(s * C, 0.008, -STUMPS_Z + (i / 5) * 2 * STUMPS_Z)); disc.count = k; disc.receiveShadow = true; G.add(disc);
  const ads = adTexture();
  const ropeMat = new THREE.MeshStandardMaterial({ map: ads.clone(), roughness: 0.7, color: '#cfcfcf' }); ropeMat.map!.wrapS = THREE.RepeatWrapping; ropeMat.map!.repeat.set(-16, 1); ropeMat.map!.needsUpdate = true;
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.22, R, 0.24, 160, 1, true), ropeMat); (ropeMat as THREE.Material).side = THREE.DoubleSide; rope.position.y = 0.12; rope.scale.x = 1; G.add(rope);
  G.add(new THREE.Mesh(new THREE.CylinderGeometry(R + 0.44, R + 0.22, 0.24, 160, 1, true).rotateX(Math.PI).translate(0, 0.12, 0), new THREE.MeshStandardMaterial({ color: '#d9d6cc', side: THREE.DoubleSide })));

  // LED boards.
  const ledMap = ads.clone(); ledMap.repeat.set(7, 1); ledMap.needsUpdate = true; ledMap.wrapS = THREE.RepeatWrapping;
  const led = new THREE.Mesh(new THREE.CylinderGeometry(R + 5.5, R + 5.5, 0.95, 160, 1, true).scale(-1, 1, 1), new THREE.MeshBasicMaterial({ map: ledMap, color: new THREE.Color(1.15, 1.15, 1.15), side: THREE.DoubleSide })); led.position.y = 0.5; G.add(led);

  // Seating bowl.
  const lathe = (pts: number[][], mat: THREE.Material, seg = 120) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), mat); m.receiveShadow = false; G.add(m); return m; };
  const steps = (r0: number, y0: number, rows: number, dr: number, dy: number) => { const p: number[][] = []; for (let i = 0; i < rows; i++) p.push([r0 + i * dr, y0 + i * dy], [r0 + (i + 1) * dr, y0 + i * dy]); return p; };
  const seat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, side: THREE.DoubleSide });
  // Moulded seat backs on every row, with stairways between the blocks.
  seat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <map_fragment>', `
      float rr = length(vW.xz), th = atan(vW.z, vW.x); bool up = vW.y > 14.0; vec3 T = up ? vec3(${GROUND.upper.r.toFixed(2)}, 0.84, 0.62) : vec3(${GROUND.lower.r.toFixed(2)}, 0.86, 0.44);
      float y0 = up ? 14.2 : 1.7, fy = fract((vW.y - y0) / T.z + 0.0005), tread = step(0.985, abs(normalize(cross(dFdx(vW), dFdy(vW))).y)), fr = fract((rr - T.x) / T.y);
      float n = floor(rr * 6.283 / 0.62), a = abs(fract(th / 6.283 * n) - 0.5), w = fwidth(th / 6.283 * n), soft = clamp(1.0 - w * 1.5, 0.0, 1.0);
      float back = smoothstep(0.46, 0.40 - w, a) * soft + 0.75 * (1.0 - soft); vec3 blue = mix(vec3(0.012, 0.035, 0.085), vec3(0.02, 0.06, 0.15), step(0.5, fract(th * 3.183)));
      vec3 c = mix(vec3(0.045, 0.05, 0.058), blue * (0.55 + 0.6 * fy), back * (1.0 - tread)); c = mix(c, vec3(0.03, 0.034, 0.04), tread);
      float aisle = step(abs(sin(th * 10.0)), 0.033); c = mix(c, vec3(0.13, 0.135, 0.14) + vec3(0.25, 0.19, 0.02) * tread * step(fr, 0.1), aisle); diffuseColor.rgb = c * 0.42;`);
  };
  const L0 = R + 9, { lower, upper } = GROUND;
  lathe([[L0 - 0.1, 0], [L0 - 0.1, 2.1], [L0 + 0.1, 2.1]], concrete);
  lathe(steps(lower.r, lower.y, lower.rows, lower.dr, lower.dy), seat);
  const lEnd = lower.r + lower.rows * lower.dr, lTop = lower.y + lower.rows * lower.dy, uEnd = upper.r + upper.rows * upper.dr, uTop = upper.y + upper.rows * upper.dy;
  lathe([[lEnd, lTop], [lEnd, upper.y - 1], [upper.r - 0.4, upper.y - 1.6]], new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: 0.9, side: THREE.DoubleSide }));
  // Lit concourse and hospitality boxes between the tiers.
  const glow = document.createElement('canvas'); glow.width = 1024; glow.height = 32; const gg = glow.getContext('2d')!; gg.fillStyle = '#0c0f14'; gg.fillRect(0, 0, 1024, 32); for (let i = 0; i < 64; i++) { const v = Math.random(); gg.fillStyle = `rgba(255,${205 + v * 30},${150 + v * 60},${0.25 + v * 0.55})`; gg.fillRect(i * 16 + 1, 5, 14, 22); } const gt = new THREE.CanvasTexture(glow); gt.colorSpace = THREE.SRGBColorSpace; gt.wrapS = THREE.RepeatWrapping; gt.repeat.set(5, 1);
  const boxes = new THREE.Mesh(new THREE.CylinderGeometry(upper.r + 1.4, upper.r + 1.4, 2.3, 120, 1, true), new THREE.MeshBasicMaterial({ map: gt, side: THREE.DoubleSide, color: '#b9b9b9' })); boxes.position.y = upper.y - 2.4; G.add(boxes);
  const ribbonMap = ads.clone(); ribbonMap.repeat.set(9, 1); ribbonMap.needsUpdate = true;
  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(upper.r - 0.45, upper.r - 0.45, 1.1, 120, 1, true).scale(-1, 1, 1), new THREE.MeshBasicMaterial({ map: ribbonMap, side: THREE.DoubleSide, color: '#c9c9c9' })); ribbon.position.y = upper.y - 0.35; G.add(ribbon);
  lathe(steps(upper.r, upper.y, upper.rows, upper.dr, upper.dy), seat);
  const roof = new THREE.MeshStandardMaterial({ color: '#7b8088', roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide });
  lathe([[uEnd, uTop], [uEnd + 0.5, uTop + 6.5]], concrete); lathe([[upper.r + 2.5, uTop + 8.8], [uEnd + 3, uTop + 6.2]], roof); lathe([[upper.r + 2.5, uTop + 8.3], [upper.r + 2.5, uTop + 9.2]], new THREE.MeshBasicMaterial({ color: '#e8eefc', side: THREE.DoubleSide }));
  const col = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.3, 9, 8), roof, 40); for (let i = 0; i < 40; i++) { const t = (i / 40) * 6.283; col.setMatrixAt(i, M.makeTranslation(Math.cos(t) * (uEnd - 1), uTop + 3, Math.sin(t) * (uEnd - 1))); } G.add(col);

  // Sight screens.
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(11, 5.6, 0.3), new THREE.MeshStandardMaterial({ color: '#07090d', roughness: 0.95 })); b.position.set(0, 3.1, s * (R + 7.2)); G.add(b); }

  // Floodlights.
  const lampTex = (() => { const c = document.createElement('canvas'); c.width = 160; c.height = 100; const g = c.getContext('2d')!; g.fillStyle = '#14171c'; g.fillRect(0, 0, 160, 100); for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) { const q = g.createRadialGradient(x * 20 + 10, y * 20 + 10, 1, x * 20 + 10, y * 20 + 10, 9.5); q.addColorStop(0, '#fff'); q.addColorStop(0.6, '#f4f8ff'); q.addColorStop(1, 'rgba(120,130,150,0)'); g.fillStyle = q; g.fillRect(x * 20, y * 20, 20, 20); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const flare = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; const q = g.createRadialGradient(64, 64, 2, 64, 64, 64); q.addColorStop(0, 'rgba(235,242,255,.75)'); q.addColorStop(0.18, 'rgba(210,226,255,.24)'); q.addColorStop(1, 'rgba(190,210,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const towers = [[0.72, 1], [-0.72, 1], [0.72, -1], [-0.72, -1]].map(([x, z]) => new THREE.Vector3(x, 0, z).normalize().multiplyScalar(uEnd + 14).setY(58));
  for (const t of towers) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.5, 58, 10), roof); mast.position.set(t.x, 29, t.z); G.add(mast);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(17, 10.5), new THREE.MeshBasicMaterial({ map: lampTex, color: new THREE.Color(5, 5.2, 5.6), side: THREE.DoubleSide, fog: false })); p.position.copy(t); p.lookAt(0, 0, 0); G.add(p);
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: flare, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); f.scale.setScalar(52); f.position.copy(t).multiplyScalar(0.99); G.add(f);
  }

  // Big screens.
  const sc = document.createElement('canvas'); sc.width = 768; sc.height = 384; const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
  for (const ang of [0.62, 2.52, -2.52, -0.62]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(19, 9.5), new THREE.MeshBasicMaterial({ map: st })); m.position.set(Math.sin(ang) * (upper.r + 6), uTop + 1, Math.cos(ang) * (upper.r + 6)); m.lookAt(0, 6, 0); G.add(m); const f = new THREE.Mesh(new THREE.BoxGeometry(19.8, 10.3, 0.5), new THREE.MeshStandardMaterial({ color: '#0d0f13' })); f.position.copy(m.position).multiplyScalar(1.004); f.quaternion.copy(m.quaternion); G.add(f); }

  // Night sky.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: 'varying vec3 d; float h(vec3 p){ return fract(sin(dot(floor(p), vec3(12.9,78.2,37.7))) * 43758.5); } void main(){ float y = max(d.y, 0.0); vec3 c = mix(vec3(0.030,0.040,0.062), vec3(0.004,0.007,0.018), pow(y, 0.45)); float s = h(d * 260.0); c += step(0.9985, s) * smoothstep(0.25, 0.8, y) * 0.35; gl_FragColor = vec4(c, 1.0); }' })); G.add(sky);

  // Crowd: photographed-in-engine people on camera-facing cards, with sit, clap and cheer poses.
  const seats: number[][] = [];
  for (const T of [lower, upper]) for (let r = 0; r < T.rows; r++) { const rad = T.r + (r + 0.45) * T.dr, n = Math.floor((rad * 6.283) / 0.62); for (let i = 0; i < n; i++) { const t = (i / n) * 6.283; if (Math.abs(Math.sin((t * 20) / 2)) < 0.035) continue; if (T === lower && Math.abs(Math.sin(t)) > 0.996 && r < 12) continue; seats.push([Math.cos(t) * rad, T.y + r * T.dy, Math.sin(t) * rad]); } }
  for (let i = seats.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [seats[i], seats[j]] = [seats[j], seats[i]]; }
  const cg = new THREE.InstancedBufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); cg.setIndex([0, 1, 2, 0, 2, 3]);
  const maxN = Math.min(seats.length, CONFIG.presentation.crowd.high), off = new Float32Array(maxN * 3), rnd = new Float32Array(maxN * 4);
  for (let i = 0; i < maxN; i++) { off.set(seats[i], i * 3); const [sx, sy, sz] = seats[i], sr = Math.hypot(sx, sz), at = Math.floor((Math.atan2(sz, sx) * sr) / 0.62) * 11 + Math.floor(sy / 0.44) * 5 + Math.floor(Math.random() * 3); rnd.set([((at % 32) + 32) % 32, Math.random(), Math.random(), Math.random()], i * 4); }
  cg.setAttribute('off', new THREE.InstancedBufferAttribute(off, 3)); cg.setAttribute('rnd', new THREE.InstancedBufferAttribute(rnd, 4));
  void a; const cu = { uMap: { value: null as THREE.Texture | null }, uT: { value: 0 }, uE: { value: 0.1 } }; let sheet = '';
  const sheetFor = (h: boolean) => { const f = h ? 'people' : 'people_s'; if (f === sheet) return; sheet = f; const t = picture(`${import.meta.env.BASE_URL}assets/tex/${f}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; cu.uMap.value?.dispose(); cu.uMap.value = t; };
  // Each person sits in one of two ways, shifting now and then. Roused, they stand and clap or cheer, moving between two recorded moments.
  const crowd = new THREE.Mesh(cg, new THREE.ShaderMaterial({ uniforms: cu, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: `attribute vec3 off; attribute vec4 rnd; uniform float uT, uE; varying vec2 vA, vB; varying vec3 vL; varying float vM, vY;
      void main(){ float st = step(rnd.y, uE), wild = step(rnd.z, 0.25 + uE * 0.5), beat = uT * (wild > 0.5 ? 5.0 + rnd.w * 3.0 : 13.0 + rnd.w * 6.0) + rnd.y * 40.0;
        float sit = step(0.5, fract(rnd.z * 7.0 + floor(uT * 0.06 + rnd.y * 9.0) * 0.37)), row = st > 0.5 ? 2.0 + wild * 2.0 : sit;
        vec3 f = normalize(vec3(-off.x, 0.0, -off.z)), s = vec3(f.z, 0.0, -f.x); float flip = step(0.5, fract(rnd.z * 13.0)) * 2.0 - 1.0, size = 0.95 + 0.1 * fract(rnd.w * 5.0);
        float hop = st * wild * abs(sin(beat * 0.5)) * 0.1 * uE, sway = (1.0 - st) * sin(uT * (0.3 + rnd.w * 0.5) + rnd.y * 50.0) * 0.025;
        vec3 p = off + s * (position.x * 1.4 * size + sway * position.y + (fract(rnd.w * 11.0) - 0.5) * 0.12) + vec3(0.0, -0.05 + position.y * 2.319 * size + hop, 0.0) + f * (0.12 * fract(rnd.w * 17.0));
        vec2 uv = vec2((rnd.x + 0.5 + position.x * flip) / 32.0, 1.0 - (row + 1.0 - position.y) / 6.0); vA = uv; vB = uv - vec2(0.0, st / 6.0); vM = st * smoothstep(-0.5, 0.5, sin(beat)); vY = position.y;
        // Brightest at the front of each tier, in shade under the roof and the deck above.
        float r = length(off.xz), up = step(14.0, off.y), deep = up > 0.5 ? (r - ${GROUND.upper.r.toFixed(1)}) / 18.5 : (r - ${GROUND.lower.r.toFixed(1)}) / 17.2; float lamp = 0.62 + 0.38 * pow(abs(sin(atan(off.z, off.x) * 2.0)), 2.0);
        vL = mix(vec3(0.56, 0.575, 0.62), vec3(0.17, 0.18, 0.215), smoothstep(0.1, 1.0, deep)) * lamp * (0.8 + 0.3 * rnd.w);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform sampler2D uMap; varying vec2 vA, vB; varying vec3 vL; varying float vM, vY;
      void main(){ vec4 c = mix(texture2D(uMap, vA), texture2D(uMap, vB), vM); float al = clamp((c.a - 0.45) / max(fwidth(c.a), 0.08) + 0.5, 0.0, 1.0); if (al < 0.06) discard;
        vec3 k = c.rgb / max(c.a, 0.35); k = mix(vec3(dot(k, vec3(0.3, 0.59, 0.11))), k, 0.8); gl_FragColor = vec4(k * vL * mix(0.35, 1.0, smoothstep(0.02, 0.45, vY)), al); }` }));
  crowd.frustumCulled = false; G.add(crowd);

  // Supporters' flags, mostly the batting side's. They come up when the crowd does.
  const FN = 150, fg = new THREE.PlaneGeometry(1.35, 0.85, 10, 1).translate(0.68, 0, 0), flags = new THREE.InstancedBufferGeometry(); flags.index = fg.index; flags.setAttribute('position', fg.attributes.position); flags.setAttribute('uv', fg.attributes.uv);
  const fo = new Float32Array(FN * 4), fc = new Float32Array(FN); for (let i = 0; i < FN; i++) { fo.set([...seats[seats.length - 1 - i], Math.random()], i * 4); fc[i] = Math.random() < 0.75 ? 0 : 1; } flags.setAttribute('off', new THREE.InstancedBufferAttribute(fo, 4)); flags.setAttribute('team', new THREE.InstancedBufferAttribute(fc, 1)); flags.instanceCount = FN;
  const flagMesh = new THREE.Mesh(flags, new THREE.ShaderMaterial({ uniforms: cu, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 off; attribute float team; uniform float uT, uE; varying vec2 v; varying float vT, vS;
      void main(){ float up = smoothstep(0.0, 0.25, uE * 1.6 - off.w); vec3 f = normalize(vec3(-off.x, 0.0, -off.z)), s = vec3(f.z, 0.0, -f.x); float a = sin(uT * (2.2 + off.w * 1.5) + off.w * 60.0) * 0.55, w = position.x * 4.5 - uT * 9.0 + off.w * 30.0;
        vec2 q = vec2(position.x, position.y + 0.55 + sin(w) * 0.07 * position.x); q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q * up; vec3 p = off.xyz + vec3(0.0, 1.75 + q.y, 0.0) + s * q.x + f * (0.35 + cos(w) * 0.1 * position.x);
        v = uv; vT = team; vS = 0.6 + 0.3 * cos(w); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying vec2 v; varying float vT, vS; void main(){ vec3 a = vT < 0.5 ? vec3(0.02, 0.07, 0.25) : vec3(0.22, 0.015, 0.03), b = vT < 0.5 ? vec3(0.75, 0.42, 0.06) : vec3(0.7, 0.7, 0.68); gl_FragColor = vec4(mix(a, b, step(0.38, v.y) * step(v.y, 0.62)) * vS, 1.0); }` })); flagMesh.frustumCulled = false; G.add(flagMesh);

  const wickets = { striker: makeWicket(STUMPS_Z, '#d8a52c'), bowler: makeWicket(-STUMPS_Z, '#d8a52c') }; G.add(wickets.striker.group, wickets.bowler.group);

  // Lights: one from each tower. The first two cast shadows, giving the crossed shadows of a night match.
  scene.add(new THREE.HemisphereLight('#c3d3f2', '#33491f', 0.55));
  const lights = towers.map((t, i) => { const l = new THREE.DirectionalLight('#f3f6ff', [1.5, 1.15, 1.0, 1.25][i]); l.position.copy(t); l.userData.dir = t.clone().normalize(); if (i === 0 || i === 3) { l.castShadow = true; const s = l.shadow; s.mapSize.setScalar(high ? CONFIG.presentation.shadowMap.high : CONFIG.presentation.shadowMap.low); s.camera.near = 10; s.camera.far = 260; s.bias = -0.0004; s.normalBias = 0.025; s.radius = 3; } scene.add(l, l.target); return l; });
  scene.userData.lights = lights; scene.fog = new THREE.Fog('#0b1018', 110, 420);

  let e = 0.1, target = 0.1;
  const api: Stadium = {
    group: G, wickets, people: [crowd, flagMesh],
    setExcitement(v) { target = v; },
    update(dt) { cu.uT.value += dt; e += (target - e) * Math.min(1, dt * (target > e ? 3 : 0.6)); cu.uE.value = e; ledMap.offset.x = Math.floor(cu.uT.value / 9) * 0.125; ribbonMap.offset.x -= dt * 0.012; },
    screen(draw) { draw(sc.getContext('2d')!, sc.width, sc.height); st.needsUpdate = true; },
    setQuality(h) { sheetFor(h); cg.instanceCount = h ? maxN : Math.min(maxN, CONFIG.presentation.crowd.low); lights[3].castShadow = h; for (const l of lights) if (l.castShadow) { l.shadow.mapSize.setScalar(h ? CONFIG.presentation.shadowMap.high : CONFIG.presentation.shadowMap.low); l.shadow.map?.dispose(); l.shadow.map = null; } },
  };
  api.setQuality(high); return api;
}

/** Keeps the shadow frustum tight around the action. */
export function focusShadows(scene: THREE.Scene, at: THREE.Vector3, radius: number) {
  for (const l of scene.userData.lights as THREE.DirectionalLight[]) {
    if (!l.castShadow) continue; const c = l.shadow.camera;
    l.target.position.set(at.x, 0, at.z); l.position.copy(l.target.position).addScaledVector(l.userData.dir as THREE.Vector3, 120);
    if (Math.abs(c.right - radius) > radius * 0.15) { c.left = -radius; c.right = radius; c.top = radius; c.bottom = -radius; c.updateProjectionMatrix(); }
  }
}
