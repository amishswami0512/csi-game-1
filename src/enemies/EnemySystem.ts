import { BossBrain, type BossEvent, type BossState } from '../boss/BossBrain';
import type { Dodge } from '../bullets/BulletSystem';
import { ARENA, BOSS, BOSSES, ENEMIES, ENEMY_AI, KNOCKBACK_TIME, MAX_BOSS_RADIUS, RANGED, WAVE_SCALING, type BossId, type EnemyKind, MODES, type ModeRules } from '../config/balance';
import {
  isPathClear, pushOut, sweepCircleBounds, sweepCircleRect, sweepPointCircle, type Rect,
} from '../core/geometry';
import type { Player } from '../player/Player';
import { FlowField } from './FlowField';

export interface Enemy {
  readonly kind: EnemyKind | 'boss';
  readonly xp: number;
  /** Set only for bosses. */
  readonly boss: BossState | null;
  readonly radius: number;
  /** Underground: cannot be hit, touch the player or be seen. */
  hidden: boolean;
  /** A tutorial ghost: only bounced bullets touch it. */
  bankOnly?: boolean;
  readonly maxHealth: number;
  readonly speed: number;
  readonly damage: number;
  x: number;
  y: number;
  health: number;
  facing: number;
  /** Sliding speed left over from being knocked back. */
  pushX: number;
  pushY: number;
  spawnLeft: number;
  contactWait: number;
  thinkWait: number;
  goalX: number;
  goalY: number;
  /** Ranged only: stopped with a clear line of fire. */
  inPosition: boolean;
  shotWait: number;
  /** Ranged only: time left before the shot leaves. Zero when not winding up. */
  windup: number;
}

export interface EnemyShot {
  x: number;
  y: number;
  dx: number;
  dy: number;
  speed: number;
  damage: number;
  age: number;
  dodged: boolean;
}

export type EnemyEvent =
  | { type: 'contact'; enemy: Enemy; damage: number }
  | BossEvent
  /** A blast or line caught the player. */
  | { type: 'struck'; damage: number; x: number; y: number }
  | { type: 'shotFired' | 'shotHit' | 'shotBroke'; shot: EnemyShot };

/** Wall checks use a slightly smaller body, so brushing along a wall does not count as blocked. */
const SKIN = 0.5;

interface Scaled { health: number; damage: number; speed: number }

export function scaleForWave(base: Scaled, wave: number): Scaled {
  const n = wave - 1;
  return {
    health: base.health * (1 + WAVE_SCALING.health * n),
    damage: base.damage * (1 + WAVE_SCALING.damage * n),
    speed: base.speed * (1 + Math.min(WAVE_SCALING.maxSpeedBonus, WAVE_SCALING.speed * n)),
  };
}

/** Moves enemies and their shots, and reports whatever touches the player. */
export class EnemySystem {
  readonly enemies: Enemy[] = [];
  readonly shots: EnemyShot[] = [];
  /** Zombies this close to the player walk slower. Bosses do not. */
  slow = { radius: 0, factor: 1 };
  private flow!: FlowField;
  /** Bosses are wide, so they path with more room around walls. */
  private bossFlow!: FlowField;
  private readonly brain: BossBrain;

  constructor(private readonly obstacles: readonly Rect[], private readonly random: () => number = Math.random, readonly rules: ModeRules = MODES.normal) {
    this.remap();
    this.brain = new BossBrain(this, obstacles, random);
  }

  /** Works out the paths again. Needed whenever the obstacles change. */
  remap(): void {
    this.flow = new FlowField(this.obstacles, ARENA.width, ARENA.height);
    this.bossFlow = new FlowField(this.obstacles, ARENA.width, ARENA.height, MAX_BOSS_RADIUS);
  }

  spawn(kind: EnemyKind, wave: number, x: number, y: number): Enemy {
    const { radius, xp } = ENEMIES[kind];
    return this.add({ kind, xp, radius, boss: null }, scaleForWave(ENEMIES[kind], wave), ENEMY_AI.spawnTime, x, y);
  }

  spawnBoss(id: BossId, wave: number, x: number, y: number): Enemy {
    const { tier, radius, speed } = BOSSES[id];
    const { xp, healthFactor } = BOSS.tiers[tier];
    const base = { health: BOSS.health * healthFactor, damage: BOSS.contactDamage, speed };
    const boss = this.brain.create(id, wave);
    return this.add({ kind: 'boss', xp, radius, boss }, scaleForWave(base, wave), BOSS.introTime, x, y);
  }

