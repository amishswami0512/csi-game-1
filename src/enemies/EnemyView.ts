import type Phaser from 'phaser';
import type { BossState } from '../boss/BossBrain';
import { ARENA, ARENA_ORDER, BOSS, ENEMY_AI, FEEL, RANGED, type ArenaId } from '../config/balance';
import { COLOR } from '../config/theme';
import { lineAcross } from '../core/geometry';
import { DEPTH } from '../scenes/depth';
import { DETAIL, enemyTexture, makeTextures } from './art';
import type { Enemy, EnemyShot } from './EnemySystem';

export class EnemyView {
  /** Decides what new zombies wear. */
  arena: ArenaId = ARENA_ORDER[0]!;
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
      image.setScale((0.4 + 0.6 * grown) / DETAIL).setAlpha((0.35 + 0.65 * grown) * (e.bankOnly ? 0.6 : 1));
      if ((this.flashUntil.get(e) ?? 0) > time) image.setTintFill(COLOR.white);
      else image.clearTint();
      image.setVisible(!e.hidden);
      if (!e.hidden) this.under.fillCircle(e.x + 5, e.y + 5, e.radius * grown);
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
      image = this.scene.add.image(e.x, e.y, e.boss || e.kind === 'boss' ? e.boss!.id : enemyTexture(e.kind, this.arena)).setDepth(DEPTH.enemies);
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

  /** Every boss attack is announced by a pink shape showing where it will land. */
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
    } else {
      this.drawMoreWarnings(e, b, k, image, time);
    }
  }

  /** Pink dotted spokes that show which way shots will leave. */
  private spokes(e: Enemy, angles: readonly number[], length: number, alpha: number): void {
    this.over.lineStyle(3, COLOR.enemyShot, alpha);
    const from = e.radius + 6;
    for (const a of angles) {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      this.over.lineBetween(e.x + c * from, e.y + s * from, e.x + c * (from + length), e.y + s * (from + length));
    }
  }

  /** A circle on the floor that fills until it bursts. */
  private filling(x: number, y: number, radius: number, k: number): void {
    const g = this.under;
    g.fillStyle(COLOR.enemyShot, 0.13).fillCircle(x, y, radius);
    g.fillStyle(COLOR.enemyShot, 0.3).fillCircle(x, y, radius * k);
    g.lineStyle(3, COLOR.enemyShot, 0.9).strokeCircle(x, y, radius);
  }

  private drawMoreWarnings(e: Enemy, b: BossState, k: number, image: Phaser.GameObjects.Image, time: number): void {
    const { under, over } = this;
    if (b.phase === 'fanWindup') {
      const { spread, count } = BOSS.fan;
      const reach = 230;
      under.fillStyle(COLOR.enemyShot, 0.1 + 0.16 * k);
      under.slice(e.x, e.y, reach, b.angle - spread / 2, b.angle + spread / 2).fillPath();
      this.spokes(e, Array.from({ length: count }, (_, i) => b.angle + spread * (i / (count - 1) - 0.5)), 40 + 80 * k, 0.4 + 0.6 * k);
    } else if (b.phase === 'blasting') {
      for (const blast of b.blasts) this.filling(blast.x, blast.y, blast.radius, 1 - Math.max(0, blast.timer) / blast.duration);
    } else if (b.phase === 'sinking') {
      image.setScale(image.scale * (1 - k * 0.75)).setAlpha(1 - k * 0.6);
      over.lineStyle(5, COLOR.wallEdge, 1 - k).strokeCircle(e.x, e.y, e.radius * (0.7 + k * 0.6));
    } else if (b.phase === 'digging') {
      const { lock, radius } = BOSS.burrow;
      if (b.timer <= lock) this.filling(e.x, e.y, radius, 1 - Math.max(0, b.timer) / lock);
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4 + Math.floor(time * 14) * 0.9;
        under.fillStyle(COLOR.wallEdge, 0.9).fillCircle(e.x + Math.cos(a) * (12 + i * 4), e.y + Math.sin(a) * (12 + i * 4), 5);
      }
    } else if (b.phase === 'spiralWindup') {
      const { arms, turn } = BOSS.spiral;
      // Curved arms, bending the way the spiral will turn.
      for (let step = 0; step < 5; step++) {
        const from = e.radius + 8 + step * 22 * k;
        for (let i = 0; i < arms; i++) {
          const a = b.angle + (i / arms) * Math.PI * 2 - step * 0.13 * turn;
          over.fillStyle(COLOR.enemyShot, 0.35 + 0.65 * k).fillCircle(e.x + Math.cos(a) * from, e.y + Math.sin(a) * from, 7 - step);
        }
      }
    } else if (b.phase === 'curtainWindup') {
      const { gap } = BOSS.curtain;
      const r = e.radius + 60;
      over.lineStyle(7, COLOR.enemyShot, 0.35 + 0.6 * k).beginPath();
      over.arc(e.x, e.y, r, b.angle + gap / 2, b.angle + Math.PI * 2 - gap / 2).strokePath();
      // The way out.
      under.fillStyle(COLOR.white, 0.16 + 0.1 * k).slice(e.x, e.y, 260, b.angle - gap / 2, b.angle + gap / 2).fillPath();
    } else if (b.phase === 'verdictWindup') {
      const { halfWidth } = BOSS.verdict;
      for (const l of b.lines) {
        const [p, q] = lineAcross(l.x, l.y, l.angle, ARENA.width, ARENA.height);
        under.lineStyle(halfWidth * 2, COLOR.enemyShot, 0.16).lineBetween(p.x, p.y, q.x, q.y);
        under.lineStyle(halfWidth * 2 * k, COLOR.enemyShot, 0.3).lineBetween(p.x, p.y, q.x, q.y);
      }
      // Walls hide the floor, so the middle of each line is drawn above them too.
      over.lineStyle(3, COLOR.enemyShot, 0.35 + 0.6 * k);
      for (const l of b.lines) {
        const [p, q] = lineAcross(l.x, l.y, l.angle, ARENA.width, ARENA.height);
        over.lineBetween(p.x, p.y, q.x, q.y);
      }
    }
    under.fillStyle(COLOR.shadow, 0.8);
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
