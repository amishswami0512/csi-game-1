import { VOICE } from '../config/balance';
import { LINES, type Cue } from './lore';

/** Decides when Kuro speaks: not too often, and never the same line twice in a row. */
export class Voice {
  private quietUntil = 0;
  private last = '';

  constructor(private readonly random: () => number = Math.random) {}

  /** Returns a line, or null if he keeps it to himself. Big moments ignore the wait. */
  say(cue: Cue, now: number): string | null {
    const { gap, chance, always } = VOICE;
    if (!always.includes(cue)) {
      if (now < this.quietUntil || this.random() > (chance[cue] ?? 1)) return null;
    }
    const options = LINES[cue].filter((line) => line !== this.last);
    const pool = options.length > 0 ? options : LINES[cue];
    this.last = pool[Math.floor(this.random() * pool.length)]!;
    this.quietUntil = now + gap;
    return this.last;
  }
}
