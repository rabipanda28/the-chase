import { CONFIG } from './config';
import { clamp, Rng, sigmoid } from './rng';
import { classify, hurry, isLofted, isPunched, SHOTS, type Classification } from './shots';
import { along, angleDiff, ballAt, angleTo, CONTACT, dirOf, dist, ropeDistance, STUMPS_Z } from './trajectory';
import type { Bowling, Contact, Cost, Delivery, Difficulty, FieldSetting, HitPath, HitResult, HowOut, Overthrow, Player, RunOption, ShotId, Tier } from './types';

export interface ShotContext {
  striker: Player;
  strikerBalls: number;
  isSetBatter: boolean;
  bowler: Bowling;
  field: FieldSetting;
  players: (id: string) => Player;
  delivery: Delivery;
  shot: ShotId;
  lofted: boolean;
  punch?: boolean;
  /** A match begun before rules 9, when a punch was softer. */
  soft?: boolean;
  difficulty: Difficulty;
  /** How many of the last few balls this pair have played this same shot. */
  repeats: number;
  /** Lofted shots in the last six balls. */
  recentLofts: number;
  requiredRate: number;
  freeHit: boolean;
}

export interface ShotOutcome {
  tier: Tier;
  contact: Contact;
  lofted: boolean;
  punch?: boolean;
  hit: HitResult | null;
  out: { how: HowOut; fielder: number } | null;
  cost?: Cost;
  /** The dismissal that a free hit or no-ball cancelled. */
  reprieve: HowOut | null;
  explain: string;
}

/** Skill of a batter against this kind of bowling, 0 to 1. */
export const skillAgainst = (p: Player, kind: Bowling['kind']) => p.bat[kind];

/** The score that drives contact quality. Exposed so tests and bots can inspect it. */
export function contactScore(c: ShotContext, cls: Classification, lofted: boolean): number {
  const B = CONFIG.batting, s = SHOTS[c.shot!], skill = skillAgainst(c.striker, c.delivery.kind), power = c.striker.bat.power;
  const D = CONFIG.difficulty[c.difficulty];
  let x = B.base + (c.isSetBatter ? D.setEdge : D.tailEdge);
  x += B.fitWeight * (cls.fit - 0.75) + B.skillWeight * (skill - 0.6) - B.bowlerWeight * (c.bowler.skill - 0.7);
  if (c.isSetBatter) x += B.setBatterBonus;
  if (c.striker.bat.strong.includes(c.shot!)) x += B.strongShot;
  if (c.striker.bat.weak.includes(c.shot!)) x += B.weakShot;
  if (cls.tier === 'risky') x -= B.riskyPenalty + B.riskySkillPenalty * (1 - skill);
  if (lofted) x -= B.loftPenalty + B.loftSkillPenalty * (1 - power) + B.loftRepeatPenalty * Math.max(0, c.recentLofts - 2);
  x -= B.repeatPenalty * Math.max(0, Math.min(B.repeatMax, c.repeats) - 1) * (s.bat === 'defence' ? 0 : 1);
  x -= B.newBatterPenalty * clamp(1 - c.strikerBalls / B.settleBalls, 0, 1);
  x -= B.pressureWeight * (1 - c.striker.bat.composure) * clamp((c.requiredRate - 6) / B.pressureRate, 0, 1.5);
  if ((c.delivery.type === 'slowerBall' || c.delivery.type === 'cutter' || c.delivery.type === 'variation') && s.bat !== 'defence') x -= B.deceptionPenalty * (1.3 - skill);
  x -= B.hurryPenalty * hurry(c.shot, c.delivery);
  if (isPunched(c.shot, c.punch)) x += B.punchBonus;
  if (c.freeHit) x += B.freeHitBonus;
  return x;
}

