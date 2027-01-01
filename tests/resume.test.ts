import { describe, expect, it } from 'vitest';
import { SensibleBot } from '../src/engine/bots';
import { Match } from '../src/engine/match';
import type { Choice } from '../src/engine/rerun';
import { Rng } from '../src/engine/rng';
import { certainOut, SHOT_IDS } from '../src/engine/shots';
import type { Difficulty } from '../src/engine/types';
import { Resume, type Resumed } from '../src/storage/resume';

const store = () => { const d = new Map<string, string>(); return { d, getItem: (k: string) => d.get(k) ?? null, setItem: (k: string, v: string) => void d.set(k, v), removeItem: (k: string) => void d.delete(k) }; };
const KEY = 'the-chase/match/v1', LV: Difficulty[] = ['easy', 'medium', 'hard'];
const from = { striker: { dist: 5.123456789, turning: true }, nonStriker: { dist: 4.2, turning: true } };
/** Plays until `stop` balls are done, noting the choices as the game does. */
function playTo(m: Match, log: Choice[], stop: number, rng: Rng) {
  const bot = new SensibleBot();
  while (!m.result && m.history.length < stop) {
    m.prepare(); const c: Choice = { ...bot.shot(m) }; log.push(c); if (m.play(c.shot, c.lofted, c.punch)) continue; if (m.phase === 'review') { c.review = bot.review(m); m.review(c.review); continue; }
    c.run = rng.int(0, m.options.length); m.call(c.run); if (c.run && rng.chance(0.4)) { c.change = { to: 'back', k: 1, u: 1.1, from }; m.sendBack(1, 1.1, from); } m.complete();
  }
}
const state = (m: Match) => JSON.stringify([m.runs, m.wickets, m.balls, m.striker, m.nonStriker, m.freeHit, m.batters, m.bowlers, m.extras, m.history, m.result, m.bowlerId]);

describe('picking up a match after a reload', () => {
  it('brings back the same match, and the same next ball', () => {
    for (let i = 0; i < 60; i++) {
      const m = new Match(LV[i % 3], 900 + i), log: Choice[] = [], s = store(); playTo(m, log, i % 25, new Rng(i)); if (m.result) continue;
      new Resume(s).keep('a', m, log, m.history.length); const k = new Resume(s).load() as Resumed;
      expect(state(k.match)).toBe(state(m)); expect(k.match.prepare()).toEqual(m.prepare()); expect(k.shown).toBe(m.history.length);
    }
  });
  it('counts a ball left at the run choice as no run', () => {
    let seen = 0;
    for (let i = 0; i < 40; i++) {
      const m = new Match('easy', 50 + i), s = store(); m.prepare(); if (m.play('straightDrive', false) || m.phase === 'review') continue; seen++;
      new Resume(s).keep('a', m, [{ shot: 'straightDrive', lofted: false }], 0); const k = new Resume(s).load() as Resumed;
      expect(k.choices[0].run).toBe(0); expect(k.match.history[0].batRuns).toBe(0); expect(k.match.phase).toBe('ready'); expect(k.shown).toBe(0);
    }
    expect(seen).toBeGreaterThan(5);
  });
  it('brings back a match that finished before its result was seen', () => {
    const m = new Match('hard', 77), log: Choice[] = [], s = store(); playTo(m, log, 99, new Rng(1)); new Resume(s).keep('a', m, log, m.history.length - 1);
    const k = new Resume(s).load() as Resumed; expect(k.match.result).toBe(m.result); expect(k.shown).toBe(m.history.length - 1);
  });
  it('drops a match that no longer adds up, and says so once', () => {
    const m = new Match('medium', 5), log: Choice[] = [], s = store(); playTo(m, log, 6, new Rng(2)); const r = new Resume(s); r.keep('a', m, log, 6);
    const o = JSON.parse(s.d.get(KEY)!) as { score: { runs: number } }; o.score.runs++; s.setItem(KEY, JSON.stringify(o)); expect(r.load()).toBe('changed'); expect(r.load()).toBeNull();
    for (const bad of ['{', '[]', '{"v":1}', JSON.stringify({ ...o, choices: [{ shot: 'constructor', lofted: false }] })]) { s.setItem(KEY, bad); expect(r.load()).toBe('changed'); }
  });
  it('plays on when storage is refused', () => { const m = new Match('easy', 1), no = () => { throw new Error('blocked'); }; const r = new Resume({ getItem: no, setItem: no, removeItem: no }); r.keep('a', m, [], 0); r.drop(); expect(r.load()).toBeNull(); });
});

it('fades exactly the shots that are out every time', () => {
  let faded = 0;
  for (let i = 0; i < 400; i++) for (const shot of SHOT_IDS) {
    const m = new Match(LV[i % 3], i); m.freeHit = i % 7 === 0; m.prepare(); const sure = certainOut(shot, m.delivery, m.freeHit); if (m.freeHit || m.delivery.noBall) expect(sure).toBe(false);
    if (sure) { faded++; const r = m.play(shot, false); /* Out, or an appeal that the umpire or the replay can still get in the way of. */ expect(m.phase === 'review' || !!r?.wicket || !!r?.appeal).toBe(true); }
  }
  expect(faded).toBeGreaterThan(300);
}, 60000);
