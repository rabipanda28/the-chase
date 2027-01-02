import type { Delivery, Kind, Length, Line, ShotId, Tier } from './types';

/** null means the shot is truly absurd against that ball: tier 3, automatically out. */
type Fit = number | null;
const LENGTHS: Length[] = ['yorker', 'fullToss', 'full', 'good', 'back', 'short'];
const LINES: Line[] = ['wideOff', 'outsideOff', 'offStump', 'middle', 'legStump', 'downLeg'];

export type Direction = 'straight' | 'off' | 'leg' | 'behind';

export interface ShotDef {
  id: ShotId;
  name: string;
  dir: Direction;
  /** Direct key. */
  key: string;
  /** Degrees from straight. Positive is the off side. */
  angle: number;
  /** `ground`: hit full or punched, never in the air. */
  loft: 'toggle' | 'ground' | 'never' | 'always';
  bat: 'straightBat' | 'crossBat' | 'defence';
  /** Yorker, full toss, full, good, back of a length, short. */
  length: { pace: Fit[]; spin: Fit[] };
  /** Wide off, outside off, off stump, middle, leg stump, down leg. */
  line: Fit[];
  /** Relative hitting power. */
  power: number;
  hint: string;
}

const same = (a: Fit[]) => ({ pace: a, spin: a });

