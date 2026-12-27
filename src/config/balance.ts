/** Every tunable number in the game lives here. Distances are px, times are seconds. */

import type { Cue } from '../lore/lore';

export const SIM = {
  /** Longest slice simulated at once. Frames are split into equal slices no longer than this. */
  maxStep: 1 / 120,
  /** Longest frame simulated, so returning to a stalled tab does not fast-forward the game. */
  maxFrame: 0.1,
} as const;

export const ARENA = {
  width: 2400,
  height: 1600,
  /** Every open spot must be within this distance of a surface. */
  maxSurfaceDistance: 220,
  /** Narrowest lane allowed between two surfaces. */
  minLane: 100,
  spawn: { x: 1200, y: 960 },
} as const;

export type ArenaId = 'yard' | 'ship' | 'snow';
/** The order arenas are visited in. After the last, it starts again. */
export const ARENA_ORDER: readonly ArenaId[] = ['yard', 'ship', 'snow'];

export const TRAVEL = {
  /** Waves fought in each arena before moving on. */
  wavesPerArena: 10,
  /** A longer pause before leaving, to collect the chest. */
  breakTime: 6,
  /** Chests left behind come along, and land this far from the player. */
  chestDistance: 95,
} as const;

export type PropKind =
  | 'column' | 'bell' | 'tomb' | 'wall'
  | 'mainmast' | 'mast' | 'barrel' | 'crate' | 'cargo' | 'cannon' | 'longboat'
  | 'tree' | 'pine' | 'igloo' | 'present' | 'candy' | 'ice' | 'snowman' | 'sleigh';

/** Size and corner radius of everything bullets bounce off. The drawing matches these exactly. */
export const PROPS: Record<PropKind, { readonly w: number; readonly h: number; readonly round: number }> = {
  column: { w: 64, h: 64, round: 32 },
  bell: { w: 96, h: 96, round: 48 },
  tomb: { w: 96, h: 96, round: 10 },
  wall: { w: 200, h: 40, round: 8 },
  mainmast: { w: 120, h: 120, round: 60 },
  mast: { w: 96, h: 96, round: 48 },
  barrel: { w: 64, h: 64, round: 32 },
  crate: { w: 92, h: 92, round: 5 },
  cargo: { w: 190, h: 56, round: 8 },
  cannon: { w: 110, h: 58, round: 20 },
  longboat: { w: 220, h: 80, round: 40 },
  tree: { w: 130, h: 130, round: 65 },
  pine: { w: 76, h: 76, round: 38 },
  igloo: { w: 136, h: 136, round: 68 },
  present: { w: 74, h: 74, round: 8 },
  candy: { w: 200, h: 34, round: 17 },
  ice: { w: 190, h: 48, round: 14 },
  snowman: { w: 64, h: 64, round: 32 },
  sleigh: { w: 170, h: 84, round: 32 },
};

export const BULLET = {
  /** Bounces a bullet survives. The contact after the last one removes it. Never upgraded. */
  maxBounces: 1,
  /** Damage kept after the bounce. */
  bounceDamageFactor: 0.5,
  /** Life after firing, bounced or not. Never upgraded. */
  lifetime: 1,
  /** Gap left between a bullet and a surface it has just hit. */
  surfaceGap: 0.01,
} as const;

/** normal keeps every fixed bullet rule. chaos is a separate, optional mode. */
export type Mode = 'normal' | 'chaos';

/** Everything that differs between the modes. */
export interface ModeRules {
  /** Bullet rules. Damage halves at the first bounce only, in every mode. */
  readonly maxBounces: number;
  readonly lifetime: number;
  /** Copies of every shot, fanned this many radians apart. Zombie shots fan out the same way. */
  readonly shots: number;
  readonly enemyShots: number;
  readonly fan: number;
  /** Times as many enemies per wave, and the most alive at once. */
  readonly enemies: number;
  readonly maxLive: number;
  readonly miniEvery: number;
  readonly majorEvery: number;
  readonly chests: number;
  /** Luck at the start and gained with every level. */
  readonly luck: number;
  readonly luckPerLevel: number;
  /** Extra Observation charges. */
  readonly dodges: number;
  /** Share of the usual damage from the player's own bullets. */
  readonly ownDamage: number;
  /** All points are multiplied by this. */
  readonly score: number;
  readonly comboTime: number;
}

