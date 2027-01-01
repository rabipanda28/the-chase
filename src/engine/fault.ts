import type { Cost, Delivery, ShotId } from './types';

/** How a mistake shows in the body: the front foot short of the ball, the head falling over to the off side, or the bottom hand turning the face too soon. */
export type Fault = 'foot' | 'head' | 'hand';

/** Played off a stride to the ball. */
export const FRONT: ShotId[] = ['straightDrive', 'offDrive', 'coverDrive', 'onDrive', 'flick', 'forwardDefence'];

/** What the body does on a poor shot that paid most for this. Nothing where the cause is not one a body can show. A foot is only ever short of a ball that pitched short of it. */
export function faultOf(cost: Cost | undefined, shot: ShotId, d: Delivery): Fault | null {
  if (cost === 'length') return FRONT.includes(shot) && (d.length === 'good' || d.length === 'back' || d.length === 'short') ? 'foot' : 'head';
  return cost === 'line' || cost === 'pace' ? 'head' : cost === 'loft' || cost === 'slower' ? 'hand' : null;
}

/** The same, in a few words. */
export function costWords(cost: Cost | undefined, shot: ShotId, d: Delivery): string {
  if (!cost) return '';
  return { length: faultOf(cost, shot, d) === 'foot' ? 'foot short of the ball' : 'head falling over', line: 'head falling over', loft: 'bottom hand too hard', slower: 'bottom hand too soon', pace: 'hurried, head falling over',
    repeat: 'same shot too often', new: 'not settled yet', rate: 'rushed by the run rate', weak: 'not a favourite shot' }[cost];
}
