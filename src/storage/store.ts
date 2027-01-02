import { CONFIG } from '../engine/config';
import { SHOTS } from '../engine/shots';
import type { Played } from '../engine/style';
import type { Difficulty, Result } from '../engine/types';

export type Advice = 'before' | 'after' | 'off';
export interface Settings { master: number; crowd: number; effects: number; muted: boolean; speech: boolean; quality: 'high' | 'low'; replays: boolean; /** When the best shot is named: before the shot, afterwards, or never. */ advice: Advice; lastDifficulty: Difficulty; /** The first-over tips already given. */ tips: Tip[]; /** How much the game is slowed, from 0 to 0.3. */ slow: number }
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
  settings: { master: 0.8, crowd: 0.7, effects: 0.9, muted: false, speech: true, quality: 'high', replays: true, advice: 'before', lastDifficulty: 'medium', tips: [], slow: 0 },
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

/** A career from anything at all. */
function readCareer(raw: unknown, days: Day[]): Career {
  const c = obj(raw), by = obj(c.by), hs = obj(c.highScore);
  return {
    total: readTally(c.total), by: { easy: readTally(by.easy), medium: readTally(by.medium), hard: readTally(by.hard) },
    finishes: (Array.isArray(c.finishes) ? c.finishes : []).map(obj).filter((f) => LEVELS.includes(f.difficulty as Difficulty)).slice(0, 5)
      .map((f) => ({ difficulty: f.difficulty as Difficulty, needed: count(f.needed), wickets: count(f.wickets), ballsLeft: count(f.ballsLeft), date: text(f.date) })),
    highScore: text(hs.name) ? { name: text(hs.name), runs: count(hs.runs), balls: count(hs.balls) } : null, mostSixes: count(c.mostSixes), mostRuns: count(c.mostRuns), daily: readStreak(c.daily, days),
  };
}

/** Rebuilds a valid save from anything at all: unknown, damaged or half-written data falls back field by field. */
export function sanitise(raw: unknown): Saved {
  const d = defaults(), r = obj(raw), s = obj(r.settings);
  const days = (Array.isArray(r.days) ? r.days : []).map(obj).filter((x) => /^\d{4}-\d\d-\d\d$/.test(text(x.date)) && LEVELS.includes(x.difficulty as Difficulty) && ['win', 'loss', 'tie', 'playing', 'left'].includes(x.result as string)).slice(-14)
    .map((x) => ({ date: text(x.date), difficulty: x.difficulty as Difficulty, need: count(x.need), result: x.result as Day['result'], text: text(x.text) })).sort((a, b) => a.date.localeCompare(b.date));
  return {
    settings: {
      master: unit(s.master, d.settings.master), crowd: unit(s.crowd, d.settings.crowd), effects: unit(s.effects, d.settings.effects), muted: bool(s.muted, false), speech: bool(s.speech, true),
      quality: s.quality === 'low' ? 'low' : 'high', replays: bool(s.replays, true), advice: s.advice === 'after' || s.advice === 'off' ? s.advice : 'before', lastDifficulty: LEVELS.includes(s.lastDifficulty as Difficulty) ? (s.lastDifficulty as Difficulty) : 'medium',
      slow: Math.min(0.3, unit(s.slow, 0)),
      // Saves from before the tips: anyone who has played, or read the rules, knows all this already.
      tips: Array.isArray(s.tips) ? TIPS.filter((t) => (s.tips as unknown[]).includes(t)) : s.briefed === true || readTally(obj(r.career).total).matches ? [...TIPS] : [],
    },
    career: readCareer(r.career, days),
    days,
  };
}

const rank = (f: Finish) => LEVELS.indexOf(f.difficulty) * 1000 + f.ballsLeft * 10 + f.wickets;

