import type { Settings } from '../storage/store';
import { Pulse, wav } from './clips';

const RATE = 44100, CLIPS = ['bat', 'edge', 'pad', 'bounce', 'stumps', 'catch', 'boards'] as const; type Clip = (typeof CLIPS)[number];

/** Every sound is synthesised in the browser. Nothing here can stop the game: failures are swallowed and it plays on in silence. */
export class GameAudio {
  private ctx: AudioContext | null = null; private pulse = new Pulse(); private rebuilt = 0; private byClip = 0; private asked = 0; private away = false;
  /** Plays silence without end. An iPhone then treats the game as something being played, and lets its sound past the silent switch. */
  private keep: HTMLAudioElement | null = null; private spare: HTMLAudioElement | null = null; private quiet = ''; private clips: Partial<Record<Clip, string>> = {};
  private master!: GainNode; private crowdBus!: GainNode; private duck!: GainNode; private fxBus!: GainNode; private bed!: GainNode; private tone!: BiquadFilterNode;
  private noise!: AudioBuffer; private crack!: AudioBuffer; private cheer: AudioBuffer | null = null; private groan: AudioBuffer | null = null; private claps!: AudioBuffer;
  private tension = 0.2; private s: Settings | null = null;

  /** Must be called from a click or key press. Whatever goes wrong in here, the button that was pressed still works. */
  unlock() { try { this.start(); } catch { /* it plays on in silence */ } }
  private start() {
    this.hold();
    if (this.ctx) {
      // A phone can stop the sound for a call, a lock screen or its own speech, and never give it back. Asking twice in vain earns a new engine.
      const dead = this.ctx.state !== 'running' ? this.ask() > 2 : this.pulse.read(performance.now() / 1000, this.ctx.currentTime);
      if (!dead) { if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {}); else this.asked = 0; return; }
      const old = this.ctx; this.ctx = null; this.rebuilt++; old.onstatechange = null; void old.close().catch(() => {});
    }
    this.asked = 0; this.pulse.reset();
    // An iPhone on silent plays speech but not this, so the commentary would be heard with no bat or ball. The game has its own mute.
    try { const n = navigator as unknown as { audioSession?: { type: string } }; if (n.audioSession) n.audioSession.type = 'playback'; } catch { /* not every browser has it */ }
    try {
      const c = (this.ctx = new AudioContext()); c.onstatechange = () => { this.pulse.reset(); if (c === this.ctx && c.state !== 'running' && c.state !== 'closed' && !this.away) void c.resume().catch(() => {}); };
      void c.resume().catch(() => {}); const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.connect(c.destination);
      this.master = c.createGain(); this.master.connect(comp); this.duck = c.createGain(); this.duck.connect(this.master); this.crowdBus = c.createGain(); this.crowdBus.connect(this.duck); this.fxBus = c.createGain(); this.fxBus.connect(this.master);
      this.prepare(); this.startBed(c); if (this.s) this.apply(this.s);
      if (!this.clips.bat) void this.record(c.sampleRate); if (!this.cheer) void this.voices(c, 3.4, 1).then((b) => (this.cheer = b)).catch(() => {}); if (!this.groan) void this.voices(c, 2.2, -1).then((b) => (this.groan = b)).catch(() => {});
    } catch { this.ctx = null; }
  }
  /** Starts the silent player, and readies a second one to play clips. A phone allows either only from a tap. */
  private hold() {
    if (typeof Audio === 'undefined' || this.away || this.s?.muted) return;
    try {
      if (!this.keep) { this.quiet = URL.createObjectURL(wav(new Float32Array(22050), 22050)); this.keep = new Audio(this.quiet); this.keep.loop = true; this.keep.setAttribute('x-webkit-airplay', 'deny'); }
      if (this.keep.paused) void this.keep.play().catch(() => {});
      if (!this.spare) { const a = new Audio(this.quiet); void a.play().then(() => (this.spare = a)).catch(() => {}); }
    } catch { /* the engine may still do without */ }
  }
  /** The bat and ball sounds as clips, made by the same code. */
  private async record(rate: number) {
    for (const k of CLIPS) try { const o = new OfflineAudioContext(1, Math.floor(rate * 0.45), rate), g = new GameAudio(), out = o.createGain(); out.gain.value = 0.55; out.connect(o.destination); g.ctx = o as unknown as AudioContext; g.fxBus = g.duck = out; g.noise = this.noise; g.crack = this.crack; g.offline = true; g[k](); this.clips[k] = URL.createObjectURL(wav((await o.startRendering()).getChannelData(0), rate)); } catch { /* that one stays silent */ }
  }
  /** One tap can arrive as three events, and counts once. */
  private ask() { const t = performance.now(); if (t - this.askedAt > 600) { this.asked++; this.askedAt = t; } return this.asked; }
  private askedAt = -1e9; private offline = false;
  /** True when the engine is not sounding and a clip was played in its place. */
  private clip(k: Clip) {
    if (this.offline) return false; const c = this.ctx; if (c?.state === 'running' && !this.pulse.read(performance.now() / 1000, c.currentTime)) return false;
    const a = this.spare, u = this.clips[k]; if (!a || !u || !this.s || this.s.muted || this.away) return false;
    try { a.src = u; a.volume = Math.min(1, this.s.master * this.s.effects * 1.4); void a.play().catch(() => {}); this.byClip++; return true; } catch { return false; }
  }
  /** Out of sight, nothing plays on the lock screen. On the way back the engine is asked to start again. */
  leave(gone: boolean) { this.away = gone; this.pulse.reset(); if (gone) { this.keep?.pause(); this.spare?.pause(); } else { if (this.keep) this.hold(); if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {}); } }
  /** For a report: how the sound was doing. */
  state() { const s = this.s; return `${this.ctx?.state ?? 'none'}${this.pulse.stuck ? ' stuck' : ''}, player ${!this.keep ? 'none' : this.keep.paused ? 'stopped' : 'on'}, spare ${this.spare ? 'ready' : 'none'}, clips ${this.byClip}, rebuilt ${this.rebuilt}, session ${(navigator as unknown as { audioSession?: { type: string } }).audioSession?.type ?? 'none'}, volumes ${s ? [s.master, s.crowd, s.effects].join(' ') : ''}${s?.muted ? ' muted' : ''}`; }
  apply(s: Settings) {
    this.s = s; if (s.muted) this.keep?.pause(); else if (this.keep) this.hold(); if (!this.ctx) return; const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.muted ? 0 : s.master, t, 0.05); this.crowdBus.gain.setTargetAtTime(s.crowd, t, 0.05); this.fxBus.gain.setTargetAtTime(s.effects, t, 0.05);
  }
  /** 0 is a quiet middle over, 1 is the last ball with the match on the line. */
  setTension(v: number) { this.tension = v; if (!this.ctx) return; const t = this.ctx.currentTime; this.bed.gain.setTargetAtTime(0.1 + 0.26 * v, t, 1.4); this.tone.frequency.setTargetAtTime(620 + 700 * v, t, 1.4); }
  hush(on: boolean) { if (this.ctx) this.bed.gain.setTargetAtTime((0.1 + 0.26 * this.tension) * (on ? 0.45 : 1), this.ctx.currentTime, 0.4); }

  /** The raw noise every sound is cut from. Made once, before the first tap, so that no button waits for it. Any engine can play it. */
  prepare() {
    if (this.noise) return; this.noise = this.makeNoise(4); this.claps = this.makeClaps(); this.crack = new AudioBuffer({ numberOfChannels: 1, length: RATE, sampleRate: RATE }); const d = this.crack.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  private makeNoise(secs: number) { const b = new AudioBuffer({ numberOfChannels: 2, length: RATE * secs, sampleRate: RATE }); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let p = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; p = p * 0.93 + w * 0.07; d[i] = p * 2.4 + w * 0.12; } const n = 4000; for (let i = 0; i < n; i++) d[i] = d[i] * (i / n) + d[d.length - n + i] * (1 - i / n); } return b; }
  private makeClaps() { const n = RATE * 3, b = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: RATE }); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let k = 0; k < 900; k++) { const at = Math.floor(Math.random() * (n - 1200)), v = 0.05 + Math.random() * 0.14, env = Math.min(1, at / (n * 0.12)) * (1 - at / n); for (let i = 0; i < 900; i++) d[at + i] += (Math.random() * 2 - 1) * v * env * Math.exp(-i / 130); } } return b; }
  /** Many detuned voices shouting an open vowel: rising for a cheer, falling for a groan. */
  private async voices(c: AudioContext, secs: number, dir: 1 | -1): Promise<AudioBuffer> {
    const o = new OfflineAudioContext(2, Math.floor(c.sampleRate * secs), c.sampleRate), out = o.createGain(); out.gain.value = 0.05; out.connect(o.destination);
    for (let i = 0; i < 34; i++) {
      const v = o.createOscillator(), g = o.createGain(), p = o.createStereoPanner(), f1 = o.createBiquadFilter(), f2 = o.createBiquadFilter(), f0 = 130 + Math.random() * 240, st = Math.random() * 0.35, len = secs * (0.45 + Math.random() * 0.5);
      v.type = 'sawtooth'; v.frequency.setValueAtTime(f0 * (dir > 0 ? 0.85 : 1.12), st); v.frequency.linearRampToValueAtTime(f0 * (dir > 0 ? 1.18 : 0.98), st + 0.35); v.frequency.linearRampToValueAtTime(f0 * (dir > 0 ? 1.0 : 0.72), st + len);
      f1.type = f2.type = 'bandpass'; f1.frequency.value = (dir > 0 ? 780 : 480) * (0.85 + Math.random() * 0.3); f2.frequency.value = (dir > 0 ? 1250 : 820) * (0.85 + Math.random() * 0.3); f1.Q.value = 4; f2.Q.value = 5;
      g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(0.6 + Math.random() * 0.6, st + 0.18); g.gain.setTargetAtTime(0, st + len * 0.5, len * 0.22); p.pan.value = Math.random() * 2 - 1;
      v.connect(f1).connect(g); v.connect(f2).connect(g); g.connect(p).connect(out); v.start(st); v.stop(secs);
    }
    return o.startRendering();
  }
  private startBed(c: AudioContext) {
    const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; this.tone = c.createBiquadFilter(); this.tone.type = 'bandpass'; this.tone.frequency.value = 700; this.tone.Q.value = 0.55;
    this.bed = c.createGain(); this.bed.gain.value = 0.14; const sway = c.createGain(); sway.gain.value = 1; const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.13; lg.gain.value = 0.22; l.connect(lg).connect(sway.gain); l.start();
    n.connect(this.tone).connect(sway).connect(this.bed).connect(this.crowdBus); n.start();
  }
  private burst(buf: AudioBuffer | null, vol: number, bus: GainNode, rate = 1, delay = 0) { if (!this.ctx || !buf) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(bus); s.start(this.ctx.currentTime + delay); }
  private hit(freq: number, q: number, dur: number, vol: number, type: BiquadFilterType = 'bandpass', delay = 0) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(g).connect(this.fxBus); s.start(t, Math.random() * 3); s.stop(t + dur + 0.02);
  }
  private ping(freq: number, dur: number, vol: number, type: OscillatorType = 'triangle', delay = 0, slide = 1) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g).connect(this.fxBus); o.start(t); o.stop(t + dur + 0.02); }

  /** A sharp knock: bright noise at each pitch, dying away in its own time. Kept above 500 Hz, as a phone's speaker gives little below that. The crowd drops for a moment to let it through. */
  private knock(parts: [freq: number, q: number, dur: number, vol: number][]) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    for (const [freq, q, dur, vol] of parts) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.crack; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(g).connect(this.fxBus); s.start(t, Math.random() * 0.6); s.stop(t + dur + 0.02); }
    const d = this.duck.gain; d.cancelScheduledValues(t); d.setTargetAtTime(0.4, t, 0.012); d.setTargetAtTime(1, t + 0.16, 0.18);
  }
  /** Willow on leather. A clean one rings, a mistimed one is duller and shorter. */
  bat(k = 1) { if (this.clip('bat')) return; const v = 0.55 + 0.45 * k; this.knock([[3400, 0.8, 0.018, 1.5 * v], [1750 + 250 * k, 5, 0.07 + 0.05 * k, 3.4 * v], [1050, 6, 0.1 + 0.05 * k, 3.6 * v], [640, 4, 0.12, 2.6 * v]]); this.ping(330, 0.12, 0.45 * k, 'triangle', 0, 0.75); }
  edge() { if (this.clip('edge')) return; this.knock([[4200, 1.2, 0.016, 1.8], [2500, 6, 0.05, 3]]); this.ping(1250, 0.045, 0.22); }
  pad() { if (this.clip('pad')) return; this.knock([[620, 1.4, 0.1, 1.5]]); this.hit(260, 1.2, 0.13, 3); }
  /** Ball into the advertising boards or the wall: a hollow knock. */
  boards(k = 1) { if (this.clip('boards')) return; this.hit(210, 1.6, 0.16, 3.2 * k); this.hit(780, 1, 0.06, 1.1 * k); this.ping(118, 0.18, 0.5 * k, 'triangle', 0, 0.8); }
  bounce() { if (this.clip('bounce')) return; this.knock([[900, 1, 0.05, 0.75]]); this.hit(170, 1, 0.09, 1.6); }
  stumps() { if (this.clip('stumps')) return; this.hit(2400, 2, 0.06, 3); for (let i = 0; i < 5; i++) { const d = i * 0.045 + Math.random() * 0.03; this.hit(1300 + Math.random() * 1500, 6, 0.08, 1.6 / (1 + i * 0.4), 'bandpass', d); this.ping(700 + Math.random() * 700, 0.09, 0.2 / (1 + i * 0.4), 'triangle', d, 0.85); } }
  catch() { if (this.clip('catch')) return; this.knock([[1300, 0.9, 0.035, 1.1], [700, 1.5, 0.07, 1.3]]); this.hit(420, 1, 0.08, 1.6); }
  throw() { this.hit(900, 0.6, 0.18, 0.5); }
  click() { this.ping(620, 0.04, 0.1); }
  roar(k: number) { this.burst(this.cheer, 1.5 * k, this.crowdBus, 0.92 + Math.random() * 0.16); this.burst(this.cheer, 1.0 * k, this.crowdBus, 1.12 + Math.random() * 0.1, 0.22); this.burst(this.claps, 0.9 * k, this.crowdBus, 1, 0.3); this.swell(0.5 * k, 3.2); }
  applause(k: number) { this.burst(this.claps, 0.8 * k, this.crowdBus); }
  sigh(k: number) { this.burst(this.groan, 1.5 * k, this.crowdBus, 0.95 + Math.random() * 0.1); this.swell(0.28 * k, 1.8); }
  private swell(v: number, dur: number) { if (!this.ctx) return; const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.5; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.25); g.gain.setTargetAtTime(0, t + dur * 0.35, dur * 0.25); s.connect(f).connect(g).connect(this.crowdBus); s.start(t); s.stop(t + dur * 1.6); }
}

/** Spoken commentary through the Web Speech API, when the browser has it. */
export class Voice {
  readonly supported = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  private voice: SpeechSynthesisVoice | null = null;
  constructor() { if (!this.supported) return; const pick = () => { try { const v = speechSynthesis.getVoices(), en = v.filter((x) => x.lang.startsWith('en')); this.voice = en.find((x) => x.lang === 'en-GB' && x.localService) ?? en.find((x) => x.lang === 'en-GB') ?? en[0] ?? null; } catch { this.voice = null; } }; pick(); try { speechSynthesis.addEventListener('voiceschanged', pick); } catch { /* older browsers */ } }
  say(text: string, s: Settings, excited = false) { if (!this.supported || !s.speech || s.muted || !text) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); if (this.voice) u.voice = this.voice; u.lang = this.voice?.lang ?? 'en-GB'; u.rate = excited ? 1.18 : 1.08; u.pitch = excited ? 1.12 : 1; u.volume = s.master; speechSynthesis.speak(u); } catch { /* text is always on screen */ } }
  stop() { if (this.supported) try { speechSynthesis.cancel(); } catch { /* nothing to stop */ } }
}