/** The biggest single thing the shot paid for, read from the same sum that set its chance. Nothing that cost little is ever named, and nothing at all when what cost most was simply the batter's lack of skill: that is not a mistake. */
export function costOf(c: ShotContext, cls: Classification, lofted: boolean): Cost | undefined {
  const B = CONFIG.batting, skill = skillAgainst(c.striker, c.delivery.kind), defence = SHOTS[c.shot!].bat === 'defence', t = c.delivery.type;
  const fit = B.fitWeight * (1 - cls.fit) + (cls.tier === 'risky' ? B.riskyPenalty + B.riskySkillPenalty * (1 - skill) : 0);
  const paid: [Cost | 'skill', number][] = [[cls.lengthFit <= cls.lineFit ? 'length' : 'line', fit],
    ['loft', lofted ? B.loftPenalty + B.loftSkillPenalty * (1 - c.striker.bat.power) + B.loftRepeatPenalty * Math.max(0, c.recentLofts - 2) : 0],
    ['slower', !defence && (t === 'slowerBall' || t === 'cutter' || t === 'variation') ? B.deceptionPenalty * (1.3 - skill) : 0],
    ['pace', B.hurryPenalty * hurry(c.shot!, c.delivery)],
    ['repeat', defence ? 0 : B.repeatPenalty * Math.max(0, Math.min(B.repeatMax, c.repeats) - 1)],
    ['new', B.newBatterPenalty * clamp(1 - c.strikerBalls / B.settleBalls, 0, 1)],
    ['rate', B.pressureWeight * (1 - c.striker.bat.composure) * clamp((c.requiredRate - 6) / B.pressureRate, 0, 1.5)],
    ['weak', c.striker.bat.weak.includes(c.shot!) ? -B.weakShot : 0], ['skill', B.skillWeight * (0.6 - skill)]];
  const most = paid.reduce((a, b) => (b[1] > a[1] ? b : a)); return most[1] >= 0.3 && most[0] !== 'skill' ? most[0] : undefined;
}

export function timeToCover(metres: number, i: number, p: Player): number {
  const F = CONFIG.fielding;
  if (metres <= 0) return i === 0 ? 0.3 : 0;
  const speed = F.speed * (0.7 + 0.3 * (p.bat.speed / 6.6));
  return (i === 0 ? F.bowlerReaction : i === 1 ? F.keeperReaction : F.reaction) + F.accelTime + metres / speed;
}

/** Runs the ball against the field. Everything the 3D layer needs is in the result. */
export function resolveHit(path: HitPath, field: FieldSetting, players: (id: string) => Player, rng: Rng, catchable = true): HitResult {
  const F = CONFIG.fielding, v = dirOf(path.angle), rope = ropeDistance(path.angle);
  const P = field.spots.map((s) => players(s.playerId));
  const at = (d: number) => ({ x: CONTACT.x + v.x * d, z: CONTACT.z + v.z * d });
  let attempted = false;
  for (let t = 0.05; t < 14; t += 0.05) {
    const { d, h } = along(path, t);
    const airborne = path.carry > 0 && t < path.hang;
    if (d >= rope) {
      return { path, kind: airborne ? 'six' : 'four', fielder: -1, t, at: at(rope), fumble: 0, dropped: false, tDrop: 0 };
    }
    if (airborne && (h > F.catchHeight || t < F.minCatchTime)) continue;
    const p = at(d);
    let best = -1, bestSlack = -1;
    field.spots.forEach((s, i) => {
      if (i === 1 && t < 0.7 && !airborne) return;
      if (i === 0 && t < 0.35) return;
      const need = timeToCover(dist(s, p) - (airborne ? F.catchReach : F.reach), i, P[i]);
      if (need <= t && t - need > bestSlack) { best = i; bestSlack = t - need; }
    });
    if (best < 0) continue;
    if (airborne) {
      if (attempted || !catchable) continue;
      attempted = true;
      const land = at(path.carry);
      const slack = path.hang - timeToCover(dist(field.spots[best], land) - F.catchReach, best, P[best]);
      const pc = clamp(F.catchBase + F.catchMargin * Math.max(slack, 0) - (path.hang < 1 ? 0.15 : 0), F.catchMin, F.catchMax) * (0.82 + 0.2 * P[best].field.catching);
      const tc = t;
      if (rng.chance(pc)) return { path, kind: 'caught', fielder: best, t: tc, at: p, fumble: 0, dropped: false, tDrop: 0 };
      return { path, kind: 'fielded', fielder: best, t: tc + F.fumbleSeconds, at: p, fumble: F.fumbleSeconds, dropped: true, tDrop: tc };
    }
    return { path, kind: 'fielded', fielder: best, t, at: p, fumble: 0, dropped: false, tDrop: 0 };
  }
  // The ball died in a gap: the nearest fielder walks in to it.
  const end = at(along(path, 14).d);
  let near = 0;
  field.spots.forEach((s, i) => { if (dist(s, end) < dist(field.spots[near], end)) near = i; });
  return { path, kind: 'fielded', fielder: near, t: 14, at: end, fumble: 0, dropped: false, tDrop: 0 };
}

