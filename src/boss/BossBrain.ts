import { ARENA, BOSS, BOSSES, WAVE_SCALING, WAVES, type BossAttack, type BossId, type BossTier } from '../config/balance';
import {
  isPathClear, pushOut, rectSurface, sweepCircleBounds, sweepCircleRect, type Rect, type Vec,
} from '../core/geometry';
import type { Enemy, EnemyEvent, EnemySystem } from '../enemies/EnemySystem';
import type { Player } from '../player/Player';

/** A circle that fills up, then bursts. */
export interface Blast extends Vec {
  readonly radius: number;
  readonly damage: number;
  readonly duration: number;
  timer: number;
}

/** A line across the whole arena, through a point. */
export interface Line extends Vec {
  readonly angle: number;
}

export type BossEvent =
  | {
    type: 'bossWarn' | 'bossCharge' | 'bossRing' | 'bossSummon' | 'bossCrash' | 'bossShot' | 'bossDig';
    enemy: Enemy;
  }
  | { type: 'bossBlast'; enemy: Enemy; x: number; y: number; radius: number }
  | { type: 'bossVerdict'; enemy: Enemy; lines: readonly Line[] };

export interface BossState {
  readonly id: BossId;
  readonly tier: BossTier;
  readonly wave: number;
  readonly chargeDamage: number;
  readonly shotDamage: number;
  /** Damage multiplier for this wave. */
  readonly growth: number;
  phase:
    | 'walk' | 'chargeWindup' | 'charging' | 'stunned' | 'ringWindup' | 'summonWindup' | 'fanWindup' | 'blasting'
    | 'sinking' | 'digging' | 'spiralWindup' | 'spiralling' | 'curtainWindup' | 'verdictWindup';
  /** Time left in this phase, and how long it was to begin with. */
  timer: number;
  duration: number;
  last: BossAttack | null;
  /** Tests only: always use this attack. */
  only?: BossAttack;
  /** Direction of the current attack, and how far a charge can go before a wall. */
  angle: number;
  lane: number;
  volleysLeft: number;
  summonsLeft: number;
  /** Where the next zombies will appear. */
  marks: Vec[];
  blasts: Blast[];
  lines: Line[];
  /** Blasts still to place, or time until the next shot of a spiral. */
  toPlace: number;
  nextIn: number;
}

/** Runs a boss: walk, warn, attack, repeat. Every attack has a warning the view can draw. */
export class BossBrain {
  constructor(
    private readonly foes: EnemySystem, private readonly obstacles: readonly Rect[], private readonly random: () => number,
  ) {}

