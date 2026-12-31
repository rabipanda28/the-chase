import { CONFIG } from '../engine/config';
import type { Difficulty, Result } from '../engine/types';

export type Advice = 'before' | 'after' | 'off';
export interface Settings { master: number; crowd: number; effects: number; muted: boolean; speech: boolean; quality: 'high' | 'low'; replays: boolean; /** When the best shot is named: before the shot, afterwards, or never. */ advice: Advice; lastDifficulty: Difficulty; /** The first-over tips already given. */ tips: Tip[] }
/** One short line each, said the first time it is of use. */
export const TIPS = ['shot', 'run', 'change', 'gold'] as const;
export type Tip = (typeof TIPS)[number];
export interface Tally { matches: number; wins: number; losses: number; ties: number }
export interface Finish { difficulty: Difficulty; needed: number; wickets: number; ballsLeft: number; date: string }
export interface Career { total: Tally; by: Record<Difficulty, Tally>; finishes: Finish[]; highScore: { name: string; runs: number; balls: number } | null; mostSixes: number; mostRuns: number; /** Today's chase: how many won, the days in a row won last, when, and the most in a row. */ daily: Streak }
export interface Streak { wins: number; run: number; best: number; last: string }
/** One day's chase. Only the first attempt is kept. 'playing' until it ends, 'left' if it was given up. */
export interface Day { date: string; difficulty: Difficulty; need: number; result: Result | 'playing' | 'left'; text: string }
export interface Saved { settings: Settings; career: Career; days: Day[] }
export interface MatchSummary { difficulty: Difficulty; result: Result; needed: number; wicketsLeft: number; ballsLeft: number; sixes: number; runsScored: number; best: { name: string; runs: number; balls: number }; date: string }

const tally = (): Tally => ({ matches: 0, wins: 0, losses: 0, ties: 0 });
export const defaults = (): Saved => ({
  settings: { master: 0.8, crowd: 0.7, effects: 0.9, muted: false, speech: true, quality: 'high', replays: true, advice: 'before', lastDifficulty: 'medium', tips: [] },
  career: { total: tally(), by: { easy: tally(), medium: tally(), hard: tally() }, finishes: [], highScore: null, mostSixes: 0, mostRuns: 0, daily: { wins: 0, run: 0, best: 0, last: '' } },
  days: [],
});

const LEVELS: Difficulty[] = ['easy', 'medium', 'hard'];
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
const unit = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const text = (v: unknown) => (typeof v === 'string' ? v.slice(0, 40) : '');
const readTally = (v: unknown): Tally => { const o = obj(v), w = count(o.wins), l = count(o.losses), t = count(o.ties); return { matches: w + l + t, wins: w, losses: l, ties: t }; };

/** Counts a won day. Days won one after another make a run. */
export function wonDay(s: Streak, date: string): Streak {
  if (date <= s.last) return s; const run = s.last && Date.parse(date) - Date.parse(s.last) === 864e5 ? s.run + 1 : 1;
  return { wins: s.wins + 1, run, best: Math.max(s.best, run), last: date };
}
const readStreak = (v: unknown, days: Day[]): Streak => {
  const o = obj(v); if (v === undefined) return days.filter((d) => d.result === 'win').reduce((s, d) => wonDay(s, d.date), { wins: 0, run: 0, best: 0, last: '' }); // From before this was kept: the days still on record are a start.
  return { wins: count(o.wins), run: count(o.run), best: count(o.best), last: /^\d{4}-\d\d-\d\d$/.test(text(o.last)) ? text(o.last) : '' };
};

