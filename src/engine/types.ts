export type Difficulty = 'easy' | 'medium' | 'hard';
export type Kind = 'pace' | 'spin';

export type ShotId =
  | 'forwardDefence' | 'backFootDefence' | 'straightDrive' | 'offDrive' | 'coverDrive' | 'onDrive' | 'backFootDrive'
  | 'squareCut' | 'lateCut' | 'pull' | 'hook' | 'flick' | 'sweep' | 'reverseSweep'
  | 'slogSweep' | 'ramp' | 'leave';

export type Length = 'yorker' | 'fullToss' | 'full' | 'good' | 'back' | 'short';
/** How high it reaches the batter. Matches begun before this mattered do not have it. */
export type Reach = 'low' | 'waist' | 'chest' | 'head';
export type Line = 'wideOff' | 'outsideOff' | 'offStump' | 'middle' | 'legStump' | 'downLeg';

export type DeliveryType =
  | 'goodLength' | 'fullBall' | 'yorker' | 'wideYorker' | 'bouncer' | 'slowerBall' | 'cutter'
  | 'stockSpin' | 'variation' | 'flighted' | 'quicker' | 'armBall';

export interface Player {
  id: string;
  name: string;
  /** Heroic alias: flavour only. */
  alias: string;
  story: string;
  number: number;
  role: 'batter' | 'keeper' | 'allrounder' | 'bowler';
  bat: {
    pace: number; spin: number; power: number; composure: number;
    /** Sprinting speed between the wickets, m/s. Independent of batting ability. */
    speed: number;
    strong: ShotId[]; weak: ShotId[];
  };
  field: { catching: number; arm: number };
  bowl?: Bowling;
  look: { head: string; sleeves: 'short' | 'long'; height: number; build: number };
  /** Open slot for future superpowers. Nothing in the engine reads it. */
  powers?: Record<string, unknown>;
}

export interface Bowling {
  /** Low and slingy, or halfway to it. High when not given. Only for the eye: the ball does the same. */
  action?: 'sling' | 'skid';
  kind: Kind;
  style: string;
  kph: number;
  skill: number;
  control: number;
  types: Partial<Record<DeliveryType, number>>;
}

export interface Squad { name: string; short: string; colours: { shirt: string; trim: string; trousers: string; accent: string }; players: Player[] }

export interface Delivery {
  kind: Kind;
  type: DeliveryType;
  label: string;
  line: Line;
  length: Length;
  /** Lateral position at the stumps in metres. Positive is the off side. */
  x: number;
  /** Lateral movement after pitching. */
  move: number;
  /** Pitching distance from the striker's stumps in metres. */
  pitchM: number;
  height: number;
  reach?: Reach;
  kph: number;
  hitsStumps: boolean;
  wide: boolean;
  noBall: boolean;
  missedPlan: boolean;
}

export type Tier = 'sensible' | 'risky' | 'wrong';
export type Contact = 'middled' | 'good' | 'mistimed' | 'edge' | 'miss' | 'none';
export type HowOut = 'bowled' | 'caught' | 'caught behind' | 'lbw' | 'stumped' | 'run out';

export interface Vec2 { x: number; z: number }

export interface FieldSpot extends Vec2 {
  slot: string;
  label: string;
  playerId: string;
  deep: boolean;
}

export type FieldMode = 'spread' | 'attack' | 'squeeze' | 'defend';
export interface FieldSetting { mode: FieldMode; note: string; spots: FieldSpot[] }

/** A hit is a pure function of these numbers, so the engine and 3D layer always agree. */
export interface HitPath {
  /** Degrees from straight down the ground. Positive is the off side. */
  angle: number;
  /** Distance to first bounce, 0 for a ground ball. */
  carry: number;
  hang: number;
  apex: number;
  /** Speed along the ground once rolling, m/s. */
  roll: number;
  startHeight: number;
}

