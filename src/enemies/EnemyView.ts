import type Phaser from 'phaser';
import type { BossState } from '../boss/BossBrain';
import { BOSS, ENEMIES, ENEMY_AI, FEEL, RANGED, type BossTier, type EnemyKind } from '../config/balance';
import { COLOR } from '../config/theme';
import { DEPTH } from '../scenes/depth';
import type { Enemy, EnemyShot } from './EnemySystem';

/** Textures are drawn larger than life so they stay sharp on scaled displays. */
const DETAIL = 3;
const PAD = 14;

type Ctx = CanvasRenderingContext2D;
const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
const INK = css(COLOR.outline);

function shape(ctx: Ctx, fill: string, path: () => void): void {
  ctx.beginPath();
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
}

const eyes = (ctx: Ctx, x: number, gap: number, size: number): void => {
  ctx.fillStyle = INK;
  for (const y of [-gap, gap]) {
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
};

/** Each kind has its own silhouette, facing right. */
const ART: Record<EnemyKind, (ctx: Ctx, r: number, fill: string) => void> = {
  basic(ctx, r, fill) {
    // Arms reaching forwards.
    for (const y of [-r * 0.62, r * 0.62]) shape(ctx, fill, () => ctx.roundRect(2, y - 3.5, r + 5, 7, 3.5));
    shape(ctx, fill, () => ctx.arc(0, 0, r - 1, 0, Math.PI * 2));
    eyes(ctx, r * 0.4, r * 0.32, 2.4);
  },
  fast(ctx, r, fill) {
    // A dart.
    shape(ctx, fill, () => {
      ctx.moveTo(r + 7, 0);
      ctx.lineTo(-r * 0.75, -r);
      ctx.lineTo(-r * 0.3, 0);
      ctx.lineTo(-r * 0.75, r);
      ctx.closePath();
    });
    eyes(ctx, r * 0.35, r * 0.22, 1.9);
  },
  tank(ctx, r, fill) {
    // A slab with heavy shoulders.
    for (const y of [-r * 0.78, r * 0.78]) shape(ctx, fill, () => ctx.roundRect(-r * 0.5, y - 8, r * 1.35, 16, 6));
    shape(ctx, fill, () => ctx.roundRect(-r * 0.82, -r * 0.82, r * 1.64, r * 1.64, 9));
    ctx.strokeRect(-r * 0.45, -r * 0.45, r * 0.6, r * 0.9);
    eyes(ctx, r * 0.52, r * 0.26, 3.2);
  },
  ranged(ctx, r, fill) {
    // A diamond with a barrel.
    shape(ctx, fill, () => ctx.roundRect(0, -5, r + 9, 10, 3));
    shape(ctx, fill, () => {
      ctx.moveTo(r, 0);
      ctx.lineTo(0, -r - 2);
      ctx.lineTo(-r, 0);
      ctx.lineTo(0, r + 2);
      ctx.closePath();
    });
    ctx.fillStyle = css(COLOR.white);
    ctx.beginPath();
    ctx.arc(1, 0, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },
};

/** A horned hulk with a glowing core. The major version wears a crown of spikes. */
function drawBoss(ctx: Ctx, r: number, tier: BossTier): void {
  const body = css(COLOR.boss);
  const trim = css(COLOR.bossTrim);
  const ring = (n: number, radius: number, turn = 0): void => {
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * Math.PI * 2;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * radius, Math.sin(a) * radius);
    }
    ctx.closePath();
  };
  if (tier === 'major') {
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + (i / 8) * Math.PI * 2;
      shape(ctx, trim, () => {
        ctx.moveTo(Math.cos(a - 0.2) * r * 0.85, Math.sin(a - 0.2) * r * 0.85);
        ctx.lineTo(Math.cos(a) * (r + 11), Math.sin(a) * (r + 11));
        ctx.lineTo(Math.cos(a + 0.2) * r * 0.85, Math.sin(a + 0.2) * r * 0.85);
        ctx.closePath();
      });
    }
  }
  for (const side of [-1, 1]) {
    shape(ctx, trim, () => {
      ctx.moveTo(r * 0.45, side * r * 0.85);
      ctx.quadraticCurveTo(r * 1.15, side * r * 0.95, r * 1.25, side * r * 0.3);
      ctx.quadraticCurveTo(r * 0.95, side * r * 0.6, r * 0.7, side * r * 0.5);
      ctx.closePath();
    });
  }
  shape(ctx, body, () => ring(8, r - 1, Math.PI / 8));
  shape(ctx, '#5a2fd0', () => ring(8, r * 0.66, Math.PI / 8));
  shape(ctx, trim, () => ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2));
  shape(ctx, body, () => ctx.arc(0, 0, r * 0.15, 0, Math.PI * 2));
  eyes(ctx, r * 0.68, r * 0.24, 4);
}

