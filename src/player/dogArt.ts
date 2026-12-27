import { COLOR } from '../config/theme';

/** Kuro, a cream spitz, drawn in parts so each can move. Every part faces right and is centred on its own pivot. */
type Ctx = CanvasRenderingContext2D;
export type DogPart = 'tail' | 'leg' | 'body' | 'jaw' | 'head' | 'hat';

const TAU = Math.PI * 2;
const css = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
const INK = css(COLOR.outline);
const FUR = '#f8efdd';
const SHADE = '#e2d1b3';
const LIP = '#3a2b33';

const shape = (ctx: Ctx, fill: string, path: () => void, line = 2): void => {
  ctx.beginPath();
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  if (!line) return;
  ctx.strokeStyle = INK;
  ctx.lineWidth = line;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.stroke();
};
const stroke = (ctx: Ctx, color: string, width: number, path: () => void): void => {
  ctx.beginPath();
  path();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.stroke();
};
/** An oval with a fluffy edge. */
const fluff = (ctx: Ctx, x: number, y: number, rx: number, ry: number, tufts: number): void => {
  for (let i = 0; i <= tufts; i++) {
    const a = (i / tufts) * TAU;
    const mid = a - TAU / tufts / 2;
    if (i === 0) ctx.moveTo(x + rx, y);
    else ctx.quadraticCurveTo(x + Math.cos(mid) * rx * 1.2, y + Math.sin(mid) * ry * 1.2, x + Math.cos(a) * rx, y + Math.sin(a) * ry);
  }
};

