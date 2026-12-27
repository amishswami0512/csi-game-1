import type Phaser from 'phaser';
import shut from '../assets/kuro-shut.png';
import yawn from '../assets/kuro-yawn.png';
import { FEEL } from '../config/balance';

/** Two cutouts of the real Kuro. Same size and framing, so they swap in place. */
export const KURO = { shut, yawn } as const;
export type KuroFace = keyof typeof KURO;

export const kuroKey = (face: KuroFace): string => `kuro-${face}`;

export function loadKuro(scene: Phaser.Scene): void {
  for (const face of ['shut', 'yawn'] as const) scene.load.image(kuroKey(face), KURO[face]);
}

/** He yawns with each shot and shuts up before the next, however fast the gun. `gap` is the time between shots. */
export const kuroFace = (sinceShot: number, gap: number): KuroFace =>
  sinceShot < Math.min(FEEL.yawn, gap * 0.5) ? 'yawn' : 'shut';
