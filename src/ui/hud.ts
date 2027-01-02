import { moves } from './brief';
import { strip } from './length';
import { trace } from './snick';
import { LINE_NAMES, REACH_NAMES } from '../engine/bowling';
import { MOODS } from '../engine/confidence';
import { CONFIG } from '../engine/config';
import type { Match } from '../engine/match';
import { ALL_PLAYERS, HALCYON } from '../engine/players';
import { certainOut, type Direction, hasWays, isLofted, isPunched, type Pick, riseOf, SHOT_IDS, SHOTS, SHOTS_BY_DIR } from '../engine/shots';
import { CONTACT, dirOf, ropeDistance } from '../engine/trajectory';
import type { Appeal, BallRecord, Delivery, FieldSetting, Overthrow, ShotId, Zone } from '../engine/types';
import { gapNear, type RunAnalysis } from '../engine/outcome';

export const DIRS: { dir: Direction; arrow: string; code: string; title: string }[] = [
  { dir: 'off', arrow: '←', code: 'ArrowLeft', title: 'Off side' }, { dir: 'straight', arrow: '↓', code: 'ArrowDown', title: 'Straight' },
  { dir: 'leg', arrow: '→', code: 'ArrowRight', title: 'Leg side' }, { dir: 'behind', arrow: '↑', code: 'ArrowUp', title: 'Behind, or leave' },
];
export const surname = (id: string) => ALL_PLAYERS[id].name.split(' ').slice(-1)[0];
export const overs = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const S = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const ballClass = (r: BallRecord) => (r.wicket ? 'w' : r.extraType ? 'x' : r.hit?.kind === 'six' ? 'six' : r.hit?.kind === 'four' ? 'four' : '');

/** Everything drawn over the 3D view during play. It only reads the match, never changes it. */
export type Way = 'full' | 'lofted' | 'punch';
const WAY: Record<Way, string> = { full: 'Full', lofted: 'Lofted', punch: 'Punch' };

export class Hud {
  onShot: (s: ShotId) => void = () => {}; onLoft: () => void = () => {}; onBest: () => void = () => {}; onBold = () => {}; onRun: (n: number) => void = () => {}; onSkip: () => void = () => {}; onPause: () => void = () => {}; onMute: () => void = () => {}; onReport: () => void = () => {}; onAgain: () => void = () => {}; onReview: (yes: boolean) => void = () => {};
  private field: FieldSetting | null = null; private dir: Direction | null = null; private cursor = 0; /** How the switch is set: full along the ground, lofted, or punched. */ way: Way = 'full'; /** The player has used the switch for this ball. */ private waySet = false;

