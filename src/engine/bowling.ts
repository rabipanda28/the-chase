import { CONFIG } from './config';
import { clamp, Rng } from './rng';
import type { Bowling, Delivery, DeliveryType, FieldMode, Length, Line, Player, Reach } from './types';

const LABELS: Record<DeliveryType, string> = {
  goodLength: 'Hard length', fullBall: 'Full ball', yorker: 'Yorker', wideYorker: 'Wide yorker', bouncer: 'Bouncer', slowerBall: 'Slower ball', cutter: 'Off cutter',
  stockSpin: 'Stock ball', variation: 'Variation', flighted: 'Flighted', quicker: 'Quicker one', armBall: 'Arm ball',
};

export function lineOf(x: number): Line {
  if (x > 0.55) return 'wideOff';
  if (x > 0.18) return 'outsideOff';
  if (x > 0.06) return 'offStump';
  if (x >= -0.06) return 'middle';
  if (x >= -0.18) return 'legStump';
  return 'downLeg';
}
/** Over the head of a batter standing up: a wide, however straight. */
export const overHead = (h: number) => h > 1.75;
/** Against the body of a batter standing up. */
export const reachOf = (h: number): Reach => (h < 0.75 ? 'low' : h < 1.15 ? 'waist' : h < 1.5 ? 'chest' : 'head');
export const isWide = (x: number) => x > 0.92 || x < -0.3;
/** 22.86 cm of stumps plus the ball either side. */
export const onStumps = (x: number, h: number) => Math.abs(x) <= 0.15 && h <= 0.74;

const PITCH: Record<Length, [number, number]> = { yorker: [0.9, 1.9], fullToss: [0, 0], full: [2.8, 4.6], good: [5.6, 7.4], back: [7.8, 9.4], short: [9.8, 12] };
const HEIGHT: Record<'pace' | 'spin', Record<Length, [number, number]>> = {
  pace: { yorker: [0.05, 0.15], fullToss: [0.45, 0.85], full: [0.25, 0.42], good: [0.5, 0.72], back: [0.8, 1.05], short: [1.35, 1.85] },
  spin: { yorker: [0.05, 0.12], fullToss: [0.4, 0.8], full: [0.22, 0.36], good: [0.4, 0.62], back: [0.62, 0.85], short: [0.62, 0.85] },
};

export interface BowlingPlan {
  mode: FieldMode;
  /** Positive: batters have been scoring on the leg side, so go wider of off. */
  legBias: number;
  striker: Player;
  controlShift: number;
  freeHit: boolean;
}

/** Picks what the bowler tries to bowl, then applies their control. */
export function bowl(b: Bowling, plan: BowlingPlan, rng: Rng): Delivery {
  const w: Partial<Record<DeliveryType, number>> = { ...b.types };
  const mul = (t: DeliveryType, k: number) => { if (w[t]) w[t]! *= k; };
  if (plan.mode === 'attack') { mul('yorker', 1.5); mul('bouncer', 1.3); mul('wideYorker', 0.3); mul('armBall', 1.4); mul('slowerBall', 0.8); }
  if (plan.mode === 'spread' || plan.mode === 'defend') { mul('wideYorker', 1.4); mul('slowerBall', 1.3); mul('fullBall', 0.8); }
  if (plan.mode === 'squeeze') { mul('yorker', 1.3); mul('bouncer', 1.2); mul('quicker', 1.4); }
  if (plan.legBias > 0.4) { mul('wideYorker', 1.6); }
  if (plan.freeHit) { mul('yorker', 1.6); mul('wideYorker', 1.6); mul('bouncer', 0.4); }
  const type = rng.weighted(w);

  let length: Length, kph = b.kph + rng.gauss(b.kind === 'pace' ? 2.5 : 1.8), move = 0;
  switch (type) {
    case 'goodLength': length = rng.chance(0.62) ? 'good' : 'back'; break;
    case 'fullBall': length = 'full'; break;
    case 'yorker': case 'wideYorker': length = 'yorker'; break;
    case 'bouncer': length = 'short'; break;
    case 'slowerBall': length = rng.pick(['full', 'good', 'good', 'back']); kph -= rng.range(22, 32); break;
    case 'cutter': length = rng.pick(['good', 'back']); kph -= rng.range(9, 16); move = -0.18; break;
    case 'flighted': length = 'full'; kph -= 6; move = 0.16; break;
    case 'quicker': length = rng.pick(['good', 'back']); kph += 9; move = 0.05; break;
    case 'armBall': length = 'good'; kph += 4; move = 0.02; break;
    case 'variation': length = 'good'; move = -0.14; break;
    default: length = rng.pick(['good', 'good', 'full']); move = 0.2;
  }
  if (b.kind === 'spin' && b.style.toLowerCase().includes('off')) move = -move;

  // Missed length.
  const control = clamp(b.control + plan.controlShift, 0.2, 0.98);
  let missed = false;
  if (rng.chance((1 - control) * CONFIG.bowling.missChance * (type === 'yorker' || type === 'wideYorker' ? 1.5 : 1))) {
    missed = true;
    const near: Record<Length, Length[]> = { yorker: ['fullToss', 'full', 'full'], fullToss: ['full'], full: ['fullToss', 'good'], good: ['full', 'back'], back: ['good', b.kind === 'pace' ? 'short' : 'back'], short: ['back'] };
    length = rng.pick(near[length]);
  }

  // Line.
  let x: number;
  if (type === 'wideYorker') x = rng.range(0.6, 0.84);
  else if (type === 'yorker') x = rng.weighted({ a: 5, b: 3, c: 2 }) === 'a' ? rng.range(-0.05, 0.12) : rng.range(-0.15, 0.3);
  else if (type === 'bouncer') x = rng.range(-0.2, 0.42);
  else {
    const off = 0.5 + 0.35 * plan.legBias;
    x = rng.chance(off) ? rng.range(0.18, 0.52) : rng.chance(0.75) ? rng.range(-0.05, 0.18) : rng.range(-0.18, -0.04);
  }
  x += rng.gauss(CONFIG.bowling.lineSpread * (1.35 - control));
  const wideP = (b.kind === 'pace' ? CONFIG.bowling.wideChance : CONFIG.bowling.spinWideChance) * (1.6 - control) * (type === 'wideYorker' ? 2 : 1);
  if (rng.chance(wideP)) x = rng.chance(type === 'wideYorker' ? 0.95 : 0.4) ? rng.range(0.95, 1.2) : rng.range(-0.6, -0.34);

  const [h0, h1] = HEIGHT[b.kind][length], [p0, p1] = PITCH[length];
  const height = rng.range(h0, h1);
  const noBall = rng.chance(CONFIG.bowling.noBallChance * (b.kind === 'pace' ? 1.2 : 0.4));
  let label = LABELS[type];
  if (type === 'variation') label = b.style.toLowerCase().includes('leg') || b.style.toLowerCase().includes('wrist') ? 'Googly' : 'Straighter variation';
  if (type === 'armBall') label = 'Arm ball';
  if (length === 'fullToss') label = 'Full toss';
  else if (missed && (type === 'yorker' || type === 'wideYorker')) label = 'Overpitched, missed the yorker';
  else if (missed && type === 'bouncer') label = 'Short of a length';
  else if (missed && length === 'short') label = 'Dropped short';
  else if (missed && b.kind === 'spin' && length === 'back') label = 'Dragged down';
  return { kind: b.kind, type, label, line: lineOf(x), length, x, move, pitchM: rng.range(p0, p1), height, kph: Math.round(kph), hitsStumps: onStumps(x, height), wide: isWide(x), noBall, missedPlan: missed };
}

