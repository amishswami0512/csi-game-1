import { expect, it } from 'vitest';
import { OBSTACLES } from '../src/arena/layout';
import { WEAPONS } from '../src/config/balance';
import { Run } from '../src/run/Run';
import { loadSettings, saveSettings } from '../src/run/settings';
import { debugEnabled } from '../src/ui/DebugPanel';
import { seeded } from './rng';

it('debug mode is off unless asked for', () => {
  for (const url of ['', '?debug=0', '?debug', '?debug=true', '?x=1']) expect(debugEnabled(url)).toBe(false);
  expect(debugEnabled('?debug=1')).toBe(true);
});

it('debug controls set level, wave, weapon and invincibility', () => {
  const run = new Run(OBSTACLES, seeded(1));
  run.setLevel(25);
  expect([run.level, run.player.maxHealth, run.player.health, run.player.defense]).toEqual([25, 220, 220, 48]);
  run.setLevel(1);
  expect([run.player.maxHealth, run.player.health, run.player.defense]).toEqual([100, 100, 0]);
  run.equip(WEAPONS.find((w) => w.name === 'Minigun')!);
  expect(run.weapon.name).toBe('Minigun');
  for (let i = 0; i < 200; i++) run.step(1 / 60, 0, 0);
  run.startWave(10);
  expect(run.foes.enemies).toHaveLength(0);
  for (let i = 0; i < 20; i++) run.step(1 / 60, 0, 0);
  expect(run.waves.wave).toBe(10);
  expect(run.foes.enemies.filter((e) => e.boss?.tier === 'major')).toHaveLength(1);
  run.invincible = true;
  for (let i = 0; i < 60 * 40; i++) {
    run.step(1 / 60, 0, 0);
    run.pick(0);
  }
  expect(run.over).toBe(false);
  expect(run.damageTaken).toBeLessThan(100);
});

it('settings survive a reload and ignore bad data', () => {
  const data = new Map<string, string>();
  const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  const defaults = loadSettings(store);
  saveSettings({ effects: 0, music: 0.25, shake: false }, store);
  expect(loadSettings(store)).toEqual({ effects: 0, music: 0.25, shake: false });
  const [key] = data.keys();
  for (const bad of ['{broken', 'null', '{"effects":9,"music":"loud","shake":1}']) {
    data.set(key!, bad);
    expect(loadSettings(store)).toEqual(defaults);
  }
});
