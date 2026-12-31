import { CONFIG } from './config';
import { timeToCover } from './outcome';
import { ALL_PLAYERS } from './players';
import { along, CONTACT, dirOf, ropeDistance } from './trajectory';
import type { FieldSetting, HitResult } from './types';

/**
 * How hard the fielder had to work for the ball. It only reads what the rules have already decided, so it changes no result:
 * it tells the picture when a dive or a slide is honest.
 *  dive: the only moment they could reach it, and it was going across them.
 *  slide: running after it, or stopping it just inside the rope.
 */
export type Effort = 'dive' | 'slide' | null;

const F = CONFIG.fielding;
const need = (field: FieldSetting, i: number, x: number, z: number, reach = F.reach) => timeToCover(Math.hypot(field.spots[i].x - x, field.spots[i].z - z) - reach, i, ALL_PLAYERS[field.spots[i].playerId]);

export function effort(h: HitResult, field: FieldSetting): Effort {
  if (h.kind === 'four' || h.kind === 'six' || h.dropped || h.fielder < 2) return null; // The bowler and the keeper have their own ways.
  const v = dirOf(h.path.angle), s = field.spots[h.fielder], far = Math.hypot(h.at.x - s.x, h.at.z - s.z);
  if (h.kind === 'caught' || h.held) {
    // At a stretch, and low: they were still on the way when it came down.
    const land = { x: CONTACT.x + v.x * h.path.carry, z: CONTACT.z + v.z * h.path.carry };
    return h.path.hang > 0.9 && Math.hypot(land.x - s.x, land.z - s.z) > 3 && h.path.hang - need(field, h.fielder, land.x, land.z, F.catchReach) < 0.25 ? 'dive' : null;
  }
  if (far < 2.2) return null;
  const rope = ropeDistance(h.path.angle), here = along(h.path, h.t), pace = (along(h.path, h.t + 0.05).d - here.d) / 0.05; if (pace < 3.5) return null;
  let spare = 0; for (let t = h.t + 0.05; t < h.t + 4; t += 0.05) { const { d } = along(h.path, t); if (d >= rope) break; spare = Math.max(spare, t - need(field, h.fielder, CONTACT.x + v.x * d, CONTACT.z + v.z * d)); }
  const chasing = ((h.at.x - s.x) * v.x + (h.at.z - s.z) * v.z) / far > 0.55;
  if (chasing || (rope - here.d < 4 && far > 5)) return 'slide';
  return spare < 0.45 ? 'dive' : null;
}

/** For a four along the ground: the fielder who got so near that only a full-length dive was left, and how many seconds late they were. */
export function beaten(h: HitResult, field: FieldSetting): number {
  if (h.kind !== 'four') return -1;
  let best = -1, least = 0.45; field.spots.forEach((_, i) => { if (i < 2) return; const late = need(field, i, h.at.x, h.at.z) - h.t; if (late > 0 && late < least) { least = late; best = i; } }); return best;
}
