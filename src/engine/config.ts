import type { Difficulty } from './types';

/**
 * Every tunable number in the game lives here.
 * Re-run `npm run simulate` after changing anything under difficulty, batting, bowling, fielding or running.
 */
export const CONFIG = {
  match: {
    totalOvers: 50,
    chaseOvers: 5,
    maxOversPerBowler: 10,
    maxOutsideCircle: 5,
  },

  difficulty: {
    easy:   { need: [30, 40], wicketsInHand: 4, setEdge: 0.0, tailEdge: -0.9,  bowlerControl: -0.12, fieldSmarts: 0.35 },
    medium: { need: [41, 50], wicketsInHand: 4, setEdge: 0.0, tailEdge: -0.42,  bowlerControl: -0.04, fieldSmarts: 0.7 },
    hard:   { need: [51, 62], wicketsInHand: 3, setEdge: 0.05, tailEdge: -0.05,  bowlerControl: 0.0,   fieldSmarts: 1.0 },
  } as Record<Difficulty, {
    need: [number, number]; wicketsInHand: number;
    /** Added to the contact score of the set batter and of everyone else. The balancing knobs for each level. */
    setEdge: number;
    tailEdge: number;
    bowlerControl: number;
    /** 0 = captain rarely reacts to repeated shots, 1 = always. */
    fieldSmarts: number;
  }>,

  /** Clean contact chance is sigmoid(score), where the score is the sum of these parts. */
  batting: {
    base: 2.15,
    fitWeight: 2.6,
    skillWeight: 4.6,
    bowlerWeight: 1.5,
    strongShot: 0.35,
    weakShot: -0.45,
    setBatterBonus: 1.5,
    riskyPenalty: 0.75,
    /** Extra risky-shot penalty for weak batters: multiplied by (1 - skill). */
    riskySkillPenalty: 1.3,
    loftPenalty: 1.6,
    loftSkillPenalty: 1.2,
    /** Bowlers work out a batter who keeps playing one shot: cost per repeat after the first two in eight balls. */
    repeatPenalty: 0.42,
    repeatMax: 6,
    /** Bowlers start to expect the big hit: cost per lofted shot beyond two in the last six balls. */
    loftRepeatPenalty: 0.24,
    newBatterPenalty: 0.6,
    settleBalls: 6,
    pressureWeight: 0.55,
    pressureRate: 9,
    deceptionPenalty: 0.35,
    /** Cost of a pull or a hook to the very quickest balls. */
    hurryPenalty: 0.7,
    /** A punch is a short, checked stroke: surer contact, and fewer of its mistakes are edges or misses. */
    punchBonus: 1.1, punchFail: 0.6, /** Degrees a punch can be steered to find a gap. */ punchPlace: 24,
    freeHitBonus: 0.3,
    /** Share of clean contacts that are out of the middle. */
    middledShare: 0.45,
    /** How failed contact is split. */
    fail: {
      straightBat: { mistimed: 0.56, edge: 0.25, miss: 0.19 },
      crossBat: { mistimed: 0.5, edge: 0.28, miss: 0.22 },
      defence: { mistimed: 0.8, edge: 0.12, miss: 0.08 },
    },
    /** Edges and misses are multiplied by (tailFailBase - tailFailSkill * skill). */
    tailFailBase: 3.6,
    tailFailSkill: 3.4,
    lbwShare: 0.55,
    missSurvives: 0.12,
    thinEdgeCaught: 0.3,
    slipCatch: 0.6,
    chopOn: 0.22,
    stumping: 0.3,
    /** Horizontal ground speeds in m/s, before power is applied. */
    groundSpeed: { middled: [26, 36], good: [17, 28], mistimed: [6, 14], defence: [1.5, 5] },
    punchSpeed: { middled: [20, 27], good: [12, 17], mistimed: [3, 7] } as Record<'middled' | 'good' | 'mistimed', [number, number]>,
    /** The punch in matches begun before rules 9: slower off the bat, and steered less. */
    softPunch: { place: 14, speed: { middled: [16, 21], good: [9, 13], mistimed: [3, 7] } as Record<'middled' | 'good' | 'mistimed', [number, number]> },
    /** Carry in metres for lofted shots, before power is applied. */
    loftCarry: { middled: [55, 87], good: [34, 58], mistimed: [16, 44] },
    /** Seconds in the air for lofted shots. More hang gives fielders longer to get underneath. */
    loftHang: { middled: [2.7, 3.7], good: [2.0, 3.0], mistimed: [2.2, 4.0] } as Record<'middled' | 'good' | 'mistimed', [number, number]>,
    powerBase: 0.56,
    powerScale: 0.55,
    angleSpread: { middled: 6, good: 10, mistimed: 18 },
  },

  bowling: {
    /** Chance of missing the planned length is (1 - control) * this. */
    missChance: 0.62,
    lineSpread: 0.1,
    wideChance: 0.05,
    noBallChance: 0.013,
    spinWideChance: 0.03,
  },

  /** What each ball does to a bowler's confidence, which runs from -1 to 1, and what that does to their control. */
  confidence: {
    four: -0.3, six: -0.45, wicket: 0.55, runOut: 0.15, dot: 0.07, extra: -0.08,
    /** Share of it left after each further ball they bowl. */
    keep: 0.95,
    /** Taken off control at -1, and added at 1. */
    controlLost: 0.4, controlGained: 0.22,
  },

  /** How often the umpire gets it right, and who asks for a second look. Chances of being given out. */
  umpire: {
    reviews: 1,
    lbw: { out: 0.92, call: 0.6, notOut: 0.5, /** Appeals the bowler half-expects to be turned down. */ doubt: 0.7 },
    behind: { nick: 0.88, missed: 0.23 },
    /** Share of balls just missing the stumps that hit the pad. */
    padShare: 0.85,
    partnerRight: 0.75, batterRight: 0.92,
    captain: { out: 0.7, call: 0.35, notOut: 0.12 },
  },

  fielding: {
    boundary: 69,
    circle: 27.43,
    reaction: 0.35,
    /** The bowler is off balance in the follow-through. */
    bowlerReaction: 0.9,
    keeperReaction: 0.7,
    speed: 6.6,
    accelTime: 0.35,
    reach: 1.0,
    catchReach: 0.9,
    catchHeight: 2.5,
    minCatchTime: 0.3,
    groundFriction: 0.36,
    /** Below this speed the ball is treated as stopped. */
    stopSpeed: 0.6,
    pickup: 0.55,
    release: 0.25,
    throwSpeed: 27,
    gather: 0.2,
    fumbleSeconds: 1.2,
    catchBase: 0.4,
    catchMargin: 0.36,
    catchMin: 0.22,
    catchMax: 0.965,
  },

  running: {
    pitch: 17.68,
    callDelay: 0.55,
    backingUp: 2.0,
    accelTime: 0.45,
    turnTime: 0.5,
    /** Seconds to stop and turn when the batters are sent back. */
    returnTurn: 0.4,
    /** Spread of the run-out risk curve in seconds. */
    riskSpread: 0.2,
    /** Safety margin: positive makes running safer. */
    margin: 0.35,
    /** A run with less risk than this is simply safe: nobody is run out after beating the throw comfortably. */
    safeBelow: 0.05,
    decisionSeconds: 2.6,
    /** If even a single is riskier than this the batters stay put without asking. The curve itself tops out at 0.97. */
    autoStayRisk: 0.95,
    /** A fourth run is offered whenever the third is less risky than this. */
    fourthIfThird: 0.5,
    /** Chance that a throw goes wild, hurried or not. Most of those are then backed up. */
    wild: { hurried: 0.11, easy: 0.02 },
    /** Seconds after a wild throw passes the stumps before the batters go again. */
    wildCall: 0.6,
    /** Seconds after contact before which a catch or a boundary is over too soon to call a run. */
    doubtFrom: 1.4,
  },

  presentation: {
    fieldShowSeconds: 2.4,
    releaseSlow: 0.0,
    betweenBalls: 1.7,
    replaySpeed: 0.35,
    runDecisionSlow: 0.12,
    runPromptAt: 0.75,
    /** Pixels drawn per CSS pixel at most, and the fewest a slow device may drop to. Below about 1.2 a phone looks blurry. */
    maxPixelRatio: { high: 2.5, low: 2 }, minPixelRatio: 1.25,
    crowd: { high: 26000, low: 17000 },
    shadowMap: { high: 2048, low: 1024 },
  },

  storageKey: 'the-chase/v1',
};
export type Config = typeof CONFIG;
