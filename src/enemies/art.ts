import type Phaser from 'phaser';
import { ARENA_ORDER, BOSSES, ENEMIES, type ArenaId, type BossId, type EnemyKind } from '../config/balance';
import { BOSS_COLOR, COLOR } from '../config/theme';

/** Textures are drawn larger than life so they stay sharp on scaled displays. */
export const DETAIL = 3;
const PAD = 14;

type Ctx = CanvasRenderingContext2D;
const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
const INK = css(COLOR.outline);
const trim = css(COLOR.bossTrim);

function shape(ctx: Ctx, fill: string, path: () => void): void {
  ctx.beginPath();
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
}

const eyes = (ctx: Ctx, x: number, gap: number, size: number): void => {
  ctx.fillStyle = INK;
  for (const y of [-gap, gap]) {
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
};

/** Each kind has its own silhouette, facing right. */
const ART: Record<EnemyKind, (ctx: Ctx, r: number, fill: string) => void> = {
  basic(ctx, r, fill) {
    // Arms reaching forwards.
    for (const y of [-r * 0.62, r * 0.62]) shape(ctx, fill, () => ctx.roundRect(2, y - 3.5, r + 5, 7, 3.5));
    shape(ctx, fill, () => ctx.arc(0, 0, r - 1, 0, Math.PI * 2));
    eyes(ctx, r * 0.4, r * 0.32, 2.4);
  },
  fast(ctx, r, fill) {
    // A dart.
    shape(ctx, fill, () => {
      ctx.moveTo(r + 7, 0);
      ctx.lineTo(-r * 0.75, -r);
      ctx.lineTo(-r * 0.3, 0);
      ctx.lineTo(-r * 0.75, r);
      ctx.closePath();
    });
    eyes(ctx, r * 0.35, r * 0.22, 1.9);
  },
  tank(ctx, r, fill) {
    // A slab with heavy shoulders.
    for (const y of [-r * 0.78, r * 0.78]) shape(ctx, fill, () => ctx.roundRect(-r * 0.5, y - 8, r * 1.35, 16, 6));
    shape(ctx, fill, () => ctx.roundRect(-r * 0.82, -r * 0.82, r * 1.64, r * 1.64, 9));
    ctx.strokeRect(-r * 0.45, -r * 0.45, r * 0.6, r * 0.9);
    eyes(ctx, r * 0.52, r * 0.26, 3.2);
  },
  ranged(ctx, r, fill) {
    // A diamond with a barrel.
    shape(ctx, fill, () => ctx.roundRect(0, -5, r + 9, 10, 3));
    shape(ctx, fill, () => {
      ctx.moveTo(r, 0);
      ctx.lineTo(0, -r - 2);
      ctx.lineTo(-r, 0);
      ctx.lineTo(0, r + 2);
      ctx.closePath();
    });
    ctx.fillStyle = css(COLOR.white);
    ctx.beginPath();
    ctx.arc(1, 0, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },
};

/** A horned hulk with a glowing core. The major version wears a crown of spikes. */
function drawWarden(ctx: Ctx, r: number, body: string, crowned: boolean): void {
  const ring = (n: number, radius: number, turn = 0): void => polygon(ctx, n, radius, turn);
  if (crowned) {
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + (i / 8) * Math.PI * 2;
      shape(ctx, trim, () => {
        ctx.moveTo(Math.cos(a - 0.2) * r * 0.85, Math.sin(a - 0.2) * r * 0.85);
        ctx.lineTo(Math.cos(a) * (r + 11), Math.sin(a) * (r + 11));
        ctx.lineTo(Math.cos(a + 0.2) * r * 0.85, Math.sin(a + 0.2) * r * 0.85);
        ctx.closePath();
      });
    }
  }
  for (const side of [-1, 1]) {
    shape(ctx, trim, () => {
      ctx.moveTo(r * 0.45, side * r * 0.85);
      ctx.quadraticCurveTo(r * 1.15, side * r * 0.95, r * 1.25, side * r * 0.3);
      ctx.quadraticCurveTo(r * 0.95, side * r * 0.6, r * 0.7, side * r * 0.5);
      ctx.closePath();
    });
  }
  shape(ctx, body, () => ring(8, r - 1, Math.PI / 8));
  shape(ctx, '#5a2fd0', () => ring(8, r * 0.66, Math.PI / 8));
  shape(ctx, trim, () => ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2));
  shape(ctx, body, () => ctx.arc(0, 0, r * 0.15, 0, Math.PI * 2));
  eyes(ctx, r * 0.68, r * 0.24, 4);
}