function makeTextures(scene: Phaser.Scene): void {
  const make = (key: string, radius: number, draw: (ctx: Ctx) => void): void => {
    if (scene.textures.exists(key)) return;
    const half = radius + PAD;
    const texture = scene.textures.createCanvas(key, half * 2 * DETAIL, half * 2 * DETAIL)!;
    const ctx = texture.getContext();
    ctx.scale(DETAIL, DETAIL);
    ctx.translate(half, half);
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    draw(ctx);
    texture.refresh();
  };
  for (const kind of Object.keys(ART) as EnemyKind[]) {
    make(`enemy-${kind}`, ENEMIES[kind].radius, (ctx) => ART[kind](ctx, ENEMIES[kind].radius, css(COLOR[kind])));
  }
  for (const tier of Object.keys(BOSS.tiers) as BossTier[]) {
    make(`boss-${tier}`, BOSS.tiers[tier].radius, (ctx) => drawBoss(ctx, BOSS.tiers[tier].radius, tier));
  }
}

export class EnemyView {
  private readonly images = new Map<Enemy, Phaser.GameObjects.Image>();
  private readonly flashUntil = new Map<Enemy, number>();
  private readonly under: Phaser.GameObjects.Graphics;
  private readonly over: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene) {
    makeTextures(scene);
    this.under = scene.add.graphics().setDepth(DEPTH.enemies - 1);
    this.over = scene.add.graphics().setDepth(DEPTH.enemyShots);
  }

  flash(enemy: Enemy, time: number): void {
    this.flashUntil.set(enemy, time + FEEL.hitFlash);
  }

  remove(enemy: Enemy): void {
    this.images.get(enemy)?.destroy();
    this.images.delete(enemy);
    this.flashUntil.delete(enemy);
  }

  draw(enemies: readonly Enemy[], shots: readonly EnemyShot[], time: number): void {
    this.under.clear().fillStyle(COLOR.shadow, 0.8);
    this.over.clear();
    for (const e of enemies) {
      const grown = 1 - Math.max(0, e.spawnLeft) / (e.boss ? BOSS.introTime : ENEMY_AI.spawnTime);
      const image = this.imageFor(e);
      const { angle, hz } = FEEL.enemyWobble;
      const wobble = e.inPosition || e.boss ? 0 : Math.sin(time * hz * Math.PI * 2 + this.phaseOf(image)) * angle;
      image.setPosition(e.x, e.y).setRotation(e.facing + wobble);
      image.setScale((0.4 + 0.6 * grown) / DETAIL).setAlpha(0.35 + 0.65 * grown);
      if ((this.flashUntil.get(e) ?? 0) > time) image.setTintFill(COLOR.white);
      else image.clearTint();
      this.under.fillCircle(e.x + 5, e.y + 5, e.radius * grown);
      if (e.windup > 0) this.drawWindup(e);
      if (e.boss) this.drawBossWarning(e, e.boss, image, time);
    }
    for (const s of shots) this.drawShot(s, time);
    if (this.images.size > enemies.length) this.sweep(enemies);
  }

  /** Drops images whose enemy vanished without dying, as when debug mode clears the arena. */
  private sweep(enemies: readonly Enemy[]): void {
    const live = new Set(enemies);
    for (const e of [...this.images.keys()]) if (!live.has(e)) this.remove(e);
  }

  private imageFor(e: Enemy): Phaser.GameObjects.Image {
    let image = this.images.get(e);
    if (!image) {
      image = this.scene.add.image(e.x, e.y, e.boss ? `boss-${e.boss.tier}` : `enemy-${e.kind}`).setDepth(DEPTH.enemies);
      image.setData('phase', Math.random() * Math.PI * 2);
      this.images.set(e, image);
    }
    return image;
  }

  /** Keeps a crowd from swaying in step. */
  private phaseOf(image: Phaser.GameObjects.Image): number {
    return image.getData('phase') as number;
  }

  /** A charge gathering at the barrel warns that a shot is coming. */
  private drawWindup(e: Enemy): void {
    const k = 1 - e.windup / RANGED.windup;
    const x = e.x + Math.cos(e.facing) * (e.radius + 9);
    const y = e.y + Math.sin(e.facing) * (e.radius + 9);
    this.over.fillStyle(COLOR.white, 0.9).fillCircle(x, y, RANGED.shotRadius * k);
    this.over.lineStyle(2, COLOR.enemyShot, k).strokeCircle(x, y, RANGED.shotRadius * (3 - 2 * k));
  }

  /** Every boss attack is announced: a lane for the charge, spokes for the ring, circles for summons. */
  private drawBossWarning(e: Enemy, b: BossState, image: Phaser.GameObjects.Image, time: number): void {
    const { under, over } = this;
    const k = 1 - Math.max(0, b.timer) / b.duration;
    const blink = 0.5 + 0.5 * Math.sin(time * 30);
    if (b.phase === 'chargeWindup') {
      image.x += Math.sin(time * 70) * 2.5 * k;
      const cos = Math.cos(b.angle);
      const sin = Math.sin(b.angle);
      const at = (along: number, side: number) => ({ x: e.x + cos * along - sin * side, y: e.y + sin * along + cos * side });
      const quad = (length: number) => [at(0, -e.radius), at(length, -e.radius), at(length, e.radius), at(0, e.radius)];
      const end = b.lane + e.radius;
      under.fillStyle(COLOR.enemyShot, 0.16).fillPoints(quad(end), true);
      under.fillStyle(COLOR.enemyShot, 0.28).fillPoints(quad(end * k), true);
      under.lineStyle(3, COLOR.enemyShot, 0.9).strokePoints(quad(end), true);
      under.fillStyle(COLOR.shadow, 0.8);
    } else if (b.phase === 'ringWindup') {
      over.lineStyle(4, COLOR.enemyShot, 0.4 + 0.6 * k).strokeCircle(e.x, e.y, e.radius + 60 * (1 - k));
      over.lineStyle(3, COLOR.enemyShot, 0.25 + 0.6 * k);
      for (let i = 0; i < BOSS.ring.count; i++) {
        const a = b.angle + (i / BOSS.ring.count) * Math.PI * 2;
        const from = e.radius + 6;
        const to = from + 46 * k;
        over.lineBetween(e.x + Math.cos(a) * from, e.y + Math.sin(a) * from, e.x + Math.cos(a) * to, e.y + Math.sin(a) * to);
      }
    } else if (b.phase === 'summonWindup') {
      for (const m of b.marks) {
        over.lineStyle(3, COLOR.basic, 0.5 + 0.5 * blink).strokeCircle(m.x, m.y, 20);
        over.fillStyle(COLOR.basic, 0.45).fillCircle(m.x, m.y, 20 * k);
      }
    } else if (b.phase === 'stunned') {
      for (let i = 0; i < 3; i++) {
        const a = time * 5 + (i * Math.PI * 2) / 3;
        over.fillStyle(COLOR.bossTrim).fillCircle(e.x + Math.cos(a) * e.radius * 0.8, e.y + Math.sin(a) * e.radius * 0.45, 5);
      }
    }
  }

  /** Spinning pink diamonds: nothing the player fires has this shape or colour. */
  private drawShot(s: EnemyShot, time: number): void {
    for (const [size, color] of [[12, COLOR.outline], [9, COLOR.enemyShot], [4, COLOR.white]] as const) {
      const c = Math.cos(time * 7) * size;
      const n = Math.sin(time * 7) * size;
      this.over.fillStyle(color);
      this.over.fillTriangle(s.x + c, s.y + n, s.x - n, s.y + c, s.x - c, s.y - n);
      this.over.fillTriangle(s.x + c, s.y + n, s.x + n, s.y - c, s.x - c, s.y - n);
    }
  }
}