export const MODES: Record<Mode, ModeRules> = {
  normal: {
    maxBounces: BULLET.maxBounces, lifetime: BULLET.lifetime, shots: 1, enemyShots: 1, fan: 0,
    enemies: 1, maxLive: 150, miniEvery: 3, majorEvery: 10, chests: 1,
    luck: 0, luckPerLevel: 0, dodges: 0, ownDamage: 1, score: 1, comboTime: 4,
  },
  chaos: {
    maxBounces: 6, lifetime: 2.5, shots: 3, enemyShots: 3, fan: 0.2,
    enemies: 2.5, maxLive: 250, miniEvery: 2, majorEvery: 5, chests: 2,
    luck: 15, luckPerLevel: 1, dodges: 5, ownDamage: 0.35, score: 2, comboTime: 6,
  },
};

/** Rewards for using ricochets. */
export const BANK = {
  /** Points for every hit by a bounced bullet, times the combo up to comboCap. */
  score: 5,
  comboCap: 10,
  /** Extra XP for a bank-shot kill, as a fraction of the enemy's own. */
  xp: 0.5,
} as const;

export const NEAR_MISS = {
  /** Largest gap between the player and their own bounced bullet, in px. */
  gap: 14,
  score: 5,
  /** Shortest time between two rewards, and the most in one wave, so standing still never pays. */
  wait: 0.5,
  perWave: 10,
} as const;

export const TUTORIAL = {
  /** How often each lesson must be done. */
  goals: { wall: 3, dodge: 2, bank: 1 },
  /** Seconds each lesson stays up at least, so there is time to read it. */
  minTime: 4,
  /** A more forgiving near miss than in a real run. */
  nearMiss: 45,
  /** Health never drops below this share, and comes back at this many points a second. */
  minHealth: 0.3,
  regen: 12,
  ghosts: 3,
  ghostHealth: 8,
  spawnDistance: { min: 260, max: 520 },
  /** Seconds the last message stays before the real run starts. */
  outro: 2.2,
  /** Seconds between pulses on the target. */
  pulse: 0.7,
} as const;

export const PLAYER = {
  radius: 16,
  speed: 220,
  /** Time constant for reaching full speed. Small keeps movement crisp. */
  accelTime: 0.045,
  /** Distance from the player's centre at which bullets appear. */
  muzzle: 24,
  /** Distance between side-by-side barrels. */
  barrelGap: 13,
  startHealth: 100,
  startDefense: 0,
} as const;

/** Defense at which incoming damage is halved. */
export const DEFENSE_HALF = 50;

export const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'] as const;
export type Rarity = (typeof RARITIES)[number];

/** luckGain: k in the Luck formula. level: when weapons of this rarity unlock. */
export const RARITY: Record<Rarity, { readonly luckGain: number; readonly level: number }> = {
  Common: { luckGain: 0, level: 1 },
  Uncommon: { luckGain: 0.5, level: 1 },
  Rare: { luckGain: 1, level: 8 },
  Epic: { luckGain: 1.5, level: 15 },
  Legendary: { luckGain: 2, level: 25 },
};

/** What is being rolled: a weapon card, or the chest of a mini or major boss. */
export type OddsTable = 'weapon' | 'mini' | 'major';

/** base: percent from Common to Legendary. cap: highest Legendary chance at any Luck; the excess goes to Common. */
export const ODDS: Record<OddsTable, { readonly base: readonly number[]; readonly cap: number }> = {
  weapon: { base: [70.5, 15, 8.5, 4.5, 1.5], cap: 4 },
  mini: { base: [67.5, 15, 8.5, 6.25, 2.75], cap: 8 },
  major: { base: [47.5, 20, 13.5, 11.25, 7.75], cap: 15 },
};
/** Luck at which half of its full effect is reached. */
export const LUCK_HALF = 10;

export type ShotSound =
  | 'pistol' | 'revolver' | 'smg' | 'shotgun' | 'burst' | 'rifle' | 'sniper' | 'plasma' | 'minigun'
  | 'uzi' | 'hornet' | 'crossbow' | 'janus' | 'comet' | 'voidCannon';

/** How a bullet is drawn. Colour always follows the safe and danger rule. */
export type BulletLook = 'round' | 'bolt' | 'comet' | 'void';

