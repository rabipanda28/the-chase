import { CONFIG } from './config';
import type { FieldMode, FieldSetting, FieldSpot, Vec2 } from './types';
import { CONTACT, dirOf, insideCircle, ropeDistance, STUMPS_Z } from './trajectory';

/** r is metres from the bat, or 'deep' for a boundary rider. */
export interface Slot { label: string; angle: number; r: number | 'deep' }
export const SLOTS: Record<string, Slot> = {
  slip: { label: 'Slip', angle: 168, r: 14 },
  shortThird: { label: 'Short third', angle: 142, r: 24 },
  third: { label: 'Third', angle: 150, r: 'deep' },
  backwardPoint: { label: 'Backward point', angle: 104, r: 25 },
  point: { label: 'Point', angle: 88, r: 25 },
  deepPoint: { label: 'Deep point', angle: 90, r: 'deep' },
  cover: { label: 'Cover', angle: 62, r: 26 },
  extraCover: { label: 'Extra cover', angle: 42, r: 28 },
  deepCover: { label: 'Deep cover', angle: 62, r: 'deep' },
  deepExtra: { label: 'Deep extra cover', angle: 42, r: 'deep' },
  midOff: { label: 'Mid-off', angle: 20, r: 31 },
  longOff: { label: 'Long-off', angle: 17, r: 'deep' },
  longOn: { label: 'Long-on', angle: -17, r: 'deep' },
  midOn: { label: 'Mid-on', angle: -22, r: 31 },
  midwicket: { label: 'Midwicket', angle: -50, r: 27 },
  deepMidwicket: { label: 'Deep midwicket', angle: -56, r: 'deep' },
  cowCorner: { label: 'Cow corner', angle: -40, r: 'deep' },
  squareLeg: { label: 'Square leg', angle: -86, r: 25 },
  deepSquare: { label: 'Deep square leg', angle: -88, r: 'deep' },
  shortFine: { label: 'Short fine leg', angle: -140, r: 23 },
  deepBackwardSquare: { label: 'Deep backward square', angle: -116, r: 'deep' },
  fineLeg: { label: 'Fine leg', angle: -150, r: 'deep' },
  longStop: { label: 'Deep fine leg', angle: -172, r: 'deep' },
};
export type SlotId = keyof typeof SLOTS & string;

export function slotPosition(id: string): Vec2 {
  const s = SLOTS[id], v = dirOf(s.angle);
  const r = s.r === 'deep' ? ropeDistance(s.angle) - 3.5 : s.r;
  return { x: CONTACT.x + v.x * r, z: CONTACT.z + v.z * r };
}
export const isDeep = (id: string) => SLOTS[id].r === 'deep';

export const BOWLER_SPOT: Vec2 = { x: 0.6, z: -6 };
export const keeperSpot = (pace: boolean): Vec2 => ({ x: 0.45, z: STUMPS_Z + (pace ? 13 : 1.3) });

/** slots: nine outfield slot ids. fielders: nine player ids, best movers first. */
export function buildField(mode: FieldMode, note: string, slots: string[], bowlerId: string, keeperId: string, fielders: string[], pace: boolean): FieldSetting {
  if (slots.length !== 9) throw new Error(`A field needs 9 outfield slots, got ${slots.length}`);
  const ordered = [...slots].sort((a, b) => Number(isDeep(b)) - Number(isDeep(a)));
  const spots: FieldSpot[] = [
    { ...BOWLER_SPOT, slot: 'bowler', label: 'Bowler', playerId: bowlerId, deep: false },
    { ...keeperSpot(pace), slot: 'keeper', label: 'Keeper', playerId: keeperId, deep: false },
    ...ordered.map((s, i) => ({ ...slotPosition(s), slot: s, label: SLOTS[s].label, playerId: fielders[i], deep: isDeep(s) })),
  ];
  return { mode, note, spots };
}

export function fieldErrors(f: FieldSetting): string[] {
  const e: string[] = [];
  if (f.spots.length !== 11) e.push(`${f.spots.length} fielders`);
  if (new Set(f.spots.map((s) => s.playerId)).size !== 11) e.push('duplicate player');
  if (new Set(f.spots.map((s) => s.slot)).size !== 11) e.push('duplicate position');
  if (!f.spots.some((s) => s.slot === 'bowler') || !f.spots.some((s) => s.slot === 'keeper')) e.push('missing bowler or keeper');
  const out = f.spots.filter((s) => !insideCircle(s)).length;
  if (out > CONFIG.match.maxOutsideCircle) e.push(`${out} outside the circle`);
  return e;
}
