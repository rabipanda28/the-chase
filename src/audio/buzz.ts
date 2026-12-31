import { SHOTS } from '../engine/shots';
import type { ShotId } from '../engine/types';

/** How hard the bat jars the hands, 0 to 1. `clean` is 1 off the middle and 0.45 mistimed. A thin edge is barely felt. */
export function jolt(shot: ShotId, lofted: boolean, clean: number, edge = false): number {
  if (edge) return 0.12; const s = SHOTS[shot], swing = s.bat === 'defence' ? 0.4 : s.power * (lofted ? 1 : 0.85); return Math.min(1, Math.max(0.12, swing * clean));
}
/** For phones that vibrate for as long as they are asked: longer feels harder. */
export const millis = (j: number) => Math.round(10 + 60 * j);
/** For an iPhone, which has only one small tick: more of them, close together, feel harder. */
export const ticks = (j: number) => (j < 0.35 ? 1 : j < 0.65 ? 2 : j < 0.9 ? 3 : 4);

export class Buzz {
  on = true; last = 0;
  private apple = typeof navigator !== 'undefined' && /iPhone|iPod/.test(navigator.userAgent) && !('vibrate' in navigator); private label: HTMLLabelElement | null = null;
  /** False on a computer, where there is nothing to shake. */
  readonly possible = typeof navigator !== 'undefined' && matchMedia('(pointer: coarse)').matches && ('vibrate' in navigator || this.apple);
  play(j: number) {
    if (!this.on || !this.possible) return; this.last = j;
    try { if (!this.apple) { navigator.vibrate(millis(j)); return; } this.tick(); for (let i = 1; i < ticks(j); i++) setTimeout(() => this.tick(), i * 32); } catch { /* the game does without */ }
  }
  /** Safari has no vibration for pages, but it ticks when one of its own switches is flipped. This one is never seen. */
  private tick() {
    if (!this.label) { const l = document.createElement('label'), i = document.createElement('input'); l.ariaHidden = 'true'; l.style.display = 'none'; i.type = 'checkbox'; i.tabIndex = -1; i.setAttribute('switch', ''); l.append(i); l.addEventListener('click', (e) => e.stopPropagation()); document.body.append(l); this.label = l; }
    this.label.click();
  }
}
