import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { CONFIG } from '../engine/config';
import { Sharpness } from './sharpness';

export type Quality = 'high' | 'low';

const Grade = {
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uAspect: { value: 1.6 } },
  vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uT, uAspect; varying vec2 v;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uT) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, v).rgb; float l = dot(c, vec3(0.2126,0.7152,0.0722));
      c = mix(vec3(l), c, 1.08); c = mix(c, c * c * (3.0 - 2.0 * c), 0.22); c *= vec3(1.0, 1.0, 1.015);
      vec2 q = (v - 0.5) * vec2(min(uAspect, 1.8) / 1.6, 1.0); c *= 1.0 - dot(q, q) * 0.42; c += (h(v * 917.0) - 0.5) * 0.018; gl_FragColor = vec4(c, 1.0); }`,
};

/** Renderer, camera and post-processing. */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 1.6, 0.3, 700);
  private composer!: EffectComposer;
  private grade!: ShaderPass;
  private t = 0;

  constructor(readonly canvas: HTMLCanvasElement, public quality: Quality) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.fine = this.works(4) ? 4 : this.works(2) ? 2 : this.works(0) ? 0 : -1;
    if (this.fine < 0) this.scene.add(new THREE.AmbientLight('#aab6cc', 1.1)); else this.environment();
    this.setQuality(quality);
    addEventListener('resize', () => this.resize());
  }

  /** The most samples a pixel can have in the pictures the game draws into before the screen, or -1 if this graphics chip cannot draw into them at all. Some Android chips cannot, and the ground came out black. */
  private fine = 4;
  /** The graphics chip's name, for reports. */
  chip(): string { const g = this.renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)).slice(0, 90); return this.fine === 4 ? n : `${n} (${this.fine < 0 ? 'simple drawing' : `${this.fine} samples`})`; }
  /** Draws a plain colour into one and looks whether it is there. */
  private works(samples: number): boolean {
    const R = this.renderer, x = R.extensions; if (!x.has('EXT_color_buffer_float') && !x.has('EXT_color_buffer_half_float')) return false;
    const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples }), s = new THREE.Scene(), px = new Uint16Array(4); s.background = new THREE.Color(1, 1, 1);
    try { R.setRenderTarget(t); R.render(s, this.camera); R.readRenderTargetPixels(t, 1, 1, 1, 1, px); return px[0] > 0x3000; } catch { return false; } finally { R.setRenderTarget(null); t.dispose(); }
  }

  /** Image-based light built from a simple model of the ground: four lamp banks over dark stands and lit grass. */
  private environment() {
    const s = new THREE.Scene(); s.background = new THREE.Color(0.012, 0.016, 0.028);
    const add = (g: THREE.BufferGeometry, c: THREE.Color, p: [number, number, number], look = false) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(...p); if (look) m.lookAt(0, 0, 0); s.add(m); };
    add(new THREE.CircleGeometry(30, 32).rotateX(-Math.PI / 2), new THREE.Color(0.1, 0.17, 0.05), [0, -2, 0]);
    add(new THREE.CylinderGeometry(30, 30, 7, 32, 1, true), new THREE.Color(0.07, 0.08, 0.11), [0, 1.5, 0]);
    for (const [x, z] of [[1, 1.3], [-1, 1.3], [1, -1.3], [-1, -1.3]]) add(new THREE.PlaneGeometry(6, 4), new THREE.Color(34, 36, 40), [x * 14, 15, z * 14], true);
    const g = new THREE.PMREMGenerator(this.renderer); this.scene.environment = g.fromScene(s, 0.02).texture; this.scene.environmentIntensity = 0.7; g.dispose();
  }

  setQuality(q: Quality) {
    this.quality = q; const high = q === 'high';
    this.composer?.dispose();
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: Math.max(0, Math.min(this.fine, high ? 4 : 2)) });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    if (high) this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.6, 1.3));
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(Grade); this.composer.addPass(this.grade);
    this.sharp.start(devicePixelRatio, CONFIG.presentation.maxPixelRatio[q], CONFIG.presentation.minPixelRatio); this.resize();
  }
  private sharp = new Sharpness(); private last = 0; private sized = [0, 0];
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, r = this.sharp.ratio;
    this.sized = [this.canvas.clientWidth, this.canvas.clientHeight]; this.renderer.setPixelRatio(r); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(r); this.composer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.grade.uniforms.uAspect.value = w / h;
  }
  private small: THREE.WebGLRenderTarget | null = null; private smallOut = new OutputPass();
  /** Draws a second view into a part of the screen, given in CSS pixels. Call after render(). */
  inset(cam: THREE.PerspectiveCamera, r: { x: number; y: number; w: number; h: number }, hide: THREE.Object3D[]) {
    const R = this.renderer, k = R.getPixelRatio(), w = Math.round(r.w * k), h = Math.round(r.h * k); if (w < 8 || h < 8) return;
    if (this.fine < 0) { const y = this.canvas.clientHeight - r.y - r.h; cam.aspect = w / h; cam.updateProjectionMatrix(); for (const o of hide) o.visible = false; R.setViewport(r.x, y, r.w, r.h); R.setScissor(r.x, y, r.w, r.h); R.setScissorTest(true); R.render(this.scene, cam); R.setScissorTest(false); R.setViewport(0, 0, this.canvas.clientWidth, this.canvas.clientHeight); for (const o of hide) o.visible = true; return; }
    if (!this.small) { this.small = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: Math.max(0, this.fine) }); this.smallOut.renderToScreen = true; } else if (this.small.width !== w || this.small.height !== h) this.small.setSize(w, h);
    cam.aspect = w / h; cam.updateProjectionMatrix(); for (const o of hide) o.visible = false; R.shadowMap.autoUpdate = false;
    R.setRenderTarget(this.small); R.clear(); R.render(this.scene, cam); R.shadowMap.autoUpdate = true; for (const o of hide) o.visible = true;
    R.setRenderTarget(null); const y = this.canvas.clientHeight - r.y - r.h; R.setViewport(r.x, y, r.w, r.h); R.setScissor(r.x, y, r.w, r.h); R.setScissorTest(true);
    this.smallOut.render(R, this.small, this.small, 0, false); R.setScissorTest(false); R.setViewport(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);
  }
  render(dt: number) {
    const now = performance.now(); if ((this.last && this.sharp.frame(now - this.last)) || this.canvas.clientWidth !== this.sized[0] || this.canvas.clientHeight !== this.sized[1]) this.resize(); this.last = now; // A phone can change the size of the page without saying so, and a stretched picture is a blurry one.
    this.t = (this.t + dt) % 10; this.grade.uniforms.uT.value = this.t; if (this.fine < 0) this.renderer.render(this.scene, this.camera); else this.composer.render(dt); }
}