const polygon = (ctx: Ctx, n: number, radius: number, turn = 0): void => {
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2;
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * radius, Math.sin(a) * radius);
  }
  ctx.closePath();
};

const BOSS_ART: Record<BossId, (ctx: Ctx, r: number, body: string) => void> = {
  warden: (ctx, r, body) => drawWarden(ctx, r, body, false),
  crowned: (ctx, r, body) => drawWarden(ctx, r, body, true),

  lamplighter(ctx, r, body) {
    // A walking lantern, with a pole over one shoulder and a lamp on its end.
    shape(ctx, '#7a5a3a', () => ctx.roundRect(-r * 0.8, r * 0.62, r * 1.95, 7, 3));
    shape(ctx, '#ffc93c', () => ctx.arc(r * 1.12, r * 0.72, 8, 0, Math.PI * 2));
    shape(ctx, body, () => polygon(ctx, 6, r));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }
    shape(ctx, '#ffc93c', () => polygon(ctx, 6, r * 0.58));
    shape(ctx, '#fff6d6', () => ctx.ellipse(-2, 0, r * 0.3, r * 0.2, 0, 0, Math.PI * 2));
    eyes(ctx, r * 0.76, r * 0.24, 3.4);
  },

  spadeworth(ctx, r, body) {
    // A heavy mole of a man with a spade for each hand.
    for (const side of [-1, 1]) {
      shape(ctx, '#6d4527', () => ctx.roundRect(-r * 0.1, side * r * 0.72 - 4, r * 0.9, 8, 3));
      shape(ctx, '#c9d3d8', () => {
        ctx.moveTo(r * 0.66, side * r * 0.72 - 12);
        ctx.lineTo(r * 1.02, side * r * 0.72 - 11);
        ctx.quadraticCurveTo(r * 1.36, side * r * 0.72, r * 1.02, side * r * 0.72 + 11);
        ctx.lineTo(r * 0.66, side * r * 0.72 + 12);
        ctx.closePath();
      });
    }
    shape(ctx, body, () => ctx.ellipse(-2, 0, r - 2, r * 0.86, 0, 0, Math.PI * 2));
    // A flat cap.
    shape(ctx, '#5d6a45', () => ctx.arc(-r * 0.2, 0, r * 0.56, 0, Math.PI * 2));
    shape(ctx, '#5d6a45', () => ctx.ellipse(r * 0.26, 0, r * 0.18, r * 0.44, 0, 0, Math.PI * 2));
    eyes(ctx, r * 0.66, r * 0.24, 3.4);
  },

  choirmaster(ctx, r, body) {
    // Trailing robes, a frilled collar and a baton.
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + ((i - 4) / 4) * 1.75;
      shape(ctx, '#1f5588', () => ctx.ellipse(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, r * 0.28, r * 0.15, a, 0, Math.PI * 2));
    }
    shape(ctx, body, () => ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      shape(ctx, trim, () => ctx.arc(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.16, 0, Math.PI * 2));
    }
    shape(ctx, '#9cc6e8', () => ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2));
    // Mid-note, as always.
    shape(ctx, INK, () => ctx.ellipse(r * 0.3, 0, r * 0.08, r * 0.14, 0, 0, Math.PI * 2));
    eyes(ctx, r * 0.1, r * 0.22, 3.6);
    shape(ctx, '#fff', () => ctx.roundRect(r * 0.62, -r * 0.62, r * 0.6, 5, 2));
  },

  magistrate(ctx, r, body) {
    // Square robes, a curled wig with nobody under it, and a gavel.
    shape(ctx, body, () => ctx.roundRect(-r * 0.86, -r * 0.92, r * 1.4, r * 1.84, 10));
    shape(ctx, '#3d3d50', () => ctx.roundRect(-r * 0.6, -r * 0.6, r * 1.1, r * 1.2, 8));
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        shape(ctx, '#f4f1ea', () => ctx.arc(-r * 0.42 + i * r * 0.27, side * r * 0.4, r * 0.17, 0, Math.PI * 2));
      }
    }
    shape(ctx, '#f4f1ea', () => ctx.ellipse(-r * 0.06, 0, r * 0.46, r * 0.36, 0, 0, Math.PI * 2));
    shape(ctx, '#14141c', () => ctx.ellipse(r * 0.24, 0, r * 0.2, r * 0.28, 0, 0, Math.PI * 2));
    ctx.fillStyle = trim;
    for (const y of [-r * 0.12, r * 0.12]) {
      ctx.beginPath();
      ctx.arc(r * 0.28, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    shape(ctx, '#a8763e', () => ctx.roundRect(r * 0.3, r * 0.66, r * 0.7, 6, 2));
    shape(ctx, '#a8763e', () => ctx.roundRect(r * 0.86, r * 0.44, 13, r * 0.55, 4));
  },
};

