import { recommend } from '../src/engine/bots';
import { describe, expect, it } from 'vitest';
import { Match } from '../src/engine/match';
import { playShot } from '../src/engine/outcome';
import { ALL_PLAYERS } from '../src/engine/players';
import { Rng } from '../src/engine/rng';
import { classify, SHOT_IDS } from '../src/engine/shots';
import type { ShotId } from '../src/engine/types';
import { ball, bouncer, ctx, yorker } from './helpers';

const spinFull = ball({ kind: 'spin', type: 'stockSpin', length: 'full', line: 'legStump', x: -0.1, kph: 82 });
describe('shot tiers', () => {
  it.each([
    ['sweep', bouncer(), 'wrong'], ['straightDrive', bouncer(), 'wrong'], ['coverDrive', bouncer(), 'wrong'], ['hook', yorker(), 'wrong'],
    ['pull', yorker(), 'wrong'], ['squareCut', yorker(), 'wrong'], ['leave', ball(), 'wrong'], ['coverDrive', ball({ line: 'downLeg', x: -0.4, length: 'full' }), 'wrong'],
    ['hook', bouncer({ line: 'outsideOff', x: 0.4 }), 'risky'], ['sweep', ball({ length: 'full' }), 'risky'], ['ramp', yorker(), 'risky'], ['slogSweep', yorker(), 'risky'],
    ['hook', bouncer(), 'sensible'], ['pull', bouncer(), 'sensible'], ['coverDrive', ball({ length: 'full', line: 'outsideOff', x: 0.35, hitsStumps: false }), 'sensible'],
    ['sweep', spinFull, 'sensible'], ['forwardDefence', ball(), 'sensible'], ['leave', ball({ hitsStumps: false, line: 'outsideOff', x: 0.4 }), 'sensible'],
  ] as const)('%s is classified correctly', (shot, d, tier) => expect(classify(shot as ShotId, d).tier).toBe(tier));

  it('every ball has at least one sensible shot', () => {
    for (let s = 0; s < 300; s++) {
      const m = new Match('hard', s);
      while (m.phase !== 'over') { m.prepare(); expect(SHOT_IDS.some((id) => classify(id, m.delivery).tier === 'sensible'), JSON.stringify(m.delivery)).toBe(true); if (!m.play('forwardDefence')) m.run(0); if (m.history.length > 12) break; }
    }
  });
  it('a plain wrong shot is always out', () => {
    const m = new Match('easy', 3), rng = new Rng(9);
    for (const id of SHOT_IDS) for (const d of [bouncer(), yorker(), ball()]) {
      if (classify(id, d).tier !== 'wrong') continue;
      for (let i = 0; i < 100; i++) expect(playShot(ctx(m, { shot: id, delivery: d }), rng).out).not.toBeNull();
    }
  });
  it('a high-risk shot can succeed, and does so far more for the set batter than No. 11', () => {
    const m = new Match('medium', 3), d = bouncer({ line: 'outsideOff', x: 0.4 });
    const rate = (o: object) => { const rng = new Rng(5); let ok = 0, out = 0; for (let i = 0; i < 4000; i++) { const r = playShot(ctx(m, { shot: 'hook', delivery: d, ...o }), rng); if (r.hit?.kind === 'four' || r.hit?.kind === 'six') ok++; if (r.out) out++; } return { ok, out }; };
    const set = rate({}), last = rate({ striker: ALL_PLAYERS.h11, isSetBatter: false, strikerBalls: 0 });
    expect(set.ok).toBeGreaterThan(400);
    expect(last.ok).toBeGreaterThan(0);
    expect(set.ok).toBeGreaterThan(last.ok * 2);
    expect(last.out).toBeGreaterThan(set.out * 2);
  });
  it('shots that cannot be lofted ignore the toggle', () => {
    const m = new Match('easy', 3), rng = new Rng(1);
    expect(playShot(ctx(m, { shot: 'forwardDefence', lofted: true }), rng).lofted).toBe(false);
  });
  it('recommends a shot for every ball that is never out by rule, and never sweeps a bouncer', () => {
    for (let seed = 1; seed <= 60; seed++) { const m = new Match((['easy', 'medium', 'hard'] as const)[seed % 3], seed); while (m.phase !== 'over') {
      m.prepare(); const r = recommend(m), again = recommend(m); expect(again).toEqual(r);
      expect(classify(r.shot, m.delivery).tier).not.toBe('wrong'); if (!m.play(r.shot, r.lofted, r.punch)) m.run(m.options.length ? 1 : 0);
    } }
  });
});

describe('free hits', () => {
  it('cancels every dismissal except a run out, including plain wrong shots', () => {
    const m = new Match('easy', 3), rng = new Rng(2); let saved = 0;
    for (const id of SHOT_IDS) for (const d of [bouncer(), yorker(), ball(), spinFull]) for (let i = 0; i < 60; i++) {
      const r = playShot(ctx(m, { shot: id, delivery: d, freeHit: true, lofted: i % 2 === 0 }), rng);
      expect(r.out).toBeNull(); if (r.reprieve) saved++;
    }
    expect(saved).toBeGreaterThan(50);
  });
  it('gives the same protection on the no-ball itself', () => {
    const m = new Match('easy', 3), rng = new Rng(2);
    for (let i = 0; i < 100; i++) expect(playShot(ctx(m, { shot: 'sweep', delivery: bouncer({ noBall: true }) }), rng).out).toBeNull();
  });
});