export interface WeaponStats {
  readonly name: string;
  readonly rarity: Rarity;
  readonly note: string;
  /** Per bullet. */
  readonly damage: number;
  /** Trigger pulls per second. A burst counts as one pull. */
  readonly shotsPerSecond: number;
  readonly bulletSpeed: number;
  readonly bulletRadius: number;
  /** Bullets per shot. */
  readonly pellets: number;
  /** Shots per trigger pull. */
  readonly burst: number;
  /** Full width of the firing cone, in radians. */
  readonly spread: number;
  /** Enemies it passes through before being used up. Only until it bounces. */
  readonly pierce: number;
  /** Shove given to enemies it hits, in px/s. Bosses ignore it. */
  readonly knockback: number;
  /** Speed gained in flight, in px/s per second. */
  readonly accel: number;
  /** Turning speed towards enemies in radians/s. Only until it bounces. */
  readonly homing: number;
  /** Drags enemies near its path towards it, in px/s. Only until it bounces. */
  readonly pull: number;
  /** Barrels side by side. Each fires the full shot, straight ahead. */
  readonly barrels: number;
  readonly look: BulletLook;
  /** Seconds to reach full fire rate after picking it up. */
  readonly spinUp: number;
  readonly sound: ShotSound;
}

const weapon = (
  name: string, rarity: Rarity, damage: number, shotsPerSecond: number, bulletSpeed: number,
  note: string, extra: Partial<WeaponStats> = {},
): WeaponStats => ({
  name, rarity, damage, shotsPerSecond, bulletSpeed, note,
  bulletRadius: 5, pellets: 1, burst: 1, spread: 0, pierce: 0, spinUp: 0, sound: 'pistol',
  knockback: 0, accel: 0, homing: 0, pull: 0, barrels: 1, look: 'round', ...extra,
});

export const PISTOL = weapon('Pistol', 'Common', 20, 3, 600, 'Steady and simple');

export const WEAPONS: readonly WeaponStats[] = [
  PISTOL,
  weapon('Revolver', 'Common', 35, 1.8, 700, 'Heavy and accurate', { bulletRadius: 6, sound: 'revolver' }),
  weapon('SMG', 'Common', 9, 8, 600, 'Fast with a slight spread', { bulletRadius: 4, spread: 0.14, sound: 'smg' }),
  weapon('Shotgun', 'Uncommon', 12, 1.2, 550, '6 pellets in a wide cone', { bulletRadius: 4, pellets: 6, spread: 0.6, sound: 'shotgun' }),
  weapon('Burst Rifle', 'Uncommon', 18, 1.8, 700, 'Tight bursts of 3', { bulletRadius: 4.5, burst: 3, spread: 0.03, sound: 'burst' }),
  weapon('Uzi', 'Uncommon', 8, 12, 620, 'Sprays wildly, never lets up', { bulletRadius: 3.5, spread: 0.3, sound: 'uzi' }),
  weapon('Hornet', 'Uncommon', 14, 5, 480, 'Bullets steer towards enemies until they bounce', { bulletRadius: 4, spread: 0.2, homing: 5, sound: 'hornet' }),
  weapon('Assault Rifle', 'Rare', 22, 6, 750, 'Good at everything', { spread: 0.05, sound: 'rifle' }),
  weapon('Sniper', 'Rare', 90, 0.9, 1100, 'Pierces enemies until it bounces', { pierce: Infinity, sound: 'sniper' }),
  weapon('Crossbow', 'Rare', 72, 1.3, 900, 'Heavy bolts throw enemies back and pierce one', { pierce: 1, knockback: 520, look: 'bolt', sound: 'crossbow' }),
  weapon('Janus', 'Rare', 24, 3.2, 680, 'Double-barrelled: two shots side by side', { barrels: 2, sound: 'janus' }),
  weapon('Plasma Rifle', 'Epic', 120, 4, 650, 'Large bullets that pierce one enemy', { bulletRadius: 11, pierce: 1, sound: 'plasma' }),
  weapon('Comet Sling', 'Epic', 210, 2.1, 260, 'Starts slow, then races away and hits like a cart', { bulletRadius: 9, accel: 1500, knockback: 300, look: 'comet', sound: 'comet' }),
  weapon('Minigun', 'Legendary', 80, 16, 750, 'Spins up, wide spread', { bulletRadius: 4, spread: 0.32, spinUp: 1.5, sound: 'minigun' }),
  weapon('Void Cannon', 'Legendary', 600, 1.9, 460, 'Drags enemies in and pierces them all', { bulletRadius: 15, pierce: Infinity, pull: 260, look: 'void', sound: 'voidCannon' }),
];

