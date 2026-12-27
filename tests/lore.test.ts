import { expect, it } from 'vitest';
import { BOSSES, ENEMIES, VOICE } from '../src/config/balance';
import { lineAcross } from '../src/core/geometry';
import { BOSS_LORE, ENEMY_LORE, LINES } from '../src/lore/lore';
import { Voice } from '../src/lore/Voice';
import { seeded } from './rng';

it('every enemy and boss has a unique name and a short bio', () => {
  expect(Object.keys(ENEMY_LORE).sort()).toEqual(Object.keys(ENEMIES).sort());
  expect(Object.keys(BOSS_LORE).sort()).toEqual(Object.keys(BOSSES).sort());
  const all = [...Object.values(ENEMY_LORE), ...Object.values(BOSS_LORE)];
  expect(new Set(all.map((x) => x.name)).size).toBe(all.length);
  for (const { bio } of all) expect(bio.length).toBeLessThan(230);
});

it('Kuro keeps quiet between lines, except for big moments, and does not repeat himself', () => {
  const voice = new Voice(seeded(2));
  expect(voice.say('start', 0)).toBeTruthy();
  expect(voice.say('lowHealth', VOICE.gap - 1)).toBeNull();
  expect(voice.say('legendary', 1)).toBeTruthy();
  let last: string | null = null;
  for (let i = 1; i < 200; i++) {
    const line = voice.say('lowHealth', i * 100);
    expect(line).not.toBe(last);
    expect(LINES.lowHealth).toContain(line);
    last = line;
  }
});

it('a line across the arena reaches both edges', () => {
  for (const angle of [0, 0.4, Math.PI / 2, 2.5, 3.1]) {
    for (const { x, y } of lineAcross(300, 200, angle, 1000, 600)) {
      expect(Math.min(x, y, 1000 - x, 600 - y)).toBeCloseTo(0, 6);
      expect(Math.abs((x - 300) * Math.sin(angle) - (y - 200) * Math.cos(angle))).toBeLessThan(1e-6);
    }
  }
});
