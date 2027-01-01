import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Commentary } from '../src/commentary/commentary';
import { bowl } from '../src/engine/bowling';
import { SensibleBot, playOut } from '../src/engine/bots';
import { CONFIG } from '../src/engine/config';
import { Match } from '../src/engine/match';
import { ALL_PLAYERS, UMBRAL } from '../src/engine/players';
import { Rng } from '../src/engine/rng';
import { STUMPS_Z } from '../src/engine/trajectory';
import { Flight } from '../src/render/flight';
import { defaults, sanitise, Store, type MatchSummary } from '../src/storage/store';

const memory = (init: string | null = null) => { const o: Record<string, string> = init === null ? {} : { 'the-chase/v1': init }; return { getItem: (k: string) => o[k] ?? null, setItem: (k: string, x: string) => { o[k] = x; }, removeItem: (k: string) => { delete o[k]; }, get value() { return o['the-chase/v1'] ?? null; } }; };
const won: MatchSummary = { difficulty: 'hard', result: 'win', needed: 55, wicketsLeft: 2, ballsLeft: 1, sixes: 4, runsScored: 56, best: { name: 'Joss Everwend', runs: 120, balls: 98 }, date: '2026-01-02' };

describe('saved data', () => {
  it('falls back to defaults for missing, broken or absurd data', () => {
    for (const bad of [null, '', '{', 'null', '[]', '42', '{"settings":[],"career":"x"}', '{"career":{"total":{"wins":-3,"losses":"many"},"finishes":[1,null,{"difficulty":"silly"}]}}']) expect(new Store(memory(bad)).data).toEqual(defaults());
  });
  it('keeps the good fields of a half-broken save', () => {
    const s = sanitise({ settings: { master: 5, muted: true, quality: 'ultra' }, career: { total: { matches: 99, wins: 2, losses: 1, ties: 0 }, mostSixes: 7 } });
    expect(s.settings).toMatchObject({ master: 1, muted: true, quality: 'high' }); expect(s.career.total.matches).toBe(3); expect(s.career.mostSixes).toBe(7);
  });
  it('records results, reloads them and resets only the career', () => {
    const m = memory(), s = new Store(m); s.set({ muted: true }); s.record(won); s.record({ ...won, result: 'loss', sixes: 6, best: { name: 'A', runs: 9, balls: 9 } }); s.record({ ...won, difficulty: 'easy', result: 'tie' });
    const r = new Store(m); expect(r.data.career.total).toEqual({ matches: 3, wins: 1, losses: 1, ties: 1 }); expect(r.data.career.by.hard).toEqual({ matches: 2, wins: 1, losses: 1, ties: 0 });
    expect(r.data.career).toMatchObject({ mostSixes: 6, mostRuns: 56, highScore: { runs: 120 } }); expect(r.data.career.finishes).toHaveLength(1);
    r.resetCareer(); expect(new Store(m).data.career).toEqual(defaults().career); expect(new Store(m).data.settings.muted).toBe(true);
  });
  it('survives a browser that refuses storage', () => {
    const s = new Store({ getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('full'); }, removeItem: () => {} }); s.record(won); expect(s.available).toBe(false); expect(s.data.career.total.wins).toBe(1); expect(new Store(null).available).toBe(false);
  });
});

