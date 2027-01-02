import { bowl, legalBowlers, overHead, reachOf } from './bowling';
import { chooseBowler, setField, type CaptainView } from './captain';
import { confidenceOf, controlFrom, moodOf, type Mood } from './confidence';
import { CONFIG } from './config';
import { playShot, quickestThrow, returnOption, runOptions, skillAgainst, type Returning, type RunAnalysis, type ShotOutcome, asFielded, inGloves, lateBy, offStumps, stillLive, wildThrow } from './outcome';
import { ALL_PLAYERS, HALCYON, UMBRAL } from './players';
import { appealFor, captainReviews, decide, reviewLost, story } from './review';
import { Rng } from './rng';
import { SHOTS } from './shots';
import { createSetup, type MatchSetup } from './setup';
import { STUMPS_Z } from './trajectory';
import type { Appeal, BallRecord, HitResult, BatterInnings, BowlerFigures, Delivery, Difficulty, Dismissal, FieldSetting, Overthrow, Player, Result, ShotId } from './types';

/** What the batters are doing once the ball is in play. `out` is only revealed by the throw. */
export interface RunPlan { n: number; /** The run on which the wicket falls, or 0. Never later than n. */ fall: number; option: RunAnalysis | null; out: boolean; back: { u: number; striker: Returning; nonStriker: Returning } | null; /** Seconds later than usual that they set off, having first stayed. */ late: number }

/** Goes up when the same choices would no longer play out the same way. 1: before bowlers had confidence. 2: before umpires made mistakes. 3: before a catch off a free hit left the ball live, and before they were asked to run for balls that will be caught or reach the rope. 4: before being bowled or nicking it off a free hit left the ball live. 5: before they could run a fourth, and before a ball over head high was a wide. 6: before the height and pace of the ball changed the pull and the hook. 7: before a throw could go wild. 8: before a punch was firm. 9: before a ball that met the pad on the full could not have pitched outside leg. A saved match keeps the rules it began with. */
export const RULES = 10;

/** A match gone back to: new luck from the ball after this many. */
export interface Fork { after: number; seed: number }

export type Phase = 'ready' | 'select' | 'running' | 'review' | 'over';

/**
 * The whole match as a small state machine:
 *   ready -> prepare() -> select -> play(shot) -> [running -> run(n) | review -> review(yes)] -> ready | over
 * No rendering, timers or browser APIs in here.
 */
export class Match {
  rng: Rng;
  readonly setup: MatchSetup;
  phase: Phase = 'ready';
  runs: number;
  wickets: number;
  /** Legal balls bowled in the chase so far, 0 to 30. */
  balls = 0;
  batters: BatterInnings[];
  bowlers: BowlerFigures[];
  extras: MatchSetup['extras'];
  striker: number;
  nonStriker: number;
  bowlerId = '';
  freeHit = false;
  field!: FieldSetting;
  delivery!: Delivery;
  history: BallRecord[] = [];
  result: Result | null = null;
  options: RunAnalysis[] = [];
  private lastBowler: string;
  private plan: RunPlan | null = null; private luck = 1; private late = 0;
  /** Reviews each side has left. One is lost only when it changes nothing and was not umpire's call. */
  reviews = { batting: CONFIG.umpire.reviews, bowling: CONFIG.umpire.reviews };
  /** The appeal on the ball in play. Its `truth` is for the third umpire, not for the player. */
  appeal: Appeal | null = null;
  /** The ball in play is out or a boundary whatever they run. This is how it looks until then. */
  private decoy: HitResult | null = null;
  private loose: Overthrow | null | undefined;
  private pending: { outcome: ShotOutcome; shot: ShotId; lofted: boolean; punch: boolean } | null = null;