/** Rebuilds a valid save from anything at all: unknown, damaged or half-written data falls back field by field. */
export function sanitise(raw: unknown): Saved {
  const d = defaults(), r = obj(raw), s = obj(r.settings), c = obj(r.career), by = obj(c.by), hs = obj(c.highScore);
  const days = (Array.isArray(r.days) ? r.days : []).map(obj).filter((x) => /^\d{4}-\d\d-\d\d$/.test(text(x.date)) && LEVELS.includes(x.difficulty as Difficulty) && ['win', 'loss', 'tie', 'playing', 'left'].includes(x.result as string)).slice(-14)
    .map((x) => ({ date: text(x.date), difficulty: x.difficulty as Difficulty, need: count(x.need), result: x.result as Day['result'], text: text(x.text) })).sort((a, b) => a.date.localeCompare(b.date));
  return {
    settings: {
      master: unit(s.master, d.settings.master), crowd: unit(s.crowd, d.settings.crowd), effects: unit(s.effects, d.settings.effects), muted: bool(s.muted, false), speech: bool(s.speech, true),
      quality: s.quality === 'low' ? 'low' : 'high', replays: bool(s.replays, true), advice: s.advice === 'after' || s.advice === 'off' ? s.advice : 'before', lastDifficulty: LEVELS.includes(s.lastDifficulty as Difficulty) ? (s.lastDifficulty as Difficulty) : 'medium',
      // Saves from before the tips: anyone who has played, or read the rules, knows all this already.
      tips: Array.isArray(s.tips) ? TIPS.filter((t) => (s.tips as unknown[]).includes(t)) : s.briefed === true || readTally(obj(r.career).total).matches ? [...TIPS] : [],
    },
    career: {
      total: readTally(c.total), by: { easy: readTally(by.easy), medium: readTally(by.medium), hard: readTally(by.hard) },
      finishes: (Array.isArray(c.finishes) ? c.finishes : []).map(obj).filter((f) => LEVELS.includes(f.difficulty as Difficulty)).slice(0, 5)
        .map((f) => ({ difficulty: f.difficulty as Difficulty, needed: count(f.needed), wickets: count(f.wickets), ballsLeft: count(f.ballsLeft), date: text(f.date) })),
      highScore: text(hs.name) ? { name: text(hs.name), runs: count(hs.runs), balls: count(hs.balls) } : null, mostSixes: count(c.mostSixes), mostRuns: count(c.mostRuns), daily: readStreak(c.daily, days),
    },
    days,
  };
}

const rank = (f: Finish) => LEVELS.indexOf(f.difficulty) * 1000 + f.ballsLeft * 10 + f.wickets;

export class Store {
  data: Saved;
  /** False when the browser refuses storage: the game still works, nothing is kept. */
  available = true;
  /** True when nothing had been saved before. */
  fresh = true;
  constructor(private backend: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null) {
    let raw: unknown = null;
    try { const s = backend?.getItem(CONFIG.storageKey); this.fresh = !s; raw = s ? JSON.parse(s) : null; } catch { raw = null; }
    if (!backend) this.available = false;
    this.data = sanitise(raw);
  }
  static open(): Store { let b: Storage | null = null; try { b = window.localStorage; } catch { b = null; } return new Store(b); }
  save() { try { if (!this.backend) throw new Error('no storage'); this.backend.setItem(CONFIG.storageKey, JSON.stringify(this.data)); this.available = true; } catch { this.available = false; } }
  set(s: Partial<Settings>) { Object.assign(this.data.settings, s); this.save(); }
  record(m: MatchSummary) {
    const c = this.data.career, k = m.result === 'win' ? 'wins' : m.result === 'tie' ? 'ties' : 'losses';
    for (const t of [c.total, c.by[m.difficulty]]) { t.matches++; t[k]++; }
    if (m.result === 'win') { c.finishes.push({ difficulty: m.difficulty, needed: m.needed, wickets: m.wicketsLeft, ballsLeft: m.ballsLeft, date: m.date }); c.finishes.sort((a, b) => rank(b) - rank(a)); c.finishes.length = Math.min(5, c.finishes.length); }
    if (!c.highScore || m.best.runs > c.highScore.runs) c.highScore = { ...m.best };
    c.mostSixes = Math.max(c.mostSixes, m.sixes); c.mostRuns = Math.max(c.mostRuns, m.runsScored); this.save();
  }
  /** The attempt already made at that date's chase, if there is one. */
  day(date: string): Day | null { return this.data.days.find((d) => d.date === date) ?? null; }
  /** Notes an attempt, or how it ended. */
  setDay(d: Day) { if (d.result === 'win') this.data.career.daily = wonDay(this.data.career.daily, d.date); const l = this.data.days, i = l.findIndex((x) => x.date === d.date); if (i < 0) l.push(d); else l[i] = d; l.sort((a, b) => a.date.localeCompare(b.date)); this.data.days = l.slice(-14); this.save(); }
  /** An attempt given up for something else, or by leaving, stays used. */
  leaveDays(except: string | null = null) { for (const d of this.data.days) if (d.result === 'playing' && d.date !== except) d.result = 'left'; this.save(); }
  /** An attempt whose match can no longer be found was lost by no fault of the player, so it may be made again. */
  freeDays() { const n = this.data.days.length; this.data.days = this.data.days.filter((d) => d.result !== 'playing'); if (this.data.days.length !== n) this.save(); }
  /** Today's attempt stays used, so clearing the record is no way to a second one. */
  resetCareer(today = '') { this.data.career = defaults().career; this.data.days = this.data.days.filter((d) => d.date === today); this.save(); }
}