describe('commentary', () => {
  const ALL = Object.values(ALL_PLAYERS).map((p) => p.name.split(' ').slice(-1)[0]);
  it('has a finished line for every ball of many matches, varied and without gaps', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const m = new Match((['easy', 'medium', 'hard'] as const)[seed % 3], seed), bot = new SensibleBot(), rng = new Rng(seed), c = new Commentary(() => rng.next()), lines: string[] = [];
      while (!m.result) { m.prepare(); const s = bot.shot(m); const r = m.play(s.shot, s.lofted, s.punch) ?? m.run(bot.runs(m)); lines.push(c.ball(m, r)); }
      for (const l of lines) { expect(l.length).toBeGreaterThan(8); expect(l).not.toMatch(/\{|\}|undefined|NaN| {2}/); }
      for (let i = 1; i < lines.length; i++) expect(lines[i]).not.toBe(lines[i - 1]);
    }
  });
  it('does not keep saying the same thing, or keep reading out the sum', () => {
    const rng = new Rng(5), c = new Commentary(() => rng.next()), heard: string[] = []; let sums = 0;
    for (let seed = 0; seed < 60; seed++) { const m = new Match((['easy', 'medium', 'hard'] as const)[seed % 3], seed), bot = new SensibleBot(); const names = new RegExp(ALL.join('|'), 'g'); while (!m.result) { m.prepare(); const s = bot.shot(m); let r = m.play(s.shot, s.lofted, s.punch); while (!r) r = (m.phase as string) === 'review' ? m.review(bot.review(m)) : m.run(bot.runs(m)); const l = c.ball(m, r); if (/\d+ (runs? )?(needed )?(from|off) \d+|\d+ to get/.test(l)) sums++; heard.push(l.replace(names, 'X').replace(/\d+/g, 'N')); } }
    let again = 0; heard.forEach((l, i) => { if (heard.slice(Math.max(0, i - 25), i).includes(l)) again++; });
    expect(again / heard.length).toBeLessThan(0.03); expect(sums / heard.length).toBeLessThan(0.2);
  });
  it('says they turned back after a call was changed, and never that they stayed put', () => {
    let seen = 0; const words = new Set<string>();
    for (let seed = 1; seed < 400; seed++) for (const n of [1, 2]) {
      const m = new Match('medium', seed); m.prepare(); if (m.play('flick', false) || m.options.length < n) continue; m.call(n); m.sendBack(n, 1, { striker: { dist: 1, turning: true }, nonStriker: { dist: 1, turning: true } }); const r = m.complete(); if (r.wicket || r.hit!.dropped || r.hit!.kind !== 'fielded') continue;
      const l = new Commentary(() => (seed % 10) / 10).ball(m, r); seen++; words.add(l); expect(l).toMatch(/back|again/i); expect(l).not.toMatch(/stay put|says no|decide against/);
    }
    expect(seen).toBeGreaterThan(50); expect(words.size).toBeGreaterThan(3);
  });
  it('never touches the match random source', () => { const a = playOut(new Match('hard', 9), new SensibleBot()), b = new Match('hard', 9), bot = new SensibleBot(), c = new Commentary(); while (!b.result) { b.prepare(); const s = bot.shot(b); c.ball(b, b.play(s.shot, s.lofted, s.punch) ?? (b.phase === 'review' ? b.review(bot.review(b)) : b.run(bot.runs(b)))); } expect(b.history.map((h) => h.symbol)).toEqual(a.history.map((h) => h.symbol)); });
});

describe('delivery flight in 3D', () => {
  it('pitches and reaches the stumps exactly where the engine says', () => {
    const rng = new Rng(4);
    for (const p of UMBRAL.players.filter((x) => x.bowl)) for (let i = 0; i < 150; i++) {
      const d = bowl(ALL_PLAYERS[p.id].bowl!, { mode: 'spread', legBias: 0, striker: ALL_PLAYERS.h4, controlShift: 0, freeHit: false }, rng), f = new Flight(d, new THREE.Vector3(0.4, 2.15, -8.6)), e = f.at(f.tStumps);
      expect(e.z).toBeCloseTo(STUMPS_Z, 3); expect(e.x).toBeCloseTo(d.x, 3); expect(e.y).toBeCloseTo(Math.max(0.036, d.height), 2);
      if (f.pitch) expect(f.pitch.z).toBeCloseTo(STUMPS_Z - d.pitchM, 5);
      for (let t = 0; t < f.tStumps; t += 0.02) expect(f.at(t).y).toBeGreaterThanOrEqual(0.035);
    }
  });
  it('keeps the boundary inside the ground', () => expect(CONFIG.fielding.boundary).toBeGreaterThan(60));
});