  /** `ballSeed` plays the same situation with other balls. Without it one seed settles both. */
  constructor(readonly difficulty: Difficulty, readonly seed: number, readonly ballSeed?: number, readonly rules = RULES, readonly forks: readonly Fork[] = []) {
    this.rng = new Rng(seed);
    this.setup = createSetup(difficulty, this.rng);
    this.runs = this.setup.runs; this.wickets = this.setup.wickets;
    this.batters = this.setup.batters.map((b) => ({ ...b }));
    this.bowlers = this.setup.bowlers.map((b) => ({ ...b }));
    this.extras = { ...this.setup.extras };
    this.lastBowler = this.setup.lastBowler;
    const setOnStrike = this.rng.chance(0.6);
    this.striker = setOnStrike ? this.setup.setBatter : this.setup.partner;
    this.nonStriker = setOnStrike ? this.setup.partner : this.setup.setBatter;
    if (ballSeed !== undefined) this.rng = new Rng(ballSeed);
  }

  get target() { return this.setup.target; }
  get totalBalls() { return CONFIG.match.chaseOvers * 6; }
  get ballsLeft() { return this.totalBalls - this.balls; }
  get runsNeeded() { return Math.max(0, this.target - this.runs); }
  get wicketsInHand() { return 10 - this.wickets; }
  get ballInOver() { return this.balls % 6; }
  get ballsLeftInOver() { return 6 - this.ballInOver; }
  get requiredRate() { return this.ballsLeft ? (this.runsNeeded / this.ballsLeft) * 6 : 0; }
  get currentRate() { return (this.runs / (CONFIG.match.totalOvers * 6 - this.totalBalls + this.balls)) * 6; }
  player(i: number): Player { return HALCYON.players[i]; }
  get bowler(): Player { return ALL_PLAYERS[this.bowlerId]; }
  /** The punch was softer before rules 9. */
  get soft() { return this.rules < 9; }
  /** How sure of themselves the bowler is, -1 to 1. */
  confidence(id = this.bowlerId): number { return this.rules < 2 ? 0 : confidenceOf(this.history, id); }
  mood(id = this.bowlerId): Mood { return moodOf(this.confidence(id)); }
  oversLeft(id: string): number {
    const f = this.bowlers.find((b) => b.playerId === id)!;
    return CONFIG.match.maxOversPerBowler - Math.ceil(f.balls / 6);
  }
  get thisOver(): BallRecord[] {
    // Between balls it is the over of the ball just bowled, even if that was a wide that started a new one.
    const last = this.history[this.history.length - 1], over = last && (this.phase === 'ready' || this.phase === 'over') ? last.over : Math.floor(this.balls / 6);
    return this.history.filter((h) => h.over === over);
  }

  /** Captain picks the bowler and field, bowler picks the ball. */
  prepare(): { field: FieldSetting; delivery: Delivery; newOver: boolean } {
    if (this.phase !== 'ready') throw new Error(`prepare() called while ${this.phase}`);
    const newOver = this.ballInOver === 0 && (this.history.length === 0 || this.history[this.history.length - 1].endOfOver);
    const st = this.player(this.striker), ns = this.player(this.nonStriker);
    if (newOver) {
      const left = Object.fromEntries(this.bowlers.map((b) => [b.playerId, this.oversLeft(b.playerId)]));
      const togo = this.ballsLeft / 6;
      const legal = legalBowlers(left, this.lastBowler, togo).map((id) => ALL_PLAYERS[id]);
      this.bowlerId = chooseBowler(legal, left, togo, st, ns, this.rng).id;
    }
    const b = this.bowler, kind = b.bowl!.kind, D = CONFIG.difficulty[this.difficulty];
    const recent = this.history.filter((h) => h.shot && h.shot !== 'leave').map((h) => ({ shot: h.shot!, lofted: h.lofted, runs: h.batRuns }));
    const view: CaptainView = {
      strikerSkill: skillAgainst(st, kind), partnerSkill: skillAgainst(ns, kind), ballsLeftInOver: this.ballsLeftInOver,
      runsNeeded: this.runsNeeded, ballsLeft: this.ballsLeft, wicketsInHand: this.wicketsInHand, bowler: b,
      keeperId: UMBRAL.players.find((p) => p.role === 'keeper')!.id,
      fielders: UMBRAL.players.filter((p) => p.id !== b.id && p.role !== 'keeper'), recentShots: recent, smarts: D.fieldSmarts,
    };
    this.field = setField(view, this.rng);
    const last = recent.slice(-6), leg = last.length ? last.filter((r) => SHOTS[r.shot].angle < -40).length / last.length : 0;
    this.delivery = bowl(b.bowl!, { mode: this.field.mode, legBias: leg * D.fieldSmarts, striker: st, controlShift: D.bowlerControl + controlFrom(this.confidence()), freeHit: this.freeHit }, this.rng);
    if (this.rules > 5 && overHead(this.delivery.height)) this.delivery.wide = true;
    if (this.rules > 6) this.delivery.reach = reachOf(this.delivery.height);
    // Gone back to this ball: the same ball to the same field, and new luck from here.
    const fork = this.forks.find((f) => f.after === this.history.length); if (fork) this.rng = new Rng(fork.seed);
    this.phase = 'select';
    return { field: this.field, delivery: this.delivery, newOver };
  }

