import { expect } from 'vitest';
import { BulletSystem, type BulletEvent, type Circle } from '../src/bullets/BulletSystem';
import { ARENAS } from '../src/arena/layout';
import { PLAYER, type ArenaId, type ModeRules } from '../src/config/balance';
import { Player } from '../src/player/Player';
import { surfaceDistance } from './surface';

/** Fires at random for a long time. No bullet or player may ever end up inside a surface or outlive the rules. */
export function soak(id: ArenaId, rules: ModeRules): void {
  const obstacles = ARENAS[id];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const sys = new BulletSystem(obstacles, undefined, undefined, undefined, rules);
  const player = new Player(obstacles);
  const events: BulletEvent<Circle>[] = [];
  let ix = 0;
  let iy = 0;
  let worstBullet = Infinity;
  let worstPlayer = Infinity;
  for (let i = 0; i < 40000; i++) {
    if (i % 40 === 0) {
      ix = Math.floor(rnd() * 3) - 1;
      iy = Math.floor(rnd() * 3) - 1;
    }
    player.step(1 / 120, ix, iy);
    worstPlayer = Math.min(worstPlayer, surfaceDistance(player.x, player.y, obstacles) - player.radius);
    sys.fire(player.x, player.y, rnd() * Math.PI * 2, { damage: 1, speed: 500 + rnd() * 700, radius: 3 + rnd() * 8 }, PLAYER.muzzle, player, [], events);
    sys.step(1 / 120, player, [], events);
    for (const b of sys.bullets) {
      if (b.bounces > rules.maxBounces || b.age >= rules.lifetime) throw new Error('bullet broke the rules');
      if (i % 10 === 0) worstBullet = Math.min(worstBullet, surfaceDistance(b.x, b.y, obstacles) - b.radius);
    }
  }
  expect(worstBullet).toBeGreaterThan(-0.001);
  expect(worstPlayer).toBeGreaterThan(-0.001);
  expect(new Set(events.map((e) => e.type))).toEqual(new Set(['bounce', 'break', 'expire', 'hitPlayer', 'nearMiss']));
}
