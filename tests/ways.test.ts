import { describe, expect, it } from 'vitest';
import { playOut, recommend, SensibleBot, waysOf } from '../src/engine/bots';
import { Match } from '../src/engine/match';
import { playShot, type ShotContext } from '../src/engine/outcome';
import { rerun, type Choice } from '../src/engine/rerun';
import { Rng } from '../src/engine/rng';
import { classify, hurry, isLofted, isPunched, riseOf, samePick, SHOTS } from '../src/engine/shots';
import type { Delivery, Reach, ShotId } from '../src/engine/types';
import { ALL_PLAYERS } from '../src/engine/players';

const m = new Match('medium', 5); m.prepare();
const ball = (o: Partial<Delivery>): Delivery => ({ ...m.delivery, kind: 'pace', type: 'goodLength', line: 'middle', x: 0, hitsStumps: false, wide: false, noBall: false, move: 0, ...o });
const tall = (reach: Reach, kph = 130) => ball({ reach, kph, length: reach === 'waist' ? 'back' : 'short', height: { low: 0.6, waist: 0.95, chest: 1.4, head: 1.65 }[reach] });
/** Out, runs-speed and boundaries over many goes at the same ball. */
function many(shot: ShotId, d: Delivery, how: { lofted?: boolean; punch?: boolean } = {}, n = 4000) {
  const c: ShotContext = { striker: m.player(8), strikerBalls: 30, isSetBatter: false, bowler: m.bowler.bowl!, field: m.field, players: (i) => ALL_PLAYERS[i], delivery: d, shot, lofted: !!how.lofted, punch: how.punch, difficulty: 'medium', repeats: 0, recentLofts: 0, requiredRate: 8, freeHit: false }, rng = new Rng(9);
  let out = 0, rope = 0, clean = 0; for (let i = 0; i < n; i++) { const o = playShot(c, rng); if (o.out) out++; if (o.hit?.kind === 'four' || o.hit?.kind === 'six') rope++; if (o.contact === 'middled' || o.contact === 'good') clean++; } return { out: out / n, rope: rope / n, clean: clean / n };
}

describe('read the bounce', () => {
  it('pulls between waist and chest, and hooks at the head', () => {
    for (const r of ['waist', 'chest'] as const) expect(classify('pull', tall(r)).tier).toBe('sensible');
    expect(classify('pull', tall('head'))).toMatchObject({ tier: 'risky', why: 'Too high to pull' }); expect(classify('hook', tall('waist'))).toMatchObject({ tier: 'risky', why: 'Too low to hook' });
    expect(classify('hook', tall('head')).tier).toBe('sensible'); expect(many('hook', tall('head')).clean).toBeGreaterThan(many('pull', tall('head')).clean); expect(many('pull', tall('waist')).clean).toBeGreaterThan(many('hook', tall('waist')).clean);
  });
  it('is harder against quick bowling, and only for those two shots', () => {
    for (const s of ['pull', 'hook'] as const) { const slow = many(s, tall('chest', 125)), quick = many(s, tall('chest', 146)); expect(quick.clean).toBeLessThan(slow.clean - 0.02); }
    expect(hurry('squareCut', tall('waist', 146))).toBe(0); expect(hurry('pull', tall('waist', 120))).toBe(0);
  });
  it('says so on the two buttons and nowhere else', () => {
    expect(riseOf('pull', tall('head'))).toEqual({ text: 'too high', bad: true }); expect(riseOf('hook', tall('waist'))).toEqual({ text: 'too low', bad: true }); expect(riseOf('pull', tall('waist'))).toEqual({ text: 'waist high', bad: false }); expect(riseOf('hook', tall('head', 145))!.text).toBe('head, quick');
    expect(riseOf('squareCut', tall('head'))).toBeNull(); expect(riseOf('pull', tall('low'))).toBeNull(); expect(riseOf('pull', ball({ reach: 'waist', kind: 'spin' }))).toBeNull();
  });
  it('leaves matches begun under the older rules as they were', () => { const old = new Match('hard', 3, undefined, 6); old.prepare(); expect(old.delivery.reach).toBeUndefined(); expect(new Match('hard', 3).prepare().delivery.reach).toBeDefined(); });
});

