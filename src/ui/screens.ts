import { CONFIG } from '../engine/config';
import { deciding } from '../engine/decider';
import type { Lookback } from '../engine/lookback';
import type { Match } from '../engine/match';
import type { Style } from '../engine/style';
import { about, BETA, VERSION } from '../version';
import { ALL_PLAYERS, HALCYON, UMBRAL } from '../engine/players';
import type { Difficulty } from '../engine/types';
import { ISSUES, whoOf, type Reports } from '../storage/reports';
import type { Resumed } from '../storage/resume';
import { SHOTS } from '../engine/shots';
import type { Career, Day, Store } from '../storage/store';
import { ballClass, overs, surname } from './hud';

const LV: Difficulty[] = ['easy', 'medium', 'hard'], cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const btn = (a: string, t: string, c = '', v = '') => `<button class="btn ${c}" data-go="${a}"${v && ` data-v="${v}"`}>${t}</button>`;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const S = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** What the result card shows besides the match itself. */
export interface Extra { /** The last seven days, after today's one attempt. */ week: Week | null; practice: boolean; replay: boolean; /** Null until it has been worked out. */ look: Lookback | null; /** After going back: how the match really ended. */ real: string }
type Week = { key: string; day: string; result: Day['result'] | null }[];
export const headline = (m: Match) => (m.result === 'win' ? `Won by ${S(m.wicketsInHand, 'wicket')}` : m.result === 'tie' ? 'Match tied' : `Lost by ${S(m.runsNeeded - 1, 'run')}`);
const MARK = { win: ['W', 'won'], loss: ['L', 'lost'], tie: ['T', 'tied'], left: ['–', 'left early'], playing: ['·', 'being played'] } as const;
const weekRow = (w: Week) => `<div class="week" role="img" aria-label="Your week: ${w.map((d) => `${d.key} ${d.result ? MARK[d.result][1] : 'not played'}`).join(', ')}">${w.map((d, i) => `<span class="${d.result ?? ''}${i === 6 ? ' now' : ''}"><small>${d.day}</small><b>${d.result ? MARK[d.result][0] : ''}</b></span>`).join('')}</div>`;

const HOWTO = `
  <div class="how"><p><b>Pick a shot.</b> The game stops as the ball leaves the hand. Take as long as you like.</p>
  <ul class="marks"><li><i class="m-best"></i>The best shot for this ball, or the safe one</li><li><i class="m-dare"></i>The bold one: more boundaries, more wickets</li><li><i class="m-fav"></i>A shot this batter plays well</li><li><i class="m-out"></i>Out for certain</li></ul>
  <p><b>Full, Lofted, Punch.</b> Tap the switch to change how you hit it. Lofted goes in the air: more runs, more risk. A punch is steered into a gap along the ground: safer, for ones and twos. The map shows the gap.</p>
  <p><b>Pull or hook?</b> Pull a ball at the waist or chest, hook one at the head. The button says which. Both are harder against quick bowling.</p>
  <p><b>Run.</b> Each button shows the risk of a run-out. You are asked before anyone knows if it will be caught or reach the rope. While they run, <b>Get back</b> turns them round and <b>Go for 2</b> takes one more, until the fielder throws.</p>
  <p><b>Keep the set batter facing.</b> Only one of the two is well set. Take a single late in the over, not early.</p>
  <p><b>Free hit.</b> After a no-ball you can only be run out, so swing hard. If you are caught, you can still run.</p>
  <p><b>Bowlers have confidence.</b> Fours and sixes rattle them, and they bowl more loose balls. Wickets lift them.</p>
  <p><b>Umpires make mistakes.</b> Given out lbw or caught behind, you can ask for a review. You keep it if you were right, or if it is umpire’s call. The other side has one too.</p>
  <p><b>Report</b> flags a ball that looked wrong.</p></div>
  <div class="kb"><h3>On a keyboard</h3><div class="keys"><span><kbd>←</kbd> <kbd>↓</kbd> <kbd>→</kbd> <kbd>↑</kbd></span><span>Off side, straight, leg side, behind</span><span><kbd>1</kbd> to <kbd>5</kbd></span><span>Play that shot from the chosen side</span><span><kbd>Enter</kbd></span><span>Play the best shot, or the one you moved to. Also skips ahead</span><span><kbd>X</kbd></span><span>Play the bold shot</span><span><kbd>Q</kbd> to <kbd>;</kbd></span><span>Every shot also has its own key, shown on it</span><span><kbd>Space</kbd></span><span>Full, lofted or punched</span><span><kbd>0</kbd> to <kbd>4</kbd></span><span>Runs. Press a smaller number to change the call</span><span><kbd>R</kbd></span><span>Watch the last ball again</span><span><kbd>P</kbd> <kbd>M</kbd> <kbd>B</kbd></span><span>Pause, mute, report a ball</span></div></div>`;