export const GUN = {
  burstGap: 0.06,
  /** Fire rate at the start of a spin-up, as a fraction of full. */
  spinStart: 0.2,
} as const;

export const BULLET_AI = {
  /** Homing bullets only notice enemies this near, and within this angle of their path. */
  homingRange: 300,
  homingAngle: 1.1,
  pullRange: 150,
  maxSpeed: 1500,
} as const;

/** Time constant for a knocked-back enemy to stop sliding. */
export const KNOCKBACK_TIME = 0.12;

/** xpFactor scales the whole curve: lower means faster levels. */
export const LEVEL = { firstXp: 20, xpStep: 10, xpFactor: 1 / 3, maxHealth: 5, heal: 5, defense: 2 } as const;

export const xpToNext = (level: number): number =>
  Math.round((LEVEL.firstXp + LEVEL.xpStep * (level - 1)) * LEVEL.xpFactor);

export const GEMS = {
  pullRadius: 120,
  pullAccel: 1500,
  maxSpeed: 900,
  /** Speed at which gems set off when a wave ends. */
  waveEndSpeed: 200,
  /** Beyond this many, the oldest gem is folded into the newest so nothing is lost. */
  maxCount: 300,
} as const;

/** Gain per pick, and the most each bonus can reach. */
export const ATTRIBUTES = {
  maxHealth: 20,
  defense: 10,
  luck: 1,
  dexterity: { step: 0.08, cap: 0.8 },
  moveSpeed: { step: 0.06, cap: 0.48 },
  dodgeCharges: { step: 1, cap: 10 },
  dodgeCooldown: { step: 0.5, cap: 2 },
} as const;

/** Item effects, per copy owned. `max` is how many copies can drop. */
export const ITEM = {
  corkVest: { max: Infinity, ownDamage: 0.92 },
  lodestone: { max: Infinity, pickup: 0.25 },
  barleySugar: { max: 5, waveHeal: 0.08 },
  luckyRivet: { max: Infinity, luck: 3 },
  redThimble: { max: 4, healPerKill: 0.5 },
  springHeel: { max: 3, speed: 0.08 },
  dampFog: { max: 2, slow: 0.2, radius: 220 },
  tuningPin: { max: 2, cooldown: 0.75 },
  thornCuff: { max: 3, damage: 45, knockback: 420 },
  spareHeartbeat: { max: 2, revive: 0.4 },
  paddedWalls: { max: 2, ownDamage: 0.6 },
  oldGrudge: { max: 3, damage: 0.2 },
  stoppedClock: { max: 1, below: 0.4, freeze: 3, recharge: 30 },
  closeShave: { max: 3, heal: 2 },
  cueChalk: { max: 3, heal: 2 },
  crookedRuler: { max: 3, damage: 0.35 },
  rallyBell: { max: 2, perCombo: 0.04, time: 1.5 },
  bellClapper: { max: 2, kills: 40, damage: 120, radius: 520 },
} as const;

export const CHEST = {
  radius: 24,
  /** Chests cannot be opened until this long after landing, so nobody opens one mid-swing. */
  settle: 0.6,
  /** Shaking before the lid opens. */
  openTime: 0.9,
} as const;

export const OBSERVATION = { startCharges: 5, startCooldown: 5 } as const;

export type EnemyKind = 'basic' | 'fast' | 'tank' | 'ranged';

export interface EnemyStats {
  readonly fromWave: number;
  readonly health: number;
  readonly speed: number;
  readonly damage: number;
  readonly xp: number;
  readonly radius: number;
  /** Relative chance of being picked once unlocked. */
  readonly weight: number;
}

export const ENEMIES: Record<EnemyKind, EnemyStats> = {
  basic: { fromWave: 1, health: 40, speed: 90, damage: 10, xp: 5, radius: 15, weight: 10 },
  fast: { fromWave: 3, health: 25, speed: 170, damage: 8, xp: 6, radius: 13, weight: 5 },
  tank: { fromWave: 5, health: 140, speed: 55, damage: 20, xp: 12, radius: 26, weight: 2 },
  ranged: { fromWave: 7, health: 35, speed: 80, damage: 12, xp: 10, radius: 15, weight: 3 },
};

