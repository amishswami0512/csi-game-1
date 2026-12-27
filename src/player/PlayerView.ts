import type Phaser from 'phaser';
import type { Observation } from '../abilities/Observation';
import { FEEL, PLAYER } from '../config/balance';
import { COLOR } from '../config/theme';
import { DEPTH } from '../scenes/depth';
import { kuroFace, kuroKey } from './kuro';
import type { Player } from './Player';

interface Ghost { x: number; y: number; angle: number; life: number }

/** Texture pixels per game pixel in the cutouts. */
const DETAIL = 3;

/** Kuro's real face. It turns to aim and yawns out every bullet. */
export class PlayerView {
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly root: Phaser.GameObjects.Container;
  private readonly face: Phaser.GameObjects.Image;
  private readonly hat: Phaser.GameObjects.Graphics;
  private readonly muzzle: Phaser.GameObjects.Star;
  /** Aura and afterimages, drawn on the floor in world space. */
  private readonly aura: Phaser.GameObjects.Graphics;
  private readonly ghosts: Ghost[] = [];
  private recoil = 0;
  private muzzleTime = 0;
  private flashTime = 0;
  private sinceShot = 9;
  private shotGap = 9;
  private side = 1;
  private slideX = 0;
  private slideY = 0;
  private slideSide = 1;

  constructor(scene: Phaser.Scene) {
    this.aura = scene.add.graphics().setDepth(DEPTH.player - 1);
    this.shadow = scene.add.ellipse(0, 0, 46, 34, COLOR.shadow, 0.6).setDepth(DEPTH.player - 1);
    this.face = scene.add.image(0, 0, kuroKey('shut')).setScale(1 / DETAIL);

    // Worn while Observation is active: a straw hat with a ribbon.
    this.hat = scene.add.graphics().setPosition(-2, -19).setRotation(-0.1).setVisible(false);
    this.hat.fillStyle(COLOR.outline).fillEllipse(0, 0, 46, 11).fillEllipse(0, -5, 27, 25);
    this.hat.fillStyle(COLOR.straw).fillEllipse(0, -5, 23, 21);
    this.hat.fillStyle(COLOR.ribbon).fillRect(-11.5, -6, 23, 5);
    this.hat.fillStyle(COLOR.straw).fillEllipse(0, 0, 42, 7);

    this.muzzle = scene.add.star(PLAYER.muzzle + 8, 0, 4, 4, 12, COLOR.safeCore).setVisible(false);
    this.root = scene.add.container(0, 0, [this.muzzle, this.face, this.hat]).setDepth(DEPTH.player);
  }

  shoot(): void {
    this.shotGap = Math.max(this.sinceShot, 0.03);
    this.sinceShot = 0;
    this.recoil = FEEL.recoil;
    this.muzzleTime = FEEL.muzzleFlash;
    this.muzzle.setAngle(Math.random() * 90);
  }

  hurt(): void {
    this.flashTime = FEEL.hitFlash;
  }

  /** Slips sideways out of a bullet's path and leaves afterimages behind. Only the drawing moves. */
  dodge(player: Player, dx: number, dy: number): void {
    const { slide, ghosts, ghostTime } = FEEL.dodge;
    this.slideSide = -this.slideSide;
    const sideX = -dy * this.slideSide * slide;
    const sideY = dx * this.slideSide * slide;
    for (let i = 0; i < ghosts; i++) {
      const k = i / ghosts;
      this.ghosts.push({ x: player.x + sideX * k, y: player.y + sideY * k, angle: player.aim, life: ghostTime * (0.55 + 0.45 * k) });
    }
    this.slideX = sideX;
    this.slideY = sideY;
  }

  hide(): void {
    this.root.setVisible(false);
    this.shadow.setVisible(false);
    this.aura.setVisible(false);
  }

  update(dt: number, player: Player, observation: Observation, time: number): void {
    this.recoil *= Math.exp(-dt / FEEL.recoilRecover);
    this.muzzleTime -= dt;
    this.flashTime -= dt;
    this.sinceShot += dt;
    const settle = Math.exp((-dt * 4) / FEEL.dodge.time);
    this.slideX *= settle;
    this.slideY *= settle;
    const x = player.x + this.slideX;
    const y = player.y + this.slideY;

    // Flip only once the aim is clearly on the other side, so he never flickers and is never upside down.
    const across = Math.cos(player.aim);
    if (across * this.side < -0.12) this.side = -this.side;
    this.face.setTexture(kuroKey(kuroFace(this.sinceShot, this.shotGap)));
    this.root.setPosition(x - across * this.recoil, y - Math.sin(player.aim) * this.recoil);
    this.root.setRotation(player.aim).setScale(1, this.side);
    this.shadow.setPosition(x + 5, y + 8);
    this.muzzle.setVisible(this.muzzleTime > 0);
    if (this.flashTime > 0) this.face.setTintFill(COLOR.danger);
    else this.face.clearTint();
    this.hat.setVisible(observation.active);
    this.drawAura(dt, x, y, observation, time);
  }

  /** A turning ring with one bright pip for each dodge left. */
  private drawAura(dt: number, x: number, y: number, observation: Observation, time: number): void {
    const g = this.aura.clear();
    let kept = 0;
    for (const ghost of this.ghosts) {
      ghost.life -= dt;
      if (ghost.life <= 0) continue;
      this.ghosts[kept++] = ghost;
      const alpha = ghost.life / FEEL.dodge.ghostTime;
      g.fillStyle(COLOR.player, alpha * 0.55).fillCircle(ghost.x, ghost.y, PLAYER.radius);
      g.lineStyle(2, COLOR.safeCore, alpha).strokeCircle(ghost.x, ghost.y, PLAYER.radius);
    }
    this.ghosts.length = kept;
    if (!observation.active) return;

    const { radius, spin } = FEEL.aura;
    const breathe = radius + Math.sin(time * 5) * 2;
    g.fillStyle(COLOR.safe, 0.13).fillCircle(x, y, breathe);
    for (let i = 0; i < 3; i++) {
      const from = time * spin * 1.5 + (i * Math.PI * 2) / 3;
      g.lineStyle(2.5, COLOR.safe, 0.85).beginPath().arc(x, y, breathe, from, from + 1.4).strokePath();
    }
    for (let i = 0; i < observation.charges; i++) {
      const a = -time * spin + (i / observation.charges) * Math.PI * 2;
      const px = x + Math.cos(a) * (breathe + 8);
      const py = y + Math.sin(a) * (breathe + 8);
      g.fillStyle(COLOR.outline).fillCircle(px, py, 4.5).fillStyle(COLOR.safeCore).fillCircle(px, py, 3);
    }
  }
}
