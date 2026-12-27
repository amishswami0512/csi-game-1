import type Phaser from 'phaser';
import type { Observation } from '../abilities/Observation';
import { FEEL, PLAYER, type ShotSound } from '../config/balance';
import { COLOR } from '../config/theme';
import { DEPTH } from '../scenes/depth';
import { DOG, JOINT, type DogPart } from './dogArt';
import { mouthOpen } from './mouth';
import type { Player } from './Player';

interface Ghost { x: number; y: number; angle: number; life: number }

/** How wide each weapon makes him open his mouth. */
const BARK: Record<ShotSound, number> = {
  pistol: 0.7, revolver: 0.85, smg: 0.65, shotgun: 1, burst: 0.7, rifle: 0.75, sniper: 1, plasma: 1, minigun: 0.95,
  uzi: 0.65, hornet: 0.7, crossbow: 0.9, janus: 0.95, comet: 1, voidCannon: 1.15,
};

const DETAIL = 3;
/** Half the width of each part's texture. */
const HALF = 32;

type Image = Phaser.GameObjects.Image;

/** Kuro. His head turns to aim and fires from the mouth; his body only ever faces left or right. */
export class PlayerView {
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly root: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Container;
  private readonly head: Phaser.GameObjects.Container;
  /** Skull and hat, which tip back as the jaw drops. */
  private readonly skull: Phaser.GameObjects.Container;
  private readonly tail: Image;
  private readonly legs: Image[];
  private readonly jaw: Image;
  private readonly hat: Image;
  private readonly images: Image[] = [];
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
  private stride = 0;
  private walk = 0;
  private lastX = 0;
  private lastY = 0;
  private slideX = 0;
  private slideY = 0;
  private slideSide = 1;

  constructor(private readonly scene: Phaser.Scene) {
    this.aura = scene.add.graphics().setDepth(DEPTH.player - 1);
    this.shadow = scene.add.ellipse(0, 0, 46, 13, COLOR.shadow, 0.8).setDepth(DEPTH.player - 1);
    this.tail = this.part('tail', ...JOINT.tail);
    this.legs = JOINT.legs.map((x) => this.part('leg', x, JOINT.hip));
    this.body = scene.add.container(0, 0, [this.tail, ...this.legs, this.part('body')]);

    this.jaw = this.part('jaw', ...JOINT.jaw);
    this.hat = this.part('hat').setVisible(false);
    this.skull = scene.add.container(0, 0, [this.part('head'), this.hat]);
    this.muzzle = scene.add.star(PLAYER.muzzle + 6, 2, 4, 4, 12, COLOR.safeCore).setVisible(false);
    this.head = scene.add.container(0, 0, [this.muzzle, this.jaw, this.skull]);
    this.root = scene.add.container(0, 0, [this.body, this.head]).setDepth(DEPTH.player);
  }

  private part(name: DogPart, x = 0, y = 0): Image {
    const key = `dog-${name}`;
    const { textures } = this.scene;
    if (!textures.exists(key)) {
      const texture = textures.createCanvas(key, HALF * 2 * DETAIL, HALF * 2 * DETAIL)!;
      const ctx = texture.getContext();
      ctx.scale(DETAIL, DETAIL);
      ctx.translate(HALF, HALF);
      DOG[name](ctx);
      texture.refresh();
    }
    const image = this.scene.add.image(x, y, key).setScale(1 / DETAIL);
    this.images.push(image);
    return image;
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

  update(dt: number, player: Player, weapon: ShotSound, observation: Observation, time: number): void {
    this.recoil *= Math.exp(-dt / FEEL.recoilRecover);
    this.muzzleTime -= dt;
    this.flashTime -= dt;
    this.sinceShot += dt;
    const settle = Math.exp((-dt * 4) / FEEL.dodge.time);
    this.slideX *= settle;
    this.slideY *= settle;
    const x = player.x + this.slideX;
    const y = player.y + this.slideY;

    // Turn around only once the aim is clearly on the other side, so he never flickers.
    const across = Math.cos(player.aim);
    if (across * this.side < -0.12) this.side = -this.side;
    this.trot(dt, player, time);

    const open = mouthOpen(this.sinceShot, this.shotGap) * BARK[weapon];
    this.jaw.setRotation(open * FEEL.mouth.jaw);
    this.skull.setRotation(-open * FEEL.mouth.tilt);
    this.head.setPosition(-Math.cos(player.aim) * this.recoil, -Math.sin(player.aim) * this.recoil);
    this.head.setRotation(player.aim).setScale(1, this.side);
    this.body.setScale(this.side, 1);

    this.shadow.setPosition(x - this.side * 11, y + 27);
    this.root.setPosition(x, y);
    this.muzzle.setVisible(this.muzzleTime > 0).setScale(BARK[weapon]);
    for (const image of this.images) {
      if (this.flashTime > 0) image.setTintFill(COLOR.danger);
      else image.clearTint();
    }
    this.hat.setVisible(observation.active);
    this.drawAura(dt, x, y, observation, time);
  }

  /** Legs swing with the ground covered; the tail wags whatever happens. */
  private trot(dt: number, player: Player, time: number): void {
    const moved = Math.min(Math.hypot(player.x - this.lastX, player.y - this.lastY), 12);
    this.lastX = player.x;
    this.lastY = player.y;
    this.stride += moved * FEEL.trot.pace;
    if (dt > 0) this.walk += (Math.min(1, moved / dt / PLAYER.speed) - this.walk) * Math.min(1, dt * 14);
    this.legs.forEach((leg, i) => leg.setRotation(Math.sin(this.stride + (i % 3 === 0 ? 0 : Math.PI)) * FEEL.trot.swing * this.walk));
    this.body.y = -Math.abs(Math.sin(this.stride)) * FEEL.trot.bob * this.walk;
    this.tail.setRotation(Math.sin(time * 9) * 0.16);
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
    // The circle that can be hit.
    g.fillStyle(COLOR.player, 0.12).fillCircle(x, y, PLAYER.radius + 2);
    g.lineStyle(2, COLOR.player, 0.6).strokeCircle(x, y, PLAYER.radius + 2);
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
