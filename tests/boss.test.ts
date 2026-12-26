import { describe, expect, it } from 'vitest';
import { Observation } from '../src/abilities/Observation';
import { OBSTACLES } from '../src/arena/layout';
import { BulletSystem, type BulletEvent, type Circle } from '../src/bullets/BulletSystem';
import { BOSS, PISTOL } from '../src/config/balance';
import { EnemySystem, type EnemyEvent } from '../src/enemies/EnemySystem';
import { Player } from '../src/player/Player';
import { Run } from '../src/run/Run';
import { bossFor, pickSpawn } from '../src/waves/WaveSystem';
import { seeded } from './rng';
import { surfaceDistance } from './surface';

const DT = 1 / 120;

describe('Observation', () => {
  it('lasts until every charge is used, however long that takes', () => {
    const o = new Observation();
    expect(o.tryDodge(5)).toBe(false);
    expect(o.activate(5)).toBe(true);
    for (let i = 0; i < 1200; i++) o.update(0.1, 5);
    expect([o.state, o.charges]).toEqual(['active', 5]);
    expect(Array.from({ length: 6 }, () => o.tryDodge(5))).toEqual([true, true, true, true, true, false]);
    expect(o.state).toBe('cooldown');
  });

  it('cools down for 5 s, then refills and can be used again', () => {
    const o = new Observation();
    o.activate(1);
    o.tryDodge(5);
    expect(o.activate(1)).toBe(false);
    for (let i = 0; i < 49; i++) expect(o.update(0.1, 6)).toBe(false);
    expect(o.update(0.1, 6)).toBe(true);
    expect([o.state, o.charges]).toEqual(['ready', 6]);
    expect(o.activate(6)).toBe(true);
    expect(o.activate(6)).toBe(false);
  });

  it('spends one charge per bullet, and the dodged bullet flies on to hit an enemy', () => {
    let dodges = 0;
    const sys = new BulletSystem<Circle>([], () => ++dodges > 0, 1000, 1000);
    const player = { x: 700, y: 500, radius: 16 };
    const enemies = [{ x: 600, y: 500, radius: 15 }];
    const events: BulletEvent<Circle>[] = [];
    sys.fire(800, 500, 0, { damage: 20, speed: 600, radius: 5 }, 0, player, enemies, events);
    for (let i = 0; i < 120; i++) sys.step(DT, player, enemies, events);
    expect(dodges).toBe(1);
    expect(events.map((e) => e.type)).toEqual(['bounce', 'hitEnemy']);
  });

  it('dodges own bounced bullets and enemy shots, but not contact', () => {
    const run = new Run(OBSTACLES, seeded(3));
    run.activateObservation();
    const { player, foes } = run;
    foes.fireShot(player.x + 60, player.y, Math.PI, 12, 260);
    foes.fireShot(player.x - 60, player.y, 0, 12, 260);
    for (let i = 0; i < 60; i++) run.step(DT, 0, 0);
    expect(run.events.filter((e) => e.type === 'dodged')).toHaveLength(2);
    expect(run.observation.charges).toBe(3);
    expect(player.health).toBe(100);

    foes.spawn('basic', 1, player.x + 31, player.y).spawnLeft = 0;
    run.step(DT, 0, 0);
    expect(player.health).toBe(90);
    foes.enemies.length = 0;

    // Shooting a wall point blank: three dodges, and only then does it hurt.
    player.x = 1200;
    player.y = 864;
    player.aim = -Math.PI / 2;
    for (let i = 0; i < 120 * 1.6; i++) run.step(DT, 0, 0);
    expect(run.events.filter((e) => e.type === 'dodged')).toHaveLength(5);
    expect(run.events.filter((e) => e.type === 'observationOff')).toHaveLength(1);
    expect(player.health).toBeLessThan(90);
    expect(run.events.some((e) => e.type === 'playerHurt' && e.own && e.amount === PISTOL.damage / 2)).toBe(true);
  });
});

describe('boss schedule', () => {
  it('is mini every 3 waves, major every 10, and only major on wave 30', () => {
    const plan = Array.from({ length: 30 }, (_, i) => bossFor(i + 1));
    plan.forEach((tier, i) => {
      const wave = i + 1;
      expect(tier).toBe(wave % 10 === 0 ? 'major' : wave % 3 === 0 ? 'mini' : null);
    });
    expect(plan[29]).toBe('major');
  });

  it('spawns one boss with the wave, and the wave lasts until it dies', () => {
    const run = new Run(OBSTACLES, seeded(4));
    run.waves.wave = 2;
    const bosses = () => run.foes.enemies.filter((e) => e.boss);
    for (let i = 0; i < 60 * 30; i++) {
      run.player.health = run.player.maxHealth;
      run.step(1 / 60, 0, 0);
      run.pick(0);
      for (const e of run.foes.enemies) if (!e.boss) e.health = 0;
      run.foes.removeDead();
      if (run.waves.wave === 3) {
        const [boss] = bosses();
        if (boss) boss.health = 1e6;
      }
    }
    expect(bosses()).toHaveLength(1);
    expect(run.waves.wave).toBe(3);
    bosses()[0]!.health = 0;
    run.foes.removeDead();
    for (let i = 0; i < 10; i++) run.step(1 / 60, 0, 0);
    expect(run.waves.cleared).toBe(1);
  });
});