export const SHOTS: Record<ShotId, ShotDef> = {
  straightDrive: { id: 'straightDrive', name: 'Straight drive', dir: 'straight', key: 'Q', angle: 3, loft: 'toggle', bat: 'straightBat', power: 1,
    length: { pace: [0.5, 0.95, 1, 0.62, 0.25, null], spin: [0.55, 1, 1, 0.75, 0.3, null] }, line: [0.3, 0.75, 1, 1, 0.75, 0.3], hint: 'Full and straight' },
  onDrive: { id: 'onDrive', name: 'On drive', dir: 'straight', key: 'W', angle: -26, loft: 'toggle', bat: 'straightBat', power: 0.97,
    length: { pace: [0.45, 0.95, 1, 0.6, 0.25, null], spin: [0.5, 1, 1, 0.75, 0.3, null] }, line: [null, 0.35, 0.65, 0.95, 1, 0.6], hint: 'Full, middle and leg' },
  forwardDefence: { id: 'forwardDefence', name: 'Forward defence', dir: 'straight', key: 'E', angle: 8, loft: 'never', bat: 'defence', power: 1,
    length: same([0.75, 0.85, 1, 0.95, 0.45, 0.15]), line: [0.5, 0.85, 1, 1, 0.95, 0.6], hint: 'Anything full or good length' },
  backFootDefence: { id: 'backFootDefence', name: 'Back-foot defence', dir: 'straight', key: 'R', angle: 14, loft: 'never', bat: 'defence', power: 1,
    length: same([0.25, 0.4, 0.3, 0.7, 1, 0.75]), line: [0.5, 0.85, 1, 1, 0.95, 0.6], hint: 'Back of a length' },

  offDrive: { id: 'offDrive', name: 'Off drive', dir: 'off', key: 'G', angle: 25, loft: 'toggle', bat: 'straightBat', power: 0.98,
    length: { pace: [0.45, 0.95, 1, 0.62, 0.25, null], spin: [0.5, 1, 1, 0.75, 0.3, null] }, line: [0.4, 0.95, 1, 0.68, 0.35, null], hint: 'Full, on or just outside off' },
  coverDrive: { id: 'coverDrive', name: 'Cover drive', dir: 'off', key: 'A', angle: 52, loft: 'toggle', bat: 'straightBat', power: 0.97,
    length: { pace: [0.4, 0.95, 1, 0.62, 0.25, null], spin: [0.45, 1, 1, 0.75, 0.3, null] }, line: [0.65, 1, 0.85, 0.45, 0.2, null], hint: 'Full, outside off' },
  squareCut: { id: 'squareCut', name: 'Square cut', dir: 'off', key: 'S', angle: 86, loft: 'toggle', bat: 'crossBat', power: 0.98,
    length: { pace: [null, 0.35, 0.2, 0.52, 1, 0.85], spin: [null, 0.35, 0.2, 0.55, 1, 0.9] }, line: [0.95, 1, 0.5, 0.2, null, null], hint: 'Short and wide of off' },
  lateCut: { id: 'lateCut', name: 'Late cut', dir: 'off', key: 'D', angle: 138, loft: 'never', bat: 'straightBat', power: 0.8,
    length: { pace: [0.35, 0.3, 0.4, 0.75, 0.95, 0.35], spin: [0.3, 0.3, 0.4, 0.8, 1, 0.5] }, line: [0.8, 1, 0.62, 0.2, null, null], hint: 'Good or short, outside off' },
  reverseSweep: { id: 'reverseSweep', name: 'Reverse sweep', dir: 'off', key: 'F', angle: 102, loft: 'toggle', bat: 'crossBat', power: 0.85,
    length: { pace: [0.3, 0.5, 0.5, 0.35, 0.15, null], spin: [0.45, 0.75, 0.95, 0.9, 0.4, null] }, line: [0.45, 0.85, 1, 0.9, 0.65, 0.3], hint: 'Full or good, spin' },
  backFootDrive: { id: 'backFootDrive', name: 'Back-foot drive', dir: 'off', key: 'Z', angle: 40, loft: 'ground', bat: 'straightBat', power: 0.93,
    length: { pace: [null, 0.45, 0.2, 0.64, 1, 0.25], spin: [null, 0.5, 0.25, 0.7, 1, 0.6] }, line: [0.3, 0.72, 1, 0.8, 0.4, null], hint: 'Back of a length, near off stump' },

  flick: { id: 'flick', name: 'Flick', dir: 'leg', key: 'H', angle: -62, loft: 'toggle', bat: 'straightBat', power: 0.92,
    length: same([0.62, 0.95, 1, 0.85, 0.62, 0.25]), line: [null, 0.3, 0.65, 0.95, 1, 1], hint: 'Straight or on the pads' },
  pull: { id: 'pull', name: 'Pull', dir: 'leg', key: 'J', angle: -76, loft: 'toggle', bat: 'crossBat', power: 1,
    length: { pace: [null, 0.75, 0.2, 0.45, 0.95, 1], spin: [null, 0.85, 0.25, 0.5, 1, 1] }, line: [0.3, 0.62, 0.9, 1, 1, 0.75], hint: 'Short, straight-ish' },
  hook: { id: 'hook', name: 'Hook', dir: 'leg', key: 'K', angle: -118, loft: 'toggle', bat: 'crossBat', power: 0.97,
    length: { pace: [null, 0.3, null, 0.2, 0.62, 1], spin: [null, 0.3, null, 0.2, 0.45, 0.6] }, line: [0.2, 0.4, 0.8, 1, 1, 0.8], hint: 'Bouncer at the body' },
  sweep: { id: 'sweep', name: 'Sweep', dir: 'leg', key: 'L', angle: -106, loft: 'toggle', bat: 'crossBat', power: 0.87,
    length: { pace: [0.18, 0.6, 0.42, 0.24, 0.12, null], spin: [0.45, 0.85, 1, 1, 0.45, null] }, line: [0.2, 0.55, 0.85, 1, 1, 0.9], hint: 'Spin, straight or leg' },
  slogSweep: { id: 'slogSweep', name: 'Slog sweep', dir: 'leg', key: ';', angle: -56, loft: 'always', bat: 'crossBat', power: 1.05,
    length: { pace: [0.35, 0.9, 0.75, 0.55, 0.35, null], spin: [0.45, 0.95, 1, 0.95, 0.5, null] }, line: [0.25, 0.6, 0.85, 1, 1, 0.7], hint: 'Full, in your arc. Always aerial' },

  ramp: { id: 'ramp', name: 'Ramp', dir: 'behind', key: 'T', angle: 174, loft: 'always', bat: 'straightBat', power: 0.72,
    length: { pace: [0.55, 0.8, 0.75, 0.62, 0.5, 0.55], spin: [0.3, 0.6, 0.55, 0.45, 0.35, 0.3] }, line: [0.35, 0.65, 0.95, 1, 0.95, 0.65], hint: 'Pace, straight. Always aerial' },
  leave: { id: 'leave', name: 'Leave', dir: 'behind', key: 'Y', angle: 0, loft: 'never', bat: 'defence', power: 0,
    length: same([1, 1, 1, 1, 1, 1]), line: [1, 1, 1, 1, 1, 1], hint: 'Wides and balls missing the stumps' },
};
export const SHOT_IDS = Object.keys(SHOTS) as ShotId[];
export const SHOTS_BY_DIR = (d: Direction) => SHOT_IDS.filter((s) => SHOTS[s].dir === d);

/** A shot and how it is hit. Without `lofted` or `punch` it is hit full, along the ground. */
export interface Pick { shot: ShotId; lofted: boolean; punch?: boolean }
/** A shot that can be hit full or punched, and most of them lofted too. */
export const hasWays = (s: ShotId) => SHOTS[s].loft === 'toggle' || SHOTS[s].loft === 'ground';
export const samePick = (a: Pick, b: Pick) => a.shot === b.shot && (!hasWays(a.shot) || (isLofted(a.shot, a.lofted) === isLofted(b.shot, b.lofted) && !!a.punch === !!b.punch));
export const isPunched = (shot: ShotId, punch?: boolean) => !!punch && hasWays(shot);
export const isLofted = (shot: ShotId, toggle: boolean) => SHOTS[shot].loft === 'always' || (SHOTS[shot].loft === 'toggle' && toggle);

export interface Classification { tier: Tier; fit: number; lengthFit: number; lineFit: number; why: string }

