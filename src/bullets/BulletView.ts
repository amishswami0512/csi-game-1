import Phaser from 'phaser';
import { BULLET, FEEL } from '../config/balance';
import { COLOR } from '../config/theme';
import { DEPTH } from '../scenes/depth';
import { isArmed, type Bullet } from './BulletSystem';

/** Draws bullets. Colour, shape and trail all change on the bounce, so danger never rests on colour alone. */
export class BulletView {
  private readonly g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(DEPTH.bullets);
  }

  draw(bullets: readonly Bullet[], time: number): void {
    this.g.clear();
    for (const b of bullets) {
      const alpha = Phaser.Math.Clamp((BULLET.lifetime - b.age) / FEEL.expiryFade, 0, 1);
      if (isArmed(b)) this.drawBounced(b, alpha, time);
      else this.drawFresh(b, alpha);
    }
  }

  private drawFresh(b: Bullet, alpha: number): void {
    this.trail(b, Math.min(b.travelled, b.speed * FEEL.freshTrail), COLOR.safe, 0.65 * alpha);
    this.g.fillStyle(COLOR.safe, alpha).fillCircle(b.x, b.y, b.radius);
    this.g.fillStyle(COLOR.safeCore, alpha).fillCircle(b.x, b.y, b.radius * 0.6);
  }

  private drawBounced(b: Bullet, alpha: number, time: number): void {
    const pulse = 0.5 + 0.5 * Math.sin(time * FEEL.dangerPulseHz * Math.PI * 2);
    this.trail(b, Math.min(b.travelled, b.speed * FEEL.bouncedTrail), COLOR.danger, 0.7 * alpha);
    this.g.lineStyle(2, COLOR.danger, alpha * (0.4 + 0.5 * pulse));
    this.g.strokeCircle(b.x, b.y, b.radius * (FEEL.dangerRingScale + 0.25 * pulse));
    this.g.fillStyle(COLOR.danger, alpha).fillCircle(b.x, b.y, b.radius * 1.2);
    this.g.fillStyle(COLOR.dangerCore, alpha).fillCircle(b.x, b.y, b.radius * 0.55);
  }

  /** A wedge that narrows to a point behind the bullet. */
  private trail(b: Bullet, length: number, color: number, alpha: number): void {
    const px = -b.dy * b.radius;
    const py = b.dx * b.radius;
    this.g.fillStyle(color, alpha);
    this.g.fillTriangle(b.x + px, b.y + py, b.x - px, b.y - py, b.x - b.dx * length, b.y - b.dy * length);
  }
}
