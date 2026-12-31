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

export async function loadCharacters(onProgress: (p: number) => void): Promise<CharacterAssets> {
  const manager = new THREE.LoadingManager(); manager.onProgress = (_u, a, b) => onProgress(a / Math.max(b, 45));
  const [gltf, meta, bin] = await Promise.all([
    new GLTFLoader(manager).loadAsync(`${BASE}characters.glb`),
    fetch(`${BASE}characters.json`).then((r) => { if (!r.ok) throw new Error('characters.json'); return r.json(); }) as Promise<{ bones: string[]; clips: Record<string, ClipInfo>; heads: CharacterAssets['heads']; bodies: CharacterAssets['bodies'] }>,
    fetch(`${BASE}clips.bin`).then((r) => { if (!r.ok) throw new Error('clips.bin'); return r.arrayBuffer(); }),
  ]);
  const loader = new THREE.TextureLoader(manager), cache = new Map<string, THREE.Texture>();
  const tex = (name: string, srgb = false) => {
    let t = cache.get(name);
    if (!t) { t = loader.load(`${BASE}tex/${name}.webp`); t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; cache.set(name, t); }
    return t;
  };
  const names: [string, boolean][] = [];
  for (const b of Object.keys(meta.bodies)) names.push([`body_${b}`, true], [`body_${b}_mask`, false], [`body_${b}_n`, false]);
  for (const [h, i] of Object.entries(meta.heads)) { names.push([`head_${h}`, true], [`head_${h}_n`, false]); if (i.hair) names.push([`hair_${h}`, true]); }
  names.forEach(([n, s]) => tex(n, s));
  await new Promise<void>((res) => { manager.onLoad = res; setTimeout(res, 30000); });
  return { ...meta, data: new Int16Array(bin), scene: gltf.scene, tex };
}
