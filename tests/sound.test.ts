import { describe, expect, it } from 'vitest';
import { Pulse, wav } from '../src/audio/clips';

describe('sound', () => {
  it('writes a WAV a phone can play', async () => {
    const b = wav(new Float32Array([0, 1, -1, 2]), 8000), v = new DataView(await b.arrayBuffer());
    expect(b.type).toBe('audio/wav'); expect(v.byteLength).toBe(52); expect(v.getUint32(24, true)).toBe(8000); expect(v.getInt16(46, true)).toBe(32767); expect(v.getInt16(50, true)).toBe(32767);
  });
  it('spots a sound clock that has stopped, and one that starts again', () => {
    const p = new Pulse(); expect(p.read(0, 0)).toBe(false); expect(p.read(0.1, 0)).toBe(false); expect(p.read(1, 1)).toBe(false); expect(p.read(2, 1)).toBe(true); expect(p.read(3, 2)).toBe(false); expect(p.read(60, 59)).toBe(false);
  });
});
