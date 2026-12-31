import { CONFIG } from './config';
import { buildField, isDeep, SLOTS } from './field';
import { Rng } from './rng';
import { SHOTS } from './shots';
import { angleDiff } from './trajectory';
import type { FieldMode, FieldSetting, Player, ShotId } from './types';

export interface CaptainView {
  strikerSkill: number;
  partnerSkill: number;
  ballsLeftInOver: number;
  runsNeeded: number;
  ballsLeft: number;
  wicketsInHand: number;
  bowler: Player;
  keeperId: string;
  fielders: Player[];
  /** Most recent last. */
  recentShots: { shot: ShotId; lofted: boolean; runs: number }[];
  smarts: number;
}

const T: Record<FieldMode, { pace: string[]; spin: string[] }> = {
  spread: {
    pace: ['longOn', 'longOff', 'deepMidwicket', 'deepCover', 'fineLeg', 'point', 'extraCover', 'midwicket', 'shortThird'],
    spin: ['longOn', 'longOff', 'deepMidwicket', 'deepCover', 'deepSquare', 'point', 'extraCover', 'midwicket', 'shortFine'],
  },
  attack: {
    pace: ['slip', 'backwardPoint', 'cover', 'midOff', 'midOn', 'midwicket', 'squareLeg', 'deepMidwicket', 'fineLeg'],
    spin: ['slip', 'point', 'cover', 'midOff', 'midOn', 'midwicket', 'squareLeg', 'deepMidwicket', 'longOn'],
  },
  squeeze: {
    pace: ['backwardPoint', 'cover', 'extraCover', 'midOff', 'midOn', 'midwicket', 'squareLeg', 'deepMidwicket', 'fineLeg'],
    spin: ['backwardPoint', 'cover', 'extraCover', 'midOff', 'midOn', 'midwicket', 'squareLeg', 'deepMidwicket', 'longOn'],
  },
  defend: {
    pace: ['longOn', 'longOff', 'deepMidwicket', 'deepExtra', 'third', 'point', 'cover', 'midwicket', 'shortFine'],
    spin: ['longOn', 'longOff', 'deepMidwicket', 'deepExtra', 'deepSquare', 'point', 'cover', 'midwicket', 'shortThird'],
  },
};

export function chooseMode(v: CaptainView): { mode: FieldMode; note: string } {
  const perBall = v.runsNeeded / Math.max(1, v.ballsLeft);
  const strong = v.strikerSkill >= v.partnerSkill + 0.12;
  const weak = v.partnerSkill >= v.strikerSkill + 0.12;
  if (v.runsNeeded <= 2) return { mode: 'squeeze', note: 'Everyone up to stop the single. The scores are nearly level.' };
  if (v.ballsLeft <= 6 && perBall >= 2.2) return { mode: 'defend', note: 'Boundary riders out. Only the big hits hurt now.' };
  if (strong) {
    const late = v.ballsLeftInOver <= (v.smarts > 0.6 ? 2 : 1);
    if (late && perBall < 2.4) return { mode: 'squeeze', note: 'Field in, trying to keep the set batter off strike next over.' };
    if (perBall >= 2) return { mode: 'defend', note: 'Spread wide to protect the rope.' };
    return { mode: 'spread', note: 'Single on offer to get the set batter off strike.' };
  }
  if (weak) {
    if (v.ballsLeftInOver <= 1 && v.smarts > 0.6 && perBall < 1.6) return { mode: 'spread', note: 'Happy for the tailender to take one and keep the strike.' };
    return { mode: 'attack', note: 'Field up. They want the wicket and will not give the single.' };
  }
  return perBall > 1.7 ? { mode: 'defend', note: 'Protecting the boundaries.' } : { mode: 'attack', note: 'Attacking the lower order.' };
}

/** Moves one or two fielders to cover shots the batters keep playing. */
export function adapt(slots: string[], recent: CaptainView['recentShots'], smarts: number, rng: Rng): { slots: string[]; note: string } {
  const out = [...slots];
  const score = new Map<ShotId, { n: number; lofted: number }>();
  recent.slice(-9).forEach((r, i, a) => {
    if (SHOTS[r.shot].bat === 'defence') return;
    const w = 0.5 + (0.5 * (i + 1)) / a.length, e = score.get(r.shot) ?? { n: 0, lofted: 0 };
    e.n += w * (r.runs >= 4 ? 1.6 : 1); if (r.lofted || r.runs >= 4) e.lofted += w; score.set(r.shot, e);
  });
  const hot = [...score.entries()].filter(([, e]) => e.n >= 1.5).sort((a, b) => b[1].n - a[1].n).slice(0, 2);
  let note = '';
  for (const [shot, e] of hot) {
    if (!rng.chance(smarts)) continue;
    const angle = SHOTS[shot].angle, wantDeep = e.lofted > 0.6 || SHOTS[shot].loft === 'always';
    if (out.some((s) => isDeep(s) === wantDeep && angleDiff(SLOTS[s].angle, angle) <= 9)) continue;
    const target = Object.keys(SLOTS).filter((s) => isDeep(s) === wantDeep && s !== 'slip' && !out.includes(s)).sort((a, b) => angleDiff(SLOTS[a].angle, angle) - angleDiff(SLOTS[b].angle, angle))[0];
    if (!target || angleDiff(SLOTS[target].angle, angle) > 20) continue;
    // Give up the like-for-like fielder furthest from anything the batters are playing.
    const deepCount = out.filter(isDeep).length;
    const pool = out.filter((s) => (wantDeep && deepCount < CONFIG.match.maxOutsideCircle ? !isDeep(s) : isDeep(s) === wantDeep));
    const cost = (s: string) => Math.min(...hot.map(([h]) => angleDiff(SLOTS[s].angle, SHOTS[h].angle)));
    const drop = pool.sort((a, b) => cost(b) - cost(a))[0];
    if (!drop) continue;
    out[out.indexOf(drop)] = target;
    note = `${SLOTS[drop].label} moves to ${SLOTS[target].label.toLowerCase()} for the ${SHOTS[shot].name.toLowerCase()}.`;
  }
  return { slots: out, note };
}

export function setField(v: CaptainView, rng: Rng): FieldSetting {
  const { mode, note } = chooseMode(v), kind = v.bowler.bowl!.kind;
  const a = adapt(T[mode][kind], v.recentShots, v.smarts, rng);
  const men = [...v.fielders].sort((x, y) => y.bat.speed + y.field.arm - x.bat.speed - x.field.arm).map((p) => p.id);
  return buildField(mode, a.note || note, a.slots, v.bowler.id, v.keeperId, men, kind === 'pace');
}

/** Chooses from the bowlers who can legally bowl this over without stranding the rest of the innings. */
export function chooseBowler(options: Player[], left: Record<string, number>, oversToGo: number, striker: Player, partner: Player, rng: Rng): Player {
  let best = options[0], bestScore = -1e9;
  for (const p of options) {
    const b = p.bowl!;
    let s = b.skill * 3 + b.control;
    if (b.kind === 'pace') s += 0.35;
    // Match-ups: bowl what the batters like least, weighted to the one on strike.
    s += (1 - (striker.bat[b.kind] * 0.65 + partner.bat[b.kind] * 0.35)) * 1.6;
    // Hold the best bowler back if they have only one or two overs and the end is not here yet.
    if (oversToGo > 2 && left[p.id] <= 1 && b.skill > 0.8) s -= 0.9;
    s += rng.gauss(0.22);
    if (s > bestScore) { bestScore = s; best = p; }
  }
  return best;
}
