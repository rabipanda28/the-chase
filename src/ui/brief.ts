import { ALL_PLAYERS } from '../engine/players';
import { costWords } from '../engine/fault';
import { classify, SHOTS } from '../engine/shots';
import type { BallRecord, FieldSetting } from '../engine/types';

const surname = (id: string) => ALL_PLAYERS[id].name.split(' ').slice(1).join(' ');

/** What the captain is up to, in five words or fewer. */
export function plan(f: FieldSetting): string {
  const shot = / moves to .* for the (.+)\.$/.exec(f.note)?.[1]; if (shot) return `Guarding the ${shot}`;
  return { spread: 'Offering the single', attack: 'Everyone up for the wicket', squeeze: 'Saving the single', defend: 'Protecting the rope' }[f.mode];
}

/** Who has moved since the last ball, and from where: each new place is matched with the nearest one left empty. The bowler and keeper do not count. */
export function moves(was: FieldSetting | null, now: FieldSetting): { i: number; x: number; z: number }[] {
  if (!was) return []; const same = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z) < 4;
  const left = was.spots.slice(2).filter((a) => !now.spots.slice(2).some((b) => same(a, b))), out: { i: number; x: number; z: number }[] = [];
  now.spots.forEach((s, i) => {
    if (i < 2 || was.spots.slice(2).some((a) => same(a, s)) || !left.length) return;
    left.sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z)); const a = left.shift()!; out.push({ i, x: a.x, z: a.z });
  });
  return out;
}

/** The reason for a ball without any blame for the choice of shot. */
function unblamed(r: BallRecord): string {
  const why = classify(r.shot, r.delivery).why; let e = r.explain.replace(/^Risky in the air/, 'Bad luck');
  if (r.tier === 'risky' && e.startsWith(why)) { const rest = e.slice(why.length).replace(/^[,.]\s*/, ''); e = r.wicket ? `Bad luck${rest ? `, ${rest}` : ''}` : `Good match: ${SHOTS[r.shot].name.toLowerCase()}${rest ? `, ${rest}` : ''}`; } return e;
}

/** The second line after a ball. The full reason stays in the record; on screen it is there only when it tells the player something the picture did not. */
export function brief(r: BallRecord, line = '', marked = false): string {
  const s = told(r, line, marked), w = r.appeal?.by || r.wicket?.how === 'run out' || /umpire/i.test(r.explain) ? '' : costWords(r.cost, r.shot, r.delivery);
  if (!w) return s; const W = w[0].toUpperCase() + w.slice(1); if (!s) return W;
  // It belongs to the shot, so it goes before anything about the fielders or the running, or it would read as being about them.
  const end = s.search(/\.(?= )/), shot = end < 0 ? s : s.slice(0, end), rest = end < 0 ? '' : s.slice(end);
  return /drop|^(Lucky|Overthrow|Wild|Saved|Sent)/i.test(shot) ? `${W}. ${s}` : `${shot}. ${W}${rest}`;
}
function told(r: BallRecord, /** What the commentary has just said, so nothing is said twice. */ line = '', /** The game itself had marked this shot, so it has no business finding fault with it. */ marked = false): string {
  if (marked) { const e = unblamed(r); if (e !== r.explain) return told({ ...r, explain: e }, line); }
  const good = /^Good (match|leave)/.test(r.explain), rest = r.explain.replace(/^Good (match|leave): [^,.]*(, )?/, '').replace(/^\. /, ''), up = (s: string) => s && s[0].toUpperCase() + s.slice(1);
  if (r.wicket || r.appeal?.by || !good) return up(r.explain.replace(/^Good match: [^,.]*[,.] ?/, ''));
  // More than the shot went into it: a run-out risk that came off, a ball saved by a free hit, an umpire's mistake.
  const extra = /(Lucky: .*|Sent back .*|Saved by .*|Overthrow.*|Wild throw.*|The umpire got it wrong.*)$/.exec(rest)?.[1]; if (extra) return extra;
  if (/fair bouncer/.test(r.explain)) return r.explain;
  if (!r.batRuns && !r.extras && r.hit?.kind === 'fielded' && !r.hit.dropped && SHOTS[r.shot].bat !== 'defence' && (r.options[0]?.risk ?? 1) > 0.5 && (r.contact === 'middled' || r.contact === 'good')) { const s = r.field.spots[r.hit.fielder]; return line.includes(surname(s.playerId)) && /straight|middled/i.test(line) ? '' : `Well hit, but straight to ${surname(s.playerId)} at ${s.label.toLowerCase()}`.replace(/ at (bowler|keeper)$/, ', the $1'); }
  return r.hit?.dropped ? 'Dropped' : '';
}
