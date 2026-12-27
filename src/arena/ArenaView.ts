import type Phaser from 'phaser';
import { ARENA, ARENA_ORDER, CAMERA, SCENERY, type ArenaId, type PropKind } from '../config/balance';
import { COLOR } from '../config/theme';
import { rectSurface, type Vec } from '../core/geometry';
import { DEPTH } from '../scenes/depth';
import { ARENAS } from './layout';
import { LAMPS, paintProp, PROP_DETAIL, type Lamp } from './propArt';
import { LOOK, sequence } from './scenery';

type Image = Phaser.GameObjects.Image;

interface Critter {
  readonly image: Image;
  x: number;
  y: number;
  /** Direction along the edge it stands on. */
  readonly alongX: boolean;
  walk: number;
  readonly phase: number;
}

interface Flake {
  x: number;
  y: number;
  readonly speed: number;
  readonly size: number;
  readonly phase: number;
}

const PATTERN = 512;
const DECAL = 100;
const CRITTER = 64;
const DETAIL = 2;

/** Draws an arena and keeps it moving. Each prop matches what bullets hit exactly. */
export class ArenaView {
  private readonly parts: Phaser.GameObjects.GameObject[] = [];
  private outside!: Phaser.GameObjects.TileSprite;
  private lamps: { x: number; y: number; size: number; color: number; phase: number }[] = [];
  private critters: Critter[] = [];
  private readonly glow: Phaser.GameObjects.Graphics;
  private readonly shade: Phaser.GameObjects.Graphics;
  private readonly weather: Phaser.GameObjects.Graphics;
  private readonly flakes: Flake[];
  private id: ArenaId = ARENA_ORDER[0]!;

  constructor(private readonly scene: Phaser.Scene) {
    this.makeTextures();
    this.shade = scene.add.graphics().setDepth(DEPTH.floor + 3);
    this.glow = scene.add.graphics().setDepth(DEPTH.walls + 2);
    this.weather = scene.add.graphics().setDepth(DEPTH.effects - 1);
    const random = sequence(99);
    this.flakes = Array.from({ length: SCENERY.flakes }, () => ({
      x: random(), y: random(), speed: 0.6 + random() * 0.8, size: 1.2 + random() * 1.6, phase: random() * 20,
    }));
  }

  build(id: ArenaId): void {
    this.id = id;
    for (const part of this.parts.splice(0)) part.destroy();
    this.lamps = [];
    this.critters = [];
    const { scene } = this;
    const { width: w, height: h } = ARENA;
    const m = CAMERA.margin;
    const random = sequence(id.length * 7919 + id.charCodeAt(0));

    this.outside = scene.add.tileSprite(-m, -m, w + m * 2, h + m * 2, `outside-${id}`).setOrigin(0).setTileScale(1 / DETAIL);
    this.outside.setDepth(DEPTH.floor - 2);
    const floor = scene.add.tileSprite(0, 0, w, h, `floor-${id}`).setOrigin(0).setTileScale(1 / DETAIL).setDepth(DEPTH.floor - 1);
    this.parts.push(this.outside, floor);
    this.placeDecals(id, random);
    this.drawBorder(id);

    const shadow = scene.add.graphics().setDepth(DEPTH.floor + 2);
    shadow.fillStyle(COLOR.shadow, 0.55);
    shadow.fillRect(0, 0, w, SCENERY.shadow).fillRect(0, SCENERY.shadow, SCENERY.shadow, h - SCENERY.shadow);
    this.parts.push(shadow);
    for (const p of ARENAS[id]) {
      shadow.fillRoundedRect(p.x + SCENERY.shadow, p.y + SCENERY.shadow, p.w, p.h, p.round);
      const [cx, cy] = [p.x + p.w / 2, p.y + p.h / 2];
      this.parts.push(scene.add.image(cx, cy, `prop-${p.kind}`).setScale(1 / PROP_DETAIL).setAngle(p.angle).setDepth(DEPTH.walls));
      const [cos, sin] = [Math.cos((p.angle * Math.PI) / 180), Math.sin((p.angle * Math.PI) / 180)];
      for (const [x, y, size, color] of LAMPS[p.kind] ?? ([] as Lamp[])) {
        this.lamps.push({ x: cx + x * cos - y * sin, y: cy + x * sin + y * cos, size, color, phase: random() * 10 });
      }
    }
    this.placeCritters(id, random);
  }

