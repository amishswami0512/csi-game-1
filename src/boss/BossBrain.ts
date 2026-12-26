import { ARENA, BOSS, WAVE_SCALING, WAVES, type BossTier, type EnemyKind } from '../config/balance';
import {
  isPathClear, pushOut, rectSurface, sweepCircleBounds, sweepCircleRect, type Rect, type Vec,
} from '../core/geometry';
import type { Enemy, EnemyEvent, EnemySystem } from '../enemies/EnemySystem';
import type { Player } from '../player/Player';

type Attack = 'charge' | 'ring' | 'summon';

export interface BossState {
  readonly tier: BossTier;
  readonly wave: number;
  readonly chargeDamage: number;
  readonly shotDamage: number;
  phase: 'walk' | 'chargeWindup' | 'charging' | 'stunned' | 'ringWindup' | 'summonWindup';
  /** Time left in this phase, and how long it was to begin with. */
  timer: number;
  duration: number;
  last: Attack | null;
  /** Charge direction, and how far it can go before a wall. */
  angle: number;
  lane: number;
  volleysLeft: number;
  summonsLeft: number;
  /** Where the next zombies will appear. */
  marks: Vec[];
}

const SUMMONED: EnemyKind = 'basic';

/** Runs a boss: walk, warn, attack, repeat. Every attack has a warning the view can draw. */
export class BossBrain {
  constructor(
    private readonly foes: EnemySystem, private readonly obstacles: readonly Rect[], private readonly random: () => number,
  ) {}

  create(tier: BossTier, wave: number): BossState {
    const growth = 1 + WAVE_SCALING.damage * (wave - 1);
    const { gap, maxSummons } = BOSS.tiers[tier];
    return {
      tier, wave, chargeDamage: BOSS.charge.damage * growth, shotDamage: BOSS.ring.damage * growth,
      phase: 'walk', timer: gap, duration: gap, last: null,
      angle: 0, lane: 0, volleysLeft: 0, summonsLeft: maxSummons, marks: [],
    };
  }

  step(e: Enemy, b: BossState, player: Player, dt: number, events: EnemyEvent[]): void {
    b.timer -= dt;
    const done = b.timer <= 0;
    switch (b.phase) {
      case 'walk':
        this.foes.walk(e, player, dt);
        if (done) this.startAttack(e, b, player, events);
        break;
      case 'chargeWindup':
        if (b.timer > BOSS.charge.lock * BOSS.tiers[b.tier].windupFactor) this.aimCharge(e, b, player);
        if (done) {
          this.enter(b, 'charging', BOSS.charge.time);
          events.push({ type: 'bossCharge', enemy: e });
        }
        break;
      case 'charging':
        this.charge(e, b, dt, events);
        break;
      case 'stunned':
        if (done) this.rest(b);
        break;
      case 'ringWindup':
        if (done) this.fireRing(e, b, events);
        break;
      case 'summonWindup':
        if (done) {
          for (const { x, y } of b.marks) {
            if (this.foes.enemies.length < WAVES.maxLive) this.foes.spawn(SUMMONED, b.wave, x, y);
          }
          b.marks = [];
          events.push({ type: 'bossSummon', enemy: e });
          this.rest(b);
        }
        break;
    }
  }

  private enter(b: BossState, phase: BossState['phase'], time: number): void {
    b.phase = phase;
    b.timer = b.duration = time;
  }

  private rest(b: BossState): void {
    this.enter(b, 'walk', BOSS.tiers[b.tier].gap);
  }

