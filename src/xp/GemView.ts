import type Phaser from 'phaser';
import { COLOR } from '../config/theme';
import { DEPTH } from '../scenes/depth';
import type { Gem } from './GemSystem';

/** Tall lime crystals. Worth more, drawn bigger. */
export class GemView {
  private readonly g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(DEPTH.gems);
  }

  draw(gems: readonly Gem[], time: number): void {
    const g = this.g.clear();
    for (const { x, y: ground, value, big } of gems) {
      if (big) {
        this.drawBig(x, ground, time);
        continue;
      }
      const w = 4 + Math.min(4, value / 4);
      const h = w * 1.6;
      const y = ground + Math.sin(time * 4 + x) * 1.5;
      g.fillStyle(COLOR.shadow, 0.8).fillEllipse(x + 2, ground + h, w * 2, w);
      g.fillStyle(COLOR.outline);
      g.fillTriangle(x - w - 2, y, x + w + 2, y, x, y - h - 3).fillTriangle(x - w - 2, y, x + w + 2, y, x, y + h + 3);
      g.fillStyle(COLOR.gem).fillTriangle(x - w, y, x + w, y, x, y - h).fillTriangle(x - w, y, x, y, x, y + h);
      g.fillStyle(COLOR.gemDark).fillTriangle(x, y, x + w, y, x, y + h);
    }
  }

  /** The mini-boss crystal: large, pink and hard to miss. */
  private drawBig(x: number, ground: number, time: number): void {
    const g = this.g;
    const w = 17;
    const h = 29;
    const y = ground - 6 + Math.sin(time * 3) * 4;
    const glow = 0.5 + 0.5 * Math.sin(time * 4);
    g.fillStyle(COLOR.crystal, 0.1 + 0.08 * glow).fillCircle(x, y, 44 + glow * 8).fillCircle(x, y, 32);
    g.fillStyle(COLOR.shadow, 0.8).fillEllipse(x + 4, ground + h - 2, w * 2, w * 0.8);
    g.fillStyle(COLOR.outline);
    g.fillTriangle(x - w - 4, y, x + w + 4, y, x, y - h - 5).fillTriangle(x - w - 4, y, x + w + 4, y, x, y + h + 5);
    g.fillStyle(COLOR.crystal).fillTriangle(x - w, y, x, y, x, y - h).fillTriangle(x, y, x + w, y, x, y + h);
    g.fillStyle(COLOR.crystalLight).fillTriangle(x, y, x + w, y, x, y - h);
    g.fillStyle(COLOR.crystalDark).fillTriangle(x - w, y, x, y, x, y + h);
    for (let i = 0; i < 4; i++) {
      const a = time * 1.5 + (i * Math.PI) / 2;
      g.fillStyle(COLOR.white, 0.5 + 0.5 * Math.sin(time * 7 + i * 2)).fillCircle(x + Math.cos(a) * 32, y + Math.sin(a) * 26, 2.5);
    }
  }
}
