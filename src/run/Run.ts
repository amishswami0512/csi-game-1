import { BulletSystem, type BulletEvent } from '../bullets/BulletSystem';
import { Observation } from '../abilities/Observation';
import { applyCard, rollCards, type Card } from '../cards/cards';
import { BOSS, BULLET_AI, ENEMIES, LEVEL, PISTOL, PLAYER, WAVES, xpToNext, type BossTier, type WeaponStats } from '../config/balance';
import type { Rect } from '../core/geometry';
import { EnemySystem, type Enemy, type EnemyEvent } from '../enemies/EnemySystem';
import { Player } from '../player/Player';
import { bossFor, pickKind, pickSpawn, WaveSystem } from '../waves/WaveSystem';
import { aimPellets, Gun } from '../weapons/Gun';
import { GemSystem } from '../xp/GemSystem';
import { scoreOf, type RunResult } from './results';

export type RunEvent =
  | { type: 'fired' | 'playerDied' }
  | { type: 'bounce' | 'break'; x: number; y: number; nx: number; ny: number }
  | { type: 'playerHurt'; x: number; y: number; angle: number; amount: number; own: boolean }
  | { type: 'dodged'; dx: number; dy: number }
  | { type: 'observationOn' | 'observationOff' | 'observationReady' }
  | { type: 'bossSpawned'; enemy: Enemy; tier: BossTier }
  | { type: 'bossWarn' | 'bossCharge' | 'bossRing' | 'bossSummon' | 'bossCrash'; enemy: Enemy }
  | { type: 'enemyHit' | 'enemyDied'; enemy: Enemy; x: number; y: number; angle: number }
  | { type: 'enemyShot' | 'enemyShotBroke'; x: number; y: number }
  | { type: 'gem'; value: number }
  | { type: 'levelUp'; level: number }
  | { type: 'waveStarted' | 'waveCleared'; wave: number };

/** One complete run from spawn to death. Pure simulation: it reports events and draws nothing. */
export class Run {
  readonly player: Player;
  readonly bullets: BulletSystem<Enemy>;
  readonly foes: EnemySystem;
  readonly waves = new WaveSystem();
  /** Emptied by whoever reads it. */
  readonly events: RunEvent[] = [];
  readonly gems = new GemSystem();
  readonly observation = new Observation();
  weapon: WeaponStats = PISTOL;
  level = 1;
  xp = 0;
  /** The three cards on offer. The run is paused until one is picked. */
  choice: readonly Card[] | null = null;
  kills = 0;
  invincible = false;
  /** Set once a debug control has been used. Such a run is never saved as the best. */
  debugUsed = false;
  time = 0;
  damageDealt = 0;
  damageTaken = 0;
  private readonly gun = new Gun();
  private readonly bulletEvents: BulletEvent<Enemy>[] = [];
  private readonly enemyEvents: EnemyEvent[] = [];

  constructor(private readonly obstacles: readonly Rect[], private readonly random: () => number = Math.random) {
    this.player = new Player(obstacles);
    this.bullets = new BulletSystem<Enemy>(obstacles, this.dodge);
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
    if (this.over || this.choice) return;
    this.time += dt;
    const { player, foes } = this;
    player.step(dt, moveX, moveY);
    if (this.observation.update(dt, player.dodgeCharges)) this.events.push({ type: 'observationReady' });
    this.stepWave(dt);
    foes.step(dt, player, this.enemyEvents, this.dodge);
    this.bullets.step(dt, player, foes.enemies, this.bulletEvents);
    for (const b of this.bullets.bullets) {
      if (b.pull > 0) foes.drag(b.x, b.y, BULLET_AI.pullRange, b.pull * dt);
    }
    this.fire(dt);
    this.resolveBullets();
    this.resolveEnemies();
    foes.removeDead();
    const gained = this.gems.step(dt, player);
    if (gained > 0) {
      this.xp += gained;
      this.events.push({ type: 'gem', value: gained });
    }
    this.checkLevel();
  }

  /** The R key. Does nothing while it is already active or cooling down. */
  activateObservation(): void {
    if (this.over || this.choice) return;
    if (this.observation.activate(this.player.dodgeCharges)) this.events.push({ type: 'observationOn' });
  }

  spawnBoss(tier: BossTier): void {
    const at = pickSpawn(this.player, BOSS.tiers[tier].radius, this.obstacles, this.random);
    const enemy = this.foes.spawnBoss(tier, Math.max(1, this.waves.wave), at.x, at.y);
    this.events.push({ type: 'bossSpawned', enemy, tier });
  }

  private readonly dodge = (dx: number, dy: number): boolean => {
    if (!this.observation.tryDodge(this.player.dodgeCooldown)) return false;
    this.events.push({ type: 'dodged', dx, dy });
    if (!this.observation.active) this.events.push({ type: 'observationOff' });
    return true;
  };

  /** Takes one of the offered cards and carries on, or offers more if there is XP for another level. */
  pick(index: number): void {
    const card = this.choice?.[index];
    if (!card) return;
    this.choice = null;
    if (card.type === 'weapon') {
      this.equip(card.weapon);
    } else {
      applyCard(this.player, card.attribute);
    }
    this.checkLevel();
  }

  equip(weapon: WeaponStats): void {
    this.weapon = weapon;
    this.gun.reset();
  }