export const DOG: Record<DogPart, (ctx: Ctx) => void> = {
  // Curled over his back. Pivot at its root.
  tail(ctx) {
    const curl = (): void => {
      ctx.moveTo(1, 1);
      ctx.bezierCurveTo(-11, -1, -12, -15, -2, -15);
      ctx.bezierCurveTo(4, -15, 5, -9, 1, -8);
    };
    stroke(ctx, INK, 11, curl);
    stroke(ctx, FUR, 7.5, curl);
    stroke(ctx, SHADE, 1.5, () => {
      ctx.moveTo(-5, -4);
      ctx.quadraticCurveTo(-7, -9, -3, -12);
    });
  },
  // Pivot at the hip.
  leg(ctx) {
    shape(ctx, FUR, () => ctx.roundRect(-3, -3, 6, 13, 3), 1.8);
    shape(ctx, FUR, () => ctx.roundRect(-3, 7, 8, 4.5, 2.2), 1.8);
  },
  body(ctx) {
    shape(ctx, FUR, () => fluff(ctx, -15, 11, 14, 9, 13));
    ctx.save();
    ctx.beginPath();
    fluff(ctx, -15, 11, 13, 8, 13);
    ctx.clip();
    ctx.fillStyle = SHADE;
    ctx.fillRect(-32, 16, 40, 10);
    ctx.restore();
    // Chest fluff, and the mint bandana that marks him as yours.
    shape(ctx, FUR, () => fluff(ctx, -3, 11, 9, 10, 9));
    shape(ctx, css(COLOR.player), () => {
      ctx.moveTo(-12, 5);
      ctx.quadraticCurveTo(-2, 13, 9, 7);
      ctx.lineTo(1, 20);
      ctx.closePath();
    });
  },
  // Pivot at the corner of the mouth. The dark throat hides behind the head until he opens up.
  jaw(ctx) {
    shape(ctx, '#2a1720', () => {
      ctx.moveTo(-2, 0);
      ctx.arc(0, 0, 12, -0.85, 0.1);
      ctx.closePath();
    }, 0);
    shape(ctx, FUR, () => {
      ctx.moveTo(-5, 1);
      ctx.lineTo(13, 0.5);
      ctx.quadraticCurveTo(18, 1.5, 15, 4.5);
      ctx.quadraticCurveTo(6, 8, -6, 7);
      ctx.closePath();
    }, 1.8);
    shape(ctx, '#d2708b', () => {
      ctx.moveTo(1, 0.5);
      ctx.quadraticCurveTo(8, -4, 15, -0.5);
      ctx.quadraticCurveTo(15, 2, 11, 2);
      ctx.closePath();
    }, 1);
    stroke(ctx, LIP, 1.8, () => {
      ctx.moveTo(0, 1.6);
      ctx.lineTo(14, 2.4);
    });
    shape(ctx, '#ffffff', () => {
      ctx.moveTo(12.5, 1.6);
      ctx.lineTo(13.8, -2.2);
      ctx.lineTo(15.4, 1.8);
    }, 0);
  },
  head(ctx) {
    const ear = (x: number, y: number, lean: number, fill: string): void => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(lean);
      shape(ctx, fill, () => {
        ctx.moveTo(-6, 3);
        ctx.quadraticCurveTo(-5, -9, 0, -14);
        ctx.quadraticCurveTo(6, -8, 6, 3);
      });
      shape(ctx, '#dfa097', () => {
        ctx.moveTo(-2.6, 2);
        ctx.quadraticCurveTo(-2.4, -6, 0.4, -9.5);
        ctx.quadraticCurveTo(3.2, -5, 3, 2);
      }, 0);
      ctx.restore();
    };
    ear(3, -9, 0.1, SHADE);
    // Skull, cheek and the long upper muzzle in one outline.
    shape(ctx, FUR, () => {
      ctx.moveTo(-10, 9);
      ctx.quadraticCurveTo(-17, 6, -14.5, 1);
      ctx.quadraticCurveTo(-18, -4, -13, -8);
      ctx.quadraticCurveTo(-7, -15, 2, -13.5);
      ctx.quadraticCurveTo(9, -12.5, 11, -8);
      ctx.quadraticCurveTo(18, -7.5, 23, -6);
      ctx.quadraticCurveTo(26, -3, 23, 0);
      ctx.lineTo(8, 2);
      ctx.quadraticCurveTo(6, 7, 1, 8);
      ctx.quadraticCurveTo(-1, 12, -5, 9.5);
      ctx.quadraticCurveTo(-8, 12, -10, 9);
    });
    stroke(ctx, SHADE, 2, () => {
      ctx.moveTo(-10, 5);
      ctx.quadraticCurveTo(-7, 8, -4, 5.5);
      ctx.moveTo(-3, 6.5);
      ctx.quadraticCurveTo(0, 7, 2, 4);
    });
    stroke(ctx, LIP, 2, () => {
      ctx.moveTo(6, 2);
      ctx.quadraticCurveTo(14, 1.6, 22, -0.4);
    });
    // A fang, whisker dots, his dark nose, and an eye that means business.
    shape(ctx, '#ffffff', () => {
      ctx.moveTo(17, 0.6);
      ctx.lineTo(18.4, 3.8);
      ctx.lineTo(20, 0.1);
    }, 0);
    ctx.fillStyle = '#a08d80';
    for (const [x, y] of [[14, -2.6], [16.5, -1.6], [17, -3.8]] as const) ctx.fillRect(x, y, 1, 1);
    shape(ctx, '#54383d', () => ctx.ellipse(23, -5.2, 3.5, 2.9, 0.25, 0, TAU), 1.4);
    ctx.fillStyle = '#b08d90';
    ctx.fillRect(22, -7, 2, 1.1);
    shape(ctx, '#2e1d1a', () => ctx.ellipse(5.5, -6, 2.4, 2.7, 0.1, 0, TAU), 0);
    shape(ctx, '#ffffff', () => ctx.arc(6.3, -7, 0.95, 0, TAU), 0);
    stroke(ctx, '#bfa988', 1.5, () => {
      ctx.moveTo(2.4, -10.2);
      ctx.lineTo(7.6, -9.4);
    });
    ear(-6, -9, -0.28, FUR);
  },
  // Worn while Observation is active: a wide straw hat with a ribbon.
  hat(ctx) {
    ctx.translate(-1, -12);
    ctx.rotate(-0.08);
    shape(ctx, css(COLOR.straw), () => {
      ctx.moveTo(-9, 0);
      ctx.bezierCurveTo(-9, -13, 9, -13, 9, 0);
    });
    shape(ctx, css(COLOR.ribbon), () => ctx.roundRect(-9.2, -4, 18.4, 4.4, 1), 1.4);
    shape(ctx, css(COLOR.straw), () => ctx.ellipse(0, 1, 18, 3.6, 0, 0, TAU));
  },
};

/** Where the moving parts join, seen from the middle of his head. */
export const JOINT = { jaw: [6, 1], tail: [-27, 7], legs: [-24, -18, -7, -1], hip: 17 } as const;

/** Kuro mid-bark, for the codex. */
export function dogPortrait(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 168;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2.45, 2.45);
  ctx.translate(39, 33);
  const put = (part: DogPart, x = 0, y = 0, turn = 0): void => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    DOG[part](ctx);
    ctx.restore();
  };
  put('tail', ...JOINT.tail);
  for (const x of JOINT.legs) put('leg', x, JOINT.hip);
  put('body');
  put('jaw', ...JOINT.jaw, 0.5);
  put('head', 0, 0, -0.15);
  return canvas;
}
