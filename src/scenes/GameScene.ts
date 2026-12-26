import Phaser from 'phaser';
import { drawArena } from '../arena/ArenaView';
import { OBSTACLES } from '../arena/layout';
import { Sfx } from '../audio/Sfx';
import { BulletView } from '../bullets/BulletView';
import { ARENA, CAMERA, FEEL, SIM } from '../config/balance';
import { COLOR } from '../config/theme';
import { EnemyView } from '../enemies/EnemyView';
import { PlayerView } from '../player/PlayerView';
import { loadBest, saveIfBest } from '../run/results';
import { Run, type RunEvent } from '../run/Run';
import { GameOver } from '../ui/GameOver';
import { Hud } from '../ui/Hud';
import { LevelUp } from '../ui/LevelUp';
import { GemView } from '../xp/GemView';
import { DEPTH } from './depth';
import { Effects } from './Effects';

type MoveKeys = Record<'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key>;

/** Closer than this, the cursor gives no useful direction, so the last aim is kept. */
const MIN_AIM_DISTANCE = 2;

export class GameScene extends Phaser.Scene {
  private readonly sfx = new Sfx();
  private run!: Run;
  private playerView!: PlayerView;
  private bulletView!: BulletView;
  private enemyView!: EnemyView;
  private effects!: Effects;
  private gemView!: GemView;
  private hud!: Hud;
  private levelUp: LevelUp | null = null;
  private gameOver: GameOver | null = null;
  private keys!: MoveKeys;
  private cursor!: Phaser.GameObjects.Graphics;
  private pointerSeen = false;
  private readonly look = new Phaser.Math.Vector2();

  constructor() {
    super('game');
  }

