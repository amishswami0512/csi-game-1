import { describe, expect, it } from 'vitest';
import { ARENA, PLAYER } from '../src/config/balance';
import { ARENAS, arenaFor } from '../src/arena/layout';
import { ARENA_ORDER, PROPS, xpToNext } from '../src/config/balance';
import { rectSurface, sweepCircleRect, type Rect } from '../src/core/geometry';
import { Run } from '../src/run/Run';
import { seeded } from './rng';
import { OBSTACLES, surfaceDistance } from './surface';

describe.each(ARENA_ORDER)('%s layout', (id) => {
  const obstacles = ARENAS[id];

  it('keeps every open spot close to a surface', () => {
    let worst = { d: 0, x: 0, y: 0 };
    for (let x = 0; x <= ARENA.width; x += 5) {
      for (let y = 0; y <= ARENA.height; y += 5) {
        const d = surfaceDistance(x, y, obstacles);
        if (d > worst.d) worst = { d, x, y };
      }
    }
    expect(worst.d, JSON.stringify(worst)).toBeLessThanOrEqual(ARENA.maxSurfaceDistance);
  });

  it('keeps every lane wide enough for a crowd', () => {
    obstacles.forEach((a, i) => {
      const edge = Math.min(a.x, a.y, ARENA.width - a.x - a.w, ARENA.height - a.y - a.h);
      expect(edge).toBeGreaterThanOrEqual(ARENA.minLane);
      for (const b of obstacles.slice(i + 1)) {
        const [p, q] = [a.round ?? 0, b.round ?? 0];
        const gx = Math.max(a.x + p - b.x - b.w + q, b.x + q - a.x - a.w + p, 0);
        const gy = Math.max(a.y + p - b.y - b.h + q, b.y + q - a.y - a.h + p, 0);
        expect(Math.hypot(gx, gy) - p - q).toBeGreaterThanOrEqual(ARENA.minLane);
      }
    });
  });

  it('starts the player in the open', () => {
    expect(surfaceDistance(ARENA.spawn.x, ARENA.spawn.y, obstacles)).toBeGreaterThan(PLAYER.radius * 2);
  });
});

describe('round obstacles', () => {
  const circle: Rect = { x: 400, y: 400, w: 100, h: 100, round: 50 };

  it('measure as true circles', () => {
    for (let a = 0; a < 6.28; a += 0.37) {
      const s = rectSurface(450 + Math.cos(a) * 80, 450 + Math.sin(a) * 80, circle);
      expect(s.dist).toBeCloseTo(30, 9);
      expect([s.nx, s.ny]).toEqual([expect.closeTo(Math.cos(a), 9), expect.closeTo(Math.sin(a), 9)]);
    }
  });

  it('are hit exactly at the surface, from any angle, for every prop', () => {
    const random = seeded(12);
    for (const { w, h, round } of Object.values(PROPS)) {
      const rect = { x: 500 - w / 2, y: 500 - h / 2, w, h, round };
      let hits = 0;
      for (let i = 0; i < 3000; i++) {
        const a = random() * Math.PI * 2;
        const [px, py, r] = [500 + Math.cos(a) * 300, 500 + Math.sin(a) * 300, 3 + random() * 14];
        const aim = Math.atan2(500 + (random() - 0.5) * 260 - py, 500 + (random() - 0.5) * 260 - px);
        const [dx, dy] = [Math.cos(aim), Math.sin(aim)];
        const hit = sweepCircleRect(px, py, dx, dy, 900, r, rect);
        // The truth, found by walking along the path in tiny steps.
        let first = Infinity;
        for (let t = 0; t < 700; t += 1.5) if (rectSurface(px + dx * t, py + dy * t, rect).dist < r - 0.05) { first = t; break; }
        if (!hit) {
          expect(first).toBe(Infinity);
          continue;
        }
        hits++;
        expect(rectSurface(px + dx * hit.t, py + dy * hit.t, rect).dist).toBeCloseTo(r, 6);
        expect(dx * hit.nx + dy * hit.ny).toBeLessThan(1e-9);
        expect(hit.t).toBeLessThanOrEqual(first + 1e-6);
      }
      expect(hits).toBeGreaterThan(500);
    }
  });
});

describe('travel', () => {
  it('moves on after every 10 waves, then comes back round', () => {
    expect([1, 10, 11, 20, 21, 30, 31, 41].map(arenaFor)).toEqual(['yard', 'yard', 'ship', 'ship', 'snow', 'snow', 'yard', 'ship']);
  });

  it('pauses at the end of wave 10, then carries the player, XP and chests to the ship', () => {
    const run = new Run(OBSTACLES, seeded(6), true);
    const steps = (seconds: number) => {
      for (let i = 0; i < seconds * 60; i++) run.step(1 / 60, 0, 0);
    };
    run.invincible = true;
    run.startWave(10);
    steps(0.3);
    run.waves.waiting = 0;
    run.foes.clear();
    run.dropChest(300, 700, 'major');
    steps(0.1);
    expect(run.events.filter((e) => e.type === 'waveCleared')).toEqual([{ type: 'waveCleared', wave: 10, leaving: true }]);
    steps(5);
    expect(run.travelling).toBeNull();
    steps(1.5);
    expect(run.travelling).toBe('ship');
    expect(run.arena).toBe('yard');
    const { time } = run;
    steps(1);
    expect(run.time).toBe(time);
    expect(run.foes.enemies).toHaveLength(0);

    run.gems.drop(50, 50, xpToNext(1) - 1);
    run.arrive();
    run.arrive();
    expect([run.arena, run.travelling, run.waves.wave]).toEqual(['ship', null, 11]);
    expect(run.events.filter((e) => e.type === 'waveStarted' && e.wave === 11)).toHaveLength(1);
    expect([run.player.x, run.player.y]).toEqual([ARENA.spawn.x, ARENA.spawn.y]);
    expect(run.chests).toHaveLength(1);
    const [chest] = run.chests;
    expect(Math.hypot(chest!.x - run.player.x, chest!.y - run.player.y)).toBeLessThan(140);
    expect(surfaceDistance(chest!.x, chest!.y, ARENAS.ship)).toBeGreaterThan(20);
    steps(0.2);
    expect(run.xp).toBe(xpToNext(1) - 1);

    // Everyone now obeys the ship's walls, not the yard's.
    for (let i = 0; i < 60 * 12; i++) {
      run.step(1 / 60, Math.sin(i / 40) > 0 ? 1 : -1, Math.cos(i / 27) > 0 ? 1 : -1);
      run.pick(1);
      run.takeReward();
      expect(surfaceDistance(run.player.x, run.player.y, ARENAS.ship)).toBeGreaterThan(run.player.radius - 0.01);
      for (const b of run.bullets.bullets) expect(surfaceDistance(b.x, b.y, ARENAS.ship)).toBeGreaterThan(b.radius - 0.01);
    }
    for (const e of run.foes.enemies) expect(surfaceDistance(e.x, e.y, ARENAS.ship)).toBeGreaterThan(e.radius - 0.01);
  });
});