  fireShot(x: number, y: number, angle: number, damage: number, speed: number): EnemyShot {
    const shot = { x, y, dx: Math.cos(angle), dy: Math.sin(angle), damage, speed, age: 0, dodged: false };
    this.shots.push(shot);
    return shot;
  }

  private add(
    who: Pick<Enemy, 'kind' | 'xp' | 'radius' | 'boss'>, { health, damage, speed }: Scaled,
    spawnTime: number, x: number, y: number,
  ): Enemy {
    const enemy: Enemy = {
      ...who, x, y, health, maxHealth: health, damage, speed, facing: 0, hidden: false, pushX: 0, pushY: 0,
      spawnLeft: spawnTime, contactWait: 0,
      thinkWait: this.random() * ENEMY_AI.thinkTime, goalX: x, goalY: y,
      inPosition: false, shotWait: this.random() * RANGED.cooldown, windup: 0,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  clear(): void {
    this.enemies.length = this.shots.length = 0;
  }

  /** Shoves an enemy. Heavy ones move less, and bosses not at all. */
  knock(e: Enemy, dx: number, dy: number, speed: number): void {
    if (e.boss || speed <= 0) return;
    const share = Math.min(1, (ENEMIES.basic.radius / e.radius) ** 2);
    e.pushX = dx * speed * share;
    e.pushY = dy * speed * share;
  }

  /** Drags everything but bosses towards a point. */
  drag(x: number, y: number, range: number, distance: number): void {
    for (const e of this.enemies) {
      const dist = Math.hypot(x - e.x, y - e.y);
      if (e.boss || dist > range || dist < 1) continue;
      const move = Math.min(dist, distance);
      e.x += ((x - e.x) / dist) * move;
      e.y += ((y - e.y) / dist) * move;
    }
  }

  removeDead(): void {
    let kept = 0;
    for (const e of this.enemies) if (e.health > 0) this.enemies[kept++] = e;
    this.enemies.length = kept;
  }

  step(dt: number, player: Player, events: EnemyEvent[], dodge: Dodge = () => false): void {
    this.flow.update(player.x, player.y);
    if (this.enemies.some((e) => e.boss)) this.bossFlow.update(player.x, player.y);
    // A boss may summon while this loop runs, so only the enemies already here take a turn.
    for (const e of [...this.enemies]) {
      if (e.spawnLeft > 0) {
        e.spawnLeft -= dt;
        e.facing = Math.atan2(player.y - e.y, player.x - e.x);
        continue;
      }
      if (e.boss) {
        this.brain.step(e, e.boss, player, dt, events);
        continue;
      }
      const slowed = Math.hypot(player.x - e.x, player.y - e.y) <= this.slow.radius;
      this.walk(e, player, slowed ? dt * this.slow.factor : dt);
      if (e.kind === 'ranged') this.aim(e, player, dt, events);
    }
    const slide = Math.exp(-dt / KNOCKBACK_TIME);
    for (const e of this.enemies) {
      e.x += e.pushX * dt;
      e.y += e.pushY * dt;
      e.pushX *= slide;
      e.pushY *= slide;
    }
    this.separate(player);
    for (const e of this.enemies) {
      e.contactWait -= dt;
      if (e.hidden || e.spawnLeft > 0 || e.contactWait > 0) continue;
      const reach = e.radius + player.radius + ENEMY_AI.contactReach;
      if (e.kind !== 'ranged' && Math.hypot(player.x - e.x, player.y - e.y) <= reach) {
        e.contactWait = ENEMY_AI.contactCooldown;
        const charging = e.boss?.phase === 'charging';
        events.push({ type: 'contact', enemy: e, damage: charging ? e.boss!.chargeDamage : e.damage });
      }
    }
    this.stepShots(dt, player, events, dodge);
  }

  walk(e: Enemy, player: Player, dt: number): void {
    this.think(e, player, dt);
    this.move(e, dt);
  }

  /** Picks where to walk: straight at the player if possible, otherwise the furthest visible path cell. */
  private think(e: Enemy, player: Player, dt: number): void {
    e.thinkWait -= dt;
    if (e.thinkWait > 0) return;
    e.thinkWait = ENEMY_AI.thinkTime;
    const r = e.radius - SKIN;
    e.inPosition = false;
    if (isPathClear(e.x, e.y, player.x, player.y, r, this.obstacles)) {
      e.goalX = player.x;
      e.goalY = player.y;
      e.inPosition = e.kind === 'ranged' && Math.hypot(player.x - e.x, player.y - e.y) <= RANGED.range;
      return;
    }
    const path = (e.boss ? this.bossFlow : this.flow).path(e.x, e.y, ENEMY_AI.pathLookahead);
    let goal = path[0] ?? player;
    for (const p of path) {
      if (!isPathClear(e.x, e.y, p.x, p.y, r, this.obstacles)) break;
      goal = p;
    }
    e.goalX = goal.x;
    e.goalY = goal.y;
  }

  private move(e: Enemy, dt: number): void {
    if (e.inPosition || e.windup > 0) return;
    const dx = e.goalX - e.x;
    const dy = e.goalY - e.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) {
      e.thinkWait = 0;
      return;
    }
    const step = Math.min(dist, e.speed * dt);
    e.x += (dx / dist) * step;
    e.y += (dy / dist) * step;
    const turn = Math.atan2(dy, dx) - e.facing;
    e.facing += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 12);
  }