  repeatsOf(shot: ShotId): number {
    return this.history.slice(-8).filter((h) => h.shot === shot).length;
  }

  get recentLofts(): number { return this.history.slice(-6).filter((h) => h.lofted).length; }

  /** Returns a finished ball, or null if the player now has to decide on running. */
  play(shot: ShotId, lofted = false, punch = false): BallRecord | null {
    if (this.phase !== 'select') throw new Error(`play() called while ${this.phase}`);
    const outcome = playShot({
      striker: this.player(this.striker), strikerBalls: this.batters[this.striker].balls, isSetBatter: this.striker === this.setup.setBatter,
      bowler: this.bowler.bowl!, field: this.field, players: (id) => ALL_PLAYERS[id], delivery: this.delivery, shot, lofted, punch, soft: this.soft,
      difficulty: this.difficulty, repeats: this.repeatsOf(shot), recentLofts: this.recentLofts, requiredRate: this.requiredRate, freeHit: this.freeHit,
    }, this.rng);
    if (this.rules > 3 && outcome.reprieve && outcome.hit?.kind === 'caught') outcome.hit = stillLive(outcome.hit);
    // Bowled, or a thin nick, on a free hit: the ball is as live as any other.
    if (this.rules > 4 && !outcome.hit && (outcome.reprieve === 'bowled' || outcome.reprieve === 'caught behind')) outcome.hit = outcome.reprieve === 'bowled' ? offStumps(this.delivery, this.field, (id) => ALL_PLAYERS[id], this.rng) : inGloves(this.delivery, this.field);
    this.pending = { outcome, shot, lofted: outcome.lofted, punch: !!outcome.punch };
    this.options = []; this.appeal = this.rules < 3 ? null : appealFor(outcome, this.delivery, shot, this.freeHit || this.delivery.noBall, this.rng, this.rules > 9);
    if (this.appeal) {
      if (this.appeal.given && this.reviews.batting) { this.phase = 'review'; return null; }
      return this.settle(!this.appeal.given && this.reviews.bowling > 0 && captainReviews(this.appeal, this.rng) ? 'bowling' : null);
    }
    // Caught or at the rope so soon that there is nothing to call: no question.
    this.decoy = this.rules > 3 && outcome.hit && outcome.hit.kind !== 'fielded' && outcome.hit.t > CONFIG.running.doubtFrom ? asFielded(outcome.hit, this.field) : null;
    if (this.decoy || (outcome.hit?.kind === 'fielded' && !outcome.out)) {
      const hit = this.chased!, f = ALL_PLAYERS[this.field.spots[hit.fielder].playerId];
      const extra = this.delivery.noBall ? 1 : 0;
      this.options = runOptions(hit, this.player(this.striker), this.player(this.nonStriker), f, Math.max(0, this.runsNeeded - extra), 0, this.rules > 5 ? 4 : 3);
      // With one ball left a suicidal run costs nothing, so then they are always asked.
      if (this.options.length && (this.options[0].risk < CONFIG.running.autoStayRisk || this.ballsLeft === 1)) { this.phase = 'running'; return null; }
    }
    return this.finish(0);
  }