export const groundPath = (angle: number, speed: number, startHeight = 0.5): HitPath => ({ angle, carry: 0, hang: 0, apex: 0, roll: speed, startHeight });
export function aerialPath(angle: number, carry: number, hang: number, startHeight = 0.8): HitPath {
  return { angle, carry, hang, apex: Math.max(startHeight, 1.226 * hang * hang), roll: (carry / hang) * 0.5, startHeight };
}

const norm = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

export function playShot(c: ShotContext, rng: Rng): ShotOutcome {
  const d = c.delivery, safe = c.freeHit || d.noBall;
  const punch = isPunched(c.shot, c.punch), finish = (r: Omit<ShotOutcome, 'reprieve' | 'punch'>): ShotOutcome => {
    const poor = r.contact === 'mistimed' || r.contact === 'edge' || r.contact === 'miss', cost = poor && c.shot !== 'leave' ? costOf(c, cls, r.lofted) : undefined, o = { ...r, punch, ...(cost ? { cost } : {}) };
    // Free hits and no-balls: only a run out counts.
    if (o.out && safe) return { ...o, out: null, reprieve: o.out.how, explain: `${o.explain}. Saved by the ${d.noBall ? 'no-ball' : 'free hit'}` };
    return { ...o, reprieve: null };
  };

  const shot = SHOTS[c.shot], cls = classify(c.shot, d), lofted = !punch && isLofted(c.shot, c.lofted);
  if (cls.tier === 'wrong') {
    const how = absurdDismissal(c, rng);
    return finish({ tier: 'wrong', contact: how === 'caught' || how === 'caught behind' ? 'edge' : 'miss', lofted, hit: null, out: { how, fielder: how === 'bowled' || how === 'lbw' ? 0 : 1 }, explain: cls.why });
  }
  if (c.shot === 'leave') return finish({ tier: 'sensible', contact: 'none', lofted: false, hit: null, out: null, explain: cls.why });

  const B = CONFIG.batting;
  const clean = sigmoid(contactScore(c, cls, lofted));
  let contact: Contact;
  if (rng.chance(clean)) contact = rng.chance(B.middledShare + 0.25 * (cls.fit - 0.7)) ? 'middled' : 'good';
  else {
    // A good batter's bad contact is usually a mistime. A tailender's is an edge or a miss.
    const f = B.fail[shot.bat], k = clamp(B.tailFailBase - B.tailFailSkill * skillAgainst(c.striker, d.kind), 0.2, 4);
    const s = punch ? B.punchFail : 1; contact = rng.weighted({ mistimed: f.mistimed, edge: f.edge * k * s, miss: f.miss * k * s });
  }

  const jitter = (sd: number) => rng.gauss(sd);
  const base = shot.angle + clamp(d.x, -0.5, 0.8) * (shot.bat === 'defence' ? 10 : 12);
  const why = (tail: string) => `${cls.why}${tail ? `, ${tail}` : ''}`;
  const power = shot.power * (B.powerBase + B.powerScale * c.striker.bat.power);

  if (contact === 'miss') {
    if (d.hitsStumps && !rng.chance(B.missSurvives)) {
      const padShot = shot.bat !== 'straightBat' || c.shot === 'flick';
      const how: HowOut = d.length !== 'fullToss' && padShot && rng.chance(B.lbwShare) ? 'lbw' : 'bowled';
      return finish({ tier: cls.tier, contact, lofted, hit: null, out: { how, fielder: 0 }, explain: why('missed it') });
    }
    if (d.kind === 'spin' && !d.wide && shot.bat !== 'defence' && c.shot !== 'pull' && c.shot !== 'squareCut' && rng.chance(B.stumping * (lofted ? 1.4 : 0.8))) {
      return finish({ tier: cls.tier, contact, lofted, hit: null, out: { how: 'stumped', fielder: 1 }, explain: why('dragged out of the crease and beaten') });
    }
    return finish({ tier: cls.tier, contact, lofted, hit: null, out: null, explain: why(d.hitsStumps ? 'missed it, and the lbw appeal is turned down' : 'beaten') });
  }

  if (contact === 'edge') {
    if (shot.bat === 'crossBat') {
      // Top edge: up in the air, anywhere from behind square to the shot side.
      const side = Math.sign(shot.angle);
      const path = aerialPath(norm(side * rng.range(95, 200)), rng.range(12, 62), rng.range(2.1, 4.2), 1.1);
      const hit = resolveHit(path, c.field, c.players, rng);
      const tail = hit.kind === 'six' ? 'top edge that carries all the way' : hit.kind === 'caught' ? 'top edge' : hit.dropped ? 'top edge, and it is put down' : 'top edge lands safely';
      return finish({ tier: cls.tier, contact, lofted, hit, out: hit.kind === 'caught' ? { how: hit.fielder === 1 ? 'caught behind' : 'caught', fielder: hit.fielder } : null, explain: why(tail) });
    }
    if (d.hitsStumps && rng.chance(B.chopOn)) return finish({ tier: cls.tier, contact, lofted, hit: null, out: { how: 'bowled', fielder: 0 }, explain: why('inside edge onto the stumps') });
    const outside = d.x > 0 || rng.chance(0.4);
    if (outside) {
      if (rng.chance(B.thinEdgeCaught * (shot.bat === 'defence' ? 0.7 : 1))) return finish({ tier: cls.tier, contact, lofted, hit: null, out: { how: 'caught behind', fielder: 1 }, explain: why('thin outside edge') });
      const slip = c.field.spots.findIndex((s) => s.slot === 'slip');
      if (slip >= 0 && rng.chance(0.55)) {
        const s = c.field.spots[slip], path = aerialPath(angleTo(s), dist(s, CONTACT) + 2.5, 0.75, 0.7);
        const t = 0.62, at = { x: s.x, z: s.z };
        if (rng.chance(B.slipCatch * (0.7 + 0.4 * c.players(s.playerId).field.catching))) {
          return finish({ tier: cls.tier, contact, lofted, hit: { path, kind: 'caught', fielder: slip, t, at, fumble: 0, dropped: false, tDrop: 0 }, out: { how: 'caught', fielder: slip }, explain: why('edged to slip') });
        }
      }
      const hit = resolveHit(groundPath(rng.range(140, 158), rng.range(12, 24)), c.field, c.players, rng);
      return finish({ tier: cls.tier, contact, lofted, hit, out: null, explain: why('outside edge') });
    }
    const hit = resolveHit(groundPath(-rng.range(132, 160), rng.range(9, 20)), c.field, c.players, rng);
    return finish({ tier: cls.tier, contact, lofted, hit, out: null, explain: why('inside edge') });
  }

  const q = contact as 'middled' | 'good' | 'mistimed';
  const angle = norm((punch && q !== 'mistimed' ? gapNear(c.field, base, c.soft ? B.softPunch.place : B.punchPlace) : base) + jitter(B.angleSpread[q] * (punch ? 0.8 : 1)));
  let path: HitPath;
  if (shot.bat === 'defence') {
    const [a, b] = B.groundSpeed.defence;
    path = groundPath(norm(base + jitter(22)), rng.range(a, b) * (q === 'mistimed' ? 1.3 : 1), 0.3);
  } else if (lofted) {
    const [a, b] = B.loftCarry[q];
    path = aerialPath(angle, rng.range(a, b) * power, (q === 'mistimed' ? rng.range(...B.loftHang.mistimed) : q === 'good' ? rng.range(...B.loftHang.good) : rng.range(...B.loftHang.middled)) * (c.shot === 'ramp' ? 0.75 : 1), 0.9);
  } else {
    const [a, b] = punch ? (c.soft ? B.softPunch.speed : B.punchSpeed)[q] : B.groundSpeed[q];
    const uppish = punch ? (q === 'mistimed' ? 0.1 : 0.01) : q === 'mistimed' ? (shot.bat === 'crossBat' ? 0.5 : 0.28) : c.shot === 'hook' ? 0.3 : 0.04;
    const speed = rng.range(a, b) * power;
    path = rng.chance(uppish) ? aerialPath(angle, speed * rng.range(0.8, 1.8), rng.range(0.7, 1.7), 0.8) : groundPath(angle, speed, 0.55);
  }
  const hit = resolveHit(path, c.field, c.players, rng);
  const label = hit.fielder >= 0 ? c.field.spots[hit.fielder].label.toLowerCase() : '';
  const strike = q === 'middled' ? 'out of the middle' : q === 'good' ? 'well hit' : lofted ? 'mistimed into the air' : 'mistimed';
  const tail =
    hit.kind === 'six' ? `${strike}, over the rope`
    : hit.kind === 'four' ? `${strike}, into the gap`
    : hit.kind === 'caught' ? `${path.carry > 15 ? (q === 'mistimed' ? 'mistimed' : 'hit well') : 'uppish'}, straight to ${label}`
    : hit.dropped ? `in the air and dropped by ${label}`
    : shot.bat === 'defence' ? 'kept it out'
    : strike;
  return finish({ tier: cls.tier, contact, lofted, hit, out: hit.kind === 'caught' ? { how: hit.fielder === 1 ? 'caught behind' : 'caught', fielder: hit.fielder } : null, explain: why(tail) });
}

