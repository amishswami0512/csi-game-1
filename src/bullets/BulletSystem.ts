import { ARENA, BULLET, BULLET_AI, type BulletLook } from '../config/balance';
import { sweepCircleBounds, sweepCircleRect, sweepPointCircle, type Rect, type SweepHit } from '../core/geometry';

export interface Bullet {
  x: number;
  y: number;
  /** Unit direction. */
  dx: number;
  dy: number;
  speed: number;
  radius: number;
  damage: number;
  age: number;
  bounces: number;
  /** Distance covered since firing or since the bounce. The trail never reaches past it. */
  travelled: number;
  /** Enemies it may still pass through, and those it already has. */
  pierceLeft: number;
  readonly pierced: Set<Circle>;
  readonly look: BulletLook;
  readonly knockback: number;
  readonly accel: number;
  /** Homing and pull end at the bounce, so a bullet never chases the player. */
  homing: number;
  pull: number;
  /** The player has already dodged this bullet, so it can no longer hit them. */
  dodged: boolean;
}

export interface Circle {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  /** Out of reach, such as a boss underground. Bullets pass over it. */
  readonly hidden?: boolean;
}

/** The bullet as it was at that moment. A live bullet may bounce and change within the same step. */
interface Moment {
  readonly x: number;
  readonly y: number;
  readonly dx: number;
  readonly dy: number;
  readonly radius: number;
  readonly damage: number;
  readonly knockback: number;
}

export type BulletEvent<T extends Circle> = Moment & (
  | { type: 'bounce' | 'break'; nx: number; ny: number }
  | { type: 'expire' | 'hitPlayer' }
  | { type: 'hitEnemy'; enemy: T }
);

const moment = ({ x, y, dx, dy, radius, damage, knockback }: Bullet): Moment =>
  ({ x, y, dx, dy, radius, damage, knockback });

export interface ShotSpec {
  damage: number;
  speed: number;
  radius: number;
  pierce?: number;
  knockback?: number;
  accel?: number;
  homing?: number;
  pull?: number;
  look?: BulletLook;
}

/** Asked at the moment of impact. Returning true means the player slipped past it. */
export type Dodge = (dx: number, dy: number) => boolean;

const neverDodge: Dodge = () => false;

/** A bullet can hurt the player only once it has bounced. */
export const isArmed = (b: Bullet): boolean => b.bounces > 0;

/** Turns a bullet towards the nearest enemy ahead of it. */
function steer(b: Bullet, enemies: readonly Circle[], maxTurn: number): void {
  const heading = Math.atan2(b.dy, b.dx);
  let nearest: number = BULLET_AI.homingRange;
  let turn = 0;
  for (const e of enemies) {
    if (e.hidden) continue;
    const dist = Math.hypot(e.x - b.x, e.y - b.y);
    if (dist >= nearest) continue;
    const off = Math.atan2(e.y - b.y, e.x - b.x) - heading;
    const angle = Math.atan2(Math.sin(off), Math.cos(off));
    if (Math.abs(angle) > BULLET_AI.homingAngle) continue;
    nearest = dist;
    turn = angle;
  }
  const next = heading + Math.max(-maxTurn, Math.min(maxTurn, turn));
  b.dx = Math.cos(next);
  b.dy = Math.sin(next);
}

/** Owns the player's bullets and all the bullet rules. Knows nothing about drawing. */
export class BulletSystem<T extends Circle = Circle> {
  readonly bullets: Bullet[] = [];

  constructor(
    private readonly obstacles: readonly Rect[],
    private readonly dodge: Dodge = neverDodge,
    private readonly width: number = ARENA.width,
    private readonly height: number = ARENA.height,
  ) {}

  /**
   * Fires from the shooter's centre and sweeps out to the muzzle, so a gun
   * poking into a wall hits that wall instead of shooting through it.
   */
  fire(
    x: number, y: number, angle: number, spec: ShotSpec, muzzle: number,
    player: Circle, enemies: readonly T[], events: BulletEvent<T>[],
  ): void {
    const bullet: Bullet = {
      x, y, dx: Math.cos(angle), dy: Math.sin(angle),
      speed: spec.speed, radius: spec.radius, damage: spec.damage,
      age: 0, bounces: 0, travelled: 0, dodged: false,
      pierceLeft: spec.pierce ?? 0, pierced: new Set(), look: spec.look ?? 'round',
      knockback: spec.knockback ?? 0, accel: spec.accel ?? 0, homing: spec.homing ?? 0, pull: spec.pull ?? 0,
    };
    if (this.travel(bullet, muzzle, player, enemies, events)) this.bullets.push(bullet);
  }

