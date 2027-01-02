import { describe, expect, it } from 'vitest';
import { SensibleBot } from '../src/engine/bots';
import { Match } from '../src/engine/match';
import { rerun, type Choice } from '../src/engine/rerun';
import { formDb } from '../src/storage/form';
import { Reports, type Db, type Report } from '../src/storage/reports';

const box = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const rep = (id: string, o: Partial<Report> = {}) => ({ id, at: `2026-01-0${id.length}`, status: 'open', issues: ['Camera view'], note: '', title: 'T', match: 'm', ball: 1, choices: [], record: null, seen: { checks: [] }, ...o }) as unknown as Report;
const fake = (fail = { on: false }) => { const d = new Map<string, Record<string, unknown>>(); const db: Db = { collection: () => ({ get: async () => ({ docs: [...d].map(([id, v]) => ({ id, exists: true, data: () => v })) }) }), doc: (p) => ({ set: async (v) => { if (fail.on) throw { code: 'unavailable' }; d.set(p.split('/')[1], v); }, delete: async () => { d.delete(p.split('/')[1]); } }) }; return { d, db }; };

describe('rebuilding a reported ball', () => {
  it('gives the same ball from the seed and the choices, changed calls included', () => {
    let changed = 0;
    for (let s = 0; s < 40; s++) {
      const m = new Match('medium', s), b = new SensibleBot(), log: Choice[] = [];
      while (!m.result) {
        m.prepare(); const c = b.shot(m), x: Choice = { ...c }; log.push(x); if (m.play(c.shot, c.lofted, c.punch)) continue; if (m.phase === 'review') { x.review = b.review(m); m.review(x.review); continue; } 
        x.run = b.runs(m); m.call(x.run);
        if (x.run && s % 2) { const from = { striker: { dist: 6, turning: true }, nonStriker: { dist: 5, turning: true } }; x.change = { to: 'back', k: x.run, u: 1, from }; m.sendBack(x.run, 1, from); changed++; }
        m.complete();
      }
      for (const n of [1, 9, m.history.length]) { const r = rerun('medium', s, JSON.parse(JSON.stringify(log.slice(0, n))) as Choice[]); expect(r.last).toEqual(m.history[n - 1]); expect(JSON.stringify(r.last).length).toBeLessThan(20000); }
    }
    expect(changed).toBeGreaterThan(50);
  });
});