/** A dismissal that makes sense for an absurd shot. */
function absurdDismissal(c: ShotContext, rng: Rng): HowOut {
  const d = c.delivery;
  if (c.shot === 'leave') return d.length === 'good' && rng.chance(0.3) ? 'lbw' : 'bowled';
  if (d.length === 'short' || d.height > 0.95) return 'caught behind';
  if (d.hitsStumps) return SHOTS[c.shot!].bat === 'crossBat' && d.length !== 'fullToss' && rng.chance(0.4) ? 'lbw' : 'bowled';
  if (d.kind === 'spin' && rng.chance(0.6)) return 'stumped';
  return 'caught behind';
}

export interface Runner { speed: number }

/** Arrival time of each batter at the end of run n, in seconds after contact. */
export function arrival(n: number, speed: number, isStriker: boolean): number {
  const R = CONFIG.running;
  const first = isStriker ? R.callDelay + R.accelTime + R.pitch / speed : R.callDelay * 0.6 + R.accelTime + (R.pitch - R.backingUp) / speed;
  return first + (n - 1) * (R.turnTime + R.pitch / speed);
}

/** Set off at u seconds after contact instead of at once: how much later every run is finished. */
export const lateBy = (u: number) => Math.max(0, u + 0.2 - CONFIG.running.callDelay);

