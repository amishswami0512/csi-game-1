import type { AUDIO } from '../config/balance';
import type { Synth } from './Synth';

export type SoundName = keyof typeof AUDIO.sounds;

/** Plays one sound at pitch p and returns its length in seconds. */
type Recipe = (s: Synth, p: number) => number;

const notes = (s: Synth, freqs: readonly number[], gap: number, length: number, type: OscillatorType, level: number): void =>
  freqs.forEach((f, i) => s.tone(i * gap, length, type, f, f, level));

/**
 * Gunshots share a structure: a click for the attack, a noise body for the
 * crack, a falling tone for weight, and a dull tail for the room.
 */
export const RECIPES: Record<SoundName, Recipe> = {
  pistol(s, p) {
    s.hiss(0, 0.02, 'highpass', 4200 * p, 3000, 0.7, 0.8);
    s.hiss(0, 0.1, 'bandpass', 1700 * p, 700, 0.8, 1);
    s.tone(0, 0.12, 'triangle', 340 * p, 70, 0.9);
    s.tone(0, 0.15, 'sine', 160 * p, 46, 0.9);
    s.hiss(0.02, 0.2, 'lowpass', 1200, 260, 0.5, 0.22);
    return 0.22;
  },
  revolver(s, p) {
    s.hiss(0, 0.025, 'highpass', 3400 * p, 2200, 0.7, 0.9);
    s.hiss(0, 0.17, 'bandpass', 1100 * p, 360, 0.7, 1);
    s.tone(0, 0.2, 'triangle', 260 * p, 42, 1);
    s.tone(0, 0.24, 'sine', 125 * p, 34, 1);
    s.hiss(0.03, 0.36, 'lowpass', 900, 160, 0.5, 0.35);
    s.tone(0.2, 0.03, 'square', 1900 * p, 1500, 0.06);
    return 0.4;
  },
  smg(s, p) {
    s.hiss(0, 0.014, 'highpass', 5200 * p, 4200, 0.7, 0.8);
    s.hiss(0, 0.06, 'bandpass', 2300 * p, 1100, 0.9, 1);
    s.tone(0, 0.07, 'triangle', 420 * p, 110, 0.8);
    return 0.08;
  },
  shotgun(s, p) {
    s.hiss(0, 0.03, 'highpass', 2800 * p, 1800, 0.6, 1);
    s.hiss(0, 0.24, 'lowpass', 2600 * p, 260, 0.6, 1.2);
    s.tone(0, 0.24, 'sine', 140 * p, 30, 1.2);
    s.tone(0, 0.1, 'sawtooth', 210 * p, 60, 0.3);
    s.hiss(0.05, 0.42, 'lowpass', 800, 120, 0.5, 0.4);
    // Pump: two short clacks.
    s.hiss(0.3, 0.05, 'bandpass', 1900, 1500, 2.5, 0.3);
    s.hiss(0.42, 0.05, 'bandpass', 2500, 2100, 2.5, 0.34);
    return 0.5;
  },
  burst(s, p) {
    s.hiss(0, 0.016, 'highpass', 4600 * p, 3600, 0.7, 0.8);
    s.hiss(0, 0.075, 'bandpass', 1900 * p, 900, 0.9, 1);
    s.tone(0, 0.09, 'triangle', 380 * p, 85, 0.9);
    s.tone(0, 0.1, 'sine', 170 * p, 55, 0.7);
    return 0.11;
  },
  rifle(s, p) {
    s.hiss(0, 0.018, 'highpass', 4000 * p, 3000, 0.7, 0.9);
    s.hiss(0, 0.1, 'bandpass', 1500 * p, 600, 0.8, 1.1);
    s.tone(0, 0.11, 'triangle', 300 * p, 60, 1);
    s.tone(0, 0.13, 'sine', 135 * p, 42, 1);
    s.hiss(0.02, 0.16, 'lowpass', 1000, 240, 0.5, 0.2);
    return 0.18;
  },
  sniper(s, p) {
    s.hiss(0, 0.03, 'highpass', 5200 * p, 2600, 0.6, 1.2);
    s.hiss(0, 0.2, 'bandpass', 1300 * p, 260, 0.6, 1.2);
    s.tone(0, 0.3, 'sine', 170 * p, 27, 1.3);
    s.tone(0, 0.12, 'sawtooth', 500 * p, 70, 0.3);
    s.hiss(0.04, 0.75, 'lowpass', 1500, 110, 0.4, 0.42);
    s.hiss(0.45, 0.05, 'bandpass', 2300, 1900, 3, 0.2);
    s.hiss(0.56, 0.05, 'bandpass', 1700, 1500, 3, 0.22);
    return 0.8;
  },
  plasma(s, p) {
    s.tone(0, 0.2, 'sawtooth', 920 * p, 130, 0.45);
    s.tone(0, 0.2, 'square', 460 * p, 90, 0.2);
    s.tone(0, 0.22, 'sine', 230 * p, 48, 1);
    s.hiss(0, 0.13, 'bandpass', 3200 * p, 700, 2, 0.5);
    s.tone(0.03, 0.22, 'sine', 1380 * p, 620, 0.16);
    return 0.26;
  },
  minigun(s, p) {
    s.hiss(0, 0.012, 'highpass', 4600 * p, 3800, 0.7, 0.8);
    s.hiss(0, 0.055, 'bandpass', 1500 * p, 800, 0.9, 1.1);
    s.tone(0, 0.06, 'triangle', 260 * p, 80, 1);
    s.tone(0, 0.03, 'square', 760 * p, 700, 0.1);
    return 0.07;
  },
  uzi(s, p) {
    s.hiss(0, 0.012, 'highpass', 6000 * p, 4800, 0.7, 0.8);
    s.hiss(0, 0.05, 'bandpass', 2900 * p, 1500, 1.1, 1);
    s.tone(0, 0.05, 'square', 520 * p, 160, 0.3);
    return 0.06;
  },
  hornet(s, p) {
    s.tone(0, 0.14, 'sawtooth', 310 * p, 420 * p, 0.35);
    s.tone(0, 0.14, 'sawtooth', 318 * p, 436 * p, 0.35);
    s.hiss(0, 0.05, 'bandpass', 2400 * p, 1600, 1.5, 0.7);
    return 0.15;
  },
  crossbow(s, p) {
    // A string twang and a wooden knock.
    s.tone(0, 0.3, 'triangle', 196 * p, 150, 0.9);
    s.tone(0, 0.16, 'sawtooth', 392 * p, 240, 0.25);
    s.hiss(0, 0.05, 'bandpass', 900 * p, 500, 2, 1);
    s.hiss(0.02, 0.18, 'bandpass', 3200 * p, 1200, 1.2, 0.35);
    return 0.32;
  },
  janus(s, p) {
    for (const [at, pitch] of [[0, 1], [0.025, 0.8]] as const) {
      s.hiss(at, 0.09, 'bandpass', 1700 * p * pitch, 700, 0.8, 0.8);
      s.tone(at, 0.12, 'triangle', 330 * p * pitch, 65, 0.8);
    }
    return 0.16;
  },
  comet(s, p) {
    s.tone(0, 0.45, 'sawtooth', 90 * p, 520 * p, 0.35, 0.05);
    s.hiss(0, 0.45, 'bandpass', 400 * p, 3200, 1.2, 0.8, 0.08);
    s.tone(0, 0.2, 'sine', 120 * p, 45, 1);
    return 0.46;
  },
  voidCannon(s, p) {
    s.tone(0, 0.6, 'sine', 95 * p, 24, 1.3);
    s.tone(0, 0.5, 'sawtooth', 58 * p, 40, 0.5, 0.03);
    s.hiss(0, 0.5, 'lowpass', 1600 * p, 90, 1.4, 0.8);
    s.tone(0.05, 0.5, 'sine', 660 * p, 110, 0.25, 0.05);
    return 0.62;
  },
  ricochet(s, p) {
    s.hiss(0, 0.018, 'highpass', 5200, 4600, 0.7, 0.6);
    s.tone(0, 0.045, 'square', 1500 * p, 900, 0.16);
    s.tone(0, 0.3, 'sine', 2350 * p, 1480 * p, 0.5);
    s.tone(0, 0.22, 'sine', 3710 * p, 2500 * p, 0.22);
    return 0.3;
  },
  fizzle(s, p) {
    s.hiss(0, 0.06, 'bandpass', 2600 * p, 1300, 1.4, 1);
    return 0.06;
  },
  enemyHit(s, p) {
    s.hiss(0, 0.05, 'bandpass', 1000 * p, 500, 1, 1);
    s.tone(0, 0.07, 'triangle', 420 * p, 170 * p, 0.7);
    return 0.07;
  },
  enemyDeath(s, p) {
    s.hiss(0, 0.17, 'lowpass', 2000 * p, 300, 0.8, 0.9);
    s.tone(0, 0.2, 'triangle', 520 * p, 60, 0.8);
    s.tone(0, 0.09, 'square', 260 * p, 90, 0.22);
    s.tone(0.05, 0.12, 'sine', 780 * p, 1170 * p, 0.2);
    return 0.2;
  },
  enemyShot(s, p) {
    s.tone(0, 0.2, 'sawtooth', 640 * p, 210 * p, 0.35);
    s.tone(0, 0.22, 'sine', 480 * p, 160 * p, 0.8);
    return 0.22;
  },
  hurt(s, p) {
    s.hiss(0, 0.1, 'lowpass', 1300 * p, 300, 0.9, 1);
    s.tone(0, 0.22, 'sine', 190 * p, 42, 1);
    s.tone(0, 0.16, 'sawtooth', 240 * p, 95, 0.32);
    return 0.22;
  },
  selfHurt(s, p) {
    // The usual thud, under a sour falling ring that says "that was your own bullet".
    s.hiss(0, 0.08, 'lowpass', 1600 * p, 400, 0.9, 1);
    s.tone(0, 0.22, 'sine', 210 * p, 45, 1);
    s.tone(0, 0.26, 'sine', 1980 * p, 740, 0.35);
    s.tone(0, 0.26, 'triangle', 2100 * p, 800, 0.2);
    return 0.28;
  },
  gem(s, p) {
    s.tone(0, 0.09, 'sine', 980 * p, 1470 * p, 0.8);
    s.tone(0, 0.06, 'triangle', 1960 * p, 2350 * p, 0.3);
    return 0.09;
  },
  levelUp(s) {
    notes(s, [523, 659, 784, 1047, 1319], 0.06, 0.42, 'triangle', 0.5);
    s.tone(0, 0.6, 'sine', 131, 262, 0.7);
    s.hiss(0, 0.5, 'highpass', 3000, 9000, 0.7, 0.12, 0.2);
    return 0.7;
  },
  card(s) {
    s.hiss(0, 0.05, 'highpass', 3000, 5000, 0.7, 0.5);
    s.tone(0, 0.12, 'square', 330, 495, 0.18);
    s.tone(0.05, 0.3, 'triangle', 660, 660, 0.7);
    s.tone(0.1, 0.3, 'triangle', 990, 990, 0.45);
    return 0.42;
  },
  observationOn(s) {
    s.tone(0, 0.7, 'sine', 90, 360, 0.8, 0.08);
    s.tone(0.05, 0.7, 'triangle', 720, 1080, 0.3, 0.1);
    s.tone(0.05, 0.7, 'triangle', 725, 1090, 0.3, 0.1);
    s.hiss(0, 0.5, 'bandpass', 400, 3600, 1.2, 0.5, 0.15);
    return 0.8;
  },
  dodge(s, p) {
    s.hiss(0, 0.16, 'bandpass', 900 * p, 4200 * p, 1.6, 0.9, 0.04);
    s.tone(0.02, 0.25, 'sine', 1240 * p, 1660 * p, 0.35);
    return 0.28;
  },
  observationOff(s) {
    s.tone(0, 0.4, 'triangle', 880, 220, 0.6);
    s.hiss(0, 0.3, 'bandpass', 2600, 400, 1.2, 0.4);
    return 0.4;
  },
  observationReady(s) {
    notes(s, [740, 1110], 0.09, 0.3, 'sine', 0.7);
    return 0.4;
  },
  bossIntro(s) {
    // Two low horns a tritone apart over a rumble.
    for (const [at, f] of [[0, 73], [0.55, 104]] as const) {
      s.tone(at, 1.1, 'sawtooth', f, f * 0.97, 0.5, 0.05);
      s.tone(at, 1.1, 'sawtooth', f * 1.01, f * 0.98, 0.5, 0.05);
      s.tone(at, 1.1, 'sine', f / 2, f / 2.1, 0.9, 0.03);
    }
    s.hiss(0, 1.6, 'lowpass', 200, 90, 0.7, 0.9, 0.3);
    return 1.7;
  },
  bossWarn(s) {
    notes(s, [311, 440], 0.12, 0.22, 'square', 0.25);
    s.tone(0, 0.4, 'sine', 80, 160, 0.8, 0.1);
    return 0.42;
  },
  bossCharge(s) {
    s.hiss(0, 0.6, 'lowpass', 300, 1800, 1, 1, 0.1);
    s.tone(0, 0.6, 'sawtooth', 60, 150, 0.6, 0.05);
    return 0.6;
  },
  bossRing(s) {
    s.tone(0, 0.35, 'sawtooth', 880, 110, 0.4);
    s.tone(0, 0.4, 'sine', 220, 40, 1);
    s.hiss(0, 0.2, 'bandpass', 3000, 600, 1, 0.6);
    return 0.42;
  },
  bossSummon(s) {
    for (const [i, f] of [196, 233, 277].entries()) s.tone(i * 0.08, 0.4, 'square', f, f * 1.5, 0.18, 0.05);
    s.hiss(0, 0.5, 'bandpass', 300, 1400, 2, 0.7, 0.2);
    return 0.6;
  },
  bossCrash(s) {
    s.hiss(0, 0.3, 'lowpass', 2400, 120, 0.8, 1.2);
    s.tone(0, 0.35, 'sine', 120, 28, 1.3);
    return 0.36;
  },
  bossDeath(s) {
    s.hiss(0, 0.04, 'highpass', 3000, 2000, 0.7, 1);
    s.hiss(0, 1.5, 'lowpass', 3600, 60, 0.6, 1.3);
    s.tone(0, 1.3, 'sine', 180, 22, 1.4);
    for (const [i, at] of [0.12, 0.26, 0.38, 0.55].entries()) {
      s.hiss(at, 0.22, 'bandpass', 1800 - i * 300, 300, 0.8, 0.7);
      s.tone(at, 0.22, 'triangle', 420 - i * 60, 50, 0.6);
    }
    for (const [i, f] of [294, 370, 440, 587, 740].entries()) s.tone(0.75 + i * 0.09, 0.8, 'triangle', f, f, 0.45);
    return 2;
  },
  bossShot(s, p) {
    s.tone(0, 0.12, 'triangle', 620 * p, 210, 0.6);
    s.hiss(0, 0.05, 'bandpass', 2200 * p, 900, 1.2, 0.5);
    return 0.13;
  },
  bossBlast(s) {
    s.hiss(0, 0.4, 'lowpass', 2800, 110, 0.8, 1.1);
    s.tone(0, 0.35, 'sine', 160, 34, 1.2);
    return 0.42;
  },
  bossVerdict(s) {
    // Two knocks of a gavel.
    for (const at of [0, 0.13]) {
      s.hiss(at, 0.06, 'bandpass', 1200, 500, 1.4, 1.2);
      s.tone(at, 0.18, 'triangle', 240, 70, 1);
    }
    s.tone(0.13, 0.4, 'sine', 90, 30, 1.2);
    return 0.55;
  },
  bossDig(s) {
    for (let i = 0; i < 4; i++) s.hiss(i * 0.12, 0.12, 'lowpass', 1100 - i * 150, 200, 1, 1.1);
    s.tone(0, 0.5, 'sine', 95, 32, 1, 0.04);
    return 0.55;
  },
  chestDrop(s) {
    s.tone(0, 0.2, 'sine', 130, 48, 1.1);
    s.hiss(0, 0.1, 'bandpass', 700, 350, 1.2, 0.9);
    s.tone(0.16, 0.12, 'sine', 110, 55, 0.6);
    notes(s, [660, 880], 0.1, 0.3, 'triangle', 0.35);
    return 0.45;
  },
  chestShake(s) {
    for (let i = 0; i < 6; i++) {
      const at = i * 0.14;
      s.hiss(at, 0.06, 'bandpass', 700 + i * 160, 500, 2, 0.8);
      s.tone(at, 0.07, 'triangle', 180 + i * 34, 120, 0.5);
    }
    return 0.86;
  },
  openCommon(s) {
    s.hiss(0, 0.08, 'bandpass', 900, 500, 1.2, 0.8);
    notes(s, [392, 523], 0.09, 0.35, 'triangle', 0.6);
    return 0.5;
  },
  openUncommon(s) {
    s.hiss(0, 0.08, 'bandpass', 900, 500, 1.2, 0.8);
    notes(s, [392, 523, 659], 0.08, 0.4, 'triangle', 0.6);
    return 0.6;
  },
  openRare(s) {
    s.hiss(0, 0.4, 'highpass', 2500, 7000, 0.7, 0.25, 0.1);
    notes(s, [440, 554, 659, 880], 0.08, 0.55, 'triangle', 0.6);
    notes(s, [880, 1109, 1319], 0.1, 0.5, 'sine', 0.3);
    return 0.85;
  },
  openEpic(s) {
    s.tone(0, 0.9, 'sine', 65, 131, 0.9, 0.05);
    s.hiss(0, 0.7, 'highpass', 2000, 8000, 0.7, 0.3, 0.2);
    notes(s, [349, 440, 523, 698, 880, 1047], 0.075, 0.7, 'triangle', 0.55);
    notes(s, [698, 1047, 1397], 0.14, 0.7, 'sine', 0.3);
    return 1.15;
  },
  openLegendary(s) {
    // A bell strike, then a rising run into a held chord.
    for (const [f, level] of [[294, 1], [588, 0.6], [882, 0.35], [1240, 0.25]] as const) s.tone(0, 1.8, 'sine', f, f * 0.998, level);
    s.tone(0, 1.2, 'sine', 73, 73, 1, 0.02);
    s.hiss(0, 1.2, 'highpass', 1500, 9500, 0.7, 0.35, 0.4);
    notes(s, [587, 740, 880, 1175, 1480, 1760], 0.08, 0.9, 'triangle', 0.4);
    for (const f of [587, 740, 880, 1175]) s.tone(0.55, 1.3, 'triangle', f, f, 0.3, 0.04);
    return 1.9;
  },
  // A cue ball clack, then a bright ring that climbs with the combo.
  bankShot(s, p) {
    s.hiss(0, 0.03, 'bandpass', 2600, 1800, 3, 0.9);
    s.tone(0, 0.05, 'triangle', 1400, 700, 0.8);
    s.tone(0.03, 0.35, 'sine', 880 * p, 880 * p, 0.6);
    s.tone(0.07, 0.4, 'sine', 1320 * p, 1320 * p, 0.45);
    return 0.48;
  },
  nearMiss(s, p) {
    s.hiss(0, 0.2, 'bandpass', 3400 * p, 900 * p, 2.2, 0.9, 0.05);
    s.tone(0.05, 0.12, 'sine', 1560 * p, 1960 * p, 0.3);
    return 0.22;
  },
  travel(s) {
    s.hiss(0, 1.3, 'bandpass', 250, 2400, 1.2, 0.9, 0.5);
    s.tone(0, 1.2, 'sine', 70, 180, 0.7, 0.3);
    notes(s, [440, 587, 659, 880], 0.16, 0.9, 'sine', 0.4);
    return 1.5;
  },
  crystal(s) {
    s.tone(0, 0.8, 'sine', 784, 784, 0.6);
    notes(s, [784, 988, 1175, 1568, 1976], 0.05, 0.5, 'sine', 0.5);
    return 0.85;
  },
  timeStop(s) {
    s.tone(0, 0.7, 'sawtooth', 440, 40, 0.35);
    s.tone(0, 0.8, 'sine', 220, 30, 1);
    s.hiss(0, 0.6, 'lowpass', 5000, 150, 1, 0.7);
    for (let i = 0; i < 3; i++) s.hiss(0.7 + i * 0.25, 0.03, 'bandpass', 2600, 2400, 5, 0.7);
    return 1.3;
  },
  toll(s) {
    for (const [f, level] of [[147, 1], [294, 0.7], [353, 0.4], [441, 0.3], [588, 0.2]] as const) s.tone(0, 1.7, 'sine', f, f * 0.997, level);
    s.hiss(0, 0.06, 'bandpass', 1800, 900, 1, 0.7);
    return 1.75;
  },
  revive(s) {
    s.tone(0, 0.14, 'sine', 70, 45, 1.2);
    s.tone(0.2, 0.16, 'sine', 75, 45, 1.2);
    notes(s, [330, 415, 494, 659], 0.1, 0.6, 'triangle', 0.5);
    return 0.95;
  },
  waveStart(s) {
    s.tone(0, 0.5, 'sawtooth', 98, 97, 0.35);
    s.tone(0, 0.5, 'triangle', 196, 195, 0.7);
    s.tone(0.18, 0.6, 'triangle', 294, 292, 0.8);
    return 0.78;
  },
  waveClear(s) {
    notes(s, [392, 494, 587, 784], 0.08, 0.4, 'triangle', 0.6);
    return 0.65;
  },
  gameOver(s) {
    s.hiss(0, 0.5, 'lowpass', 900, 80, 0.7, 0.9);
    s.tone(0, 0.9, 'sine', 160, 32, 1);
    for (const [i, f] of [330, 262, 196].entries()) s.tone(0.1 + i * 0.2, 0.55, 'triangle', f, f * 0.97, 0.55);
    return 1.1;
  },
  uiHover(s) {
    s.tone(0, 0.04, 'triangle', 880, 990, 0.8);
    return 0.05;
  },
  uiClick(s) {
    s.hiss(0, 0.02, 'highpass', 3500, 3000, 0.7, 0.5);
    s.tone(0, 0.09, 'triangle', 520, 780, 0.8);
    return 0.1;
  },
};
