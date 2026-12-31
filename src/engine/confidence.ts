import { CONFIG } from './config';
import { clamp } from './rng';
import type { BallRecord } from './types';

/**
 * How sure a bowler is of themselves, from -1 (rattled) to 1 (on top), from the balls they have bowled in this chase.
 * It is worked out from the record each time, so there is nothing extra to save. Each ball counts a little less as more follow it.
 */
export function confidenceOf(history: BallRecord[], bowlerId: string): number {
  const C = CONFIG.confidence; let v = 0;
  for (const h of history) if (h.bowlerId === bowlerId) v = clamp(v * C.keep + worth(h), -1, 1);
  return v;
}
function worth(h: BallRecord): number {
  const C = CONFIG.confidence;
  if (h.wicket) return h.wicket.how === 'run out' ? C.runOut : C.wicket; // A run-out is mostly the fielder's.
  if (h.hit?.kind === 'six') return C.six;
  if (h.hit?.kind === 'four') return C.four;
  if (h.extraType) return C.extra;
  return h.batRuns === 0 ? C.dot : 0;
}

/** What it does to their control: a rattled bowler misses the ball they meant to bowl more often, one on top less often. */
export function controlFrom(v: number): number { const C = CONFIG.confidence; return v * (v < 0 ? C.controlLost : C.controlGained); }

export type Mood = 'rattled' | 'shaky' | 'steady' | 'confident' | 'on top';
export const MOODS: Mood[] = ['rattled', 'shaky', 'steady', 'confident', 'on top'];
export function moodOf(v: number): Mood { return v <= -0.6 ? 'rattled' : v <= -0.2 ? 'shaky' : v < 0.25 ? 'steady' : v < 0.65 ? 'confident' : 'on top'; }
