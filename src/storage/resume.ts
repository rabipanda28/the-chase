import type { Fork, Match } from '../engine/match';
import { restore, type Choice } from '../engine/rerun';
import { SHOTS } from '../engine/shots';
import type { Difficulty, ShotId } from '../engine/types';

/** A match in progress: its seed and every choice so far rebuild it exactly. `score` is what the player last saw, to check it by. */
export interface Unfinished { v: 1; id: string; difficulty: Difficulty; seed: number; /** Set when the balls have their own seed. */ balls?: number; /** The rules it began with. Missing in saves from before there was more than one set. */ rules?: number; /** The date, when it is the one attempt at that day's chase. */ daily?: string; /** Where it was gone back to, with new luck from there. */ forks?: Fork[]; /** How the match it went back into really ended. */ real?: string; choices: Choice[]; score: { n: number; runs: number; wickets: number; balls: number } }
export interface Resumed { id: string; daily: string | null; real: string; match: Match; choices: Choice[]; /** Balls whose result the player has already been shown. */ shown: number }

const KEY = 'the-chase/match/v1';
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const side = (v: unknown) => { const o = v as { dist?: unknown; turning?: unknown } | null; return !!o && num(o.dist) && typeof o.turning === 'boolean'; };
const choice = (v: unknown): v is Choice => {
  const c = v as Choice | null; if (!c || typeof c !== 'object' || !Object.hasOwn(SHOTS, c.shot as ShotId) || typeof c.lofted !== 'boolean' || (c.punch !== undefined && typeof c.punch !== 'boolean') || (c.run !== undefined && !num(c.run)) || (c.late !== undefined && !num(c.late)) || (c.review !== undefined && typeof c.review !== 'boolean')) return false;
  const x = c.change; return x === undefined || (!!x && (x.to === 'stop' || x.to === 'back') && num(x.k) && num(x.u) && !!x.from && side(x.from.striker) && side(x.from.nonStriker));
};
const forks = (v: unknown): v is Fork[] => Array.isArray(v) && v.every((f) => !!f && num((f as Fork).after) && num((f as Fork).seed));
const valid = (v: unknown): v is Unfinished => { const s = v as Unfinished | null; return !!s && typeof s === 'object' && s.v === 1 && typeof s.id === 'string' && ['easy', 'medium', 'hard'].includes(s.difficulty) && num(s.seed) && (s.balls === undefined || num(s.balls)) && (s.rules === undefined || num(s.rules)) && (s.daily === undefined || /^\d{4}-\d\d-\d\d$/.test(s.daily)) && (s.forks === undefined || forks(s.forks)) && (s.real === undefined || typeof s.real === 'string') && Array.isArray(s.choices) && s.choices.every(choice) && !!s.score && [s.score.n, s.score.runs, s.score.wickets, s.score.balls].every(num); };

/** Keeps the match being played, so that a reload does not lose it. */
export class Resume {
  constructor(private backend: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null) {}
  static open(): Resume { let b: Storage | null = null; try { b = window.localStorage; } catch { b = null; } return new Resume(b); }

  keep(id: string, m: Match, choices: Choice[], shown: number, daily: string | null = null, real = '') {
    const at = m.history[shown - 1]?.scoreAfter ?? { runs: m.setup.runs, wickets: m.setup.wickets, balls: 0 };
    const s: Unfinished = { v: 1, id, difficulty: m.difficulty, seed: m.seed, balls: m.ballSeed, rules: m.rules, daily: daily ?? undefined, ...(m.forks.length ? { forks: [...m.forks], real } : {}), choices, score: { n: shown, runs: at.runs, wickets: at.wickets, balls: at.balls } };
    try { this.backend?.setItem(KEY, JSON.stringify(s)); } catch { /* full or blocked: the match plays on, it just cannot be resumed */ }
  }
  drop() { try { this.backend?.removeItem(KEY); } catch { /* nothing to drop */ } }
  /** The match to carry on with, or null when there is none. 'changed' means one was kept but no longer adds up, so it has been dropped. */
  load(): Resumed | 'changed' | null {
    let raw: string | null = null; try { raw = this.backend?.getItem(KEY) ?? null; } catch { return null; } if (!raw) return null;
    try {
      const s = JSON.parse(raw) as unknown;
      if (valid(s)) {
        const { match, choices } = restore(s.difficulty, s.seed, s.choices, s.balls, s.rules ?? 1, s.forks), n = s.score.n, at = n ? match.history[n - 1]?.scoreAfter : { runs: match.setup.runs, wickets: match.setup.wickets, balls: 0 };
        if (at && match.history.length === choices.length && at.runs === s.score.runs && at.wickets === s.score.wickets && at.balls === s.score.balls) return { id: s.id, daily: s.daily ?? null, real: s.real ?? '', match, choices, shown: n };
      }
    } catch { /* damaged */ }
    this.drop(); return 'changed';
  }
}
