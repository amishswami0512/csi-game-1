import { describe, expect, it } from 'vitest';
import { BulletSystem, type BulletEvent, type Circle } from '../src/bullets/BulletSystem';
import { BANK, ITEM, MODES, NEAR_MISS, PISTOL, SCORE, TUTORIAL, type ModeRules } from '../src/config/balance';
import { markTutorialDone, tutorialDone } from '../src/run/progress';
import { loadBest, saveIfBest, scoreOf } from '../src/run/results';
import { Run, type RunEvent } from '../src/run/Run';
import { Tutorial } from '../src/run/Tutorial';
import { bossFor, waveSize } from '../src/waves/WaveSystem';
import { seeded } from './rng';
import { OBSTACLES } from './surface';

const DT = 1 / 120;
const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};
/** An open room, 1000 x 1000. The bullet flies right, hits the wall at x = 1000 and comes back. */
function volley(player: Circle, { angle = 0, y = 500, dodge = (): boolean => false } = {}) {
  const sys = new BulletSystem([], dodge, 1000, 1000);
  const events: BulletEvent<Circle>[] = [];
  sys.fire(800, y, angle, { damage: 16, speed: 900, radius: 5 }, 0, player, [], events);
  for (let i = 0; i < 130; i++) sys.step(DT, player, [], events);
  return events;
}
const count = (events: readonly { type: string }[], type: string) => events.filter((e) => e.type === type).length;

describe('near misses', () => {
  const at = (gap: number): Circle => ({ x: 700, y: 500 + 16 + 5 + gap, radius: 16 });

  it('counts once when a bounced bullet passes close by', () => {
    expect(count(volley(at(NEAR_MISS.gap - 1)), 'nearMiss')).toBe(1);
    expect(count(volley(at(NEAR_MISS.gap + 1)), 'nearMiss')).toBe(0);
  });

  it('never counts a bullet that hits, one that was dodged, or a fresh one', () => {
    const hit = volley(at(-3));
    expect([count(hit, 'hitPlayer'), count(hit, 'nearMiss')]).toEqual([1, 0]);
    expect(count(volley(at(-3), { dodge: () => true }), 'nearMiss')).toBe(0);
    // Passes at x = 900 while still fresh, and again after the bounce: only the second counts.
    expect(count(volley({ x: 900, y: 530, radius: 16 }), 'nearMiss')).toBe(1);
  });

  it('never counts a bullet that is already flying away when it bounces', () => {
    const sys = new BulletSystem([], undefined, 1000, 1000);
    const events: BulletEvent<Circle>[] = [];
    sys.fire(960, 500, 0.9, { damage: 1, speed: 600, radius: 5 }, 0, { x: 960, y: 500, radius: 16 }, [], events);
    for (let i = 0; i < 60; i++) sys.step(DT, { x: 960, y: 500, radius: 16 }, [], events);
    expect([count(events, 'bounce'), count(events, 'nearMiss')]).toEqual([1, 0]);
  });

  it('is limited, so standing still cannot farm it', () => {
    const run = new Run([], seeded(1));
    const miss = () => (run as unknown as { rewardNearMiss(x: number, y: number): void }).rewardNearMiss(0, 0);
    miss();
    miss();
    expect(run.bonusScore).toBe(NEAR_MISS.score);
    for (let i = 0; i < 40; i++) {
      (run as unknown as { missWait: number }).missWait = 0;
      miss();
    }
    expect(run.bonusScore).toBe(NEAR_MISS.score * NEAR_MISS.perWave);
  });
});

