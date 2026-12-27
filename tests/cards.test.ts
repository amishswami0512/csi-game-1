import { describe, expect, it } from 'vitest';
import { BulletSystem, type BulletEvent, type Circle } from '../src/bullets/BulletSystem';
import { applyCard, rollAttribute, rollCards, type Attribute } from '../src/cards/cards';
import { applyLevelLock, rarityOdds, rollRarity, rollWeapon } from '../src/cards/rarity';
import { PISTOL, PLAYER, RARITIES, WEAPONS, xpToNext } from '../src/config/balance';
import { Player } from '../src/player/Player';
import { mouthOpen } from '../src/player/mouth';
import { Run } from '../src/run/Run';
import { aimPellets, Gun } from '../src/weapons/Gun';
import { GemSystem } from '../src/xp/GemSystem';
import { seeded } from './rng';
import { OBSTACLES } from './surface';

const weapon = (name: string) => WEAPONS.find((w) => w.name === name)!;
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

describe('rarity', () => {
  it('has the base odds at zero Luck', () => {
    expect(Object.values(rarityOdds(0)).map((n) => +n.toFixed(6))).toEqual([70.5, 15, 8.5, 4.5, 1.5]);
    expect(Object.values(rarityOdds(0, 'mini')).map((n) => +n.toFixed(6))).toEqual([67.5, 15, 8.5, 6.25, 2.75]);
    expect(Object.values(rarityOdds(0, 'major')).map((n) => +n.toFixed(6))).toEqual([47.5, 20, 13.5, 11.25, 7.75]);
  });

  it.each([['weapon', 4], ['mini', 8], ['major', 15]] as const)('%s odds total 100%% at any Luck, with Legendary at most %i%%', (table, cap) => {
    for (const luck of [0, 1, 2, 5, 10, 37, 100, 1e4, 1e9]) {
      const odds = rarityOdds(luck, table);
      expect(sum(Object.values(odds))).toBeCloseTo(100, 9);
      expect(odds.Legendary).toBeLessThanOrEqual(cap);
      expect(Math.min(...Object.values(odds))).toBeGreaterThan(0);
    }
  });

  it('endless Luck levels off just under each cap', () => {
    const best = (['weapon', 'mini', 'major'] as const).map((t) => +rarityOdds(1e9, t).Legendary.toFixed(1));
    expect(best).toEqual([3.6, 6.3, 14.9]);
  });

  it('Luck helps, with diminishing returns', () => {
    const legendary = [0, 10, 20].map((l) => rarityOdds(l).Legendary);
    expect(legendary[1]).toBeGreaterThan(legendary[0]!);
    expect(legendary[2]! - legendary[1]!).toBeLessThan(legendary[1]! - legendary[0]!);
    expect(rarityOdds(10).Common).toBeLessThan(rarityOdds(0).Common);
  });

  it('rolls match the odds', () => {
    const random = seeded(4);
    const n = 200000;
    const count = { Common: 0, Uncommon: 0, Rare: 0, Epic: 0, Legendary: 0 };
    for (let i = 0; i < n; i++) count[rollRarity(10, random)]++;
    const odds = rarityOdds(10);
    for (const r of RARITIES) expect(Math.abs((count[r] / n) * 100 - odds[r])).toBeLessThan(0.4);
  });

  it('swaps a locked rarity for the highest unlocked one', () => {
    expect(applyLevelLock('Legendary', 1)).toBe('Uncommon');
    expect(applyLevelLock('Rare', 7)).toBe('Uncommon');
    expect(applyLevelLock('Rare', 8)).toBe('Rare');
    expect(applyLevelLock('Legendary', 14)).toBe('Rare');
    expect(applyLevelLock('Legendary', 15)).toBe('Epic');
    expect(applyLevelLock('Legendary', 24)).toBe('Epic');
    expect(applyLevelLock('Legendary', 25)).toBe('Legendary');
    expect(applyLevelLock('Common', 40)).toBe('Common');
  });

  it('never offers a locked weapon, and offers every weapon in the end', () => {
    const random = seeded(8);
    const seen = (level: number) => new Set(Array.from({ length: 20000 }, () => rollWeapon(50, level, random).name));
    expect(seen(7)).toEqual(new Set(['Pistol', 'Revolver', 'SMG', 'Shotgun', 'Burst Rifle', 'Uzi', 'Hornet']));
    expect(seen(25).size).toBe(WEAPONS.length);
  });
});