describe('reported balls', () => {
  it('are kept in the browser, then sent when a database appears', async () => {
    const b = box(), a = new Reports(b); a.put(rep('a')); a.put(rep('bb')); const again = new Reports(b); expect(again.items.length).toBe(2); expect(again.unsent('a')).toBe(true);
    const { d, db } = fake(); await again.connect(db); expect([...d.keys()]).toEqual(['a', 'bb']); expect(again.state).toBe('sent'); expect(again.unsent('a')).toBe(false);
  });
  it('stay queued when sending fails, and go next time', async () => {
    const f = { on: true }, { d, db } = fake(f), r = new Reports(box()); await r.connect(db); r.put(rep('a')); await new Promise((x) => setTimeout(x)); expect(d.size).toBe(0); expect(r.state).toBe('local'); f.on = false; await r.sync(); expect(d.size).toBe(1);
  });
  it('pick up fixes and other devices, and removing one removes it everywhere', async () => {
    const { d, db } = fake(), b = box(), r = new Reports(b); await r.connect(db); r.put(rep('a')); await new Promise((x) => setTimeout(x)); d.set('a', { ...d.get('a')!, status: 'fixed' }); d.set('ccc', rep('ccc') as unknown as Record<string, unknown>); d.set('bad', { junk: 1 });
    const n = new Reports(b); await n.connect(db); expect(n.items.map((x) => [x.id, x.status])).toEqual([['a', 'fixed'], ['ccc', 'open']]); n.remove('a'); await new Promise((x) => setTimeout(x)); expect(d.has('a')).toBe(false);
  });
  it('copied as text, rebuild the same ball and say which release and phone it was', () => {
    const m = new Match('hard', 7, 99), log: Choice[] = []; for (let i = 0; i < 4; i++) { m.prepare(); const x: Choice = { shot: 'straightDrive', lofted: false, run: 0 }; log.push(x); if (m.play(x.shot, x.lofted, x.punch)) continue; if (m.phase === 'review') { x.review = false; m.review(false); continue; } m.call(0); m.complete(); }
    const last = m.history[3], r = new Reports(box()); r.put(rep('a', { difficulty: 'hard', seed: 7, balls: 99, rules: m.rules, ball: 4, choices: log, delivery: last.delivery, record: last, score: { runs: 1, wickets: 2, need: 3, left: 4 }, seen: { view: 'bowl', replay: true, checks: ['bat'] }, device: { w: 360, h: 640, dpr: 3, touch: true, quality: 'low', build: 'x.js', about: 'Update 43, Android 14', gpu: 'Mali' } }));
    const t = r.text(), f = /(\w+), seed (\d+), balls seed (\d+), rules (\d+), ball (\d+), choices (\[.*\])/.exec(t)!; expect(rerun(f[1] as 'hard', +f[2], JSON.parse(f[6]) as Choice[], +f[3], +f[4]).last).toEqual(last);
    for (const w of ['Update 43, Android 14', 'Mali', '360x640', 'in a replay', 'checks: bat', last.delivery.label, last.explain]) expect(t).toContain(w);
    r.put(rep('bb')); expect(r.text()).toContain('choices []'); // An old or thin report still copies.
  });
  it('get their result once the ball is over, and survive damaged storage', () => {
    const r = new Reports(box()); r.put(rep('a')); r.complete('m', 1, (x) => { x.title = 'done'; x.record = {} as never; }); expect(r.items[0].title).toBe('done'); r.complete('m', 1, (x) => { x.title = 'twice'; }); expect(r.items[0].title).toBe('done');
    expect(new Reports({ getItem: () => '{"items":[1,{"id":"<b>"}', setItem: () => {} }).items).toEqual([]); expect(new Reports({ getItem: () => '{"items":[1,{"id":"<b>"}]}', setItem: () => {} }).items).toEqual([]);
  });
  it('say who sent them, and become tickets for the board', async () => {
    const r = new Reports(box()), sam = { name: 'Sam', played: 12, won: 7 }; r.put(rep('a', { player: sam, note: 'Bat' })); r.put(rep('bb', { status: 'fixed', player: { name: '', owner: true, played: 0, won: 0 } })); r.put(rep('ccc'));
    expect(r.tickets().map((t) => [t.n, t.open, t.who, t.text])).toEqual([['R1', true, 'Sam (12 played, 7 won)', 'Camera view. Bat'], ['R2', false, 'You', 'Camera view'], ['R3', true, '', 'Camera view']]);
    expect(r.text('a')).toContain('From Sam (12 played, 7 won)'); expect(r.text('a')).not.toContain('\n\n');
  });
  it('go to the owner\'s form from the public page, and wait when there is no signal', async () => {
    const sent: [string, string][] = [], line = { up: false }, r = new Reports(box());
    await r.connect(formDb({ id: 'F', entry: '7' }, (x) => `${x.id}\n${r.text(x.id)}`, (async (u: string, o: RequestInit) => { if (!line.up) throw new Error('offline'); sent.push([u, (o.body as URLSearchParams).get('entry.7')!]); return {}; }) as unknown as typeof fetch));
    r.put(rep('a', { player: { name: 'Sam', played: 2, won: 1 } })); expect(await r.arrived('a')).toBe(false); expect(r.unsent('a')).toBe(true);
    line.up = true; await r.sync(); expect(r.unsent('a')).toBe(false); expect(sent).toHaveLength(1); expect(sent[0][0]).toBe('https://docs.google.com/forms/d/e/F/formResponse'); expect(sent[0][1]).toMatch(/^a\nT\n  From Sam \(2 played, 1 won\)/);
  });
  it('tell at once whether the database took them', async () => {
    const r = new Reports(box()); r.put(rep('a')); expect(await r.arrived('a')).toBe(false);
    const f = { on: true }, { db } = fake(f); await r.connect(db); r.put(rep('bb')); expect(await r.arrived('bb')).toBe(false); f.on = false; r.put(rep('ccc')); expect(await r.arrived('ccc')).toBe(true);
  });
});
