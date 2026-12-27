import { BulletSystem, type BulletEvent } from '../bullets/BulletSystem';
import { Observation } from '../abilities/Observation';
import { applyCard, rollCards, type Card } from '../cards/cards';
import { ARENA, ARENA_ORDER, BANK, BOSS, BOSSES, BULLET_AI, CHEST, ENEMIES, GEMS, ITEM, LEVEL, MODES, NEAR_MISS, PISTOL, PLAYER, TRAVEL, TUTORIAL, WAVES, WEAPONS, xpToNext, type ArenaId, type BossId, type BossTier, type Mode, type ModeRules, type Rarity, type WeaponStats } from '../config/balance';
import { ARENAS, arenaFor } from '../arena/layout';
import { pushOut, type Rect } from '../core/geometry';
import { EnemySystem, type Enemy, type EnemyEvent } from '../enemies/EnemySystem';
import type { BossEvent } from '../boss/BossBrain';
import { Inventory, rollItem, type ItemId, type ItemInfo } from '../items/items';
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
  | { type: 'bossSpawned'; enemy: Enemy }
  | BossEvent
  | { type: 'enemyHit' | 'enemyDied'; enemy: Enemy; x: number; y: number; angle: number }
  | { type: 'enemyShot' | 'enemyShotBroke'; x: number; y: number }
  | { type: 'gem'; value: number; big: boolean }
  | { type: 'chestDropped' | 'chestTouched'; x: number; y: number }
  | { type: 'timeStopped' | 'timeResumed' | 'revived' }
  | { type: 'toll'; radius: number }
  /** A hit by a bounced bullet, and the points it earned. */
  | { type: 'bankShot'; x: number; y: number; combo: number; score: number }
  | { type: 'nearMiss'; x: number; y: number }
  | { type: 'levelUp'; level: number }
  | { type: 'waveStarted'; wave: number }
  /** `leaving` means the next wave is in another arena. */
  | { type: 'waveCleared'; wave: number; leaving: boolean }
  | { type: 'travel'; to: ArenaId };

export interface Chest {
  readonly x: number;
  readonly y: number;
  readonly tier: BossTier;
  age: number;
}

export interface RunOptions {
  readonly mode?: Mode;
  /** For the tutorial: no waves, no XP, and the player cannot die. */
  readonly practice?: boolean;
}

/** One complete run from spawn to death. Pure simulation: it reports events and draws nothing. */
export class Run {
  readonly player: Player;
  readonly bullets: BulletSystem<Enemy>;
  readonly foes: EnemySystem;
  readonly waves: WaveSystem;
  /** Emptied by whoever reads it. */
  readonly events: RunEvent[] = [];
  readonly gems = new GemSystem();
  readonly observation = new Observation();
  weapon: WeaponStats = PISTOL;
  level = 1;
  xp = 0;
  /** The three cards on offer. The run is paused until one is picked. */
  choice: readonly Card[] | null = null;
  readonly items = new Inventory();
  readonly chests: Chest[] = [];
  /** The item from the chest being opened. The run is paused until it is taken. */
  reward: ItemInfo | null = null;
  rewardTier: BossTier = 'mini';
  /** Seconds of stopped time left, and until the Stopped Clock works again. */
  frozen = 0;
  clockWait = 0;
  private tollCount = 0;
  kills = 0;
  invincible = false;
  /** Set once a debug control has been used. Such a run is never saved as the best. */
  debugUsed = false;
  time = 0;
  damageDealt = 0;
  damageTaken = 0;
  /** The part of it done by the player's own bullets. */
  ownDamage = 0;
  /** Hits by bounced bullets, and how many of them killed. */
  bankHits = 0;
  bankKills = 0;
  bestCombo = 0;
  /** Bank shots in a row, and seconds until the row ends. */
  combo = 0;
  comboLeft = 0;
  /** Points from bank shots and near misses. */
  bonusScore = 0;
  private missWait = 0;
  private missesThisWave = 0;
  readonly mode: Mode;
  readonly rules: ModeRules;
  readonly practice: boolean;
  private readonly gun = new Gun();
  private readonly bulletEvents: BulletEvent<Enemy>[] = [];
  private readonly enemyEvents: EnemyEvent[] = [];