  /** Given out: ask for a review, or walk off. */
  review(yes: boolean): BallRecord { if (this.phase !== 'review') throw new Error(`review() while ${this.phase}`); return this.settle(yes ? 'batting' : null); }
  private settle(by: 'batting' | 'bowling' | null): BallRecord {
    const a = (this.appeal = decide(this.appeal!, by)), o = this.pending!.outcome, left = this.reviews.batting; if (by && reviewLost(a)) this.reviews[by]--;
    this.pending!.outcome = { ...o, out: a.out ? { how: a.how, fielder: a.how === 'lbw' ? 0 : 1 } : null, explain: o.explain.replace(/, and the lbw appeal is turned down$/, a.how === 'lbw' && !a.by && !a.given && a.truth !== 'out' ? '$&' : '') + story(a, left) };
    return this.finish(0);
  }

  /** The hit currently in play, for the 3D layer while the player decides. */
  get inPlay() { return this.pending?.outcome ?? null; }

  /** The ball in play as the batters see it, which says nothing about a catch or a boundary to come. */
  get chased(): HitResult | null { return this.decoy ?? this.inPlay?.hit ?? null; }

  /** Decides the whole run at once. Used by the bots. With no run to decide, a batter given out walks. */
  run(n: number, /** Take another on an overthrow when the risk is small. */ more = false): BallRecord { if (this.phase === 'review') return this.review(false); this.call(n); const w = this.wild(); if (more && w && !w.saved) this.another(w.risk <= 0.2); return this.complete(); }

  /**
   * Sets off for n runs. Nothing is scored until complete(), so the batters can still be stopped or sent back.
   * The luck of the throw is drawn once here, so changing the call never buys a second roll.
   */
  call(n: number): RunPlan {
    if (this.phase !== 'running' || this.plan) throw new Error(`call() while ${this.phase}`);
    n = Math.max(0, Math.min(n, this.options.length)); this.luck = n > 0 ? this.rng.next() : 1; this.late = 0;
    return (this.plan = this.planFor(n));
  }
  /** Having stayed, what a single would be if they set off u seconds after contact. Null when it is not on. */
  private lateRuns(u: number): RunAnalysis[] | null {
    if (!this.plan || this.plan.n || this.plan.back || !this.options.length) return null;
    const h = this.chased!, late = lateBy(u), o = runOptions(h, this.player(this.striker), this.player(this.nonStriker), ALL_PLAYERS[this.field.spots[h.fielder].playerId], this.options.length, late, 4); return o[0].risk < CONFIG.running.autoStayRisk || this.ballsLeft === 1 ? o : null;
  }
  lateRisk(u: number): number | null { return this.lateRuns(u)?.[0].risk ?? null; }
  /** They stayed, then changed their minds and set off for one at u. The luck of the throw is drawn now. */
  setOff(u: number): RunPlan {
    const o = this.lateRuns(u); if (!o) return this.plan!; this.options = o; this.late = lateBy(u); this.luck = this.rng.next(); return (this.plan = this.planFor(1));
  }
  /**
   * One draw settles the whole call. The wicket falls on the first run whose risk the draw does not beat, so calling three
   * never makes a dangerous single safe. The chance of being out somewhere is still the risk shown for the last run.
   */
  private planFor(n: number): RunPlan {
    const fall = this.decoy ? 0 : 1 + this.options.slice(0, n).findIndex((o) => this.luck < o.risk), option = n ? this.options[(fall || n) - 1] : null;
    return { n, fall, option, out: fall > 0, back: null, late: this.late };
  }

  /** Risk of just finishing run k, called at u with the ball not yet thrown. */
  stopRisk(k: number, u: number): number { const o = this.options[k - 1]; return o.time - 0.12 <= quickestThrow(this.chased!, u, o.end) ? 0 : o.risk; }
  /** Finish run k and do not take another. */
  stopAt(k: number, u: number): RunPlan { const p = this.plan!; if (p.back || k < 1 || k >= p.n) return p; const risk = this.stopRisk(k, u), out = !this.decoy && this.luck < risk; return (this.plan = { n: k, fall: out ? k : 0, option: { ...this.options[k - 1], risk }, out, back: null, late: this.late }); }

