import { expect, it } from 'vitest';
import { ARENAS } from '../src/arena/layout';
import { ARENA_ORDER, MAX_BOSS_RADIUS } from '../src/config/balance';
import { EnemySystem } from '../src/enemies/EnemySystem';
import { Player } from '../src/player/Player';
import { pickSpawn } from '../src/waves/WaveSystem';
import { seeded } from './rng';

it.each(ARENA_ORDER)('a boss never gets stuck on the way to the player in %s', (id) => {
  const obstacles = ARENAS[id];
  const random = seeded(21);
  for (const [sx, sy] of [[1200, 960], [16, 16], [2384, 1584], [1030, 526], [390, 500]] as const) {
    const player = new Player(obstacles);
    player.x = sx;
    player.y = sy;
    player.step(0, 0, 0);
    const { x, y } = player;
    const foes = new EnemySystem(obstacles, random);
    for (let n = 0; n < 4; n++) {
      const at = pickSpawn(player, MAX_BOSS_RADIUS, obstacles, random);
      const boss = foes.spawnBoss('crowned', 1, at.x, at.y);
      boss.spawnLeft = 0;
      let near = false;
      for (let i = 0; i < 60 * 25 && !near; i++) {
        boss.boss!.timer = 1; // Walking only.
        foes.step(1 / 60, player, []);
        near = Math.hypot(boss.x - x, boss.y - y) < boss.radius + player.radius + 5;
      }
      expect(near, `boss at ${boss.x},${boss.y} for player ${x},${y}`).toBe(true);
      foes.enemies.length = 0;
    }
  }
}, 30000);
