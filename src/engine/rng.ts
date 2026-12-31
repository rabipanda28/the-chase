/** Small seeded generator (mulberry32). The same seed and choices always give the same match. */
export class Rng {
  private s: number;
  constructor(public readonly seed: number) { this.s = seed >>> 0; }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  int(a: number, b: number): number { return Math.floor(this.range(a, b + 1)); }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.next() * a.length)]; }
  /** Approximately normal, clipped at about 3 sigma. */
  gauss(sd = 1): number {
    return (this.next() + this.next() + this.next() + this.next() - 2) * Math.sqrt(3) * sd;
  }
  weighted<K extends string>(w: Partial<Record<K, number>>): K {
    const e = Object.entries(w) as [K, number][];
    let r = this.next() * e.reduce((a, [, v]) => a + Math.max(0, v), 0);
    for (const [k, v] of e) { r -= Math.max(0, v); if (r <= 0 && v > 0) return k; }
    return e[e.length - 1][0];
  }
  shuffle<T>(a: T[]): T[] {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
}
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
