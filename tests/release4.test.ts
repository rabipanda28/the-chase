import { describe, expect, it } from 'vitest';
import { SensibleBot } from '../src/engine/bots';
import { beaten, effort } from '../src/engine/effort';
import { Match } from '../src/engine/match';
import { ropeDistance } from '../src/engine/trajectory';
import { blank, hold, settle, type ArmGoal, type ArmRest } from '../src/render/arm';
import { BAT_ACTIONS } from '../src/render/poses';
import { GRIP_STEP } from '../src/render/rig';
import { sanitise, TIPS } from '../src/storage/store';
import * as THREE from 'three';

describe('release 4: fielders at full stretch', () => {
  const seen = { dive: 0, slide: 0, beaten: 0, balls: 0, still: 0 };
  for (let s = 1; s <= 150; s++) {
    const m = new Match(s % 2 ? 'medium' : 'hard', s), b = new SensibleBot();
    while (!m.result) {
      m.prepare(); const c = b.shot(m); if (!m.play(c.shot, c.lofted, c.punch)) { if ((m.phase as string) === 'review') { m.review(true); continue; } m.call(b.runs(m)); m.complete(); }
      const r = m.history[m.history.length - 1], h = r.hit; if (!h) continue; seen.balls++; const before = JSON.stringify(h), e = effort(h, r.field), late = beaten(h, r.field);
      if (JSON.stringify(h) !== before) throw new Error('the picture changed the result');
      if (e) { seen[e]++; if (h.kind === 'four' || h.kind === 'six' || h.dropped || h.fielder < 2) throw new Error(`${e} for ${h.kind}`); } else seen.still++;
      if (late >= 0) { seen.beaten++; if (h.kind !== 'four' || ropeDistance(h.path.angle) <= 0) throw new Error('beaten by a ball that was stopped'); }
    }
  }
  it('dives only now and then, and only for balls somebody reached', () => { expect(seen.dive).toBeGreaterThan(20); expect(seen.dive / seen.balls).toBeLessThan(0.08); expect(seen.slide).toBeGreaterThan(40); expect(seen.beaten).toBeGreaterThan(10); expect(seen.still / seen.balls).toBeGreaterThan(0.75); });
});

describe('release 4: tips', () => {
  it('start for a new player and stay away from anyone who has played', () => {
    expect(sanitise(null).settings.tips).toEqual([]); expect(sanitise({ settings: { briefed: true } }).settings.tips).toEqual([...TIPS]);
    expect(sanitise({ career: { total: { wins: 1 } } }).settings.tips).toEqual([...TIPS]); expect(sanitise({ settings: { briefed: true, tips: [] } }).settings.tips).toEqual([]);
    expect(sanitise({ settings: { tips: ['run', 'junk', 4] } }).settings.tips).toEqual(['run']);
  });
});

describe('release 4: the arms', () => {
  const rest: ArmRest = { upper: new THREE.Vector3(0.206, -0.198, 0.006), fore: new THREE.Vector3(0.172, -0.184, 0.1), finger: new THREE.Vector3(0.615, -0.722, 0.317), across: new THREE.Vector3(-0.152, 0.286, 0.946), palm: new THREE.Vector3(-0.774, -0.63, 0.066) };
  const goal: ArmGoal = { side: 1, shoulder: new THREE.Vector3(0.2, 1.4, 0), at: new THREE.Vector3(0, 1.1, 0.3), dir: new THREE.Vector3(0, -1, 0), face: new THREE.Vector3(0, 0, 1), chest: new THREE.Quaternion(), hint: new THREE.Vector3(0.5, -0.9, -0.2) };
  it('stay in one piece: both bones keep their length and the hand is on the handle', () => {
    const o = blank(); for (let t = 0; t < 6.3; t += 0.7) for (let f = 0; f < 6.3; f += 0.7) { hold(rest, goal, t, f, 0.5, o); expect(o.elbow.distanceTo(goal.shoulder)).toBeCloseTo(rest.upper.length(), 5); expect(o.wrist.distanceTo(o.elbow)).toBeCloseTo(rest.fore.length(), 2); expect(o.wrist.distanceTo(goal.at)).toBeCloseTo(0.085, 5); }
  });
  it('never settle for something worse than the plan', () => { const o = blank(), c = hold(rest, goal, 0.4, 1.2, 0.6, o); expect(settle(rest, goal, [0.4, 1.2, 0.6], o).cost).toBeLessThanOrEqual(c + 1e-9); });
  it('have a plan for every action with a bat, without a jump in it', () => {
    for (const [k, a] of Object.entries(BAT_ACTIONS)) for (const s of ['L', 'R'] as const) { const v = a.arms![s]; expect(v.length, k).toBe((Math.round(a.dur / GRIP_STEP) + 1) * 3); for (let i = 3; i < v.length; i++) expect(Math.abs(v[i] - v[i - 3]), `${k} ${s} ${i}`).toBeLessThan(75); }
  });
});