const LEN_TEXT: Record<Length, string> = { yorker: 'a yorker', fullToss: 'a full toss', full: 'a full ball', good: 'a good-length ball', back: 'a ball back of a length', short: 'a bouncer' };
const SENSIBLE = 0.6;
/** Off the seamers the pull is for a ball between waist and chest, and the hook for one at the chest or the head. */
const TALL: Partial<Record<ShotId, Record<'waist' | 'chest' | 'head', number>>> = { pull: { waist: 1, chest: 1, head: 0.42 }, hook: { waist: 0.35, chest: 0.85, head: 1 } };
/** How much harder a quick ball makes the pull or the hook, 0 to 1. Nothing up to 128 km/h. */
export const hurry = (shot: ShotId, d: Delivery) => (d.reach && d.reach !== 'low' && shot in TALL ? Math.min(1, Math.max(0, (d.kph - 128) / 20)) : 0);

function lengthProblem(s: ShotDef, l: Length): string {
  const n = s.name.toLowerCase();
  if ((s.bat === 'crossBat' || s.id === 'backFootDrive') && (l === 'yorker' || l === 'full')) return `Too full to ${n}`;
  if (l === 'short' || l === 'back') return `Too short to ${n}`;
  if (l === 'yorker') return `Hard to get under a yorker`;
  return `Not the length to ${n}`;
}
function lineProblem(s: ShotDef, l: Line): string {
  const n = s.name.toLowerCase();
  if (l === 'wideOff' || l === 'outsideOff') return `Too wide to ${n}`;
  if (l === 'downLeg') return `Too far down leg to ${n}`;
  return `Too straight to ${n}`;
}

export function classify(shot: ShotId, d: Delivery): Classification {
  const s = SHOTS[shot];
  if (shot === 'leave') {
    return d.hitsStumps
      ? { tier: 'wrong', fit: 0, lengthFit: 0, lineFit: 0, why: 'Left a ball that was hitting the stumps' }
      : { tier: 'sensible', fit: 1, lengthFit: 1, lineFit: 1, why: d.wide ? 'Left alone, and it is a wide' : d.height > 1.45 ? 'Good leave: chest to head high, so a fair bouncer' : 'Good leave, missing the stumps' };
  }
  const tall = d.kind === 'pace' && d.reach && d.reach !== 'low' ? TALL[shot]?.[d.reach] : undefined, lf = tall ?? s.length[d.kind][LENGTHS.indexOf(d.length)];
  const nf = s.line[LINES.indexOf(d.line)];
  if (lf === null) return { tier: 'wrong', fit: 0, lengthFit: 0, lineFit: nf ?? 0, why: `You cannot ${verb(shot)} ${LEN_TEXT[d.length]}` };
  if (nf === null) return { tier: 'wrong', fit: 0, lengthFit: lf, lineFit: 0, why: `You cannot ${verb(shot)} a ball ${d.line === 'wideOff' ? 'that wide of off stump' : 'on that line'}` };
  const fit = Math.min(lf, nf) * 0.65 + lf * nf * 0.35;
  const tier: Tier = lf >= SENSIBLE && nf >= SENSIBLE ? 'sensible' : 'risky';
  const why = tier === 'sensible' ? `Good match: ${s.name.toLowerCase()} to ${LEN_TEXT[d.length]}`
    : lf <= nf ? tall ? `Too ${d.reach === 'head' ? 'high' : 'low'} to ${s.name.toLowerCase()}` : lengthProblem(s, d.length) : lineProblem(s, d.line);
  return { tier, fit, lengthFit: lf, lineFit: nf, why };
}

/** Out every time the rules allow it. After a no-ball, or on a free hit, nothing is. */
export const certainOut = (shot: ShotId, d: Delivery, freeHit: boolean) => !freeHit && !d.noBall && classify(shot, d).tier === 'wrong';

const VERBS: Partial<Record<ShotId, string>> = {
  forwardDefence: 'defend', backFootDefence: 'defend', straightDrive: 'drive', coverDrive: 'cover drive', onDrive: 'on drive', backFootDrive: 'back-foot drive',
  squareCut: 'cut', lateCut: 'late cut', reverseSweep: 'reverse sweep', slogSweep: 'slog sweep',
};
export const verb = (s: ShotId) => VERBS[s] ?? SHOTS[s].name.toLowerCase();

export const kindName = (k: Kind) => (k === 'pace' ? 'Pace' : 'Spin');

/** What the height and pace of this ball mean for the pull or the hook, in two words for its button. Nothing for other shots or lower balls. */
export function riseOf(shot: ShotId, d: Delivery): { text: string; bad: boolean } | null {
  const t = TALL[shot]; if (!t || d.kind !== 'pace' || !d.reach || d.reach === 'low') return null;
  return t[d.reach] < SENSIBLE ? { text: d.reach === 'head' ? 'too high' : 'too low', bad: true } : hurry(shot, d) >= 0.4 ? { text: `${d.reach}, quick`, bad: true } : { text: `${d.reach} high`, bad: false };
}
