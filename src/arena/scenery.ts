import type { ArenaId } from '../config/balance';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** A small repeatable random source, so the floor looks the same every time. */
export function sequence(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

export interface Look {
  /** Beyond the edge, and how fast it drifts. */
  readonly outside: string;
  readonly drift: number;
  readonly floor: string;
  /** The border bullets bounce off, and its darker line. */
  readonly border: string;
  readonly borderLine: string;
  readonly borderWidth: number;
  readonly paintOutside: (ctx: Ctx, size: number, random: () => number) => void;
  readonly paintFloor: (ctx: Ctx, size: number, random: () => number) => void;
  /** Flat things on the floor. Faint, so they never look solid. */
  readonly decals: readonly ((ctx: Ctx) => void)[];
  readonly critter: (ctx: Ctx) => void;
}

const dot = (ctx: Ctx, x: number, y: number, r: number, fill: string): void => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
};
const oval = (ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, turn = 0): void => {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
};
const path = (ctx: Ctx, color: string, width: number, ...p: number[]): void => {
  ctx.beginPath();
  for (let i = 0; i < p.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](p[i]!, p[i + 1]!);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.stroke();
};
/** Draws a mark, and again across any edge it overlaps, so the pattern repeats without a seam. */
const wrapped = (ctx: Ctx, size: number, x: number, y: number, draw: () => void): void => {
  for (const ox of [-size, 0, size]) {
    for (const oy of [-size, 0, size]) {
      ctx.save();
      ctx.translate(x + ox, y + oy);
      draw();
      ctx.restore();
    }
  }
};
const waves = (color: string) => (ctx: Ctx, size: number, random: () => number): void => {
  for (let i = 0; i < 26; i++) {
    const w = 14 + random() * 20;
    wrapped(ctx, size, random() * size, random() * size, () => {
      ctx.beginPath();
      ctx.arc(-w / 2, 0, w / 2, Math.PI, TAU);
      ctx.arc(w / 2, 0, w / 2, Math.PI, TAU);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    });
  }
};

