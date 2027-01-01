import { describe, expect, it } from 'vitest';
import { SensibleBot } from '../src/engine/bots';
import { costWords, faultOf } from '../src/engine/fault';
import { Match } from '../src/engine/match';
import { classify } from '../src/engine/shots';
import { brief } from '../src/ui/brief';

describe('mistakes you can see', () => {
  it('names only what really cost the shot, and the body and the words agree', () => {
    const seen = new Set<string>(); let poor = 0;
    for (const level of ['easy', 'medium', 'hard'] as const) for (let i = 0; i < 40; i++) {
      const m = new Match(level, i * 13 + 1), bot = new SensibleBot({ noise: 3 });
      while (!m.result) {
        m.prepare(); const c = bot.shot(m); if (!m.play(c.shot, c.lofted, c.punch)) { if (m.phase === 'review') m.review(true); else m.run(bot.runs(m)); }
        const r = m.history[m.history.length - 1], f = faultOf(r.cost, r.shot, r.delivery), w = costWords(r.cost, r.shot, r.delivery), fit = classify(r.shot, r.delivery);
        if (!['mistimed', 'edge', 'miss'].includes(r.contact)) { expect(r.cost).toBeUndefined(); continue; }
        poor++; if (!r.cost) { expect(f).toBeNull(); expect(w).toBe(''); continue; } seen.add(r.cost);
        if (r.cost === 'loft') expect(r.lofted).toBe(true);
        if (r.cost === 'length') { expect(fit.lengthFit).toBeLessThan(0.95); expect(fit.lengthFit).toBeLessThanOrEqual(fit.lineFit); }
        if (r.cost === 'line') { expect(fit.lineFit).toBeLessThan(0.95); expect(fit.lineFit).toBeLessThan(fit.lengthFit); }
        if (f === 'foot') { expect(['good', 'back', 'short']).toContain(r.delivery.length); expect(w).toMatch(/foot/); }
        if (f === 'head') expect(w).toMatch(/head/); if (f === 'hand') expect(w).toMatch(/hand/);
        expect(w.split(' ').length).toBeLessThanOrEqual(5); if (r.wicket?.how !== 'run out' && !r.appeal?.by && !/umpire/i.test(r.explain)) { const b = brief(r); expect(b.toLowerCase()).toContain(w); expect(b).not.toMatch(/: .*: (foot|head|bottom)/); if (/drop|overthrow|wild throw|lucky/i.test(b)) expect(b.toLowerCase().indexOf(w)).toBeLessThan(b.search(/drop|overthrow|wild throw|lucky/i)); }
        expect(r.shot).not.toBe('leave');
      }
    }
    expect(poor).toBeGreaterThan(300); for (const k of ['length', 'line', 'loft']) expect(seen).toContain(k);
  }, 30000);
});
