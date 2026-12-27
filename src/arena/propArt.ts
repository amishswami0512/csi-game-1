import { PROPS, type PropKind } from '../config/balance';
import { COLOR } from '../config/theme';

type Ctx = CanvasRenderingContext2D;
const INK = '#0f232c';
const TAU = Math.PI * 2;

const circle = (ctx: Ctx, x: number, y: number, r: number, fill?: string): void => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  if (fill) ctx.fillStyle = fill;
  if (fill) ctx.fill();
  else ctx.stroke();
};
const box = (ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string, line = false): void => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) ctx.stroke();
};
const line = (ctx: Ctx, ...points: number[]): void => {
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](points[i]!, points[i + 1]!);
  ctx.stroke();
};
const pen = (ctx: Ctx, color: string, width: number): void => {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
};
/** A star or a ragged ring of branches. */
const spiky = (ctx: Ctx, n: number, outer: number, inner: number, fill: string, turn = 0): void => {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = turn + (i / (n * 2)) * TAU;
    const r = i % 2 ? inner : outer;
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
};
const wood = (ctx: Ctx, w: number, h: number, planks: number, color: string): void => {
  pen(ctx, color, 2);
  for (let i = 1; i < planks; i++) line(ctx, -w / 2, -h / 2 + (h * i) / planks, w / 2, -h / 2 + (h * i) / planks);
};
const branches = (ctx: Ctx, r: number): void => {
  for (const [k, fill] of [[1, '#1d4a3a'], [0.8, '#27604a'], [0.58, '#34775a'], [0.36, '#468c6b']] as const) {
    spiky(ctx, Math.round(9 + k * 7), r * k, r * k * 0.76, fill, k * 2);
  }
  pen(ctx, '#dfeef5', r * 0.07);
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const a = i * 2.3;
    const d = r * (0.35 + ((i * 37) % 50) / 100);
    ctx.beginPath();
    ctx.arc(0, 0, d, a, a + 0.42);
    ctx.stroke();
  }
};

