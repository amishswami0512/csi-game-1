import type Phaser from 'phaser';
import type { Observation } from '../abilities/Observation';
import { FEEL, PLAYER, type ShotSound } from '../config/balance';
import { COLOR } from '../config/theme';
import { DEPTH } from '../scenes/depth';
import type { Player } from './Player';

interface Ghost { x: number; y: number; angle: number; life: number }

/** Barrel length and width for each weapon, so guns look different in hand. */
const BARREL: Record<ShotSound, readonly [number, number]> = {
  pistol: [20, 7], revolver: [23, 8], smg: [20, 9], shotgun: [25, 11], burst: [27, 7],
  rifle: [28, 8], sniper: [36, 6], plasma: [26, 14], minigun: [28, 14],
  uzi: [18, 10], hornet: [22, 12], crossbow: [28, 6], janus: [24, 8], comet: [30, 13], voidCannon: [30, 18],
};

export class PlayerView {
  private readonly shadow: Phaser.GameObjects.Arc;
  private readonly root: Phaser.GameObjects.Container;
  private readonly gun: Phaser.GameObjects.Graphics;
  private readonly hat: Phaser.GameObjects.Graphics;
  private readonly muzzle: Phaser.GameObjects.Star;
  private readonly flash: Phaser.GameObjects.Arc;
  /** Aura and afterimages, drawn on the floor in world space. */
  private readonly aura: Phaser.GameObjects.Graphics;
  private readonly ghosts: Ghost[] = [];
  private held: ShotSound | null = null;
  private recoil = 0;
  private muzzleTime = 0;
  private flashTime = 0;
  private slideX = 0;
  private slideY = 0;
  private slideSide = 1;

  constructor(scene: Phaser.Scene) {
    const r = PLAYER.radius;
    this.aura = scene.add.graphics().setDepth(DEPTH.player - 1);
    this.shadow = scene.add.circle(0, 0, r, COLOR.shadow, 0.8).setDepth(DEPTH.player);
    this.gun = scene.add.graphics();

    const body = scene.add.graphics();
    body.fillStyle(COLOR.playerDark).fillRoundedRect(-r - 3, -8, 10, 16, 4);
    body.fillStyle(COLOR.outline).fillCircle(0, 0, r);
    body.fillStyle(COLOR.player).fillCircle(0, 0, r - 2.5);
    body.fillStyle(COLOR.playerDark).fillCircle(-2, 0, r - 7);
    body.fillStyle(COLOR.white).fillRoundedRect(4, -6, 5, 12, 2.5);

    // Seen from above while Observation is active: a wide straw hat with a ribbon.
    this.hat = scene.add.graphics().setVisible(false);
    this.hat.fillStyle(COLOR.outline).fillCircle(-1, 0, r - 0.5);
    this.hat.fillStyle(COLOR.straw).fillCircle(-1, 0, r - 2.5);
    this.hat.fillStyle(COLOR.ribbon).fillCircle(-1, 0, r - 7);
    this.hat.fillStyle(COLOR.straw).fillCircle(-1, 0, r - 9);

    this.muzzle = scene.add.star(0, 0, 4, 4, 12, COLOR.safeCore).setVisible(false);
    this.flash = scene.add.circle(0, 0, r, COLOR.danger).setVisible(false);
    this.root = scene.add.container(0, 0, [this.muzzle, this.gun, body, this.hat, this.flash]).setDepth(DEPTH.player);
  }

  shoot(): void {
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

  update(dt: number, player: Player, weapon: ShotSound, observation: Observation, time: number): void {
    if (weapon !== this.held) this.drawGun(weapon);
    this.recoil *= Math.exp(-dt / FEEL.recoilRecover);
    this.muzzleTime -= dt;
    this.flashTime -= dt;
    const settle = Math.exp((-dt * 4) / FEEL.dodge.time);
    this.slideX *= settle;
    this.slideY *= settle;
    const x = player.x + this.slideX;
    const y = player.y + this.slideY;
    this.shadow.setPosition(x + 5, y + 5);
    this.root.setPosition(x, y).setRotation(player.aim);
    this.gun.x = -this.recoil;
    this.muzzle.setVisible(this.muzzleTime > 0);
    this.flash.setVisible(this.flashTime > 0);
    this.hat.setVisible(observation.active);
    this.drawAura(dt, x, y, observation, time);
  }

  private drawGun(weapon: ShotSound): void {
    this.held = weapon;
    const [length, width] = BARREL[weapon];
    this.gun.clear();
    this.gun.fillStyle(COLOR.outline).fillRoundedRect(4, -width / 2 - 1.5, length - 2, width + 3, 3);
    this.gun.fillStyle(COLOR.gun).fillRoundedRect(6, -width / 2 + 0.5, length - 6, width - 1, 2);
    if (weapon === 'minigun') this.gun.fillStyle(COLOR.outline).fillRect(12, -2.5, length - 12, 1.5).fillRect(12, 1.5, length - 12, 1.5);
    if (weapon === 'plasma') this.gun.fillStyle(COLOR.safe).fillRoundedRect(17, -3, length - 20, 6, 2);
    if (weapon === 'crossbow') this.gun.lineStyle(4, COLOR.gun).beginPath().arc(12, 0, 15, -1.1, 1.1).strokePath();
    if (weapon === 'janus') this.gun.fillStyle(COLOR.outline).fillRoundedRect(-length - 2, -5.5, length, 11, 3).fillStyle(COLOR.gun).fillRoundedRect(-length, -3.5, length - 4, 7, 2);
    if (weapon === 'voidCannon') this.gun.fillStyle(COLOR.boss).fillCircle(length - 5, 0, 6);
    this.muzzle.x = length + 7;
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