/** What the local dead are wearing. The Echo Yard's never dressed up. */
const COSTUME: Partial<Record<ArenaId, (ctx: Ctx, r: number) => void>> = {
  ship(ctx, r) {
    // A knotted bandana.
    for (const side of [-1, 1]) {
      shape(ctx, '#7d2c40', () => ctx.ellipse(-r * 0.86, side * r * 0.2, r * 0.3, r * 0.13, side * -0.5, 0, Math.PI * 2));
    }
    shape(ctx, '#96354c', () => ctx.arc(-r * 0.2, 0, r * 0.54, 0, Math.PI * 2));
    ctx.fillStyle = '#f1e3c8';
    for (const [x, y] of [[-0.42, -0.2], [-0.05, -0.26], [-0.22, 0.02], [-0.44, 0.24], [-0.02, 0.24]] as const) {
      ctx.beginPath();
      ctx.arc(x * r, y * r, r * 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  snow(ctx, r) {
    // A bobble hat with a fur brim.
    shape(ctx, '#f4f8fb', () => ctx.arc(-r * 0.18, 0, r * 0.6, 0, Math.PI * 2));
    shape(ctx, '#96354c', () => ctx.arc(-r * 0.24, 0, r * 0.44, 0, Math.PI * 2));
    shape(ctx, '#f4f8fb', () => ctx.arc(-r * 0.62, r * 0.22, r * 0.2, 0, Math.PI * 2));
  },
};

export const enemyTexture = (kind: EnemyKind, arena: ArenaId): string => `${kind}-${arena}`;

export const isBoss = (who: EnemyKind | BossId): who is BossId => who in BOSSES;

/** Draws an enemy or boss, facing right, around the origin. */
function paint(ctx: Ctx, who: EnemyKind | BossId, arena?: ArenaId): void {
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  if (isBoss(who)) BOSS_ART[who](ctx, BOSSES[who].radius, css(BOSS_COLOR[who]));
  else {
    ART[who](ctx, ENEMIES[who].radius, css(COLOR[who]));
    // Small enough that the body colour still says which kind it is.
    if (arena) COSTUME[arena]?.(ctx, ENEMIES[who].radius * (who === 'fast' ? 0.5 : 0.7));
  }
}

const halfSize = (who: EnemyKind | BossId): number => (isBoss(who) ? BOSSES[who] : ENEMIES[who]).radius + PAD;

export function makeTextures(scene: Phaser.Scene): void {
  const make = (key: string, who: EnemyKind | BossId, arena?: ArenaId): void => {
    if (scene.textures.exists(key)) return;
    const half = halfSize(who);
    const texture = scene.textures.createCanvas(key, half * 2 * DETAIL, half * 2 * DETAIL)!;
    const ctx = texture.getContext();
    ctx.scale(DETAIL, DETAIL);
    ctx.translate(half, half);
    paint(ctx, who, arena);
    texture.refresh();
  };
  for (const id of Object.keys(BOSS_ART) as BossId[]) make(id, id);
  for (const kind of Object.keys(ART) as EnemyKind[]) {
    for (const arena of ARENA_ORDER) make(enemyTexture(kind, arena), kind, arena);
  }
}

/** The same drawing as a picture for the codex. */
export function portrait(who: EnemyKind | BossId): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const size = 168;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const scale = size / 2 / halfSize(who);
  ctx.scale(scale, scale);
  ctx.translate(size / 2 / scale, size / 2 / scale);
  paint(ctx, who);
  return canvas;
}