describe('cards', () => {
  it('are always one weapon and two attributes', () => {
    const random = seeded(6);
    for (let i = 0; i < 200; i++) {
      expect(rollCards(new Player([]), 5, random).map((c) => c.type)).toEqual(['weapon', 'attribute', 'attribute']);
    }
  });

  it('give each attribute a 1 in 6 chance, with Observation split evenly', () => {
    const random = seeded(5);
    const n = 60000;
    const count: Partial<Record<Attribute, number>> = {};
    for (let i = 0; i < n; i++) {
      const a = rollAttribute(new Player([]), random);
      count[a] = (count[a] ?? 0) + 1;
    }
    for (const a of ['maxHealth', 'defense', 'luck', 'dexterity', 'moveSpeed'] as const) expect(count[a]! / n).toBeCloseTo(1 / 6, 1.9);
    for (const a of ['dodgeCharges', 'dodgeCooldown'] as const) expect(count[a]! / n).toBeCloseTo(1 / 12, 1.9);
  });

  it('apply the listed amounts and stop at the caps', () => {
    const p = new Player([]);
    p.health = 50;
    applyCard(p, 'maxHealth');
    expect([p.maxHealth, p.health]).toEqual([120, 70]);
    applyCard(p, 'defense');
    expect(p.defense).toBe(10);
    const random = seeded(12);
    for (let i = 0; i < 400; i++) applyCard(p, rollAttribute(p, random));
    expect(p.dexterity).toBeCloseTo(0.8);
    expect(p.speed).toBeCloseTo(220 * 1.48);
    expect([p.dodgeCharges, p.dodgeCooldown]).toEqual([10, 2]);
    const late = new Set(Array.from({ length: 500 }, () => rollAttribute(p, random)));
    expect(late).toEqual(new Set(['maxHealth', 'defense', 'luck']));
  });

  it('a half-capped Observation always gives the other half', () => {
    const p = new Player([]);
    p.dodgeCharges = 10;
    const random = seeded(3);
    const seen = new Set(Array.from({ length: 500 }, () => rollAttribute(p, random)));
    expect(seen.has('dodgeCharges')).toBe(false);
    expect(seen.has('dodgeCooldown')).toBe(true);
  });
});

describe('levelling', () => {
  it('needs 20 XP, then 10 more each level', () => {
    expect([1, 2, 3, 10].map(xpToNext)).toEqual([7, 10, 13, 37]);
  });

  it('pauses for a pick, applies the automatic bonus and carries spare XP over', () => {
    const run = new Run(OBSTACLES, seeded(2));
    run.player.health = 60;
    run.gems.drop(run.player.x, run.player.y, xpToNext(1) + xpToNext(2) + 5);
    run.step(1 / 60, 0, 0);
    expect(run.level).toBe(2);
    expect(run.choice).toHaveLength(3);
    expect([run.player.maxHealth, run.player.health, run.player.defense]).toEqual([105, 65, 2]);
    const { time } = run;
    run.step(1 / 60, 0, 0);
    expect(run.time).toBe(time);
    // That covers levels 2 and 3, so a second set of cards follows at once.
    run.pick(0);
    expect(run.level).toBe(3);
    expect(run.choice).toHaveLength(3);
    run.pick(0);
    expect(run.choice).toBeNull();
    expect(run.xp).toBe(5);
    run.step(1 / 60, 0, 0);
    expect(run.time).toBeGreaterThan(time);
  });

  it('a weapon card replaces the weapon', () => {
    const run = new Run(OBSTACLES, seeded(2));
    run.choice = [{ type: 'weapon', weapon: weapon('Sniper') }];
    run.pick(0);
    expect(run.weapon.name).toBe('Sniper');
  });

  it('gems wait out of range, home in when close, and are never lost', () => {
    const gems = new GemSystem();
    gems.drop(500, 0, 5);
    gems.drop(100, 0, 6);
    let got = 0;
    for (let i = 0; i < 240; i++) got += gems.step(1 / 120, { x: 0, y: 0, radius: 16 }).xp;
    expect(got).toBe(6);
    expect(gems.gems).toHaveLength(1);
    for (let i = 0; i < 1000; i++) gems.drop(9000, 0, 1);
    expect(sum(gems.gems.map((g) => g.value))).toBe(1005);
  });
});