export function throwTime(hit: HitResult, end: 'striker' | 'bowler', arm: number): number {
  const F = CONFIG.fielding;
  const stumps = { x: 0, z: end === 'striker' ? STUMPS_Z : -STUMPS_Z };
  return hit.t + F.pickup + F.release + dist(hit.at, stumps) / (F.throwSpeed * (0.8 + 0.4 * arm)) + F.gather;
}

/** A catch that does not count: from the moment the ball is in the hands it is fielded like any other. */
export function stillLive(h: HitResult): HitResult {
  let t = h.t; if (h.fielder !== 0 || t >= 0.7) while (t < h.path.hang - 0.02 && ballAt(h.path, t).y > 1.78) t += 0.01;
  const at = ballAt(h.path, t); return dist(at, h.at) > 4 ? { ...h, kind: 'fielded', held: true } : { ...h, kind: 'fielded', held: true, t, at: { x: at.x, z: at.z } };
}

/** Bowled, and it does not count: the ball runs on off the stumps to whoever is nearest. */
export function offStumps(d: Delivery, field: FieldSetting, players: (id: string) => Player, rng: Rng): HitResult {
  const side = rng.chance(0.5) ? 1 : -1, path = groundPath(norm(180 + side * rng.range(12, 55)), rng.range(6, 10) * (0.7 + d.kph / 400), 0.5);
  return { ...resolveHit(path, field, players, rng), off: 'stumps' };
}
/** A thin nick that does not count: the keeper has the ball in the gloves, and it is live. */
export function inGloves(d: Delivery, field: FieldSetting): HitResult {
  const k = field.spots[1], far = dist(k, CONTACT), t = far / ((d.kph / 3.6) * 0.75);
  return { path: aerialPath(angleTo(k), far + 0.5, t + 0.05, 0.7), kind: 'fielded', fielder: 1, t, at: { x: k.x, z: k.z }, fumble: 0, dropped: false, tDrop: 0, held: true, off: 'keeper' };
}