  create(): void {
    this.sfx.prepare();
    drawArena(this, OBSTACLES);
    this.run = new Run(OBSTACLES);
    this.playerView = new PlayerView(this);
    this.bulletView = new BulletView(this);
    this.enemyView = new EnemyView(this);
    this.gemView = new GemView(this);
    this.effects = new Effects(this);
    this.hud = new Hud();
    this.cursor = this.drawCursor();

    this.keys = this.input.keyboard!.addKeys({ up: 'W', down: 'S', left: 'A', right: 'D' }) as MoveKeys;
    this.input.keyboard!.on('keydown', () => this.sfx.unlock());
    this.input.on('pointerdown', () => this.sfx.unlock());
    this.input.on('pointermove', () => (this.pointerSeen = true));

    const { margin } = CAMERA;
    this.cameras.main
      .setBackgroundColor(COLOR.outside)
      .setBounds(-margin, -margin, ARENA.width + margin * 2, ARENA.height + margin * 2);
    this.look.set(this.run.player.x, this.run.player.y);
    this.fitCamera();
    this.scale.on('resize', this.fitCamera, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.fitCamera, this);
      this.hud.destroy();
      this.closeCards();
      this.gameOver?.destroy();
      this.gameOver = null;
    });
  }

  override update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, SIM.maxFrame);
    const slices = Math.max(1, Math.ceil(dt / SIM.maxStep));
    const { run, keys } = this;
    const moveX = Number(keys.right.isDown) - Number(keys.left.isDown);
    const moveY = Number(keys.down.isDown) - Number(keys.up.isDown);
    this.updateAim();
    for (let i = 0; i < slices; i++) run.step(dt / slices, moveX, moveY);
    const now = this.time.now / 1000;
    for (const event of run.events) this.show(event, now);
    run.events.length = 0;
    if (run.choice && !this.levelUp) this.offerCards();

    this.updateCamera(dt);
    this.updateAim();
    this.playerView.update(dt, run.player);
    this.enemyView.draw(run.foes.enemies, run.foes.shots, now);
    this.bulletView.draw(run.bullets.bullets, now);
    this.gemView.draw(run.gems.gems, now);
    this.effects.update(dt);
    this.hud.update(run);
  }

  /** Turns something that happened in the simulation into sound and visuals. */
  private show(event: RunEvent, now: number): void {
    const { effects, sfx, enemyView, hud } = this;
    const { player } = this.run;
    switch (event.type) {
      case 'fired':
        this.playerView.shoot();
        sfx.play('shot', 0, 0, this.run.weapon.shotPitch);
        break;
      case 'bounce':
      case 'break': {
        const { x, y, nx, ny } = event;
        const bounced = event.type === 'bounce';
        effects.bounceMark(x, y, nx, ny);
        effects.burst(x, y, Math.atan2(ny, nx), 1.1, bounced ? FEEL.bounceSparks : FEEL.breakSparks, COLOR.danger);
        sfx.play(bounced ? 'ricochet' : 'fizzle', x - player.x, y - player.y);
        break;
      }
      case 'enemyHit':
        enemyView.flash(event.enemy, now);
        effects.burst(event.x, event.y, event.angle, 0.9, FEEL.enemyHitSparks, COLOR[event.enemy.kind]);
        sfx.play('enemyHit', event.x - player.x, event.y - player.y);
        break;
      case 'enemyDied': {
        const { enemy } = event;
        enemyView.remove(enemy);
        effects.burst(enemy.x, enemy.y, event.angle, Math.PI, FEEL.enemyDeathSparks, COLOR[enemy.kind]);
        effects.pop(enemy.x, enemy.y, enemy.radius, COLOR[enemy.kind]);
        sfx.play('enemyDeath', enemy.x - player.x, enemy.y - player.y);
        break;
      }
      case 'enemyShot':
        sfx.play('enemyShot', event.x - player.x, event.y - player.y);
        break;
      case 'enemyShotBroke':
        effects.burst(event.x, event.y, 0, Math.PI, FEEL.breakSparks, COLOR.enemyShot);
        break;
      case 'playerHurt':
        this.playerView.hurt();
        effects.burst(event.x, event.y, event.angle, 1.3, FEEL.hitSparks, COLOR.danger);
        effects.damageText(player.x, player.y - player.radius - 14, event.amount);
        this.cameras.main.shake(FEEL.hitShake.duration * 1000, FEEL.hitShake.intensity);
        sfx.play('hurt');
        break;
      case 'gem':
        effects.burst(player.x, player.y, 0, Math.PI, FEEL.gemPop, COLOR.gem);
        sfx.play('gem');
        break;
      case 'levelUp':
        effects.pop(player.x, player.y, player.radius * 2.5, COLOR.gem);
        sfx.play('levelUp');
        break;
      case 'waveStarted':
        hud.banner(`Wave ${event.wave}`);
        sfx.play('waveStart');
        break;
      case 'waveCleared':
        hud.banner('Wave cleared', 'Some health restored');
        sfx.play('waveClear');
        break;
      case 'playerDied':
        this.die();
        break;
    }
  }

  private offerCards(): void {
    const { run } = this;
    this.levelUp = new LevelUp(run, (index) => {
      this.sfx.play('card');
      this.closeCards();
      run.pick(index);
    });
  }

  private closeCards(): void {
    this.levelUp?.destroy();
    this.levelUp = null;
  }

  private die(): void {
    const { run } = this;
    this.playerView.hide();
    this.effects.burst(run.player.x, run.player.y, 0, Math.PI, FEEL.playerDeathSparks, COLOR.player);
    this.effects.pop(run.player.x, run.player.y, run.player.radius * 2, COLOR.player);
    this.sfx.play('gameOver');
    const result = run.result();
    const isBest = saveIfBest(result);
    this.time.delayedCall(FEEL.gameOverDelay * 1000, () => {
      this.gameOver = new GameOver(result, loadBest(), isBest, () => this.scene.restart());
    });
  }

  private updateAim(): void {
    if (!this.pointerSeen) return;
    const cam = this.cameras.main;
    const pointer = this.input.activePointer;
    const wx = cam.scrollX + cam.width / 2 + (pointer.x - cam.width / 2) / cam.zoom;
    const wy = cam.scrollY + cam.height / 2 + (pointer.y - cam.height / 2) / cam.zoom;
    this.cursor.setPosition(wx, wy).setVisible(true);
    const { player } = this.run;
    const dx = wx - player.x;
    const dy = wy - player.y;
    if (Math.hypot(dx, dy) > MIN_AIM_DISTANCE) player.aim = Math.atan2(dy, dx);
  }

  private updateCamera(dt: number): void {
    const ease = 1 - Math.exp(-dt / CAMERA.followTime);
    this.look.x += (this.run.player.x - this.look.x) * ease;
    this.look.y += (this.run.player.y - this.look.y) * ease;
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
