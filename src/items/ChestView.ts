import type Phaser from 'phaser';
import { CHEST, FEEL } from '../config/balance';
import { COLOR } from '../config/theme';
import type { Chest } from '../run/Run';
import { DEPTH } from '../scenes/depth';

/** Draws chests, and an arrow at the edge of the view towards any that are out of sight. */
export class ChestView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly arrows: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(DEPTH.gems + 1);
    this.arrows = scene.add.graphics().setDepth(DEPTH.cursor - 1);
  }

  draw(chests: readonly Chest[], time: number): void {
    this.g.clear();
    this.arrows.clear();
    for (const chest of chests) {
      this.drawChest(chest, time);
      this.drawArrow(chest, time);
    }
  }

  private drawChest({ x, y: ground, tier, age }: Chest, time: number): void {
    const g = this.g;
    const drop = Math.max(0, 1 - age / CHEST.settle);
    const y = ground - drop * drop * 90;
    const major = tier === 'major';
    const wood = major ? COLOR.boss : 0x9a6a3c;
    const trim = major ? COLOR.bossTrim : COLOR.wallTop;
    const glow = 0.5 + 0.5 * Math.sin(time * 4);
    g.fillStyle(trim, 0.1 + 0.07 * glow).fillCircle(x, ground, 44 + glow * 6);
    g.fillStyle(COLOR.shadow, 0.8).fillEllipse(x + 4, ground + 17, 52, 16);
    g.fillStyle(COLOR.outline).fillRoundedRect(x - 27, y - 21, 54, 41, 7);
    g.fillStyle(wood).fillRoundedRect(x - 24, y - 18, 48, 35, 5);
    g.fillStyle(COLOR.outline).fillRect(x - 24, y - 4, 48, 3);
    g.fillStyle(trim).fillRect(x - 18, y - 18, 6, 35).fillRect(x + 12, y - 18, 6, 35);
    g.fillStyle(COLOR.outline).fillRoundedRect(x - 7, y - 9, 14, 16, 3);
    g.fillStyle(trim).fillRoundedRect(x - 5, y - 7, 10, 12, 2);
  }

  private drawArrow({ x, y }: Chest, time: number): void {
    const view = this.scene.cameras.main.worldView;
    const inset = FEEL.chestPointer;
    if (view.width === 0 || view.contains(x, y)) return;
    const px = Math.max(view.left + inset, Math.min(view.right - inset, x));
    const py = Math.max(view.top + inset, Math.min(view.bottom - inset, y));
    const a = Math.atan2(y - py, x - px);
    const r = 15 + Math.sin(time * 6) * 2;
    const at = (turn: number, k: number): [number, number] => [px + Math.cos(a + turn) * r * k, py + Math.sin(a + turn) * r * k];
    this.arrows.fillStyle(COLOR.outline).fillCircle(px, py, 24);
    this.arrows.fillStyle(COLOR.bossTrim).fillTriangle(...at(0, 1), ...at(2.4, 1), ...at(-2.4, 1));
  }
}