  step(dt: number, player: Circle, enemies: readonly T[], events: BulletEvent<T>[]): void {
    let kept = 0;
    for (const b of this.bullets) {
      const time = Math.min(dt, BULLET.lifetime - b.age);
      if (b.homing > 0) steer(b, enemies, b.homing * time);
      b.speed = Math.min(Math.max(b.speed, BULLET_AI.maxSpeed), b.speed + b.accel * time);
      if (!this.travel(b, b.speed * time, player, enemies, events)) continue;
      b.age += dt;
      if (b.age >= BULLET.lifetime) {
        events.push({ type: 'expire', ...moment(b) });
        continue;
      }
      this.bullets[kept++] = b;
    }
    this.bullets.length = kept;
  }

  /** Moves a bullet, resolving contacts in the order they happen. Returns false once it is gone. */
  private travel(
    b: Bullet, distance: number, player: Circle, enemies: readonly T[], events: BulletEvent<T>[],
  ): boolean {
    let left = distance;
    for (;;) {
      const wall = this.nearestSurface(b, left);
      let reach = wall ? wall.t : left;

      let enemy: T | null = null;
      for (const e of enemies) {
        if (e.hidden || b.pierced.has(e)) continue;
        const t = sweepPointCircle(b.x, b.y, b.dx, b.dy, reach, e.x, e.y, e.radius + b.radius);
        if (t !== null && (enemy === null || t < reach)) {
          enemy = e;
          reach = t;
        }
      }
      let hitPlayer = false;
      if (isArmed(b) && !b.dodged) {
        const t = sweepPointCircle(b.x, b.y, b.dx, b.dy, reach, player.x, player.y, player.radius + b.radius);
        if (t !== null && (enemy === null || t < reach)) {
          hitPlayer = true;
          reach = t;
        }
      }

      b.x += b.dx * reach;
      b.y += b.dy * reach;
      b.travelled += reach;
      left -= reach;

      if (hitPlayer) {
        if (this.dodge(b.dx, b.dy)) {
          b.dodged = true;
          continue;
        }
        events.push({ type: 'hitPlayer', ...moment(b) });
        return false;
      }
      if (enemy) {
        events.push({ type: 'hitEnemy', ...moment(b), enemy });
        if (b.pierceLeft <= 0) return false;
        b.pierceLeft--;
        b.pierced.add(enemy);
        continue;
      }
      if (!wall) return true;
      if (b.bounces >= BULLET.maxBounces) {
        events.push({ type: 'break', ...moment(b), nx: wall.nx, ny: wall.ny });
        return false;
      }
      this.bounce(b, wall);
      events.push({ type: 'bounce', ...moment(b), nx: wall.nx, ny: wall.ny });
    }
  }

  private bounce(b: Bullet, hit: SweepHit): void {
    if (hit.corner) {
      b.dx = -b.dx;
      b.dy = -b.dy;
    } else {
      const into = 2 * (b.dx * hit.nx + b.dy * hit.ny);
      const dx = b.dx - into * hit.nx;
      const dy = b.dy - into * hit.ny;
      const len = Math.hypot(dx, dy);
      b.dx = dx / len;
      b.dy = dy / len;
    }
    b.x += hit.nx * BULLET.surfaceGap;
    b.y += hit.ny * BULLET.surfaceGap;
    b.bounces++;
    b.damage *= BULLET.bounceDamageFactor;
    b.travelled = 0;
    b.pierceLeft = b.homing = b.pull = 0;
    b.pierced.clear();
  }

  private nearestSurface(b: Bullet, maxDist: number): SweepHit | null {
    let best = sweepCircleBounds(b.x, b.y, b.dx, b.dy, maxDist, b.radius, this.width, this.height);
    for (const rect of this.obstacles) {
      const hit = sweepCircleRect(b.x, b.y, b.dx, b.dy, best ? best.t : maxDist, b.radius, rect);
      if (hit && (!best || hit.t < best.t)) best = hit;
    }
    return best;
  }
}