export const LOOK: Record<ArenaId, Look> = {
  yard: {
    outside: '#0f232c', drift: 0, floor: '#1c3d49', border: '#e2cfab', borderLine: '#a88a5c', borderWidth: 48,
    paintOutside(ctx, size, random) {
      for (let i = 0; i < 40; i++) {
        wrapped(ctx, size, random() * size, random() * size, () => path(ctx, '#1b3a40', 2.5, -5, 0, -7, -9, -1, 0, 0, -12, 2, 0, 8, -8));
      }
    },
    paintFloor(ctx, size, random) {
      // Uneven flagstones with grass in the gaps.
      const rows = 5;
      const h = size / rows;
      for (let row = 0; row < rows; row++) {
        let x = -random() * 40;
        const first = x;
        while (x < first + size - 30) {
          const w = Math.min(60 + random() * 80, first + size - x);
          const fill = ['#20444f', '#214651', '#1e414d', '#234a55'][Math.floor(random() * 4)]!;
          for (const ox of [0, size]) {
            ctx.beginPath();
            ctx.roundRect(x + ox + 2, row * h + 2, w - 4, h - 4, 9);
            ctx.fillStyle = fill;
            ctx.fill();
          }
          x += w;
        }
      }
      for (let i = 0; i < 7; i++) {
        const y = Math.floor(random() * rows) * h;
        wrapped(ctx, size, random() * size, y, () => path(ctx, '#2f5f56', 2, -5, 4, -6, -4, -1, 4, 0, -7, 2, 4, 7, -3));
      }
    },
    decals: [
      (ctx) => path(ctx, '#16323d', 2.5, -34, 6, -14, -6, 0, 5, 18, -10, 36, -4),
      (ctx) => {
        for (const [x, y, a] of [[-18, 4, 0.5], [2, -10, 2], [16, 10, 1.2], [26, -6, 0.2], [-6, 16, 2.6]] as const) oval(ctx, x, y, 7, 3.2, '#8a6d3c', a);
      },
      (ctx) => {
        for (const [x, y] of [[-16, 2], [0, -9], [12, 6], [-4, 12], [22, -6]] as const) {
          for (let i = 0; i < 5; i++) dot(ctx, x + Math.cos((i / 5) * TAU) * 3.4, y + Math.sin((i / 5) * TAU) * 3.4, 2.2, '#cfd8e6');
          dot(ctx, x, y, 2, '#e8c25c');
        }
      },
      (ctx) => {
        oval(ctx, 0, 0, 38, 20, '#17343f');
        oval(ctx, -8, -5, 14, 5, '#2b5866', -0.2);
      },
    ],
    // A crow.
    critter(ctx) {
      oval(ctx, -13, 3, 11, 4, '#1a2a38', 0.35);
      oval(ctx, 0, 0, 13, 9, '#26394a', -0.25);
      oval(ctx, -3, 0, 10, 5.5, '#1a2a38', 0.1);
      dot(ctx, 11, -8, 6.5, '#26394a');
      ctx.beginPath();
      ctx.moveTo(16, -10);
      ctx.lineTo(25, -6);
      ctx.lineTo(16, -5);
      ctx.fillStyle = '#d9a441';
      ctx.fill();
      dot(ctx, 13, -9.5, 1.8, '#fff');
      path(ctx, '#d9a441', 2, -1, 8, -2, 15, 3, 15);
      path(ctx, '#d9a441', 2, 4, 7, 5, 15, 10, 15);
    },
  },

  ship: {
    outside: '#123f58', drift: 14, floor: '#4b372a', border: '#b98148', borderLine: '#6e4a2a', borderWidth: 30,
    paintOutside: waves('#2b6480'),
    paintFloor(ctx, size, random) {
      const planks = 8;
      const h = size / planks;
      for (let i = 0; i < planks; i++) {
        ctx.fillStyle = ['#4e3a2c', '#503b2c', '#493529', '#543f30'][Math.floor(random() * 4)]!;
        ctx.fillRect(0, i * h + 1, size, h - 2);
        const joint = random() * size;
        ctx.fillStyle = '#3a2a20';
        ctx.fillRect(joint, i * h, 2.5, h);
        for (const x of [-8, 11]) for (const y of [8, h - 8]) wrapped(ctx, size, joint + x, i * h + y, () => dot(ctx, 0, 0, 1.8, '#36271e'));
        const grain = random() * size;
        wrapped(ctx, size, grain, i * h + h * 0.5, () => {
          path(ctx, '#443227', 1.8, -40, 3, -10, -2, 24, 2, 48, -1);
          if (i % 3 === 0) oval(ctx, 0, 0, 7, 3.5, '#3f2e24');
        });
      }
      ctx.fillStyle = '#3a2a20';
      for (let i = 0; i < planks; i++) ctx.fillRect(0, i * h - 1, size, 2);
    },
    decals: [
      (ctx) => {
        // A hatch with a grating over the hold.
        ctx.fillStyle = '#38281e';
        ctx.fillRect(-36, -28, 72, 56);
        ctx.fillStyle = '#261a13';
        for (let x = 0; x < 5; x++) for (let y = 0; y < 4; y++) ctx.fillRect(-30 + x * 12.5, -23 + y * 12, 9, 8.5);
      },
      (ctx) => {
        for (const r of [22, 16, 10]) {
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, TAU);
          ctx.strokeStyle = r === 16 ? '#7d684a' : '#8d7753';
          ctx.lineWidth = 5;
          ctx.stroke();
        }
        path(ctx, '#8d7753', 5, 22, 4, 34, 14, 46, 8);
      },
      (ctx) => {
        for (const [x, y] of [[-14, 3], [-2, -6], [8, 5], [18, -3], [2, 12]] as const) {
          dot(ctx, x, y, 5, '#8a6a2c');
          dot(ctx, x, y, 3.4, '#b8923f');
        }
      },
      (ctx) => {
        // A map to somewhere else.
        ctx.rotate(-0.2);
        ctx.fillStyle = '#8f7a56';
        ctx.fillRect(-26, -18, 52, 36);
        ctx.setLineDash([4, 4]);
        path(ctx, '#5a4630', 2, -20, 10, -8, -4, 4, 6, 14, -6);
        ctx.setLineDash([]);
        path(ctx, '#6b2a35', 2.5, 12, -11, 20, -3);
        path(ctx, '#6b2a35', 2.5, 20, -11, 12, -3);
      },
    ],
    // A gull.
    critter(ctx) {
      oval(ctx, -13, 1, 9, 3.5, '#6f8391', 0.2);
      oval(ctx, 0, 0, 13, 9, '#eef3f6', -0.2);
      oval(ctx, -4, -1, 10, 5, '#a4b5c0', 0.1);
      dot(ctx, 11, -9, 6.5, '#eef3f6');
      ctx.beginPath();
      ctx.moveTo(16, -11);
      ctx.lineTo(25, -7);
      ctx.lineTo(16, -6);
      ctx.fillStyle = '#e8a93c';
      ctx.fill();
      dot(ctx, 13, -10, 1.6, '#0f232c');
      path(ctx, '#e8a93c', 2, -1, 8, -2, 15, 3, 15);
      path(ctx, '#e8a93c', 2, 4, 7, 5, 15, 10, 15);
    },
  },

  snow: {
    outside: '#0d2a42', drift: 6, floor: '#2b4a66', border: '#cfe1ec', borderLine: '#7fa3ba', borderWidth: 48,
    paintOutside(ctx, size, random) {
      waves('#1f4a66')(ctx, size, random);
      for (let i = 0; i < 5; i++) {
        const r = 14 + random() * 20;
        wrapped(ctx, size, random() * size, random() * size, () => {
          oval(ctx, 3, 5, r, r * 0.7, '#0a2034');
          oval(ctx, 0, 0, r, r * 0.7, '#a9c8da');
          oval(ctx, -2, -2, r * 0.75, r * 0.5, '#cfe1ec');
        });
      }
    },
    paintFloor(ctx, size, random) {
      for (let i = 0; i < 12; i++) {
        const [rx, ry, turn] = [40 + random() * 60, 20 + random() * 30, random() * 0.8 - 0.4];
        const fill = ['#2f5170', '#2e4f6d', '#294762'][i % 3]!;
        wrapped(ctx, size, random() * size, random() * size, () => oval(ctx, 0, 0, rx, ry, fill, turn));
      }
      for (let i = 0; i < 9; i++) {
        const len = 14 + random() * 26;
        wrapped(ctx, size, random() * size, random() * size, () => path(ctx, '#3f6688', 2, 0, 0, len, -len * 0.5));
      }
      for (let i = 0; i < 26; i++) wrapped(ctx, size, random() * size, random() * size, () => dot(ctx, 0, 0, 1.4, '#577f9f'));
    },
    decals: [
      (ctx) => {
        oval(ctx, 0, 0, 46, 22, '#4b7190');
        oval(ctx, -6, -4, 32, 13, '#5c84a3');
      },
      (ctx) => {
        path(ctx, '#203a53', 2.5, -40, 8, -18, -4, -4, 6, 16, -8, 40, 0);
        path(ctx, '#203a53', 2, -4, 6, 4, 22);
        path(ctx, '#203a53', 2, 16, -8, 12, -24);
      },
      (ctx) => {
        // Penguin tracks.
        for (let i = 0; i < 6; i++) {
          const [x, y] = [-40 + i * 16, i % 2 ? 6 : -6];
          for (const a of [-0.5, 0, 0.5]) path(ctx, '#203a53', 2.5, x, y, x + Math.cos(a) * 8, y + Math.sin(a) * 8);
        }
      },
      (ctx) => {
        oval(ctx, 0, 0, 15, 6, '#7b9bb3');
        ctx.beginPath();
        ctx.moveTo(-13, 0);
        ctx.lineTo(-23, -7);
        ctx.lineTo(-23, 7);
        ctx.fill();
        dot(ctx, 9, -1, 1.6, '#203a53');
      },
    ],
    // A penguin, dressed for the season.
    critter(ctx) {
      oval(ctx, -4, 15, 5, 2.5, '#e8a93c');
      oval(ctx, 5, 15, 5, 2.5, '#e8a93c');
      oval(ctx, 0, 1, 11, 15, '#1d2f3f');
      oval(ctx, 3, 4, 8, 11, '#f4f8fb');
      oval(ctx, -9, 3, 3.5, 9, '#16242f', 0.25);
      dot(ctx, 2, -11, 8, '#1d2f3f');
      dot(ctx, 6, -9, 4.5, '#f4f8fb');
      dot(ctx, 6, -11, 1.6, '#0f232c');
      ctx.beginPath();
      ctx.moveTo(9, -10);
      ctx.lineTo(17, -7);
      ctx.lineTo(9, -5);
      ctx.fillStyle = '#e8a93c';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-6, -16);
      ctx.quadraticCurveTo(-2, -28, -14, -24);
      ctx.quadraticCurveTo(-4, -30, 9, -16);
      ctx.fillStyle = '#9c2f45';
      ctx.fill();
      path(ctx, '#fff', 4, -6, -16, 9, -16);
      dot(ctx, -14, -23, 3, '#fff');
      path(ctx, '#4f6fb8', 4, -6, -4, 9, -3);
    },
  },
};
