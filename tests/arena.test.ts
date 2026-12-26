import { describe, expect, it } from 'vitest';
import { OBSTACLES } from '../src/arena/layout';
import { ARENA, PLAYER } from '../src/config/balance';
import { AutoFire } from '../src/weapons/AutoFire';
import { surfaceDistance } from './surface';

describe('layout', () => {
  it('keeps every open spot close to a surface', () => {
    let worst = { d: 0, x: 0, y: 0 };
    for (let x = 0; x <= ARENA.width; x += 5) {
      for (let y = 0; y <= ARENA.height; y += 5) {
        const d = surfaceDistance(x, y);
        if (d > worst.d) worst = { d, x, y };
      }
    }
    expect(worst.d, JSON.stringify(worst)).toBeLessThanOrEqual(ARENA.maxSurfaceDistance);
  });

  it('keeps every lane wide enough for a crowd', () => {
    OBSTACLES.forEach((a, i) => {
      const edge = Math.min(a.x, a.y, ARENA.width - a.x - a.w, ARENA.height - a.y - a.h);
      expect(edge).toBeGreaterThanOrEqual(ARENA.minLane);
      for (const b of OBSTACLES.slice(i + 1)) {
        const gx = Math.max(a.x - b.x - b.w, b.x - a.x - a.w, 0);
        const gy = Math.max(a.y - b.y - b.h, b.y - a.y - a.h, 0);
        expect(Math.hypot(gx, gy)).toBeGreaterThanOrEqual(ARENA.minLane);
      }
    });
  });

  it('starts the player in the open', () => {
    expect(surfaceDistance(ARENA.spawn.x, ARENA.spawn.y)).toBeGreaterThan(PLAYER.radius * 2);
  });
});

it.each([30, 60, 144])('auto-fire keeps its rate at %i FPS', (fps) => {
  const gun = new AutoFire();
  let shots = 0;
  for (let i = 0; i < fps * 10; i++) shots += gun.update(1 / fps, 3);
  expect(Math.abs(shots - 30)).toBeLessThanOrEqual(1);
});
