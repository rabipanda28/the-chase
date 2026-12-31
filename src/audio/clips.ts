/** 16-bit mono WAV, as a blob. A phone's ordinary audio player can play this when the Web Audio engine is stuck. */
export function wav(d: Float32Array, rate: number): Blob {
  const b = new ArrayBuffer(44 + d.length * 2), v = new DataView(b), text = (at: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(at + i, t.charCodeAt(i)); };
  text(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
  return new Blob([b], { type: 'audio/wav' });
}

/** Tells a working sound clock from one that says it is running and is not. */
export class Pulse {
  private last: { real: number; heard: number } | null = null; stuck = false;
  reset() { this.last = null; this.stuck = false; }
  /** Both in seconds. Readings under a quarter of a second apart prove nothing. */
  read(real: number, heard: number) {
    if (this.last && real - this.last.real < 0.25) return this.stuck;
    if (this.last) this.stuck = heard - this.last.heard < 0.2 * Math.min(real - this.last.real, 1); this.last = { real, heard }; return this.stuck;
  }
}