  constructor(private root: HTMLElement) {
    root.innerHTML = `
      <div id="left"><div id="free" class="p free" hidden>Free hit</div><div id="card" class="p" hidden></div><div id="bowlcard" class="p"></div><div id="talk" class="p" hidden><div class="why"></div><div class="far"></div><div class="line" aria-live="polite"></div></div></div>
      <div id="radar" class="p"><svg viewBox="-80 -80 160 160" role="img" aria-label="Field map, seen from the bowler's end"></svg><div id="pip"><span>Running</span></div><div class="cap"><span class="mode"></span><span class="key">Gold: on the rope</span></div><div id="tools"><button class="p" data-act="report">Report <kbd>B</kbd></button><button class="p" data-act="mute">Sound <kbd>M</kbd></button><button class="p" data-act="pause">Pause <kbd>P</kbd></button></div></div>
      <div id="shots" class="p"><div class="s-top"><button class="loft"><kbd>Space</kbd><span>Full</span></button><button class="best" data-act="best"><kbd>Enter</kbd><span></span></button><button class="best bold" data-act="bold" hidden><kbd>X</kbd><span></span></button><div class="next"></div></div>
        <div class="groups">${DIRS.map((d) => `<section class="group" data-dir="${d.dir}"><h3><kbd>${d.arrow}</kbd><span>${d.title.replace(', or leave', '<span class="more">, or leave</span>')}</span></h3><div class="set" style="--n:${SHOTS_BY_DIR(d.dir).length}">${SHOTS_BY_DIR(d.dir).map((s, i) => `<button class="shot" data-shot="${s}" style="--w:${s === 'pull' || s === 'hook' ? 20 : Math.max(15, SHOTS[s].name.length + 6)}"><span class="k"><kbd>${SHOTS[s].key}</kbd><em>${d.arrow} ${i + 1}</em></span><strong>${SHOTS[s].name}</strong>${s === 'pull' || s === 'hook' ? '<i class="rise"></i>' : ''}<small>${SHOTS[s].hint}</small></button>`).join('')}</div></section>`).join('')}</div></div>
      <div id="run" class="p"><p></p><div class="timer"><i></i></div><div class="opts"></div></div>
      <div id="review" class="p"><p></p><div class="opts"><button class="opt yes" data-act="review"><strong>Review<kbd>Y</kbd></strong><span></span></button><button class="opt" data-act="walk"><strong>Walk off<kbd>N</kbd></strong><span>Accept it</span></button></div></div>
      <div id="drs" class="p" aria-live="polite"></div><div id="snick" class="p" aria-hidden="true"></div>
      <div id="recall"></div><div id="tip" role="status" aria-live="polite"></div>
      <div id="flash"></div><div id="replay" class="p"><i></i>Replay<button data-act="skip"><kbd>Enter</kbd> <b>Skip</b></button></div><div id="marks"></div><div id="skip"><button class="p" data-act="again"><kbd>R</kbd> Watch again</button><button class="p" data-act="skip"><kbd>Enter</kbd> Bowl</button></div>
      <div id="board" class="p"></div>`;
    root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button'); if (!b) return; b.blur();
      if (b.dataset.shot) this.onShot(b.dataset.shot as ShotId); else if (b.classList.contains('loft')) this.onLoft(); else if (b.dataset.run) this.onRun(Number(b.dataset.run));
      else if (b.dataset.act === 'best') this.onBest(); else if (b.dataset.act === 'bold') this.onBold(); else if (b.dataset.act === 'skip') this.onSkip(); else if (b.dataset.act === 'pause') this.onPause(); else if (b.dataset.act === 'mute') this.onMute(); else if (b.dataset.act === 'report') this.onReport(); else if (b.dataset.act === 'again') this.onAgain(); else if (b.dataset.act === 'review' || b.dataset.act === 'walk') this.onReview(b.dataset.act === 'review');
    });
    new ResizeObserver(() => this.layout()).observe($('board')); new ResizeObserver(() => this.layout()).observe($('shots')); addEventListener('resize', () => this.layout());
    // The map shows the shot under the finger or pointer, and goes back to the advised one when it moves off. A finger keeps sending to the button it began on, so where it is now is looked up.
    let over: HTMLElement | null = null; const shotAt = (e: PointerEvent) => (document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-shot]') ?? null), show = (b: HTMLElement | null) => { if (b === over) return; over = b; if (b) this.zone([b.dataset.shot as ShotId]); else this.rest(); };
    root.addEventListener('pointerover', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-shot]'); if (b && e.pointerType !== 'touch') show(b); });
    root.addEventListener('pointerdown', (e) => show((e.target as HTMLElement).closest<HTMLElement>('[data-shot]')));
    root.addEventListener('pointermove', (e) => { if (over && shotAt(e) !== over) show(null); }); root.addEventListener('pointerout', () => { if (over) show(null); }); root.addEventListener('pointercancel', () => show(null));
  }
  /** Measures the panels and shares out the height, so the map and cards can never run into the shot panel on any screen. */
  layout() {
    const H = innerHeight, board = $('board').offsetHeight, shots = $('shots').offsetHeight, r = $('radar'), cap = r.querySelector<HTMLElement>('.cap')!.offsetHeight, below = $('tools').offsetTop > 40 ? $('tools').offsetHeight + 8 : 0;
    const free = H - board - shots - 40, small = innerWidth <= 760 || innerHeight <= 520, wide = innerWidth <= 760 ? Math.min(150, innerWidth * 0.29) : small ? 124 : innerWidth * 0.18;
    const st = this.root.style; st.setProperty('--board', `${board}px`); st.setProperty('--radar', `${Math.round(Math.max(90, Math.min(250, wide, free - cap - below - 14)))}px`); st.setProperty('--free', `${Math.max(90, free)}px`); this.drawRadar(...this.lastRadar);
  }
  private lastRadar: [ShotId[]?, number?, { x: number; z: number }?] = [];
  show(on: boolean) { this.root.classList.toggle('on', on); }

  /** `held` keeps the old score on the board until the ball has been played out in 3D. */
  score(m: Match) {
    const st = m.batters[m.striker], a = [m.setup.setBatter === m.striker || m.setup.setBatter === m.nonStriker ? m.setup.setBatter : Math.min(...[m.striker, m.nonStriker].filter((i) => i >= 0)), -1];
    a[1] = a[0] === m.striker ? m.nonStriker : m.striker;
    const row = (i: number) => { if (i < 0) return ''; const b = m.batters[i]; return `<div class="row ${b === st ? 'on' : ''}"><i>${b === st ? '▶' : ''}</i><span>${surname(b.playerId)}</span><b>${b.runs}</b><span class="tag">(${b.balls})${i === m.setup.setBatter ? ' set' : ''}</span></div>`; };
    const f = m.bowlers.find((b) => b.playerId === m.bowlerId), over = m.thisOver, total = 45 * 6 + m.balls, left = 6 - over.filter((b) => b.legal).length;
    $('board').innerHTML = `
      <div class="b-score"><span class="t">${HALCYON.name}</span><span class="s num">${m.runs}/${m.wickets}<small>${overs(total)} ov</small></span></div>
      <div class="b-need"><span class="n">${m.result ? 'Match over' : `Need ${m.runsNeeded} from ${S(m.ballsLeft, 'ball')}`}</span><span class="r num">Target <b>${m.target}</b> &nbsp; Req <b>${m.requiredRate.toFixed(2)}</b> &nbsp; Run rate <b>${m.currentRate.toFixed(2)}</b></span></div>
      <div class="b-bat num">${row(a[0])}${row(a[1])}</div>
      <div class="b-bowl num">${f ? `<b>${surname(f.playerId)} ${f.wickets}/${f.runs}</b><span>${overs(f.balls)} overs, ${S(m.oversLeft(f.playerId), 'over')} left</span>` : ''}</div>
      <div class="b-over"><span class="lab">This over, ${S(left, 'ball')} to come</span><span class="balls">${over.map((b) => `<span class="ball ${ballClass(b)}">${b.symbol}</span>`).join('')}${'<span class="ball e"></span>'.repeat(Math.max(0, left))}</span></div>`;
  }

  bowler(m: Match, note: string) {
    const b = m.bowler; $('bowlcard').hidden = false; $('free').hidden = !m.freeHit;
    $('bowlcard').innerHTML = `<b>${b.name}</b><span>${b.bowl!.style}. ${S(m.oversLeft(b.id), 'over')} left.</span>${m.rules < 2 ? '' : `<div class="mood" data-n="${MOODS.indexOf(m.mood())}"><i></i><i></i><i></i><i></i><i></i>${m.mood()[0].toUpperCase()}${m.mood().slice(1)}</div>`}<div class="plan">${note}</div>`;
  }
  /** Who has just moved, for the map. */
  private moved: ReturnType<typeof moves> = [];
  /** Puts up a field. `fresh` is set for the first ball, when there is nothing to have changed from. Returns whether anyone moved. */
  setField(f: FieldSetting, fresh = false) { this.moved = moves(fresh ? null : this.field, f); this.field = f; this.drawRadar(); $('radar').querySelector('.mode')!.textContent = { spread: 'Field spread', attack: 'Attacking field', squeeze: 'Saving the single', defend: 'Protecting the rope' }[f.mode]; return this.moved.length > 0; }
  /** The bowler is on the way: nothing more about the field. */
  settled() { this.moved = []; this.drawRadar(); const e = $('bowlcard').querySelector('.plan'); if (e) e.textContent = ''; }
  private drawRadar(shots: ShotId[] = [], act = -1, ball?: { x: number; z: number }) {
    this.lastRadar = [shots, act, ball]; if (!this.field) return; const P = (x: number, z: number) => `${(-x).toFixed(1)},${(-z).toFixed(1)}`, C = CONFIG.fielding, svg = $('radar').querySelector('svg')!;
    // A punch is steered: its wedge is narrower and lies where the gap is.
    const wedge = (s: ShotId) => { const p = !!this.ball && isPunched(s, this.pickOf(s).punch), a = p ? gapNear(this.field!, SHOTS[s].angle + this.ball!.x * 12, CONFIG.batting.punchPlace) : SHOTS[s].angle, w = p ? 8 : 13; const pts = [P(CONTACT.x, CONTACT.z)]; for (let d = -w; d <= w + 0.1; d += w / 4) { const v = dirOf(a + d), r = ropeDistance(a + d); pts.push(P(CONTACT.x + v.x * r, CONTACT.z + v.z * r)); } return `<polygon class="zone${p ? ' punch' : ''}" points="${pts.join(' ')}"/>`; };
    // Labels keep a readable size on screen. Each tries four sides of its dot, and one with no clear space is left off rather than printed over another.
    const px = Math.max(80, svg.clientWidth || 300), fs = Math.max(6.6, Math.min(12, (10.5 * 160) / px)), boxes = this.field.spots.map((s) => ({ x: -s.x - 3.4, y: -s.z - 3.4, r: -s.x + 3.4, b: -s.z + 3.4 })), order = this.field.spots.map((_, i) => i).sort((a, b) => (a === act ? -1 : b === act ? 1 : (a < 2 ? 1 : 0) - (b < 2 ? 1 : 0)));
    // On a phone the map is too small for names: dots only, plus whoever has the ball.
    const labels = order.map((i) => {
      if (px < 165 && i !== act) return '';
      const s = this.field!.spots[i], x = -s.x, y = -s.z, w = s.label.length * fs * 0.43 + 1, h = fs * 0.86;
      for (const [cx, cy] of [[x, y - 4 - h / 2], [x, y + 4 + h / 2], [x + 5 + w / 2, y], [x - 5 - w / 2, y], [x + w / 2, y - 4 - h / 2], [x - w / 2, y - 4 - h / 2], [x + w / 2, y + 4 + h / 2], [x - w / 2, y + 4 + h / 2]]) {
        const mx = Math.max(-79 + w / 2, Math.min(79 - w / 2, cx)), q = { x: mx - w / 2, y: cy - h / 2, r: mx + w / 2, b: cy + h / 2 };
        if (q.y < -79 || q.b > 79 || boxes.some((o) => Math.min(q.r, o.r) - Math.max(q.x, o.x) > 0.2 && Math.min(q.b, o.b) - Math.max(q.y, o.y) > 0.2)) continue;
        boxes.push(q); return `<text x="${mx.toFixed(1)}" y="${(cy + h * 0.38).toFixed(1)}" text-anchor="middle" style="font-size:${fs.toFixed(1)}px">${s.label}</text>`;
      }
      return '';
    }).join('');
    svg.innerHTML = `<circle r="${C.boundary + 4}" fill="#1d3a20"/><circle r="${C.boundary}" fill="#2f6a34" stroke="#f2ede0" stroke-width="1.2"/><circle r="${C.circle}" fill="#3a7a3f" stroke="#f2ede0" stroke-width=".7" stroke-dasharray="3 2.4"/>${shots.filter((s) => s !== 'leave').map(wedge).join('')}<rect x="-1.8" y="-10.5" width="3.6" height="21" fill="#d6bf8b"/><circle cx="0" cy="-8.8" r="1.7" fill="#143f74" stroke="#fff" stroke-width=".7"/>${ball ? `<line x1="0" y1="-8.6" x2="${-ball.x}" y2="${-ball.z}" stroke="#fff" stroke-width="1.2"/><circle cx="${-ball.x}" cy="${-ball.z}" r="2.2" fill="#d5404f" stroke="#fff" stroke-width=".7"/>` : ''}`
      + this.field.spots.map((s, i) => { const m = this.moved.find((x) => x.i === i); return `<circle class="f ${s.deep ? 'deep' : ''} ${i === act ? 'act' : ''}${m ? ' mv' : ''}"${m ? ` style="--fx:${(s.x - m.x).toFixed(1)}px;--fy:${(s.z - m.z).toFixed(1)}px"` : ''} cx="${-s.x}" cy="${-s.z}" r="2.7"/>`; }).join('') + labels;
  }
  /** What the map marks when no shot is being pointed at. */
  private rest() { this.zone(this.dir ? SHOTS_BY_DIR(this.dir) : this.best ? [this.best.shot, ...(this.bold ? [this.bold.shot] : [])] : []); }
  zone(s: ShotId[]) { this.drawRadar(s); }

  delivery(d: Delivery, m: Match) {
    const c = $('card'); c.hidden = false; $('bowlcard').hidden = true; $('talk').hidden = true; c.style.setProperty('--c', d.wide ? '#ffd23c' : d.hitsStumps ? '#ff7a5c' : '#5cd0ff');
    c.innerHTML = `<h2>${d.label}</h2><div class="sum num">${LINE_NAMES[d.line]}, ${Math.round(d.kph)} km/h</div>${strip(d)}<div class="note">${d.noBall ? 'No-ball! Swing freely. ' : ''}${d.wide ? d.x > 0.92 || d.x < -0.3 ? 'Heading wide' : 'Over head high, a wide' : d.hitsStumps ? 'Hitting the stumps' : d.reach && d.reach !== 'low' ? `${REACH_NAMES[d.reach]}<span class="far">, missing the stumps</span>` : 'Missing the stumps'}</div>`;
  }
  clearDelivery() { $('card').hidden = true; }

  openShots(m: Match, active: boolean) {
    const p = $('shots'); p.classList.add('on'); this.root.classList.add('picking'); p.classList.toggle('idle', !active); this.mark(m, active); if (!active) { this.setDir(null); this.suggest(null); return; }
    const l = m.ballsLeftInOver, e = surname(m.player(m.facesNext(0)).id), o = m.facesNext(1) >= 0 ? surname(m.player(m.facesNext(1)).id) : '';
    p.querySelector('.next')!.innerHTML = `<span class="long"><b>${surname(m.player(m.striker).id)}</b> on strike, ${l === 1 ? 'last ball of the over' : `${l} balls left in over`}.<br></span>Next ball: 0 or 2 runs <b>${e}</b>, 1 or 3 runs <b>${o}</b>`;
  }
  /** Gold for the shots this batter plays best, faded for the ones that are out for certain to this ball. Faded shots can still be played. */
  private mark(m: Match, active: boolean) {
    this.ball = active ? m.delivery : null; const strong = m.player(m.striker).bat.strong; for (const s of SHOT_IDS) {
      const e = this.root.querySelector<HTMLElement>(`[data-shot=${s}]`)!, out = active && certainOut(s, m.delivery, m.freeHit), fav = strong.includes(s); e.classList.toggle('doomed', out); e.classList.toggle('strong', fav);
      const name = `${SHOTS[s].name}${out ? ', certain wicket' : fav ? ', a strong shot for this batter' : ''}`; const rise = active && !out ? riseOf(s, m.delivery) : null, i = e.querySelector('.rise'); if (i) { i.textContent = rise?.text ?? ''; i.classList.toggle('bad', !!rise?.bad); } e.setAttribute('aria-label', rise ? `${name}, ${rise.text}` : name);
    }
  }
  /** Marks the recommended shot. Lofted advice belongs to that shot alone: the switch is the player's. */
  best: Pick | null = null;
  /** Set when the ball offers a choice: then the recommended shot is the safe one, and this is the other. */
  bold: Pick | null = null;
  suggest(b: Pick | null, bold: Pick | null = null) {
    this.best = b; this.bold = bold; ($('shots').querySelector('.bold') as HTMLElement).hidden = !bold; $('shots').classList.toggle('pair', !!bold); this.root.querySelectorAll<HTMLElement>('.shot').forEach((e) => { const on = e.dataset.shot === b?.shot, big = !on && e.dataset.shot === bold?.shot; e.classList.toggle('rec', on); e.classList.toggle('dare', big); if (on || big) e.setAttribute('aria-description', big ? 'Bold choice' : bold ? 'Safe choice' : 'Recommended'); else e.removeAttribute('aria-description'); });
    ($('shots').querySelector('.best') as HTMLButtonElement).disabled = !b;
    this.showWay(); if (b) this.rest();
  }
  get panelShare() {
    // At a desk the slim rows leave room: the view is raised only as far as shows the bowler's end above them.
    if (matchMedia('(min-width:761px) and (min-height:521px) and (pointer:fine)').matches) return Math.max(0, 1 - $('shots').offsetTop / innerHeight - 0.14) / 0.55;
    return $('shots').offsetHeight / innerHeight;
  }
  closeShots() { $('shots').classList.remove('on'); this.root.classList.remove('picking'); this.setDir(null); }
  timer(frac: number) { const t = $('run').querySelector<HTMLElement>('.timer')!; (t.firstElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0, frac)})`; t.className = `timer ${frac < 0.3 ? 'low' : frac < 0.6 ? 'mid' : ''}`; }
  private ball: Delivery | null = null;
  setWay(way: Way, chosen = true) { this.way = way; this.waySet = chosen; this.showWay(); if (this.ball && this.best) this.rest(); }
  /** One tap on the switch: full, lofted, punched, and round again. */
  nextWay() { const w = this.wayShown; this.setWay(w === 'full' ? 'lofted' : w === 'lofted' ? 'punch' : 'full'); }
  /** What the switch reads: how the marked shot would be hit, until the player sets it. */
  private get wayShown(): Way { const b = this.best; return this.waySet || !b || !hasWays(b.shot) ? this.way : b.punch ? 'punch' : b.lofted ? 'lofted' : 'full'; }
  /** How tapping this shot now would hit it: as marked, unless the switch has been used. */
  pickOf(s: ShotId): Pick { const a = this.best?.shot === s ? this.best : this.bold?.shot === s ? this.bold : null; return !this.waySet && a ? a : { shot: s, lofted: this.way === 'lofted', ...(this.way === 'punch' && hasWays(s) ? { punch: true } : {}) }; }
  private showWay() { const best = this.best, way = this.wayShown, b = $('shots').querySelector<HTMLElement>('.loft')!; b.classList.toggle('on', way !== 'full'); b.classList.toggle('told', way !== 'full' && !this.waySet); b.setAttribute('aria-label', `How to hit it: ${WAY[way]}. Tap to change`); b.querySelector('span')!.innerHTML = `${WAY[way]}<i class="pips">${(Object.keys(WAY) as Way[]).map((w) => `<i${w === way ? ' class="on"' : ''}></i>`).join('')}</i>`; this.root.querySelectorAll<HTMLElement>('.shot').forEach((e) => { const id = e.dataset.shot as ShotId; const c = this.pickOf(id); e.classList.toggle('up', isLofted(id, c.lofted) && !c.punch); e.classList.toggle('firm', isPunched(id, c.punch)); });
    // The advice says so when it differs from the switch the player has set.
    const bold = this.bold, say = (b: Pick) => `${SHOTS[b.shot].name.toLowerCase()}${!hasWays(b.shot) ? '' : b.punch ? ', punched' : b.lofted ? ', lofted' : this.way !== 'full' ? ', full' : ''}`;
    $('shots').querySelector('.best span')!.textContent = best ? `${bold ? 'Safe' : 'Best'}: ${say(best)}` : 'Watch the ball'; if (bold) $('shots').querySelector('.bold span')!.textContent = `Bold: ${say(bold)}`;
  }

  /** Arrow keys: pick a side; the same arrow again moves along the row. */
  arrow(d: Direction) { if (this.dir === d) this.cursor = (this.cursor + 1) % SHOTS_BY_DIR(d).length; this.setDir(d, this.dir === d ? this.cursor : 0); }
  private setDir(d: Direction | null, cur = 0) { this.dir = d; this.cursor = cur; this.root.querySelectorAll<HTMLElement>('.group').forEach((g) => g.classList.toggle('on', g.dataset.dir === d)); const list = d ? SHOTS_BY_DIR(d) : []; this.root.querySelectorAll<HTMLElement>('.shot').forEach((e) => e.classList.toggle('cur', !!d && e.dataset.shot === list[cur])); this.zone(list); }
  /** Number keys pick within the chosen side (straight if none has been chosen yet). */
  byNumber(n: number): ShotId | null { return SHOTS_BY_DIR(this.dir ?? 'straight')[n - 1] ?? null; }
  get highlighted(): ShotId | null { return this.dir ? SHOTS_BY_DIR(this.dir)[this.cursor] : null; }

  openRun(m: Match, options: RunAnalysis[]) {
    const h = m.chased!, f = this.field!.spots[h.fielder], p = ALL_PLAYERS[f.playerId], arm = p.field.arm > 0.82 ? 'strong arm' : p.field.arm < 0.68 ? 'weak arm' : 'decent arm';
    this.drawRadar([], h.fielder, h.at); $('run').classList.add('on'); this.root.classList.add('running');
    $('run').querySelector('p')!.innerHTML = `<b>${surname(p.id)}</b>${h.fielder < 2 ? `, the ${f.label.toLowerCase()}` : ` at ${f.label.toLowerCase()}`}, ${Math.round(Math.hypot(h.at.x, h.at.z))} m out, ${arm}${h.path.hang < 1.2 ? '' : m.freeHit || m.delivery.noBall ? '. In the air, but a catch does not count' : '. In the air'}`;
    $('run').querySelector('.opts')!.innerHTML = (options[3] ? [0, 1, 2, 3, 4] : [0, 1, 2, 3]).map((n) => { const o = options[n - 1], ok = n === 0 || !!o, r = o ? Math.round(o.risk * 100) : 0, c = r < 12 ? 'var(--green)' : r < 40 ? 'var(--gold)' : '#ff7a85'; const nb = m.delivery.noBall ? 1 : 0, face = n + nb >= m.runsNeeded && n + nb > 0 ? 'Wins the match' : m.ballsLeft === 1 && !nb ? '' : `${surname(m.player(m.facesNext(n)).id)}<i> faces next</i>`; return `<button class="opt" data-run="${n}" ${ok ? '' : 'disabled'} style="--c:${n ? c : 'var(--dim)'}"><strong>${n === 0 ? 'Stay' : n === 1 ? '1 run' : `${n} runs`}<kbd>${n}</kbd></strong><span>${n === 0 ? 'No risk' : ok ? r < 1 ? 'Safe' : `${r}%<i> run-out</i> risk` : 'Not on'}</span><small>${ok ? face : ''}</small></button>`; }).join('');
  }
  /** A throw has run past the stumps: one more, or stay. */
  openMore(m: Match, w: Overthrow, n: number) {
    const s = this.field!.spots[w.by], r = Math.round(w.risk * 100), c = r < 12 ? 'var(--green)' : r < 40 ? 'var(--gold)' : '#ff7a85'; $('run').classList.add('on'); this.root.classList.add('running');
    $('run').querySelector('p')!.innerHTML = `<b>Overthrow!</b> ${surname(s.playerId)} is after it`; const who = (k: number) => (k + (m.delivery.noBall ? 1 : 0) >= m.runsNeeded ? 'Wins the match' : m.ballsLeft === 1 && !m.delivery.noBall ? '' : `${surname(m.player(m.facesNext(k)).id)}<i> faces next</i>`);
    $('run').classList.add('two'); $('run').querySelector('.opts')!.innerHTML = `<button class="opt" data-run="0" style="--c:var(--dim)"><strong>Stay<kbd>0</kbd></strong><span>No risk</span><small>${who(n)}</small></button><button class="opt" data-run="1" style="--c:${c}"><strong>1 more<kbd>1</kbd></strong><span>${r < 1 ? 'Safe' : `${r}%<i> run-out</i> risk`}</span><small>${who(n + 1)}</small></button>`;
  }
  closeRun() { $('run').classList.remove('on', 'two'); this.root.classList.remove('running'); this.drawRadar(); }

  /** The buttons for changing the call mid-run. Only rebuilt when the choices change, so a tap is never lost. */
  /** While they run, the field map makes way for a live picture of the batters. */
  /** Given out: what the batters think, and the choice. Null takes it down. */
  openReview(m: Match | null) {
    const e = $('review'); e.classList.toggle('on', !!m); if (!m) return; const a = m.appeal!, who = surname(m.player(a.how === 'lbw' ? m.nonStriker : m.striker).id), n = m.reviews.batting;
    e.querySelector('p')!.innerHTML = `<b>Given out, ${a.how}.</b> ${who}: “${a.how === 'lbw' ? (a.says === 'out' ? 'That looked out to me' : 'I would review that') : a.says === 'out' ? 'I think I hit it' : 'I did not touch it'}.”`; e.querySelector('.yes span')!.textContent = `${n} left`;
  }
  /** The third umpire's findings, one line at a time, then the verdict. Null takes them down. */
  third(a: Appeal | null, lines = 0) {
    const e = $('drs'); e.classList.toggle('on', !!a); if (!a) { e.innerHTML = ''; return 0; }
    const bad = (z: Zone) => (z === 'umpire’s call' ? 'call' : z === 'in line' || z === 'hitting' || z === 'outside off' || z === 'full' ? 'out' : 'not'), up = (z: string) => z[0].toUpperCase() + z.slice(1);
    const rows: [string, string, string][] = a.how === 'lbw' ? [['Bat', 'No edge', 'out'], ['Pitched', a.pitch === 'full' ? 'Did not pitch' : up(a.pitch), bad(a.pitch)], ['Hit the pad', up(a.impact), a.impact === 'outside off' ? 'not' : bad(a.impact)], ['Stumps', up(a.wickets), bad(a.wickets)]] : [['Snicko', a.edge ? 'There is a spike' : 'Nothing there', a.edge ? 'out' : 'not']];
    // Once one of them saves the batter the rest do not matter.
    const stop = rows.findIndex((r) => r[2] === 'not'), all = stop < 0 ? rows : rows.slice(0, stop + 1), done = lines > all.length;
    e.innerHTML = `${a.how === 'lbw' ? '' : `<svg class="${lines === 1 ? 'run' : ''}" viewBox="0 0 240 44" aria-hidden="true"><polyline points="${trace(lines && a.edge ? 1 : 0)}"/></svg>`}${all.slice(0, lines).map(([k, v, c]) => `<div class="${c}"><span>${k}</span><b>${v}</b></div>`).join('')}${done ? `<strong class="${a.out ? 'out' : 'not'}">${a.out ? 'Out' : 'Not out'}</strong>` : ''}`;
    return all.length;
  }
  /** The sound of bat on ball, drawn as it happens and gone again after four seconds, or when the next ball is bowled. */
  private snickOff = 0; snick(k: number) {
    const e = $('snick'); clearTimeout(this.snickOff); e.innerHTML = `<svg viewBox="0 0 240 44"><polyline points="${trace(k)}"/></svg>`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); e.dataset.k = k.toFixed(2); this.snickOff = window.setTimeout(() => this.unsnick(), 4000);
  }
  unsnick() { clearTimeout(this.snickOff); $('snick').classList.remove('on'); }
  private runOn = false; running(on: boolean) { if (on === this.runOn) return; this.runOn = on; document.body.classList.toggle('pip', on); }
  runBox() { const r = $('pip').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }
  /** A word of help, put just above whatever it is about. Nothing given takes it down. */
  tip(t = '') { const e = $('tip'); if (e.textContent !== t) e.textContent = t; this.root.classList.toggle('tipped', !!t); if (t) this.seat(); }
  private seat() { const e = $('tip'), p = ['shots', 'run', 'recall'].map((i) => $(i)).find((x) => x.offsetParent !== null && x.childElementCount && (x.id !== 'shots' || x.classList.contains('on'))); if (p) e.style.setProperty('--at', `${Math.round(innerHeight - p.getBoundingClientRect().top + 8)}px`); }
  /** The batter's strong shots are marked, and one of them is worth playing. */
  get goldShown() { return !!this.root.querySelector('.shot.strong:not(.doomed)'); }
  private recallKey = '';
  /** `on` is the call as it stands, shown beside the ways out of it. */
  recall(o: { runs: number; label: string; risk: number }[] | null, on: { runs: number; risk: number } | null = null) {
    const key = o ? o.map((x) => x.label + x.runs).join() + on?.runs : '', e = $('recall'); if (key !== this.recallKey) { this.recallKey = key; e.innerHTML = o ? o.map((x) => `<button data-run="${x.runs}"><strong>${x.label}<kbd>${x.runs}</kbd></strong><span></span></button>`).join('') + (on ? `<div><strong>Going for ${on.runs}</strong><span></span></div>` : '') : ''; }
    if (o) (on ? [...o, on] : o).forEach((x, i) => { const r = Math.round(x.risk * 100), s = e.children[i].querySelector('span')!, t = r < 1 ? 'Safe' : `${r}% risk`; if (s.textContent !== t) { s.textContent = t; (e.children[i] as HTMLElement).style.setProperty('--c', r < 12 ? 'var(--green)' : r < 40 ? 'var(--gold)' : '#ff7a85'); } });
  }

  /** `missed` is a ball played with a shot that wanted another length: the strip shows which. */
  talk(line: string, why = '', missed: BallRecord | null = null) { $('talk').hidden = !line && !why; $('talk').querySelector('.far')!.innerHTML = missed ? strip(missed.delivery, missed.shot) : ''; $('talk').querySelector('.why')!.textContent = why; $('talk').querySelector('.line')!.textContent = line; }
  flash(big: string, small = '', col = 'var(--cream)', low = big === 'Wicket', high = false) { const f = $('flash'); f.innerHTML = `${big}${small ? `<small>${small}</small>` : ''}`; f.style.color = col; f.classList.toggle('low', low); f.classList.toggle('lift', high); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  unflash() { $('flash').classList.remove('on'); }
  /** Without advice before the shot there is no Best button and nothing is lit. */
  advise(on: boolean) { $('shots').classList.toggle('noadvice', !on); }
  replay(on: boolean, what = 'Replay') { $('replay').classList.toggle('on', on); $('replay').childNodes[1].textContent = what; document.body.classList.toggle('replaying', on); if (on) $('flash').classList.remove('on'); }
  private markKey = '';
  /** The shot stopped at contact: a ring on each thing worth a look, its words beside it. Null plays on. */
  marks(list: { ok: boolean; text: string; x: number; y: number }[] | null) {
    const key = list ? `on${list.map((m) => m.text).join()}` : '', e = $('marks'); if (key !== this.markKey) { this.markKey = key; document.body.classList.toggle('stilled', !!list); e.innerHTML = (list ?? []).map((m) => `<i class="${m.ok ? 'ok' : 'no'}"></i><span class="${m.ok ? 'ok' : 'no'}">${m.text}</span>`).join(''); $('replay').querySelector('b')!.textContent = list ? 'Play on' : 'Skip'; }
    // Words go to whichever side has room, and never on top of each other.
    let low = -1; (list ?? []).map((m, i) => ({ m, i })).sort((a, b) => a.m.y - b.m.y).forEach(({ m, i }) => { const dot = e.children[i * 2] as HTMLElement, t = e.children[i * 2 + 1] as HTMLElement, x = m.x * innerWidth, y = m.y * innerHeight, w = t.offsetWidth; let ty = Math.max(low, y - t.offsetHeight / 2); dot.style.transform = `translate(${x}px,${y}px)`; const tx = x + 16 + w < innerWidth - 6 ? x + 16 : Math.max(6, x - 16 - w); if (tx < x + 12 && tx + w > x - 12) ty += t.offsetHeight / 2 + 14; /* No room either side: under it. */ low = ty + t.offsetHeight + 6; t.style.transform = `translate(${tx}px,${ty}px)`; });
  }
  /** The Bowl button, with Watch again beside it once there is a ball to watch. */
  skip(on: boolean, again = false) { $('skip').classList.toggle('on', on); $('skip').querySelector<HTMLElement>('[data-act=again]')!.hidden = !again; }

  tags(f: FieldSetting | null, project: ((v: { x: number; z: number }) => { x: number; y: number; ok: boolean }) | null) {
    const t = document.getElementById('tags')!; if (!f || !project) { if (t.childElementCount) t.innerHTML = ''; return; }
    if (t.childElementCount !== f.spots.length) t.innerHTML = f.spots.map((s) => `<span class="${s.deep ? 'deep' : ''}">${s.label}</span>`).join('');
    const solid = ['left', 'radar', 'tools', 'skip', 'board'].map((id) => $(id).getBoundingClientRect()), W = innerWidth, H = innerHeight, used: { x: number; y: number; w: number }[] = []; f.spots.forEach((s, i) => { const p = project(s), e = t.children[i] as HTMLElement; e.style.display = p.ok ? '' : 'none'; const w = e.offsetWidth / 2, x = Math.min(W - w * 2 - 4, Math.max(4, p.x * W - w)); let y = p.y * H - 20; for (const u of used) if (x < u.x + u.w + 3 && u.x < x + w * 2 + 3 && Math.abs(u.y - y) < 23) y = u.y - 24; used.push({ x, y, w: w * 2 }); e.style.visibility = solid.some((q) => q.height && x < q.right && x + w * 2 > q.left && y < q.bottom && y + 22 > q.top) ? 'hidden' : ''; e.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`; });
  }
}