/** One finished match, as the career keeps it. */
export interface Line { kind: 'match'; id: string; at: number; m: MatchSummary; /** The date, when it was that day's one attempt, and how the card put it. */ daily?: string; text?: string; played?: Played }
/** A career from before matches were kept one by one. */
interface Base { kind: 'before'; id: string; at: number; career: Career }
export type Paper = Line | Base | { kind: 'reset'; id: string; at: number };
interface Log { lines: Line[]; bases: Base[]; /** When the career was last erased. Nothing from before that counts. */ reset: number }
const LOG = '/log', num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v), good = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{1,60}$/.test(v), nums = (v: unknown, n: number) => Array.isArray(v) && v.length === n && v.every(num);
function readPlayed(v: unknown): Played | undefined {
  const o = obj(v), b = obj(o.bold); if (![o.balls, o.lofted, o.rope, o.ran, o.stayed, o.dared, o.runOuts].every(num) || !nums(o.where, 4)) return undefined;
  return { balls: count(o.balls), lofted: count(o.lofted), rope: count(o.rope), ran: count(o.ran), stayed: count(o.stayed), dared: count(o.dared), runOuts: count(o.runOuts), where: o.where as Played['where'], shots: Object.fromEntries(Object.entries(obj(o.shots)).filter(([k, x]) => Object.hasOwn(SHOTS, k) && nums(x, 3))) as Played['shots'], ...(num(b.offered) && num(b.taken) ? { bold: { offered: count(b.offered), taken: count(b.taken) }, choices: num(o.choices) ? o.choices : 0 } : {}) };
}
function readLog(raw: unknown[], reset: number): Log {
  const l: Log = { lines: [], bases: [], reset }; for (const x of raw.map(obj)) if (x.kind === 'reset' && num(x.at)) l.reset = Math.max(l.reset, x.at);
  for (const x of raw.map(obj)) {
    if (!good(x.id) || !num(x.at) || x.at <= l.reset) continue;
    if (x.kind === 'before') { if (!l.bases.some((b) => b.id === x.id)) l.bases.push({ kind: 'before', id: x.id, at: x.at, career: readCareer(x.career, []) }); continue; }
    const m = obj(x.m), b = obj(m.best); if (x.kind !== 'match' || !LEVELS.includes(m.difficulty as Difficulty) || !['win', 'loss', 'tie'].includes(m.result as string)) continue;
    const line: Line = { kind: 'match', id: x.id, at: x.at, m: { difficulty: m.difficulty as Difficulty, result: m.result as Result, needed: count(m.needed), wicketsLeft: count(m.wicketsLeft), ballsLeft: count(m.ballsLeft), sixes: count(m.sixes), runsScored: count(m.runsScored), best: { name: text(b.name), runs: count(b.runs), balls: count(b.balls) }, date: text(m.date) } };
    if (/^\d{4}-\d\d-\d\d$/.test(text(x.daily))) { line.daily = text(x.daily); line.text = text(x.text); } const p = readPlayed(x.played); if (p) line.played = p;
    const i = l.lines.findIndex((y) => y.id === line.id); if (i < 0) l.lines.push(line); else if (p?.bold && !l.lines[i].played?.bold) l.lines[i] = line;
  }
  l.lines.sort((a, b) => a.at - b.at); return l;
}
/** Adds a finished match to a career. */
function add(c: Career, m: MatchSummary, daily?: string) {
  const k = m.result === 'win' ? 'wins' : m.result === 'tie' ? 'ties' : 'losses';
  for (const t of [c.total, c.by[m.difficulty]]) { t.matches++; t[k]++; }
  if (m.result === 'win') { c.finishes.push({ difficulty: m.difficulty, needed: m.needed, wickets: m.wicketsLeft, ballsLeft: m.ballsLeft, date: m.date }); trim(c); if (daily) c.daily = wonDay(c.daily, daily); }
  if (!c.highScore || m.best.runs > c.highScore.runs) c.highScore = { ...m.best };
  c.mostSixes = Math.max(c.mostSixes, m.sixes); c.mostRuns = Math.max(c.mostRuns, m.runsScored);
}
const trim = (c: Career) => { c.finishes.sort((a, b) => rank(b) - rank(a)); c.finishes.length = Math.min(5, c.finishes.length); };
/** The whole career, from every match kept and what there was before. */
function careerOf(l: Log): Career {
  const c = defaults().career;
  for (const { career: b } of l.bases) {
    for (const [t, u] of [[c.total, b.total], ...LEVELS.map((d) => [c.by[d], b.by[d]])]) { t.matches += u.matches; t.wins += u.wins; t.losses += u.losses; t.ties += u.ties; }
    c.finishes.push(...b.finishes.map((f) => ({ ...f }))); trim(c); if (b.highScore && (!c.highScore || b.highScore.runs > c.highScore.runs)) c.highScore = { ...b.highScore };
    c.mostSixes = Math.max(c.mostSixes, b.mostSixes); c.mostRuns = Math.max(c.mostRuns, b.mostRuns); const late = b.daily.last > c.daily.last ? b.daily : c.daily; c.daily = { wins: c.daily.wins + b.daily.wins, run: late.run, last: late.last, best: Math.max(c.daily.best, b.daily.best) };
  }
  for (const x of l.lines) add(c, x.m, x.daily); return c;
}
const newId = () => `${Date.now().toString(36)}-${Math.floor(Math.random() * 2 ** 32).toString(36)}`;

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
    this.data = sanitise(raw); this.openLog();
  }
  static open(): Store { let b: Storage | null = null; try { b = window.localStorage; } catch { b = null; } return new Store(b); }
  save() { try { if (!this.backend) throw new Error('no storage'); this.backend.setItem(CONFIG.storageKey, JSON.stringify(this.data)); this.available = true; } catch { this.available = false; } }
  set(s: Partial<Settings>) { Object.assign(this.data.settings, s); this.save(); }
  private log: Log = { lines: [], bases: [], reset: 0 };
  /** Called when the career changes, and with true when it was erased. */
  onCareer: (reset: boolean) => void = () => {};
  private openLog() {
    let raw: unknown = null; try { const s = this.backend?.getItem(CONFIG.storageKey + LOG); raw = s ? JSON.parse(s) : null; } catch { raw = null; }
    if (raw) { const o = obj(raw); this.log = readLog(Array.isArray(o.papers) ? o.papers : [], num(o.reset) ? o.reset : 0); const c = careerOf(this.log); if (c.total.matches >= this.data.career.total.matches) { this.data.career = c; return; } }
    // From before matches were kept one by one, or the list was damaged: what the career says stands, and is built on from here.
    if (this.data.career.total.matches || this.data.career.daily.wins) { this.log = { lines: [], bases: [{ kind: 'before', id: newId(), at: Date.now(), career: structuredClone(this.data.career) }], reset: this.log.reset }; this.saveLog(); }
  }
  private saveLog() { try { this.backend?.setItem(CONFIG.storageKey + LOG, JSON.stringify({ reset: this.log.reset, papers: [...this.log.bases, ...this.log.lines] })); } catch { /* the career itself is saved apart from this */ } }
  /** Everything the career is made of, to be copied elsewhere. */
  papers(): Paper[] { return [...(this.log.reset ? [{ kind: 'reset' as const, id: 'reset', at: this.log.reset }] : []), ...this.log.bases, ...this.log.lines]; }
  /** Takes in what another copy has. True if that changed anything. */
  adopt(papers: unknown[]): boolean {
    const was = JSON.stringify(this.log), l = readLog([...this.log.bases, ...this.log.lines, ...papers], this.log.reset); if (JSON.stringify(l) === was) return false;
    this.log = l; this.data.career = careerOf(l);
    for (const x of l.lines) if (x.daily && !this.day(x.daily)) this.data.days.push({ date: x.daily, difficulty: x.m.difficulty, need: x.m.needed, result: x.m.result, text: x.text ?? '' });
    this.data.days.sort((a, b) => a.date.localeCompare(b.date)); this.data.days = this.data.days.slice(-14); this.save(); this.saveLog(); return true;
  }
  record(m: MatchSummary, more: { id?: string; daily?: string; text?: string; played?: Played } = {}) {
    const id = more.id ?? newId(); if (this.log.lines.some((x) => x.id === id)) return;
    const line: Line = { kind: 'match', id, at: Math.max(Date.now(), this.log.reset + 1), m, ...(more.daily ? { daily: more.daily, text: more.text ?? '' } : {}), ...(more.played ? { played: more.played } : {}) };
    this.log.lines.push(line); add(this.data.career, m, more.daily); this.save(); this.saveLog(); this.onCareer(false);
  }
  /** Adds what looking back on a match found. */
  look(id: string, p: Played) { const x = this.log.lines.find((l) => l.id === id); if (!x) return; x.played = p; this.saveLog(); this.onCareer(false); }
  /** How each match was batted, for the summary of the player's style. The last hundred, so that it follows them as they change. */
  get played(): Played[] { return this.log.lines.flatMap((l) => (l.played ? [l.played] : [])).slice(-100); }
  /** The attempt already made at that date's chase, if there is one. */
  day(date: string): Day | null { return this.data.days.find((d) => d.date === date) ?? null; }
  /** Notes an attempt, or how it ended. */
  setDay(d: Day) { if (d.result === 'win') this.data.career.daily = wonDay(this.data.career.daily, d.date); const l = this.data.days, i = l.findIndex((x) => x.date === d.date); if (i < 0) l.push(d); else l[i] = d; l.sort((a, b) => a.date.localeCompare(b.date)); this.data.days = l.slice(-14); this.save(); }
  /** An attempt given up for something else, or by leaving, stays used. */
  leaveDays(except: string | null = null) { for (const d of this.data.days) if (d.result === 'playing' && d.date !== except) d.result = 'left'; this.save(); }
  /** An attempt whose match can no longer be found was lost by no fault of the player, so it may be made again. */
  freeDays() { const n = this.data.days.length; this.data.days = this.data.days.filter((d) => d.result !== 'playing'); if (this.data.days.length !== n) this.save(); }
  /** Today's attempt stays used, so clearing the record is no way to a second one. */
  resetCareer(today = '') { this.data.career = defaults().career; this.data.days = this.data.days.filter((d) => d.date === today); this.log = { lines: [], bases: [], reset: Date.now() }; this.save(); this.saveLog(); this.onCareer(true); }
}