/** Growth per wave after the first. Linear, not compounding. */
export const WAVE_SCALING = { health: 0.12, damage: 0.06, speed: 0.02, maxSpeedBonus: 0.3 } as const;

export const WAVES = {
  baseCount: 8,
  countPerWave: 4,
  spawnWindow: 20,
  firstDelay: 1.5,
  breakTime: 3,
  /** Fraction of missing health restored for clearing a wave. */
  clearHeal: 0.2,
  spawnDistance: { min: 450, max: 900 },
  spawnClearance: 10,
  spawnAttempts: 60,
} as const;

export const ENEMY_AI = {
  /** Each enemy hits on its own timer. */
  contactCooldown: 0.6,
  contactReach: 1.5,
  /** Time spent appearing. The enemy cannot move or hurt until it is over. */
  spawnTime: 0.5,
  thinkTime: 0.12,
  pathCell: 25,
  /** Pathing avoids cells this close to a wall unless there is a reason to use them. */
  wallClearance: 30,
  wallCost: 4,
  pathLookahead: 8,
  separation: 0.35,
} as const;

export const RANGED = {
  range: 340,
  windup: 0.45,
  cooldown: 2,
  shotSpeed: 260,
  shotRadius: 7,
  shotLifetime: 4,
} as const;

export interface BossStats {
  readonly healthFactor: number;
  /** Time between attacks. */
  readonly gap: number;
  /** Multiplies every warning time. Lower is faster. */
  readonly windupFactor: number;
  readonly volleys: number;
  readonly summonCount: number;
  /** Summons per fight. Limited so a boss cannot be kept alive to farm kills. */
  readonly maxSummons: number;
  readonly xp: number;
}

export type BossTier = 'mini' | 'major';

export const BOSS = {
  health: 600,
  contactDamage: 20,
  introTime: 1.8,
  gems: 10,
  gemScatter: 40,
  chestGap: 70,
  tiers: {
    mini: { healthFactor: 1, gap: 2.2, windupFactor: 1, volleys: 1, summonCount: 4, maxSummons: 3, xp: 100 },
    major: { healthFactor: 3, gap: 1.4, windupFactor: 0.75, volleys: 2, summonCount: 6, maxSummons: 5, xp: 300 },
  } satisfies Record<BossTier, BossStats>,
  /** The charge stops turning for the last `lock` seconds of its warning, so it can be sidestepped. */
  charge: { windup: 0.95, lock: 0.35, speed: 640, time: 0.9, damage: 30, stun: 0.9 },
  ring: { windup: 0.85, count: 12, speed: 210, damage: 12, volleyGap: 0.4 },
  summon: { windup: 1, distance: 120, playerGap: 130 },
  /** Aimed spreads. Fires one more volley than the boss's rings do. */
  fan: { windup: 0.75, count: 5, spread: 0.95, speed: 270, damage: 11, volleyGap: 0.45 },
  /** Circles that fill up and burst. They ignore walls, and Observation cannot dodge them. */
  blast: { radius: 85, fuse: 1.05, damage: 22, scatterCount: 5, scatterDistance: 210, scatterDelay: 0.1, chaseCount: 5, chaseGap: 0.4 },
  /** Sinks, tunnels to the player, then bursts out. The spot is fixed for the last `lock` seconds. */
  burrow: { sink: 0.6, travel: 1.7, lock: 0.85, radius: 115, damage: 26, shards: 8, stun: 1.1 },
  spiral: { windup: 1.05, time: 3.2, arms: 3, interval: 0.15, turn: 1.7, speed: 190, damage: 11 },
  /** Rings of shots with one opening, which moves each time. */
  curtain: { windup: 1.05, count: 30, gap: 1, shift: 0.7, rings: 3, ringGap: 0.85, speed: 170, damage: 13 },
  /** Crossed lines through the player's position that strike the whole arena. */
  verdict: { windup: 1.05, halfWidth: 32, rounds: 2, damage: 24 },
} as const;