describe('weapons', () => {
  const count = (name: string, seconds: number, fps: number, bonus = 0) => {
    const gun = new Gun();
    let shots = 0;
    for (let i = 0; i < seconds * fps; i++) shots += gun.update(1 / fps, weapon(name), bonus);
    return shots;
  };

  it.each([30, 60, 144])('keep their fire rate at %i FPS', (fps) => {
    expect(Math.abs(count('Pistol', 10, fps) - 30)).toBeLessThanOrEqual(1);
    expect(Math.abs(count('Burst Rifle', 10, fps) - 54)).toBeLessThanOrEqual(3);
    expect(Math.abs(count('Burst Rifle', 10, fps, 0.8) - 97.2)).toBeLessThanOrEqual(3);
    expect(Math.abs(count('Pistol', 10, fps, 0.8) - 54)).toBeLessThanOrEqual(1);
  });

  it('the Minigun starts slow and reaches full speed', () => {
    const first = count('Minigun', 1, 120);
    expect(first).toBeLessThan(11);
    expect(count('Minigun', 6, 120) - count('Minigun', 5, 120)).toBeCloseTo(16, -0.5);
  });

  it('pellets stay inside the cone', () => {
    const shotgun = weapon('Shotgun');
    const random = seeded(1);
    for (let i = 0; i < 200; i++) {
      const angles = aimPellets(1, shotgun, random);
      expect(angles).toHaveLength(6);
      for (const a of angles) expect(Math.abs(a - 1)).toBeLessThanOrEqual(shotgun.spread / 2);
    }
    expect(aimPellets(1, PISTOL, random)).toEqual([1]);
  });

  it('the Sniper pierces before its bounce, hits each enemy once, and is consumed after it', () => {
    const sys = new BulletSystem([], undefined, 1000, 1000);
    const enemies: Circle[] = [{ x: 700, y: 500, radius: 15 }, { x: 800, y: 500, radius: 15 }];
    const events: BulletEvent<Circle>[] = [];
    const player = { x: -999, y: 0, radius: 16 };
    // One huge step, so pierce, bounce and return all happen at once and must not mix up their damage.
    sys.fire(500, 500, 0, { damage: 90, speed: 60000, radius: 5, pierce: Infinity }, 0, player, enemies, events);
    sys.step(1 / 60, player, enemies, events);
    expect(events.map((e) => [e.type, e.damage])).toEqual([
      ['hitEnemy', 90], ['hitEnemy', 90], ['bounce', 45], ['hitEnemy', 45],
    ]);
    expect(events[3]).toMatchObject({ enemy: enemies[1] });
    expect(sys.bullets).toHaveLength(0);
  });

  const dps = (w: (typeof WEAPONS)[number]) => w.damage * w.pellets * w.burst * w.shotsPerSecond * w.barrels;

  it('the Plasma Rifle beats every Rare and lower gun, and Legendaries beat it', () => {
    const plasma = weapon('Plasma Rifle');
    expect(plasma.damage).toBeGreaterThanOrEqual(60);
    expect([plasma.shotsPerSecond, plasma.pierce]).toEqual([4, 1]);
    for (const w of WEAPONS) {
      if (['Common', 'Uncommon', 'Rare'].includes(w.rarity)) expect(dps(w), w.name).toBeLessThan(dps(plasma) * 0.75);
      if (w.rarity === 'Legendary') expect(dps(w), w.name).toBeGreaterThan(dps(plasma));
    }
  });

  const flight = (extra: object, enemies: Circle[], seconds = 1.2) => {
    const sys = new BulletSystem([], undefined, 1000, 1000);
    const events: BulletEvent<Circle>[] = [];
    const player = { x: -999, y: 0, radius: 16 };
    sys.fire(200, 500, 0, { damage: 10, speed: 600, radius: 5, ...extra }, 0, player, enemies, events);
    const start = sys.bullets[0]!;
    for (let i = 0; i < seconds * 120; i++) sys.step(1 / 120, player, enemies, events);
    return { events, start };
  };

  it('pierce 1 passes through exactly one enemy', () => {
    const line = [300, 400, 500].map((x) => ({ x, y: 500, radius: 15 }));
    expect(flight({ pierce: 1 }, line).events.map((e) => e.type)).toEqual(['hitEnemy', 'hitEnemy']);
  });

  it('homing bends towards enemies, but never after the bounce', () => {
    const off = [{ x: 420, y: 560, radius: 15 }];
    expect(flight({}, off).events[0]?.type).not.toBe('hitEnemy');
    expect(flight({ homing: 5 }, off).events[0]?.type).toBe('hitEnemy');
    const { start } = flight({ homing: 5, speed: 900 }, [], 0.95);
    expect([start.bounces, start.homing, start.pull]).toEqual([1, 0, 0]);
  });

  it('no weapon outlives 1 s or gains a bounce', () => {
    for (const w of WEAPONS) {
      const { events, start } = flight({ ...w, speed: w.bulletSpeed, radius: w.bulletRadius }, []);
      expect(start.bounces, w.name).toBeLessThanOrEqual(1);
      expect(start.age, w.name).toBeLessThan(1 + 2 / 120);
      expect(['break', 'expire'], w.name).toContain(events.at(-1)?.type);
    }
  });

  it('Janus fires two shots side by side, both forwards', () => {
    const run = new Run([], seeded(4));
    run.weapon = weapon('Janus');
    run.player.aim = 0.7;
    for (let i = 0; i < 60 && run.bullets.bullets.length === 0; i++) run.step(1 / 120, 0, 0);
    const [a, b] = run.bullets.bullets;
    expect(run.bullets.bullets).toHaveLength(2);
    for (const { dx, dy } of [a!, b!]) expect(Math.atan2(dy, dx)).toBeCloseTo(0.7);
    expect(Math.hypot(a!.x - b!.x, a!.y - b!.y)).toBeCloseTo(PLAYER.barrelGap);
    // The line between them is square to the aim.
    expect((a!.x - b!.x) * a!.dx + (a!.y - b!.y) * a!.dy).toBeCloseTo(0);
  });

  it.each(WEAPONS.map((w) => [w.name, w] as const))('%s: his mouth opens for each shot and closes in between', (_, w) => {
    const gap = 1 / w.shotsPerSecond;
    expect(mouthOpen(0, gap)).toBe(1);
    expect(mouthOpen(gap * 0.98, gap)).toBeLessThan(0.2);
  });

  it('knockback and the Void Cannon move zombies, not bosses, and never into a wall', () => {
    const run = new Run(OBSTACLES, seeded(3));
    const { foes } = run;
    const zombie = foes.spawn('basic', 1, 1200, 880);
    const boss = foes.spawnBoss('warden', 1, 700, 1000);
    foes.knock(zombie, 0, -1, 5000);
    foes.knock(boss, 1, 0, 5000);
    foes.drag(700, 900, 500, 50);
    expect(boss.y).toBe(1000);
    for (let i = 0; i < 60; i++) foes.step(1 / 120, run.player, []);
    expect(boss.x).toBe(700);
    // The block above ends at y 848: the zombie must have stopped against it.
    expect(zombie.y).toBeGreaterThanOrEqual(848 + zombie.radius - 0.01);
  });
});
