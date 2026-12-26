import { OBSTACLES } from '../src/arena/layout';
import { ARENA } from '../src/config/balance';
import { rectSurface } from '../src/core/geometry';

export const surfaceDistance = (x: number, y: number): number =>
  Math.min(x, y, ARENA.width - x, ARENA.height - y, ...OBSTACLES.map((r) => rectSurface(x, y, r).dist));