export interface HitResult {
  path: HitPath;
  kind: 'four' | 'six' | 'caught' | 'fielded';
  /** Index into field.spots. -1 for a boundary. */
  fielder: number;
  /** Seconds after contact when the ball is gathered, caught or crosses the rope. */
  t: number;
  at: Vec2;
  /** Extra seconds lost to a dropped catch. */
  fumble: number;
  dropped: boolean;
  /** Caught cleanly, but off a free hit or a no-ball. The ball is still live, so they may run. */
  held?: boolean;
  /** A bowled or a thin nick that a free hit cancelled: the ball came off the stumps, or is in the keeper's gloves. */
  off?: 'stumps' | 'keeper';
  /** For a dropped catch: the time of the drop. */
  tDrop: number;
}

export interface RunOption { runs: number; risk: number; time: number; throwTime: number }

export interface Dismissal { how: HowOut; batter: number; fielder: number; text: string }

export type Zone = 'in line' | 'outside leg' | 'outside off' | 'full' | 'hitting' | 'missing leg' | 'missing off' | 'going over' | 'umpire’s call';
/** An lbw or a catch behind that the umpire had to judge. */
export interface Appeal {
  how: 'lbw' | 'caught behind';
  /** What the umpire said first. */
  given: boolean;
  truth: 'out' | 'not out' | 'umpire’s call';
  pitch: Zone; impact: Zone; wickets: Zone; edge: boolean;
  /** What the batter (for a catch) or their partner (for lbw) makes of it. Usually right. */
  says: 'out' | 'not out';
  /** Who asked for a review, if anyone did. */
  by: 'batting' | 'bowling' | null;
  /** How it ended. */
  out: boolean;
}

/** What a shot paid most for: the length or the line for that stroke, going in the air, a change of pace, sheer pace, the same shot too often, a new batter, the rate, or a stroke this batter plays badly. */
export type Cost = 'length' | 'line' | 'loft' | 'slower' | 'pace' | 'repeat' | 'new' | 'rate' | 'weak';
/** A throw that ran past the stumps, after the runs called for were safely made. Times are in seconds from when it went past. */
export interface Overthrow {
  /** The end it was thrown to. */ past: 'striker' | 'bowler';
  /** Who got to it, where and when. */ by: number; at: { x: number; z: number }; t: number;
  /** One more run: its risk, which end it would be lost at, and by whom. */ risk: number; end: 'striker' | 'bowler'; victim: 'striker' | 'nonStriker'; time: number; throwTime: number;
  /** Someone was there so soon that there was no run in it. */ saved: boolean;
  took?: boolean; out?: boolean;
}
export interface BallRecord {
  n: number;
  over: number;
  ballInOver: number;
  striker: number;
  nonStriker: number;
  bowlerId: string;
  delivery: Delivery;
  field: FieldSetting;
  shot: ShotId;
  lofted: boolean;
  /** Punched: a short, checked stroke along the ground. */
  punch?: boolean;
  tier: Tier;
  contact: Contact;
  hit: HitResult | null;
  options: RunOption[];
  /** Runs they ran or hit. Credited to the bat, unless they are byes. */
  batRuns: number;
  overthrow?: Overthrow;
  /** On a poor contact, what took most from its chance, where something clearly did. */
  cost?: Cost;
  /** The runs came off the stumps with no touch of the bat. */
  byes?: boolean;
  extras: number;
  extraType: 'wide' | 'noBall' | null;
  legal: boolean;
  freeHit: boolean;
  /** True when a dismissal was cancelled by a no-ball or a free hit. */
  reprieve: HowOut | null;
  wicket: Dismissal | null;
  appeal: Appeal | null;
  runsAttempted: number;
  /** The batters were called back during this run and returned to where it began. 0 if they were not. */
  sentBack: number;
  /** Which end the throw goes to: the striker's or the bowler's. */
  throwEnd: 'striker' | 'bowler';
  /** Risk of the last run attempted, 0 when there was none. */
  risk: number;
  explain: string;
  symbol: string;
  scoreAfter: { runs: number; wickets: number; balls: number };
  endOfOver: boolean;
  strikerAfter: number;
}

export interface BatterInnings {
  playerId: string;
  runs: number; balls: number; fours: number; sixes: number;
  status: 'batting' | 'out' | 'yet';
  howOut: string;
  /** Runs and balls already on the board when the player took over. */
  startRuns: number; startBalls: number;
}

export interface BowlerFigures { playerId: string; balls: number; runs: number; wickets: number }

export type Result = 'win' | 'loss' | 'tie';
