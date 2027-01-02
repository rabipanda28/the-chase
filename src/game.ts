import { about } from './version';
import { brief, plan } from './ui/brief';
import { spike } from './ui/snick';
import { GameAudio, Voice } from './audio/audio';
import { Commentary } from './commentary/commentary';
import { dilemma, recommend, SensibleBot, type Bot } from './engine/bots';
import { CONFIG } from './engine/config';
import { dailyOf, dateKey, weekTo } from './engine/daily';
import { goBackTo, lookBack, type Lookback } from './engine/lookback';
import { Match, type Fork } from './engine/match';
import { rerun, type Choice } from './engine/rerun';
import { SHOTS, SHOT_IDS, hasWays, isPunched, samePick, type Direction, type Pick } from './engine/shots';
import { played, styleOf, withLook } from './engine/style';
import type { BallRecord, Difficulty, Overthrow, ShotId } from './engine/types';
import type { Director } from './render/director';
import type { Stage } from './render/stage';
import type { Report, Reports } from './storage/reports';
import type { Resume, Resumed } from './storage/resume';
import type { Advice, Settings, Store, Tip } from './storage/store';
import { DIRS, Hud, surname, type Way } from './ui/hud';
import { offLength } from './ui/length';
import { headline, Screens, type Extra } from './ui/screens';
import { randomInt } from './util';

/** What the front page shows: a match, and the shot that its first ball deserves. */
const REEL: [number, ShotId, boolean][] = [[94, 'straightDrive', true], [66, 'coverDrive', false], [79, 'pull', true], [178, 'onDrive', true]];
export interface DebugOptions { /** Chance per step that the automated player changes the call mid-run. */ recall?: number; /** Always review, or never. */ review?: boolean; seed?: number; /** The seed for the balls, when they have their own. */ balls?: number; auto?: string; speed: number; skipRender?: boolean; script?: ShotId[] }

const wayOf = (c: Pick): Way => (c.punch ? 'punch' : c.lofted ? 'lofted' : 'full');

/** Joins the engine, the 3D layer, the HUD, sound and storage. The engine decides, everything else follows. */
export class Game {
  match: Match | null = null; private paused = false; private token = 0; private bot: Bot | null = null;
  private waits: { left: number; total: number; tick?: (left: number) => void; done: () => void }[] = [];
  private shotDone: ((s: ShotId) => void) | null = null; private runDone: ((n: number) => void) | null = null; private skippable: (() => void) | null = null; private inReplay = false; private showTags = false; private lastDifficulty: Difficulty;
  private talk = new Commentary(); readonly audits: string[] = []; private seedUsed = false;

  constructor(private stage: Stage, private dir: Director, private hud: Hud, private screens: Screens, private store: Store, private reports: Reports, private saved: Resume, private audio: GameAudio, private voice: Voice, private dbg: DebugOptions) {
    this.lastDifficulty = store.data.settings.lastDifficulty;
    hud.onShot = (s) => this.choose(s); hud.onLoft = () => this.toggleLoft(); hud.onBest = () => this.playBest(); hud.onBold = () => this.playBest(this.hud.bold); hud.onRun = (n) => this.chooseRun(n); hud.onSkip = () => this.skip(); hud.onPause = () => this.pause(); hud.onMute = () => this.toggle('muted'); hud.onReport = () => this.report(''); hud.onAgain = () => this.watchAgain(); hud.onReview = (yes) => this.chooseReview(yes);
    screens.onGo = (a, v) => this.go(a, v);
    addEventListener('keydown', (e) => this.key(e)); for (const e of ['touchend', 'pointerup', 'click'] as const) addEventListener(e, (x) => { if (x.isTrusted && (e !== 'pointerup' || (x as PointerEvent).pointerType === 'mouse')) this.audio.unlock(); }, true); // A touch counts as a tap only when the finger lifts, and an iPhone goes by touchend.
    // A tap anywhere moves on from a replay or the celebration. The buttons underneath are out of reach meanwhile.
    document.addEventListener('click', (e) => { if (e.isTrusted && !(e.target as Element).closest('button') && (this.inReplay || this.ending)) this.skip(); });
    document.addEventListener('visibilitychange', () => { this.audio.leave(document.hidden); if (document.hidden && !dbg.auto) this.pause(); else if (!document.hidden && this.screens.current === 'title') this.toTitle(); });
    dir.onThrow = () => (this.onShow ?? this.match)?.wild() ?? null; dir.onWild = (w) => { if (!this.onShow) this.pickMore(this.match!, w); };
    dir.onSfx = (s, k = 1) => {
      if (this.onShow) return; // The front page plays without a sound.
      // With an appeal on the ball the trace is the third umpire's to show.
      if (!this.inReplay && this.swing && !this.match?.appeal && (s === 'bat' || s === 'edge')) this.hud.snick(spike(this.swing.shot, this.swing.lofted, k * (this.swing.punch ? 0.6 : 1), s === 'edge'));
      const a = this.audio, q = this.inReplay ? 0.4 : 1;
      if (s === 'bat') a.bat(k * q); else if (s === 'edge') a.edge(); else if (s === 'pad') a.pad(); else if (s === 'bounce') a.bounce(); else if (s === 'rope') a.pad(); else if (s === 'boards') a.boards(k * q); else if (s === 'stand') a.pad(); else if (s === 'stumps') a.stumps(); else if (s === 'catch') a.catch(); else if (s === 'throw') a.throw();
      if (this.inReplay) return;
      if (s === 'four') a.roar(0.75); else if (s === 'six') a.roar(1.15); else if (s === 'wicket') a.sigh(1); else if (s === 'drop') a.roar(0.4);
      const ex = { four: 0.8, six: 1, wicket: 0.75, drop: 0.55 }[s as string]; if (ex) dir.stadium.setExcitement(ex);
    };
    this.applySettings();
  }