export const LENGTH_NAMES: Record<Length, string> = { yorker: 'Yorker length', fullToss: 'Full toss', full: 'Full', good: 'Good length', back: 'Back of a length', short: 'Short' };
export const LINE_NAMES: Record<Line, string> = { wideOff: 'Wide outside off', outsideOff: 'Outside off', offStump: 'Off stump', middle: 'Middle stump', legStump: 'Leg stump', downLeg: 'Down leg' };
export const REACH_NAMES: Record<Reach, string> = { low: 'Low', waist: 'Waist high', chest: 'Chest high', head: 'Head high' };

/* ---------- Overs ---------- */

/** Can the innings still be finished legally from here? */
export function canFinish(left: Record<string, number>, last: string | null, overs: number): boolean {
  if (overs === 0) return true;
  for (const id of Object.keys(left)) {
    if (id === last || left[id] <= 0) continue;
    left[id]--;
    const ok = canFinish(left, id, overs - 1);
    left[id]++;
    if (ok) return true;
  }
  return false;
}

export function legalBowlers(left: Record<string, number>, last: string | null, oversToGo: number): string[] {
  return Object.keys(left).filter((id) => {
    if (id === last || left[id] <= 0) return false;
    return canFinish({ ...left, [id]: left[id] - 1 }, id, oversToGo - 1);
  });
}

/** 45 overs already bowled: nobody over 10, nobody twice in a row, and the last 5 can be bowled legally. */
export function generateOvers(ids: string[], quality: Record<string, number>, rng: Rng): { sequence: string[]; bowled: Record<string, number> } {
  const { totalOvers, chaseOvers, maxOversPerBowler: cap } = CONFIG.match, done = totalOvers - chaseOvers;
  for (let attempt = 0; attempt < 500; attempt++) {
    const spare = ids.length * cap - done;
    const left: Record<string, number> = Object.fromEntries(ids.map((i) => [i, 0]));
    // The best bowlers have usually used most of their overs.
    const w = Object.fromEntries(ids.map((i) => [i, 0.35 + (1 - quality[i]) * 2.2]));
    for (let k = 0; k < spare; k++) { const open = Object.fromEntries(ids.filter((i) => left[i] < cap).map((i) => [i, w[i]])); left[rng.weighted(open)]++; }
    if (!ids.some((i) => quality[i] >= 0.74 && left[i] >= 1)) continue;
    const todo = Object.fromEntries(ids.map((i) => [i, cap - left[i]]));
    const seq: string[] = [];
    let last: string | null = null;
    while (seq.length < done) {
      const rem: number = done - seq.length;
      const must = ids.find((i) => i !== last && todo[i] * 2 > rem);
      const open: Record<string, number> = Object.fromEntries(ids.filter((i) => i !== last && todo[i] > 0).map((i) => [i, todo[i] * (seq.length > 1 && seq[seq.length - 2] === i ? 3 : 1)]));
      if (!must && !Object.keys(open).length) break;
      const id: string = must ?? rng.weighted(open);
      todo[id]--; seq.push(id); last = id;
    }
    if (seq.length === done && canFinish({ ...left }, last, chaseOvers)) return { sequence: seq, bowled: Object.fromEntries(ids.map((i) => [i, cap - left[i]])) };
  }
  throw new Error('Could not build a legal bowling history');
}
