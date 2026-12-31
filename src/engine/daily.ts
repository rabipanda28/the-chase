import type { Difficulty } from './types';

/** The date on this device's own clock, as 2026-12-31. Today's chase changes when this does. */
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayOf = (key: string) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
/** Medium in the week, Hard on Saturday and Sunday. The seed comes from the date alone, so every device gets the same chase. */
export function dailyOf(key: string): { seed: number; difficulty: Difficulty } {
  let h = 2166136261; for (const c of `the-chase/${key}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return { seed: (h ^ (h >>> 15)) >>> 0, difficulty: [0, 6].includes(dayOf(key).getDay()) ? 'hard' : 'medium' };
}
/** The seven dates ending with this one, oldest first, with the first letter of each weekday. */
export const weekTo = (key: string) => Array.from({ length: 7 }, (_, i) => { const d = dayOf(key); d.setDate(d.getDate() - 6 + i); return { key: dateKey(d), day: 'SMTWTFS'[d.getDay()] }; });
