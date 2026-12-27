import { ARENA, BOSS_ORDER, ENEMIES, MODES, WAVES, type BossId, type EnemyKind, type ModeRules } from '../config/balance';
import { rectSurface, type Rect, type Vec } from '../core/geometry';

const KINDS = Object.keys(ENEMIES) as EnemyKind[];

export const waveSize = (wave: number, rules: ModeRules = MODES.normal): number =>
  Math.round((WAVES.baseCount + WAVES.countPerWave * wave) * rules.enemies);

/** Which boss a wave brings. A major one takes the place of a mini-boss due on the same wave. */
export function bossFor(wave: number, { miniEvery, majorEvery }: ModeRules = MODES.normal): BossId | null {
  const { mini, major } = BOSS_ORDER;
  const isMajor = (w: number): boolean => w % majorEvery === 0;
  if (isMajor(wave)) return major[(wave / majorEvery - 1) % major.length]!;
  if (wave % miniEvery !== 0) return null;
  let turn = 0;
  for (let w = miniEvery; w < wave; w += miniEvery) if (!isMajor(w)) turn++;
  return mini[turn % mini.length]!;
}

export function pickKind(wave: number, random: () => number): EnemyKind {
  const open = KINDS.filter((k) => ENEMIES[k].fromWave <= wave);
  let roll = random() * open.reduce((sum, k) => sum + ENEMIES[k].weight, 0);
  for (const k of open) {
    roll -= ENEMIES[k].weight;
    if (roll < 0) return k;
  }
  return 'basic';
}

/** Finds an open spot a fair distance from the player. */
export function pickSpawn(player: Vec, radius: number, rects: readonly Rect[], random: () => number, { min, max }: { readonly min: number; readonly max: number } = WAVES.spawnDistance): Vec {
  const gap = radius + WAVES.spawnClearance;
  let fallback: Vec = { x: 0, y: 0 };
  let furthest = -1;
  for (let i = 0; i < WAVES.spawnAttempts; i++) {
    const x = gap + random() * (ARENA.width - gap * 2);
    const y = gap + random() * (ARENA.height - gap * 2);
    if (rects.some((r) => rectSurface(x, y, r).dist < gap)) continue;
    const dist = Math.hypot(x - player.x, y - player.y);
    if (dist >= min && dist <= max) return { x, y };
    if (dist > furthest) {
      furthest = dist;
      fallback = { x, y };
    }
  }
  return fallback;
}

export interface WaveTick {
  started: boolean;
  cleared: boolean;
  spawns: number;
}

/** Decides when waves start, when enemies are due and when a wave is over. */
export class WaveSystem {
  wave = 0;
  cleared = 0;
  /** Enemies of this wave that have not appeared yet. */
  waiting = 0;
  private active = false;
  private timer: number = WAVES.firstDelay;

  constructor(private readonly rules: ModeRules = MODES.normal) {}

  /** Debug only: makes this the next wave to start, almost at once. */
  jumpTo(wave: number): void {
    this.wave = wave - 1;
    this.waiting = 0;
    this.active = false;
    this.timer = 0.1;
  }

  /** Changes how long the current break lasts. */
  setBreak(time: number): void {
    this.timer = time;
  }

  update(dt: number, live: number): WaveTick {
    const tick: WaveTick = { started: false, cleared: false, spawns: 0 };
    this.timer -= dt;
    if (!this.active) {
      if (this.timer > 0) return tick;
      this.wave++;
      this.waiting = waveSize(this.wave, this.rules);
      this.active = true;
      this.timer = 0;
      tick.started = true;
      // The first enemy waits a moment, in case this wave is somewhere else.
      return tick;
    }
    while (this.waiting > 0 && this.timer <= 0 && live + tick.spawns < this.rules.maxLive) {
      this.timer += WAVES.spawnWindow / waveSize(this.wave, this.rules);
      this.waiting--;
      tick.spawns++;
    }
    // While the arena is full, time does not bank up into one big burst.
    this.timer = Math.max(this.timer, 0);
    if (this.waiting === 0 && live + tick.spawns === 0) {
      this.active = false;
      this.cleared++;
      this.timer = WAVES.breakTime;
      tick.cleared = true;
    }
    return tick;
  }
}
