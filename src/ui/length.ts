import { LENGTH_NAMES } from '../engine/bowling';
import { classify, SHOTS, verb } from '../engine/shots';
import type { BallRecord, Delivery, Length, ShotId } from '../engine/types';

/** Where each length starts and ends, in metres from the stumps. */
const ZONES: [Length, number, number][] = [['yorker', 0, 2.35], ['full', 2.35, 5.1], ['good', 5.1, 7.6], ['back', 7.6, 9.6], ['short', 9.6, 12.4]];
const LEN: Length[] = ['yorker', 'fullToss', 'full', 'good', 'back', 'short'];
const X = (m: number) => 12 + m * 16.6, Y = (h: number) => 33 - h * 14.5, f = (n: number) => n.toFixed(1);

/** The lengths a shot is meant for. */
export const wants = (s: ShotId, d: Delivery): Length[] => LEN.filter((l, i) => l !== 'fullToss' && (SHOTS[s].length[d.kind][i] ?? 0) >= 0.6);

/**
 * The pitch from the side, stumps on the left: the ball comes in from the right, bounces and reaches the batter.
 * Given a shot whose length was wrong, it also marks the lengths that shot wants.
 */
export function strip(d: Delivery, shot?: ShotId): string {
  const toss = d.length === 'fullToss', p = d.pitchM, w = shot ? wants(shot, d) : [], end = 12.4, from = toss ? 2.15 + (d.height - 2.15) * ((17.7 - end) / 17.7) : (2.15 * (end - p)) / (17.7 - p);
  // Up off the pitch and nearly level by the time it reaches the stumps.
  const path = toss ? `M${f(X(end))} ${f(Y(from))}L${X(0)} ${f(Y(d.height))}` : `M${f(X(end))} ${f(Y(from))}L${f(X(p))} ${Y(0.03)}Q${f(X(p * 0.45))} ${f(Y(d.height * 0.72))} ${X(0)} ${f(Y(d.height))}`;
  const zones = ZONES.map(([l, a, b]) => `<rect x="${f(X(a) + 0.7)}" y="34" width="${f(X(b) - X(a) - 1.4)}" height="5" rx="1.5" class="${w.includes(l) ? 'want' : l === d.length ? 'on' : ''}"/>`).join('');
  const mid = (l: Length[]) => { const z = ZONES.filter((x) => l.includes(x[0])); return z.length ? (X(z[0][1]) + X(z[z.length - 1][2])) / 2 : X(6.2); };
  const text = shot ? `To ${verb(shot)}, here` : d.length === 'yorker' ? 'Yorker' : LENGTH_NAMES[d.length], at = Math.max(6 + text.length * 2.9, Math.min(216 - text.length * 2.9, mid(shot ? w : [d.length])));
  return `<svg class="len" viewBox="0 0 220 53" role="img" aria-label="${shot ? `${SHOTS[shot].name} wants it ${w.map((l) => LENGTH_NAMES[l].toLowerCase()).join(' or ')}. It was ${LENGTH_NAMES[d.length].toLowerCase()}` : LENGTH_NAMES[d.length]}"><g class="man"><circle cx="${X(1.35)}" cy="${f(Y(1.62))}" r="2.3"/><path d="M${X(1.35)} ${f(Y(1.4))}V${f(Y(0.8))}M${X(1.35)} ${f(Y(0.85))}L${f(X(1.1))} ${Y(0)}M${X(1.35)} ${f(Y(0.85))}L${f(X(1.65))} ${Y(0)}"/></g><path class="st" d="M${X(0) - 1.6} 33V${f(Y(0.71))}M${X(0) + 1.6} 33V${f(Y(0.71))}"/>${zones}<path class="way" d="${path}"/>${toss ? '' : `<circle class="spot" cx="${f(X(p))}" cy="33" r="2.6"/>`}<circle class="ball" cx="${X(0)}" cy="${f(Y(d.height))}" r="2.6"/><text x="${f(at)}" y="50.5" text-anchor="middle" class="${shot ? 'want' : ''}">${text}</text></svg>`;
}

/** The length was what made it a poor choice, more than the line. */
export function offLength(r: BallRecord): boolean { if (r.shot === 'leave' || r.tier === 'sensible') return false; const c = classify(r.shot, r.delivery); return c.lengthFit < 0.6 && c.lengthFit <= c.lineFit && wants(r.shot, r.delivery).length > 0 && !wants(r.shot, r.delivery).includes(r.delivery.length); }
