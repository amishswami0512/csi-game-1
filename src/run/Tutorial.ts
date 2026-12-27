import { ARENA, TUTORIAL } from '../config/balance';
import { ARENAS } from '../arena/layout';
import { rectSurface, type Rect } from '../core/geometry';
import { pickSpawn } from '../waves/WaveSystem';
import type { Run, RunEvent } from './Run';

export type Lesson = 'wall' | 'dodge' | 'bank' | 'done';

const ORDER: readonly Lesson[] = ['wall', 'dodge', 'bank', 'done'];

/** Three short lessons played in a practice run, where nothing can kill the player. */
export class Tutorial {
  lesson: Lesson = 'wall';
  /** How many times the player has done what this lesson asks. */
  count = 0;
  private shownFor = 0;
  /** The great bell, which the first lesson asks them to shoot. */
  readonly target: Rect = ARENAS.yard.reduce((a, b) => (toMiddle(a) < toMiddle(b) ? a : b));

  constructor(private readonly run: Run, private readonly random: () => number = Math.random) {
    run.bullets.nearMiss = TUTORIAL.nearMiss;
  }

  get goal(): number {
    return this.lesson === 'done' ? 0 : TUTORIAL.goals[this.lesson];
  }

  /** Lessons count from 1. */
  get number(): number {
    return ORDER.indexOf(this.lesson) + 1;
  }

  get finished(): boolean {
    return this.lesson === 'done';
  }

  /** Reads what just happened in the run, and moves on when a lesson is complete. */
  update(events: readonly RunEvent[], dt: number): void {
    this.shownFor += dt;
    for (const event of events) {
      if (this.count < this.goal && this.teaches(event)) this.count++;
    }
    if (!this.finished && this.count >= this.goal && this.shownFor >= TUTORIAL.minTime) {
      this.lesson = ORDER[ORDER.indexOf(this.lesson) + 1]!;
      this.count = 0;
      this.shownFor = 0;
    }
    const { foes, player } = this.run;
    while (this.lesson === 'bank' && this.count < this.goal && foes.enemies.length < TUTORIAL.ghosts) {
      const at = pickSpawn(player, 15, ARENAS.yard, this.random, TUTORIAL.spawnDistance);
      const ghost = foes.spawn('basic', 1, at.x, at.y);
      ghost.bankOnly = true;
      ghost.health = TUTORIAL.ghostHealth;
    }
  }

  private teaches(event: RunEvent): boolean {
    switch (this.lesson) {
      case 'wall':
        return event.type === 'bounce' && rectSurface(event.x, event.y, this.target).dist < 2;
      case 'dodge':
        return event.type === 'nearMiss';
      case 'bank':
        return event.type === 'bankShot';
      case 'done':
        return false;
    }
  }
}

const toMiddle = (r: Rect): number => Math.hypot(r.x + r.w / 2 - ARENA.width / 2, r.y + r.h / 2 - ARENA.height / 2);
