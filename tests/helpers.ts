import { Match } from '../src/engine/match';
import { ALL_PLAYERS } from '../src/engine/players';
import type { ShotContext, ShotOutcome } from '../src/engine/outcome';
import type { Delivery, Difficulty, HitResult } from '../src/engine/types';

export const ball = (o: Partial<Delivery> = {}): Delivery => ({
  kind: 'pace', type: 'goodLength', label: 'Hard length', line: 'offStump', length: 'good', x: 0.1, move: 0, pitchM: 6.5, height: 0.6, kph: 138,
  hitsStumps: true, wide: false, noBall: false, missedPlan: false, ...o,
});
export const bouncer = (o: Partial<Delivery> = {}) => ball({ type: 'bouncer', label: 'Bouncer', length: 'short', height: 1.6, hitsStumps: false, line: 'middle', x: 0, ...o });
export const yorker = (o: Partial<Delivery> = {}) => ball({ type: 'yorker', label: 'Yorker', length: 'yorker', height: 0.1, pitchM: 1.4, line: 'middle', x: 0, ...o });

export function ctx(m: Match, o: Partial<ShotContext> = {}): ShotContext {
  if (m.phase === 'ready') m.prepare();
  return {
    striker: m.player(m.setup.setBatter), strikerBalls: 80, isSetBatter: true, bowler: ALL_PLAYERS.u8.bowl!, field: m.field, players: (id) => ALL_PLAYERS[id],
    delivery: ball(), shot: 'forwardDefence', lofted: false, difficulty: 'medium' as Difficulty, repeats: 0, recentLofts: 0, requiredRate: 8, freeHit: false, ...o,
  };
}

/** Puts a chosen result into the match so scoring and strike rules can be tested exactly. */
export function force(m: Match, o: Partial<ShotOutcome> & { delivery?: Partial<Delivery>; runs?: number; risk?: number }) {
  if (m.phase === 'ready') m.prepare();
  m.delivery = ball(o.delivery);
  const { delivery: _d, runs, risk, ...rest } = o;
  const outcome: ShotOutcome = { tier: 'sensible', contact: 'good', lofted: false, hit: null, out: null, reprieve: null, explain: '', ...rest };
  const x = m as unknown as { pending: unknown; finish(n: number): ReturnType<Match['run']> };
  if (runs !== undefined) {
    outcome.hit = hit('fielded');
    m.options = [1, 2, 3].map((n) => ({ runs: n, risk: risk ?? 0, time: 3, throwTime: 4, end: n % 2 ? 'bowler' as const : 'striker' as const, victim: 'striker' as const }));
  } else m.options = [];
  x.pending = { outcome, shot: 'flick', lofted: false };
  return x.finish(runs ?? 0);
}
export const hit = (kind: HitResult['kind']): HitResult => ({ path: { angle: 0, carry: 0, hang: 0, apex: 0, roll: 20, startHeight: 0.5 }, kind, fielder: kind === 'four' || kind === 'six' ? -1 : 3, t: 2, at: { x: 20, z: 0 }, fumble: 0, dropped: false, tDrop: 0 });