  /** Risk of carrying on with the call while on run k: what is left of it, once the runs before are safely done. */
  goingRisk(k: number): number { const p = this.plan!, last = this.options[p.n - 1]?.risk ?? 0, done = this.options[k - 2]?.risk ?? 0; return done >= 1 ? 0 : Math.max(0, (last - done) / (1 - done)); }

  /** Risk of taking one more than called, while on the last run of the call. Null when it is not on. */
  moreRisk(): number | null { const p = this.plan!, o = this.options[p.n], done = this.options[p.n - 2]?.risk ?? 0; return p.back || !p.n || !o ? null : done >= 1 ? 0 : Math.max(0, (o.risk - done) / (1 - done)); }
  /** Goes for one more. It is the same as having called it at the start: the draw is the one already made. */
  oneMore(): RunPlan { return this.moreRisk() === null ? this.plan! : (this.plan = this.planFor(this.plan!.n + 1)); }

  /** What it would cost to turn round during run k and return. */
  returnRisk(k: number, u: number, back: { striker: Returning; nonStriker: Returning }): RunAnalysis {
    const h = this.chased!;
    return returnOption(h, u, back, { striker: this.player(this.striker), nonStriker: this.player(this.nonStriker) }, ALL_PLAYERS[this.field.spots[h.fielder].playerId], k - 1);
  }
  /** Turn round during run k. The runs already completed still count. */
  sendBack(k: number, u: number, back: { striker: Returning; nonStriker: Returning }): RunPlan {
    const p = this.plan!; if (p.back || k < 1 || k > p.n) return p;
    const option = this.returnRisk(k, u, back); const out = !this.decoy && this.luck < option.risk; return (this.plan = { n: k, fall: out ? k : 0, option, out, back: { u, ...back }, late: this.late });
  }
  /** The throw has left the hand, so the call is final: does it go wild? Settled once, here. Null for a good one, and for one that comes too late to matter. */
  wild(): Overthrow | null {
    if (this.loose !== undefined) return this.loose; if (!this.plan) return null; const p = this.plan, h = this.pending?.outcome.hit; this.loose = null;
    if (this.rules < 8 || !p || !h || !p.n || p.n > 3 || p.out || p.back || this.decoy || h.off || h.fielder < 2 || p.n + (this.delivery.noBall ? 1 : 0) >= this.runsNeeded) return null;
    const W = CONFIG.running.wild; if (Math.hypot(h.at.x, h.at.z - (p.option!.end === 'striker' ? STUMPS_Z : -STUMPS_Z)) < 12 || !this.rng.chance(p.option!.risk > 0 ? W.hurried : W.easy)) return null;
    return (this.loose = wildThrow(h, p.n, p.option!.end, this.field, (id) => ALL_PLAYERS[id], this.player(this.striker), this.player(this.nonStriker), this.rng));
  }
  /** Take another on the overthrow, or stay. */
  another(yes: boolean): Overthrow { const w = this.loose!; if (w.saved || w.took !== undefined) return w; return (this.loose = { ...w, took: yes, ...(yes ? { out: this.rng.chance(w.risk) } : {}) }); }
  complete(): BallRecord { if (!this.plan) throw new Error('complete() before call()'); this.wild(); const p = this.plan; this.plan = null; return this.decoy ? this.finish(0) : this.finish(p.fall || p.n, p); }

