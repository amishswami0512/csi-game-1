import { expect, it } from 'vitest';
import { OBSTACLES } from '../src/arena/layout';
import { Run } from '../src/run/Run';
import { seeded } from './rng';

const DT = 1 / 60;

it('ends when health runs out, then stops', () => {
  const run = new Run(OBSTACLES, seeded(2));
  while (!run.over && run.time < 200) {
    run.step(DT, 0, 0);
    // Card 1 is always a weapon, so health is only changed by the events counted below.
    run.pick(0);
  }
  expect(run.over).toBe(true);
  expect(run.events.filter((e) => e.type === 'playerDied')).toHaveLength(1);
  expect(run.damageTaken).toBeCloseTo(100 + healed(run));
  const { time } = run;
  run.step(DT, 1, 0);
  expect(run.time).toBe(time);
});

/** Health restored by cleared waves, worked back from the damage log. */
function healed(run: Run): number {
  let health = 100;
  let max = 100;
  let total = 0;
  for (const e of run.events) {
    if (e.type === 'playerHurt') health -= e.amount;
    if (e.type === 'waveCleared') {
      const heal = (max - health) * 0.2;
      health += heal;
      total += heal;
    }
    if (e.type === 'levelUp') {
      max += 5;
      health += 5;
      total += 5;
    }
  }
  return total;
}

it('plays 12 waves without a stuck wave', () => {
  const random = seeded(9);
  const run = new Run(OBSTACLES, random);
  let waveTime = 0;
  let wave = 0;
  while (run.waves.cleared < 12) {
    run.player.health = run.player.maxHealth;
    const target = run.foes.enemies.reduce<{ d: number; x: number; y: number } | null>((best, e) => {
      const d = Math.hypot(e.x - run.player.x, e.y - run.player.y);
      return !best || d < best.d ? { d, x: e.x, y: e.y } : best;
    }, null);
    if (target) run.player.aim = Math.atan2(target.y - run.player.y, target.x - run.player.x);
    run.step(DT, 0, 0);
    run.pick(Math.floor(random() * 3));
    run.takeReward();
    waveTime = run.waves.wave === wave ? waveTime + DT : 0;
    wave = run.waves.wave;
    if (waveTime > 240) throw new Error(`wave ${wave} stuck with ${run.enemiesLeft} left`);
  }
  expect(run.level).toBeGreaterThan(8);
  // Bosses come on waves 3, 6, 9, 10 (major) and 12, and may summon up to 12 or 30 zombies each.
  const regular = Array.from({ length: 12 }, (_, i) => 12 + 4 * i).reduce((a, b) => a + b);
  expect(run.kills).toBeGreaterThanOrEqual(regular + 5);
  expect(run.kills).toBeLessThanOrEqual(regular + 5 + 4 * 12 + 30);
}, 60000);
