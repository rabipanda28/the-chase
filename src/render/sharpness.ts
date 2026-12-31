/**
 * Decides how many pixels to draw for each CSS pixel. It starts as sharp as allowed, and gives some up only when frames come slowly
 * and drawing fewer pixels really makes them quicker. A phone held to 30 frames a second to save power gains nothing from it, so it stays sharp.
 */
export class Sharpness {
  ratio = 1; private steps: number[] = []; private at = 0; private gaps: number[] = []; private before = 0; private settled = false;
  /** `best` is the sharpest wanted, `least` the softest allowed. */
  start(screen: number, best: number, least: number) { const top = Math.min(screen, best); this.steps = [1, 0.75, 0.6].map((k) => Math.max(top * k, Math.min(top, least))).filter((v, i, a) => !i || v < a[i - 1] - 0.05); this.at = 0; this.ratio = this.steps[0]; this.gaps = []; this.before = 0; this.settled = this.steps.length < 2; }
  /** Milliseconds since the last frame. True when the ratio has changed. */
  frame(ms: number): boolean {
    if (this.settled || ms > 250) return false; // A pause or another tab, not a slow frame.
    this.gaps.push(ms); if (this.gaps.length < 90) return false;
    const mid = this.gaps.slice(20).sort((a, b) => a - b)[35]; this.gaps = []; // The first few follow a change of size, or loading.
    if (this.before && mid > this.before * 0.88) { this.settled = true; this.at--; this.ratio = this.steps[this.at]; return true; }
    if (mid < 26) { this.settled = this.before > 0; return false; }
    if (this.at === this.steps.length - 1) { this.settled = true; return false; }
    this.before = mid; this.at++; this.ratio = this.steps[this.at]; return true;
  }
}
