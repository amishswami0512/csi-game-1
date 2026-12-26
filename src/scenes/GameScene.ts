import Phaser from 'phaser';
import { drawArena } from '../arena/ArenaView';
import { OBSTACLES } from '../arena/layout';
import { Sfx } from '../audio/Sfx';
import { BulletSystem, type BulletEvent, type Circle } from '../bullets/BulletSystem';
import { BulletView } from '../bullets/BulletView';
import { afterDefense } from '../combat/damage';
import { ARENA, CAMERA, FEEL, PISTOL, PLAYER, SIM } from '../config/balance';
import { COLOR } from '../config/theme';
import { Player } from '../player/Player';
import { PlayerView } from '../player/PlayerView';
import { AutoFire } from '../weapons/AutoFire';
import { DEPTH } from './depth';
import { Effects } from './Effects';

type MoveKeys = Record<'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key>;

/** Closer than this, the cursor gives no useful direction, so the last aim is kept. */
const MIN_AIM_DISTANCE = 2;

export class GameScene extends Phaser.Scene {
  private readonly sfx = new Sfx();
  private player!: Player;
  private playerView!: PlayerView;
  private bullets!: BulletSystem;
  private bulletView!: BulletView;
  private effects!: Effects;
  private gun!: AutoFire;
  private keys!: MoveKeys;
  private cursor!: Phaser.GameObjects.Graphics;
  private pointerSeen = false;
  /** Fills up from phase 2 onwards. */
  private readonly enemies: Circle[] = [];
  private readonly hits: BulletEvent<Circle>[] = [];
  private readonly look = new Phaser.Math.Vector2();

  constructor() {
    super('game');
  }

  create(): void {
    drawArena(this, OBSTACLES);
    this.player = new Player(OBSTACLES);
    this.playerView = new PlayerView(this);
    this.bullets = new BulletSystem(OBSTACLES);
    this.bulletView = new BulletView(this);
    this.effects = new Effects(this);
    this.gun = new AutoFire();
    this.cursor = this.drawCursor();

    this.keys = this.input.keyboard!.addKeys({ up: 'W', down: 'S', left: 'A', right: 'D' }) as MoveKeys;
    this.input.keyboard!.on('keydown', () => this.sfx.unlock());
    this.input.on('pointerdown', () => this.sfx.unlock());
    this.input.on('pointermove', () => (this.pointerSeen = true));

    const { margin } = CAMERA;
    this.cameras.main
      .setBackgroundColor(COLOR.outside)
      .setBounds(-margin, -margin, ARENA.width + margin * 2, ARENA.height + margin * 2);
    this.look.set(this.player.x, this.player.y);
    this.fitCamera();
    this.scale.on('resize', this.fitCamera, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.fitCamera, this));
  }

  override update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, SIM.maxFrame);
    const slices = Math.max(1, Math.ceil(dt / SIM.maxStep));
    this.updateAim();
    for (let i = 0; i < slices; i++) this.simulate(dt / slices);
    this.handleEvents();

    this.updateCamera(dt);
    this.updateAim();
    this.playerView.update(dt, this.player);
    this.bulletView.draw(this.bullets.bullets, this.time.now / 1000);
    this.effects.update(dt);
  }

  private simulate(dt: number): void {
    const { player, keys, hits } = this;
    player.step(dt, Number(keys.right.isDown) - Number(keys.left.isDown), Number(keys.down.isDown) - Number(keys.up.isDown));
    this.bullets.step(dt, player, this.enemies, hits);
    for (let shots = this.gun.update(dt, PISTOL.shotsPerSecond); shots > 0; shots--) this.shoot();
  }

  private shoot(): void {
    const { player } = this;
    const spec = { damage: PISTOL.damage, speed: PISTOL.bulletSpeed, radius: PISTOL.bulletRadius };
    this.bullets.fire(player.x, player.y, player.aim, spec, PLAYER.muzzle, player, this.enemies, this.hits);
    this.playerView.shoot();
    this.sfx.play('shot');
  }

  private handleEvents(): void {
    const { player, sfx } = this;
    for (const event of this.hits) {
      const { x, y, dx, dy, radius } = event.bullet;
      switch (event.type) {
        case 'bounce':
          this.onSurface(event.nx, event.ny, x, y, radius, FEEL.bounceSparks);
          sfx.play('ricochet', x - player.x, y - player.y);
          break;
        case 'break':
          this.onSurface(event.nx, event.ny, x, y, radius, FEEL.breakSparks);
          sfx.play('fizzle', x - player.x, y - player.y);
          break;
        case 'hitPlayer':
          this.hurtPlayer(event.bullet.damage, x, y, Math.atan2(-dy, -dx));
          break;
        case 'hitEnemy':
        case 'expire':
          break;
      }
    }
    this.hits.length = 0;
  }

  private onSurface(nx: number, ny: number, x: number, y: number, radius: number, sparks: number): void {
    const cx = x - nx * radius;
    const cy = y - ny * radius;
    this.effects.bounceMark(cx, cy, nx, ny);
    this.effects.burst(cx, cy, Math.atan2(ny, nx), 1.1, sparks, COLOR.danger);
  }

  /** Shows the hit. Health itself arrives in phase 2. */
  private hurtPlayer(rawDamage: number, x: number, y: number, angle: number): void {
    const { player } = this;
    this.playerView.hurt();
    this.effects.burst(x, y, angle, 1.3, FEEL.hitSparks, COLOR.danger);
    this.effects.damageText(player.x, player.y - player.radius - 14, afterDefense(rawDamage, player.defense));
    this.cameras.main.shake(FEEL.hitShake.duration * 1000, FEEL.hitShake.intensity);
    this.sfx.play('hurt');
  }

  private updateAim(): void {
    if (!this.pointerSeen) return;
    const cam = this.cameras.main;
    const pointer = this.input.activePointer;
    const wx = cam.scrollX + cam.width / 2 + (pointer.x - cam.width / 2) / cam.zoom;
    const wy = cam.scrollY + cam.height / 2 + (pointer.y - cam.height / 2) / cam.zoom;
    this.cursor.setPosition(wx, wy).setVisible(true);
    const dx = wx - this.player.x;
    const dy = wy - this.player.y;
    if (Math.hypot(dx, dy) > MIN_AIM_DISTANCE) this.player.aim = Math.atan2(dy, dx);
  }

  private updateCamera(dt: number): void {
    const ease = 1 - Math.exp(-dt / CAMERA.followTime);
    this.look.x += (this.player.x - this.look.x) * ease;
    this.look.y += (this.player.y - this.look.y) * ease;
    this.cameras.main.centerOn(this.look.x, this.look.y);
  }

  private fitCamera(): void {
    const { width, height } = this.scale;
    const cam = this.cameras.main;
    cam.setSize(width, height);
    cam.setZoom(Math.max(width / CAMERA.viewWidth, height / CAMERA.viewHeight));
    cam.centerOn(this.look.x, this.look.y);
  }

  private drawCursor(): Phaser.GameObjects.Graphics {
    const g = this.add.graphics().setDepth(DEPTH.cursor).setVisible(false);
    for (const [width, color] of [[5, COLOR.outline], [2, COLOR.white]] as const) {
      g.lineStyle(width, color).strokeCircle(0, 0, 10);
      g.fillStyle(color).fillCircle(0, 0, width * 0.8);
    }
    return g;
  }
}
