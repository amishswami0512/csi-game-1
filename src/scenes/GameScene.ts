import Phaser from 'phaser';
import { ArenaView } from '../arena/ArenaView';
import { ARENAS } from '../arena/layout';
import { Music } from '../audio/Music';
import { Sfx } from '../audio/Sfx';
import { BulletView } from '../bullets/BulletView';
import { ARENA, ARENA_ORDER, BANK, BOSS, CAMERA, FEEL, SIM, TUTORIAL, type ArenaId, type BossId, type Mode } from '../config/balance';
import { BOSS_COLOR, COLOR } from '../config/theme';
import { lineAcross } from '../core/geometry';
import { EnemyView } from '../enemies/EnemyView';
import type { Enemy } from '../enemies/EnemySystem';
import { ChestView } from '../items/ChestView';
import type { ItemInfo } from '../items/items';
import { BOSS_LORE, type Cue } from '../lore/lore';
import { Voice } from '../lore/Voice';
import { loadKuro } from '../player/kuro';
import { PlayerView } from '../player/PlayerView';
import { markTutorialDone, tutorialDone } from '../run/progress';
import { loadBest, saveIfBest } from '../run/results';
import { Run, type RunEvent } from '../run/Run';
import { Tutorial } from '../run/Tutorial';
import { loadSettings, saveSettings } from '../run/settings';
import { DebugPanel, debugEnabled } from '../ui/DebugPanel';
import { GameOver } from '../ui/GameOver';
import { ChestOpen } from '../ui/ChestOpen';
import { Curtain } from '../ui/Curtain';
import { Codex } from '../ui/Codex';
import { Hud } from '../ui/Hud';
import { LevelUp } from '../ui/LevelUp';
import { HowToPlay, MainMenu, PauseMenu, SettingsMenu } from '../ui/menus';
import { TutorialPanel } from '../ui/TutorialPanel';
import type { Screen } from '../ui/Screen';
import { GemView } from '../xp/GemView';
import { DEPTH } from './depth';
import { Effects } from './Effects';

type MoveKeys = Record<'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key>;

/** Closer than this, the cursor gives no useful direction, so the last aim is kept. */
const MIN_AIM_DISTANCE = 2;

export class GameScene extends Phaser.Scene {
  private readonly sfx = new Sfx();
  private readonly music = new Music(this.sfx);
  private readonly settings = loadSettings();
  private debug: DebugPanel | null = null;
  /** The menu on top, if any. The run stands still while there is one. */
  private screen: Screen | null = null;
  /** False on the main menu, before a run has begun. */
  private playing = false;
  private mode: Mode = 'normal';
  /** Set while practising. */
  private tutorial: Tutorial | null = null;
  private lesson: TutorialPanel | null = null;
  private practising = false;
  private pulseWait = 0;
  private outroLeft = 0;
  private run!: Run;
  private playerView!: PlayerView;
  private bulletView!: BulletView;
  private enemyView!: EnemyView;
  private effects!: Effects;
  private gemView!: GemView;
  private arenaView!: ArenaView;
  private curtain: Curtain | null = null;
  private chestView!: ChestView;
  private chestOpen: ChestOpen | null = null;
  private voice!: Voice;
  private hud!: Hud;
  private levelUp: LevelUp | null = null;
  private keys!: MoveKeys;
  private cursor!: Phaser.GameObjects.Graphics;
  private pointerSeen = false;
  /** Real time left in slow motion. */
  private slowLeft = 0;
  private readonly look = new Phaser.Math.Vector2();

  constructor() {
    super('game');
    const onButton = (sound: 'uiHover' | 'uiClick') => (e: Event) => {
      if (e.target instanceof Element && e.target.matches('.button, .pause')) this.sfx.play(sound);
    };
    document.addEventListener('pointerover', onButton('uiHover'));
    document.addEventListener('click', onButton('uiClick'));
  }

  init(data: { play?: boolean; mode?: Mode; tutorial?: boolean }): void {
    this.playing = data.play ?? false;
    this.mode = data.mode ?? 'normal';
    this.practising = data.tutorial ?? false;
  }