  /* ---------- Clock ---------- */
  private seen = 0; private slow = 0; /** The front page holds still: asked for, or too much for this phone. */ private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  frame(dt: number) {
    if (this.onShow && !this.dbg.skipRender) { this.seen++; if (this.calm && this.seen > 40) return; if (this.seen > 60 && !this.calm) { this.slow += (dt - this.slow) * 0.03; if (this.slow > 0.07) { this.calm = true; document.body.classList.remove('dip'); } } if (this.calm) dt = 0; }
    const steps = this.dbg.speed; for (let i = 0; i < steps; i++) this.step(steps > 1 ? 1 / 30 : dt); if (this.dbg.skipRender) return;
    document.body.classList.toggle('action', ['stumps', 'boundary', 'celebrate', 'leaving', 'finale'].includes(this.dir.view) && !!this.match && !this.shotDone);
    this.hud.tags(this.showTags && !this.paused ? this.match!.field : null, (v) => this.dir.project(v)); this.hud.marks(!this.paused && this.dir.still && this.inReplay ? this.dir.marked : null); this.stage.render(dt);
    const run = this.dir.showRun && !!this.match; this.hud.running(run); if (run) this.stage.inset(this.dir.runCam, this.hud.runBox(), this.dir.stadium.people);
  }
  private step(dt: number) {
    if (this.paused) return;
    for (const w of [...this.waits]) { w.left -= dt; w.tick?.(Math.max(0, w.left)); if (w.left <= 0) { this.waits = this.waits.filter((x) => x !== w); w.done(); } }
    for (const w of [...this.reelWaits]) if ((w.left -= dt) <= 0) { this.reelWaits = this.reelWaits.filter((x) => x !== w); w.done(); }
    this.dir.update(dt); if (this.calling) this.offer();
  }
  private wait(secs: number, tick?: (left: number) => void) { let done!: () => void; const p = new Promise<void>((r) => (done = r)); const w = { left: secs, total: secs, tick, done }; this.waits.push(w); return { p, finish: () => { if (this.waits.includes(w)) { this.waits = this.waits.filter((x) => x !== w); done(); } } }; }
  private async pauseFor(secs: number) { const w = this.wait(secs); this.skippable = w.finish; await w.p; this.skippable = null; }

  /* ---------- Menus ---------- */
  private go(a: string, v?: string) {
    this.audio.unlock(); if (this.screens.current === 'result' && performance.now() - this.tapAt < 450) return; // The second half of a double tap on the celebration.
    if (a !== 'set') try { this.audio.click(); } catch { /* a button works without its sound */ }
    const s = this.screens;
    switch (a) {
      case 'title': this.toTitle(); break; case 'difficulty': case 'fresh': this.stopMatch(); if (a === 'difficulty' && this.unfinished()) s.askNew(this.kept as Resumed); else if (v === 'today') this.pickDay(); else s.difficulty(); break; case 'pickday': this.pickDay(); break; case 'daystart': this.startToday(v as Difficulty); break; case 'today': this.today(); break; case 'practise': this.startToday(this.store.day(dateKey())?.difficulty ?? this.lastDifficulty, true); break; case 'restart': if (!this.daily) s.restart(this.match!); break; case 'same': case 'restartyes': { const m = this.match!; this.start(m.difficulty, { seed: m.seed, balls: randomInt() }); break; } case 'card': s.scorecard(this.match!); break; case 'lastball': void this.lastBall(); break; case 'goback': this.goBack(); break; case 'style': s.style(styleOf(this.store.played)); break; case 'carryon': this.carryOn(); break; case 'howto': s.howto('title'); break; case 'tipsagain': { this.store.set({ tips: [] }); this.told = {}; const b = document.querySelector('[data-go=tipsagain]'); if (b) b.textContent = 'Tips are on'; break; } case 'teams': s.teams(); break; case 'career': s.career(); break; case 'settings': s.settings('title'); break;
      case 'reset': s.career(true); break; case 'resetyes': this.store.resetCareer(dateKey()); s.career(); break;
      case 'start': this.start(v as Difficulty); break; case 'again': this.start(this.lastDifficulty); break;
      case 'begin': s.hide(); void this.playMatch(); break;
      case 'resume': this.resume(); break; case 'psettings': s.settings('pback'); break; case 'phowto': s.howto('pback'); break; case 'pback': s.pause(!!this.daily); break; case 'quit': this.saved.drop(); this.store.leaveDays(); this.toTitle(); break;
      case 'preport': this.report('pback'); break; case 'rreport': this.report('card'); break; case 'rback': this.card(); break;
      case 'rcancel': this.resume(); break; case 'rsave': this.saveReport(); break; case 'reports': s.reported(v!); break; case 'rdel': this.reports.remove(v!); break;
      case 'rboard': void this.reports.refresh(); s.board(); break;
      case 'rcopy': { const b = document.querySelector('[data-go=rcopy]'), say = (t: string) => { if (b) b.textContent = t; }; const text = this.reports.text(v || undefined); (navigator.clipboard?.writeText(text) ?? Promise.reject(new Error('none'))).then(() => say('Copied'), () => { if (s.copyBox(text)) say('Copied'); }); break; }
      case 'toggle': this.toggle(v as 'muted'); s.settings(s.settingsBack); break;
      case 'pick': { const [k, to] = v!.split(':') as ['quality' | 'advice', string], now = this.store.data.settings; if (k === 'advice') { this.store.set({ advice: to as Advice }); this.applySettings(); } else if (now.quality !== to) this.toggle('quality'); s.settings(s.settingsBack); break; }
      case 'set': { const [k, n] = v!.split(':'); this.store.set({ [k]: Number(n) } as Partial<Settings>); this.applySettings(); if (k === 'effects' || k === 'master') { clearTimeout(this.sample); this.sample = setTimeout(() => this.audio.bat(), 180); } break; }
    }
  }
  /* ---------- Tips ---------- */
  /** How often the tip about changing the call has been up. The others are given once. */
  /** Moving a volume plays the bat once, to set it by ear. */
  private sample: ReturnType<typeof setTimeout> | undefined;
  private swing: Choice | null = null;
  private told: Partial<Record<Tip, number>> = {};
  private wants(t: Tip) { return !this.dbg.auto && !this.store.data.settings.tips.includes(t); }
  private learnt(t: Tip) { if (this.wants(t)) this.store.set({ tips: [...this.store.data.settings.tips, t] }); }
  private toggle(k: 'muted' | 'speech' | 'replays' | 'quality') { const s = this.store.data.settings; if (k === 'quality') { this.store.set({ quality: s.quality === 'high' ? 'low' : 'high' }); this.stage.setQuality(s.quality); this.dir.setQuality(s.quality === 'high'); } else this.store.set({ [k]: !s[k] }); this.applySettings(); if (k === 'muted' && !this.screens.current) this.hud.flash(s.muted ? 'Muted' : 'Sound on'); }
  private applySettings() { const s = this.store.data.settings; this.hud.advise(s.advice === 'before'); if (this.shotDone && this.match) this.suggest(this.match); this.audio.apply(s); if (s.muted || !s.speech) this.voice.stop(); }
  toTitle() { this.stopMatch(); void this.playReel(); this.audio.setTension(0.2); this.unfinished(); this.screens.title(this.kept, this.todayText(), this.store.data.days.length ? this.week(dateKey()) : null); }
  /* ---------- Today's chase ---------- */
  /** The date whose one attempt this match is, if it is one. */
  private daily: string | null = null;
  private todayText() { const k = dateKey(), d = this.store.day(k); if (d && d.result !== 'playing') return `Today’s chase: ${{ win: 'won', loss: 'lost', tie: 'tied', left: 'left early' }[d.result]}`; return 'Today’s chase'; }
  private today() {
    const k = dateKey(), d = this.store.day(k), kept = this.unfinished() ? this.kept as Resumed : null;
    if (kept?.daily === k) this.carryOn(); else if (d && d.result !== 'playing') this.screens.today(d, this.week(k)); else if (kept) this.screens.askNew(kept, 'today'); else this.pickDay();
  }
  private pickDay() { const seed = dailyOf(dateKey()), need = (d: Difficulty) => { const m = new Match(d, seed); return `${m.target - m.setup.runs} from ${m.totalBalls} balls`; }; this.stopMatch(); void this.playReel(); this.screens.pickDay({ easy: need('easy'), medium: need('medium'), hard: need('hard') }); }
  private startToday(difficulty: Difficulty, practise = false) { const k = dateKey(), seed = dailyOf(k); this.start(difficulty, { seed, balls: practise || this.store.day(k) ? randomInt() : undefined, daily: practise || this.store.day(k) ? null : k }); }
  private week(k: string) { return weekTo(k).map((d) => ({ ...d, result: this.store.day(d.key)?.result ?? null })); }
  private extra(): Extra { const m = this.match!, k = this.daily ?? dateKey(); return { week: this.daily ? this.week(k) : null, practice: !this.daily && !m.forks.length && m.seed === dailyOf(k), replay: this.dir.canReplay, look: this.looked, real: this.real }; }
  private card() { this.dir.setCam('orbit'); this.screens.result(this.match!, this.extra()); }

