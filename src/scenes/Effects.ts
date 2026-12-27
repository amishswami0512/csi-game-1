import Phaser from 'phaser';
import { FEEL } from '../config/balance';
import type { Vec } from '../core/geometry';
import { COLOR, FONT } from '../config/theme';
import { DEPTH } from './depth';

interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; color: number }
interface Mark { x: number; y: number; nx: number; ny: number; life: number }
interface Pop { x: number; y: number; radius: number; color: number; life: number }

/** Short-lived sparks, bounce marks and damage numbers. Purely visual. */
export class Effects {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly sparks: Spark[] = [];
  private readonly marks: Mark[] = [];
  private readonly pops: Pop[] = [];
  private readonly waves: Pop[] = [];
  private readonly beams: { from: Vec; to: Vec; width: number; color: number; life: number }[] = [];

  private readonly owed = { points: 0, x: 0, y: 0, wait: 0 };

  constructor(private readonly scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(DEPTH.effects);
  }

  /** Sprays sparks around a direction, within the given spread in radians either way. */
  burst(x: number, y: number, angle: number, spread: number, count: number, color: number): void {
    for (let i = 0; i < count; i++) {
      const a = angle + Phaser.Math.FloatBetween(-spread, spread);
      const speed = Phaser.Math.FloatBetween(FEEL.sparkSpeed.min, FEEL.sparkSpeed.max);
      const life = Phaser.Math.FloatBetween(FEEL.sparkLife.min, FEEL.sparkLife.max);
      this.sparks.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life, max: life, color });
    }
  }

  /** Lights up the stretch of wall a bullet bounced off. */
  bounceMark(x: number, y: number, nx: number, ny: number): void {
    this.marks.push({ x, y, nx, ny, life: FEEL.bounceMark.duration });
  }

  /** A line across the arena that flashes and fades. */
  beam(from: Vec, to: Vec, width: number, color: number): void {
    this.beams.push({ from, to, width, color, life: FEEL.beamTime });
  }

  /** A ring that sweeps out from a point to a set distance. */
  wave(x: number, y: number, radius: number, color: number): void {
    this.waves.push({ x, y, radius, color, life: FEEL.tollTime });
  }

  /** An expanding ring where something died. */
  pop(x: number, y: number, radius: number, color: number): void {
    this.pops.push({ x, y, radius, color, life: FEEL.popTime });
  }

  damageText(x: number, y: number, amount: number, note = ''): void {
    this.floatText(x, y, `-${Math.max(1, Math.round(amount))}${note}`, FEEL.damageText, '#ffffff', '#c22f1d');
  }

  /** Good news about a ricochet, in gold. */
  bankText(x: number, y: number, message: string): void {
    this.floatText(x, y, message, FEEL.bankText, '#ffd97a', '#0f232c');
  }

  /** Points from bank shots. A flurry of them adds up into one label instead of a pile. */
  bankPoints(x: number, y: number, points: number): void {
    this.owed.points += points;
    this.owed.x = x;
    this.owed.y = y;
  }

  private floatText(
    x: number, y: number, message: string, { size, rise, duration }: { size: number; rise: number; duration: number }, color: string, stroke: string,
  ): void {
    const text = this.scene.add
      .text(x, y, message, { fontFamily: FONT, fontSize: size, fontStyle: 'bold', color, stroke, strokeThickness: 6 })
      .setOrigin(0.5)
      .setResolution(this.scene.cameras.main.zoom)
      .setDepth(DEPTH.effects);
    this.scene.tweens.add({
      targets: text, y: y - rise, alpha: { from: 1, to: 0 }, duration: duration * 1000, ease: 'Quad.easeIn',
      onComplete: () => text.destroy(),
    });
  }

  update(dt: number): void {
    const g = this.g.clear();
    this.owed.wait -= dt;
    if (this.owed.points > 0 && this.owed.wait <= 0) {
      this.bankText(this.owed.x, this.owed.y, `+${this.owed.points}`);
      this.owed.points = 0;
      this.owed.wait = FEEL.bankTextGap;
    }
    prune(this.marks, dt);
    prune(this.sparks, dt);
    prune(this.pops, dt);
    prune(this.waves, dt);
    prune(this.beams, dt);
    for (const { from, to, width, color, life } of this.beams) {
      const k = life / FEEL.beamTime;
      g.lineStyle(width * k, color, 0.8 * k).lineBetween(from.x, from.y, to.x, to.y);
      g.lineStyle(width * k * 0.4, COLOR.white, k).lineBetween(from.x, from.y, to.x, to.y);
    }
    for (const w of this.waves) {
      const k = w.life / FEEL.tollTime;
      g.lineStyle(4 + 12 * k, w.color, k).strokeCircle(w.x, w.y, w.radius * (1 - k));
    }
    for (const p of this.pops) {
      const k = p.life / FEEL.popTime;
      g.lineStyle(7 * k, p.color, k).strokeCircle(p.x, p.y, p.radius * (2 - k));
    }
    for (const m of this.marks) {
      const k = m.life / FEEL.bounceMark.duration;
      const half = (FEEL.bounceMark.length / 2) * (0.5 + 0.5 * k);
      g.lineStyle(6 * k, COLOR.danger, k);
      g.lineBetween(m.x - m.ny * half, m.y + m.nx * half, m.x + m.ny * half, m.y - m.nx * half);
    }
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const k = s.life / s.max;
      g.fillStyle(s.color, k).fillCircle(s.x, s.y, 1 + 2 * k);
    }
  }
}

function prune(list: { life: number }[], dt: number): void {
  let kept = 0;
  for (const item of list) {
    item.life -= dt;
    if (item.life > 0) list[kept++] = item;
  }
  list.length = kept;
}