  /** Debug only. Gives or takes back the automatic bonuses, but offers no cards. */
  setLevel(level: number): void {
    const change = level - this.level;
    const { player } = this;
    this.level = level;
    this.xp = 0;
    player.maxHealth += LEVEL.maxHealth * change;
    player.health = Math.min(player.maxHealth, player.health + Math.max(0, LEVEL.heal * change));
    player.defense += LEVEL.defense * change;
  }

  /** Debug only. Clears the arena and starts the given wave. */
  startWave(wave: number): void {
    this.foes.clear();
    this.waves.jumpTo(wave);
  }

  private checkLevel(): void {
    const need = xpToNext(this.level);
    if (this.over || this.choice || this.xp < need) return;
    this.xp -= need;
    this.level++;
    this.player.raiseMaxHealth(LEVEL.maxHealth, LEVEL.heal);
    this.player.defense += LEVEL.defense;
    this.choice = rollCards(this.player, this.level, this.random);
    this.events.push({ type: 'levelUp', level: this.level });
  }

  result(): RunResult {
    const { player, waves } = this;
    return {
      score: scoreOf(this.kills, waves.cleared),
      level: this.level,
      wave: waves.wave,
      wavesCleared: waves.cleared,
      survivalTime: this.time,
      kills: this.kills,
      damageDealt: this.damageDealt,
      damageTaken: this.damageTaken,
      weapon: this.weapon.name,
      attributes: {
        maxHealth: player.maxHealth,
        defense: player.defense,
        luck: player.luck,
        dexterity: player.dexterity,
        moveSpeed: player.speed,
        dodgeCharges: player.dodgeCharges,
        dodgeCooldown: player.dodgeCooldown,
      },
    };
  }

  private stepWave(dt: number): void {
    const { waves, player } = this;
    const tick = waves.update(dt, this.foes.enemies.length);
    if (tick.started) {
      this.events.push({ type: 'waveStarted', wave: waves.wave });
      const boss = bossFor(waves.wave);
      if (boss) this.spawnBoss(boss);
    }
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
    const { damage, pierce, knockback, accel, homing, pull, look } = weapon;
    const spec = {
      damage, speed: weapon.bulletSpeed, radius: weapon.bulletRadius, pierce, knockback, accel, homing, pull, look,
    };
    for (let shots = this.gun.update(dt, weapon, player.dexterity); shots > 0; shots--) {
      for (const angle of aimPellets(player.aim, weapon, this.random)) {
        this.bullets.fire(player.x, player.y, angle, spec, PLAYER.muzzle, player, this.foes.enemies, this.bulletEvents);
      }
      this.events.push({ type: 'fired' });
    }
  }

  private resolveBullets(): void {
    for (const event of this.bulletEvents) {
      const { x, y, dx, dy, radius, damage } = event;
      if (event.type === 'bounce' || event.type === 'break') {
        const { type, nx, ny } = event;
        this.events.push({ type, nx, ny, x: x - nx * radius, y: y - ny * radius });
      } else if (event.type === 'hitPlayer') {
        this.hurtPlayer(damage, x, y, Math.atan2(-dy, -dx), true);
      } else if (event.type === 'hitEnemy' && event.enemy.health > 0) {
        const { enemy } = event;
        this.damageDealt += Math.min(enemy.health, damage);
        enemy.health -= damage;
        this.foes.knock(enemy, dx, dy, event.knockback);
        const died = enemy.health <= 0;
        if (died) {
          this.kills++;
          this.dropLoot(enemy);
        }
        this.events.push({ type: died ? 'enemyDied' : 'enemyHit', enemy, x, y, angle: Math.atan2(dy, dx) });
      }
    }
    this.bulletEvents.length = 0;
  }

  private dropLoot(enemy: Enemy): void {
    if (!enemy.boss) {
      this.gems.drop(enemy.x, enemy.y, enemy.xp);
      return;
    }
    // The fight is won: nothing already in the air may spoil it.
    this.foes.shots.length = 0;
    for (let i = 0; i < BOSS.gems; i++) {
      const angle = (i / BOSS.gems) * Math.PI * 2;
      const x = enemy.x + Math.cos(angle) * BOSS.gemScatter;
      const y = enemy.y + Math.sin(angle) * BOSS.gemScatter;
      this.gems.drop(x, y, enemy.xp / BOSS.gems);
    }
  }

  private resolveEnemies(): void {
    const { player } = this;
    for (const event of this.enemyEvents) {
      if (event.type === 'contact') {
        const { enemy } = event;
        // A bullet may have killed it in this same instant.
        if (enemy.health <= 0) continue;
        const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
        this.hurtPlayer(event.damage, player.x - Math.cos(angle) * player.radius, player.y - Math.sin(angle) * player.radius, angle);
      } else if ('enemy' in event) {
        this.events.push(event);
      } else {
        const { x, y, dx, dy, damage } = event.shot;
        if (event.type === 'shotHit') this.hurtPlayer(damage, x, y, Math.atan2(-dy, -dx));
        else this.events.push({ type: event.type === 'shotFired' ? 'enemyShot' : 'enemyShotBroke', x, y });
      }
    }
    this.enemyEvents.length = 0;
  }

  private hurtPlayer(raw: number, x: number, y: number, angle: number, own = false): void {
    if (this.over || this.invincible) return;
    const amount = this.player.takeDamage(raw);
    this.damageTaken += amount;
    this.events.push({ type: 'playerHurt', x, y, angle, amount, own });
    if (this.over) this.events.push({ type: 'playerDied' });
  }
}