  /** Everything solid in the current arena. Shared with the other systems, so it is refilled, never replaced. */
  private readonly obstacles: Rect[];
  arena: ArenaId = ARENA_ORDER[0]!;
  /** Where the player is headed. The run is paused until `arrive()`. */
  travelling: ArenaId | null = null;

  /** With `tour`, the run moves to another arena every few waves. Without it, it stays put. */
  constructor(start: readonly Rect[], private readonly random: () => number = Math.random, private readonly tour = false, { mode = 'normal', practice = false }: RunOptions = {}) {
    this.mode = mode;
    const rules = (this.rules = MODES[mode]);
    this.waves = new WaveSystem(rules);
    this.practice = practice;
    const obstacles = (this.obstacles = [...start]);
    this.player = new Player(obstacles);
    this.bullets = new BulletSystem<Enemy>(
      obstacles, this.dodge, ARENA.width, ARENA.height, rules,
    );
    this.foes = new EnemySystem(obstacles, random, rules);
    this.player.luck += rules.luck;
    this.player.dodgeCharges += rules.dodges;
  }

  get over(): boolean {
    return this.player.health <= 0;
  }

  /** Enemies still to kill this wave, including those yet to appear. */
  get enemiesLeft(): number {
    return this.waves.waiting + this.foes.enemies.length;
  }

  step(dt: number, moveX: number, moveY: number): void {
    if (this.over || this.choice || this.reward || this.travelling) return;
    this.time += dt;
    const { player, foes } = this;
    player.step(dt, moveX, moveY);
    if (this.observation.update(dt, player.dodgeCharges)) this.events.push({ type: 'observationReady' });
    this.stepClock(dt);
    this.stepCombo(dt);
    if (this.practice) player.heal(TUTORIAL.regen * dt);
    if (this.frozen <= 0) {
      if (!this.practice) this.stepWave(dt);
      foes.slow = this.items.slow;
      foes.step(dt, player, this.enemyEvents, this.dodge);
    }
    this.bullets.step(dt, player, foes.enemies, this.bulletEvents);
    for (const b of this.bullets.bullets) {
      if (b.pull > 0) foes.drag(b.x, b.y, BULLET_AI.pullRange, b.pull * dt);
    }
    this.fire(dt);
    this.resolveBullets();
    this.resolveEnemies();
    if (!this.over) this.tollBell();
    foes.removeDead();
    const { xp, big } = this.gems.step(dt, player, GEMS.pullRadius * this.items.pickup);
    if (xp > 0) {
      this.xp += xp;
      this.events.push({ type: 'gem', value: xp, big });
    }
    this.stepChests(dt);
    this.checkLevel();
  }

  /** The R key. Does nothing while it is already active or cooling down. */
  activateObservation(): void {
    if (this.over || this.choice || this.reward || this.travelling) return;
    if (this.observation.activate(this.player.dodgeCharges)) this.events.push({ type: 'observationOn' });
  }

  spawnBoss(id: BossId): void {
    const at = pickSpawn(this.player, BOSSES[id].radius, this.obstacles, this.random);
    const enemy = this.foes.spawnBoss(id, Math.max(1, this.waves.wave), at.x, at.y);
    this.events.push({ type: 'bossSpawned', enemy });
  }

