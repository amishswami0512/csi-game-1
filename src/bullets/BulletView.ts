import Phaser from 'phaser';
import { FEEL } from '../config/balance';
import { COLOR } from '../config/theme';
import { DEPTH } from '../scenes/depth';
import { isArmed, type Bullet } from './BulletSystem';

/** Draws bullets. Colour, shape and trail all change on the bounce, so danger never rests on colour alone. */
export class BulletView {
  private readonly g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(DEPTH.bullets);
  }

  draw(bullets: readonly Bullet[], time: number, lifetime: number): void {
    this.g.clear();
    for (const b of bullets) {
      const alpha = Phaser.Math.Clamp((lifetime - b.age) / FEEL.expiryFade, 0, 1);
      if (isArmed(b)) this.drawBounced(b, alpha, time);
      else this.drawFresh(b, alpha);
    }
  }

  private drawFresh(b: Bullet, alpha: number): void {
    const reach = b.look === 'comet' ? FEEL.freshTrail * 2.5 : FEEL.freshTrail;
    this.trail(b, Math.min(b.travelled, b.speed * reach), COLOR.safe, 0.65 * alpha);
    if (b.look === 'void') this.drawVoid(b, COLOR.safe, alpha);
    else if (b.look === 'bolt') this.drawBolt(b, COLOR.safe, COLOR.safeCore, alpha);
    else {
      this.g.fillStyle(COLOR.safe, alpha).fillCircle(b.x, b.y, b.radius);
      this.g.fillStyle(COLOR.safeCore, alpha).fillCircle(b.x, b.y, b.radius * 0.6);
    }
  }

  private drawBounced(b: Bullet, alpha: number, time: number): void {
    const pulse = 0.5 + 0.5 * Math.sin(time * FEEL.dangerPulseHz * Math.PI * 2);
    this.trail(b, Math.min(b.travelled, b.speed * FEEL.bouncedTrail), COLOR.danger, 0.7 * alpha);
    this.g.lineStyle(2, COLOR.danger, alpha * (0.4 + 0.5 * pulse));
    this.g.strokeCircle(b.x, b.y, b.radius * (FEEL.dangerRingScale + 0.25 * pulse));
    if (b.look === 'void') this.drawVoid(b, COLOR.danger, alpha);
    else if (b.look === 'bolt') this.drawBolt(b, COLOR.danger, COLOR.dangerCore, alpha);
    else {
      this.g.fillStyle(COLOR.danger, alpha).fillCircle(b.x, b.y, b.radius * 1.2);
      this.g.fillStyle(COLOR.dangerCore, alpha).fillCircle(b.x, b.y, b.radius * 0.55);
    }
  }

  private drawBolt(b: Bullet, color: number, core: number, alpha: number): void {
    const tail = 26;
    this.g.lineStyle(5, color, alpha).lineBetween(b.x - b.dx * tail, b.y - b.dy * tail, b.x, b.y);
    this.g.lineStyle(2, core, alpha).lineBetween(b.x - b.dx * tail * 0.8, b.y - b.dy * tail * 0.8, b.x, b.y);
    this.g.fillStyle(core, alpha).fillCircle(b.x, b.y, b.radius * 0.7);
  }

  /** A dark hole with a bright rim. */
  private drawVoid(b: Bullet, color: number, alpha: number): void {
    this.g.fillStyle(COLOR.outline, alpha).fillCircle(b.x, b.y, b.radius);
    this.g.lineStyle(4, color, alpha).strokeCircle(b.x, b.y, b.radius);
    const a = b.age * 14;
    this.g.lineStyle(3, color, alpha * 0.8).beginPath().arc(b.x, b.y, b.radius * 0.5, a, a + 4).strokePath();
    if (b.pull > 0) this.g.lineStyle(1.5, color, alpha * 0.35).strokeCircle(b.x, b.y, b.radius * (4 - ((b.age * 6) % 1) * 2.6));
  }

  /** A wedge that narrows to a point behind the bullet. */
  private trail(b: Bullet, length: number, color: number, alpha: number): void {
    const px = -b.dy * b.radius;
    const py = b.dx * b.radius;
    this.g.fillStyle(color, alpha);
    this.g.fillTriangle(b.x + px, b.y + py, b.x - px, b.y - py, b.x - b.dx * length, b.y - b.dy * length);
  }
}