  private aim(e: Enemy, player: Player, dt: number, events: EnemyEvent[]): void {
    e.shotWait -= dt;
    const angle = Math.atan2(player.y - e.y, player.x - e.x);
    if (e.windup > 0) {
      e.facing = angle;
      e.windup -= dt;
      if (e.windup > 0) return;
      e.windup = 0;
      e.shotWait = RANGED.cooldown;
      const { enemyShots, fan } = this.rules;
      for (let i = 0; i < enemyShots; i++) {
        const turn = (i - (enemyShots - 1) / 2) * fan;
        events.push({ type: 'shotFired', shot: this.fireShot(e.x, e.y, angle + turn, e.damage, RANGED.shotSpeed) });
      }
    } else if (e.inPosition) {
      e.facing = angle;
      if (e.shotWait <= 0) e.windup = RANGED.windup;
    }
  }

  /** Keeps bodies apart. Bigger enemies shove smaller ones, and nobody shoves the player. */
  private separate(player: Player): void {
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i]!;
      if (a.hidden) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j]!;
        if (b.hidden) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.radius + b.radius;
        const sq = dx * dx + dy * dy;
        if (sq >= min * min) continue;
        const dist = Math.sqrt(sq);
        const nx = dist > 1e-6 ? dx / dist : 1;
        const ny = dist > 1e-6 ? dy / dist : 0;
        const push = (min - dist) * ENEMY_AI.separation;
        const shareA = (b.radius * b.radius) / (a.radius * a.radius + b.radius * b.radius);
        a.x -= nx * push * shareA;
        a.y -= ny * push * shareA;
        b.x += nx * push * (1 - shareA);
        b.y += ny * push * (1 - shareA);
      }
    }
    for (const e of list) {
      const dx = e.x - player.x;
      const dy = e.y - player.y;
      const min = e.radius + player.radius;
      const dist = Math.hypot(dx, dy);
      if (!e.hidden && dist < min && dist > 1e-6) {
        e.x = player.x + (dx / dist) * min;
        e.y = player.y + (dy / dist) * min;
      }
      pushOut(e, e.radius, this.obstacles, ARENA.width, ARENA.height);
    }
  }

  private stepShots(dt: number, player: Player, events: EnemyEvent[], dodge: Dodge): void {
    let kept = 0;
    for (const s of this.shots) {
      const dist = s.speed * dt;
      const r = RANGED.shotRadius;
      let wall = sweepCircleBounds(s.x, s.y, s.dx, s.dy, dist, r, ARENA.width, ARENA.height);
      for (const rect of this.obstacles) {
        const hit = sweepCircleRect(s.x, s.y, s.dx, s.dy, wall ? wall.t : dist, r, rect);
        if (hit) wall = hit;
      }
      const reach = wall ? wall.t : dist;
      let playerAt = s.dodged ? null : sweepPointCircle(s.x, s.y, s.dx, s.dy, reach, player.x, player.y, player.radius + r);
      if (playerAt !== null && dodge(s.dx, s.dy)) {
        s.dodged = true;
        playerAt = null;
      }
      const travel = playerAt ?? reach;
      s.x += s.dx * travel;
      s.y += s.dy * travel;
      s.age += dt;
      if (playerAt !== null) events.push({ type: 'shotHit', shot: s });
      else if (wall || s.age >= RANGED.shotLifetime) events.push({ type: 'shotBroke', shot: s });
      else this.shots[kept++] = s;
    }
    this.shots.length = kept;
  }
}
