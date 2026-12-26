import { describe, expect, it } from 'vitest';
import { OBSTACLES } from '../src/arena/layout';
import { rarityOdds } from '../src/cards/rarity';
import { CHEST, GEMS, ITEM, RARITIES, xpToNext } from '../src/config/balance';
import { Inventory, ITEMS, itemInfo, rollItem } from '../src/items/items';
import { Run } from '../src/run/Run';
import { seeded } from './rng';

const DT = 1 / 120;
const start = (seed = 1) => {
  const run = new Run(OBSTACLES, seeded(seed));
  run.waves.jumpTo(1e6); // Never reached: update() is replaced below, so no wave interferes.
  run.waves.update = () => ({ started: false, cleared: false, spawns: 0 });
  run.player.aim = Math.PI / 2 + 0.3;
  return run;
};
const steps = (run: Run, seconds: number) => {
  for (let i = 0; i < seconds / DT; i++) run.step(DT, 0, 0);
};
const types = (run: Run) => run.events.map((e) => e.type);

describe('items', () => {
  it('has at least two of every rarity, and none that touch bounces or lifetime', () => {
    for (const r of RARITIES) expect(ITEMS.filter((i) => i.rarity === r).length, r).toBeGreaterThanOrEqual(2);
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(Object.keys(ITEM).length);
    for (const i of ITEMS) expect(i.about).not.toMatch(/bounce|lifetime/i);
  });

  it.each(['mini', 'major'] as const)('%s chest drops match the odds', (table) => {
    const random = seeded(7);
    const n = 100000;
    const count = Object.fromEntries(RARITIES.map((r) => [r, 0])) as Record<(typeof RARITIES)[number], number>;
    for (let i = 0; i < n; i++) count[rollItem(table, 4, new Inventory(), random).rarity]++;
    const odds = rarityOdds(4, table);
    for (const r of RARITIES) expect(Math.abs((count[r] / n) * 100 - odds[r]), r).toBeLessThan(0.6);
  });

  it('never drops more copies than allowed, and steps down a rarity instead', () => {
    const owned = new Inventory();
    const random = seeded(9);
    for (let i = 0; i < 3000; i++) owned.add(rollItem('major', 50, owned, random).id);
    for (const { id, count } of owned.list()) expect(count, id).toBeLessThanOrEqual(ITEM[id].max);
    expect(owned.count('stoppedClock')).toBe(1);
    expect(['Common', 'Uncommon']).toContain(rollItem('major', 50, owned, random).rarity);
  });

  it('own-bullet items cut self-damage only, and never to zero', () => {
    const run = start();
    run.gain('corkVest');
    run.gain('paddedWalls');
    expect(run.items.ownDamage).toBeCloseTo(0.92 * 0.6);
    for (let i = 0; i < 60; i++) run.items.add('corkVest');
    expect(run.items.ownDamage).toBeGreaterThan(0);
  });

  it('Luck and speed items apply at once, even with the speed attribute at its cap', () => {
    const run = start();
    run.player.moveBonus = 0.48;
    run.gain('luckyRivet');
    run.gain('springHeel');
    expect(run.player.luck).toBe(3);
    expect(run.player.speed).toBeCloseTo(220 * 1.56);
  });

  it('Lodestone Crumb widens the pickup range', () => {
    for (const [copies, collected] of [[0, false], [1, true]] as const) {
      const run = start();
      for (let i = 0; i < copies; i++) run.gain('lodestone');
      run.gems.drop(run.player.x + GEMS.pullRadius * 1.2, run.player.y, 5);
      steps(run, 1);
      expect(run.xp > 0).toBe(collected);
    }
  });

  it('Red Thimble heals on kills and Thorn Cuff hurts whoever touches you', () => {
    const run = start();
    run.gain('redThimble');
    run.gain('thornCuff');
    run.player.health = 50;
    run.foes.spawn('basic', 1, run.player.x - 32, run.player.y).spawnLeft = 0;
    steps(run, 0.05);
    expect(run.kills).toBe(1); // 45 thorn damage against 40 health.
    expect(run.player.health).toBeCloseTo(50 - 10 + 0.5);
  });

  it('Bottled Fog slows zombies nearby only', () => {
    const run = start();
    run.gain('dampFog');
    const near = run.foes.spawn('basic', 1, run.player.x - 150, run.player.y);
    const far = run.foes.spawn('basic', 1, run.player.x + 300, run.player.y);
    near.spawnLeft = far.spawnLeft = 0;
    const from = [near.x, near.y, far.x, far.y] as const;
    steps(run, 0.5);
    const walked = Math.hypot(near.x - from[0], near.y - from[1]);
    const freely = Math.hypot(far.x - from[2], far.y - from[3]);
    expect(freely).toBeGreaterThan(43);
    expect(walked / freely).toBeCloseTo(0.8, 1);
  });

  it('Old Grudge raises damage to enemies but not to you', () => {
    const run = start();
    run.gain('oldGrudge');
    const e = run.foes.spawn('tank', 1, run.player.x + 80, run.player.y);
    run.player.aim = 0;
    steps(run, 0.2);
    expect(e.maxHealth - e.health).toBeCloseTo(24);
    expect(run.items.ownDamage).toBe(1);
  });

  it('Spare Heartbeat saves you once', () => {
    const run = start();
    run.gain('spareHeartbeat');
    const hit = () => {
      run.foes.fireShot(run.player.x, run.player.y, 0, 9999, 1);
      run.step(DT, 0, 0);
    };
    hit();
    expect(run.over).toBe(false);
    expect(run.player.health).toBeCloseTo(40);
    expect(types(run)).toContain('revived');
    expect(types(run)).not.toContain('playerDied');
    hit();
    expect(run.over).toBe(true);
  });

  it('Stopped Clock freezes everything but you for 3 s, then needs 30 s', () => {
    const run = start();
    run.gain('stoppedClock');
    run.player.health = 45;
    const e = run.foes.spawn('basic', 1, run.player.x - 400, run.player.y);
    e.spawnLeft = 0;
    run.foes.fireShot(run.player.x, run.player.y, 0, 10, 1);
    run.step(DT, 0, 0);
    expect(types(run)).toContain('timeStopped');
    const { x } = e;
    const fired = types(run).filter((t) => t === 'fired').length;
    steps(run, 2.9);
    expect(e.x).toBe(x);
    expect(types(run).filter((t) => t === 'fired').length).toBeGreaterThan(fired + 5);
    steps(run, 0.4);
    expect(e.x).not.toBe(x);
    run.player.health = 30;
    run.foes.fireShot(run.player.x, run.player.y, 0, 1, 1);
    run.step(DT, 0, 0);
    expect(run.frozen).toBeLessThanOrEqual(0);
    expect(run.clockWait).toBeGreaterThan(25);
  });

  it('The Lost Clapper tolls every 40 kills, and a chain of kills cannot loop forever', () => {
    const run = start();
    run.gain('bellClapper');
    for (let i = 0; i < 100; i++) run.foes.spawn('basic', 1, run.player.x + 200, run.player.y + 60);
    for (let i = 0; i < 39; i++) run.foes.enemies[i]!.health = 0.001;
    Object.assign(run, { tollCount: 40 });
    run.step(DT, 0, 0);
    expect(types(run).filter((t) => t === 'toll')).toHaveLength(1);
    expect(run.kills).toBe(100);
    steps(run, 0.2);
    expect(types(run).filter((t) => t === 'toll').length).toBeLessThanOrEqual(3);
  });
});

