import type Phaser from 'phaser';
import { FEEL, PLAYER } from '../config/balance';
import { COLOR } from '../config/theme';
import { DEPTH } from '../scenes/depth';
import type { Player } from './Player';

export class PlayerView {
  private readonly shadow: Phaser.GameObjects.Arc;
  private readonly root: Phaser.GameObjects.Container;
  private readonly gun: Phaser.GameObjects.Graphics;
  private readonly muzzle: Phaser.GameObjects.Star;
  private readonly flash: Phaser.GameObjects.Arc;
  private recoil = 0;
  private muzzleTime = 0;
  private flashTime = 0;

  constructor(scene: Phaser.Scene) {
    const r = PLAYER.radius;
    this.shadow = scene.add.circle(0, 0, r, COLOR.shadow, 0.8).setDepth(DEPTH.player);

    this.gun = scene.add.graphics();
    this.gun.fillStyle(COLOR.outline).fillRoundedRect(4, -5, PLAYER.muzzle - 4, 10, 3);
    this.gun.fillStyle(COLOR.gun).fillRoundedRect(6, -3, PLAYER.muzzle - 8, 6, 2);

    const body = scene.add.graphics();
    body.fillStyle(COLOR.playerDark).fillRoundedRect(-r - 3, -8, 10, 16, 4);
    body.fillStyle(COLOR.outline).fillCircle(0, 0, r);
    body.fillStyle(COLOR.player).fillCircle(0, 0, r - 2.5);
    body.fillStyle(COLOR.playerDark).fillCircle(-2, 0, r - 7);
    body.fillStyle(COLOR.white).fillRoundedRect(4, -6, 5, 12, 2.5);

    this.muzzle = scene.add.star(PLAYER.muzzle + 5, 0, 4, 4, 12, COLOR.safeCore).setVisible(false);
    this.flash = scene.add.circle(0, 0, r, COLOR.danger).setVisible(false);
    this.root = scene.add.container(0, 0, [this.muzzle, this.gun, body, this.flash]).setDepth(DEPTH.player);
  }

  shoot(): void {
    this.recoil = FEEL.recoil;
    this.muzzleTime = FEEL.muzzleFlash;
    this.muzzle.setAngle(Math.random() * 90);
  }

  hurt(): void {
    this.flashTime = FEEL.hitFlash;
  }

  hide(): void {
    this.root.setVisible(false);
    this.shadow.setVisible(false);
  }

  update(dt: number, player: Player): void {
    this.recoil *= Math.exp(-dt / FEEL.recoilRecover);
    this.muzzleTime -= dt;
    this.flashTime -= dt;
    this.shadow.setPosition(player.x + 5, player.y + 5);
    this.root.setPosition(player.x, player.y).setRotation(player.aim);
    this.gun.x = -this.recoil;
    this.muzzle.setVisible(this.muzzleTime > 0);
    this.flash.setVisible(this.flashTime > 0);
  }
}
