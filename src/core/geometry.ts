export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Corner radius. Half the size makes a circle, or a capsule if it is longer than it is wide. */
  readonly round?: number;
}

export interface Vec {
  x: number;
  y: number;
}

/** First contact along a sweep. (nx, ny) is the unit surface normal facing the mover. */
export interface SweepHit {
  t: number;
  nx: number;
  ny: number;
  /** Two perpendicular surfaces met at once, so both direction components reverse. */
  corner: boolean;
}

const EPS = 1e-9;
const CORNER_TIE = 1e-6;

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/**
 * Distance along a unit direction until a moving point enters a circle.
 * Returns 0 if it starts inside, or null if it does not arrive within maxDist.
 */
export function sweepPointCircle(
  px: number, py: number, dx: number, dy: number, maxDist: number,
  cx: number, cy: number, r: number,
): number | null {
  const mx = px - cx;
  const my = py - cy;
  const c = mx * mx + my * my - r * r;
  if (c <= 0) return 0;
  const b = mx * dx + my * dy;
  if (b >= 0) return null;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t <= maxDist ? Math.max(0, t) : null;
}

/** Outward unit normal and separation from a rect's surface. Separation is negative inside. */
export function rectSurface(px: number, py: number, rect: Rect): { nx: number; ny: number; dist: number } {
  // A rounded rect is a smaller sharp one with a skin of thickness `round` around it.
  const round = rect.round ?? 0;
  const left = rect.x + round;
  const top = rect.y + round;
  const right = rect.x + rect.w - round;
  const bottom = rect.y + rect.h - round;
  const ox = px - clamp(px, left, right);
  const oy = py - clamp(py, top, bottom);
  const gap = Math.hypot(ox, oy);
  if (gap > EPS) return { nx: ox / gap, ny: oy / gap, dist: gap - round };

  const l = px - left;
  const r = right - px;
  const t = py - top;
  const b = bottom - py;
  const m = Math.min(l, r, t, b);
  if (m === l) return { nx: -1, ny: 0, dist: -l - round };
  if (m === r) return { nx: 1, ny: 0, dist: -r - round };
  if (m === t) return { nx: 0, ny: -1, dist: -t - round };
  return { nx: 0, ny: 1, dist: -b - round };
}

/**
 * Exact sweep of a circle against a rect: flat faces plus rounded corners.
 * A circle already touching the rect only hits it when moving inwards, so nothing can stick.
 */
export function sweepCircleRect(
  px: number, py: number, dx: number, dy: number, maxDist: number, r: number, rect: Rect,
): SweepHit | null {
  const left = rect.x - r;
  const top = rect.y - r;
  const right = rect.x + rect.w + r;
  const bottom = rect.y + rect.h + r;

  let enter = -Infinity;
  let exit = Infinity;
  let nx = 0;
  let ny = 0;

  if (Math.abs(dx) < EPS) {
    if (px <= left || px >= right) return null;
  } else {
    const near = ((dx > 0 ? left : right) - px) / dx;
    const far = ((dx > 0 ? right : left) - px) / dx;
    enter = near;
    exit = far;
    nx = dx > 0 ? -1 : 1;
  }
  if (Math.abs(dy) < EPS) {
    if (py <= top || py >= bottom) return null;
  } else {
    const near = ((dy > 0 ? top : bottom) - py) / dy;
    const far = ((dy > 0 ? bottom : top) - py) / dy;
    if (near > enter) {
      enter = near;
      nx = 0;
      ny = dy > 0 ? -1 : 1;
    }
    exit = Math.min(exit, far);
  }
  if (enter > exit || exit < 0 || enter > maxDist) return null;

  if (enter < 0) {
    const s = rectSurface(px, py, rect);
    if (s.dist < r) {
      return dx * s.nx + dy * s.ny < 0 ? { t: 0, nx: s.nx, ny: s.ny, corner: false } : null;
    }
  }

  const start = Math.max(0, enter);
  const qx = px + dx * start;
  const qy = py + dy * start;
  const round = rect.round ?? 0;
  const [x0, x1] = [rect.x + round, rect.x + rect.w - round];
  const [y0, y1] = [rect.y + round, rect.y + rect.h - round];
  const cornerX = qx < x0 ? x0 : qx > x1 ? x1 : null;
  const cornerY = qy < y0 ? y0 : qy > y1 ? y1 : null;
  if (cornerX === null || cornerY === null) return { t: start, nx, ny, corner: false };

  const t = sweepPointCircle(px, py, dx, dy, maxDist, cornerX, cornerY, r + round);
  if (t === null) return null;
  const hx = px + dx * t - cornerX;
  const hy = py + dy * t - cornerY;
  const len = Math.hypot(hx, hy) || 1;
  return { t, nx: hx / len, ny: hy / len, corner: false };
}

/** Sweep of a circle against the inside of the arena boundary. */
export function sweepCircleBounds(
  px: number, py: number, dx: number, dy: number, maxDist: number, r: number, width: number, height: number,
): SweepHit | null {
  const tx = dx > EPS ? (width - r - px) / dx : dx < -EPS ? (r - px) / dx : Infinity;
  const ty = dy > EPS ? (height - r - py) / dy : dy < -EPS ? (r - py) / dy : Infinity;
  const t = Math.max(0, Math.min(tx, ty));
  if (t > maxDist) return null;
  if (Math.abs(tx - ty) < CORNER_TIE) {
    return { t, nx: -Math.sign(dx) * Math.SQRT1_2, ny: -Math.sign(dy) * Math.SQRT1_2, corner: true };
  }
  return tx < ty
    ? { t, nx: -Math.sign(dx), ny: 0, corner: false }
    : { t, nx: 0, ny: -Math.sign(dy), corner: false };
}

/** Moves a circle out of every rect and back inside the arena. */
export function pushOut(pos: Vec, r: number, rects: readonly Rect[], width: number, height: number): void {
  for (const rect of rects) {
    const s = rectSurface(pos.x, pos.y, rect);
    if (s.dist < r) {
      pos.x += s.nx * (r - s.dist);
      pos.y += s.ny * (r - s.dist);
    }
  }
  pos.x = clamp(pos.x, r, width - r);
  pos.y = clamp(pos.y, r, height - r);
}

/** Whether a circle can travel in a straight line between two points without touching a rect. */
export function isPathClear(
  ax: number, ay: number, bx: number, by: number, r: number, rects: readonly Rect[],
): boolean {
  const dist = Math.hypot(bx - ax, by - ay);
  if (dist < EPS) return true;
  const dx = (bx - ax) / dist;
  const dy = (by - ay) / dist;
  return rects.every((rect) => sweepCircleRect(ax, ay, dx, dy, dist, r, rect) === null);
}

/** Where an endless line through (x, y) enters and leaves a w by h box. The point must be inside. */
export function lineAcross(x: number, y: number, angle: number, w: number, h: number): [Vec, Vec] {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const reach = (sx: number, sy: number): number => Math.min(
    sx > 0 ? (w - x) / sx : sx < 0 ? -x / sx : Infinity,
    sy > 0 ? (h - y) / sy : sy < 0 ? -y / sy : Infinity,
  );
  const ahead = reach(dx, dy);
  const behind = reach(-dx, -dy);
  return [{ x: x - dx * behind, y: y - dy * behind }, { x: x + dx * ahead, y: y + dy * ahead }];
}