  update(time: number, dt: number, player: Vec): void {
    const { drift } = LOOK[this.id];
    this.outside.tilePositionX = time * drift * DETAIL;
    this.outside.tilePositionY = Math.sin(time * 0.5) * drift * DETAIL * 0.5;
    this.glow.clear();
    const view = this.scene.cameras.main.worldView;
    for (const { x, y, size, color, phase } of this.lamps) {
      if (x < view.x - 50 || x > view.right + 50 || y < view.y - 50 || y > view.bottom + 50) continue;
      const k = 0.62 + 0.38 * Math.sin(time * 2.6 + phase * 3) * Math.sin(time * 1.1 + phase);
      // Fairy lights are too small for a wide halo to show.
      if (size >= 5) this.glow.fillStyle(color, 0.13 * k).fillCircle(x, y, size * 4);
      this.glow.fillStyle(color, 0.22 * k).fillCircle(x, y, size * 2);
      this.glow.fillStyle(color, 0.45 + 0.55 * k).fillCircle(x, y, size * 0.6);
    }
    this.moveCritters(time, dt, player);
    this.drawShade(time);
    this.drawWeather(time);
  }

  private makeTextures(): void {
    const { textures } = this.scene;
    const canvas = (key: string, size: number, draw: (ctx: CanvasRenderingContext2D) => void): void => {
      if (textures.exists(key)) return;
      const texture = textures.createCanvas(key, size, size)!;
      const ctx = texture.getContext();
      ctx.scale(DETAIL, DETAIL);
      draw(ctx);
      texture.refresh();
    };
    for (const id of ARENA_ORDER) {
      const look = LOOK[id];
      const tile = PATTERN / DETAIL;
      for (const part of ['outside', 'floor'] as const) {
        canvas(`${part}-${id}`, PATTERN, (ctx) => {
          ctx.fillStyle = look[part];
          ctx.fillRect(0, 0, tile, tile);
          (part === 'floor' ? look.paintFloor : look.paintOutside)(ctx, tile, sequence(part === 'floor' ? 41 : 17));
        });
      }
      look.decals.forEach((paint, i) => canvas(`decal-${id}-${i}`, DECAL * DETAIL, (ctx) => {
        ctx.translate(DECAL / 2, DECAL / 2);
        paint(ctx);
      }));
      canvas(`critter-${id}`, CRITTER * DETAIL, (ctx) => {
        ctx.translate(CRITTER / 2, CRITTER / 2);
        look.critter(ctx);
      });
      for (const { kind } of ARENAS[id]) this.propTexture(kind);
    }
  }

  private propTexture(kind: PropKind): void {
    const key = `prop-${kind}`;
    if (!this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, paintProp(kind));
  }

