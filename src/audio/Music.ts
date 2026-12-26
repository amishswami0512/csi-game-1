import { MUSIC } from '../config/balance';
import type { Sfx } from './Sfx';
import type { Synth } from './Synth';

export type Mood = 'menu' | 'fight' | 'boss';

/** An original loop in D minor, eight bars long. Each bar is a root note and its triad, as MIDI numbers. */
const D = { root: 38, triad: [62, 65, 69] };
const BARS = [
  D, D, { root: 34, triad: [62, 65, 70] }, { root: 36, triad: [60, 64, 67] },
  D, { root: 41, triad: [60, 65, 69] }, { root: 34, triad: [62, 65, 70] }, { root: 33, triad: [61, 64, 69] },
] as const;

const STEPS = 16;
const KICK = [0, 6, 8, 14];
const BOSS_KICK = [0, 3, 6, 8, 11, 14];
const SNARE = [4, 12];
const BASS = [0, 3, 6, 10, 12];
const ARP = [0, 1, 2, 1, 2, 0, 1, 2] as const;
/** Lead notes for the second half of the loop: bar, step, MIDI number, length in steps. */
const LEAD = [
  [4, 0, 74, 4], [4, 6, 77, 2], [4, 8, 76, 4], [4, 14, 74, 2],
  [5, 0, 72, 6], [5, 8, 77, 6],
  [6, 0, 74, 4], [6, 6, 70, 2], [6, 8, 74, 4], [6, 12, 77, 4],
  [7, 0, 76, 8], [7, 10, 73, 6],
] as const;

const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Writes the music a moment ahead of the clock, and thickens it when a fight or boss is on. */
export class Music {
  mood: Mood = 'menu';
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
      const beat = 60 / (this.mood === 'boss' ? MUSIC.bossTempo : MUSIC.tempo) / 4;
      this.write(this.sfx.musicSynth(this.next), beat);
      this.next += beat;
      this.step = (this.step + 1) % (STEPS * BARS.length);
    }
  }

  private write(s: Synth, beat: number): void {
    const bar = Math.floor(this.step / STEPS);
    const i = this.step % STEPS;
    const { root, triad } = BARS[bar]!;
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
    for (const [atBar, at, note, length] of LEAD) {
      if (fight && atBar === bar && at === i) {
        s.tone(0, beat * length * 1.2, 'square', hz(note), hz(note), 0.045, 0.02);
        s.tone(0, beat * length * 1.2, 'sine', hz(note), hz(note), 0.12, 0.02);
      }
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