export class Screens {
  onGo: (action: string, value?: string) => void = () => {};
  current = '';
  constructor(private root: HTMLElement, private store: Store, private reports: Reports) {
    reports.onChange = () => { if (this.current === 'reports') this.reported(this.reportsBack); else if (this.current === 'board') this.toBoard(); };
    root.addEventListener('click', (e) => { const p = (e.target as HTMLElement).closest<HTMLElement>('[data-pick],[data-issue]'); if (!p) return; if (p.dataset.pick) root.querySelectorAll('[data-pick]').forEach((x) => x.setAttribute('aria-pressed', String(x === p))); else p.setAttribute('aria-pressed', String(p.getAttribute('aria-pressed') !== 'true')); this.checkReport(); });
    root.addEventListener('input', () => this.checkReport());
    // A button acts as the finger lifts. A phone can hold back the click that should follow, and then nothing would happen.
    let from: Touch | null = null, touched = -1e9; const button = (t: EventTarget | null) => (t as HTMLElement).closest<HTMLElement>('[data-go]');
    root.addEventListener('touchstart', (e) => { from = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
    root.addEventListener('touchend', (e) => {
      const b = button(e.target), t = e.changedTouches[0]; if (!b || !from || !e.cancelable || Math.hypot(t.clientX - from.clientX, t.clientY - from.clientY) > 12) return;
      e.preventDefault(); touched = performance.now(); this.press(b);
    });
    root.addEventListener('click', (e) => { const b = button(e.target); if (b && performance.now() - touched > 500) this.press(b); });
    root.addEventListener('input', (e) => { const r = e.target as HTMLInputElement; if (r.dataset.set) { r.closest('.set-row')!.querySelector('output')!.textContent = `${r.value}%`; this.onGo('set', `${r.dataset.set}:${Number(r.value) / 100}`); } });
  }
  /** The second half of a double tap must not press whatever has just appeared under the finger. */
  private press(b: HTMLElement) { if (!b.isConnected || (b as HTMLButtonElement).disabled || performance.now() - this.turned < 350) return; this.onGo(b.dataset.go!, b.dataset.v); }
  private turned = -1e9;
  hide() { this.turned = performance.now(); this.current = ''; this.root.className = ''; this.root.innerHTML = ''; }
  private show(name: string, html: string, cls = 'shade') { this.uncover(); if (name !== this.current) this.turned = performance.now(); this.current = name; this.root.className = `on ${cls}`; this.root.innerHTML = `<div class="wrap">${html}</div>`; this.root.scrollTop = 0; this.root.querySelector<HTMLElement>('.go')?.focus({ preventScroll: true }); }

  /** The loading page is in index.html, so that it is up before this code is. */
  private cover = document.getElementById('cover');
  loading(p: number) { const c = this.cover; if (!c) return; c.style.setProperty('--p', p.toFixed(3)); c.setAttribute('aria-valuenow', String(Math.round(p * 100))); const t = p < 0.4 ? 'Opening the gates' : p < 0.8 ? 'Your batter is padding up' : 'Floodlights on', e = c.querySelector('p')!; if (e.textContent !== t) e.textContent = t; }
  private uncover() { const c = this.cover; if (!c) return; this.loading(1); this.cover = null; c.classList.add('gone'); setTimeout(() => c.remove(), 700); }
  /** Given a reason, offers another try and resolves when it is asked for. */
  failed(msg: string, why = '', again = true): Promise<void> {
    this.show('failed', `<div class="sheet"><h2>The ground could not be opened</h2><p>${msg}</p>${why ? '<p id="failed-why"></p>' : ''}${again ? '<button class="btn go" id="failed-again">Try again</button>' : ''}</div>`);
    if (why) document.getElementById('failed-why')!.textContent = `${why.replace(/\.$/, '')}. ${about()}`;
    return new Promise((res) => document.getElementById('failed-again')?.addEventListener('click', () => res()));
  }
  title(kept: Resumed | 'changed' | null = null, today = '', week: Week | null = null) { const on = kept && kept !== 'changed' ? kept.match : null; this.show('title', `<h1 class="logo">The Chase</h1>${kept === 'changed' ? '<p class="lede">The game has been updated since your last match, so that one could not be brought back.</p>' : ''}<div class="menu">${on ? btn('carryon', resumeText(on), 'go') : ''}${btn('difficulty', on ? 'New match' : 'Play', on ? '' : 'go')}${week ? `<button class="weekly" data-go="today"><span>${today}</span>${weekRow(week)}</button>` : btn('today', today)}</div><nav>${btn('howto', 'How to play')}${btn('teams', 'Teams')}${btn('career', 'Career')}${btn('settings', 'Settings')}${this.reportsBtn('title')}</nav><div class="row-b share"><claude-share></claude-share><claude-comment></claude-comment><small class="release">v${VERSION}${BETA ? ' beta' : ''}</small></div>`, 'title'); }
  /** A new match replaces the one in progress, so ask first. */
  askNew(k: Resumed, then = '') { const m = k.match; this.show('asknew', `<div class="sheet" style="max-width:560px;margin:auto"><h2>Leave the match you are in?</h2><p>${m.result ? 'It has finished, but you have not seen the result.' : `${HALCYON.name} need ${m.runsNeeded} from ${S(m.ballsLeft, 'ball')}, with ${S(m.wicketsInHand, 'wicket')} in hand.`} It is lost once a new one starts${k.daily ? ', and it is your one attempt at that day’s chase' : ''}.</p><div class="row-b">${btn('carryon', resumeText(m), 'go')}<button class="btn" data-go="fresh" data-v="${then}">${then ? 'Today’s chase' : 'New match'}</button>${btn('title', 'Back')}</div></div>`); }
  difficulty() {
    const D = CONFIG.difficulty; this.show('difficulty', `<div class="sheet"><h2>Pick a chase</h2><p class="dim">Every attempt draws a new target, a new situation and a new attack.</p><div class="levels">${LV.map((l) => `<button class="level" data-go="start" data-v="${l}"><strong>${cap(l)}</strong><span class="big">${D[l].need[0]} to ${D[l].need[1]} from 30 balls</span><span>${S(D[l].wicketsInHand, 'wicket')} in hand</span><span>${{ easy: 'Bowlers miss their mark more often', medium: 'Steadier bowling, a smarter field', hard: 'Accurate bowling, and the gaps get closed' }[l]}</span></button>`).join('')}</div><div class="row-b">${btn('title', 'Back')}</div></div>`);
  }
  /** The same day at each level: one seed, so a level gives everyone the same chase. `need` is what each asks for. */
  pickDay(need: Record<Difficulty, string>) {
    this.show('today', `<div class="sheet"><h2>Today’s chase</h2><p class="dim">One attempt a day, at one level.</p><div class="levels">${LV.map((l) => `<button class="level" data-go="daystart" data-v="${l}"><strong>${cap(l)}</strong><span class="big">${need[l]}</span><span>${S(CONFIG.difficulty[l].wicketsInHand, 'wicket')} in hand</span></button>`).join('')}</div><div class="row-b">${btn('title', 'Back')}</div></div>`);
  }
  /** After today's attempt: how it went, the week, and another go for practice. */
  today(d: Day, week: Week) { this.show('today', `<div class="sheet" style="max-width:560px;margin:auto"><h2>Today’s chase</h2><p class="situ">${d.need} from 30 balls, ${cap(d.difficulty)}. <b>${d.result === 'left' ? 'You left early' : esc(d.text)}.</b></p>${weekRow(week)}<p class="dim">A new chase comes at midnight. Until then you can practise this one, with different balls.</p><div class="row-b">${btn('practise', 'Practise', 'go')}${btn('title', 'Back')}</div></div>`); }
  situation(m: Match, kind: '' | 'today' | 'practice' | 'same' = '') {
    const s = m.setup, a = m.batters[s.setBatter], b = m.batters[s.partner], pa = ALL_PLAYERS[a.playerId], pb = ALL_PLAYERS[b.playerId], still = m.batters.filter((x) => x.status === 'yet');
    const left = m.bowlers.filter((x) => m.oversLeft(x.playerId) > 0);
    this.show('situation', `<div class="sheet"><h2>${kind === 'today' ? 'Today’s chase' : kind === 'practice' ? 'Today’s chase, practice' : `${cap(m.difficulty)} chase`}</h2>${kind ? `<p class="dim">${kind === 'today' ? `${cap(m.difficulty)}. Only your first attempt counts.` : 'The same situation, with different balls.'}</p>` : ''}<p class="situ">${HALCYON.name} are ${m.runs}/${m.wickets} after 45 overs, chasing ${UMBRAL.name}’s ${s.firstInnings.runs}/${s.firstInnings.wickets}. They need <b>${m.runsNeeded} from 30 balls</b> with ${S(m.wicketsInHand, 'wicket')} in hand.</p>
      <div class="two"><div><h3>At the crease</h3><table><tr class="hi"><td>${pa.name}</td><td>${a.runs} (${a.balls})</td><td class="l">Well set</td></tr><tr><td>${pb.name}</td><td>${b.runs} (${b.balls})</td><td class="l">No. ${s.partner + 1}, runs at ${pb.bat.speed.toFixed(1)} m/s</td></tr></table><p class="dim" style="margin-top:10px">To come: ${still.map((x) => surname(x.playerId)).join(', ')}.</p><p class="dim">Required rate ${m.requiredRate.toFixed(2)}. Current rate ${m.currentRate.toFixed(2)}.</p></div>
      <div><h3>${UMBRAL.name} bowling</h3><table><tr><th>Bowler</th><th class="l">Type</th><th>Figures</th><th>Left</th></tr>${left.map((f) => `<tr><td>${surname(f.playerId)}</td><td class="l">${ALL_PLAYERS[f.playerId].bowl!.style.replace(/^(Right|Left)-arm /, '').replace(/^./, (c) => c.toUpperCase())}</td><td>${f.balls ? `${f.wickets}/${f.runs}` : 'not bowled'}</td><td>${m.oversLeft(f.playerId)}</td></tr>`).join('')}</table></div></div>
      <div class="row-b">${btn('begin', 'Walk out to bat', 'go')}${btn(kind === 'today' ? 'pickday' : kind ? 'title' : 'difficulty', 'Back')}</div></div>`);
  }
  howto(back: string) { this.show('howto', `<div class="sheet"><h2>How to play</h2>${HOWTO}<div class="row-b">${btn(back, 'Back', 'go')}${btn('tipsagain', 'Show tips again')}</div></div>`); }
  /** Today's chase is one attempt, so it has no restart. */
  restart(m: Match) { this.show('restart', `<div class="sheet" style="max-width:560px;margin:auto"><h2>Restart this match?</h2><p>You go back to the start of this chase: ${m.target - m.setup.runs} from ${m.totalBalls}, with different balls. This attempt won’t count in your career.</p><div class="row-b">${btn('restartyes', 'Restart', 'go')}${btn('pback', 'Back')}</div></div>`); }
  pause(daily = false) { this.show('pause', `<div class="sheet" style="max-width:560px;margin:auto"><h2>Paused</h2><p class="dim">The ball waits for you.${daily ? ' Leaving uses up today’s attempt.' : ''}</p><div class="row-b">${btn('resume', 'Resume', 'go')}${daily ? '' : btn('restart', 'Restart')}${btn('psettings', 'Settings')}${btn('phowto', 'How to play')}${btn('preport', 'Report a ball')}${this.reportsBtn('pback')}${btn('quit', 'Leave match', 'bad')}</div></div>`); }
  private reportsBtn(back: string) { const n = this.reports.items.length; return n ? `<button class="btn" data-go="reports" data-v="${back}">Reported (${this.reports.open})</button>` : ''; }
  private reportsBack = 'title';
  /** Flag a ball: which one, what was wrong, and a few words if wanted. */
  report(balls: { n: number; label: string }[], back: string) {
    this.show('report', `<div class="sheet rep"><h2>Report a ball</h2><p class="dim">The game is paused. Pick the ball, say what was wrong, and carry on.</p>
      <h3>Which ball</h3><div class="chips picks">${balls.map((b, i) => `<button class="tog" data-pick="${b.n}" aria-pressed="${i === 0}">${esc(b.label)}</button>`).join('')}</div>
      <h3>What was wrong</h3><div class="chips">${ISSUES.map((t) => `<button class="tog" data-issue="${t}" aria-pressed="false">${t}</button>`).join('')}</div>
      <h3><label for="note">Anything to add (optional)</label></h3><textarea id="note" rows="2" maxlength="500" placeholder="For example: the bat went through the ball"></textarea>
      ${this.reports.owner ? '' : `<h3><label for="who">Your name</label></h3><input id="who" type="text" maxlength="30" autocomplete="given-name" value="${esc(this.reports.who)}"><p class="dim small">Sent with the report, with how many matches you have played and won.</p>`}
      <div class="row-b"><button class="btn go" data-go="rsave" disabled>Send report</button>${btn(back, 'Cancel')}</div></div>`);
  }
  private checkReport() { const b = this.root.querySelector<HTMLButtonElement>('[data-go=rsave]'); if (b) b.disabled = !this.reportForm().issues.length && !this.reportForm().note; }
  reportForm() { const q = (s: string) => [...this.root.querySelectorAll<HTMLElement>(s)]; return { ball: Number(q('[data-pick][aria-pressed=true]')[0]?.dataset.pick), issues: q('[data-issue][aria-pressed=true]').map((x) => x.dataset.issue!), note: this.root.querySelector<HTMLTextAreaElement>('#note')?.value.trim() ?? '', who: this.root.querySelector<HTMLInputElement>('#who')?.value.trim() ?? null }; }
  sending() { this.show('sending', '<div class="sheet rep"><h2>Sending</h2></div>'); }
  /** The database would not take it, as for anyone on the public link: one tap passes it on instead. */
  handOver(text: string, id: string, back: string) {
    this.show('handover', `<div class="sheet rep"><h2>One more tap</h2><p class="dim">This link cannot send reports by itself. Everything is written for you: pick who shared the game with you and press send.</p>
      <div class="row-b"><a class="btn go" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">Send on WhatsApp</a>${btn('rcopy', 'Copy instead', '', id)}${btn(back, 'Back')}</div></div>`);
  }
  /** The board page, in a frame, with the reports handed to it as tickets. */
  board() {
    this.show('board', `<iframe id="tickets" src="board.html" title="The Chase board"></iframe><div class="row-b">${btn('reports', 'Back', 'go', this.reportsBack)}</div>`, 'board');
    this.root.querySelector<HTMLIFrameElement>('#tickets')!.onload = () => this.toBoard();
  }
  private toBoard() { this.root.querySelector<HTMLIFrameElement>('#tickets')?.contentWindow?.postMessage({ tickets: this.reports.tickets() }, '*'); }
  reported(back: string) {
    this.reportsBack = back; const R = this.reports, list = [...R.items].reverse(), waiting = R.items.filter((r) => R.unsent(r.id)).length, top = this.current === 'reports' ? this.root.scrollTop : 0;
    const say = !list.length ? 'Nothing reported yet. Use Report while you play.' : R.state === 'sending' ? 'Saving your reports.' : waiting ? `${S(waiting, 'report')} kept on this device only. ${R.posts ? 'They go by themselves once you are online.' : 'Use Copy to send them yourself.'}` : R.posts ? 'All sent.' : 'All on the board.';
    this.show('reports', `<div class="sheet rep"><h2>Reported balls</h2><p class="dim">${say}</p>${list.map((r) => `<div class="report"><div><b>${esc(r.title)}</b>${whoOf(r) ? `<span class="dim">${esc(whoOf(r))}</span>` : ''}<span>${esc([...r.issues, r.note].filter(Boolean).join('. '))}</span><span class="dim">${r.status === 'fixed' ? 'Fixed' : R.unsent(r.id) ? 'On this device' : 'Saved'}</span></div><button class="tog" data-go="rdel" data-v="${esc(r.id)}">Remove</button></div>`).join('')}
      <div class="row-b">${btn(back, 'Back', 'go')}${R.posts ? '' : btn('rboard', 'Open the board')}${R.open ? btn('rcopy', 'Copy as text') : ''}</div></div>`); this.root.scrollTop = top;
  }
  /** The browser would not copy: try the old way, and leave the text up to be selected or photographed if that fails too. True if it was copied. */
  copyBox(text: string): boolean {
    this.root.querySelector('#rtext')?.remove(); this.root.querySelector('#rhint')?.remove(); const row = this.root.querySelector('.row-b'); if (!row) return false;
    const t = document.createElement('textarea'); t.id = 'rtext'; t.readOnly = true; t.value = text; t.setAttribute('aria-label', 'Your reports as text'); row.after(t); t.style.height = `${t.scrollHeight + 4}px`; t.focus({ preventScroll: true }); t.setSelectionRange(0, text.length);
    let ok = false; try { ok = document.execCommand('copy'); } catch { /* not here either */ } if (ok) { t.remove(); return true; }
    const p = document.createElement('p'); p.id = 'rhint'; p.textContent = 'Copying is blocked here. Hold a finger on the text to select and copy it, or send a picture of it.'; t.before(p); p.scrollIntoView({ block: 'start' }); return false;
  }
  get reportedBack() { return this.reportsBack; }
  /** `back` is 'pback' when a match is waiting behind it. */
  settings(back: string) {
    const s = this.store.data.settings, again = this.current === 'settings', top = this.root.scrollTop, was = (document.activeElement as HTMLElement | null)?.dataset;
    const r = (k: 'master' | 'crowd' | 'effects', t: string) => `<label class="set-row"><span>${t}</span><input type="range" min="0" max="100" value="${Math.round(s[k] * 100)}" data-set="${k}"/><output class="num">${Math.round(s[k] * 100)}%</output></label>`;
    const flip = (k: 'speech' | 'replays' | 'muted', t: string, on: boolean) => `<button class="flip" role="switch" aria-checked="${on}" data-go="toggle" data-v="${k}"><span>${t}</span><i></i></button>`;
    const pick = (k: 'advice' | 'quality', t: string, o: [string, string][]) => `<div class="pick" role="group" aria-label="${t}"><span>${t}</span><div>${o.map(([v, n]) => `<button data-go="pick" data-v="${k}:${v}" aria-pressed="${s[k] === v}">${n}</button>`).join('')}</div></div>`;
    this.show('settings', `<div class="sheet prefs"><h2>Settings</h2><h3>Sound</h3>${flip('muted', 'All sound', !s.muted)}<div class="vols${s.muted ? ' off' : ''}">${r('master', 'Overall')}${r('crowd', 'Crowd')}${r('effects', 'Bat and ball')}</div>${flip('speech', 'Spoken commentary', s.speech)}<h3>Game</h3><label class="set-row"><span>Slow down</span><input type="range" min="0" max="30" step="5" value="${Math.round(s.slow * 100)}" data-set="slow"/><output class="num">${Math.round(s.slow * 100)}%</output></label>${pick('advice', 'Best shot', [['before', 'Before'], ['after', 'After'], ['off', 'Never']])}${flip('replays', 'Replays', s.replays)}${pick('quality', 'Graphics', [['low', 'Faster'], ['high', 'Sharper']])}${this.store.available ? '' : '<p class="dim" style="margin-top:14px">This browser is blocking storage, so settings will last only until you close the page.</p>'}<div class="row-b">${back === 'pback' ? btn('resume', 'Back to the match', 'go') + btn('pback', 'Pause menu') : btn(back, 'Done', 'go')}</div></div>`);
    this.root.querySelector('.sheet')!.setAttribute('data-back', back);
    if (again) { this.root.scrollTop = top; if (was?.go) this.root.querySelector<HTMLElement>(`[data-go="${was.go}"][data-v="${was.v ?? ''}"]`)?.focus({ preventScroll: true }); }
  }
  get settingsBack() { return this.root.querySelector('.sheet')?.getAttribute('data-back') ?? 'title'; }
  career(confirm = false) {
    const c: Career = this.store.data.career, pc = (w: number, n: number) => (n ? `${Math.round((w / n) * 100)}%` : '-');
    this.show('career', `<div class="sheet"><h2>Career</h2>${c.total.matches ? '' : '<p>No matches finished yet. Your record starts with the first result.</p>'}<div class="two"><div><h3>Results</h3><table><tr><th>Difficulty</th><th>Played</th><th>Won</th><th>Lost</th><th>Tied</th><th>Win rate</th></tr>${[...LV.map((l) => [cap(l), c.by[l]] as const), ['All', c.total] as const].map(([n, t]) => `<tr ${n === 'All' ? 'class="hi"' : ''}><td>${n}</td><td>${t.matches}</td><td>${t.wins}</td><td>${t.losses}</td><td>${t.ties}</td><td>${pc(t.wins, t.matches)}</td></tr>`).join('')}</table></div>
      <div><h3>Records</h3><table><tr><td>Highest score</td><td>${c.highScore ? `${surnameOf(c.highScore.name)} ${c.highScore.runs} (${c.highScore.balls})` : '-'}</td></tr><tr><td>Most sixes in a chase</td><td>${c.mostSixes || '-'}</td></tr><tr><td>Most runs in five overs</td><td>${c.mostRuns || '-'}</td></tr><tr><td>Daily chases won</td><td>${c.daily.wins || '-'}</td></tr><tr><td>Most days won in a row</td><td>${c.daily.best || '-'}</td></tr></table></div></div>
      ${c.finishes.length ? `<h3>Best finishes</h3><table><tr><th>Difficulty</th><th>Chased</th><th>Won by</th><th>Balls to spare</th><th>Date</th></tr>${c.finishes.map((f) => `<tr><td>${cap(f.difficulty)}</td><td>${f.needed}</td><td>${S(f.wickets, 'wicket')}</td><td>${f.ballsLeft}</td><td>${f.date.replace(/[^\d-]/g, '')}</td></tr>`).join('')}</table>` : ''}
      <div class="row-b">${btn('title', 'Back', 'go')}${c.total.matches ? btn('style', 'Your playing style') : ''}${confirm ? `${btn('resetyes', 'Yes, erase it all', 'bad')}${btn('career', 'Keep it')}` : btn('reset', 'Reset career', 'bad')}</div></div>`);
  }
  teams() {
    const t = (s: typeof HALCYON) => `<div><h3>${s.name}</h3><table>${s.players.map((p) => `<tr><td><b>${p.name}</b> <span class="dim">“${p.alias}”</span><br><span class="dim" style="white-space:normal;font:400 13.5px/1.35 var(--body)">${p.story}</span></td></tr>`).join('')}</table></div>`;
    this.show('teams', `<div class="sheet"><h2>The two sides</h2><div class="two">${t(HALCYON)}${t(UMBRAL)}</div><div class="row-b">${btn('title', 'Back', 'go')}</div></div>`);
  }
  /** The result card's own part about choices and luck, filled in when it is ready. */
  look(m: Match, x: Extra) { const e = this.root.querySelector('#look'), b = this.root.querySelector<HTMLElement>('[data-go=goback]'); if (e) e.innerHTML = lookRows(x.look); if (b && x.look?.back) { b.hidden = false; b.textContent = `Go back to ${x.look.back.at}`; } void m; }
  /** How the player bats, from every match kept. */
  style(s: Style | null) {
    this.show('style', `<div class="sheet card"><h2>${s ? s.name : 'Your playing style'}</h2>${s ? `<p class="situ">${s.line}</p><h3>Where you score</h3><div class="where">${['Off side', 'Straight', 'Leg side', 'Behind'].map((t, i) => `<div><span>${t}</span><i><b style="width:${s.where[i]}%"></b></i><span class="num">${s.where[i]}%</span></div>`).join('')}</div><dl>${s.facts.map((f) => `<div><dt>${f.title}</dt><dd>${f.text}</dd></div>`).join('')}<div><dt>Try next</dt><dd><b>${s.next}</b></dd></div></dl><p class="dim">From ${s.matches === 1 ? 'one match' : s.matches === 100 ? 'your last 100 matches' : `${s.matches} matches`}.${s.matches < 5 ? ' It gets truer after five or so.' : ''}</p>` : '<p>Finish a match and your style will show here.</p>'}<div class="row-b">${btn('career', 'Back', 'go')}</div></div>`);
  }
  /** The short card: how it went, who did it and which ball settled it. */
  result(m: Match, x: Extra) {
    const w = m.result === 'win', t = m.result === 'tie', last = !m.ballsLeft, sub = w ? (last ? 'Won off the very last ball.' : `${S(m.ballsLeft, 'ball')} to spare.`) : t ? 'Level on runs, with nothing left to give.' : m.wickets >= 10 ? (last ? 'All out off the very last ball.' : 'All out before the finish.') : 'The balls ran out first.';
    const b = m.batters.reduce((p, c) => (c.runs - c.startRuns > p.runs - p.startRuns ? c : p)), runs = b.runs - b.startRuns, r = deciding(m);
    const what = r ? `${SHOTS[r.shot].name}, ${r.wicket ? r.wicket.how : r.symbol === '•' ? 'no run' : r.hit?.kind === 'six' ? 'six' : r.hit?.kind === 'four' ? 'four' : r.extraType === 'wide' ? 'wide' : r.extraType === 'noBall' ? `no-ball${r.batRuns ? `, ${S(r.batRuns, 'run')}` : ''}` : S(Number(r.symbol) || r.batRuns, 'run')}` : '';
    this.show('result', `<div class="sheet card"><h2 style="color:${w ? 'var(--gold)' : 'var(--cream)'}">${headline(m)}</h2>${x.real ? `<p class="dim">Second go. The real result stands: ${x.real.toLowerCase()}.</p>` : x.week ? '<p class="dim">Today’s chase</p>' : x.practice ? '<p class="dim">Today’s chase, practice</p>' : ''}<p class="situ">${HALCYON.name} ${m.runs}/${m.wickets}, chasing ${m.target}. ${sub}</p>
      <dl>${runs ? `<div><dt>Best batter</dt><dd><b>${ALL_PLAYERS[b.playerId].name}</b>${runs} from ${S(b.balls - b.startBalls, 'ball')}</dd></div>` : ''}${r && w ? `<div><dt>Deciding ball</dt><dd><b>${45 + r.over}.${r.ballInOver}, ${surname(r.bowlerId)} to ${surname(m.player(r.striker).id)}</b>${what}</dd></div>` : ''}<div id="look">${lookRows(x.look)}</div></dl>${x.week ? weekRow(x.week) : ''}
      <div class="row-b"><button class="btn go" data-go="goback" ${x.look?.back ? '' : 'hidden'}>Go back to ${x.look?.back?.at ?? ''}</button>${x.week || x.practice ? btn('practise', 'Practise it again', x.look?.back || !w ? '' : 'go') : btn('same', 'Same chase again', x.look?.back || !w ? '' : 'go')}${btn('again', 'New chase')}${btn('card', 'Scorecard')}${x.replay ? btn('lastball', 'Watch last ball') : ''}${btn('title', 'Title')}</div></div>`);
  }
  scorecard(m: Match) {
    const x = m.extras;
    const rows = m.batters.map((b, i) => `<tr class="${b.playerId === m.batters[m.setup.setBatter].playerId ? 'hi' : ''}"><td>${ALL_PLAYERS[b.playerId].name}</td><td class="l">${b.status === 'yet' ? 'did not bat' : b.status === 'batting' ? 'not out' : b.howOut}</td><td>${b.status === 'yet' ? '' : b.runs}</td><td>${b.status === 'yet' ? '' : b.balls}</td><td>${b.status === 'yet' ? '' : b.fours}</td><td>${b.status === 'yet' ? '' : b.sixes}</td><td>${b.balls ? ((b.runs / b.balls) * 100).toFixed(0) : ''}</td><td>${i >= 0 && (b.runs - b.startRuns || b.balls - b.startBalls) ? `${b.runs - b.startRuns} (${b.balls - b.startBalls})` : ''}</td></tr>`).join('');
    const ov: string[] = []; for (let o = 0; o < 5; o++) { const h = m.history.filter((b) => b.over === o); if (h.length) ov.push(`<div style="margin-bottom:7px"><span class="dim num">Over ${46 + o}, ${surname(h[0].bowlerId)}</span><div class="balls" style="margin-top:3px;flex-wrap:wrap">${h.map((b) => `<span class="ball ${ballClass(b)}">${b.symbol}</span>`).join('')}</div></div>`); }
    this.show('scorecard', `<div class="sheet"><h2>Scorecard</h2><p class="situ">${headline(m)}. ${HALCYON.name} ${m.runs}/${m.wickets} (${overs(270 + m.balls)} overs), chasing ${m.target}.</p><div class="row-b" style="margin:0 0 6px">${btn('rback', 'Back', 'go')}${btn('rreport', 'Report a ball')}${this.reportsBtn('card')}</div>
      <h3>Batting</h3><div class="scroll"><table><tr><th>${HALCYON.name}</th><th></th><th>Runs</th><th>Balls</th><th>4s</th><th>6s</th><th>SR</th><th>Your overs</th></tr>${rows}<tr><td>Extras</td><td class="l">wd ${x.wides}, nb ${x.noBalls}, b ${x.byes}, lb ${x.legByes}</td><td>${x.wides + x.noBalls + x.byes + x.legByes}</td><td colspan="5"></td></tr><tr class="hi"><td>Total</td><td class="l">${m.wickets} wickets, ${overs(270 + m.balls)} overs</td><td>${m.runs}</td><td colspan="5"></td></tr></table></div>
      <div class="two"><div><h3>Bowling</h3><table><tr><th>${UMBRAL.name}</th><th>Overs</th><th>Runs</th><th>Wkts</th><th>Econ</th></tr>${m.bowlers.filter((b) => b.balls).map((b) => `<tr><td>${ALL_PLAYERS[b.playerId].name}</td><td>${overs(b.balls)}</td><td>${b.runs}</td><td>${b.wickets}</td><td>${((b.runs / b.balls) * 6).toFixed(1)}</td></tr>`).join('')}</table></div><div><h3>Your five overs</h3>${ov.join('')}</div></div>
      <p class="dim" style="margin-top:14px">Match seed ${m.seed}${m.ballSeed === undefined ? '' : `, balls ${m.ballSeed}`}. Add ?seed=${m.seed}${m.ballSeed === undefined ? '' : `&amp;balls=${m.ballSeed}`} to the address to play this exact match again.</p></div>`);
  }
}
/** What the choices did to the chance of winning, what luck did, and the ball to go back to. */
function lookRows(l: Lookback | null): string {
  const row = (t: string, d: string) => `<div><dt>${t}</dt><dd>${d}</dd></div>`; if (!l) return row('Your choices and luck', 'Working it out');
  const c = Math.round(l.choices), k = Math.round(l.luck), say = (n: number) => (Math.abs(n) < 2 ? '<b>Made no difference</b>' : `<b>${n < 0 ? 'Cost' : 'Gave'} you ${S(Math.abs(n), 'point')}</b>`), b = l.back;
  return row('Your choices', say(c)) + row('Luck', `${say(k)}You began with a ${Math.round(l.start)} in 100 chance`)
    + (b ? row(`${b.why === 'luck' ? 'Where it turned' : 'Cost you most'}, ${b.at}`, b.why === 'luck' ? `<b>Luck, not your choice</b>${Math.round(b.was)} in 100 before it, ${Math.round(b.could)} after` : `<b>You chose: ${b.did}</b>${Math.round(b.was)} in 100. Better: ${b.better}, ${Math.round(b.could)}`) : '');
}
const resumeText = (m: Match) => (m.result ? 'See how it ended' : `Resume: need ${m.runsNeeded} from ${m.ballsLeft}`);
const surnameOf = (n: string) => n.split(' ').slice(-1)[0].replace(/[<>&"]/g, '');
