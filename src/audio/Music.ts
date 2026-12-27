import { ARENA_ORDER, MUSIC, type ArenaId } from '../config/balance';
import type { Sfx } from './Sfx';
import type { Synth } from './Synth';

export type Mood = 'menu' | 'fight' | 'boss';

interface Bar {
  readonly root: number;
  readonly triad: readonly [number, number, number];
}

/** Eight bars. Each is a root note and its triad, as MIDI numbers. */
interface Tune {
  readonly bars: readonly Bar[];
  /** Lead notes for the second half of the loop: bar, step, MIDI number, length in steps. */
  readonly lead: readonly (readonly [number, number, number, number])[];
  readonly wave: OscillatorType;
  readonly tempo: number;
  /** Jingling on the beat. */
  readonly sleigh?: boolean;
}

const bar = (root: number, ...triad: [number, number, number]): Bar => ({ root, triad });
const D = bar(38, 62, 65, 69);
const C = bar(36, 60, 64, 67);

/** One original tune per arena. */
const TUNES: Record<ArenaId, Tune> = {
  yard: {
    bars: [D, D, bar(34, 62, 65, 70), C, D, bar(41, 60, 65, 69), bar(34, 62, 65, 70), bar(33, 61, 64, 69)],
    lead: [
      [4, 0, 74, 4], [4, 6, 77, 2], [4, 8, 76, 4], [4, 14, 74, 2],
      [5, 0, 72, 6], [5, 8, 77, 6],
      [6, 0, 74, 4], [6, 6, 70, 2], [6, 8, 74, 4], [6, 12, 77, 4],
      [7, 0, 76, 8], [7, 10, 73, 6],
    ],
    wave: 'square', tempo: 1,
  },
  // A lurching sea dance in the Dorian mode, in threes against the beat.
  ship: {
    bars: [D, C, D, C, D, bar(41, 60, 65, 69), C, D],
    lead: [
      [2, 0, 69, 3], [2, 3, 71, 3], [2, 6, 72, 2], [2, 8, 74, 7],
      [4, 0, 74, 3], [4, 3, 76, 3], [4, 6, 77, 2], [4, 8, 79, 3], [4, 11, 77, 3], [4, 14, 76, 2],
      [5, 0, 77, 3], [5, 3, 81, 3], [5, 6, 77, 2], [5, 8, 81, 7],
      [6, 0, 79, 3], [6, 3, 76, 3], [6, 6, 72, 2], [6, 8, 76, 3], [6, 11, 72, 3], [6, 14, 76, 2],
      [7, 0, 74, 3], [7, 3, 72, 3], [7, 6, 69, 2], [7, 8, 74, 7],
    ],
    wave: 'sawtooth', tempo: 1.05,
  },
  // Bright and frosty, in D major.
  snow: {
    bars: [
      bar(38, 62, 66, 69), bar(35, 62, 66, 71), bar(43, 62, 67, 71), bar(33, 61, 64, 69),
      bar(38, 62, 66, 69), bar(40, 64, 67, 71), bar(33, 61, 64, 69), bar(38, 62, 66, 69),
    ],
    lead: [
      [4, 0, 78, 4], [4, 4, 81, 2], [4, 6, 78, 2], [4, 8, 76, 4], [4, 12, 74, 4],
      [5, 0, 79, 4], [5, 4, 83, 2], [5, 6, 79, 2], [5, 8, 76, 6],
      [6, 0, 81, 4], [6, 6, 79, 2], [6, 8, 76, 4], [6, 12, 73, 4],
      [7, 0, 74, 8], [7, 10, 69, 2], [7, 12, 74, 4],
    ],
    wave: 'triangle', tempo: 0.96, sleigh: true,
  },
};

const STEPS = 16;
const KICK = [0, 6, 8, 14];
const BOSS_KICK = [0, 3, 6, 8, 11, 14];
const SNARE = [4, 12];
const BASS = [0, 3, 6, 10, 12];
const ARP = [0, 1, 2, 1, 2, 0, 1, 2] as const;
const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Writes the music a moment ahead of the clock, and thickens it when a fight or boss is on. */
export class Music {
  mood: Mood = 'menu';
  arena: ArenaId = ARENA_ORDER[0]!;
  private step = 0;
  private next = 0;

  constructor(private readonly sfx: Sfx) {}

  /** Call every frame. */
  update(): void {
    const now = this.sfx.time;
    if (now === null) return;
    // After a pause or a hidden tab, carry on from here instead of catching up.
    if (this.next < now) this.next = now + 0.05;
    while (this.next < now + MUSIC.lookahead) {
      const beat = 60 / (this.mood === 'boss' ? MUSIC.bossTempo : MUSIC.tempo) / 4 / TUNES[this.arena].tempo;
      this.write(this.sfx.musicSynth(this.next), beat);
      this.next += beat;
      this.step = (this.step + 1) % (STEPS * TUNES[this.arena].bars.length);
    }
  }

  private write(s: Synth, beat: number): void {
    const bar = Math.floor(this.step / STEPS);
    const i = this.step % STEPS;
    const { bars, lead, wave, sleigh } = TUNES[this.arena];
    const { root, triad } = bars[bar]!;
    const fight = this.mood !== 'menu';
    const boss = this.mood === 'boss';

    if (i === 0) {
      for (const note of triad) s.tone(0, beat * 17, 'triangle', hz(note - 12), hz(note - 12), 0.1, 0.5);
      s.tone(0, beat * 17, 'sine', hz(root), hz(root), 0.2, 0.3);
    }
    if (i % 2 === 0) {
      const note = triad[ARP[i / 2]!]! + (bar % 2 ? 12 : 0);
      s.tone(0, beat * (fight ? 1.8 : 5), 'triangle', hz(note), hz(note), 0.1);
    }
    for (const [atBar, at, note, length] of lead) {
      if (fight && atBar === bar && at === i) {
        s.tone(0, beat * length * 1.2, wave, hz(note), hz(note), 0.045, 0.02);
        s.tone(0, beat * length * 1.2, 'sine', hz(note), hz(note), 0.12, 0.02);
      }
    }
    if (sleigh && i % 4 === 0) {
      s.hiss(0, 0.09, 'highpass', 6800, 8200, 2.5, i % 8 === 0 ? 0.16 : 0.1);
      s.tone(0, beat * 5, 'sine', hz(triad[(i / 4) % 3]! + 24), hz(triad[(i / 4) % 3]! + 24), 0.05);
    }
    if (!fight) return;

    if ((boss ? BOSS_KICK : KICK).includes(i)) {
      s.tone(0, 0.16, 'sine', 150, 42, 0.75);
      s.hiss(0, 0.012, 'highpass', 2500, 2000, 0.7, 0.15);
    }
    if (SNARE.includes(i)) {
      s.hiss(0, 0.14, 'bandpass', 2100, 1500, 0.7, 0.32);
      s.tone(0, 0.09, 'triangle', 230, 150, 0.25);
    }
    if (boss || i % 2 === 0) s.hiss(0, i % 4 === 2 ? 0.07 : 0.03, 'highpass', 8000, 7500, 0.7, 0.09);
    if (boss ? i % 2 === 0 : BASS.includes(i)) {
      const note = root + (i === 10 || i === 14 ? 12 : 0);
      s.tone(0, beat * 1.8, 'triangle', hz(note), hz(note), 0.5);
      s.tone(0, beat * 1.2, 'sawtooth', hz(note), hz(note), boss ? 0.13 : 0.07);
    }
  }
}
