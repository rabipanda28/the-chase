import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/900-italic.css';
import './ui/style.css';
import { GameAudio, Voice } from './audio/audio';
import type { ShotId } from './engine/types';
import { Game } from './game';
import { loadCharacters } from './render/assets';
import { Director } from './render/director';
import { Stage } from './render/stage';
import { Reports } from './storage/reports';
import { Backup } from './storage/backup';
import { Resume } from './storage/resume';
import { Store } from './storage/store';
import { Hud } from './ui/hud';
import { Screens } from './ui/screens';

const q = new URLSearchParams(location.search), el = (id: string) => document.getElementById(id)!;
const store = Store.open(), reports = Reports.open(), screens = new Screens(el('screen'), store, reports), hud = new Hud(el('hud'));

async function boot() {
  screens.loading(0);
  // Phones and tablets start in low quality until the player chooses otherwise.
  if (store.fresh && matchMedia('(pointer: coarse)').matches) store.data.settings.quality = 'low';
  if (q.get('quality')) store.data.settings.quality = q.get('quality') === 'low' ? 'low' : 'high';
  let stage: Stage;
  try { stage = new Stage(el('view') as HTMLCanvasElement, store.data.settings.quality); } catch (e) { console.error(e); void screens.failed('The 3D graphics could not start here. Close other apps and open the game again, or open the link in Chrome or Safari.', (e as Error).message, false); return; }
  let assets; while (!assets) try { assets = await loadCharacters((p) => screens.loading(p * 0.8)); } catch (e) { console.error(e); await screens.failed('Part of the game did not arrive. Check your connection and try again.', (e as Error).message); screens.loading(0); }
  // The lettering is worth a short wait, for the shirts and boards drawn with it, but never the game itself.
  await Promise.race([Promise.allSettled(['500', '600', '700'].map((w) => document.fonts.load(`${w} 20px "Barlow Condensed"`))), new Promise((r) => setTimeout(r, 4000))]);
  screens.loading(0.85); await new Promise((r) => setTimeout(r, 30));
  let game!: Game; const dir = new Director(stage, assets, () => game.onShow ?? game.match);
  const audio = new GameAudio(); // Sound starts on the first click or key press.
  try { audio.prepare(); } catch { /* no sound in this browser */ }
  game = new Game(stage, dir, hud, screens, store, reports, Resume.open(), audio, new Voice(), { seed: q.has('seed') ? Number(q.get('seed')) : undefined, balls: q.has('balls') ? Number(q.get('balls')) : undefined, auto: q.get('auto') ?? undefined, speed: Math.max(1, Number(q.get('speed') ?? 1) || 1), script: q.get('shots')?.split(',') as ShotId[] | undefined, skipRender: q.has('norender'), recall: Number(q.get('recall')) || undefined });
  if (!q.has('auto')) Backup.open(store, () => { if (screens.current === 'title') game.toTitle(); else if (screens.current === 'career') screens.career(); });
  game.toTitle(); if (location.hash === '#board') screens.board(); let last = performance.now();
  const loop = (now: number) => { const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; game.frame(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  if (q.has('auto') || q.has('debug')) Object.assign(window, { chase: game, director: dir, stage });
  if (q.has('auto')) game.start((q.get('difficulty') as 'easy') ?? 'medium');
}
void boot();
