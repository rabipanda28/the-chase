import { confidenceOf, moodOf, MOODS } from '../engine/confidence';
import { ALL_PLAYERS } from '../engine/players';
import type { Match } from '../engine/match';
import { SHOTS } from '../engine/shots';
import type { BallRecord } from '../engine/types';
import * as L from './lines';
import type { Bank, Ctx, Told } from './lines';

const sur = (id: string) => ALL_PLAYERS[id].name.split(' ').slice(-1)[0];
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

const REGION: [number, string][] = [[12, 'back past the bowler'], [38, 'through mid off'], [68, 'through the covers'], [98, 'square on the off side'], [130, 'behind point'], [180, 'down to third']];
const LEG: [number, string][] = [[12, 'back past the bowler'], [40, 'wide of mid on'], [75, 'through midwicket'], [105, 'square on the leg side'], [150, 'round to fine leg'], [180, 'over the keeper']];
export const region = (angle: number) => (angle >= 0 ? REGION : LEG).find(([a]) => Math.abs(angle) <= a)![1];

const WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], word = (n: number) => WORDS[n] ?? `${n}`;
const boundary = (r?: BallRecord | null) => r?.hit?.kind === 'four' || r?.hit?.kind === 'six', dot = (r: BallRecord) => r.legal && !r.batRuns && !r.extras && !r.wicket;
const row = (h: BallRecord[], f: (r: BallRecord) => boolean) => { let n = 0; while (n < h.length && f(h[h.length - 1 - n])) n++; return n; };
/** How many lines go by before one may be heard again, while its bank has others. */
const REST = 70;
type Slots = Record<string, string>;

/** Text for every ball. It has its own random source so it can never disturb the match's seeded one. */
export class Commentary {
  private said = new Map<string, number>(); private count = 0; private aside: Bank | null = null;
  constructor(private random: () => number = Math.random) {}
  /** One that has not been heard lately. When all have, one of those heard longest ago. */
  private pick(b: Bank): string {
    const age = (l: string) => this.count - (this.said.get(l) ?? -1e6), fresh = b.filter((l) => age(l) > REST), from = fresh.length ? fresh : [...b].sort((x, y) => age(y) - age(x)).slice(0, Math.ceil(b.length / 3)), line = from[Math.floor(this.random() * from.length)];
    this.said.set(line, ++this.count); return line;
  }
  /** Prefers something particular to this ball that has not been said lately, and otherwise falls back on the general lines. */
  private choose([b, told]: [Bank, Told[]?], c: Ctx): string {
    const own = (told ?? []).filter(([f]) => f(c)).flatMap(([, l]) => l).filter((l) => this.count - (this.said.get(l) ?? -1e6) > REST);
    return this.pick(own.length && this.random() < 0.55 ? own : b);
  }

