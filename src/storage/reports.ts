import type { Fork } from '../engine/match';
import type { Choice } from '../engine/rerun';
import { FORM, formDb } from './form';
import type { BallRecord, Delivery, Difficulty, FieldSetting } from '../engine/types';

export const ISSUES = ['Shot looked wrong', 'Wrists looked wrong', 'Ball went wrong way', 'Running or run-out', 'Fielder or throw', 'Unfair result', 'Camera view', 'Text or buttons', 'Stuck or slow', 'Sound', 'Something else'] as const;

export interface Report {
  id: string; at: string; status: 'open' | 'fixed'; issues: string[]; note: string; title: string;
  match: string; difficulty: Difficulty; seed: number; /** Set when the balls have their own seed. */ balls?: number; /** For `rerun`. Missing means 1. */ rules?: number; ball: number; choices: Choice[]; /** For `rerun`, in a match that was gone back to. */ forks?: Fork[];
  score: { runs: number; wickets: number; need: number; left: number };
  delivery: Delivery; field: FieldSetting; record: BallRecord | null;
  /** Who sent it, in their own words, and how their career stands. */
  player?: { name: string; owner?: boolean; played: number; won: number };
  /** What was on screen when the button was pressed, and what the game's own checks said about this ball. */
  seen: { view: string; replay: boolean; checks: string[] };
  device: { w: number; h: number; dpr: number; touch: boolean; quality: string; /** Size of the picture drawn, in real pixels. */ drawn?: [number, number]; /** Whether the sound was working. */ sound?: string; build: string; /** Release, and the phone's and browser's versions. */ about?: string; /** Graphics chip, and how it is drawn with if not the usual way. */ gpu?: string };
}
interface Snap { id: string; exists: boolean; data(): Record<string, unknown> | undefined }
export interface Db { collection(p: string): { get(): Promise<{ docs: Snap[] }> }; doc(p: string): { set(d: Record<string, unknown>): Promise<void>; delete(): Promise<void> } }
interface Claude { use(name: 'db'): Promise<Db | null>; use(name: 'user'): Promise<{ isOwner(): Promise<boolean> } | null> }

const KEY = 'the-chase/reports/v1', WHO = 'the-chase/reports/who', MAX = 200;
const valid = (r: unknown): r is Report => { const x = r as Report; return !!x && typeof x === 'object' && typeof x.id === 'string' && /^[\w-]{1,60}$/.test(x.id) && typeof x.title === 'string' && typeof x.note === 'string' && typeof x.at === 'string' && Array.isArray(x.issues); };

/** "Sam (12 played, 7 won)". */
export const whoOf = (r: Report) => { const p = r.player; return p ? `${p.owner ? 'You' : p.name || 'A player'}${p.played ? ` (${p.played} played, ${p.won} won)` : ''}` : ''; };

/** The ball in words, in case it cannot be played again, then the phone it was seen on. */
function facts(r: Report): string {
  const d = r.delivery, s = r.score, v = r.seen, p = r.device, t: (string | false | undefined)[] = [
    d && `${d.label}, ${d.kph} km/h, ${d.length}, ${d.line}${d.reach ? `, ${d.reach} height` : ''}`, r.record?.punch && 'punched', r.record?.lofted && 'lofted', s && `${s.runs}/${s.wickets}, need ${s.need} from ${s.left}`, r.record?.explain,
    v && `view ${v.view}${v.replay ? ', in a replay' : ''}`, !!v?.checks?.length && `checks: ${v.checks.join('; ')}`,
    p && [p.about ?? p.build, p.gpu, `${p.w}x${p.h} at ${p.dpr}`, p.drawn && `drawn ${p.drawn.join('x')}`, `${p.quality} quality`, p.sound && `sound ${p.sound}`].filter(Boolean).join(', '), r.at];
  return t.filter(Boolean).join(' | ');
}

/** Balls the player has flagged. Kept in this browser at once, then copied to the page's own database when there is one. */
export class Reports {
  items: Report[] = []; private dirty = new Set<string>(); private gone = new Set<string>(); private db: Db | null = null; private busy = false; private again = false;
  /** 'local' means kept in this browser only. */
  state: 'local' | 'sending' | 'sent' = 'local'; onChange: () => void = () => {};
  /** Whether the person playing made the game. Nobody else can save to its database, unless they are invited to edit it. */
  owner = false; /** On the public web page, where reports go to the owner's form. */ posts = false; private waiting = false;
  get who() { try { return this.backend?.getItem(WHO) ?? ''; } catch { return ''; } }
  set who(s: string) { try { this.backend?.setItem(WHO, s); } catch { /* asked again next time */ } }
  constructor(private backend: Pick<Storage, 'getItem' | 'setItem'> | null) {
    try { const s = JSON.parse(backend?.getItem(KEY) ?? 'null') as { items?: unknown[]; dirty?: string[]; gone?: string[] } | null; if (s) { this.items = (s.items ?? []).filter(valid); this.dirty = new Set(s.dirty ?? []); this.gone = new Set(s.gone ?? []); } } catch { /* start empty */ }
  }
  static open(): Reports {
    let b: Storage | null = null; try { b = window.localStorage; } catch { b = null; } const r = new Reports(b), c = (window as unknown as { claude?: Claude }).claude;
    if (c?.use) { r.waiting = true; void c.use('db').then((db) => { if (db) return r.connect(db); }).catch(() => {}).finally(() => { r.waiting = false; }); void c.use('user').then((u) => u?.isOwner()).then((o) => { r.owner = !!o; }).catch(() => {}); }
    // On the public web page there is no database, and reports go to the owner's form. The id comes first, as a ball reported while in play is sent again with its result.
    else if (FORM) { r.posts = true; void r.connect(formDb(FORM, (x) => `${x.id}\n${r.text(x.id)}`)); window.addEventListener('online', () => void r.sync()); }
    return r;
  }
  get open() { return this.items.filter((r) => r.status === 'open').length; }
  unsent(id: string) { return this.dirty.has(id) || !this.db; }