/** Main colour, edge colour and details of each prop, centred on the origin. The outline is added afterwards. */
const ART: Record<PropKind, { readonly fill: string; readonly edge: string; readonly draw: (ctx: Ctx, w: number, h: number) => void }> = {
  // The Echo Yard: pale stone and old bell metal.
  column: {
    fill: '#e2cfab', edge: '#a88a5c',
    draw(ctx, w) {
      const r = w / 2;
      pen(ctx, '#c6ab7c', 2.5);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        line(ctx, Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68, Math.cos(a) * r, Math.sin(a) * r);
      }
      circle(ctx, 0, 0, r * 0.68, '#f4e8cf');
      circle(ctx, 0, 0, r * 0.46, '#b98f4d');
      circle(ctx, -2, -2, r * 0.36, '#d8ae66');
      circle(ctx, 0, 0, r * 0.14, '#8a6630');
      pen(ctx, '#c6ab7c', 1.6);
      line(ctx, r * 0.5, -r * 0.44, r * 0.62, -r * 0.2, r * 0.5, -r * 0.02);
    },
  },
  bell: {
    fill: '#cfb98f', edge: '#a88a5c',
    draw(ctx, w) {
      const r = w / 2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + 0.2;
        circle(ctx, Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, 2.6, '#8a6f45');
      }
      circle(ctx, 0, 0, r * 0.74, '#7d5a28');
      circle(ctx, 0, 0, r * 0.7, '#c4923f');
      circle(ctx, 0, 0, r * 0.52, '#dcae58');
      pen(ctx, '#8f6a2c', 2.5);
      circle(ctx, 0, 0, r * 0.61);
      circle(ctx, 0, 0, r * 0.4);
      circle(ctx, -r * 0.18, -r * 0.2, r * 0.13, '#f6dc9d');
      // The yoke it hangs from.
      box(ctx, -r * 0.94, -6, r * 1.88, 12, 3, '#6f5136');
      circle(ctx, 0, 0, 8, '#4d3826');
    },
  },
  tomb: {
    fill: '#d9c8a6', edge: '#a88a5c',
    draw(ctx, w, h) {
      box(ctx, -w * 0.38, -h * 0.38, w * 0.76, h * 0.76, 6, '#f0e3c9');
      pen(ctx, '#bda276', 2.5);
      ctx.strokeRect(-w * 0.32, -h * 0.32, w * 0.64, h * 0.64);
      box(ctx, -4, -h * 0.24, 8, h * 0.42, 1, '#a58a5e');
      box(ctx, -h * 0.13, -h * 0.13, h * 0.26, 8, 1, '#a58a5e');
      // Moss, and a candle someone keeps lit.
      for (const [x, y, r] of [[-38, 34, 9], [-30, 40, 7], [39, -36, 7]] as const) circle(ctx, x, y, r, '#5f7350');
      circle(ctx, 31, 31, 6, '#fff7e4');
    },
  },
  wall: {
    fill: '#e2cfab', edge: '#a88a5c',
    draw(ctx, w, h) {
      pen(ctx, '#bfa273', 2);
      line(ctx, -w / 2, 0, w / 2, 0);
      for (let i = 0; i < 6; i++) {
        line(ctx, -w / 2 + 18 + i * 34, -h / 2, -w / 2 + 18 + i * 34, 0);
        line(ctx, -w / 2 + 35 + i * 34, 0, -w / 2 + 35 + i * 34, h / 2);
      }
      box(ctx, -w / 2 + 40, -h / 2 + 4, 26, h / 2 - 7, 2, '#f4e8cf');
      box(ctx, 24, 4, 26, h / 2 - 8, 2, '#d0ba90');
      for (const [x, y, r] of [[-88, 12, 8], [-79, 16, 6], [70, -14, 7], [80, -15, 5]] as const) circle(ctx, x, y, r, '#5f7350');
      circle(ctx, 0, 0, 10, '#8a6630');
      circle(ctx, 0, 0, 6, '#ffe2a0');
    },
  },

  // The Unpaid Debt: oak, brass and rope.
  mainmast: {
    fill: '#c79a5f', edge: '#7a5430',
    draw(ctx, w) {
      const r = w / 2;
      pen(ctx, '#a67a45', 2.5);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        line(ctx, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, Math.cos(a) * r, Math.sin(a) * r);
      }
      pen(ctx, '#f1dfb8', 5);
      circle(ctx, 0, 0, r * 0.8);
      pen(ctx, '#b08e5a', 1.5);
      circle(ctx, 0, 0, r * 0.8);
      circle(ctx, 0, 0, r * 0.5, '#6e4a2a');
      circle(ctx, 0, 0, r * 0.4, '#e0b77c');
      pen(ctx, '#b98d55', 2);
      for (const k of [0.3, 0.2, 0.1]) circle(ctx, 1, -1, r * k);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + Math.PI / 4;
        circle(ctx, Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, 7, '#4d3826');
        circle(ctx, Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, 4, '#ffe2a0');
      }
    },
  },
  mast: {
    fill: '#c79a5f', edge: '#7a5430',
    draw(ctx, w) {
      const r = w / 2;
      // A coil of rope around the foot of the mast.
      for (const [k, c] of [[0.84, '#e8d5a8'], [0.7, '#d6bf8c'], [0.56, '#e8d5a8']] as const) {
        pen(ctx, c, r * 0.13);
        circle(ctx, 0, 0, r * k);
        ctx.setLineDash([4, 5]);
        pen(ctx, '#a98c58', 1.6);
        circle(ctx, 0, 0, r * k);
        ctx.setLineDash([]);
      }
      circle(ctx, 0, 0, r * 0.44, '#6e4a2a');
      circle(ctx, 0, 0, r * 0.36, '#e0b77c');
      pen(ctx, '#b98d55', 2);
      circle(ctx, 1, 0, r * 0.22);
      circle(ctx, 1, 0, r * 0.1);
    },
  },
  barrel: {
    fill: '#c08a4c', edge: '#6e4a2a',
    draw(ctx, w) {
      const r = w / 2;
      circle(ctx, 0, 0, r * 0.78, '#d9a566');
      pen(ctx, '#a06f3a', 2);
      for (const x of [-15, -5, 5, 15]) line(ctx, x, -Math.sqrt(625 - x * x), x, Math.sqrt(625 - x * x));
      pen(ctx, '#7f8b92', 4.5);
      circle(ctx, 0, 0, r * 0.82);
      circle(ctx, 8, 8, 4.5, '#5a3d22');
    },
  },
  crate: {
    fill: '#cb9c60', edge: '#6e4a2a',
    draw(ctx, w, h) {
      wood(ctx, w, h, 5, '#a27540');
      pen(ctx, '#e3bb82', 11);
      ctx.strokeRect(-w / 2 + 9, -h / 2 + 9, w - 18, h - 18);
      line(ctx, -w / 2 + 12, -h / 2 + 12, w / 2 - 12, h / 2 - 12);
      pen(ctx, '#a27540', 1.5);
      ctx.strokeRect(-w / 2 + 15, -h / 2 + 15, w - 30, h - 30);
      for (const x of [-1, 1]) for (const y of [-1, 1]) circle(ctx, x * (w / 2 - 9), y * (h / 2 - 9), 2.6, '#5a3d22');
    },
  },
  cargo: {
    fill: '#cb9c60', edge: '#6e4a2a',
    draw(ctx, w, h) {
      // Two chests and a sack, lashed together under rope.
      box(ctx, -w / 2 + 6, -h / 2 + 6, 62, h - 12, 5, '#8c5a32');
      box(ctx, -w / 2 + 6, -4, 62, 8, 1, '#e4c67c');
      box(ctx, -w / 2 + 31, -9, 12, 18, 2, '#e4c67c');
      box(ctx, -20, -h / 2 + 6, 52, h - 12, 3, '#dcb27a');
      pen(ctx, '#a27540', 2);
      for (const x of [-7, 6, 19]) line(ctx, x, -h / 2 + 6, x, h / 2 - 6);
      ctx.beginPath();
      ctx.ellipse(62, 0, 25, 20, 0, 0, TAU);
      ctx.fillStyle = '#efe0bc';
      ctx.fill();
      circle(ctx, 55, 0, 5, '#b9a273');
      pen(ctx, '#f6ead0', 4);
      for (const x of [-26, 36]) line(ctx, x, -h / 2, x, h / 2);
    },
  },
  cannon: {
    fill: '#a5713f', edge: '#5f3f24',
    draw(ctx, w, h) {
      wood(ctx, w, h, 4, '#855830');
      for (const x of [-30, 22]) for (const y of [-1, 1]) box(ctx, x - 10, y * (h / 2 - 7) - 5, 20, 10, 3, '#4d3826');
      box(ctx, -w / 2 + 14, -14, w - 22, 28, 9, '#46545c');
      box(ctx, -w / 2 + 18, -10, w - 34, 8, 4, '#71828b');
      for (const x of [-22, 8, 36]) box(ctx, x, -16, 7, 32, 2, '#2f3b42');
      circle(ctx, -w / 2 + 15, 0, 7, '#2f3b42');
      circle(ctx, -28, 0, 3, '#e4c67c');
    },
  },
  longboat: {
    fill: '#8c5a32', edge: '#5f3f24',
    draw(ctx, w, h) {
      box(ctx, -w / 2 + 9, -h / 2 + 9, w - 18, h - 18, h / 2 - 9, '#d3a467');
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-w / 2 + 9, -h / 2 + 9, w - 18, h - 18, h / 2 - 9);
      ctx.clip();
      wood(ctx, w, h, 6, '#b08246');
      for (const x of [-58, -8, 42]) {
        box(ctx, x, -h / 2, 17, h, 1, '#8c5a32');
        box(ctx, x + 2, -h / 2, 8, h, 1, '#a87040');
      }
      ctx.restore();
      pen(ctx, '#f0dcae', 5);
      ctx.lineCap = 'round';
      line(ctx, -82, 10, 66, -14);
      line(ctx, -82, -8, 66, 16);
      for (const y of [-15, 17]) {
        ctx.beginPath();
        ctx.ellipse(76, y, 14, 6, y < 0 ? -0.16 : 0.16, 0, TAU);
        ctx.fillStyle = '#f0dcae';
        ctx.fill();
      }
    },
  },

  // The Last Noel: snow, pine and far too many decorations.
  tree: {
    fill: '#17392d', edge: '#dfeef5',
    draw(ctx, w) {
      branches(ctx, w / 2);
      pen(ctx, '#e8c25c', 3);
      ctx.beginPath();
      for (let a = 0; a < TAU * 3; a += 0.1) ctx.lineTo(Math.cos(a) * (12 + a * 2.5), Math.sin(a) * (12 + a * 2.5));
      ctx.stroke();
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4;
        const d = 18 + i * 3.4;
        circle(ctx, Math.cos(a) * d, Math.sin(a) * d, 5, ['#9c2f45', '#5f8dd8', '#e8c25c'][i % 3]);
        circle(ctx, Math.cos(a) * d - 1.5, Math.sin(a) * d - 1.5, 1.6, '#fff');
      }
      spiky(ctx, 5, 17, 7.5, '#a87a22', 0.3);
      spiky(ctx, 5, 14, 6, '#ffe48a', 0.3);
    },
  },
  pine: {
    fill: '#17392d', edge: '#dfeef5',
    draw(ctx, w) {
      branches(ctx, w / 2);
      circle(ctx, 0, 0, 4, '#eef6fa');
    },
  },
  igloo: {
    fill: '#d6e6f0', edge: '#8fb0c6',
    draw(ctx, w) {
      const r = w / 2;
      for (const [k, c] of [[0.8, '#e2eef6'], [0.55, '#eef6fb'], [0.28, '#fbfeff']] as const) circle(ctx, 0, 0, r * k, c);
      pen(ctx, '#a9c4d6', 2.5);
      for (const [k, n, turn] of [[0.98, 12, 0], [0.8, 10, 0.3], [0.55, 7, 0.1]] as const) {
        circle(ctx, 0, 0, r * k);
        for (let i = 0; i < n; i++) {
          const a = turn + (i / n) * TAU;
          const low = r * (k - 0.22);
          line(ctx, Math.cos(a) * low, Math.sin(a) * low, Math.cos(a) * r * k, Math.sin(a) * r * k);
        }
      }
      // The doorway, with a light on and a wreath above it.
      box(ctx, r * 0.46, -17, r * 0.6, 34, 12, '#8fb0c6');
      box(ctx, r * 0.6, -11, r * 0.5, 22, 9, '#ffcf7a');
      pen(ctx, '#27604a', 5);
      circle(ctx, r * 0.36, 0, 9);
      circle(ctx, r * 0.36, 9, 3, '#9c2f45');
    },
  },
  present: {
    fill: '#4f6fb8', edge: '#24365f',
    draw(ctx, w, h) {
      for (let i = 0; i < 9; i++) circle(ctx, -28 + (i % 3) * 28, -28 + Math.floor(i / 3) * 28, 4, '#7f9bd8');
      box(ctx, -7, -h / 2, 14, h, 0, '#f3dfa6');
      box(ctx, -w / 2, -7, w, 14, 0, '#f3dfa6');
      pen(ctx, '#c79a3c', 1.5);
      for (const x of [-7, 7]) {
        line(ctx, x, -h / 2, x, h / 2);
        line(ctx, -w / 2, x, w / 2, x);
      }
      for (const turn of [0, 1, 2, 3]) {
        ctx.save();
        ctx.rotate(Math.PI / 4 + (turn * Math.PI) / 2);
        ctx.beginPath();
        ctx.ellipse(12, 0, 12, 6.5, 0, 0, TAU);
        ctx.fillStyle = '#ffeebb';
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      circle(ctx, 0, 0, 5.5, '#e8c25c');
    },
  },
  candy: {
    fill: '#fbf6ee', edge: '#c9b9ae',
    draw(ctx, w, h) {
      ctx.fillStyle = '#9c2f45';
      for (let x = -w / 2 - 20; x < w / 2 + 20; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, h / 2);
        ctx.lineTo(x + 15, h / 2);
        ctx.lineTo(x + 33, -h / 2);
        ctx.lineTo(x + 18, -h / 2);
        ctx.fill();
      }
      box(ctx, -w / 2 + 14, -h / 2 + 7, w - 28, 4, 2, 'rgb(255 255 255 / 0.55)');
    },
  },
  ice: {
    fill: '#a9cfe6', edge: '#6b9dbd',
    draw(ctx, w, h) {
      for (const [x, bw, c] of [[-w / 2, 62, '#bcdcee'], [-w / 2 + 62, 56, '#cfe7f4'], [-w / 2 + 118, 72, '#b4d6ea']] as const) box(ctx, x + 2, -h / 2 + 2, bw - 4, h - 4, 7, c);
      pen(ctx, '#f4fbff', 3);
      ctx.lineCap = 'round';
      line(ctx, -82, 8, -66, -10);
      line(ctx, -72, 10, -62, -2);
      line(ctx, 40, 10, 58, -11);
      pen(ctx, '#86b4cf', 2);
      line(ctx, -18, -14, -8, 0, -14, 12);
      line(ctx, -8, 0, 8, 6);
    },
  },
  snowman: {
    fill: '#dbe8f1', edge: '#93b1c5',
    draw(ctx, w) {
      const r = w / 2;
      circle(ctx, -3, 0, r * 0.82, '#eff6fb');
      // Arms, scarf, hat and a carrot pointing the way he looks.
      pen(ctx, '#5f452f', 3.5);
      ctx.lineCap = 'round';
      line(ctx, 0, -14, 10, -26, 17, -24);
      line(ctx, 0, 14, 10, 26, 17, 24);
      pen(ctx, '#3f5f9e', 6);
      circle(ctx, 0, 0, r * 0.56);
      ctx.beginPath();
      ctx.moveTo(13, -4);
      ctx.lineTo(29, 0);
      ctx.lineTo(13, 4);
      ctx.fillStyle = '#e39a3b';
      ctx.fill();
      circle(ctx, -1, 0, r * 0.46, INK);
      circle(ctx, -1, 0, r * 0.31, '#2d4452');
      pen(ctx, '#e8c25c', 2.5);
      circle(ctx, -1, 0, r * 0.33);
    },
  },
  sleigh: {
    fill: '#7d2c40', edge: '#e8c25c',
    draw(ctx, w, h) {
      box(ctx, -w / 2 + 12, -h / 2 + 12, w - 24, h - 24, 22, '#5d1f30');
      box(ctx, -w / 2 + 16, -h / 2 + 16, 28, h - 32, 10, '#96435a');
      // The sack, and what is spilling out of it.
      circle(ctx, 6, 0, 27, '#8a6a42');
      circle(ctx, 4, -2, 22, '#a78353');
      for (const [x, y, s, c] of [[30, -17, 19, '#4f6fb8'], [34, 6, 22, '#2f7357'], [12, 12, 17, '#e8c25c']] as const) {
        box(ctx, x - s / 2, y - s / 2, s, s, 2, c);
        box(ctx, x - 2, y - s / 2, 4, s, 0, '#fbf6ee');
        box(ctx, x - s / 2, y - 2, s, 4, 0, '#fbf6ee');
      }
      pen(ctx, '#e8c25c', 3);
      for (const y of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(w / 2 - 25, y * (h / 2 - 24), 9, 0, TAU * 0.8);
        ctx.stroke();
      }
    },
  },
};

