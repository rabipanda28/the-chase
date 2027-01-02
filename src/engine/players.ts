import type { Bowling, Player, ShotId, Squad } from './types';

type P = [name: string, alias: string, number: number, role: Player['role'], bat: [number, number, number, number, number], strong: ShotId[], weak: ShotId[], field: [number, number], head: string, height: number, build: number, story: string, bowl?: Bowling];
const mk = (prefix: string) => (p: P, i: number): Player => ({
  id: `${prefix}${i + 1}`, name: p[0], alias: p[1], number: p[2], role: p[3],
  bat: { pace: p[4][0], spin: p[4][1], power: p[4][2], composure: p[4][3], speed: p[4][4], strong: p[5], weak: p[6] },
  field: { catching: p[7][0], arm: p[7][1] },
  look: { head: p[8], height: p[9], build: p[10], sleeves: i % 3 === 1 ? 'long' : 'short' },
  story: p[11], bowl: p[12],
});
const pace = (style: string, kph: number, skill: number, control: number, types: Bowling['types'], action?: Bowling['action']): Bowling => ({ kind: 'pace', style, kph, skill, control, types, ...(action ? { action } : {}) });
const spin = (style: string, kph: number, skill: number, control: number, types: Bowling['types']): Bowling => ({ kind: 'spin', style, kph, skill, control, types });

/** The batting side. bat = [v pace, v spin, power, composure, speed m/s]. Speed has nothing to do with batting order. */
export const HALCYON: Squad = {
  name: 'Halcyon Lights', short: 'HAL',
  colours: { shirt: '#123a6b', trim: '#e0a93b', trousers: '#102f58', accent: '#f2ede0' },
  players: ([
    ['Teo Marlowick', 'Lodestar', 11, 'batter', [0.8, 0.76, 0.66, 0.8, 6.5], ['coverDrive', 'flick'], ['slogSweep'], [0.8, 0.7], 'Male_Adult_08', 1.0, 0.98, 'A lighthouse keeper’s child who has never once lost their bearings.'],
    ['Ravi Sundercairn', 'Emberline', 4, 'batter', [0.82, 0.78, 0.74, 0.7, 6.9], ['squareCut', 'pull', 'backFootDrive'], ['sweep'], [0.85, 0.8], 'Male_Adult_17', 0.98, 1.0, 'Walked out of a forge fire at nine and has run warm ever since.'],
    ['Joss Everwend', 'Slipstream', 21, 'batter', [0.88, 0.84, 0.84, 0.88, 7.0], ['coverDrive', 'pull', 'straightDrive'], ['reverseSweep'], [0.85, 0.75], 'Male_Adult_20', 1.02, 1.0, 'Raced freight trains for bets, and won often enough to pay for a bat.'],
    ['Kofi Adwentide', 'Tidebreaker', 7, 'batter', [0.88, 0.86, 0.9, 0.86, 6.7], ['slogSweep', 'straightDrive', 'pull'], ['lateCut'], [0.8, 0.85], 'Male_Adult_12', 1.04, 1.05, 'Once held a sea wall shut through a winter storm.'],
    ['Lucan Thornquill', 'Quietus', 18, 'batter', [0.86, 0.9, 0.82, 0.94, 6.6], ['sweep', 'ramp', 'flick'], ['hook'], [0.9, 0.7], 'Male_Adult_02', 0.99, 0.97, 'Can silence a room by walking in. Prefers to do it with a bat.'],
    ['Matteo Brightwater', 'Meridian', 33, 'allrounder', [0.84, 0.87, 0.88, 0.8, 7.1], ['reverseSweep', 'pull', 'coverDrive'], ['squareCut'], [0.8, 0.8], 'Male_Adult_10', 1.01, 1.02, 'Born at exactly noon, and at his best under the hottest light.'],
    ['Sefton Oakhallow', 'Bulwark', 45, 'keeper', [0.74, 0.72, 0.78, 0.76, 6.4], ['pull', 'hook'], ['reverseSweep'], [0.92, 0.6], 'Male_Adult_06', 0.97, 1.04, 'Stopped a runaway tram with both hands and apologised to the driver.'],
    ['Dario Fellgate', 'Ironmoss', 8, 'allrounder', [0.54, 0.5, 0.7, 0.62, 6.5], ['straightDrive', 'slogSweep'], ['lateCut', 'ramp'], [0.75, 0.85], 'Sports_Male_04', 1.03, 1.06, 'Grew up on a mountain so steep that every shot was a lofted one.'],
    ['Isak Wrenfield', 'Skylark', 14, 'bowler', [0.46, 0.48, 0.62, 0.55, 7.3], ['pull', 'flick'], ['coverDrive'], [0.8, 0.85], 'Male_Adult_16', 1.05, 0.95, 'The fastest thing in the valley, on foot or otherwise.'],
    ['Zane Orrisdale', 'Coldharbour', 27, 'bowler', [0.4, 0.34, 0.66, 0.48, 6.9], ['slogSweep'], ['squareCut', 'sweep'], [0.7, 0.9], 'Male_Adult_04', 1.06, 1.05, 'Breathes frost in midsummer. The bat still gets very warm.'],
    ['Emeric Vale', 'Ninth Bell', 99, 'bowler', [0.29, 0.31, 0.5, 0.6, 6.2], ['forwardDefence'], ['hook', 'coverDrive'], [0.65, 0.7], 'Medical_Male_01', 1.02, 0.98, 'Hears every ball a heartbeat before it is bowled. Hitting it is another matter.'],
  ] as P[]).map(mk('h')),
};