  private finish(attempt: number, plan: RunPlan | null = null): BallRecord {
    const { outcome: o, shot, lofted, punch } = this.pending!, d = this.delivery;
    const st = this.batters[this.striker], bf = this.bowlers.find((b) => b.playerId === this.bowlerId)!;
    const strikerIdx = this.striker, nonIdx = this.nonStriker;
    const touched = o.contact !== 'none' && o.contact !== 'miss';
    const wide = d.wide && !d.noBall && !touched && !o.out, legal = !wide && !d.noBall;
    let batRuns = 0, extras = 0, wicket: Dismissal | null = null, throwEnd: 'striker' | 'bowler' = 'bowler';
    let extraType: BallRecord['extraType'] = null, explain = o.explain;

    if (wide) { extras = 1; extraType = 'wide'; this.extras.wides++; }
    if (d.noBall) { extras = 1; extraType = 'noBall'; this.extras.noBalls++; }
    if (o.hit?.kind === 'four' && !o.out) batRuns = 4;
    if (o.hit?.kind === 'six' && !o.out) batRuns = 6;

    if (o.out) {
      const bn = this.bowler.name.split(' ')[1], fn = o.out.fielder >= 0 ? ALL_PLAYERS[this.field.spots[o.out.fielder].playerId].name.split(' ')[1] : '';
      const text = o.out.how === 'bowled' ? `b ${bn}` : o.out.how === 'lbw' ? `lbw b ${bn}` : o.out.how === 'stumped' ? `st ${fn} b ${bn}` : fn === bn ? `c & b ${bn}` : `c ${fn} b ${bn}`;
      wicket = { how: o.out.how, batter: strikerIdx, fielder: o.out.fielder, text };
      bf.wickets++;
      // The right shot can still get you out, so say why instead of calling it a good match.
      if (o.tier === 'sensible') explain = explain.replace(/^Good match/, lofted && (o.out.how === 'caught' || o.out.how === 'caught behind') ? 'Risky in the air' : skillAgainst(this.player(strikerIdx), d.kind) < 0.7 ? `${this.player(strikerIdx).name.split(' ')[1]} is weak against ${d.kind}` : 'Bad luck');
    }

    let newAtStriker = true;
    if (attempt > 0) {
      const opt = plan ? plan.option! : this.options[attempt - 1], back = !!plan?.back, out = plan ? plan.out : this.rng.chance(opt.risk);
      throwEnd = opt.end;
      if (back) explain = `${explain}. Sent back ${attempt === 1 ? 'from the single' : attempt === 2 ? 'from the second' : attempt === 3 ? 'from the third' : 'from the fourth'}`;
      if (out) {
        batRuns = attempt - 1;
        const victim = opt.victim === 'striker' ? strikerIdx : nonIdx;
        const fielder = o.hit!.fielder;
        wicket = { how: 'run out', batter: victim, fielder, text: `run out (${ALL_PLAYERS[this.field.spots[fielder].playerId].name.split(' ')[1]})` };
        explain = `${explain}${back ? ' and run out' : `. ${ALL_PLAYERS[this.batters[victim].playerId].name.split(' ')[1]} short of the ${opt.end === 'striker' ? "keeper's" : "bowler's"} end ${attempt === 1 ? 'going for a single' : attempt === 2 ? 'coming back for a second' : attempt === 3 ? 'going for a third' : 'going for a fourth'}`}: it was a ${Math.round(opt.risk * 100)}% risk`;
        newAtStriker = opt.end === 'striker';
      } else {
        batRuns = back ? attempt - 1 : attempt;
        if (opt.risk >= 0.4) explain = `${explain}. Lucky: that was a ${Math.round(opt.risk * 100)}% risk`;
        const w = this.loose, name = (i: string) => ALL_PLAYERS[i].name.split(' ')[1];
        if (w?.saved) explain = `${explain}. Wild throw, backed up by ${name(this.field.spots[w.by].playerId)}`;
        else if (w?.out) {
          const victim = w.victim === 'striker' ? strikerIdx : nonIdx; throwEnd = w.end; newAtStriker = w.end === 'striker';
          wicket = { how: 'run out', batter: victim, fielder: w.by, text: `run out (${name(this.field.spots[w.by].playerId)})` };
          explain = `${explain}. ${name(this.batters[victim].playerId)} run out on the overthrow: it was a ${Math.round(w.risk * 100)}% risk`;
        } else if (w) { if (w.took) batRuns++; explain = `${explain}. Overthrow${w.took ? ', and they took another' : ''}`; }
      }
    }

    // Score.
    this.runs += batRuns + extras;
    const byes = o.hit?.off === 'stumps' && o.contact !== 'edge' && batRuns > 0; if (byes) this.extras.byes += batRuns; else st.runs += batRuns;
    if (batRuns === 4 && o.hit?.kind === 'four') st.fours++;
    if (batRuns === 6 && o.hit?.kind === 'six') st.sixes++;
    if (!wide) st.balls++;
    bf.runs += (byes ? 0 : batRuns) + extras;
    const over = Math.floor(this.balls / 6), ballInOver = (this.balls % 6) + 1;
    if (legal) { this.balls++; bf.balls++; }
    const endOfOver = legal && this.balls % 6 === 0;

    // Strike.
    if (wicket) {
      const w = this.batters[wicket.batter];
      w.status = 'out'; w.howOut = wicket.text;
      this.wickets++;
      const next = this.batters.findIndex((b) => b.status === 'yet');
      if (wicket.how === 'run out') {
        // They had crossed on the last attempted run: the survivor is at the other end from the broken wicket.
        const survivor = wicket.batter === strikerIdx ? nonIdx : strikerIdx;
        this.striker = newAtStriker ? next : survivor;
        this.nonStriker = newAtStriker ? survivor : next;
      } else {
        // The new batter takes strike (after a catch too, under the current laws).
        this.striker = next;
        this.nonStriker = nonIdx;
      }
      if (next >= 0) this.batters[next].status = 'batting';
    } else if (o.hit?.kind === 'fielded' && batRuns % 2 === 1) {
      [this.striker, this.nonStriker] = [this.nonStriker, this.striker];
    }
    if (endOfOver) { [this.striker, this.nonStriker] = [this.nonStriker, this.striker]; this.lastBowler = this.bowlerId; }

    const wasFreeHit = this.freeHit;
    this.freeHit = d.noBall || (this.freeHit && !legal);

    // Result.
    if (this.runs >= this.target) this.result = 'win';
    else if (this.wickets >= 10 || this.ballsLeft === 0) this.result = this.runs === this.target - 1 ? 'tie' : 'loss';
    this.phase = this.result ? 'over' : 'ready';

    const symbol = wicket ? (batRuns ? `${batRuns}W` : 'W') : wide ? 'wd' : d.noBall ? (batRuns ? `${batRuns}nb` : 'nb') : batRuns ? `${batRuns}${byes ? 'b' : ''}` : '•';
    const rec: BallRecord = {
      n: this.history.length + 1, over, ballInOver, striker: strikerIdx, nonStriker: nonIdx, bowlerId: this.bowlerId, delivery: d, field: this.field,
      shot, lofted, ...(punch ? { punch } : {}), tier: o.tier, contact: o.contact, ...(o.cost ? { cost: o.cost } : {}), ...(this.loose ? { overthrow: this.loose } : {}), hit: o.hit, options: this.options, batRuns, ...(byes ? { byes } : {}), extras, extraType, legal, freeHit: wasFreeHit,
      reprieve: o.reprieve, wicket, appeal: this.appeal, runsAttempted: attempt, sentBack: plan?.back ? attempt : 0, throwEnd, risk: attempt ? (plan ? plan.option!.risk : this.options[attempt - 1].risk) : 0, explain, symbol,
      scoreAfter: { runs: this.runs, wickets: this.wickets, balls: this.balls }, endOfOver, strikerAfter: this.striker,
    };
   
    this.history.push(rec);
    this.pending = null; this.loose = undefined; this.appeal = null; this.decoy = null;
    return rec;
  }

  /** The same position with luck of its own, to try things out in. */
  copy(rng: Rng): Match {
    return Object.assign(Object.create(Match.prototype) as Match, this, { rng, batters: this.batters.map((b) => ({ ...b })), bowlers: this.bowlers.map((b) => ({ ...b })), extras: { ...this.extras }, reviews: { ...this.reviews }, history: this.history.slice() });
  }

  /** The last over of a chase that sixes could still win. */
  get tense(): boolean { return this.phase !== 'over' && this.ballsLeft <= 6 && this.runsNeeded > 0 && this.runsNeeded <= this.ballsLeft * 6; }

  /** Who faces the next ball if this one brings the given runs. Drives the "next on strike" hint. */
  facesNext(runs: number): number {
    const swap = (runs % 2 === 1) !== (this.ballsLeftInOver === 1 && !this.delivery?.noBall);
    return swap ? this.nonStriker : this.striker;
  }
}