  /* ---------- Picking up a match after a reload ---------- */
  private kept: Resumed | 'changed' | null = null;
  private unfinished() { this.kept = this.dbg.auto ? null : this.saved.load(); if (!this.dbg.auto && (!this.kept || this.kept === 'changed')) this.store.freeDays(); return !!this.kept && this.kept !== 'changed'; }
  private keep() { if (!this.dbg.auto) this.saved.keep(this.matchId, this.match!, this.log, this.shown, this.daily, this.real); }
  private carryOn() {
    if (!this.unfinished()) { this.toTitle(); return; } const k = this.kept as Resumed, m = k.match, unseen = m.history.length > k.shown;
    this.stopMatch(); this.match = m; this.log = k.choices; this.matchId = k.id; this.shown = m.history.length; this.daily = k.daily; this.real = k.real; this.looked = null; if (!k.daily) this.lastDifficulty = m.difficulty; this.bot = null; this.checked = { n: 0, checks: [] };
    this.reports.complete(k.id, m.history.length, (x) => { x.record = m.history[m.history.length - 1]; x.choices = this.log.slice(); }); this.endReel(); this.dir.newMatch(); this.board(); this.screens.hide();
    if (m.result) { void this.finish(m); return; } this.keep(); void this.playMatch(unseen);
  }
  /* ---------- The front page ---------- */
  /** The match whose balls are played behind the menus. Nobody's score depends on it. */
  onShow: Match | null = null; private reel = 0;
  /** Balls that come off well, one after another, for as long as the menus are up. */
  private async playReel() {
    if (this.onShow || this.dbg.skipRender || this.dbg.auto) return; const me = ++this.reel, gone = () => me !== this.reel; this.seen = this.slow = 0;
    for (let i = 0; ; i++) {
      const [seed, shot, lofted] = REEL[i % REEL.length], m = (this.onShow = new Match('medium', seed)), { field, delivery } = m.prepare(); this.dir.newMatch(); this.dir.showField(field, m.bowlerId, false);
      const ball = this.dir.bowl(delivery, field, m.bowlerId); this.dir.setCam('front'); if (!i) this.dir.wind(1.1); document.body.classList.remove('dip');
      await ball; if (gone()) return; const rec = m.play(shot, lofted, false); void this.dir.play(m, rec, shot, { lofted }, null);
      await new Promise<void>((r) => this.reelWaits.push({ left: 2.1, done: r })); if (gone()) return; document.body.classList.add('dip'); await new Promise<void>((r) => this.reelWaits.push({ left: 0.35, done: r })); if (gone()) return;
    }
  }
  private reelWaits: { left: number; done: () => void }[] = [];
  private endReel() { this.reel++; this.onShow = null; this.reelWaits = []; document.body.classList.remove('dip'); }

  private stopMatch() { this.token++; this.calling = this.waiting = false; this.moreDone = null; this.hud.skip(false); this.hud.recall(null); this.hud.unsnick(); this.hud.tip(); this.dir.frozen = false; this.waits = []; this.shotDone = this.runDone = this.reviewDone = this.skippable = null; this.hud.openReview(null); this.hud.third(null); this.paused = false; this.inReplay = false; this.showCelebration(false); this.showTags = false; this.hud.show(false); this.hud.replay(false); this.hud.closeRun(); this.hud.closeShots(); if (!this.onShow) { this.dir.clearGuide(); this.dir.setCam('orbit'); } this.voice.stop(); }
  pause() { if (!this.match || this.match.result || this.screens.current || this.paused) return; this.paused = true; this.voice.stop(); this.screens.pause(!!this.daily); }
  private resume() { this.paused = false; this.screens.hide(); }

