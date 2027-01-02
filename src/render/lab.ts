/** Developer page: lays out poses as a contact sheet so animation can be checked by eye. Open /lab.html?set=shots */
import * as THREE from 'three';
import { HALCYON, UMBRAL } from '../engine/players';
import { Actor } from './actor';
import { loadCharacters } from './assets';
import * as P from './poses';
import type { Action } from './rig';
import { CONTACT_T, SHOT_ANIMS } from './poses';

const q = new URLSearchParams(location.search), set = q.get('set') ?? 'shots', W = Number(q.get('w') ?? 1500), H = Number(q.get('h') ?? 1000);
const r = new THREE.WebGLRenderer({ alpha: true, premultipliedAlpha: false, canvas: document.getElementById('c') as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; r.setScissorTest(true);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#6d8a6a'); scene.add(new THREE.HemisphereLight('#dfe8ff', '#4a5a3a', 1.6)); const sun = new THREE.DirectionalLight('#fff', 2.6); sun.position.set(-3, 5, -4); scene.add(sun);
const grid = new THREE.GridHelper(8, 16, '#fff', '#8aa'); scene.add(grid);
const a = await loadCharacters(() => {});
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
const cells: { actor: Actor; t: number; act?: Action; clip?: string; cam?: number[]; ball?: THREE.Vector3; label: string }[] = [];
const bat = () => new Actor(a, HALCYON.players[3], HALCYON.colours, 'batter', 'NOVEX'), fld = (i: number) => new Actor(a, UMBRAL.players[i], UMBRAL.colours, 'fielder', 'KORVA');
if (set === 'shots') {
  const b = bat(); const only = q.get('only')?.split(',');
  for (const [k, s] of Object.entries(SHOT_ANIMS)) { if (only && !only.includes(k)) continue; const y = k === 'pull' ? 1.15 : k === 'hook' ? 1.55 : k === 'squareCut' ? 0.95 : k === 'lateCut' ? 0.75 : k === 'backFootDefence' || k === 'backFootDrive' ? 0.85 : k.includes('weep') ? 0.35 : k === 'ramp' ? 0.5 : 0.35; const x = k === 'squareCut' ? 0.55 : k === 'lateCut' || k === 'coverDrive' ? 0.35 : k === 'backFootDrive' ? 0.12 : 0;
    for (const t of [0.3, 0.5, 0.62, 0.8, 1.1]) cells.push({ actor: b, act: s.act, t, ball: new THREE.Vector3(-x, y, s.z), label: k, cam: [-3.2, 1.7, 3.9] }); }
} else if (set === 'action') { // The bowling action in even steps: from the side, then from behind as the game shows it. And the arm's path in numbers.
  const f = fld(Number(q.get('who') ?? 7)), act = { pace: P.BOWL_PACE, spin: P.BOWL_SPIN, off: P.BOWL_OFF, leg: P.BOWL_LEG, sling: P.BOWL_SLING, skid: P.BOWL_SKID }[q.get('kind') ?? 'pace']!;
  for (const c of [[-3.6, 1.3, -0.5, 1.15], [1.3, 2.4, -5.6, 1.1]]) for (let i = 0; i < 16; i++) cells.push({ actor: f, act, t: Number(q.get('from') ?? 0.06) + i * Number(q.get('step') ?? 0.055), label: 'action', cam: c });
} else if (set === 'shoulder') { // The bowling shoulder close to, all the way round.
  const f = fld(Number(q.get('who') ?? 7)), act = { pace: P.BOWL_PACE, spin: P.BOWL_SPIN, sling: P.BOWL_SLING }[q.get('kind') ?? 'pace']!;
  for (const c of [[-1.5, 1.5, 0.2], [-0.5, 1.9, -1.5]]) for (const t of [0.225, 0.335, 0.39, 0.445, 0.5, 0.555, 0.62, 0.72, 0.8, 0.885]) cells.push({ actor: f, act, t, label: '', cam: c });
} else if (set === 'poster') { // Cut-outs for the front page, in evening light: ?set=poster&pose=drive&cam=x,y,z,height
  scene.background = null; grid.visible = false; r.setClearColor(0, 0); scene.children.filter((o) => (o as THREE.Light).isLight).forEach((o) => scene.remove(o));
  const lamp = (c: string, n: number, x: number, y: number, z: number) => { const l = new THREE.DirectionalLight(c, n); l.position.set(x, y, z); scene.add(l); };
  scene.add(new THREE.HemisphereLight('#ff9fb8', '#4a1f6b', 1.5)); lamp('#ffb060', 15, -4, 1.6, -2.6); lamp('#ff4a98', 13, 4, 1.4, -2.8); lamp('#ffe2c4', 2.3, 1.5, 3, 5);
  const pose = q.get('pose') ?? 'drive', t = Number(q.get('t') ?? 1), cm = (q.get('cam') ?? '-1,1,4,1').split(',').map(Number), who = Number(q.get('who') ?? (pose.startsWith('b-') ? 7 : 3)), pl = pose.startsWith('b-') ? new Actor(a, UMBRAL.players[who], UMBRAL.colours, 'fielder', 'KORVA') : new Actor(a, HALCYON.players[who], HALCYON.colours, 'batter', 'NOVEX');
  const k = pose.replace('b-', ''), acts: Record<string, Action> = { sling: P.BOWL_SLING, pace: P.BOWL_PACE, appeal: P.APPEAL, guard: P.GUARD }; cam.fov = Number(q.get('fov') ?? 30);
  cells.push(k.startsWith('clip-') ? { actor: pl, clip: k.slice(5), t, label: '', cam: cm } : { actor: pl, act: acts[k] ?? SHOT_ANIMS[k as keyof typeof SHOT_ANIMS].act, t, label: '', cam: cm });
} else if (set === 'bowl') { const f = fld(7); for (const act of [P.BOWL_PACE, P.BOWL_SPIN]) for (const t of [0, 0.24, 0.44, 0.54, 0.62, 0.78, 1.05, 1.35]) cells.push({ actor: f, act, t, label: 'bowl', cam: [4, 1.6, 3.2] }); }
else if (set === 'field') { const f = fld(4), k = new Actor(a, UMBRAL.players[3], UMBRAL.colours, 'keeper', 'KORVA'), u = new Actor(a, { name: 'Umpire', number: 0, look: { head: 'Male_Adult_14', sleeves: 'long', height: 1, build: 1 } }, { shirt: '#26324a', trim: '#ddd', trousers: '#1a1c22', accent: '#fff' }, 'umpire', '');
  for (const [act, t] of [[P.READY, 0], [P.PICKUP, 0.2], [P.PICKUP, 0.5], [P.THROW, 0], [P.THROW, 0.25], [P.THROW, 0.45], [P.CATCH, 0.4], [P.CATCH_LOW, 0.4], [P.APPEAL, 0.5]] as const) cells.push({ actor: f, act, t, label: '' });
  cells.push({ actor: k, act: P.KEEPER_READY, t: 0, label: '' }, { actor: k, act: P.KEEPER_TAKE(-0.3, 0.8), t: 0.3, label: '' });
  for (const act of [P.UMP_READY, P.UMP_OUT, P.UMP_SIX, P.UMP_FOUR, P.UMP_WIDE]) cells.push({ actor: u, act, t: 1.2, label: '' }); }
else if (set === 'grips') { const { plan } = await import('./plan'); (window as unknown as { grips: unknown }).grips = plan(a, q.get('only')?.split(',')); cells.push({ actor: bat(), act: P.GUARD, t: 0, label: '' }); }
else if (set === 'stretch') { const f = fld(4); for (const [act, ts] of [[P.DIVE_STOP(), [0, 0.15, 0.3, 0.5]], [P.SLIDE_STOP, [0, 0.12, 0.24, 0.45]], [P.GET_UP, [0, 0.12, 0.24, 0.6]]] as const) for (const t of ts) cells.push({ actor: f, act, t, label: '', cam: [4.2, 1.3, 1.6, 0.5] }); }
else if (set === 'pads') { const b = bat(), k = new Actor(a, UMBRAL.players[3], UMBRAL.colours, 'keeper', 'KORVA'); for (const c of [[1.5, 1.0, 1.7, 0.5], [2.3, 0.75, 0.15, 0.5], [-1.5, 1.0, 1.7, 0.5]]) {
  cells.push({ actor: b, act: P.GUARD, t: 0, label: '', cam: c }, { actor: b, clip: 'idle1', t: 0.2, label: '', cam: c }, { actor: b, clip: 'sprint', t: 0.2, label: '', cam: c }, { actor: b, act: P.DIVE, t: 0.7, label: '', cam: c });
  for (const n of ['coverDrive', 'sweep', 'slogSweep', 'reverseSweep'] as const) cells.push({ actor: b, act: SHOT_ANIMS[n].act, t: CONTACT_T, label: '', cam: c }); cells.push({ actor: k, act: P.KEEPER_READY, t: 0, label: '', cam: c }); } }
else if (set === 'crowd') {
  scene.background = null; grid.visible = false; r.setClearColor(0, 0); sun.position.set(1, 6, 4);
  const cols2 = ['#23406e', '#8c2230', '#e8e4da', '#2c2f36', '#c79a3a', '#4c6b52', '#8892a0', '#b4573a', '#dcdcdc', '#1c2430', '#6b3f5c', '#3f7f8c', '#d8c9a8', '#123a6b', '#7c1424', '#555b52'];
  const heads = Object.keys(a.heads), sit: Action = { dur: 1, keys: [{ t: 0, p: { hip: [0, 0.5, -0.1], hr: [0, -4, 0], ch: [0, 10, 0], hd: [0, 4], lf: [0.16, 0, 0.42, 8, 0], rf: [-0.16, 0, 0.42, -8, 0], lh: [0.12, 0.62, 0.34], rh: [-0.12, 0.62, 0.34], le: [0.9, -0.2, -0.3], re: [-0.9, -0.2, -0.3] } }] };
  const clap: Action = { dur: 1, keys: [{ t: 0, p: { ...sit.keys[0].p, lh: [0.05, 1.0, 0.36], rh: [-0.05, 1.0, 0.36], curl: [0, 0] } }] }, up: Action = { dur: 1, keys: [{ t: 0, p: { hip: [0, 0.88, 0], ch: [0, -6, 0], hd: [0, -8], lh: [0.36, 1.9, 0.2], rh: [-0.36, 1.86, 0.24], le: [1, 0, 0], re: [-1, 0, 0], curl: [0.8, 0.8] } }] };
  const people = cols2.map((c, i) => new Actor(a, { name: 'x', number: 0, look: { head: heads[(i * 7) % heads.length], sleeves: i % 3 ? 'short' : 'long', height: 0.95 + (i % 4) * 0.03, build: 1 } }, { shirt: c, trim: c, trousers: i % 2 ? '#1d2230' : '#4a4a48', accent: '#fff' }, 'crowd', ''));
  for (const [row, act] of [sit, clap, up].entries()) for (const p of people) cells.push({ actor: p, act, t: 0, label: '', cam: [row === 1 ? 0.5 : -0.4, 1.7, 5, row === 2 ? 1.0 : 0.62] });
  people.forEach((p, i) => cells.push({ actor: p, clip: i % 2 ? 'cheer1' : 'cheer3', t: 1.5 + i * 0.35, label: '', cam: [0.3, 1.7, 5, 1.0] }));
  cam.fov = 25;
} else if (set === 'faces') { for (const s of [HALCYON, UMBRAL]) s.players.forEach((p, i) => cells.push({ actor: new Actor(a, p, s.colours, s === HALCYON && i % 2 ? 'batter' : 'fielder', 'X'), clip: 'idle1', t: 1, label: '', cam: [0.35, 1.75, 0.95, 1.68] })); }
else { const f = fld(7), b = bat(); for (const c of ['sprint', 'run', 'walk', 'idle1', 'look', 'cheer1', 'cheer2', 'cheer3', 'clap', 'sad']) { cells.push({ actor: f, clip: c, t: 0.3, label: c }, { actor: f, clip: c, t: 1.9, label: c }); } cells.push({ actor: b, clip: 'sprint', t: 0.2, label: '' }, { actor: b, clip: 'idle1', t: 0.2, label: '' }, { actor: b, act: P.GUARD, t: 0, label: '' }, { actor: f, act: { dur: 1, keys: [{ t: 0, p: {} }] }, t: 0, label: 'neutral' }); }
const cols = Number(q.get('cols') ?? 5), rows = Math.ceil(cells.length / cols), cw = W / cols, ch = H / rows, ball = new THREE.Mesh(new THREE.SphereGeometry(0.036), new THREE.MeshBasicMaterial({ color: 'red' })); scene.add(ball);
await new Promise((x) => setTimeout(x, 300));
cells.forEach((c, i) => {
  scene.add(c.actor.group);
  c.actor.contact = c.ball ? { at: c.ball, t: CONTACT_T, width: 0.09 } : null; ball.visible = !!c.ball; if (c.ball) ball.position.copy(c.ball);
  if (c.act) c.actor.act(c.act, 0, c.t); else c.actor.play({ clip: c.clip!, speed: 1, loop: true }, 0, c.t); c.actor.update(0);
  if (set === 'action' && i < 16) { const J = (n: string) => c.actor.jointWorld(n, new THREE.Vector3()), sh = J('R UpperArm'), el = J('R Forearm').sub(sh), h = J('R Hand').sub(sh); console.log(`arm ${c.t.toFixed(3)} round ${((Math.atan2(h.z, h.y) * 180) / Math.PI + 360).toFixed(0)} out ${(-h.x).toFixed(2)} up ${h.y.toFixed(2)} fwd ${h.z.toFixed(2)} elbow ${(180 - (el.angleTo(h.clone().sub(el)) * 180) / Math.PI).toFixed(0)} | trunk: ${(() => { const n = J('Neck').sub(J('Pelvis')), sl = J('L UpperArm').sub(J('R UpperArm')), d = 180 / Math.PI; return `${(Math.atan2(n.x, n.y) * d).toFixed(0)} left, ${(Math.atan2(n.z, n.y) * d).toFixed(0)} forward, shoulders ${(Math.atan2(-sl.y, Math.hypot(sl.x, sl.z)) * d).toFixed(0)}`; })()}`); }
  if (set === 'pads') { const lows: number[] = [], v = new THREE.Vector3(); c.actor.group.updateMatrixWorld(true); for (const n of ['L Calf', 'R Calf']) { let low = 9; (c.actor as unknown as { rig: { bone(n: string): THREE.Object3D } }).rig.bone(n).children.filter((o) => !(o as THREE.Bone).isBone).forEach((o) => o.traverse((m) => { const g = (m as THREE.Mesh).geometry; if (g) for (let j = 0; j < g.attributes.position.count; j++) low = Math.min(low, v.fromBufferAttribute(g.attributes.position, j).applyMatrix4(m.matrixWorld).y); })); lows.push(low); } console.log(`lowest point of each pad, cell ${i}: ${lows.map((x) => x.toFixed(3)).join(' ')}`); }
  const k = c.cam ?? [2.6, 1.6, 3.6]; if (set === 'shoulder') { const j = c.actor.jointWorld('R UpperArm', new THREE.Vector3()); cam.position.set(j.x + k[0], k[1], j.z + k[2]); cam.lookAt(j.x + 0.1, j.y, j.z); } else { const on = set === 'action' ? c.actor.jointWorld('Pelvis', new THREE.Vector3()).z : 0; cam.position.set(k[0], k[1], k[2] + on); cam.lookAt(0, k[3] ?? 0.95, k[3] ? on : 0.2); if (set === 'poster') { const j = c.actor.jointWorld('Pelvis', new THREE.Vector3()); cam.position.add(j.setY(0)); cam.lookAt(j.x, k[3], j.z); } } cam.aspect = cw / ch; cam.updateProjectionMatrix();
  const x = (i % cols) * cw, y = H - (Math.floor(i / cols) + 1) * ch; r.setViewport(x, y, cw, ch); r.setScissor(x, y, set === 'crowd' ? cw : cw - 1, set === 'crowd' ? ch : ch - 1); r.render(scene, cam); scene.remove(c.actor.group);
});
document.title = 'ready';