export type BossId = 'warden' | 'lamplighter' | 'spadeworth' | 'crowned' | 'choirmaster' | 'magistrate';
export type BossAttack = 'charge' | 'ring' | 'summon' | 'fan' | 'scatter' | 'chase' | 'burrow' | 'spiral' | 'curtain' | 'verdict';

export interface BossKind {
  readonly tier: BossTier;
  readonly radius: number;
  readonly speed: number;
  readonly attacks: readonly BossAttack[];
  readonly summons: EnemyKind;
}

export const BOSSES: Record<BossId, BossKind> = {
  warden: { tier: 'mini', radius: 38, speed: 70, attacks: ['charge', 'ring', 'summon'], summons: 'basic' },
  lamplighter: { tier: 'mini', radius: 34, speed: 85, attacks: ['fan', 'scatter'], summons: 'basic' },
  spadeworth: { tier: 'mini', radius: 40, speed: 62, attacks: ['burrow', 'fan', 'summon'], summons: 'basic' },
  crowned: { tier: 'major', radius: 46, speed: 80, attacks: ['charge', 'ring', 'summon'], summons: 'basic' },
  choirmaster: { tier: 'major', radius: 46, speed: 62, attacks: ['spiral', 'curtain', 'summon'], summons: 'fast' },
  magistrate: { tier: 'major', radius: 44, speed: 72, attacks: ['verdict', 'chase', 'fan'], summons: 'basic' },
};

/** The order bosses take turns in. After the last, it starts again. */
export const BOSS_ORDER: Record<BossTier, readonly BossId[]> = {
  mini: ['warden', 'lamplighter', 'spadeworth'],
  major: ['crowned', 'choirmaster', 'magistrate'],
};

/** The widest boss. Boss pathfinding leaves room for it. */
export const MAX_BOSS_RADIUS = Math.max(...Object.values(BOSSES).map((b) => b.radius));

/** Kuro's one-liners. */
export const VOICE: {
  readonly gap: number; readonly showTime: number;
  readonly chance: Partial<Record<Cue, number>>; readonly always: readonly Cue[];
} = {
  gap: 12,
  showTime: 3,
  chance: { ownHit: 0.35, dodge: 0.3, waveClear: 0.6 },
  always: ['start', 'ship', 'snow', 'yard', 'majorDown', 'legendary', 'revive', 'timeStop'],
};

export const SCORE = { perKill: 10, perWave: 250 } as const;

export const CAMERA = {
  /** World area kept in view. The view zooms so at least one axis matches it. */
  viewWidth: 1500,
  viewHeight: 844,
  followTime: 0.09,
  /** How far past the boundary the camera may look. */
  margin: 130,
  maxPixelRatio: 2,
} as const;

/** Things that only make an arena look alive. */
export const SCENERY = {
  shadow: 12,
  decals: 44,
  decalGap: 150,
  decalAlpha: 0.8,
  critters: 18,
  /** Animals react when the player is this close. */
  startle: 230,
  waddle: 26,
  flakes: 90,
  fireflies: 26,
} as const;

export const FEEL = {
  /** Seconds for the curtain to close or open, and to stay shut between arenas. */
  travel: { cover: 0.55, hold: 2.3 },
  /** Trail lengths, as seconds of travel. */
  freshTrail: 0.045,
  bouncedTrail: 0.17,
  /** Bullets fade over the end of their life so expiry never looks like a glitch. */
  expiryFade: 0.12,
  dangerRingScale: 2.1,
  dangerPulseHz: 7,
  /** Longest time Kuro's mouth stays open after a shot. */
  yawn: 0.16,
  recoil: 5,
  recoilRecover: 0.07,
  muzzleFlash: 0.05,
  hitFlash: 0.12,
  hitShake: { duration: 0.11, intensity: 0.0045 },
  bounceSparks: 7,
  breakSparks: 4,
  hitSparks: 12,
  sparkSpeed: { min: 60, max: 240 },
  sparkLife: { min: 0.12, max: 0.34 },
  bounceMark: { length: 34, duration: 0.22 },
  bankText: { size: 20, rise: 40, duration: 0.8 },
  bankRing: 34,
  /** Points earned within this time share one label. */
  bankTextGap: 0.12,
  /** Pitch rise of the bank-shot sound per combo step. */
  bankPitch: 0.06,
  damageText: { size: 22, rise: 34, duration: 0.65 },
  enemyHitSparks: 4,
  enemyDeathSparks: 14,
  playerDeathSparks: 40,
  popTime: 0.28,
  enemyWobble: { angle: 0.12, hz: 1.6 },
  gameOverDelay: 0.8,
  bannerTime: 1.8,
  bossBannerTime: 2.8,
  lowHealth: 0.3,
  /** Cards ignore input for this long, so a stray click cannot pick one. */
  cardGuard: 0.3,
  gemPop: 6,
  tollTime: 0.5,
  beamTime: 0.3,
  chestPointer: 46,
  dodge: { slide: 26, time: 0.22, ghosts: 3, ghostTime: 0.32 },
  aura: { radius: 30, spin: 1.6 },
  bossHitTone: 0.6,
  bossDeath: { slow: 0.22, slowTime: 0.9, sparks: 70, shake: { duration: 0.5, intensity: 0.012 } },
  chargeShake: { duration: 0.18, intensity: 0.007 },
} as const;