describe('chests', () => {
  it.each(['mini', 'major'] as const)('a %s boss drops one chest with one item', (tier) => {
    const run = start(4);
    const boss = run.foes.spawnBoss(tier === 'mini' ? 'lamplighter' : 'choirmaster', 3, run.player.x + 230, run.player.y);
    boss.health = 1;
    run.player.aim = 0;
    steps(run, 0.5);
    expect(run.chests).toHaveLength(1);
    expect(run.chests[0]).toMatchObject({ tier });
    run.gems.gems.length = 0;
    run.player.x = run.chests[0]!.x;
    run.player.y = run.chests[0]!.y;
    steps(run, CHEST.settle + 0.1);
    expect(run.reward).not.toBeNull();
    expect(run.chests).toHaveLength(0);
    const { time } = run;
    run.step(DT, 0, 0);
    expect(run.time).toBe(time);
    const { id } = run.reward!;
    run.takeReward();
    run.takeReward();
    expect(run.items.list()).toEqual([{ id, count: 1 }]);
    expect(run.result().items).toEqual([{ id, count: 1 }]);
    expect(itemInfo(id).name).toBeTruthy();
    run.step(DT, 0, 0);
    expect(run.time).toBeGreaterThan(time);
  });
});

describe('XP', () => {
  it('a mini-boss drops a single big crystal worth all its XP', () => {
    const run = start();
    const boss = run.foes.spawnBoss('spadeworth', 3, run.player.x + 300, run.player.y);
    boss.health = 1;
    run.player.aim = 0;
    for (let i = 0; i < 200 && boss.health > 0; i++) run.step(DT, 0, 0);
    expect(run.gems.gems).toHaveLength(1);
    expect(run.gems.gems[0]).toMatchObject({ value: 100, big: true });
  });

  it('merging old gems never swallows a big crystal', () => {
    const { gems } = start();
    gems.drop(0, 0, 100, true);
    for (let i = 0; i < GEMS.maxCount + 50; i++) gems.drop(0, 0, 1);
    expect(gems.gems.filter((g) => g.big)).toHaveLength(1);
    expect(gems.gems.reduce((n, g) => n + g.value, 0)).toBe(100 + GEMS.maxCount + 50);
  });

  it('when a wave ends, all XP flies in and level-ups come one at a time', () => {
    const run = new Run(OBSTACLES, seeded(5));
    run.invincible = true;
    run.waves.update = () => ({ started: false, cleared: run.time < 0.02, spawns: 0 });
    // Corner to corner, across every wall, and enough for exactly three levels.
    const total = xpToNext(1) + xpToNext(2) + xpToNext(3);
    run.gems.drop(20, 20, total - 10);
    run.gems.drop(2380, 1580, 10);
    let picks = 0;
    for (let i = 0; i < 120 * 6; i++) {
      run.step(DT, 0, 0);
      if (!run.choice) continue;
      const { level } = run;
      expect(run.choice).toHaveLength(3);
      run.pick(1);
      picks++;
      expect(run.level - level).toBeLessThanOrEqual(1);
    }
    expect(run.gems.gems).toHaveLength(0);
    expect([picks, run.level, run.xp]).toEqual([3, 4, 0]);
  });
});