describe('bank shots', () => {
  /** Kills one basic zombie with a bullet that has or has not bounced. */
  function kill(run: Run, banked: boolean, health = 1): RunEvent[] {
    const enemy = run.foes.spawn('basic', 1, 600, 600);
    enemy.health = health;
    const spec = { x: 600, y: 600, dx: 1, dy: 0, radius: 5, damage: 10, knockback: 0, bounces: banked ? 1 : 0 };
    const inner = run as unknown as { bulletEvents: unknown[]; resolveBullets(): void };
    inner.bulletEvents.push({ type: 'hitEnemy', enemy, ...spec });
    run.events.length = 0;
    inner.resolveBullets();
    run.foes.removeDead();
    return [...run.events];
  }

  it('pay bonus score and XP, and only for bounced bullets', () => {
    const run = new Run(OBSTACLES, seeded(1));
    expect(count(kill(run, false), 'bankShot')).toBe(0);
    expect([run.bankKills, run.bonusScore]).toEqual([0, 0]);
    expect(count(kill(run, true), 'bankShot')).toBe(1);
    expect([run.bankKills, run.bonusScore]).toEqual([1, BANK.score]);
    const [plain, bonus] = run.gems.gems;
    expect(bonus!.value).toBe(plain!.value * (1 + BANK.xp));
    expect(run.result().score).toBe(scoreOf(2, 0, BANK.score));
  });

  it('score on every hit, not only on kills, but only kills give XP and healing', () => {
    const run = new Run(OBSTACLES, seeded(1));
    run.gain('cueChalk');
    run.player.health = 50;
    kill(run, true, 500);
    kill(run, true, 500);
    expect([run.bankHits, run.bankKills, run.combo, run.bonusScore]).toEqual([2, 0, 2, BANK.score * 3]);
    expect([run.player.health, run.gems.gems.length]).toEqual([50, 0]);
    expect(run.score).toBe(BANK.score * 3);
  });

  it('build a combo that pays up to a cap and runs out', () => {
    const run = new Run([], seeded(1));
    for (let i = 0; i < BANK.comboCap + 2; i++) kill(run, true);
    expect(run.bankHits).toBe(run.combo);
    const steps = (BANK.comboCap * (BANK.comboCap + 1)) / 2 + 2 * BANK.comboCap;
    expect([run.combo, run.bonusScore]).toEqual([BANK.comboCap + 2, steps * BANK.score]);
    run.player.aim = 0;
    for (let t = 0; t < MODES.normal.comboTime + 0.1; t += DT) run.step(DT, 0, 0);
    expect(run.combo).toBe(0);
    expect(run.bestCombo).toBe(BANK.comboCap + 2);
  });

  it('a real bullet carries its bounce through to the reward', () => {
    const run = new Run([], seeded(1), false, { practice: true });
    // Fired right at the wall 100 px away, with the ghost between them.
    run.player.x = 2240;
    run.player.aim = 0;
    const ghost = run.foes.spawn('basic', 1, 2310, run.player.y);
    ghost.bankOnly = true;
    ghost.health = 8;
    for (let i = 0; i < 90 && run.bankKills === 0; i++) run.step(DT, 0, 0);
    expect(run.bankKills).toBe(1);
  });

  it('ricochet items work', () => {
    const run = new Run(OBSTACLES, seeded(1));
    run.player.health = 50;
    run.gain('cueChalk');
    kill(run, true);
    expect(run.player.health).toBe(50 + ITEM.cueChalk.heal);
    kill(run, false);
    expect(run.player.health).toBe(50 + ITEM.cueChalk.heal);
    run.gain('crookedRuler');
    expect(run.items.bankDamage).toBeCloseTo(1 + ITEM.crookedRuler.damage);
    // Stronger against enemies, never against the player.
    expect(run.items.ownDamage).toBe(1);
    run.gain('rallyBell');
    expect(run.comboTime).toBe(MODES.normal.comboTime + ITEM.rallyBell.time);
    run.gain('closeShave');
    expect(run.items.healPerNearMiss).toBe(ITEM.closeShave.heal);
  });
});

