import { expect, it } from 'vitest';
import { OBSTACLES } from '../src/arena/layout';
import { ENEMIES, RANGED, type EnemyKind } from '../src/config/balance';
import { EnemySystem } from '../src/enemies/EnemySystem';
import { Player } from '../src/player/Player';
import { pickSpawn } from '../src/waves/WaveSystem';
import { seeded } from './rng';
import { surfaceDistance } from './surface';

// Includes awkward spots: arena corners, and pressed against walls and pillars.
const SPOTS = [[1200, 960], [16, 16], [2384, 1584], [1200, 864], [1030, 526], [390, 500], [876, 185]] as const;

it.each(Object.keys(ENEMIES) as EnemyKind[])('%s zombies reach the player from anywhere without getting stuck', (kind) => {
  const random = seeded(11);
  for (const [x, y] of SPOTS) {
    const player = new Player(OBSTACLES);
    player.x = x;
    player.y = y;
    const foes = new EnemySystem(OBSTACLES, random);
    for (let i = 0; i < 10; i++) {
      const at = pickSpawn(player, ENEMIES[kind].radius, OBSTACLES, random);
      foes.spawn(kind, 1, at.x, at.y);
    }
    const near = kind === 'ranged' ? RANGED.range + 60 : ENEMIES[kind].radius * 6 + player.radius;
    const seconds = 1600 / ENEMIES[kind].speed;
    for (let i = 0; i < seconds * 60; i++) foes.step(1 / 60, player, []);
    for (const e of foes.enemies) {
      expect(Math.hypot(e.x - x, e.y - y), `${kind} at ${e.x},${e.y} for player ${x},${y}`).toBeLessThan(near);
      expect(surfaceDistance(e.x, e.y)).toBeGreaterThan(e.radius - 0.01);
    }
  }
}, 30000);