  preload(): void {
    loadKuro(this);
  }

  create(): void {
    this.sfx.prepare();
    this.arenaView = new ArenaView(this);
    this.run = new Run(ARENAS[ARENA_ORDER[0]!], Math.random, true, { mode: this.practising ? 'normal' : this.mode, practice: this.practising });
    this.playerView = new PlayerView(this);
    this.bulletView = new BulletView(this);
    this.enemyView = new EnemyView(this);
    this.showArena();
    this.gemView = new GemView(this);
    this.chestView = new ChestView(this);
    this.effects = new Effects(this);
    this.voice = new Voice();
    this.hud = new Hud(() => this.pause());
    this.hud.show(this.playing);
    if (this.practising) {
      this.tutorial = new Tutorial(this.run);
      this.outroLeft = TUTORIAL.outro;
      this.pulseWait = 0;
      this.lesson = new TutorialPanel(() => {
        if (!this.screen) this.endTutorial();
      });
    }
    if (this.playing && !this.practising && debugEnabled()) this.debug = new DebugPanel(() => this.run);
    this.cursor = this.drawCursor();

    this.keys = this.input.keyboard!.addKeys({ up: 'W', down: 'S', left: 'A', right: 'D' }) as MoveKeys;
    this.input.keyboard!.on('keydown-R', () => {
      if (this.playing && !this.screen) this.run.activateObservation();
    });
    this.input.keyboard!.on('keydown-ESC', () => (this.screen ? this.screen.onBack?.() : this.pause()));
    this.game.events.on('blur', this.pause, this);
    this.slowLeft = 0;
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
      this.game.events.off('blur', this.pause, this);
      this.closeCards();
      this.lesson?.destroy();
      this.lesson = null;
      this.tutorial = null;
      this.curtain?.destroy();
      this.curtain = null;
      this.debug?.destroy();
      this.debug = null;
      this.open(null);
    });
    if (!this.playing) this.openMenu();
    this.applyVolumes();
  }

  override update(_time: number, deltaMs: number): void {
    const real = Math.min(deltaMs / 1000, SIM.maxFrame);
    this.slowLeft -= real;
    const dt = real * (this.slowLeft > 0 ? FEEL.bossDeath.slow : 1);
    const slices = Math.max(1, Math.ceil(dt / SIM.maxStep));
    const { run, keys } = this;
    const moveX = Number(keys.right.isDown) - Number(keys.left.isDown);
    const moveY = Number(keys.down.isDown) - Number(keys.up.isDown);
    this.updateAim();
    const running = this.playing && !this.screen && !this.curtain;
    for (let i = 0; running && i < slices; i++) run.step(dt / slices, moveX, moveY);
    const now = this.time.now / 1000;
    if (running) this.teach(dt);
    for (const event of run.events) this.show(event, now);
    run.events.length = 0;
    if (run.reward && !this.chestOpen) this.openChest(run.reward);
    else if (run.choice && !run.reward && !this.levelUp) this.offerCards();

    this.updateCamera(dt);
    this.updateAim();
    this.arenaView.update(now, dt, run.player);
    this.playerView.update(dt, run.player, run.observation, now);
    this.enemyView.draw(run.foes.enemies, run.foes.shots, now);
    this.bulletView.draw(run.bullets.bullets, now, run.rules.lifetime);
    this.gemView.draw(run.gems.gems, now);
    this.chestView.draw(run.chests, now);
    this.effects.update(dt);
    this.hud.update(run);
    this.music.mood = !this.playing ? 'menu' : run.foes.enemies.some((e) => e.boss) ? 'boss' : 'fight';
    this.music.update();
  }

  /** Runs the tutorial: marks the target, shows the current lesson, then starts the real run. */
  private teach(dt: number): void {
    const { tutorial, run } = this;
    if (!tutorial) return;
    tutorial.update(run.events, dt);
    this.lesson?.update(tutorial);
    this.pulseWait -= dt;
    if (tutorial.lesson === 'wall' && this.pulseWait <= 0) {
      this.pulseWait = TUTORIAL.pulse;
      const { x, y, w, h } = tutorial.target;
      this.effects.wave(x + w / 2, y + h / 2, w, COLOR.bank);
    }
    if (!tutorial.finished) return;
    run.foes.clear();
    this.outroLeft -= dt;
    if (this.outroLeft <= 0) this.endTutorial();
  }

  private endTutorial(): void {
    markTutorialDone();
    this.scene.restart({ play: true, mode: this.mode });
  }

  /** Newcomers practise first. */
  private begin(mode: Mode): void {
    this.scene.restart({ play: true, mode, tutorial: !tutorialDone() });
  }

  /** Turns something that happened in the simulation into sound and visuals. */
  private show(event: RunEvent, now: number): void {
    const { effects, sfx, enemyView, hud } = this;
    const { player } = this.run;
    switch (event.type) {
      case 'fired':
        this.playerView.shoot();
        sfx.play(this.run.weapon.sound);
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
        effects.burst(event.x, event.y, event.angle, 0.9, FEEL.enemyHitSparks, event.enemy.boss ? BOSS_COLOR[event.enemy.boss.id] : COLOR[event.enemy.kind]);
        sfx.play('enemyHit', event.x - player.x, event.y - player.y, event.enemy.boss ? FEEL.bossHitTone : 1);
        break;
      case 'enemyDied': {
        const { enemy } = event;
        enemyView.remove(enemy);
        if (enemy.boss) {
          this.bossDied(enemy, enemy.boss.id);
          this.say(enemy.boss.tier === 'major' ? 'majorDown' : 'miniDown', now);
          break;
        }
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
        effects.damageText(player.x, player.y - player.radius - 14, event.amount, event.own ? ' ricochet' : '');
        hud.hurt();
        this.shake(FEEL.hitShake);
        sfx.play(event.own ? 'selfHurt' : 'hurt');
        if (player.health > 0) {
          if (player.health < player.maxHealth * FEEL.lowHealth) this.say('lowHealth', now);
          else if (event.own) this.say('ownHit', now);
        }
        break;
      case 'dodged':
        this.playerView.dodge(player, event.dx, event.dy);
        sfx.play('dodge');
        this.say('dodge', now);
        break;
      case 'observationOn':
        effects.pop(player.x, player.y, FEEL.aura.radius * 1.6, COLOR.safe);
        sfx.play('observationOn');
        break;
      case 'observationOff':
        effects.pop(player.x, player.y, FEEL.aura.radius, COLOR.safe);
        sfx.play('observationOff');
        break;
      case 'observationReady':
        sfx.play('observationReady');
        break;
      case 'bossSpawned': {
        const { name, title, intro } = BOSS_LORE[event.enemy.boss!.id];
        hud.banner(name, title, `"${intro}"`);
        sfx.play('bossIntro');
        break;
      }
      case 'bossBlast':
        effects.wave(event.x, event.y, event.radius, COLOR.enemyShot);
        effects.burst(event.x, event.y, 0, Math.PI, FEEL.enemyDeathSparks, COLOR.enemyShot);
        sfx.play('bossBlast', event.x - player.x, event.y - player.y);
        break;
      case 'bossVerdict':
        for (const l of event.lines) {
          const [from, to] = lineAcross(l.x, l.y, l.angle, ARENA.width, ARENA.height);
          effects.beam(from, to, BOSS.verdict.halfWidth * 2, COLOR.enemyShot);
        }
        this.shake(FEEL.chargeShake);
        sfx.play('bossVerdict');
        break;
      case 'bossCrash':
        this.shake(FEEL.chargeShake);
        effects.burst(event.enemy.x, event.enemy.y, 0, Math.PI, FEEL.enemyDeathSparks, COLOR.wallTop);
        sfx.play('bossCrash');
        break;
      case 'bossWarn':
      case 'bossCharge':
      case 'bossRing':
      case 'bossSummon':
      case 'bossShot':
      case 'bossDig':
        sfx.play(event.type);
        break;
      case 'gem':
        effects.burst(player.x, player.y, 0, Math.PI, FEEL.gemPop, COLOR.gem);
        if (event.big) effects.wave(player.x, player.y, 140, COLOR.crystal);
        sfx.play(event.big ? 'crystal' : 'gem');
        break;
      case 'bankShot':
        effects.bankPoints(event.x, event.y - 24, event.score);
        effects.pop(event.x, event.y, FEEL.bankRing, COLOR.bank);
        effects.burst(event.x, event.y, 0, Math.PI, FEEL.enemyHitSparks, COLOR.bank);
        sfx.play('bankShot', 0, 0, 1 + FEEL.bankPitch * Math.min(event.combo - 1, BANK.comboCap));
        break;
      case 'nearMiss':
        effects.bankText(player.x, player.y - player.radius - 22, 'Close!');
        sfx.play('nearMiss');
        break;
      case 'levelUp':
        effects.pop(player.x, player.y, player.radius * 2.5, COLOR.gem);
        sfx.play('levelUp');
        break;
      case 'chestDropped':
        effects.pop(event.x, event.y, 40, COLOR.bossTrim);
        sfx.play('chestDrop');
        break;
      case 'chestTouched':
        sfx.play('chestShake');
        break;
      case 'timeStopped':
        effects.wave(player.x, player.y, 900, COLOR.white);
        hud.banner('Time stops');
        sfx.play('timeStop');
        this.say('timeStop', now);
        break;
      case 'timeResumed':
        effects.pop(player.x, player.y, 60, COLOR.white);
        break;
      case 'toll':
        effects.wave(player.x, player.y, event.radius, COLOR.bossTrim);
        sfx.play('toll');
        break;
      case 'revived':
        effects.wave(player.x, player.y, 200, COLOR.safe);
        hud.banner('Second wind', 'Spare Heartbeat used');
        sfx.play('revive');
        this.say('revive', now);
        break;
      case 'waveStarted':
        hud.banner(`Wave ${event.wave}`);
        sfx.play('waveStart');
        if (event.wave === 1) this.say('start', now);
        break;
      case 'waveCleared':
        if (event.leaving) hud.banner('Wave cleared', 'Leaving soon. Grab your chest!');
        else hud.banner('Wave cleared', 'Some health restored');
        sfx.play('waveClear');
        this.say('waveClear', now);
        break;
      case 'travel':
        sfx.play('travel');
        this.travel(event.to);
        break;
      case 'playerDied':
        this.die();
        break;
    }
  }

  /** Dresses the scene for the arena the run is in. */
  private showArena(): void {
    const { arena, player } = this.run;
    this.arenaView.build(arena);
    this.enemyView.arena = arena;
    this.music.arena = arena;
    this.look.set(player.x, player.y);
    this.updateCamera(0);
  }

  private travel(to: ArenaId): void {
    this.curtain?.destroy();
    this.curtain = new Curtain(to, () => {
      this.run.arrive();
      this.showArena();
    }, () => {
      this.curtain = null;
      this.say(to, this.time.now / 1000);
      // If the player looked away in the meantime, wait for them.
      if (!document.hasFocus()) this.pause();
    });
  }

  private say(cue: Cue, now: number): void {
    const line = this.voice.say(cue, now);
    if (line) this.hud.say(line);
  }

  /** Slow motion, a hard shake and three rings of debris. */
  private bossDied({ x, y, radius }: Enemy, id: BossId): void {
    const { slowTime, sparks, shake } = FEEL.bossDeath;
    this.slowLeft = slowTime;
    this.shake(shake);
    this.effects.burst(x, y, 0, Math.PI, sparks, BOSS_COLOR[id]);
    this.effects.burst(x, y, 0, Math.PI, sparks, COLOR.bossTrim);
    for (const scale of [1, 1.8, 2.8]) this.effects.pop(x, y, radius * scale, COLOR.bossTrim);
    this.sfx.play('bossDeath');
  }

  private offerCards(): void {
    const { run } = this;
    this.levelUp = new LevelUp(run, (index) => {
      if (this.screen) return;
      this.sfx.play('card');
      this.closeCards();
      run.pick(index);
      this.applyVolumes();
    });
    this.applyVolumes();
  }

  private open(screen: Screen | null): void {
    this.screen?.destroy();
    this.screen = screen;
    this.applyVolumes();
  }

  private openMenu(): void {
    this.open(new MainMenu(loadBest(), loadBest(localStorage, 'chaos'), {
      play: () => this.begin('normal'),
      chaos: () => this.begin('chaos'),
      tutorial: () => this.scene.restart({ play: true, tutorial: true }),
      howTo: () => this.open(new HowToPlay(() => this.openMenu())),
      codex: () => this.open(new Codex(() => this.openMenu())),
      settings: () => this.openSettings(() => this.openMenu()),
    }));
  }

  private openSettings(back: () => void): void {
    const changed = (): void => {
      saveSettings(this.settings);
      this.applyVolumes();
    };
    this.open(new SettingsMenu(this.settings, changed, back));
  }

  private pause(): void {
    if (!this.playing || this.screen || this.curtain || this.run.over) return;
    const reopen = (): void => {
      this.open(null);
      this.pause();
    };
    this.open(new PauseMenu(this.run.items.list(), {
      resume: () => this.open(null),
      codex: () => this.open(new Codex(reopen)),
      settings: () => this.openSettings(reopen),
      restart: () => this.scene.restart({ play: true, mode: this.mode, tutorial: this.practising }),
      quit: () => this.scene.restart({ play: false }),
    }));
  }

  private applyVolumes(): void {
    const ducked = this.playing && Boolean(this.screen ?? this.levelUp ?? this.chestOpen);
    this.sfx.setVolumes(this.settings.effects, this.settings.music, ducked);
  }

  private shake({ duration, intensity }: { duration: number; intensity: number }): void {
    if (this.settings.shake) this.cameras.main.shake(duration * 1000, intensity);
  }

  private openChest(item: ItemInfo): void {
    const { run } = this;
    this.chestOpen = new ChestOpen(item, run.rewardTier, () => this.sfx.play(`open${item.rarity}`), () => {
      if (this.screen) return;
      this.closeCards();
      run.takeReward();
      this.say(item.rarity === 'Legendary' ? 'legendary' : 'chest', this.time.now / 1000);
      this.applyVolumes();
    });
    this.applyVolumes();
  }

  private closeCards(): void {
    this.levelUp?.destroy();
    this.levelUp = null;
    this.chestOpen?.destroy();
    this.chestOpen = null;
  }

  private die(): void {
    const { run } = this;
    this.playerView.hide();
    this.effects.burst(run.player.x, run.player.y, 0, Math.PI, FEEL.playerDeathSparks, COLOR.player);
    this.effects.pop(run.player.x, run.player.y, run.player.radius * 2, COLOR.player);
    this.sfx.play('gameOver');
    const result = run.result();
    const isBest = !run.debugUsed && saveIfBest(result);
    this.time.delayedCall(FEEL.gameOverDelay * 1000, () => {
      this.open(new GameOver(result, loadBest(localStorage, result.mode), isBest, {
        restart: () => this.scene.restart({ play: true, mode: this.mode }),
        quit: () => this.scene.restart({ play: false }),
      }));
    });
  }

  private updateAim(): void {
    if (!this.pointerSeen) return;
    const cam = this.cameras.main;
    const pointer = this.input.activePointer;
    const wx = cam.scrollX + cam.width / 2 + (pointer.x - cam.width / 2) / cam.zoom;
    const wy = cam.scrollY + cam.height / 2 + (pointer.y - cam.height / 2) / cam.zoom;
    this.cursor.setPosition(wx, wy).setVisible(!this.screen && !this.levelUp && !this.chestOpen);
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
