import { describe, expect, it } from 'vitest';
import { SensibleBot } from '../src/engine/bots';
import { Match } from '../src/engine/match';
import { rerun, type Choice } from '../src/engine/rerun';

/** A match in which every overthrow on offer is taken, or none is. */
function play(seed: number, take: boolean, rules?: number) {
  const m = new Match('medium', seed, undefined, rules), bot = new SensibleBot({ noise: 1 }), log: Choice[] = [];
  while (!m.result) {
    m.prepare(); const c = bot.shot(m), x: Choice = { shot: c.shot, lofted: c.lofted, ...(c.punch ? { punch: true } : {}) }; log.push(x); if (m.play(c.shot, c.lofted, c.punch)) continue;
    if (m.phase === 'review') { m.review((x.review = false)); continue; } x.run = bot.runs(m); m.call(x.run); const w = m.wild(); if (w && !w.saved) { x.more = take; m.another(take); } m.complete();
  }
  return { m, log };
}

describe('overthrows', () => {
  it('are rare, add one run at most, and can cost a wicket', () => {
    let wild = 0, saved = 0, took = 0, out = 0; const N = 500;
    for (let i = 0; i < N; i++) for (const r of play(i * 31 + 7, true).m.history) {
      const w = r.overthrow; if (!w) continue; wild++; expect(r.hit!.kind).toBe('fielded'); expect(r.runsAttempted).toBeGreaterThan(0); expect(r.sentBack).toBe(0);
      if (w.saved) { saved++; expect(w.took).toBeUndefined(); expect(r.batRuns).toBe(r.runsAttempted); expect(r.explain).toMatch(/backed up by/); continue; }
      took++; if (w.out) { out++; expect(r.wicket?.how).toBe('run out'); expect(r.batRuns).toBe(r.runsAttempted); expect(r.throwEnd).toBe(w.end); } else { expect(r.batRuns).toBe(r.runsAttempted + 1); expect(r.wicket).toBeNull(); }
    }
    expect(wild / N).toBeGreaterThan(0.15); expect(wild / N).toBeLessThan(0.5); expect(saved).toBeGreaterThan(20); expect(took).toBeGreaterThan(50); expect(out).toBeGreaterThan(3);
  }, 60000);
  it('rebuild exactly, taken or not, and are not in matches begun before them', () => {
    for (let i = 0; i < 60; i++) for (const take of [true, false]) { const { m, log } = play(i * 7 + 1, take); expect(JSON.stringify(rerun('medium', i * 7 + 1, log).match.history)).toBe(JSON.stringify(m.history)); }
    for (let i = 0; i < 60; i++) expect(play(i * 7 + 1, true, 7).m.history.some((r) => r.overthrow)).toBe(false);
  }, 60000);
  it('leave the strike where the runs put it', () => {
    for (let i = 0; i < 300; i++) for (const r of play(i * 31 + 7, true).m.history) if (r.overthrow?.took && !r.wicket) expect(r.strikerAfter === r.striker).toBe((r.batRuns % 2 === 0) !== r.endOfOver);
  }, 60000);
});