describe('punch, full or lofted', () => {
  it('is safer than hitting full and far safer than lofting, and gives up the rope', () => {
    const d = ball({ length: 'full', line: 'outsideOff', x: 0.3, height: 0.3, kph: 132 }); for (const s of ['coverDrive', 'offDrive'] as const) { const full = many(s, d), air = many(s, d, { lofted: true }), punch = many(s, d, { punch: true }); expect(punch.out).toBeLessThan(full.out); expect(full.out).toBeLessThan(air.out); expect(punch.rope).toBeLessThan(0.01); expect(full.rope).toBeGreaterThan(0.05); }
  });
  it('does nothing to a shot that has only one way, and wins over lofted', () => {
    const go = (s: ShotId, l: boolean, p: boolean) => { const x = new Match('easy', 21); x.prepare(); const r = x.play(s, l, p) ?? (x.phase === 'review' ? x.review(false) : x.run(0)); return r; };
    expect(go('forwardDefence', false, true).punch).toBeUndefined(); expect(go('ramp', false, true).lofted).toBe(true); const both = go('coverDrive', true, true); expect(both.punch).toBe(true); expect(both.lofted).toBe(false);
  });
  it('is a real choice: advised on some balls, never on all, and punching everything loses', () => {
    let punch = 0, all = 0; for (let i = 0; i < 40; i++) { const x = new Match('medium', 800 + i), b = new SensibleBot({ noise: 0 }); while (!x.result) { x.prepare(); const c = recommend(x); all++; if (c.punch) punch++; if (!x.play(c.shot, c.lofted, c.punch)) { if (x.phase === 'review') x.review(false); else x.run(b.runs(x)); } } }
    expect(punch / all).toBeGreaterThan(0.08); expect(punch / all).toBeLessThan(0.4);
    let won = 0; for (let i = 0; i < 100; i++) if (playOut(new Match('easy', i), new SensibleBot({ allPunch: true })).result === 'win') won++; expect(won).toBeLessThan(20);
  });
  it('beats the ring for twos, and stays soft in matches begun under the older rules', () => {
    const twos = (shot: ShotId, rules?: number) => { let two = 0, n = 0; for (let i = 0; i < 600; i++) { const x = new Match('medium', i, undefined, rules), b = new SensibleBot({ noise: 0 }); x.prepare(); if (x.delivery.wide || classify(shot, x.delivery).tier !== 'sensible') continue; n++; const r = x.play(shot, false, true) ?? (x.phase === 'review' ? x.review(false) : x.run(b.runs(x))); if (r.batRuns === 2 || r.batRuns === 3) two++; } return two / n; };
    for (const s of ['flick', 'squareCut'] as const) expect(twos(s)).toBeGreaterThan(twos(s, 8) + 0.1);
    expect(new Match('easy', 1, undefined, 8).soft).toBe(true); expect(new Match('easy', 1).soft).toBe(false);
  });
  it('is kept with the match and rebuilt from the choices', () => {
    for (let s = 0; s < 40; s++) { const x = new Match('hard', s), b = new SensibleBot({}, new Rng(s)), log: Choice[] = []; while (!x.result) { x.prepare(); const c: Choice = { ...b.shot(x) }; log.push(c); if (!x.play(c.shot, c.lofted, c.punch)) { if (x.phase === 'review') { c.review = true; x.review(true); } else { c.run = b.runs(x); x.run(c.run); } } } expect(rerun('hard', s, JSON.parse(JSON.stringify(log)) as Choice[]).match.history).toEqual(x.history); }
  });
});

describe('the back-foot drive', () => {
  it('is for a ball back of a length near off stump, and the cut is better for width', () => {
    const fit = (s: ShotId, o: Partial<Delivery>) => classify(s, ball({ length: 'back', height: 0.9, ...o })); expect(fit('backFootDrive', { line: 'offStump' }).tier).toBe('sensible');
    expect(fit('backFootDrive', { line: 'offStump' }).fit).toBeGreaterThan(fit('squareCut', { line: 'offStump' }).fit); expect(fit('squareCut', { line: 'outsideOff' }).fit).toBeGreaterThan(fit('backFootDrive', { line: 'outsideOff' }).fit);
    expect(fit('backFootDrive', { line: 'offStump', length: 'yorker' }).tier).toBe('wrong'); expect(fit('backFootDrive', { line: 'offStump', length: 'full' }).why).toBe('Too full to back-foot drive'); expect(fit('backFootDrive', { line: 'downLeg' }).tier).toBe('wrong');
  });
  it('can be punched but never goes in the air', () => {
    expect(waysOf('backFootDrive')).toEqual([{ shot: 'backFootDrive', lofted: false }, { shot: 'backFootDrive', lofted: false, punch: true }]); expect(isLofted('backFootDrive', true)).toBe(false); expect(isPunched('backFootDrive', true)).toBe(true);
    expect(samePick({ shot: 'backFootDrive', lofted: true }, { shot: 'backFootDrive', lofted: false })).toBe(true);
  });
  it('is advised now and then', () => { let n = 0, all = 0; for (let i = 0; i < 300; i++) { const x = new Match('medium', 900 + i); x.prepare(); all++; if (recommend(x).shot === 'backFootDrive') n++; } expect(n / all).toBeGreaterThan(0.005); expect(n / all).toBeLessThan(0.15); });
});

describe('the off drive', () => {
  it('sits between the straight drive and the cover drive, for a full ball on or just outside off', () => {
    expect(SHOTS.offDrive.angle).toBeGreaterThan(SHOTS.straightDrive.angle); expect(SHOTS.offDrive.angle).toBeLessThan(SHOTS.coverDrive.angle);
    const tier = (o: Partial<Delivery>) => classify('offDrive', ball({ length: 'full', height: 0.3, ...o })).tier; expect(tier({ line: 'offStump' })).toBe('sensible'); expect(tier({ line: 'outsideOff' })).toBe('sensible'); expect(tier({ line: 'wideOff' })).toBe('risky'); expect(tier({ line: 'downLeg' })).toBe('wrong'); expect(tier({ line: 'offStump', length: 'short' })).toBe('wrong');
  });
});