  /** Scatters flat details over the open floor. */
  private placeDecals(id: ArenaId, random: () => number): void {
    const { decals } = LOOK[id];
    const placed: Vec[] = [];
    for (let i = 0; i < 600 && placed.length < SCENERY.decals; i++) {
      const x = 60 + random() * (ARENA.width - 120);
      const y = 60 + random() * (ARENA.height - 120);
      if (ARENAS[id].some((p) => rectSurface(x, y, p).dist < 50)) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < SCENERY.decalGap)) continue;
      const image = this.scene.add.image(x, y, `decal-${id}-${placed.length % decals.length}`);
      this.parts.push(image.setScale(1 / DETAIL).setRotation(id === 'ship' ? 0 : random() * 6).setAlpha(SCENERY.decalAlpha).setDepth(DEPTH.floor));
      placed.push({ x, y });
    }
  }

  private drawBorder(id: ArenaId): void {
    const { border, borderLine, borderWidth: b } = LOOK[id];
    const { width: w, height: h } = ARENA;
    const num = (c: string): number => parseInt(c.slice(1), 16);
    const g = this.scene.add.graphics().setDepth(DEPTH.walls - 1);
    this.parts.push(g);
    if (id === 'snow') {
      // Snow piled up in soft heaps.
      g.fillStyle(num(borderLine));
      for (let x = -b; x < w + b; x += 90) g.fillCircle(x + 45, -b, 52).fillCircle(x + 30, h + b, 52);
      for (let y = -b; y < h + b; y += 90) g.fillCircle(-b, y + 45, 52).fillCircle(w + b, y + 30, 52);
    }
    g.fillStyle(num(border));
    if (id === 'snow') {
      for (let x = -b; x < w + b; x += 90) g.fillCircle(x + 45, -b + 3, 47).fillCircle(x + 30, h + b - 3, 47);
      for (let y = -b; y < h + b; y += 90) g.fillCircle(-b + 3, y + 45, 47).fillCircle(w + b - 3, y + 30, 47);
      // The heaps may not spill onto the ice.
    }
    g.fillRect(-b, -b, w + b * 2, b).fillRect(-b, h, w + b * 2, b).fillRect(-b, 0, b, h).fillRect(w, 0, b, h);
    if (id !== 'snow') {
      const step = id === 'ship' ? 120 : 68;
      g.lineStyle(id === 'ship' ? 5 : 2.5, num(borderLine));
      for (let x = 0; x <= w; x += step) g.lineBetween(x, -b, x, 0).lineBetween(x, h, x, h + b);
      for (let y = 0; y <= h; y += step) g.lineBetween(-b, y, 0, y).lineBetween(w, y, w + b, y);
      g.lineStyle(3, num(borderLine)).strokeRect(-b, -b, w + b * 2, h + b * 2);
      if (id === 'ship') {
        // Brass caps along the rail.
        for (let x = 60; x < w; x += step) g.fillStyle(0xe4c67c).fillCircle(x, -b / 2, 7).fillCircle(x, h + b / 2, 7);
        for (let y = 80; y < h; y += step) g.fillCircle(-b / 2, y, 7).fillCircle(w + b / 2, y, 7);
      }
    }
    g.lineStyle(4, num(borderLine)).strokeRect(-2, -2, w + 4, h + 4);
  }

  private placeCritters(id: ArenaId, random: () => number): void {
    const { width: w, height: h } = ARENA;
    const out = LOOK[id].borderWidth * 0.55 + (id === 'ship' ? 6 : 0);
    for (let i = 0; i < SCENERY.critters; i++) {
      const alongX = i % 5 < 3;
      const far = random() < 0.5;
      const x = alongX ? 60 + random() * (w - 120) : far ? w + out : -out;
      const y = alongX ? (far ? h + out : -out) : 60 + random() * (h - 120);
      const image = this.scene.add.image(x, y, `critter-${id}`).setScale(1 / DETAIL).setDepth(DEPTH.walls + 1);
      this.parts.push(image);
      this.critters.push({ image, x, y, alongX, walk: random() < 0.5 ? -1 : 1, phase: random() * 20 });
    }
  }

  /** They watch the player. Penguins waddle; birds hop, and hop faster when someone comes close. */
  private moveCritters(time: number, dt: number, player: Vec): void {
    for (const c of this.critters) {
      const near = Math.hypot(player.x - c.x, player.y - c.y) < SCENERY.startle;
      let lift: number;
      if (this.id === 'snow') {
        const moving = !near && Math.sin(time * 0.5 + c.phase) > 0;
        if (moving) {
          if (c.alongX) c.x += c.walk * SCENERY.waddle * dt;
          else c.y += c.walk * SCENERY.waddle * dt;
          const at = c.alongX ? c.x : c.y;
          const end = c.alongX ? ARENA.width : ARENA.height;
          if (at < 40) c.walk = 1;
          if (at > end - 40) c.walk = -1;
        }
        lift = near ? Math.abs(Math.sin(time * 9 + c.phase)) * 9 : 0;
        c.image.setRotation(moving ? Math.sin(time * 9 + c.phase) * 0.16 : 0);
        c.image.setFlipX(moving && c.alongX ? c.walk < 0 : player.x < c.x);
      } else {
        const beat = time * (near ? 9 : 2.2) + c.phase;
        lift = Math.max(0, Math.sin(beat) - (near ? 0 : 0.8)) * (near ? 14 : 30);
        c.image.setRotation(Math.sin(time * 1.7 + c.phase) * 0.07);
        c.image.setFlipX(player.x < c.x);
      }
      c.image.setPosition(c.x, c.y - lift);
    }
  }

  /** On the ship, shadows of the sails sway and gulls pass overhead. */
  private drawShade(time: number): void {
    const g = this.shade.clear();
    if (this.id !== 'ship') return;
    const sway = Math.sin(time * 0.45) * 36;
    g.fillStyle(COLOR.outline, 0.13);
    for (const x of [525, 1200, 1875]) {
      g.fillPoints([
        { x: x - 70 + sway * 0.4, y: 330 }, { x: x + 90 + sway, y: 270 },
        { x: x + 130 + sway, y: 1230 }, { x: x - 40 + sway * 0.4, y: 1290 },
      ], true);
    }
    g.fillStyle(COLOR.outline, 0.2);
    for (let i = 0; i < 3; i++) {
      const x = ((time * (70 + i * 18) + i * 1100) % (ARENA.width + 400)) - 200;
      const y = 260 + i * 480 + Math.sin(time * 0.7 + i) * 90;
      const flap = 5 + Math.sin(time * 6 + i * 2) * 5;
      g.fillEllipse(x, y, 26, 8);
      g.fillTriangle(x - 4, y, x + 6, y, x - 8, y - 22 - flap).fillTriangle(x - 4, y, x + 6, y, x - 8, y + 22 + flap);
    }
  }

  /** Snow in the south, fireflies in the cemetery. Both stay small and faint, unlike anything dangerous. */
  private drawWeather(time: number): void {
    const g = this.weather.clear();
    if (this.id === 'ship') return;
    const view = this.scene.cameras.main.worldView;
    if (view.width === 0) return;
    const snow = this.id === 'snow';
    const count = snow ? this.flakes.length : SCENERY.fireflies;
    const wrap = (v: number, size: number): number => ((v % size) + size) % size;
    for (let i = 0; i < count; i++) {
      const f = this.flakes[i]!;
      // Fixed to the world, but wrapped so there is always the same amount in view.
      const wx = f.x * view.width + (snow ? time * 26 * f.speed : 0) + Math.sin(time * 0.8 * f.speed + f.phase) * (snow ? 14 : 60);
      const wy = f.y * view.height + (snow ? time * 62 * f.speed : Math.cos(time * 0.6 * f.speed + f.phase * 2) * 45);
      const x = view.x + wrap(wx - view.x, view.width);
      const y = view.y + wrap(wy - view.y, view.height);
      if (snow) g.fillStyle(COLOR.white, 0.4).fillRect(x, y, f.size * 1.7, f.size * 1.7);
      else {
        const k = Math.max(0, Math.sin(time * 1.6 + f.phase * 3));
        g.fillStyle(0xffd27a, 0.14 * k).fillCircle(x, y, 9).fillStyle(0xffe7ad, 0.75 * k).fillCircle(x, y, 1.8);
      }
    }
  }
}
