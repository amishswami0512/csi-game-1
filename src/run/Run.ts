import { BulletSystem, type BulletEvent } from '../bullets/BulletSystem';
import { ENEMIES, PISTOL, PLAYER, WAVES, type WeaponStats } from '../config/balance';
import type { Rect } from '../core/geometry';
import { EnemySystem, type Enemy, type EnemyEvent } from '../enemies/EnemySystem';
import { Player } from '../player/Player';
import { pickKind, pickSpawn, WaveSystem } from '../waves/WaveSystem';
import { AutoFire } from '../weapons/AutoFire';
import { scoreOf, type RunResult } from './results';

export type RunEvent =
  | { type: 'fired' | 'playerDied' }
  | { type: 'bounce' | 'break'; x: number; y: number; nx: number; ny: number }
  | { type: 'playerHurt'; x: number; y: number; angle: number; amount: number }
  | { type: 'enemyHit' | 'enemyDied'; enemy: Enemy; x: number; y: number; angle: number }
  | { type: 'enemyShot' | 'enemyShotBroke'; x: number; y: number }
  | { type: 'waveStarted' | 'waveCleared'; wave: number };

/** One complete run from spawn to death. Pure simulation: it reports events and draws nothing. */
export class Run {
  readonly player: Player;
  readonly bullets: BulletSystem<Enemy>;
  readonly foes: EnemySystem;
  readonly waves = new WaveSystem();
  /** Emptied by whoever reads it. */
  readonly events: RunEvent[] = [];
  readonly weapon: WeaponStats = PISTOL;
  kills = 0;
  time = 0;
  damageDealt = 0;
  damageTaken = 0;
  private readonly gun = new AutoFire();
  private readonly bulletEvents: BulletEvent<Enemy>[] = [];
  private readonly enemyEvents: EnemyEvent[] = [];

  constructor(private readonly obstacles: readonly Rect[], private readonly random: () => number = Math.random) {
    this.player = new Player(obstacles);
    this.bullets = new BulletSystem<Enemy>(obstacles);
    this.foes = new EnemySystem(obstacles, random);
  }

  get over(): boolean {
    return this.player.health <= 0;
  }

  /** Enemies still to kill this wave, including those yet to appear. */
  get enemiesLeft(): number {
    return this.waves.waiting + this.foes.enemies.length;
  }

  step(dt: number, moveX: number, moveY: number): void {
    if (this.over) return;
    this.time += dt;
    const { player, foes } = this;
    player.step(dt, moveX, moveY);
    this.stepWave(dt);
    foes.step(dt, player, this.enemyEvents);
    this.bullets.step(dt, player, foes.enemies, this.bulletEvents);
    this.fire(dt);
    this.resolveBullets();
    this.resolveEnemies();
    foes.removeDead();
  }

  result(): RunResult {
    const { player, waves } = this;
    return {
      score: scoreOf(this.kills, waves.cleared),
      wave: waves.wave,
      wavesCleared: waves.cleared,
      survivalTime: this.time,
      kills: this.kills,
      damageDealt: this.damageDealt,
      damageTaken: this.damageTaken,
      weapon: this.weapon.name,
      attributes: { maxHealth: player.maxHealth, defense: player.defense, moveSpeed: player.speed },
    };
  }

  private stepWave(dt: number): void {
    const { waves, player } = this;
    const tick = waves.update(dt, this.foes.enemies.length);
    if (tick.started) this.events.push({ type: 'waveStarted', wave: waves.wave });
    for (let i = 0; i < tick.spawns; i++) {
      const kind = pickKind(waves.wave, this.random);
      const at = pickSpawn(player, ENEMIES[kind].radius, this.obstacles, this.random);
      this.foes.spawn(kind, waves.wave, at.x, at.y);
    }
    if (tick.cleared) {
      player.heal((player.maxHealth - player.health) * WAVES.clearHeal);
      this.events.push({ type: 'waveCleared', wave: waves.wave });
    }
  }

  private fire(dt: number): void {
    const { player, weapon } = this;
    const spec = { damage: weapon.damage, speed: weapon.bulletSpeed, radius: weapon.bulletRadius };
    for (let shots = this.gun.update(dt, weapon.shotsPerSecond); shots > 0; shots--) {
      this.bullets.fire(player.x, player.y, player.aim, spec, PLAYER.muzzle, player, this.foes.enemies, this.bulletEvents);
      this.events.push({ type: 'fired' });
    }
  }

  private resolveBullets(): void {
    for (const event of this.bulletEvents) {
      const { x, y, dx, dy, radius, damage } = event.bullet;
      if (event.type === 'bounce' || event.type === 'break') {
        const { type, nx, ny } = event;
        this.events.push({ type, nx, ny, x: x - nx * radius, y: y - ny * radius });
      } else if (event.type === 'hitPlayer') {
        this.hurtPlayer(damage, x, y, Math.atan2(-dy, -dx));
      } else if (event.type === 'hitEnemy' && event.enemy.health > 0) {
        const { enemy } = event;
        this.damageDealt += Math.min(enemy.health, damage);
        enemy.health -= damage;
        const died = enemy.health <= 0;
        if (died) this.kills++;
        this.events.push({ type: died ? 'enemyDied' : 'enemyHit', enemy, x, y, angle: Math.atan2(dy, dx) });
      }
    }
    this.bulletEvents.length = 0;
  }

  private resolveEnemies(): void {
    const { player } = this;
    for (const event of this.enemyEvents) {
      if (event.type === 'contact') {
        const { enemy } = event;
        // A bullet may have killed it in this same instant.
        if (enemy.health <= 0) continue;
        const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
        this.hurtPlayer(enemy.damage, player.x - Math.cos(angle) * player.radius, player.y - Math.sin(angle) * player.radius, angle);
      } else {
        const { x, y, dx, dy, damage } = event.shot;
        if (event.type === 'shotHit') this.hurtPlayer(damage, x, y, Math.atan2(-dy, -dx));
        else this.events.push({ type: event.type === 'shotFired' ? 'enemyShot' : 'enemyShotBroke', x, y });
      }
    }
    this.enemyEvents.length = 0;
  }

  private hurtPlayer(raw: number, x: number, y: number, angle: number): void {
    if (this.over) return;
    const amount = this.player.takeDamage(raw);
    this.damageTaken += amount;
    this.events.push({ type: 'playerHurt', x, y, angle, amount });
    if (this.over) this.events.push({ type: 'playerDied' });
  }
}
