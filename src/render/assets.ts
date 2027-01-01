import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ClipBank, ClipInfo } from './rig';

/**
 * The one replaceable asset layer for people.
 * To swap in better characters, provide the same four things and nothing else has to change:
 *   characters.glb   one skeleton, meshes named body_short, body_long, head_<id>, hair_<id>
 *   characters.json  bone list, clip index, skin tones
 *   clips.bin        baked mocap, see tools/build_characters.py
 *   tex/*.webp       colour, normal and kit mask maps
 */
export interface CharacterAssets extends ClipBank {
  scene: THREE.Object3D;
  heads: Record<string, { skin: number[]; hair: boolean }>;
  bodies: Record<string, { skin: number[] }>;
  tex(name: string, srgb?: boolean): THREE.Texture;
}

const BASE = `${import.meta.env.BASE_URL}assets/`;

/** A picture that is asked for twice more if it does not arrive, and then taken from the copy packed as a script. */
export function picture(url: string, manager?: THREE.LoadingManager): THREE.Texture {
  const put = (i: HTMLImageElement) => { t.image = i; t.needsUpdate = true; };
  const packed = async () => { try { new THREE.ImageLoader().load(`data:image/webp;base64,${(await import('virtual:pictures')).default[url.split('/').pop()!]}`, put); } catch { /* it stays plain */ } };
  const again = (n: number) => () => { if (n < 3) setTimeout(() => new THREE.ImageLoader().load(url, put, undefined, again(n + 1)), 800 * n); else void packed(); };
  const t = new THREE.TextureLoader(manager).load(url, undefined, undefined, again(1)); return t;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Fetches a file, trying again if the connection drops. If it never comes, the copy packed as a script is used: some shared pages and in-app browsers let a page's scripts through but not its other files. */
async function get(name: 'characters.glb' | 'characters.json' | 'clips.bin'): Promise<ArrayBuffer> {
  let why = '';
  for (let i = 0; i < 3; i++) {
    if (i) await wait(700 * i);
    try { const r = await fetch(BASE + name); if (r.ok) return await r.arrayBuffer(); why = String(r.status); if (r.status < 500) break; } catch (e) { why = (e as Error).message; }
  }
  try { const s = atob((await import('virtual:people')).default[name]), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b.buffer; }
  catch { throw new Error(`${name}: ${why}`); }
}

export async function loadCharacters(onProgress: (p: number) => void): Promise<CharacterAssets> {
  const manager = new THREE.LoadingManager(); manager.onProgress = (_u, a, b) => onProgress(a / Math.max(b, 45));
  const [glb, json, bin] = await Promise.all([get('characters.glb'), get('characters.json'), get('clips.bin')]);
  const gltf = await new GLTFLoader(manager).parseAsync(glb, BASE), meta = JSON.parse(new TextDecoder().decode(json)) as { bones: string[]; clips: Record<string, ClipInfo>; heads: CharacterAssets['heads']; bodies: CharacterAssets['bodies'] };
  const cache = new Map<string, THREE.Texture>();
  const tex = (name: string, srgb = false) => {
    let t = cache.get(name);
    if (!t) { t = picture(`${BASE}tex/${name}.webp`, manager); t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; cache.set(name, t); }
    return t;
  };
  const names: [string, boolean][] = [];
  for (const b of Object.keys(meta.bodies)) names.push([`body_${b}`, true], [`body_${b}_mask`, false], [`body_${b}_n`, false]);
  for (const [h, i] of Object.entries(meta.heads)) { names.push([`head_${h}`, true], [`head_${h}_n`, false]); if (i.hair) names.push([`hair_${h}`, true]); }
  names.forEach(([n, s]) => tex(n, s));
  await new Promise<void>((res) => { manager.onLoad = res; setTimeout(res, 30000); });
  return { ...meta, data: new Int16Array(bin), scene: gltf.scene, tex };
}