describe('modes', () => {
  // A bullet bouncing between two walls 60 px apart has time for many contacts.
  const bounces = (rules: ModeRules, width = 60, speed = 900) => {
    const sys = new BulletSystem([], undefined, width, 1000, rules);
    const events: BulletEvent<Circle>[] = [];
    const far = { x: -500, y: 0, radius: 16 };
    sys.fire(30, 500, 0, { damage: 16, speed, radius: 5 }, 0, far, [], events);
    let steps = 0;
    for (; steps < 400 && sys.bullets.length > 0; steps++) sys.step(DT, far, [], events);
    return { types: events.map((e) => e.type), damage: events.map((e) => e.damage), life: steps * DT };
  };
  const { normal, chaos } = MODES;

  it('normal bounces once; Chaos bounces more; both then break', () => {
    expect(bounces(normal).types).toEqual(['bounce', 'break']);
    expect(bounces(chaos).types).toEqual([...Array<string>(chaos.maxBounces).fill('bounce'), 'break']);
  });

  it('damage halves at the first bounce only', () => {
    expect(new Set(bounces(chaos).damage)).toEqual(new Set([8]));
  });

  it('bullets live 1 s in normal mode, and longer in Chaos', () => {
    expect(bounces(normal, 1000, 100).life).toBeCloseTo(1, 1);
    expect(bounces(chaos, 1000, 100).life).toBeCloseTo(chaos.lifetime, 1);
  });

  it('normal mode keeps its fixed rules', () => {
    expect(normal).toMatchObject({ maxBounces: 1, lifetime: 1, shots: 1, enemies: 1, luck: 0, ownDamage: 1, score: 1 });
  });

  it('Chaos has more of everything', () => {
    const plain = new Run([], seeded(1));
    const wild = new Run([], seeded(1), false, { mode: 'chaos' });
    for (const run of [plain, wild]) run.step(DT, 0, 0);
    expect([plain.bullets.bullets.length, wild.bullets.bullets.length]).toEqual([1, chaos.shots]);
    expect(wild.player.luck).toBe(chaos.luck);
    expect(waveSize(4, chaos)).toBe(Math.round(waveSize(4) * chaos.enemies));
    expect([2, 4, 5, 6, 10].map((w) => bossFor(w, chaos) !== null)).toEqual([true, true, true, true, true]);
    const boss = wild.foes.spawnBoss('warden', 1, 1200, 400);
    boss.health = 1;
    wild.killAll();
    expect(wild.chests).toHaveLength(chaos.chests);
    expect(wild.score).toBe(wild.kills * SCORE.perKill * chaos.score);
  });

  it('a run is normal unless Chaos was chosen', () => {
    expect(new Run(OBSTACLES).mode).toBe('normal');
    expect(new Run(OBSTACLES, seeded(1), true, { mode: 'chaos' }).result().mode).toBe('chaos');
  });

  it('keeps separate bests', () => {
    const store = memory();
    const result = (mode: 'normal' | 'chaos', score: number) => ({ ...new Run(OBSTACLES, seeded(1), false, { mode }).result(), score });
    expect(saveIfBest(result('chaos', 900), store)).toBe(true);
    expect(loadBest(store)).toBeNull();
    expect(saveIfBest(result('normal', 100), store)).toBe(true);
    expect([loadBest(store)?.score, loadBest(store, 'chaos')?.score]).toEqual([100, 900]);
  });

  it('still loads a best run saved before bank shots existed', () => {
    const store = memory();
    const { bankKills: _a, ownDamage: _b, bestCombo: _c, mode: _d, ...old } = new Run(OBSTACLES).result();
    store.setItem('ricochet-survivors.best', JSON.stringify({ ...old, score: 700, wave: 4 }));
    expect(loadBest(store)).toMatchObject({ score: 700, wave: 4, bankKills: 0, ownDamage: 0, mode: 'normal' });
  });
});

describe('tutorial', () => {
  const start = (seed = 1) => {
    const run = new Run(OBSTACLES, seeded(seed), true, { practice: true });
    return { run, tutorial: new Tutorial(run, seeded(seed)) };
  };

  it.each([0, 1, 2, 3, 4, 5, 6, 7])('cannot kill anyone: standing still for 20 s, aim %i of 8', (i) => {
    const { run, tutorial } = start();
    run.player.aim = (i / 8) * Math.PI * 2;
    // The last lesson adds zombies, so check that one too.
    if (i % 2) tutorial.lesson = 'bank';
    for (let t = 0; t < 20; t += DT) {
      run.step(DT, 0, 0);
      tutorial.update(run.events, DT);
      run.events.length = 0;
      expect(run.player.health).toBeGreaterThanOrEqual(run.player.maxHealth * TUTORIAL.minHealth);
    }
    expect([run.over, run.waves.wave, run.level]).toEqual([false, 0, 1]);
  });

  it.each([1, 2, 3, 4, 5])('can be finished by simple play (seed %i)', (seed) => {
    const { run, tutorial } = start(seed);
    const { target } = tutorial;
    let time = 0;
    for (; time < 60 && !tutorial.finished; time += DT) {
      const { player } = run;
      // Shoots the bell while shuffling left and right.
      player.aim = Math.atan2(target.y + target.h / 2 - player.y, target.x + target.w / 2 - player.x);
      const side = Math.sin(time * 2.2) > 0 ? 1 : -1;
      run.step(DT, side, 0);
      tutorial.update(run.events, DT);
      run.events.length = 0;
    }
    expect(tutorial.finished).toBe(true);
    expect(time).toBeLessThan(45);
    // Long enough to read all three lessons.
    expect(time).toBeGreaterThan(TUTORIAL.minTime * 3);
  });

  it('counts only bounces off the bell in the first lesson', () => {
    const { run, tutorial } = start();
    const { x, y, w } = tutorial.target;
    tutorial.update([{ type: 'bounce', x: 0, y: 500, nx: 1, ny: 0 }], DT);
    expect(tutorial.count).toBe(0);
    tutorial.update([{ type: 'bounce', x: x + w / 2, y, nx: 0, ny: -1 }], DT);
    expect(tutorial.count).toBe(1);
    expect(run.weapon).toBe(PISTOL);
  });

  it('is offered once, and never to someone who already has a best run', () => {
    const store = memory();
    expect(tutorialDone(store)).toBe(false);
    markTutorialDone(store);
    expect(tutorialDone(store)).toBe(true);
    const veteran = memory();
    veteran.setItem('ricochet-survivors.best', JSON.stringify({ score: 500 }));
    expect(tutorialDone(veteran)).toBe(true);
  });
});
