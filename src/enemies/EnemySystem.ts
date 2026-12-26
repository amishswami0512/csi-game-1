import { ARENA, ENEMIES, ENEMY_AI, RANGED, WAVE_SCALING, type EnemyKind } from '../config/balance';
import {
  isPathClear, pushOut, sweepCircleBounds, sweepCircleRect, sweepPointCircle, type Rect,
} from '../core/geometry';
import type { Player } from '../player/Player';
import { FlowField } from './FlowField';

export interface Enemy {
  readonly kind: EnemyKind;
  readonly radius: number;
  readonly maxHealth: number;
  readonly speed: number;
  readonly damage: number;
  x: number;
  y: number;
  health: number;
  facing: number;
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
  damage: number;
  age: number;
}

export type EnemyEvent =
  | { type: 'contact'; enemy: Enemy }
  | { type: 'shotFired' | 'shotHit' | 'shotBroke'; shot: EnemyShot };

/** Wall checks use a slightly smaller body, so brushing along a wall does not count as blocked. */
const SKIN = 0.5;

export function scaleForWave(kind: EnemyKind, wave: number): { health: number; damage: number; speed: number } {
  const base = ENEMIES[kind];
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
  private readonly flow: FlowField;

  constructor(private readonly obstacles: readonly Rect[], private readonly random: () => number = Math.random) {
    this.flow = new FlowField(obstacles, ARENA.width, ARENA.height);
  }

  spawn(kind: EnemyKind, wave: number, x: number, y: number): Enemy {
    const { health, damage, speed } = scaleForWave(kind, wave);
    const enemy: Enemy = {
      kind, x, y, health, maxHealth: health, damage, speed,
      radius: ENEMIES[kind].radius, facing: 0,
      spawnLeft: ENEMY_AI.spawnTime, contactWait: 0,
      thinkWait: this.random() * ENEMY_AI.thinkTime, goalX: x, goalY: y,
      inPosition: false, shotWait: this.random() * RANGED.cooldown, windup: 0,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  removeDead(): void {
    let kept = 0;
    for (const e of this.enemies) if (e.health > 0) this.enemies[kept++] = e;
    this.enemies.length = kept;
  }

  step(dt: number, player: Player, events: EnemyEvent[]): void {
    this.flow.update(player.x, player.y);
    for (const e of this.enemies) {
      if (e.spawnLeft > 0) {
        e.spawnLeft -= dt;
        e.facing = Math.atan2(player.y - e.y, player.x - e.x);
        continue;
      }
      this.think(e, player, dt);
      this.move(e, dt);
      if (e.kind === 'ranged') this.aim(e, player, dt, events);
    }
    this.separate(player);
    for (const e of this.enemies) {
      e.contactWait -= dt;
      if (e.spawnLeft > 0 || e.contactWait > 0) continue;
      const reach = e.radius + player.radius + ENEMY_AI.contactReach;
      if (e.kind !== 'ranged' && Math.hypot(player.x - e.x, player.y - e.y) <= reach) {
        e.contactWait = ENEMY_AI.contactCooldown;
        events.push({ type: 'contact', enemy: e });
      }
    }
    this.stepShots(dt, player, events);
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
    const path = this.flow.path(e.x, e.y, ENEMY_AI.pathLookahead);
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
      const shot: EnemyShot = { x: e.x, y: e.y, dx: Math.cos(angle), dy: Math.sin(angle), damage: e.damage, age: 0 };
      this.shots.push(shot);
      events.push({ type: 'shotFired', shot });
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
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j]!;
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
      if (dist < min && dist > 1e-6) {
        e.x = player.x + (dx / dist) * min;
        e.y = player.y + (dy / dist) * min;
      }
      pushOut(e, e.radius, this.obstacles, ARENA.width, ARENA.height);
    }
  }

  private stepShots(dt: number, player: Player, events: EnemyEvent[]): void {
    let kept = 0;
    for (const s of this.shots) {
      const dist = RANGED.shotSpeed * dt;
      const r = RANGED.shotRadius;
      let wall = sweepCircleBounds(s.x, s.y, s.dx, s.dy, dist, r, ARENA.width, ARENA.height);
      for (const rect of this.obstacles) {
        const hit = sweepCircleRect(s.x, s.y, s.dx, s.dy, wall ? wall.t : dist, r, rect);
        if (hit) wall = hit;
      }
      const reach = wall ? wall.t : dist;
      const playerAt = sweepPointCircle(s.x, s.y, s.dx, s.dy, reach, player.x, player.y, player.radius + r);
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
