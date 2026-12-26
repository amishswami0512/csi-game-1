/** Every tunable number in the game lives here. Distances are px, times are seconds. */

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
  pillar: 64,
  block: 96,
  wallLength: 200,
  wallThickness: 40,
  /** Thickness of the drawn boundary wall, outside the playable area. */
  boundaryThickness: 48,
} as const;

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

export const PLAYER = {
  radius: 16,
  speed: 220,
  /** Time constant for reaching full speed. Small keeps movement crisp. */
  accelTime: 0.045,
  /** Distance from the player's centre at which bullets appear. */
  muzzle: 24,
  startHealth: 100,
  startDefense: 0,
} as const;

/** Defense at which incoming damage is halved. */
export const DEFENSE_HALF = 50;

export const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'] as const;
export type Rarity = (typeof RARITIES)[number];

/** odds: base percent. luckGain: k in the Luck formula. level: when it unlocks. */
export const RARITY: Record<Rarity, { readonly odds: number; readonly luckGain: number; readonly level: number }> = {
  Common: { odds: 73.5, luckGain: 0, level: 1 },
  Uncommon: { odds: 15, luckGain: 0.5, level: 1 },
  Rare: { odds: 8.5, luckGain: 1, level: 8 },
  Epic: { odds: 2.5, luckGain: 1.5, level: 15 },
  Legendary: { odds: 0.5, luckGain: 2, level: 25 },
};
/** Luck at which half of its full effect is reached. */
export const LUCK_HALF = 10;
/** Highest chance of a Legendary, in percent. The excess goes to Common. */
export const LEGENDARY_CAP = 3;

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
  /** Passes through enemies until it bounces. */
  readonly pierce: boolean;
  /** Seconds to reach full fire rate after picking it up. */
  readonly spinUp: number;
  readonly shotPitch: number;
}

const weapon = (
  name: string, rarity: Rarity, damage: number, shotsPerSecond: number, bulletSpeed: number,
  note: string, extra: Partial<WeaponStats> = {},
): WeaponStats => ({
  name, rarity, damage, shotsPerSecond, bulletSpeed, note,
  bulletRadius: 5, pellets: 1, burst: 1, spread: 0, pierce: false, spinUp: 0, shotPitch: 1, ...extra,
});

export const PISTOL = weapon('Pistol', 'Common', 20, 3, 600, 'Steady and simple');

export const WEAPONS: readonly WeaponStats[] = [
  PISTOL,
  weapon('Revolver', 'Common', 35, 1.8, 700, 'Heavy and accurate', { bulletRadius: 6, shotPitch: 0.75 }),
  weapon('SMG', 'Common', 9, 8, 600, 'Fast with a slight spread', { bulletRadius: 4, spread: 0.14, shotPitch: 1.4 }),
  weapon('Shotgun', 'Uncommon', 12, 1.2, 550, '6 pellets in a wide cone', { bulletRadius: 4, pellets: 6, spread: 0.6, shotPitch: 0.62 }),
  weapon('Burst Rifle', 'Uncommon', 18, 1.8, 700, 'Tight bursts of 3', { bulletRadius: 4.5, burst: 3, spread: 0.03, shotPitch: 1.15 }),
  weapon('Assault Rifle', 'Rare', 22, 6, 750, 'Good at everything', { spread: 0.05, shotPitch: 1.05 }),
  weapon('Sniper', 'Rare', 90, 0.9, 1100, 'Pierces enemies until it bounces', { pierce: true, shotPitch: 0.5 }),
  weapon('Plasma Rifle', 'Epic', 45, 4, 650, 'Large bullets', { bulletRadius: 11, shotPitch: 0.85 }),
  weapon('Minigun', 'Legendary', 16, 16, 750, 'Spins up, wide spread', { bulletRadius: 4, spread: 0.32, spinUp: 1.5, shotPitch: 1.25 }),
];

export const GUN = {
  burstGap: 0.06,
  /** Fire rate at the start of a spin-up, as a fraction of full. */
  spinStart: 0.2,
} as const;

export const LEVEL = { firstXp: 20, xpStep: 10, maxHealth: 5, heal: 5, defense: 2 } as const;

export const xpToNext = (level: number): number => LEVEL.firstXp + LEVEL.xpStep * (level - 1);

export const GEMS = {
  pullRadius: 120,
  pullAccel: 1500,
  maxSpeed: 900,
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
  maxLive: 150,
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

export const SCORE = { perKill: 10, perWave: 250 } as const;

export const CAMERA = {
  /** World area kept in view. The view zooms so at least one axis matches it. */
  viewWidth: 1500,
  viewHeight: 844,
  followTime: 0.09,
  /** How far past the boundary the camera may look. */
  margin: 90,
  maxPixelRatio: 2,
} as const;

export const FEEL = {
  /** Trail lengths, as seconds of travel. */
  freshTrail: 0.045,
  bouncedTrail: 0.17,
  /** Bullets fade over the end of their life so expiry never looks like a glitch. */
  expiryFade: 0.12,
  dangerRingScale: 2.1,
  dangerPulseHz: 7,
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
  damageText: { size: 22, rise: 34, duration: 0.65 },
  enemyHitSparks: 4,
  enemyDeathSparks: 14,
  playerDeathSparks: 40,
  popTime: 0.28,
  enemyWobble: { angle: 0.12, hz: 1.6 },
  gameOverDelay: 0.8,
  bannerTime: 1.8,
  /** Cards ignore input for this long, so a stray click cannot pick one. */
  cardGuard: 0.3,
  gemPop: 6,
} as const;

export const AUDIO = {
  master: 0.55,
  /** Most sounds allowed to overlap. Extra ones are dropped. */
  maxVoices: 20,
  /** Random pitch change either way, as a fraction. */
  pitchJitter: 0.07,
  /** Distance at which a sound in the world has faded to nothing. */
  hearing: 900,
  /** Shortest time between two plays of the same sound. */
  minGap: 0.025,
  volume: { shot: 0.42, ricochet: 0.4, hurt: 0.75, fizzle: 0.14,
    enemyHit: 0.24, enemyDeath: 0.42, enemyShot: 0.3, waveStart: 0.4, waveClear: 0.4, gameOver: 0.6,
    gem: 0.16, levelUp: 0.45, card: 0.4 },
} as const;
