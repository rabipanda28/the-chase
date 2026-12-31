import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Cricket equipment, modelled in metres. Head and leg gear is authored in the character's bind-pose space. */
const std = (color: THREE.ColorRepresentation, roughness = 0.6, metalness = 0, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
const strip = (g: THREE.BufferGeometry) => { const x = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(x.attributes)) if (!['position', 'normal', 'uv'].includes(k)) x.deleteAttribute(k); return x; };
const merge = (a: THREE.BufferGeometry[]) => mergeGeometries(a.map(strip));

function woodTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d')!;
  g.fillStyle = '#d9bd8c'; g.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(${140 + Math.random() * 40},${95 + Math.random() * 30},50,${0.12 + Math.random() * 0.2})`; g.lineWidth = 0.6 + Math.random() * 1.6; const x = i * 5 + Math.random() * 3; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 3, 170, x - 3, 340, x + 2, 512); g.stroke(); }
  g.fillStyle = 'rgba(120,30,30,.16)'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(30 + Math.random() * 68, 250 + Math.random() * 190, 5 + Math.random() * 5, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function stickerTexture(accent: string): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d')!;
  g.clearRect(0, 0, 128, 256); g.fillStyle = accent; g.beginPath(); g.moveTo(14, 10); g.lineTo(114, 10); g.lineTo(114, 150); g.lineTo(64, 236); g.lineTo(14, 150); g.fill();
  g.fillStyle = '#fff'; g.font = '700 34px sans-serif'; g.textAlign = 'center'; g.save(); g.translate(64, 96); g.rotate(-Math.PI / 2); g.fillText('AXIOM', 0, 12); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

let batGeo: THREE.BufferGeometry | null = null, wood: THREE.Texture | null = null;
/** Handle top at the origin, blade down -Y, face +Z. 0.86 m long. */
export function makeBat(accent: string): THREE.Group {
  if (!batGeo) {
    const top = -0.3, len = 0.56, w = 0.054, rows = 28, cols = 14, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let r = 0; r <= rows; r++) {
      const s = r / rows, y = top - s * len, sh = Math.min(1, s / 0.09), ww = w * (0.42 + 0.58 * Math.sqrt(sh)) * (s > 0.96 ? 1 - (s - 0.96) * 3 : 1);
      const spine = 0.014 + 0.036 * Math.sin(Math.PI * Math.min(1, Math.max(0, (s - 0.05) / 1.1))) * (s > 0.93 ? 0.8 : 1), edge = 0.013 + 0.014 * Math.sin(Math.PI * Math.min(1, s * 0.95));
      for (let c = 0; c < cols; c++) {
        const a = c / cols;
        let x: number, z: number;
        if (a < 0.5) { const u = a / 0.5; x = -ww + 2 * ww * u; z = 0.012 - 0.004 * Math.pow(Math.abs(2 * u - 1), 3) ; }
        else { const u = (a - 0.5) / 0.5, k = 1 - Math.abs(2 * u - 1); x = ww - 2 * ww * u; z = -edge * 0.7 - (spine - edge * 0.5) * Math.pow(k, 0.8); }
        pos.push(x, y, z); uv.push(0.5 + x / (2 * w), 1 - s);
      }
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = r * cols + c, b = r * cols + ((c + 1) % cols), d = a + cols, f = b + cols; idx.push(a, d, b, b, d, f); }
    const base = rows * cols; for (let c = 1; c < cols - 1; c++) idx.push(base, base + c + 1, base + c);
    batGeo = new THREE.BufferGeometry(); batGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); batGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); batGeo.setIndex(idx); batGeo.computeVertexNormals();
    wood = woodTexture();
  }
  const g = new THREE.Group();
  const blade = new THREE.Mesh(batGeo, std('#ffffff', 0.5, 0, { map: wood!, side: THREE.DoubleSide }));
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0155, 0.31, 12, 24).translate(0, -0.155, -0.004), std(accent, 0.85));
  const p = handle.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.05 * Math.sin(p.getY(i) * 420); p.setX(i, p.getX(i) * k); }
  const sticker = new THREE.Mesh(new THREE.PlaneGeometry(0.082, 0.2).translate(0, -0.44, 0.0125), new THREE.MeshStandardMaterial({ map: stickerTexture(accent), transparent: true, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2 }));
  const back = sticker.clone(); back.geometry = new THREE.PlaneGeometry(0.03, 0.2).rotateY(Math.PI).translate(0, -0.43, -0.054);
  g.add(blade, handle, sticker); void back;
  g.traverse((o) => { o.castShadow = true; }); sticker.castShadow = false;
  return g;
}

export function makeCap(color: string, trim: string): THREE.Object3D {
  const crown = new THREE.SphereGeometry(0.111, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.47);
  const p = crown.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); p.setXYZ(i, p.getX(i) * 0.96, y * (0.98 + (z > 0 ? 0.1 : 0)), z * 1.17); }
  crown.computeVertexNormals(); crown.rotateX(-0.12).translate(0, 1.712, 0.022);
  const peak = new THREE.CylinderGeometry(0.103, 0.103, 0.005, 26, 1, false, -Math.PI * 0.42, Math.PI * 0.84);
  const q = peak.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i); q.setXYZ(i, x * 0.92, q.getY(i) - x * x * 2.2 - Math.max(0, z) * 0.22, Math.max(0, z) * 1.02); }
  peak.computeVertexNormals(); peak.translate(0, 1.744, 0.112);
  const g = new THREE.Group(), cloth = std(color, 0.88);
  g.add(new THREE.Mesh(merge([crown, peak]), Object.assign(cloth, { side: THREE.DoubleSide })), new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6).translate(0, 1.836, 0.022), std(trim, 0.8)));
  const badge = new THREE.Mesh(new THREE.SphereGeometry(0.019, 14, 8).scale(1, 1, 0.25).rotateX(-0.42).translate(0, 1.787, 0.14), std(trim, 0.6)); g.add(badge);
  g.children[0].castShadow = true;
  return g;
}
/** Skin under an open collar, where heads and bodies from different source models meet. */
export function makeNeck(skin: number[], part: 'chest' | 'neck'): THREE.Object3D {
  // The wide base belongs to the chest and only the column turns with the head, or the base would swing out through the shirt.
  const pts = (part === 'chest' ? [[0.001, 1.36], [0.11, 1.38], [0.116, 1.425], [0.098, 1.452], [0.066, 1.478], [0.03, 1.49]] : [[0.02, 1.43], [0.056, 1.445], [0.06, 1.482], [0.054, 1.54]]).map(([x, y]) => new THREE.Vector2(x, y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 24).scale(1.04, 1, 0.78).translate(0, 0, -0.026), std('#ffffff', 0.6)); (m.material as THREE.MeshStandardMaterial).color.setRGB(skin[0] * 0.92, skin[1] * 0.9, skin[2] * 0.9); return m;
}
export function makeHat(color: string): THREE.Object3D {
  const pts = [[0, 0.1], [0.06, 0.099], [0.09, 0.085], [0.103, 0.03], [0.106, 0], [0.15, -0.012], [0.182, -0.03], [0.182, -0.034], [0.15, -0.018], [0.1, -0.006]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, 30).scale(1, 1, 1.2).translate(0, 1.752, 0.03); const m = new THREE.Mesh(g, std(color, 0.9, 0, { side: THREE.DoubleSide })); m.castShadow = true; return m;
}
export function makeHelmet(color: string, trim: string): THREE.Object3D {
  const g = new THREE.Group();
  const shell = new THREE.SphereGeometry(0.128, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.66), p = shell.attributes.position, idx = shell.index!, keep: number[] = [];
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 0.95, p.getY(i) * 0.98, p.getZ(i) * 1.13);
  const inFace = (i: number) => p.getZ(i) > 0.03 && p.getY(i) < 0.018;
  for (let i = 0; i < idx.count; i += 3) { const t = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)]; if (!t.some(inFace)) keep.push(...t); }
  shell.setIndex(keep); shell.computeVertexNormals(); shell.translate(0, 1.718, 0.024);
  const peak = new THREE.CylinderGeometry(0.115, 0.115, 0.006, 26, 1, false, -Math.PI * 0.4, Math.PI * 0.8);
  const q = peak.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i); q.setXYZ(i, x, q.getY(i) - x * x * 1.8 - Math.max(0, z) * 0.12, Math.max(0, z) * 0.75); }
  peak.computeVertexNormals(); peak.translate(0, 1.748, 0.128);
  const paint = std(color, 0.38, 0.05, { side: THREE.DoubleSide }); g.add(new THREE.Mesh(merge([shell, peak]), paint));
  const bars: THREE.BufferGeometry[] = [];
  for (const [y, r] of [[1.688, 0.137], [1.664, 0.139], [1.64, 0.138], [1.616, 0.134], [1.592, 0.127]]) { const t = new THREE.TorusGeometry(r, 0.0024, 6, 26, Math.PI * 0.94).rotateX(Math.PI / 2).rotateY(Math.PI * 1.03 - Math.PI).scale(0.9, 1, 1.02); t.rotateY(0); t.translate(0, y, 0.044); bars.push(t); }
  for (const x of [-0.045, 0, 0.045]) bars.push(new THREE.CylinderGeometry(0.0022, 0.0022, 0.1, 6).translate(x, 1.64, 0.044 + Math.sqrt(0.0185 - x * x) * 1.015));
  const cage = new THREE.Mesh(merge(bars), std('#9aa0a6', 0.35, 0.85)); g.add(cage);
  const cage2 = cage.geometry; cage2.computeBoundingBox(); if (cage2.boundingBox!.max.z < 0.05) cage2.scale(1, 1, -1);
  g.add(new THREE.Mesh(new THREE.CircleGeometry(0.017, 18).rotateX(-0.3).translate(0, 1.79, 0.156), std(trim, 0.5)));
  g.children[0].castShadow = true; return g;
}

/** Pad for one leg, in bind space. side: +1 left, -1 right. */
export function makePad(side: 1 | -1, color: string, keeper = false): THREE.Object3D {
  const g = new THREE.Group(), white = std(color, 0.75), strap = std('#c9c6bd', 0.9), cx = 0.113 * side, h0 = 0.06, h1 = keeper ? 0.55 : 0.64, parts: THREE.BufferGeometry[] = [];
  const rolls = keeper ? 5 : 7;
  for (let i = 0; i < rolls; i++) {
    const a = ((i / (rolls - 1)) - 0.5) * Math.PI * 0.98, r = 0.088, H = h1 - h0 - Math.abs(Math.sin(a)) * 0.08;
    const b = new THREE.CapsuleGeometry(0.0195, H - 0.03, 4, 8).scale(1.05, 1, 1.05); b.translate(cx + Math.sin(a) * r, h0 + H / 2 + (Math.abs(Math.sin(a)) * 0.03), -0.012 + Math.cos(a) * r * 1.05); parts.push(b);
  }
  const shell = new THREE.CylinderGeometry(0.09, 0.086, h1 - h0 - 0.05, 20, 6, true, -Math.PI * 0.5, Math.PI).translate(cx, (h0 + h1) / 2, -0.012); parts.push(shell);
  const knee = new THREE.CapsuleGeometry(0.026, 0.085, 4, 10).rotateZ(Math.PI / 2);
  for (const y of [0.45, 0.497, 0.544]) parts.push(knee.clone().scale(1, 0.95, 0.75).translate(cx, y, 0.09));
  parts.push(new THREE.SphereGeometry(0.055, 14, 10).scale(0.95, 0.5, 1.1).translate(cx, 0.082, 0.062));
  white.side = THREE.DoubleSide; const m = new THREE.Mesh(merge(parts), white); m.castShadow = true; g.add(m);
  const st: THREE.BufferGeometry[] = []; for (const y of [0.17, 0.3, 0.43]) st.push(new THREE.CylinderGeometry(0.088, 0.087, 0.026, 18, 1, true, Math.PI * 0.45, Math.PI * 1.1).translate(cx, y, -0.014)); strap.side = THREE.DoubleSide;
  g.add(new THREE.Mesh(merge(st), strap)); return g;
}

/** Rounded padding around one bone segment, from a to b in bind space. */
export function segmentPad(a: THREE.Vector3, b: THREE.Vector3, r: number, off: THREE.Vector3): THREE.BufferGeometry {
  const d = b.clone().sub(a), len = d.length(), g = new THREE.CapsuleGeometry(r, len * 0.8, 3, 8);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); const m = a.clone().add(b).multiplyScalar(0.5).add(off); return g.translate(m.x, m.y, m.z);
}
export const gloveMaterial = (c: string) => std(c, 0.8);

export function makeBall(): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d')!;
  g.fillStyle = '#f1efe8'; g.fillRect(0, 0, 256, 128); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(120,110,90,${Math.random() * 0.12})`; g.fillRect(Math.random() * 256, Math.random() * 128, 2 + Math.random() * 5, 1 + Math.random() * 2); }
  g.strokeStyle = '#7c8a6d'; g.lineWidth = 1.4; for (const y of [59, 62, 66, 69]) { g.setLineDash([3, 2]); g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.0362, 24, 16), new THREE.MeshStandardMaterial({ map: t, roughness: 0.42, emissive: '#ffffff', emissiveIntensity: 0.08 })); m.castShadow = true; return m;
}