  async connect(db: Db) {
    this.db = db;
    try {
      const { docs } = await db.collection('reports').get();
      for (const d of docs) { const r = d.data(); if (!valid(r) || this.dirty.has(r.id) || this.gone.has(r.id)) continue; const i = this.items.findIndex((x) => x.id === r.id); if (i < 0) this.items.push({ ...r }); else this.items[i] = { ...r }; }
      this.items.sort((a, b) => a.at.localeCompare(b.at));
    } catch { /* the copies here still stand, and sending is tried anyway */ }
    this.keep(); await this.sync();
  }
  put(r: Report) { const i = this.items.findIndex((x) => x.id === r.id), clean = JSON.parse(JSON.stringify(r)) as Report; if (i < 0) this.items.push(clean); else this.items[i] = clean; if (this.items.length > MAX) this.items.shift(); this.dirty.add(r.id); this.keep(); void this.sync(); }
  /** True once the database has the report, false when it will not take it or does not answer in time. */
  async arrived(id: string, ms = 4000): Promise<boolean> { const end = Date.now() + ms; while (this.dirty.has(id) && (this.busy || this.waiting) && Date.now() < end) await new Promise((r) => setTimeout(r, 60)); return !this.dirty.has(id); }
  /** Looks again for what other phones have sent. */
  async refresh() { if (this.db) await this.connect(this.db); }
  /** What the board needs to draw each report as a ticket. */
  tickets() { return this.items.map((r, i) => ({ id: r.id, n: `R${i + 1}`, at: r.at, open: r.status === 'open', title: r.title, text: [...r.issues, r.note].filter(Boolean).join('. '), who: whoOf(r), level: r.difficulty })); }
  remove(id: string) { this.items = this.items.filter((x) => x.id !== id); this.dirty.delete(id); this.gone.add(id); this.keep(); void this.sync(); }
  /** A ball flagged while still in play gets its result once it is over. */
  complete(match: string, ball: number, f: (r: Report) => void) { for (const r of this.items) if (r.match === match && r.ball === ball && !r.record) { const c = { ...r }; f(c); this.put(c); } }
  /** Everything needed to study a ball, for a player whose reports can only reach us by hand. */
  text(id?: string) { return this.items.filter((r) => (id ? r.id === id : r.status === 'open')).map((r) => `${r.title}${whoOf(r) && `\n  From ${whoOf(r)}`}\n  ${[...r.issues, r.note].filter(Boolean).join('. ')}\n  ${r.difficulty}, seed ${r.seed}${r.balls === undefined ? '' : `, balls seed ${r.balls}`}, ${r.forks ? `gone back to ${JSON.stringify(r.forks)}, ` : ''}rules ${r.rules ?? 1}, ball ${r.ball}, choices ${JSON.stringify(r.choices)}\n  ${facts(r)}`).join('\n\n'); }

  private keep() { try { this.backend?.setItem(KEY, JSON.stringify({ items: this.items, dirty: [...this.dirty], gone: [...this.gone] })); } catch { /* full or blocked: the copy in memory still works */ } this.onChange(); }
  /** Sends what is waiting, one at a time. Anything that fails stays queued for next time. */
  async sync(): Promise<void> {
    if (!this.db) return; if (this.busy) { this.again = true; return; } this.busy = true; this.state = 'sending'; let ok = true;
    for (const id of [...this.gone]) { try { await this.db.doc(`reports/${id}`).delete(); this.gone.delete(id); } catch { ok = false; } }
    for (const id of [...this.dirty]) { const r = this.items.find((x) => x.id === id); if (!r) { this.dirty.delete(id); continue; } try { await this.db.doc(`reports/${id}`).set(r as unknown as Record<string, unknown>); if (this.items.find((x) => x.id === id) === r) this.dirty.delete(id); } catch { ok = false; } }
    this.busy = false; this.state = ok && !this.dirty.size ? 'sent' : 'local'; this.keep(); if (this.again) { this.again = false; await this.sync(); }
  }
}