  /** Any attack but the last one used, as long as it makes sense right now. */
  private startAttack(e: Enemy, b: BossState, player: Player, events: EnemyEvent[]): void {
    const stats = BOSS.tiers[b.tier];
    const options: Attack[] = ['ring'];
    if (isPathClear(e.x, e.y, player.x, player.y, e.radius - 1, this.obstacles)) options.push('charge');
    if (b.summonsLeft > 0) options.push('summon');
    const fresh = options.filter((o) => o !== b.last);
    const pool = fresh.length > 0 ? fresh : options;
    const attack = pool[Math.floor(this.random() * pool.length)]!;
    b.last = attack;
    e.facing = Math.atan2(player.y - e.y, player.x - e.x);
    if (attack === 'charge') {
      this.aimCharge(e, b, player);
      this.enter(b, 'chargeWindup', BOSS.charge.windup * stats.windupFactor);
    } else if (attack === 'ring') {
      b.angle = e.facing;
      b.volleysLeft = stats.volleys;
      this.enter(b, 'ringWindup', BOSS.ring.windup * stats.windupFactor);
    } else {
      b.summonsLeft--;
      b.marks = this.pickMarks(e, player, stats.summonCount);
      this.enter(b, 'summonWindup', BOSS.summon.windup * stats.windupFactor);
    }
    events.push({ type: 'bossWarn', enemy: e });
  }

  private aimCharge(e: Enemy, b: BossState, player: Player): void {
    b.angle = e.facing = Math.atan2(player.y - e.y, player.x - e.x);
    const dx = Math.cos(b.angle);
    const dy = Math.sin(b.angle);
    const reach = BOSS.charge.speed * BOSS.charge.time;
    let lane = sweepCircleBounds(e.x, e.y, dx, dy, reach, e.radius, ARENA.width, ARENA.height)?.t ?? reach;
    for (const rect of this.obstacles) {
      lane = sweepCircleRect(e.x, e.y, dx, dy, lane, e.radius, rect)?.t ?? lane;
    }
    b.lane = lane;
  }

  /** Runs straight until time is up or a wall stops it. Hitting a wall leaves it open to attack. */
  private charge(e: Enemy, b: BossState, dt: number, events: EnemyEvent[]): void {
    const step = BOSS.charge.speed * dt;
    const fromX = e.x;
    const fromY = e.y;
    e.x += Math.cos(b.angle) * step;
    e.y += Math.sin(b.angle) * step;
    pushOut(e, e.radius, this.obstacles, ARENA.width, ARENA.height);
    const moved = (e.x - fromX) * Math.cos(b.angle) + (e.y - fromY) * Math.sin(b.angle);
    if (moved < step * 0.5) {
      this.enter(b, 'stunned', BOSS.charge.stun);
      events.push({ type: 'bossCrash', enemy: e });
    } else if (b.timer <= 0) {
      this.rest(b);
    }
  }

  private fireRing(e: Enemy, b: BossState, events: EnemyEvent[]): void {
    const slice = (Math.PI * 2) / BOSS.ring.count;
    for (let i = 0; i < BOSS.ring.count; i++) {
      this.foes.fireShot(e.x, e.y, b.angle + slice * i, b.shotDamage, BOSS.ring.speed);
    }
    events.push({ type: 'bossRing', enemy: e });
    b.volleysLeft--;
    if (b.volleysLeft > 0) {
      // The next volley fills the gaps in this one.
      b.angle += slice / 2;
      this.enter(b, 'ringWindup', BOSS.ring.volleyGap);
    } else {
      this.rest(b);
    }
  }

  /** Spots in a circle around the boss, skipping walls and anywhere close to the player. */
  private pickMarks(e: Enemy, player: Player, count: number): Vec[] {
    const { distance, playerGap } = BOSS.summon;
    const turn = this.random() * Math.PI * 2;
    const marks: Vec[] = [];
    for (let i = 0; i < count; i++) {
      const angle = turn + (i / count) * Math.PI * 2;
      const x = e.x + Math.cos(angle) * distance;
      const y = e.y + Math.sin(angle) * distance;
      const room = Math.min(x, y, ARENA.width - x, ARENA.height - y, ...this.obstacles.map((r) => rectSurface(x, y, r).dist));
      if (room > WAVES.spawnClearance * 2 && Math.hypot(x - player.x, y - player.y) > playerGap) marks.push({ x, y });
    }
    return marks;
  }
}