/** The bowling side. */
export const UMBRAL: Squad = {
  name: 'Umbral Reach', short: 'UMB',
  colours: { shirt: '#7c1424', trim: '#d6d0c4', trousers: '#5e0f1c', accent: '#1c1518' },
  players: ([
    ['Corvin Ashlock', 'Duskfall', 1, 'batter', [0.82, 0.76, 0.76, 0.8, 6.8], ['pull'], [], [0.85, 0.75], 'Male_Adult_11', 1.0, 1.0, 'Captain. Plays chess with the lights off, and wins.'],
    ['Idris Palegrave', 'Saltglass', 10, 'batter', [0.8, 0.8, 0.7, 0.75, 6.6], ['flick'], [], [0.82, 0.7], 'Police_Male_01', 0.99, 1.0, 'Can see through smoke, rain, and most batters’ plans.'],
    ['Henrik Stormoway', 'Longwick', 23, 'batter', [0.84, 0.74, 0.86, 0.7, 6.5], ['hook'], [], [0.78, 0.85], 'Sports_Male_02', 1.04, 1.03, 'Burned a candle for three years straight to win an argument.'],
    ['Paolo Greaves', 'Undertow', 6, 'keeper', [0.78, 0.8, 0.72, 0.8, 6.7], ['sweep'], [], [0.95, 0.6], 'Male_Adult_09', 0.97, 0.98, 'Nothing gets past. Ask the river that tried.'],
    ['Bram Locksteady', 'Mainspring', 16, 'batter', [0.76, 0.76, 0.74, 0.7, 7.0], ['pull'], [], [0.88, 0.9], 'Male_Adult_14', 1.0, 1.02, 'Wound himself up in 2011 and has not needed to stop.'],
    ['Tariq Hollowmere', 'Eventide', 77, 'allrounder', [0.7, 0.72, 0.8, 0.65, 6.6], ['slogSweep'], [], [0.8, 0.8], 'Male_Adult_17', 1.02, 1.0, 'Arrives with the shadows and leaves with the points.',
      spin('Right-arm off spin', 88, 0.72, 0.74, { stockSpin: 34, armBall: 18, flighted: 18, quicker: 22, variation: 8 })],
    ['Osric Fenn', 'Marchlight', 12, 'allrounder', [0.62, 0.6, 0.74, 0.6, 6.8], ['straightDrive'], [], [0.78, 0.85], 'Male_Adult_08', 1.03, 1.03, 'Led forty people out of a bog with one lantern and bad jokes.',
      pace('Right-arm fast-medium', 131, 0.66, 0.66, { goodLength: 34, fullBall: 14, yorker: 12, wideYorker: 6, bouncer: 10, slowerBall: 14, cutter: 10 })],
    ['Nikolai Sable', 'Gravewind', 9, 'bowler', [0.4, 0.42, 0.5, 0.5, 7.2], [], [], [0.75, 0.95], 'Police_Male_05', 1.06, 1.0, 'The temperature drops when the run-up starts.',
      pace('Right-arm fast', 146, 0.88, 0.78, { goodLength: 26, fullBall: 8, yorker: 26, wideYorker: 10, bouncer: 16, slowerBall: 12, cutter: 2 }, 'sling')],
    ['Ansel Quickthorn', 'Bramble', 19, 'bowler', [0.36, 0.4, 0.4, 0.5, 6.4], [], [], [0.72, 0.65], 'Male_Adult_20', 0.98, 0.98, 'Every ball has a hook in it somewhere.',
      spin('Right-arm leg spin', 82, 0.78, 0.66, { stockSpin: 38, variation: 22, flighted: 22, quicker: 18 })],
    ['Malachi Drumgoole', 'Thunderhead', 34, 'bowler', [0.3, 0.3, 0.55, 0.45, 6.5], [], [], [0.7, 0.9], 'Construction_Male_03', 1.07, 1.08, 'Practises in the hills. Locals have stopped reporting the noise.',
      pace('Right-arm fast', 141, 0.8, 0.68, { goodLength: 30, fullBall: 10, yorker: 16, wideYorker: 6, bouncer: 22, slowerBall: 10, cutter: 6 })],
    ['Caspian Reedholm', 'Slow Dawn', 55, 'bowler', [0.28, 0.32, 0.35, 0.55, 6.9], [], [], [0.8, 0.75], 'Sports_Male_03', 1.01, 0.97, 'Has a slower ball so slow it once arrived the next morning.',
      pace('Right-arm medium-fast', 134, 0.76, 0.8, { goodLength: 20, fullBall: 8, yorker: 18, wideYorker: 14, bouncer: 6, slowerBall: 22, cutter: 12 }, 'skid')],
  ] as P[]).map(mk('u')),
};

export const ALL_PLAYERS: Record<string, Player> = Object.fromEntries([...HALCYON.players, ...UMBRAL.players].map((p) => [p.id, p]));