  /* ---------- Reporting a ball ---------- */
  private log: Choice[] = []; private matchId = ''; /** Balls whose result the player has already been shown. */ private shown = 0; private reportFrom = ''; /** True once the next ball has been released. Until then a report is about the one before. */ private faced = false;
  /** The ball on its way or in play, before it has a record. */
  private get live() { const m = this.match!; return m.phase === 'select' || m.phase === 'running' || m.phase === 'review' ? m.history.length + 1 : 0; }
  private titleOf(n: number, r: BallRecord | null) {
    const m = this.match!, at = r ? `${45 + r.over}.${r.ballInOver}` : `${45 + Math.floor(m.balls / 6)}.${m.ballInOver + 1}`, shot = r?.shot ?? this.log[n - 1]?.shot;
    return [at, shot ? SHOTS[shot].name : m.delivery.label, r && n <= this.shown ? (r.wicket ? r.wicket.how : r.symbol === '•' ? 'no run' : r.symbol) : ''].filter(Boolean).join(', ');
  }
  /** Stops the clock and asks what was wrong. `from` is the screen to go back to, or empty for the game itself. */
  report(from: string) {
    const m = this.match; if (!m || (!from && (this.screens.current || this.paused))) return;
    const balls = m.history.map((r) => ({ n: r.n, label: this.titleOf(r.n, r) })), live = this.live; if (live && (this.faced || !balls.length)) balls.push({ n: live, label: `${this.titleOf(live, null)}, this ball` });
    balls.reverse(); if (!balls.length) return; this.reportFrom = from; if (!from) { this.paused = true; this.voice.stop(); } this.screens.report(balls, from || 'rcancel');
  }
  /** What the picture-against-card check said as the last ball ended, before the field reset. */
  private checked: { n: number; checks: string[] } = { n: 0, checks: [] };
  private saveReport() {
    if (this.screens.reportForm().who !== null) this.reports.who = this.screens.reportForm().who!;
    const m = this.match!, t = this.store.data.career.total, f = this.screens.reportForm(), n = f.ball, r = m.history.find((x) => x.n === n) ?? null, now = new Date(), prev = m.history.find((x) => x.n === n - 1)?.scoreAfter ?? { runs: m.setup.runs, wickets: m.setup.wickets, balls: 0 };
    const rep: Report = {
      id: `${now.getTime().toString(36)}-${randomInt().toString(36)}`, at: now.toISOString(), status: 'open', issues: f.issues, note: f.note, title: this.titleOf(n, r),
      match: this.matchId, difficulty: m.difficulty, seed: m.seed, balls: m.ballSeed, rules: m.rules, ...(m.forks.length ? { forks: [...m.forks] } : {}), ball: n, choices: this.log.slice(0, n), score: { runs: prev.runs, wickets: prev.wickets, need: m.target - prev.runs, left: m.totalBalls - prev.balls },
      player: { name: this.reports.who, ...(this.reports.owner ? { owner: true } : {}), played: t.matches, won: t.wins },
      delivery: r?.delivery ?? m.delivery, field: r?.field ?? m.field, record: r, seen: { view: this.dir.view, replay: this.inReplay, checks: this.checked.n === n ? this.checked.checks : [] },
      device: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio, touch: matchMedia('(pointer: coarse)').matches, quality: this.store.data.settings.quality, drawn: [this.stage.canvas.width, this.stage.canvas.height], sound: this.audio.state(), build: import.meta.url.split('/').pop()!.split('?')[0], about: about(), gpu: this.stage.chip() },
    };
    this.reports.put(rep); this.screens.sending(); const b = this.reportFrom, back = b || 'rcancel';
    void this.reports.arrived(rep.id).then((ok) => { if (this.screens.current !== 'sending') return; if (!ok && !this.reports.posts) this.screens.handOver(this.reports.text(rep.id), rep.id, back); else if (b) this.go(b); else { this.resume(); this.hud.flash('Reported', !ok ? 'Goes when you are online' : this.reports.posts ? 'Sent' : 'On the board'); } });
  }

  /** `from` sets the situation, and with `balls` the same situation with other balls. */
  start(d: Difficulty, from: { seed: number; balls?: number; daily?: string | null } | null = null) {
    this.stopMatch(); this.daily = from?.daily ?? null; this.real = ''; this.looked = null; if (!from) { this.lastDifficulty = d; this.store.set({ lastDifficulty: d }); }
    const own = this.dbg.seed !== undefined && !this.seedUsed && !from, seed = from ? from.seed : own ? this.dbg.seed! : randomInt(); this.seedUsed = true;
    this.match = new Match(d, seed, from ? from.balls : own ? this.dbg.balls : undefined); this.log = []; this.shown = 0; this.matchId = Date.now().toString(36); this.bot = this.dbg.auto ? new SensibleBot() : null; this.endReel(); this.dir.newMatch(); this.board(); this.audio.setTension(0.3); this.dir.setCam('orbit'); this.screens.situation(this.match, this.daily ? 'today' : this.extra().practice ? 'practice' : from ? 'same' : '');
    if (this.dbg.auto) this.go('begin');
  }
  private board() {
    const m = this.match!; this.dir.stadium.screen((g, w, h) => { g.fillStyle = '#071222'; g.fillRect(0, 0, w, h); g.fillStyle = '#eab54a'; g.fillRect(0, 0, w, h * 0.03); g.textAlign = 'center'; g.fillStyle = '#f2ede0'; g.font = `700 ${h * 0.4}px "Barlow Condensed"`; g.fillText(`${m.runs}/${m.wickets}`, w / 2, h * 0.47); g.font = `600 ${h * 0.17}px "Barlow Condensed"`; g.fillStyle = '#eab54a'; g.fillText(m.result ? (m.result === 'win' ? 'HALCYON WIN' : m.result === 'tie' ? 'MATCH TIED' : 'UMBRAL WIN') : `NEED ${m.runsNeeded} OFF ${m.ballsLeft}`, w / 2, h * 0.72); g.fillStyle = '#9db0c8'; g.font = `500 ${h * 0.12}px "Barlow Condensed"`; g.fillText(`TARGET ${m.target}`, w / 2, h * 0.9); });
  }

  /* ---------- The match ---------- */
  /** `unseen` is set after a reload that cut off a ball: what came of it is said before the next one. */
  async playMatch(unseen = false) {
    const m = this.match!, me = ++this.token, dead = () => me !== this.token; this.hud.show(true); this.hud.talk(''); let last = '', go = false; this.keep();
    if (!this.dbg.auto) { this.store.leaveDays(this.daily); if (this.daily && !this.store.day(this.daily)) this.store.setDay({ date: this.daily, difficulty: m.difficulty, need: m.target - m.setup.runs, result: 'playing', text: '' }); }
    if (unseen) { const r = m.history[m.history.length - 1]; const line = this.talk.ball(m, r); this.hud.talk(line, brief(r, line)); this.flash(m, r); }
    while (!m.result) {
      this.faced = false; const { field, delivery, newOver } = m.prepare(), h = this.hud, key = field.spots.map((s) => s.slot).join() + m.bowlerId, first = !last, changed = key !== last; last = key;
      const need = m.runsNeeded / Math.max(1, m.ballsLeft), tight = Math.min(1, 0.25 + 0.5 * (1 - m.ballsLeft / 30) + (need > 0.5 && need < 2.6 ? 0.3 : 0)); this.audio.setTension(tight); this.dir.stadium.setExcitement(m.tense ? 0.9 : tight * 0.35);
      h.score(m); h.bowler(m, h.setField(field, first) ? plan(field) : ''); h.clearDelivery(); h.setWay('full', false);
      const pre = unseen ? '' : this.talk.before(m, newOver); unseen = false; if (pre) { if (m.tense) h.talk(''); else h.talk(pre); this.voice.say(pre, this.store.data.settings); }
      this.dir.showField(field, m.bowlerId, changed || newOver); this.showTags = changed || newOver;
      if (!go && !(m.tense && !changed && !newOver)) go = await this.between(changed || newOver || m.history[m.history.length - 1]?.wicket ? CONFIG.presentation.fieldShowSeconds : 1.3, () => this.dir.showField(field, m.bowlerId, false)); if (dead()) return; // The longer pause gives a new batter time to reach the crease.
      if (m.tense && !go) {
        // The last over builds: at most two seconds more, from down on the turf. The same tap that bowls skips it.
        this.showTags = false; const c = this.talk.countdown(m), low = () => { this.dir.setCam('tense'); h.flash(c.big, c.small, undefined, true, true); }; low(); await this.between(m.history[m.history.length - 1]?.wicket ? 2.4 : 1.9, low); h.unflash(); if (dead()) return;
      }
      this.showTags = false; go = false; this.audio.hush(true);
      h.openShots(m, true); h.openShots(m, false); this.dir.lift = Math.min(0.3, h.panelShare * 0.55);
      h.settled(); await this.dir.bowl(delivery, field, m.bowlerId); if (dead()) return;

      this.faced = true; h.unsnick(); h.delivery(delivery, m); h.openShots(m, true);
      const shot = await this.pickShot(m); if (dead()) return; const advised = this.store.data.settings.advice === 'after' && !this.dbg.auto ? recommend(m) : null;
      const how = h.pickOf(shot), lofted = how.lofted, punch = isPunched(shot, how.punch); h.closeShots(); this.audio.hush(false);
      const had = [h.best, h.bold].some((b) => b && samePick(b, { shot, lofted, punch })); // Before the next ball marks others.
      const choice: Choice = { shot, lofted, ...(punch ? { punch } : {}) }; this.swing = choice; this.log.push(choice); this.keep();
      let rec = m.play(shot, lofted, punch);
      if (rec) await this.dir.play(m, rec, shot, choice, null);
      else if (m.phase === 'review') {
        await this.dir.play(m, null, shot, choice, () => { void this.pickReview(m).then((yes) => { if (dead()) return; choice.review = yes; rec = m.review(yes); this.keep(); if (yes) this.dir.halt(); }); }); if (dead()) return;
      }
      else {
        let decided!: () => void; const chosen = new Promise<void>((r) => (decided = r));
        const done = this.dir.play(m, null, shot, choice, () => { void this.pickRun(m).then((n) => { if (dead()) return; choice.run = n; this.keep(); this.dir.commitRuns(m.call(n)); decided(); }); });
        await chosen; if (dead()) return; this.calling = true; await done; this.calling = false; h.recall(null); if (dead()) return; rec = m.complete();
      }
      if (dead()) return;
      if (rec!.appeal?.by) { await this.thirdUmpire(rec!); if (dead()) return; }
      // Nobody asked, and the decision stands: now the trace can be shown.
      else if (rec!.appeal?.how === 'caught behind') h.snick(rec!.appeal.edge ? 0.45 : 0);
      const r = rec!, checks = this.dir.audit(m, r); this.checked = { n: r.n, checks }; this.audits.push(...checks); this.shown = r.n; this.keep(); this.reports.complete(this.matchId, r.n, (x) => { x.record = r; x.choices = this.log.slice(0, r.n); x.title = this.titleOf(r.n, r); x.seen = { ...x.seen, checks }; });
      h.score(m); h.clearDelivery(); this.board(); const line = this.talk.ball(m, r), big = !!r.wicket || (r.batRuns >= 4 && r.hit?.kind !== 'fielded'), better = advised && !samePick(advised, { shot, lofted, punch }) ? `${brief(r, line, had) ? '. ' : ''}Best shot: ${SHOTS[advised.shot].name.toLowerCase()}${advised.punch ? ', punched' : advised.lofted ? ', lofted' : hasWays(advised.shot) && advised.shot === r.shot ? ', hit full' : ''}` : ''; h.talk(line, brief(r, line, had) + better, offLength(r) ? r : null); this.voice.say(line, this.store.data.settings, big);
      this.flash(m, r);
      if (r.batRuns > 0 && r.hit?.kind === 'fielded') this.audio.applause(0.5);
      if (!m.result && this.store.data.settings.replays && !r.appeal?.by && (r.wicket || r.hit?.kind === 'six')) {
        await this.pauseFor(0.9); if (dead()) return; await this.showReplay(false); if (dead()) return;
      }
      if (r.wicket && !m.result) this.dir.walkOff(r.wicket.batter);
      this.dir.stadium.setExcitement(m.tense ? 0.9 : tight * 0.35); if (m.result) await this.pauseFor(0.7); else go = await this.between(r.wicket ? 2.8 : CONFIG.presentation.betweenBalls); if (dead()) return;
    }
    void this.finish(m);
  }
  /** A wait with Bowl and Watch again on screen. True when Bowl cut it short, and then nothing more stands between the tap and the run-up. */
  private async between(secs: number, after?: () => void): Promise<boolean> {
    const me = this.token, h = this.hud;
    for (;;) {
      this.wantAgain = this.wantBall = false; this.waiting = true; h.skip(true, this.dir.canReplay); await this.pauseFor(secs); if (me !== this.token) return false; this.waiting = false; h.skip(false); if (!this.wantAgain) return this.wantBall;
      this.showTags = false; await this.showReplay(true); if (me !== this.token) return false; after?.(); secs = 1.6;
    }
  }
  private waiting = false; private wantAgain = false; private wantBall = false;
  private watchAgain() { if (this.paused || !this.waiting || !this.dir.canReplay) return; this.audio.click(); this.wantAgain = true; this.skip(); }
  /** Plays the last ball again, then checks the picture against the card once more. */
  private async showReplay(watch: boolean) {
    const m = this.match!, r = m.history[m.history.length - 1], me = this.token; this.inReplay = true; this.hud.replay(true); this.skippable = () => { if (this.dir.still) this.dir.playOn(); else this.dir.skip(); }; await this.dir.replay(watch); if (me !== this.token) return;
    this.skippable = null; this.hud.replay(false); this.inReplay = false; const e = this.dir.audit(m, r); if (e.length) this.audits.push(`replay of ball ${r.n}: ${e.join('; ')}`);
  }
  /* ---------- Going back ---------- */
  private looked: Lookback | null = null; /** How the match that was gone back into really ended. */ private real = '';
  /** Weighs the choices while the winners are on screen, a little in each frame so that nothing stutters. */
  private async look(m: Match, log: Choice[], done: (l: Lookback) => void) {
    this.looked = null; const g = lookBack(m, log);
    try { for (;;) { const until = performance.now() + 7; let r = g.next(); while (!r.done && performance.now() < until) r = g.next(); if (r.done) { done(r.value); if (this.match === m) { this.looked = r.value; if (this.screens.current === 'result') this.screens.look(m, this.extra()); } return; } await new Promise((f) => setTimeout(f, 9)); } } catch (e) { console.error(e); }
  }
  /** Back to the ball that cost most: the same ball to the same field, with new luck from there. */
  private goBack() {
    const m = this.match!, b = this.looked?.back; if (!b) return; const { choices, forks }: { choices: Choice[]; forks: Fork[] } = goBackTo(m, this.log, b.n, randomInt()), real = this.real || headline(m);
    this.stopMatch(); this.match = rerun(m.difficulty, m.seed, choices, m.ballSeed, m.rules, forks).match; this.log = choices; this.shown = this.match.history.length; this.matchId = Date.now().toString(36); this.daily = null; this.real = real; this.looked = null; this.checked = { n: 0, checks: [] };
    this.endReel(); this.dir.newMatch(); this.board(); this.screens.hide(); void this.playMatch();
  }

  /** From the result card: the ball that ended it, then back to the card. */
  private async lastBall() { const me = ++this.token; this.screens.hide(); this.hud.show(true); await this.showReplay(true); if (me !== this.token) return; this.hud.show(false); this.dir.finale(this.match!.result!); this.card(); }
  /** The winners are on screen, before the card. */
  private ending = false; private showCelebration(on: boolean) { this.ending = on; document.body.classList.toggle('ending', on); }
  private flash(m: Match, r: BallRecord) {
    const h = this.hud, a = r.appeal; if (a?.by && !r.wicket) h.flash('Not out', a.given ? 'Overturned' : a.truth === 'umpire’s call' ? 'Umpire’s call' : 'Review lost'); else if (r.wicket) h.flash('Wicket', `${surname(m.player(r.wicket.batter).id)}, ${r.wicket.how}`, '#ff7a85'); else if (r.batRuns === 6 && r.hit?.kind === 'six') h.flash('Six', '', '#eab54a'); else if (r.batRuns === 4 && r.hit?.kind === 'four') h.flash('Four'); else if (r.extraType === 'noBall') h.flash('No-ball', m.result ? '' : 'Free hit next'); else if (r.extraType === 'wide') h.flash('Wide'); else if (r.reprieve && !r.batRuns) h.flash('Not out', 'Free hit');
  }
  private async finish(m: Match) {
    const me = ++this.token; if (!this.dbg.auto) this.saved.drop(); if (this.daily && !this.dbg.auto) this.store.setDay({ date: this.daily, difficulty: m.difficulty, need: m.target - m.setup.runs, result: m.result!, text: headline(m) });
    const b = m.batters.reduce((a, x) => (x.runs > a.runs && x.balls > x.startBalls ? x : a), m.batters[m.setup.setBatter]), won = m.result === 'win';
    // Going back is for finding out. The result that counts is the first one.
    const p = played(m, this.log), id = this.matchId; void this.look(m, this.log.slice(), (l) => { if (!m.forks.length) this.store.look(id, withLook(p, l)); });
    if (!m.forks.length && !this.dbg.auto) this.store.record({ difficulty: m.difficulty, result: m.result!, needed: m.target - m.setup.runs, wicketsLeft: m.wicketsInHand, ballsLeft: m.ballsLeft, sixes: m.history.filter((h) => h.hit?.kind === 'six').length, runsScored: m.runs - m.setup.runs, best: { name: m.player(m.batters.indexOf(b)).name, runs: b.runs, balls: b.balls }, date: new Date().toISOString().slice(0, 10) }, { id, played: p, ...(this.daily ? { daily: this.daily, text: headline(m) } : {}) });
    if (won) this.audio.roar(1.2); else if (m.result === 'tie') this.audio.applause(0.8); else this.audio.sigh(1); this.dir.finale(m.result!);
    this.hud.show(true); this.hud.score(m); this.hud.flash(headline(m), '', won ? '#eab54a' : undefined, true); this.showCelebration(true); await this.pauseFor(3.6); if (me !== this.token) return; this.showCelebration(false); this.hud.show(false); this.card();
  }

  private async pickShot(m: Match): Promise<ShotId> {
    if (this.dbg.auto) { const s = this.dbg.script?.shift(); await this.wait(0.4).p; if (s && SHOTS[s]) return s; const c = this.bot!.shot(m); this.hud.setWay(wayOf(c)); return c.shot; }
    // No clock: the ball waits until the player decides. The recommended shot is set up ready to play.
    this.suggest(m);
    // One tip a ball: how to play a shot first, and what the gold dot means on a later ball that suits one.
    const before = this.store.data.settings.advice === 'before', t: Tip | null = this.wants('shot') ? 'shot' : this.wants('gold') && this.hud.goldShown ? 'gold' : null;
    if (t) this.hud.tip(t === 'shot' ? `Tap a shot.${before ? this.hud.bold ? ' Green is the safe one, orange the bold one.' : ' Green is the best one for this ball.' : ''} Take your time.` : 'Gold dot: a shot this batter plays well.');
    return new Promise((res) => { this.shotDone = (s) => { this.shotDone = null; if (t) { this.learnt(t); this.hud.tip(); } res(s); }; });
  }
  private choose(s: ShotId) { if (this.paused || !this.shotDone) return; this.audio.click(); this.shotDone(s); }
  /** Marks one best shot, or a safe one and a bold one when the ball offers both. */
  private suggest(m: Match) { const on = this.store.data.settings.advice === 'before', two = on ? dilemma(m) : null; this.hud.suggest(two ? two.safe : on ? recommend(m) : null, two?.bold); }
  private playBest(b = this.hud.best) { if (!b || this.paused || !this.shotDone) return; this.hud.setWay(wayOf(b)); this.choose(b.shot); }
  private toggleLoft() { if (!this.match || this.paused) return; this.hud.nextWay(); this.audio.click(); }

  private reviewDone: ((yes: boolean) => void) | null = null;
  /** Given out with a review left. There is no clock: everything waits. */
  private async pickReview(m: Match): Promise<boolean> {
    if (this.dbg.auto) { await this.wait(0.3).p; return this.dbg.review ?? this.bot!.review?.(m) ?? false; }
    this.hud.clearDelivery(); this.hud.openReview(m); this.dir.frozen = true; const yes = await new Promise<boolean>((res) => { this.reviewDone = (y) => { this.reviewDone = null; res(y); }; }); this.dir.frozen = false; this.dir.speed1(); this.hud.openReview(null); return yes;
  }
  private chooseReview(yes: boolean) { if (this.paused || !this.reviewDone) return; this.audio.click(); this.reviewDone(yes); }
  /** The replay, then what it showed, a line at a time. A tap moves it on. */
  private async thirdUmpire(r: BallRecord) {
    const a = r.appeal!, me = this.token, h = this.hud, gone = () => me !== this.token; this.inReplay = true; h.clearDelivery(); h.flash('Review', a.by === 'batting' ? 'Halcyon Lights ask' : 'Umbral Reach ask'); await this.pauseFor(1.2); if (gone()) return;
    h.replay(true, 'Third umpire'); this.skippable = () => this.dir.skip(); await this.dir.review(a.out); if (gone()) return; this.skippable = null; this.dir.track(true);
    // Each part of the path arrives with its own line, and stops at the finding that settles it.
    const n = h.third(a, 0); for (let i = 1; i <= n + 1; i++) { const secs = i === 1 ? 0.7 : a.how === 'lbw' ? 1.1 : 2.6; // The trace is drawn, then held long enough to be read.
      if (a.how === 'lbw' && i > 1 && i <= n) this.dir.unroll((['pitch', 'pad', 'stumps'] as const)[i - 2], secs); await this.pauseFor(secs); if (gone()) return; this.dir.unrolled(); h.third(a, i); }
    this.audio[a.out ? 'sigh' : 'roar'](0.7); await this.pauseFor(a.how === 'lbw' ? 1.9 : 2.6); if (gone()) return; h.third(null); h.replay(false); this.dir.track(false); this.skippable = () => this.dir.skip(); await this.dir.finish(); if (gone()) return; this.skippable = null; this.inReplay = false;
  }

  private async pickRun(m: Match): Promise<number> {
    this.hud.openRun(m, m.options); let n: number;
    if (this.dbg.auto) { n = this.bot!.runs(m); await this.wait(0.3).p; }
    else if (this.wants('run')) {
      // The first time there is a run to call, everything waits while they read.
      this.hud.tip('How many runs? Each button shows the risk of a run-out. No hurry this time.'); this.dir.frozen = true;
      n = await new Promise<number>((res) => { this.runDone = (k) => { this.runDone = null; res(k); }; }); this.dir.frozen = false; this.learnt('run'); this.hud.tip();
    } else { const T = CONFIG.running.decisionSeconds; n = await new Promise<number>((res) => { const w = this.wait(T, (l) => this.hud.timer(l / T)); let done = false; const end = (k: number) => { if (done) return; done = true; this.runDone = null; w.finish(); res(k); }; this.runDone = end; void w.p.then(() => end(0)); }); }
    this.hud.closeRun(); return n;
  }
  /** The throw has gone past the stumps. Everything waits for the answer. */
  private moreDone: ((yes: boolean) => void) | null = null;
  private pickMore(m: Match, w: Overthrow) {
    const c = this.log[this.log.length - 1], t = this.token; this.hud.openMore(m, w, this.dir.goingFor);
    const end = (yes: boolean) => { if (!this.moreDone || t !== this.token) return; this.moreDone = null; c.more = yes; this.hud.closeRun(); this.dir.another(m.another(yes)); this.keep(); }; this.moreDone = end; if (this.dbg.auto) void this.wait(0.3).p.then(() => end(w.risk <= 0.2));
  }
  /** While the batters run, and until the fielder throws, the call can still be changed. */
  private calling = false; private changes: { runs: number; f: () => void }[] = [];
  private offer() {
    const m = this.match!, r = this.dir.recall(); this.changes = []; if (!r) { this.hud.recall(null); if (this.changeUp) { this.changeUp = false; this.hud.tip(); } return; }
    if (!this.dir.goingFor) {
      // They stayed. Until the ball is in a fielder's hands they can still set off.
      const risk = m.lateRisk(r.u); if (risk === null) { this.hud.recall(null); return; }
      this.changes.push({ runs: 1, f: () => { const c = this.log[this.log.length - 1]; c.run = 1; c.late = r.u; this.dir.setOff(m.setOff(r.u)); } });
      this.hud.recall([{ runs: 1, label: 'Go for 1', risk }]); if (this.dbg.auto && this.dbg.recall && Math.random() < this.dbg.recall) this.changes[0].f(); return;
    }
    if (this.wants('change') && !this.changeUp && (this.told.change ?? 0) < 3) { this.changeUp = true; this.told.change = (this.told.change ?? 0) + 1; this.hud.tip('You can still get back, or go for one more.'); if (this.told.change === 3) this.learnt('change'); }
    const o: { runs: number; label: string; risk: number }[] = [];
    if (r.stop) { const k = r.stop; o.push({ runs: k, label: `Stop at ${k}`, risk: m.stopRisk(k, r.u) }); this.changes.push({ runs: k, f: () => { this.log[this.log.length - 1].change ??= { to: 'stop', k, u: r.u, from: r.from }; this.dir.changeRuns(m.stopAt(k, r.u)); } }); }
    if (r.back) { const k = r.back; o.push({ runs: k - 1, label: 'Get back', risk: m.returnRisk(k, r.u, r.from).risk }); this.changes.push({ runs: k - 1, f: () => { this.log[this.log.length - 1].change = { to: 'back', k, u: r.u, from: r.from }; this.dir.changeRuns(m.sendBack(k, r.u, r.from)); } }); }
    const more = r.more ? m.moreRisk() : null; if (more !== null) { const k = this.dir.goingFor + 1; o.push({ runs: k, label: `Go for ${k}`, risk: more }); this.changes.push({ runs: k, f: () => { const c = this.log[this.log.length - 1]; c.run = k; delete c.change; this.dir.changeRuns(m.oneMore()); } }); }
    if (!o.length) { this.hud.recall(null); return; }
    this.hud.recall(o, { runs: this.dir.goingFor, risk: m.goingRisk(r.stop ?? r.back ?? 1) }); if (this.dbg.auto && this.dbg.recall && Math.random() < this.dbg.recall) this.changes[Math.floor(Math.random() * this.changes.length)].f();
  }
  private changeUp = false;
  private change(runs: number) { if (this.paused || !this.calling) return; const c = this.changes.find((x) => x.runs === runs); if (!c) return; this.audio.click(); c.f(); this.learnt('change'); this.keep(); this.changes = []; this.offer(); }
  private chooseRun(n: number) { if (this.moreDone) { if (!this.paused && n < 2) { this.audio.click(); this.moreDone(n === 1); } return; } if (this.calling) { this.change(n); return; } if (this.paused || !this.runDone || n > this.match!.options.length) return; this.audio.click(); this.runDone(n); }
  private tapAt = -1e9;
  /** One tap, one step: the second half of a double tap does nothing. */
  private skip() { const now = performance.now(); if (this.paused || !this.skippable || now - this.tapAt < 350) return; this.tapAt = now; if (this.waiting) this.wantBall = !this.wantAgain; this.skippable(); }

  private key(e: KeyboardEvent) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key, c = this.screens.current; this.audio.unlock();
    if (c) { if (k === 'Escape') { if (c === 'pause') this.resume(); else if (c === 'report') this.go(this.reportFrom || 'rcancel'); else if (['difficulty', 'howto', 'teams', 'career', 'settings', 'reports', 'board', 'handover'].includes(c)) { const b = document.querySelector<HTMLElement>('#screen .go[data-go], #screen [data-go=title]'); if (b && b.dataset.go !== 'begin2') b.click(); } } return; }
    if (!this.match) return;
    if (k === 'p' || k === 'P' || k === 'Escape') { this.pause(); return; } if (k === 'b' || k === 'B') { this.report(''); return; } if (k === 'm' || k === 'M') { this.toggle('muted'); return; }
    if (k === ' ') { e.preventDefault(); this.toggleLoft(); return; }
    if (this.reviewDone) { if (/^[yn]$/i.test(k)) this.chooseReview(k.toLowerCase() === 'y'); return; }
    if (this.runDone || this.calling || this.moreDone) { if (/^[0-4]$/.test(k)) this.chooseRun(Number(k)); return; }
    if (this.shotDone) {
      const d = DIRS.find((x) => x.code === k); if (d) { e.preventDefault(); this.hud.arrow(d.dir as Direction); return; }
      if (/^[1-6]$/.test(k)) { const s = this.hud.byNumber(Number(k)); if (s) this.choose(s); return; }
      if (k === 'Enter') { if (this.hud.highlighted) this.choose(this.hud.highlighted); else this.playBest(); return; } if (/^x$/i.test(k)) { this.playBest(this.hud.bold); return; }
      const s = SHOT_IDS.find((x) => SHOTS[x].key === k.toUpperCase()); if (s) this.choose(s); return;
    }
    if (k === 'Enter') { e.preventDefault(); this.skip(); } else if (k === 'r' || k === 'R') this.watchAgain();
  }
}