  /** The line for a finished ball. */
  ball(m: Match, r: BallRecord): string {
    const c = this.context(m, r), s = this.slots(m, r, c), put = (l: string) => this.fill(l, s), parts = [put(m.result && r.extraType === 'wide' && !r.wicket ? this.pick(L.WIDE_END) : this.choose(this.bank(r), c))];
    const ran = !!r.reprieve && !r.wicket && !!r.batRuns; if (ran && !r.overthrow) parts.push(put(this.pick(L.RAN)));
    if (r.extraType === 'noBall') parts.push(put(this.pick(m.result ? L.NOBALL_END : L.NOBALL)));
    else if (r.reprieve && !r.wicket && !ran) parts.push(put(this.pick(L.SAVED)));
    if (!r.wicket && r.risk >= 0.4) parts.push(this.pick(L.LUCK));
    if (m.result) parts.push(this.end(m));
    else { const a = this.after(m, r, c, parts.length > 1); if (a) parts.push(put(this.pick(a))); this.aside = a; }
    return parts.join(' ');
  }
  private context(m: Match, r: BallRecord): Ctx {
    const h = m.history.slice(0, m.history.indexOf(r) + 1), f = r.hit?.fielder ?? -1, b = m.batters[r.striker], last = h[h.length - 2];
    return { r, last: last && !last.endOfOver ? last : null, out: f > 1, deep: f > 1 && r.field.spots[f].deep, pace: r.delivery.kind === 'pace', dots: row(h, dot), hits: row(h, (x) => boundary(x) && x.striker === r.striker), fresh: b.startBalls === 0 && b.balls === 1 };
  }
  private bank(r: BallRecord): [Bank, Told[]?] {
    const a = r.appeal, poor = r.contact === 'edge' || r.contact === 'mistimed'; if (a) return [!a.by ? (a.given ? L.GIVEN : L.TURNED) : a.out === a.given ? (a.out ? L.NO_USE : L.THEY_WASTE) : a.out ? L.FOUND_OUT : L.SAVED_BY];
    const over = r.overthrow; if (over?.out) return [L.WILD_OUT]; if (over) return [over.saved ? L.WILD_SAVED : over.took ? L.WILD : L.WILD_STAY];
    if (r.wicket) return ({ bowled: [L.BOWLED, L.BOWLEDS], lbw: [L.LBW], caught: [L.CAUGHT, L.CAUGHTS], 'caught behind': [L.BEHIND], stumped: [L.STUMPED], 'run out': [L.RUNOUT] } as Record<string, [Bank, Told[]?]>)[r.wicket.how];
    if (r.reprieve) return [L.REPRIEVE[r.reprieve]];
    if (r.extraType === 'wide') return [L.WIDE];
    if (r.hit?.kind === 'six') return poor ? [L.SIX_POOR] : [L.SIX, L.SIXES];
    if (r.hit?.kind === 'four') return poor ? [L.FOUR_POOR, L.FOUR_POORS] : [L.FOUR, L.FOURS];
    if (r.hit?.dropped) return [L.DROP, L.DROPS];
    if (r.sentBack) return [[L.BACK, L.BACK_ONE, L.BACK_TWO][Math.min(2, r.sentBack - 1)]];
    if (r.batRuns) return r.batRuns === 1 ? [L.ONE, L.ONES] : r.batRuns === 2 ? [L.TWO, L.TWOS] : r.batRuns === 3 ? [L.THREE] : [L.FOUR_RUN];
    if (r.shot === 'leave') return [L.LEAVE];
    if (r.contact === 'miss') return [L.MISS, L.MISSES];
    if (SHOTS[r.shot].bat === 'defence') return [L.DEFEND, L.DEFENDS];
    return r.options.length ? [L.STAY, L.STAYS] : [L.DOT, L.DOTS];
  }
  private slots(m: Match, r: BallRecord, c?: Ctx): Slots {
    const spot = r.hit && r.hit.fielder >= 0 ? r.field.spots[r.hit.fielder] : null, n = m.runsNeeded, b = m.ballsLeft, runs = m.batters[r.striker].runs;
    return {
      n: ['', 'one', 'two', 'three', 'four'][r.batRuns] ?? '', how: r.appeal?.how ?? '', B: sur(m.player(r.striker).id), F: sur(r.bowlerId), Fi: sur(spot?.playerId ?? r.bowlerId), pos: spot?.label.toLowerCase() ?? '', K: sur(r.field.spots[1].playerId), V: r.wicket ? sur(m.player(r.wicket.batter).id) : '',
      where: r.hit ? region(r.hit.path.angle) : '', shot: SHOTS[r.shot].name.toLowerCase(), kph: `${Math.round(r.delivery.kph)}`, q: c?.last?.batRuns === 6 ? 'six' : 'four',
      R: plural(n, 'run'), L: b === 1 ? 'the last ball' : plural(b, 'ball'), r: n === 1 ? 'one' : `${n}`, l: b === 1 ? 'the last ball' : `${b}`, rate: m.requiredRate.toFixed(1), S: m.result ? '' : sur(m.player(m.striker).id), N: r.wicket && !m.result ? sur(m.player(this.incoming(m, r)).id) : '',
      o: word(this.offOver(m, r)), d: word(c?.dots ?? 0), w: word(m.bowlers.find((x) => x.playerId === r.bowlerId)?.wickets ?? 0), m: `${[150, 100, 50].find((k) => runs >= k) ?? ''}`,
    };
  }
  private fill(s: string, w: Slots): string { return s.replace(/\{(\w+)\}/g, (_, k: string) => w[k] ?? '').replace(/(^|[.!?] )([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase()); }
  private offOver(m: Match, r: BallRecord) { return m.history.filter((h) => h.over === r.over).reduce((a, h) => a + h.batRuns + h.extras, 0); }
  private end(m: Match): string { return this.pick(m.result === 'win' ? L.WIN : m.result === 'tie' ? L.TIE : m.wickets >= 10 ? L.LOSS_OUT : L.LOSS_BALLS); }
  /**
   * What to add once the ball is done. The score is always on screen, so the sum is only read out when it is news: after a wicket, at the end of an over
   * and now and then between. Otherwise it is something about how the game is going, about every third ball, and never the same kind twice running.
   */
  private after(m: Match, r: BallRecord, c: Ctx, enough: boolean): Bank | null {
    const n = m.runsNeeded, b = m.ballsLeft, inn = m.batters[r.striker], before = inn.runs - r.batRuns, o = this.offOver(m, r), chance = (p: number) => this.random() < p, set = m.setup.setBatter;
    if ([50, 100, 150].some((k) => before < k && inn.runs >= k)) return L.MARK;
    if (r.wicket) { if (m.wicketsInHand === 1) return L.LAST_PAIR; const w = m.bowlers.find((x) => x.playerId === r.bowlerId)?.wickets ?? 0; return r.wicket.how !== 'run out' && w > 1 && w < 7 && chance(0.35) ? L.TOP : L.IN; }
    if (r.endOfOver) return b <= 6 && n > 3 && n <= 24 ? L.TIGHT : o === 0 ? L.OVER_NONE : o >= 12 ? L.OVER_BIG : o <= 4 ? L.OVER_QUIET : chance(0.5) ? L.EQ : L.OVER;
    // In the last over the sum is called before every ball, so nothing is added to it here.
    if (enough || m.tense) return null;
    const any: Bank[] = [];
    if (c.dots > 2) any.push(L.DRY); if (c.hits > 1) any.push(L.HOT); if (c.dots === 1 && boundary(c.last)) any.push(L.AFTER_HIT); if (o >= 11) any.push(L.BIG_OVER);
    if (inn.startBalls === 0 && inn.startRuns === 0 && !before && r.batRuns && r.hit?.kind === 'fielded') any.push(L.NEWCOMER);
    if (r.batRuns % 2 === 1 && r.hit?.kind === 'fielded') { if (m.striker === set) any.push(L.ON_STRIKE); else if (r.striker === set) any.push(L.EXPOSED); }
    if (any.length && chance(0.5)) { const left = any.filter((x) => x !== this.aside); if (left.length) return left[Math.floor(this.random() * left.length)]; }
    if (!chance(0.2)) return null;
    const mood = m.requiredRate > 12 ? L.STEEP : m.requiredRate < 6 ? L.EASY : chance(0.5) ? L.LEVEL : L.EQ; return mood === this.aside ? null : mood;
  }
  private incoming(m: Match, r: BallRecord) { return m.striker !== r.striker && m.striker !== r.nonStriker ? m.striker : m.nonStriker !== r.striker && m.nonStriker !== r.nonStriker ? m.nonStriker : m.striker; }

  /** The last over, in two short lines: what is needed, and what is left. */
  countdown(m: Match): { big: string; small: string } { return { big: `${m.runsNeeded} to win`, small: `${m.ballsLeft === 1 ? 'Last ball' : `${m.ballsLeft} balls left`}${m.freeHit ? ', free hit' : ''}` }; }

  /** A short line before the ball when there is something worth saying. */
  before(m: Match, newOver: boolean): string {
    if (m.tense) { const t = this.countdown(m); return `${t.big}. ${t.small}.`; }
    const f = sur(m.bowlerId), say = (b: Bank) => this.fill(this.pick(b), { F: f, S: sur(m.player(m.striker).id), style: m.bowler.bowl!.style });
    if (m.freeHit) return say(L.FREE);
    if (newOver) return say(m.oversLeft(m.bowlerId) === 1 && this.random() < 0.6 ? L.LAST_OVER : L.NEW_OVER);
    // The ball that tipped the bowler's confidence one way or the other.
    if (m.rules > 1 && m.history.length && this.random() < 0.6) {
      const now = MOODS.indexOf(m.mood()), was = MOODS.indexOf(moodOf(confidenceOf(m.history.slice(0, -1), m.bowlerId)));
      if (now < was && now === 1) return say(L.MOOD.under);
      if (now < was && now === 0) return say(L.MOOD.rattled);
      if (now > was && now === 3) return say(L.MOOD.growing);
      if (now > was && now === 4) return say(L.MOOD.top);
    }
    return '';
  }
}
