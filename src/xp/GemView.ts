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
    for (const { x, y: ground, value } of gems) {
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
}