  private readonly dodge = (dx: number, dy: number): boolean => {
    if (!this.observation.tryDodge(this.player.dodgeCooldown * this.items.cooldown)) return false;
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

  /** Closes an opened chest and keeps what was in it. */
  takeReward(): void {
    const item = this.reward;
    if (!item) return;
    this.reward = null;
    this.gain(item.id);
  }

  gain(id: ItemId): void {
    this.items.add(id);
    if (id === 'luckyRivet') this.player.luck += ITEM.luckyRivet.luck;
    if (id === 'springHeel') this.player.itemSpeed += ITEM.springHeel.speed;
  }

  dropChest(x: number, y: number, tier: BossTier): void {
    this.chests.push({ x, y, tier, age: 0 });
    this.events.push({ type: 'chestDropped', x, y });
  }

  private stepChests(dt: number): void {
    const { player } = this;
    for (const chest of this.chests) {
      chest.age += dt;
      const near = Math.hypot(chest.x - player.x, chest.y - player.y) <= CHEST.radius + player.radius;
      if (this.over || this.reward || chest.age < CHEST.settle || !near) continue;
      this.chests.splice(this.chests.indexOf(chest), 1);
      this.rewardTier = chest.tier;
      this.reward = rollItem(chest.tier, player.luck, this.items, this.random);
      this.events.push({ type: 'chestTouched', x: chest.x, y: chest.y });
      return;
    }
  }

  get score(): number {
    return scoreOf(this.kills, this.waves.cleared, this.bonusScore) * this.rules.score;
  }

  /** Longest time a combo lasts between bank shots. */
  get comboTime(): number {
    return this.rules.comboTime + this.items.comboTime;
  }

  private stepCombo(dt: number): void {
    this.missWait -= dt;
    this.comboLeft = Math.max(0, this.comboLeft - dt);
    if (this.comboLeft === 0) this.combo = 0;
  }

  private rewardBankShot(x: number, y: number): void {
    this.bankHits++;
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.comboLeft = this.comboTime;
    const score = BANK.score * Math.min(this.combo, BANK.comboCap);
    this.bonusScore += score;
    this.events.push({ type: 'bankShot', x, y, combo: this.combo, score: score * this.rules.score });
  }

  /** Also keeps a running combo alive. */
  private rewardNearMiss(x: number, y: number): void {
    if (this.over || this.missWait > 0 || this.missesThisWave >= NEAR_MISS.perWave) return;
    this.missWait = NEAR_MISS.wait;
    this.missesThisWave++;
    this.bonusScore += NEAR_MISS.score;
    if (this.combo > 0) this.comboLeft = this.comboTime;
    this.player.heal(this.items.healPerNearMiss);
    this.events.push({ type: 'nearMiss', x, y });
  }

  private stepClock(dt: number): void {
    this.clockWait = Math.max(0, this.clockWait - dt);
    if (this.frozen <= 0) return;
    this.frozen -= dt;
    if (this.frozen <= 0) this.events.push({ type: 'timeResumed' });
  }

  /** The Lost Clapper. Kills made by a toll count towards the next one. */
  private tollBell(): void {
    const copies = this.items.count('bellClapper');
    const { kills, damage, radius } = ITEM.bellClapper;
    if (copies === 0 || this.tollCount < kills) return;
    this.tollCount -= kills;
    this.events.push({ type: 'toll', radius });
    const { x, y } = this.player;
    for (const e of [...this.foes.enemies]) {
      const angle = Math.atan2(e.y - y, e.x - x);
      if (!e.hidden && Math.hypot(e.x - x, e.y - y) <= radius) this.damageEnemy(e, damage * copies, e.x, e.y, angle);
    }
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

  /** Debug only. Shows level-up cards now, with a weapon of the given rarity. */
  offerCards(rarity: Rarity): void {
    if (this.over || this.choice || this.reward) return;
    const pool = WEAPONS.filter((w) => w.rarity === rarity);
    const weapon = pool[Math.floor(this.random() * pool.length)]!;
    this.choice = [{ type: 'weapon', weapon }, ...rollCards(this.player, this.level, this.random).slice(1)];
  }

  /** Debug only. Kills everything on the map, bosses included, with their usual drops. */
  killAll(): void {
    for (const e of [...this.foes.enemies]) this.damageEnemy(e, Infinity, e.x, e.y, 0);
    this.foes.removeDead();
  }

  /** Debug only. */
  hurt(amount: number): void {
    this.hurtPlayer(amount, this.player.x, this.player.y, 0);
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
    this.player.luck += this.rules.luckPerLevel;
    this.choice = rollCards(this.player, this.level, this.random);
    this.events.push({ type: 'levelUp', level: this.level });
  }

  result(): RunResult {
    const { player, waves } = this;
    return {
      score: this.score,
      mode: this.mode,
      level: this.level,
      wave: waves.wave,
      wavesCleared: waves.cleared,
      survivalTime: this.time,
      kills: this.kills,
      damageDealt: this.damageDealt,
      damageTaken: this.damageTaken,
      ownDamage: this.ownDamage,
      bankHits: this.bankHits,
      bankKills: this.bankKills,
      bestCombo: this.bestCombo,
      weapon: this.weapon.name,
      items: this.items.list(),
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
      const next = arenaFor(waves.wave);
      if (this.tour && next !== this.arena) {
        this.travelling = next;
        this.events.push({ type: 'travel', to: next });
        return;
      }
      this.announceWave();
    }
    for (let i = 0; i < tick.spawns; i++) {
      const kind = pickKind(waves.wave, this.random);
      const at = pickSpawn(player, ENEMIES[kind].radius, this.obstacles, this.random);
      this.foes.spawn(kind, waves.wave, at.x, at.y);
    }
    if (tick.cleared) {
      player.heal((player.maxHealth - player.health) * (WAVES.clearHeal + this.items.waveHeal));
      this.gems.pullAll();
      const leaving = this.tour && arenaFor(waves.wave + 1) !== this.arena;
      if (leaving) waves.setBreak(TRAVEL.breakTime);
      this.events.push({ type: 'waveCleared', wave: waves.wave, leaving });
    }
  }

  private announceWave(): void {
    const { wave } = this.waves;
    this.missesThisWave = 0;
    this.events.push({ type: 'waveStarted', wave });
    const boss = bossFor(wave, this.rules);
    if (boss) this.spawnBoss(boss);
  }

  /** Swaps the arena and starts the waiting wave. Loose XP and unopened chests come along. */
  arrive(): void {
    const { player, foes, obstacles } = this;
    if (!this.travelling) return;
    this.arena = this.travelling;
    this.travelling = null;
    obstacles.splice(0, obstacles.length, ...ARENAS[this.arena]);
    foes.clear();
    foes.remap();
    this.bullets.bullets.length = 0;
    player.x = ARENA.spawn.x;
    player.y = ARENA.spawn.y;
    player.vx = player.vy = 0;
    for (const gem of this.gems.gems) {
      gem.x = player.x;
      gem.y = player.y;
    }
    const left = this.chests.splice(0);
    left.forEach(({ tier }, i) => {
      const angle = (i / left.length) * Math.PI * 2;
      const at = { x: player.x + Math.cos(angle) * TRAVEL.chestDistance, y: player.y + Math.sin(angle) * TRAVEL.chestDistance };
      pushOut(at, CHEST.radius, obstacles, ARENA.width, ARENA.height);
      this.dropChest(at.x, at.y, tier);
    });
    this.announceWave();
  }

  private fire(dt: number): void {
    const { player, weapon } = this;
    const { damage, pierce, knockback, accel, homing, pull, look } = weapon;
    const spec = {
      damage, speed: weapon.bulletSpeed, radius: weapon.bulletRadius, pierce, knockback, accel, homing, pull, look,
    };
    for (let shots = this.gun.update(dt, weapon, player.dexterity); shots > 0; shots--) {
      const { shots: copies, fan } = this.rules;
      const aims = Array.from({ length: copies }, (_, i) => player.aim + (i - (copies - 1) / 2) * fan);
      for (const angle of aims.flatMap((aim) => aimPellets(aim, weapon, this.random))) {
        for (let i = 0; i < weapon.barrels; i++) {
          const aside = (i - (weapon.barrels - 1) / 2) * PLAYER.barrelGap;
          const x = player.x - Math.sin(angle) * aside;
          const y = player.y + Math.cos(angle) * aside;
          this.bullets.fire(x, y, angle, spec, PLAYER.muzzle, player, this.foes.enemies, this.bulletEvents);
        }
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
        this.foes.knock(event.enemy, dx, dy, event.knockback);
        const banked = event.bounces > 0;
        const boost = this.items.damage * (banked ? this.items.bankDamage : 1) * (1 + this.items.comboDamage * Math.min(this.combo, BANK.comboCap));
        this.damageEnemy(event.enemy, damage * boost, x, y, Math.atan2(dy, dx), banked);
      } else if (event.type === 'nearMiss') {
        this.rewardNearMiss(x, y);
      }
    }
    this.bulletEvents.length = 0;
  }

  private damageEnemy(enemy: Enemy, damage: number, x: number, y: number, angle: number, banked = false): void {
    if (enemy.health <= 0) return;
    if (banked) this.rewardBankShot(x, y);
    this.damageDealt += Math.min(enemy.health, damage);
    enemy.health -= damage;
    const died = enemy.health <= 0;
    if (died) {
      this.kills++;
      this.tollCount++;
      if (!this.over) this.player.heal(this.items.healPerKill);
      if (banked) {
        this.bankKills++;
        if (!this.over) this.player.heal(this.items.healPerBankShot);
      }
      if (!this.practice) this.dropLoot(enemy, banked ? 1 + BANK.xp : 1);
    }
    this.events.push({ type: died ? 'enemyDied' : 'enemyHit', enemy, x, y, angle });
  }

  private dropLoot(enemy: Enemy, bonus: number): void {
    const xp = enemy.xp * bonus;
    if (!enemy.boss) {
      this.gems.drop(enemy.x, enemy.y, xp);
      return;
    }
    // The fight is won: nothing already in the air may spoil it.
    this.foes.shots.length = 0;
    const { chests } = this.rules;
    for (let i = 0; i < chests; i++) {
      const at = { x: enemy.x + (i - (chests - 1) / 2) * BOSS.chestGap, y: enemy.y };
      if (chests > 1) pushOut(at, CHEST.radius, this.obstacles, ARENA.width, ARENA.height);
      this.dropChest(at.x, at.y, enemy.boss.tier);
    }
    if (enemy.boss.tier === 'mini') {
      this.gems.drop(enemy.x, enemy.y, xp, true);
      return;
    }
    for (let i = 0; i < BOSS.gems; i++) {
      const angle = (i / BOSS.gems) * Math.PI * 2;
      const x = enemy.x + Math.cos(angle) * BOSS.gemScatter;
      const y = enemy.y + Math.sin(angle) * BOSS.gemScatter;
      this.gems.drop(x, y, xp / BOSS.gems);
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
        if (this.items.thorns > 0) {
          this.foes.knock(enemy, -Math.cos(angle), -Math.sin(angle), ITEM.thornCuff.knockback);
          this.damageEnemy(enemy, this.items.thorns, enemy.x, enemy.y, angle + Math.PI);
        }
      } else if (event.type === 'struck') {
        this.hurtPlayer(event.damage, event.x, event.y, Math.atan2(player.y - event.y, player.x - event.x));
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
    const { player, items } = this;
    const amount = player.takeDamage(own ? raw * items.ownDamage * this.rules.ownDamage : raw);
    this.damageTaken += amount;
    if (own) this.ownDamage += amount;
    if (this.practice) player.health = Math.max(player.health, player.maxHealth * TUTORIAL.minHealth);
    this.events.push({ type: 'playerHurt', x, y, angle, amount, own });
    if (this.over && items.count('spareHeartbeat') > 0) {
      items.remove('spareHeartbeat');
      player.health = player.maxHealth * ITEM.spareHeartbeat.revive;
      this.events.push({ type: 'revived' });
    }
    const { below, freeze, recharge } = ITEM.stoppedClock;
    const low = !this.over && player.health < player.maxHealth * below;
    if (low && items.count('stoppedClock') > 0 && this.clockWait <= 0) {
      this.frozen = freeze;
      this.clockWait = recharge;
      this.events.push({ type: 'timeStopped' });
    }
    if (this.over) this.events.push({ type: 'playerDied' });
  }
}
