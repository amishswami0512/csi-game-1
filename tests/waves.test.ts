import { describe, expect, it } from 'vitest';
import { OBSTACLES } from '../src/arena/layout';
import { ENEMIES, WAVES } from '../src/config/balance';
import { EnemySystem, scaleForWave, type EnemyEvent } from '../src/enemies/EnemySystem';
import { Player } from '../src/player/Player';
import { loadBest, saveIfBest, scoreOf, type RunResult } from '../src/run/results';
import { Run } from '../src/run/Run';
import { pickKind, pickSpawn, WaveSystem, waveSize } from '../src/waves/WaveSystem';
import { seeded } from './rng';
import { surfaceDistance } from './surface';

const DT = 1 / 60;

describe('waves', () => {
  it('spawns 8 + 4w enemies over about 20 s', () => {
    const waves = new WaveSystem();
    let live = 0;
    let first = 0;
    let last = 0;
    for (let t = 0; t < 30; t += DT) {
      const { spawns } = waves.update(DT, live);
      if (spawns && !live) first = t;
      if (spawns) last = t;
      live += spawns;
    }
    expect(live).toBe(12);
    expect(waveSize(5)).toBe(28);
    expect(last - first).toBeGreaterThan(16);
    expect(last - first).toBeLessThanOrEqual(20);
  });

  it('clears only once every enemy is dead, then starts the next', () => {
    const waves = new WaveSystem();
    let live = 0;
    for (let t = 0; t < 40; t += DT) {
      const tick = waves.update(DT, live);
      live += tick.spawns;
      expect(tick.cleared).toBe(false);
    }
    expect(waves.update(DT, 0).cleared).toBe(true);
    for (let t = 0; t <= WAVES.breakTime + DT; t += DT) live = waves.update(DT, 0).spawns || live;
    expect(waves.wave).toBe(2);
  });

  it('caps live enemies and queues the rest', () => {
    const waves = new WaveSystem();
    waves.wave = 49;
    let live = 0;
    for (let t = 0; t < 60; t += DT) live += waves.update(DT, live).spawns;
    expect(live).toBe(WAVES.maxLive);
    expect(waves.waiting).toBe(waveSize(50) - WAVES.maxLive);
    expect(waves.update(DT, live - 3).spawns).toBe(1);
  });

  it('unlocks enemy kinds on their wave', () => {
    const random = seeded(3);
    const seen = (wave: number) => new Set(Array.from({ length: 500 }, () => pickKind(wave, random)));
    expect(seen(2)).toEqual(new Set(['basic']));
    expect(seen(4)).toEqual(new Set(['basic', 'fast']));
    expect(seen(6)).toEqual(new Set(['basic', 'fast', 'tank']));
    expect(seen(7)).toEqual(new Set(['basic', 'fast', 'tank', 'ranged']));
  });

  it('scales linearly with speed capped at +30%', () => {
    expect(scaleForWave(ENEMIES.basic, 1)).toEqual({ health: 40, damage: 10, speed: 90 });
    const w11 = scaleForWave(ENEMIES.basic, 11);
    expect(w11.health).toBeCloseTo(88);
    expect(w11.damage).toBeCloseTo(16);
    expect(w11.speed).toBeCloseTo(108);
    expect(scaleForWave(ENEMIES.basic, 100).speed).toBeCloseTo(117);
  });

  it('never spawns inside a surface or near the player', () => {
    const random = seeded(5);
    for (const player of [{ x: 1200, y: 960 }, { x: 16, y: 16 }, { x: 2384, y: 800 }]) {
      for (let i = 0; i < 400; i++) {
        const p = pickSpawn(player, ENEMIES.tank.radius, OBSTACLES, random);
        expect(surfaceDistance(p.x, p.y)).toBeGreaterThanOrEqual(ENEMIES.tank.radius);
        expect(Math.hypot(p.x - player.x, p.y - player.y)).toBeGreaterThanOrEqual(WAVES.spawnDistance.min);
      }
    }
  });
});

describe('combat', () => {
  const setup = (kind: 'basic' | 'ranged', gap: number) => {
    const foes = new EnemySystem(OBSTACLES, seeded(1));
    const player = new Player(OBSTACLES);
    foes.spawn(kind, 1, player.x + gap, player.y);
    const events: EnemyEvent[] = [];
    const run = (seconds: number) => {
      for (let i = 0; i < Math.round(seconds * 120); i++) foes.step(1 / 120, player, events);
      return events.map((e) => e.type);
    };
    return { foes, player, run };
  };

  it('contact damage repeats every 0.6 s, after the spawn delay', () => {
    const { run } = setup('basic', 31);
    expect(run(0.45)).toEqual([]);
    expect(run(1.4)).toHaveLength(3);
  });

  it('ranged zombies shoot from a distance and never use contact damage', () => {
    const types = setup('ranged', 200).run(6);
    expect(types).toContain('shotFired');
    expect(types).toContain('shotHit');
    expect(types).not.toContain('contact');
  });

  it('enemy shots stop at walls instead of bouncing', () => {
    const { foes, run } = setup('basic', 600);
    foes.shots.push({ x: 1200, y: 900, dx: 0, dy: -1, speed: 260, damage: 12, age: 0, dodged: false });
    expect(run(0.5)).toEqual(['shotBroke']);
    expect(foes.shots).toHaveLength(0);
  });
});

describe('results', () => {
  it('scores kills and waves, and keeps only the best run', () => {
    expect(scoreOf(12, 2)).toBe(620);
    const data = new Map<string, string>();
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    const result = (score: number): RunResult => ({ ...new Run(OBSTACLES).result(), score });
    expect(loadBest(store)).toBeNull();
    expect(saveIfBest(result(100), store)).toBe(true);
    expect(saveIfBest(result(100), store)).toBe(false);
    expect(saveIfBest(result(50), store)).toBe(false);
    expect(loadBest(store)?.score).toBe(100);
    store.setItem([...data.keys()][0]!, '{broken');
    expect(loadBest(store)).toBeNull();
  });
});
