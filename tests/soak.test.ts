import { expect, it } from 'vitest';
import { OBSTACLES } from '../src/arena/layout';
import { BulletSystem, type BulletEvent, type Circle } from '../src/bullets/BulletSystem';
import { BULLET, PLAYER } from '../src/config/balance';
import { Player } from '../src/player/Player';
import { surfaceDistance } from './surface';

it('soak: no bullet or player ever ends up inside a surface or outlives the rules', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const sys = new BulletSystem(OBSTACLES);
  const player = new Player(OBSTACLES);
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
    worstPlayer = Math.min(worstPlayer, surfaceDistance(player.x, player.y) - player.radius);
    sys.fire(player.x, player.y, rnd() * Math.PI * 2, { damage: 1, speed: 500 + rnd() * 700, radius: 3 + rnd() * 8 }, PLAYER.muzzle, player, [], events);
    sys.step(1 / 120, player, [], events);
    for (const b of sys.bullets) {
      if (b.bounces > BULLET.maxBounces || b.age >= BULLET.lifetime) throw new Error('bullet broke the rules');
      if (i % 10 === 0) worstBullet = Math.min(worstBullet, surfaceDistance(b.x, b.y) - b.radius);
    }
  }
  expect(worstBullet).toBeGreaterThan(-0.001);
  expect(worstPlayer).toBeGreaterThan(-0.001);
  expect(new Set(events.map((e) => e.type))).toEqual(new Set(['bounce', 'break', 'expire', 'hitPlayer']));
}, 60000);
