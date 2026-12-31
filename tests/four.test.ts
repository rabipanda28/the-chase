import { describe, expect, it } from 'vitest';
import { dilemma, playOut, SensibleBot } from '../src/engine/bots';
import { Match } from '../src/engine/match';
import { isLofted } from '../src/engine/shots';

describe('a fourth run and a ball over head high', () => {
  it('offers four now and then, never against the older rules, and scores it when it is run', () => {
    let four = 0, ran = 0, high = 0;
    for (let i = 0; i < 150; i++) {
      const m = new Match('medium', i * 31 + 5), bot = new SensibleBot({ noise: 0 }), runs = bot.runs.bind(bot);
      bot.runs = (x) => { const o = x.options; if (o[3]) { four++; expect(o[2].risk).toBeLessThan(0.5); expect(o[3].risk).toBeGreaterThanOrEqual(o[2].risk); return 4; } return runs(x); };
      playOut(m, bot);
      for (const r of m.history) { if (r.batRuns === 4 && r.hit?.kind === 'fielded') { ran++; expect(r.symbol).toMatch(/^4/); } if (r.delivery.height > 1.75) { high++; expect(r.delivery.wide).toBe(true); if (r.shot === 'leave' && !r.delivery.noBall) expect(r.extraType).toBe('wide'); } }
      const old = playOut(new Match('medium', i * 31 + 5, undefined, 5), new SensibleBot({ noise: 0 })); for (const r of old.history) { expect(r.options.length).toBeLessThan(4); expect(r.delivery.wide).toBe(r.delivery.x > 0.92 || r.delivery.x < -0.3); }
    }
    expect(four).toBeGreaterThan(5); expect(ran).toBeGreaterThan(0); expect(high).toBeGreaterThan(50);
  }, 30000);
});

describe('a safe shot or a bold one', () => {
  it('is offered on some balls, with two different shots, and never changes what the ball does', () => {
    let n = 0, two = 0;
    for (let i = 0; i < 80; i++) { const m = new Match('medium', i), k = new Match('medium', i); m.prepare(); k.prepare(); const d = dilemma(m); n++; expect(dilemma(m)).toEqual(d); if (d) { two++; expect(d.safe.shot !== d.bold.shot || isLofted(d.safe.shot, d.safe.lofted) !== isLofted(d.bold.shot, d.bold.lofted)).toBe(true); } m.play('flick', false); k.play('flick', false); expect(m.history[0] ?? m.chased).toEqual(k.history[0] ?? k.chased); }
    expect(two / n).toBeGreaterThan(0.1); expect(two / n).toBeLessThan(0.7);
  }, 30000);
});