/** With the bails off at the batter's end only the other wicket can be broken quickly. */
const ends = (hit: HitResult): ('striker' | 'bowler')[] => (hit.off === 'stumps' ? ['bowler'] : ['striker', 'bowler']);
const worst = (o: RunAnalysis[]) => o.reduce((a, b) => (b.risk > a.risk ? b : a));

/**
 * A ball that will be caught or cross the rope, as it looks from the middle before anyone knows: someone will field it.
 * The batters are asked about it like any other, so the question never gives the answer away.
 */
export function asFielded(h: HitResult, field: FieldSetting): HitResult {
  if (h.kind === 'caught') { const { held: _, ...x } = stillLive(h); return x; }
  let fielder = 2; field.spots.forEach((s, i) => { if (i > 1 && dist(s, h.at) < dist(field.spots[fielder], h.at)) fielder = i; });
  return { ...h, kind: 'fielded', fielder, t: h.t + 0.4, at: { x: h.at.x * 0.93, z: h.at.z * 0.93 } };
}

export interface RunAnalysis extends RunOption { end: 'striker' | 'bowler'; victim: 'striker' | 'nonStriker' }

const fair = (risk: number) => (risk < CONFIG.running.safeBelow ? 0 : risk);

export function runOptions(hit: HitResult, striker: Player, nonStriker: Player, fielder: Player, max = 3, /** Seconds after the usual call that they set off. */ late = 0, /** The most they may run. */ most = 3): RunAnalysis[] {
  const R = CONFIG.running, out: RunAnalysis[] = [];
  for (let n = 1; n <= Math.min(most, max); n++) {
    out.push(worst(ends(hit).map((end) => {
      // On odd runs the striker is heading for the bowler's end.
      const victim = (end === 'bowler') === (n % 2 === 1) ? 'striker' as const : 'nonStriker' as const;
      const time = arrival(n, (victim === 'striker' ? striker : nonStriker).bat.speed, victim === 'striker') + late;
      const tt = throwTime(hit, end, fielder.field.arm);
      return { runs: n, end, victim, time, throwTime: tt, risk: fair(sigmoid((time - tt - R.margin) / R.riskSpread) * 0.97) };
    })));
  }
  // A fourth comes into it only when the third is there to be run.
  if (out.length > 3 && out[2].risk >= R.fourthIfThird) out.pop();
  return out;
}

/** Seconds for a batter to be home on an overthrow, from when the throw went past. */
export const againTime = (speed: number) => CONFIG.running.wildCall + CONFIG.running.turnTime + CONFIG.running.pitch / speed;
/** How far a wild throw has run on, out of the distance it would roll. */
export const rolled = (u: number) => 1 - Math.exp(-1.1 * u);

/**
 * A wild throw runs past the stumps until somebody gets to it. With a fielder behind the line of the throw it is backed up at once;
 * with nobody there the one waiting at the stumps has to turn and chase, and there may be another run in it.
 */