export interface Wicket { group: THREE.Group; stumps: THREE.Object3D[]; bails: THREE.Object3D[]; reset(): void }
/** Stumps with LED bails that light up when broken, as in televised one-day cricket. */
export function makeWicket(z: number, accent: string): Wicket {
  const group = new THREE.Group(); group.position.z = z; const stumps: THREE.Object3D[] = [], bails: THREE.Object3D[] = [];
  for (const x of [-0.0953, 0, 0.0953]) {
    const s = new THREE.Group(); s.position.set(x, 0, 0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0185, 0.711, 14).translate(0, 0.3555, 0), std(accent, 0.45)); m.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0192, 0.0192, 0.16, 14).translate(0, 0.42, 0), std('#f4f1e8', 0.5)); s.add(m, band); group.add(s); stumps.push(s);
  }
  for (const x of [-0.0477, 0.0477]) { const b = new THREE.Mesh(new RoundedBoxGeometry(0.108, 0.014, 0.014, 2, 0.004), std('#d8c7a0', 0.4, 0, { emissive: '#ff2a12', emissiveIntensity: 0 })); b.position.set(x, 0.717, 0); b.castShadow = true; group.add(b); bails.push(b); }
  const reset = () => { stumps.forEach((s, i) => { s.position.set([-0.0953, 0, 0.0953][i], 0, 0); s.rotation.set(0, 0, 0); }); bails.forEach((b, i) => { b.position.set([-0.0477, 0.0477][i], 0.717, 0); b.rotation.set(0, 0, 0); ((b as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = 0; }); };
  return { group, stumps, bails, reset };
}