/** Warm lamps and fairy lights, in the prop's own space. They twinkle. */
const GOLD = 0xffd27a;
const FAIRY = [GOLD, 0x8fc0ff, 0xffffff, 0xb9a2ff] as const;
export type Lamp = readonly [x: number, y: number, size: number, color: number];
const ring = (n: number, r: number, size: number): Lamp[] =>
  Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU) * r, Math.sin((i / n) * TAU) * r, size, FAIRY[i % 4]!] as const);

export const LAMPS: Partial<Record<PropKind, readonly Lamp[]>> = {
  tomb: [[31, 31, 5, GOLD]],
  wall: [[0, 0, 7, GOLD]],
  mainmast: [[34, 34, 7, GOLD], [-34, 34, 7, GOLD], [-34, -34, 7, GOLD], [34, -34, 7, GOLD]],
  tree: [...ring(12, 52, 3.4), ...ring(8, 33, 3), [0, 0, 9, GOLD]],
  pine: ring(8, 26, 2.8),
  igloo: [[56, 0, 10, GOLD]],
  sleigh: [[66, 0, 5, GOLD]],
};

export const PROP_DETAIL = 2;

/** Draws a prop at its true size. Nothing is allowed past the edge that bullets hit. */
export function paintProp(kind: PropKind): HTMLCanvasElement {
  const { w, h, round } = PROPS[kind];
  const { fill, edge, draw } = ART[kind];
  const canvas = document.createElement('canvas');
  canvas.width = w * PROP_DETAIL;
  canvas.height = h * PROP_DETAIL;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(PROP_DETAIL, PROP_DETAIL);
  ctx.translate(w / 2, h / 2);
  const outline = (): void => {
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, round);
  };
  outline();
  ctx.clip();
  ctx.fillStyle = fill;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.save();
  draw(ctx, w, h);
  ctx.restore();
  for (const [color, width] of [[edge, 9], [`#${COLOR.outline.toString(16).padStart(6, '0')}`, 3]] as const) {
    pen(ctx, color, width);
    outline();
    ctx.stroke();
  }
  return canvas;
}