  create(id: BossId, wave: number): BossState {
    const { tier } = BOSSES[id];
    const growth = 1 + WAVE_SCALING.damage * (wave - 1);
    const { gap, maxSummons } = BOSS.tiers[tier];
    return {
      id, tier, wave, growth, chargeDamage: BOSS.charge.damage * growth, shotDamage: BOSS.ring.damage * growth,
      phase: 'walk', timer: gap, duration: gap, last: null,
      angle: 0, lane: 0, volleysLeft: 0, summonsLeft: maxSummons, marks: [],
      blasts: [], lines: [], toPlace: 0, nextIn: 0,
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
            if (this.foes.enemies.length < this.foes.rules.maxLive) this.foes.spawn(BOSSES[b.id].summons, b.wave, x, y);
          }
          b.marks = [];
          events.push({ type: 'bossSummon', enemy: e });
          this.rest(b);
        }
        break;
      case 'fanWindup':
        if (done) this.fireFan(e, b, player, events);
        break;
      case 'blasting':
        this.stepBlasts(e, b, player, dt, events);
        break;
      case 'sinking':
        if (done) {
          e.hidden = true;
          this.enter(b, 'digging', BOSS.burrow.travel);
        }
        break;
      case 'digging':
        this.dig(e, b, player, events);
        break;
      case 'spiralWindup':
        if (done) {
          this.enter(b, 'spiralling', BOSS.spiral.time);
          b.nextIn = 0;
        }
        break;
      case 'spiralling':
        this.spiral(e, b, dt, events);
        break;
      case 'curtainWindup':
        if (done) this.fireCurtain(e, b, events);
        break;
      case 'verdictWindup':
        if (done) this.strikeLines(e, b, player, events);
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
    const usable = (a: BossAttack): boolean => {
      if (a === 'charge') return isPathClear(e.x, e.y, player.x, player.y, e.radius - 1, this.obstacles);
      return a !== 'summon' || b.summonsLeft > 0;
    };
    const options = BOSSES[b.id].attacks.filter(usable);
    const fresh = options.filter((o) => o !== b.last);
    const pool = fresh.length > 0 ? fresh : options;
    const attack = b.only ?? pool[Math.floor(this.random() * pool.length)]!;
    b.last = attack;
    e.facing = Math.atan2(player.y - e.y, player.x - e.x);
    b.angle = e.facing;
    const warn = (phase: BossState['phase'], time: number): void => this.enter(b, phase, time * stats.windupFactor);
    switch (attack) {
      case 'charge':
        this.aimCharge(e, b, player);
        warn('chargeWindup', BOSS.charge.windup);
        break;
      case 'ring':
        b.volleysLeft = stats.volleys;
        warn('ringWindup', BOSS.ring.windup);
        break;
      case 'summon':
        b.summonsLeft--;
        b.marks = this.pickMarks(e, player, stats.summonCount);
        warn('summonWindup', BOSS.summon.windup);
        break;
      case 'fan':
        b.volleysLeft = stats.volleys + 1;
        warn('fanWindup', BOSS.fan.windup);
        break;
      case 'scatter':
        this.scatter(b, player);
        break;
      case 'chase':
        b.toPlace = BOSS.blast.chaseCount;
        b.nextIn = 0;
        this.enter(b, 'blasting', 1);
        break;
      case 'burrow':
        this.enter(b, 'sinking', BOSS.burrow.sink);
        events.push({ type: 'bossDig', enemy: e });
        break;
      case 'spiral':
        warn('spiralWindup', BOSS.spiral.windup);
        break;
      case 'curtain':
        b.volleysLeft = BOSS.curtain.rings;
        b.angle += (this.random() - 0.5) * BOSS.curtain.shift;
        warn('curtainWindup', BOSS.curtain.windup);
        break;
      case 'verdict':
        b.volleysLeft = BOSS.verdict.rounds;
        this.drawLines(b, player);
        break;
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

  private fireFan(e: Enemy, b: BossState, player: Player, events: EnemyEvent[]): void {
    const { count, spread, speed, damage, volleyGap } = BOSS.fan;
    for (let i = 0; i < count; i++) {
      this.foes.fireShot(e.x, e.y, b.angle + spread * (i / (count - 1) - 0.5), damage * b.growth, speed);
    }
    events.push({ type: 'bossRing', enemy: e });
    if (--b.volleysLeft <= 0) return this.rest(b);
    b.angle = e.facing = Math.atan2(player.y - e.y, player.x - e.x);
    this.enter(b, 'fanWindup', volleyGap);
  }

  private addBlast(b: BossState, x: number, y: number, delay: number): void {
    const { radius, fuse, damage } = BOSS.blast;
    const duration = fuse + delay;
    b.blasts.push({ x, y, radius, damage: damage * b.growth, timer: duration, duration });
  }

  /** One circle on the player and a loose ring around, with room to slip out between them. */
  private scatter(b: BossState, player: Player): void {
    const { scatterCount, scatterDistance, scatterDelay } = BOSS.blast;
    const turn = this.random() * Math.PI * 2;
    this.addBlast(b, player.x, player.y, 0);
    for (let i = 0; i < scatterCount; i++) {
      const a = turn + (i / scatterCount) * Math.PI * 2;
      this.addBlast(b, player.x + Math.cos(a) * scatterDistance, player.y + Math.sin(a) * scatterDistance, (i + 1) * scatterDelay);
    }
    b.toPlace = 0;
    this.enter(b, 'blasting', 1);
  }

  /** The centre of the player must be inside, so a near miss never counts. */
  private burst(e: Enemy, at: Omit<Blast, 'timer' | 'duration'>, player: Player, events: EnemyEvent[]): void {
    const { x, y, radius, damage } = at;
    events.push({ type: 'bossBlast', enemy: e, x, y, radius });
    if (Math.hypot(player.x - x, player.y - y) <= radius) events.push({ type: 'struck', damage, x, y });
  }

  private stepBlasts(e: Enemy, b: BossState, player: Player, dt: number, events: EnemyEvent[]): void {
    b.nextIn -= dt;
    if (b.toPlace > 0 && b.nextIn <= 0) {
      b.toPlace--;
      b.nextIn = BOSS.blast.chaseGap;
      this.addBlast(b, player.x, player.y, 0);
    }
    for (const blast of b.blasts) {
      blast.timer -= dt;
      if (blast.timer <= 0) this.burst(e, blast, player, events);
    }
    b.blasts = b.blasts.filter((x) => x.timer > 0);
    if (b.blasts.length === 0 && b.toPlace === 0) this.rest(b);
  }

  /** Follows the player from below, settles on a spot, then bursts out of it. */
  private dig(e: Enemy, b: BossState, player: Player, events: EnemyEvent[]): void {
    const { lock, radius, damage, shards, stun } = BOSS.burrow;
    if (b.timer > lock) {
      e.x = player.x;
      e.y = player.y;
      pushOut(e, e.radius, this.obstacles, ARENA.width, ARENA.height);
    }
    if (b.timer > 0) return;
    e.hidden = false;
    this.burst(e, { x: e.x, y: e.y, radius, damage: damage * b.growth }, player, events);
    for (let i = 0; i < shards; i++) {
      this.foes.fireShot(e.x, e.y, b.angle + (i / shards) * Math.PI * 2, b.shotDamage, BOSS.ring.speed);
    }
    this.enter(b, 'stunned', stun);
  }

  private spiral(e: Enemy, b: BossState, dt: number, events: EnemyEvent[]): void {
    const { arms, interval, turn, speed, damage } = BOSS.spiral;
    b.angle += turn * dt;
    e.facing = b.angle;
    b.nextIn -= dt;
    if (b.nextIn <= 0) {
      b.nextIn += interval;
      for (let i = 0; i < arms; i++) {
        this.foes.fireShot(e.x, e.y, b.angle + (i / arms) * Math.PI * 2, damage * b.growth, speed);
      }
      events.push({ type: 'bossShot', enemy: e });
    }
    if (b.timer <= 0) this.rest(b);
  }

  /** b.angle points at the middle of the opening. */
  private fireCurtain(e: Enemy, b: BossState, events: EnemyEvent[]): void {
    const { count, gap, shift, ringGap, speed, damage } = BOSS.curtain;
    for (let i = 0; i < count; i++) {
      const from = gap / 2 + ((Math.PI * 2 - gap) * (i + 0.5)) / count;
      this.foes.fireShot(e.x, e.y, b.angle + from, damage * b.growth, speed);
    }
    events.push({ type: 'bossRing', enemy: e });
    if (--b.volleysLeft <= 0) return this.rest(b);
    b.angle += this.random() < 0.5 ? -shift : shift;
    this.enter(b, 'curtainWindup', ringGap);
  }

  private drawLines(b: BossState, { x, y }: Player): void {
    const angle = this.random() * Math.PI;
    b.lines = [angle, angle + Math.PI / 2].map((a) => ({ x, y, angle: a }));
    this.enter(b, 'verdictWindup', BOSS.verdict.windup);
  }

  private strikeLines(e: Enemy, b: BossState, player: Player, events: EnemyEvent[]): void {
    const { halfWidth, damage } = BOSS.verdict;
    events.push({ type: 'bossVerdict', enemy: e, lines: b.lines });
    const hit = b.lines.find((l) =>
      Math.abs((player.x - l.x) * Math.sin(l.angle) - (player.y - l.y) * Math.cos(l.angle)) <= halfWidth);
    if (hit) events.push({ type: 'struck', damage: damage * b.growth, x: player.x, y: player.y });
    b.lines = [];
    if (--b.volleysLeft > 0) this.drawLines(b, player);
    else this.rest(b);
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
