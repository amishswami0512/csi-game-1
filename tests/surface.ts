import { ARENAS } from '../src/arena/layout';
import { ARENA } from '../src/config/balance';
import { rectSurface, type Rect } from '../src/core/geometry';

export const OBSTACLES = ARENAS.yard;

export const surfaceDistance = (x: number, y: number, obstacles: readonly Rect[] = OBSTACLES): number =>
  Math.min(x, y, ARENA.width - x, ARENA.height - y, ...obstacles.map((r) => rectSurface(x, y, r).dist));