export const MUSIC = {
  tempo: 116,
  bossTempo: 134,
  /** How far ahead notes are scheduled, in seconds. */
  lookahead: 0.18,
  volume: 0.5,
  /** Volume while paused or choosing a card, as a fraction. */
  duck: 0.35,
} as const;

/** gap: shortest time between two plays. key: always heard, even when the voice limit is reached. */
const sound = (volume: number, gap = 0.03, key = false) => ({ volume, gap, key });

export const AUDIO = {
  master: 0.7,
  /** Most sounds allowed to overlap. */
  maxVoices: 22,
  /** Random pitch change either way, as a fraction. */
  pitchJitter: 0.06,
  /** Distance at which a sound in the world has faded to nothing. */
  hearing: 900,
  reverb: { time: 0.7, level: 0.16 },
  sounds: {
    pistol: sound(0.42), revolver: sound(0.55), smg: sound(0.27), shotgun: sound(0.5), burst: sound(0.36),
    rifle: sound(0.36), sniper: sound(0.52), plasma: sound(0.42), minigun: sound(0.24),
    uzi: sound(0.24), hornet: sound(0.3), crossbow: sound(0.55), janus: sound(0.42), comet: sound(0.5),
    voidCannon: sound(0.6),
    bankShot: sound(0.5, 0.05, true), nearMiss: sound(0.65, 0.1),
    ricochet: sound(0.34, 0.035), fizzle: sound(0.12, 0.04),
    enemyHit: sound(0.24, 0.035), enemyDeath: sound(0.42, 0.04), enemyShot: sound(0.3, 0.05),
    hurt: sound(0.7, 0.05, true), selfHurt: sound(0.75, 0.05, true),
    gem: sound(0.16, 0.04), levelUp: sound(0.45, 0, true), card: sound(0.4, 0, true),
    observationOn: sound(0.5, 0, true), dodge: sound(0.5, 0.02, true), observationOff: sound(0.35, 0, true),
    observationReady: sound(0.3, 0, true),
    bossIntro: sound(0.62, 0, true), bossWarn: sound(0.45, 0, true), bossCharge: sound(0.6, 0, true),
    bossRing: sound(0.55, 0, true), bossSummon: sound(1, 0, true), bossCrash: sound(0.6, 0, true),
    bossDeath: sound(0.55, 0, true), bossShot: sound(0.3, 0.05), bossBlast: sound(0.55, 0.05, true),
    bossVerdict: sound(0.6, 0, true), bossDig: sound(0.6, 0, true),
    chestDrop: sound(0.5, 0, true), chestShake: sound(0.4, 0, true),
    openCommon: sound(0.45, 0, true), openUncommon: sound(0.45, 0, true), openRare: sound(0.5, 0, true),
    openEpic: sound(0.5, 0, true), openLegendary: sound(0.4, 0, true),
    travel: sound(0.5, 0, true),
    crystal: sound(0.5, 0, true), timeStop: sound(0.6, 0, true), toll: sound(0.6, 0, true), revive: sound(0.6, 0, true),
    waveStart: sound(0.4, 0, true), waveClear: sound(0.4, 0, true), gameOver: sound(0.6, 0, true),
    uiHover: sound(0.12, 0.03), uiClick: sound(0.35, 0, true),
  },
} as const;
