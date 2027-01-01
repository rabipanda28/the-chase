import { describe, expect, it } from 'vitest';
import { Commentary } from '../src/commentary/commentary';
import { playOut, SensibleBot } from '../src/engine/bots';
import { Match } from '../src/engine/match';
import { Rng } from '../src/engine/rng';
import type { Difficulty } from '../src/engine/types';
import { sanitise } from '../src/storage/store';

const LV: Difficulty[] = ['easy', 'medium', 'hard'];
describe('why the right shot got them out', () => {
  it('never calls it a good match, and gives a reason that is true', () => {
    const why = new Set<string>(); for (let i = 0; i < 1200; i++) for (const h of playOut(new Match(LV[i % 3], i), new SensibleBot()).history) {
      if (!h.wicket || h.wicket.how === 'run out' || h.tier !== 'sensible' || h.shot === 'leave') continue; expect(h.explain).not.toMatch(/^Good match/); const w = h.explain.match(/^(Risky in the air|Bad luck|\w+ is weak against (pace|spin)):/); expect(w, h.explain).toBeTruthy(); why.add(w![1].replace(/^\w+ is/, 'X is'));
      if (w![1] === 'Risky in the air') expect(h.lofted).toBe(true); if (w![2]) expect(w![2]).toBe(h.delivery.kind);
    }
    expect(why.size).toBeGreaterThanOrEqual(3);
  }, 60000);
});
describe('the risk of carrying on', () => {
  it('is the risk shown for the whole call at first, and only what is left after that', () => {
    let n = 0; for (let i = 0; i < 900; i++) { const m = new Match(LV[i % 3], i); m.prepare(); if (m.play('flick', false) || m.options.length < 2) continue; const [a, b] = m.options; m.call(2); expect(m.goingRisk(1)).toBeCloseTo(b.risk); const left = m.goingRisk(2); expect(left).toBeLessThanOrEqual(b.risk + 1e-9); expect(1 - (1 - a.risk) * (1 - left)).toBeCloseTo(b.risk); n++; } expect(n).toBeGreaterThan(50);
  });
  it('speaks of luck only when a risk of 40% or more was really taken and came off', () => {
    let lucky = 0; for (let i = 0; i < 1500; i++) { const m = new Match(LV[i % 3], i), r = new Rng(i); m.prepare(); if (m.play('flick', false) || m.phase === 'review') continue; const k = r.int(1, m.options.length); m.call(k); if (k > 1 && r.chance(0.4)) m.stopAt(1, 0.8); const x = m.complete(), said = /Lucky/.test(x.explain); expect(said).toBe(!x.wicket && x.risk >= 0.4); if (said) lucky++; if (x.runsAttempted === 1 && k > 1 && !x.wicket && said) expect(m.stopRisk).toBeTruthy(); }
    expect(lucky).toBeGreaterThan(10);
  });
});
describe('a tight last over', () => {
  it('builds only in the last over, while sixes could still win it', () => {
    let on = 0; for (let i = 0; i < 300; i++) { const m = new Match(LV[i % 3], i), b = new SensibleBot(), c = new Commentary(); while (!m.result) { const t = m.tense; expect(t).toBe(m.ballsLeft <= 6 && m.runsNeeded <= m.ballsLeft * 6); if (t) { on++; expect(c.before(m, false)).toMatch(new RegExp(`^${m.runsNeeded} to win\\. (Last ball|${m.ballsLeft} balls left)(, free hit)?\\.$`)); } m.prepare(); const s = b.shot(m); if (!m.play(s.shot, s.lofted, s.punch)) m.run(b.runs(m)); } expect(m.tense).toBe(false); } expect(on).toBeGreaterThan(200);
  });
});
it('remembers when advice is wanted, and falls back to before the shot', () => { expect(sanitise({ settings: { advice: 'off' } }).settings.advice).toBe('off'); expect(sanitise({ settings: { advice: 'x' } }).settings.advice).toBe('before'); });
