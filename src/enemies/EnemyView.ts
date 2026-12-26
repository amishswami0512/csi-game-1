import type Phaser from 'phaser';
import { ENEMIES, ENEMY_AI, FEEL, RANGED, type EnemyKind } from '../config/balance';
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

function makeTextures(scene: Phaser.Scene): void {
  for (const kind of Object.keys(ART) as EnemyKind[]) {
    const key = `enemy-${kind}`;
    if (scene.textures.exists(key)) continue;
    const half = ENEMIES[kind].radius + PAD;
    const texture = scene.textures.createCanvas(key, half * 2 * DETAIL, half * 2 * DETAIL)!;
    const ctx = texture.getContext();
    ctx.scale(DETAIL, DETAIL);
    ctx.translate(half, half);
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ART[kind](ctx, ENEMIES[kind].radius, css(COLOR[kind]));
    texture.refresh();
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
      const grown = 1 - Math.max(0, e.spawnLeft) / ENEMY_AI.spawnTime;
      const image = this.imageFor(e);
      const { angle, hz } = FEEL.enemyWobble;
      const wobble = e.inPosition ? 0 : Math.sin(time * hz * Math.PI * 2 + this.phaseOf(image)) * angle;
      image.setPosition(e.x, e.y).setRotation(e.facing + wobble);
      image.setScale((0.4 + 0.6 * grown) / DETAIL).setAlpha(0.35 + 0.65 * grown);
      if ((this.flashUntil.get(e) ?? 0) > time) image.setTintFill(COLOR.white);
      else image.clearTint();
      this.under.fillCircle(e.x + 5, e.y + 5, e.radius * grown);
      if (e.windup > 0) this.drawWindup(e);
    }
    for (const s of shots) this.drawShot(s, time);
  }

  private imageFor(e: Enemy): Phaser.GameObjects.Image {
    let image = this.images.get(e);
    if (!image) {
      image = this.scene.add.image(e.x, e.y, `enemy-${e.kind}`).setDepth(DEPTH.enemies);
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
