import { describe, expect, it } from 'vitest';
import { SensibleBot } from '../src/engine/bots';
import { Match } from '../src/engine/match';
import type { FieldSetting } from '../src/engine/types';
import { brief, moves, plan } from '../src/ui/brief';
import { defaults, sanitise, wonDay } from '../src/storage/store';

describe('words after a ball, and the field', () => {
  it('never says "Good match", always explains a wicket or a poor shot, and is short on a good one', () => {
    const seen = new Set<string>(); let quiet = 0, balls = 0, moved = 0;
    for (let i = 0; i < 120; i++) {
      const m = new Match('medium', i * 17 + 3), bot = new SensibleBot({ noise: 3 }); let was: FieldSetting | null = null;
      while (!m.result) {
        const { field } = m.prepare(), mv = moves(was, field); if (!was) expect(mv).toEqual([]); if (mv.length) moved++; expect(moves(field, field)).toEqual([]); expect(plan(field).split(' ').length).toBeLessThanOrEqual(5); was = field;
        const c = bot.shot(m); if (!m.play(c.shot, c.lofted, c.punch)) { if (m.phase === 'review') m.review(true); else m.run(bot.runs(m)); }
        const r = m.history[m.history.length - 1], b = brief(r); balls++; if (!b) quiet++; seen.add(b.replace(/[A-Z][a-z]+/g, '')); expect(b).not.toMatch(/Good match/i); expect(b).not.toMatch(/^[a-z,. ]|\.\.|undefined/); if (r.wicket || r.tier !== 'sensible') expect(b.length, r.explain).toBeGreaterThan(5);
      }
    }
    expect(quiet / balls).toBeGreaterThan(0.3); expect(moved).toBeGreaterThan(20); if (process.env.SAY) console.log([...seen].slice(0, 70).join('\n'), quiet / balls, moved / balls);
  }, 30000);
});

describe('days won in a row', () => {
  it('counts a run, breaks it on a missed day, and reads old records', () => {
    let s = defaults().career.daily; for (const d of ['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-03', '2026-03-03']) s = wonDay(s, d);
    expect(s).toEqual({ wins: 4, run: 1, best: 3, last: '2026-03-03' });
    const day = (date: string, result: string) => ({ date, result, difficulty: 'easy', need: 30, text: '' });
    const old = sanitise({ days: [day('2026-01-02', 'win'), day('2026-01-01', 'win'), day('2026-01-03', 'loss')] }); expect(old.career.daily).toEqual({ wins: 2, run: 2, best: 2, last: '2026-01-02' }); expect(old.days).toHaveLength(3);
    expect(sanitise({ career: { daily: 'junk' } }).career.daily).toEqual({ wins: 0, run: 0, best: 0, last: '' }); expect(sanitise(JSON.parse(JSON.stringify(old)))).toEqual(old);
  });
});