describe('boss fight', () => {
  const fight = (tier: 'mini' | 'major', wave: number, seconds: number, seed: number) => {
    const foes = new EnemySystem(OBSTACLES, seeded(seed));
    const player = new Player(OBSTACLES);
    const boss = foes.spawnBoss(tier, wave, 1500, 960);
    const events: EnemyEvent[] = [];
    let summoned = 0;
    let clearance = Infinity;
    for (let i = 0; i < seconds * 120; i++) {
      foes.step(DT, player, events);
      clearance = Math.min(clearance, surfaceDistance(boss.x, boss.y) - boss.radius);
      const adds = foes.enemies.filter((e) => !e.boss);
      summoned += adds.length;
      for (const e of adds) e.health = 0;
      foes.removeDead();
    }
    const count = (type: EnemyEvent['type']) => events.filter((e) => e.type === type).length;
    return { boss, count, summoned, clearance };
  };

  it('has 600 health scaled by wave, tripled for a major', () => {
    const foes = new EnemySystem(OBSTACLES, seeded(1));
    expect(foes.spawnBoss('mini', 3, 500, 500).maxHealth).toBeCloseTo(600 * 1.24);
    expect(foes.spawnBoss('major', 10, 500, 500).maxHealth).toBeCloseTo(600 * 3 * 2.08);
  });

  it.each(['mini', 'major'] as const)('%s uses all three attacks, always after a warning', (tier) => {
    const { count, summoned, clearance } = fight(tier, 10, 60, 5);
    expect(count('bossCharge')).toBeGreaterThan(1);
    expect(count('bossRing')).toBeGreaterThan(1);
    expect(count('bossSummon')).toBe(BOSS.tiers[tier].maxSummons);
    expect(summoned).toBeGreaterThan(0);
    expect(count('bossWarn')).toBeGreaterThanOrEqual(count('bossCharge') + count('bossSummon') + count('bossRing') / BOSS.tiers[tier].volleys - 1);
    expect(clearance).toBeGreaterThan(-0.01);
  });

  it('a ring is 12 bullets, and a major fires a second volley', () => {
    for (const tier of ['mini', 'major'] as const) {
      const foes = new EnemySystem(OBSTACLES, seeded(1));
      const player = new Player(OBSTACLES);
      const boss = foes.spawnBoss(tier, 10, 1500, 960);
      boss.spawnLeft = 0;
      Object.assign(boss.boss!, { phase: 'ringWindup', timer: DT / 2, volleysLeft: BOSS.tiers[tier].volleys });
      foes.step(DT, player, []);
      expect(foes.shots).toHaveLength(12);
      // Some may reach a wall in the meantime, so count those as well.
      const events: EnemyEvent[] = [];
      for (let i = 0; i < 60; i++) foes.step(DT, player, events);
      const gone = events.filter((e) => e.type === 'shotBroke' || e.type === 'shotHit').length;
      expect(foes.shots.length + gone).toBe(tier === 'major' ? 24 : 12);
    }
  });

  it('a major attacks more often than a mini', () => {
    expect(fight('major', 10, 40, 6).count('bossWarn')).toBeGreaterThan(fight('mini', 10, 40, 6).count('bossWarn'));
  });

  it('drops all its XP and clears its shots when it dies', () => {
    const run = new Run(OBSTACLES, seeded(2));
    const boss = run.foes.spawnBoss('major', 10, run.player.x + 300, run.player.y);
    boss.health = 1;
    run.foes.fireShot(200, 1000, 0, 5, 1);
    run.player.aim = 0;
    for (let i = 0; i < 120 && boss.health > 0; i++) run.step(DT, 0, 0);
    expect(boss.health).toBeLessThanOrEqual(0);
    expect(run.gems.gems.reduce((sum, g) => sum + g.value, 0)).toBeCloseTo(300);
    expect(run.foes.shots).toHaveLength(0);
  });

  it('never gets stuck on the way to the player', () => {
    const random = seeded(21);
    for (const [x, y] of [[1200, 960], [16, 16], [2384, 1584], [1030, 526], [390, 500]] as const) {
      const player = new Player(OBSTACLES);
      player.x = x;
      player.y = y;
      const foes = new EnemySystem(OBSTACLES, random);
      for (let n = 0; n < 4; n++) {
        const at = pickSpawn(player, BOSS.tiers.major.radius, OBSTACLES, random);
        const boss = foes.spawnBoss('major', 1, at.x, at.y);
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
  });
});