export function wildThrow(hit: HitResult, done: number, past: 'striker' | 'bowler', field: FieldSetting, players: (id: string) => Player, striker: Player, nonStriker: Player, rng: Rng): Overthrow {
  const F = CONFIG.fielding, R = CONFIG.running, z0 = past === 'striker' ? STUMPS_Z : -STUMPS_Z, way = Math.atan2(-hit.at.x, z0 - hit.at.z) + (rng.range(-14, 14) * Math.PI) / 180, far = rng.range(8, 22);
  const at = (u: number) => ({ x: Math.sin(way) * far * rolled(u), z: z0 + Math.cos(way) * far * rolled(u) }), from = (i: number) => (i === 0 ? { x: 0, z: -STUMPS_Z } : i === 1 ? { x: 0, z: STUMPS_Z } : field.spots[i]);
  let t = 0.8, by = -1; for (; by < 0; t += 0.05) field.spots.forEach((s, i) => { if (by < 0 && i !== hit.fielder && (t > 7 || timeToCover(Math.max(0, dist(from(i), at(t)) - 0.6), i, players(s.playerId)) <= t)) by = i; });
  t -= 0.05; const p = at(t), arm = players(field.spots[by].playerId).field.arm, n = done + 1;
  const o = worst((['striker', 'bowler'] as const).map((end) => {
    const victim = (end === 'bowler') === (n % 2 === 1) ? 'striker' as const : 'nonStriker' as const, time = againTime((victim === 'striker' ? striker : nonStriker).bat.speed);
    const throwTime = t + F.pickup + F.release + dist(p, { x: 0, z: end === 'striker' ? STUMPS_Z : -STUMPS_Z }) / (F.throwSpeed * (0.8 + 0.4 * arm)) + F.gather;
    return { runs: n, end, victim, time, throwTime, risk: fair(sigmoid((time - throwTime - R.margin) / R.riskSpread) * 0.97) };
  }));
  return { past, by, at: p, t, risk: o.risk, end: o.end, victim: o.victim, time: o.time, throwTime: o.throwTime, saved: o.risk > 0.6 };
}

/** The soonest any throw not yet made at time u could break the wicket at that end. */
export const quickestThrow = (hit: HitResult, u: number, end: 'striker' | 'bowler') => Math.max(hit.t + 0.8, u + 0.4 + dist(hit.at, { x: 0, z: end === 'striker' ? STUMPS_Z : -STUMPS_Z }) / 34);

/** Where a batter stands when called back: metres to their ground, and whether they must turn round first. */
export interface Returning { dist: number; turning: boolean }

/** Risk of getting back when called at `u` seconds after contact, before the throw is made. */
export function returnOption(hit: HitResult, u: number, back: { striker: Returning; nonStriker: Returning }, players: { striker: Player; nonStriker: Player }, fielder: Player, completed: number): RunAnalysis {
  const R = CONFIG.running, F = CONFIG.fielding;
  return worst(ends(hit).map((end) => {
    // After an even number of runs each batter belongs at the end they started from.
    const victim = (end === 'striker') === (completed % 2 === 0) ? 'striker' as const : 'nonStriker' as const, b = back[victim];
    const time = u + (b.dist > 0 ? (b.turning ? R.returnTurn : 0) + b.dist / players[victim].bat.speed : 0);
    const len = dist(hit.at, { x: 0, z: end === 'striker' ? STUMPS_Z : -STUMPS_Z });
    const tt = Math.max(throwTime(hit, end, fielder.field.arm), u + 0.3 + len / (F.throwSpeed * (0.8 + 0.4 * fielder.field.arm)) + F.gather);
    return { runs: completed, end, victim, time, throwTime: tt, risk: b.dist === 0 || time - 0.12 <= quickestThrow(hit, u, end) ? 0 : fair(sigmoid((time - tt - R.margin) / R.riskSpread) * 0.97) };
  }));
}

/** A checked stroke can be placed: the angle within reach that is furthest from the men in the ring. */
export function gapNear(field: FieldSetting, angle: number, reach: number): number {
  const ring = field.spots.filter((s, i) => i > 1 && !s.deep).map(angleTo), room = (a: number) => Math.min(40, ...ring.map((r) => angleDiff(r, a)));
  let best = angle, most = room(angle); for (let o = 2; o <= reach; o += 2) for (const a of [angle - o, angle + o]) if (room(a) > most + 0.5) { most = room(a); best = a; } return best;
}

/** How well covered an angle is by the field: 0 open, 1 straight at someone. Used by the UI, captain and bots. */
export function coverage(field: FieldSetting, angle: number, deep: boolean, width = 16): number {
  let best = 0;
  for (const s of field.spots) {
    if (s.slot === 'bowler' || s.slot === 'keeper' || s.deep !== deep) continue;
    best = Math.max(best, 1 - angleDiff(angleTo(s), angle) / width);
  }
  return best;
}
