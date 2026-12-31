import { describe, expect, it } from 'vitest';
import { playOut, RandomBot, SensibleBot } from '../src/engine/bots';
import { canFinish, legalBowlers } from '../src/engine/bowling';
import { adapt, chooseMode, type CaptainView } from '../src/engine/captain';
import { CONFIG } from '../src/engine/config';
import { fieldErrors, isDeep, SLOTS } from '../src/engine/field';
import { Match } from '../src/engine/match';
import { resolveHit, groundPath, aerialPath } from '../src/engine/outcome';
import { ALL_PLAYERS } from '../src/engine/players';
import { Rng } from '../src/engine/rng';
import { createSetup } from '../src/engine/setup';
import { angleTo, ropeDistance } from '../src/engine/trajectory';

const view = (o: Partial<CaptainView>): CaptainView => ({ strikerSkill: 0.9, partnerSkill: 0.4, ballsLeftInOver: 6, runsNeeded: 40, ballsLeft: 30, wicketsInHand: 4, bowler: ALL_PLAYERS.u8, keeperId: 'u4', fielders: [], recentShots: [], smarts: 1, ...o });

describe('match setup', () => {
  it('respects the target bands, wickets and reconciles', () => {
    for (const d of ['easy', 'medium', 'hard'] as const) for (let s = 0; s < 200; s++) {
      const x = createSetup(d, new Rng(s)), [a, b] = CONFIG.difficulty[d].need, need = x.target - x.runs;
      expect(need).toBeGreaterThanOrEqual(a); expect(need).toBeLessThanOrEqual(b);
      expect(x.wickets).toBe(d === 'hard' ? 7 : 6); expect(x.partner).toBe(d === 'hard' ? 8 : 7);
      expect(x.bowlers.reduce((n, w) => n + w.balls, 0)).toBe(270);
      expect(x.batters.every((w) => w.fours * 4 + w.sixes * 6 <= w.runs)).toBe(true);
    }
  });
});

describe('bowling limits', () => {
  it('nobody exceeds 10 overs or bowls two in a row, and there is always a legal bowler', () => {
    for (let s = 0; s < 300; s++) {
      const m = new Match('medium', s); let last = m.setup.lastBowler, over = -1;
      while (m.phase !== 'over') {
        const { newOver } = m.prepare();
        if (newOver) { over++; expect(m.bowlerId).not.toBe(last); last = m.bowlerId; }
        if (!m.play('forwardDefence')) m.run(0);
        expect(m.bowlers.every((b) => b.balls <= 60)).toBe(true);
      }
      expect(over).toBeGreaterThanOrEqual(0);
    }
  });
  it('will not pick a bowler who strands the innings', () => {
    // A has 3, B has 1: A must bowl now or there is no legal finish.
    expect(legalBowlers({ A: 2, B: 1 }, null, 3)).toEqual(['A']);
    expect(canFinish({ A: 3 }, null, 3)).toBe(false);
  });
  it('a spinner never bowls a bouncer', () => {
    let spin = 0;
    for (let s = 0; s < 400; s++) for (const h of playOut(new Match('easy', s), new SensibleBot()).history) if (h.delivery.kind === 'spin') { spin++; expect(h.delivery.type).not.toBe('bouncer'); expect(h.delivery.length).not.toBe('short'); }
    expect(spin).toBeGreaterThan(200);
  });
});

describe('fields', () => {
  it('are always legal', () => {
    for (let s = 0; s < 300; s++) for (const h of playOut(new Match('hard', s), s % 2 ? new SensibleBot() : new RandomBot(new Rng(s))).history) expect(fieldErrors(h.field)).toEqual([]);
  });
  it('spread for the set batter, attack the tail, squeeze late', () => {
    expect(chooseMode(view({})).mode).toBe('spread');
    expect(chooseMode(view({ strikerSkill: 0.4, partnerSkill: 0.9 })).mode).toBe('attack');
    expect(chooseMode(view({ ballsLeftInOver: 1 })).mode).toBe('squeeze');
    expect(chooseMode(view({ runsNeeded: 2 })).mode).toBe('squeeze');
  });
  it('react to a repeated shot', () => {
    const base = ['longOn', 'longOff', 'deepMidwicket', 'deepCover', 'fineLeg', 'point', 'extraCover', 'midwicket', 'shortThird'];
    const r = adapt(base, Array(5).fill({ shot: 'squareCut', lofted: true, runs: 4 }), 1, new Rng(1));
    expect(r.slots).toContain('deepPoint'); expect(r.slots.filter(isDeep).length).toBeLessThanOrEqual(5); expect(r.note).not.toBe('');
  });
  it('a gap scores better than a fielder, and lofting at a deep fielder is riskier', () => {
    const m = new Match('medium', 4); m.prepare();
    const f = m.field, P = (id: string) => ALL_PLAYERS[id], rng = new Rng(3);
    const inner = f.spots.find((s) => !s.deep && s.slot !== 'bowler' && s.slot !== 'keeper')!, deep = f.spots.find((s) => s.deep)!;
    expect(resolveHit(groundPath(angleTo(inner), 24), f, P, rng).kind).toBe('fielded');
    const angles = Array.from({ length: 360 }, (_, i) => i - 180);
    const gap = angles.sort((a, b) => Math.min(...f.spots.map((s) => Math.abs(angleTo(s) - b))) - Math.min(...f.spots.map((s) => Math.abs(angleTo(s) - a))))[0];
    expect(resolveHit(groundPath(gap, 32), f, P, rng).kind).toBe('four');
    const caught = (a: number) => { let n = 0; for (let i = 0; i < 300; i++) if (resolveHit(aerialPath(a, ropeDistance(a) - 6, 3.2), f, P, rng).kind === 'caught') n++; return n; };
    expect(caught(angleTo(deep))).toBeGreaterThan(caught(gap) + 80);
    expect(Object.keys(SLOTS).length).toBeGreaterThan(15);
  });
});
