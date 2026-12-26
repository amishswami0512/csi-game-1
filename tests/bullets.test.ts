import { describe, expect, it } from 'vitest';
import { BulletSystem, isArmed, type BulletEvent, type Circle, type Dodge } from '../src/bullets/BulletSystem';
import { afterDefense } from '../src/combat/damage';
import type { Rect } from '../src/core/geometry';

const W = 1000;
const H = 1000;
const FAR: Circle = { x: -9999, y: -9999, radius: 16 };
const SPEC = { damage: 20, speed: 600, radius: 5 };
const STEP = 1 / 120;

function shoot(opts: {
  x: number; y: number; angle: number; rects?: Rect[]; player?: Circle; enemies?: Circle[];
  speed?: number; step?: number; time?: number; muzzle?: number; dodge?: Dodge;
}) {
  const sys = new BulletSystem(opts.rects ?? [], opts.dodge, W, H);
  const events: BulletEvent<Circle>[] = [];
  const player = opts.player ?? FAR;
  const enemies = opts.enemies ?? [];
  sys.fire(opts.x, opts.y, opts.angle, { ...SPEC, speed: opts.speed ?? SPEC.speed }, opts.muzzle ?? 0, player, enemies, events);
  const step = opts.step ?? STEP;
  const steps = Math.round((opts.time ?? 2) / step);
  for (let i = 0; i < steps; i++) sys.step(step, player, enemies, events);
  return { sys, events, types: events.map((e) => e.type) };
}

describe('arming', () => {
  it('a fresh bullet passes through the player', () => {
    const { types } = shoot({ x: 500, y: 500, angle: 0, player: { x: 600, y: 500, radius: 16 }, time: 0.5 });
    expect(types).toEqual([]);
  });

  it('a bounced bullet hits the player and is consumed', () => {
    const { sys, types } = shoot({ x: 800, y: 500, angle: 0, player: { x: 700, y: 500, radius: 16 } });
    expect(types).toEqual(['bounce', 'hitPlayer']);
    expect(sys.bullets).toHaveLength(0);
  });

  it('fresh and bounced bullets both hit enemies and are consumed', () => {
    expect(shoot({ x: 500, y: 500, angle: 0, enemies: [{ x: 600, y: 500, radius: 14 }] }).types).toEqual(['hitEnemy']);
    expect(shoot({ x: 800, y: 500, angle: 0, enemies: [{ x: 700, y: 500, radius: 14 }] }).types).toEqual(['bounce', 'hitEnemy']);
  });

  it('hits the nearest enemy first, whatever the list order', () => {
    const near = { x: 600, y: 500, radius: 14 };
    const far = { x: 601, y: 500, radius: 14 };
    for (const enemies of [[near, far], [far, near]]) {
      const { events } = shoot({ x: 500, y: 500, angle: 0, enemies, speed: 60000 });
      expect(events[0]).toMatchObject({ type: 'hitEnemy', enemy: near });
    }
  });

  it('a wall shields the enemy behind it', () => {
    const { types } = shoot({
      x: 500, y: 500, angle: 0, rects: [{ x: 600, y: 400, w: 40, h: 200 }],
      enemies: [{ x: 660, y: 500, radius: 14 }], time: 0.9,
    });
    expect(types).toEqual(['bounce']);
  });
});

describe('damage', () => {
  it('halves on the bounce and only once', () => {
    const { events } = shoot({ x: 900, y: 500, angle: 0, player: { x: 700, y: 500, radius: 16 } });
    expect(events.at(-1)?.type).toBe('hitPlayer');
    expect(events.at(-1)?.damage).toBe(10);
  });

  it('applies the defense formula without ever reaching immunity', () => {
    expect(afterDefense(10, 0)).toBe(10);
    expect(afterDefense(10, 50)).toBe(5);
    expect(afterDefense(10, 1e6)).toBeGreaterThan(0);
  });
});

describe('contacts and lifetime', () => {
  it('vanishes on the second contact', () => {
    const { sys, types } = shoot({ x: 500, y: 500, angle: 0, rects: [{ x: 350, y: 400, w: 40, h: 200 }, { x: 600, y: 400, w: 40, h: 200 }] });
    expect(types).toEqual(['bounce', 'break']);
    expect(sys.bullets).toHaveLength(0);
  });

  it.each([1 / 30, 1 / 60, 1 / 120, 1 / 144])('lives exactly 1 s at step %f, bounced or not', (step) => {
    for (const x of [100, 700]) {
      const sys = new BulletSystem([], undefined, W, H);
      const events: BulletEvent<Circle>[] = [];
      sys.fire(x, 500, 0, SPEC, 0, FAR, [], events);
      let t = 0;
      while (sys.bullets.length && t < 3) {
        sys.step(step, FAR, [], events);
        t += step;
      }
      expect(events.at(-1)?.type).toBe('expire');
      expect(Math.abs(t - 1)).toBeLessThanOrEqual(step + 1e-6);
      expect(events.some((e) => e.type === 'bounce')).toBe(x === 700);
    }
  });
});

describe('collision reliability', () => {
  const wall: Rect = { x: 600, y: 400, w: 10, h: 200 };

  it.each([600, 1100, 20000])('never tunnels through a thin wall at %i px/s', (speed) => {
    const { events } = shoot({ x: 500, y: 500, angle: 0, rects: [wall], speed, step: 1 / 10, time: 0.2 });
    expect(events[0]?.type).toBe('bounce');
  });

  it('reflects by mirror angle', () => {
    const { sys } = shoot({ x: 500, y: 450, angle: 0.5, rects: [wall], time: 0.25 });
    expect(sys.bullets[0]?.dx).toBeCloseTo(-Math.cos(0.5));
    expect(sys.bullets[0]?.dy).toBeCloseTo(Math.sin(0.5));
  });

  it('sends a bullet straight back out of an arena corner as one contact', () => {
    const { sys, types } = shoot({ x: 900, y: 900, angle: Math.PI / 4, time: 0.5 });
    expect(types).toEqual(['bounce']);
    expect(sys.bullets[0]?.dx).toBeCloseTo(-Math.SQRT1_2);
    expect(sys.bullets[0]?.dy).toBeCloseTo(-Math.SQRT1_2);
  });

  it('deflects off an outer corner instead of clipping or missing it', () => {
    const { sys, types } = shoot({ x: 500, y: 397, angle: 0, rects: [wall], time: 0.3 });
    expect(types).toEqual(['bounce']);
    expect(sys.bullets[0]?.dy).toBeLessThan(0);
  });

  it('grazing past just outside the radius does not count as contact', () => {
    expect(shoot({ x: 500, y: 394.9, angle: 0, rects: [wall], time: 0.4 }).types).toEqual([]);
  });

  it('a gun poked into a wall still bounces off it and hits the shooter', () => {
    const player = { x: 584, y: 500, radius: 16 };
    const { types } = shoot({ ...player, angle: 0, rects: [wall], player, muzzle: 24, time: 0.1 });
    expect(types).toEqual(['bounce', 'hitPlayer']);
  });
});

it('is armed only after a bounce', () => {
  const { sys } = shoot({ x: 100, y: 500, angle: 0, time: 0.1 });
  const b = sys.bullets[0]!;
  expect(isArmed(b)).toBe(false);
  expect(isArmed({ ...b, bounces: 1 })).toBe(true);
});
