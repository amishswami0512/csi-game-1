import { ARENA } from '../config/balance';
import type { Rect } from '../core/geometry';

type Kind = 'pillar' | 'block' | 'hwall' | 'vwall';

const SIZE: Record<Kind, readonly [number, number]> = {
  pillar: [ARENA.pillar, ARENA.pillar],
  block: [ARENA.block, ARENA.block],
  hwall: [ARENA.wallLength, ARENA.wallThickness],
  vwall: [ARENA.wallThickness, ARENA.wallLength],
};

/** Half of the arena by centre point. The other half is this turned 180 degrees. */
const HALF: readonly (readonly [Kind, number, number])[] = [
  ['pillar', 190, 200], ['hwall', 530, 240], ['pillar', 850, 185], ['vwall', 1190, 235],
  ['pillar', 1540, 205], ['hwall', 1880, 235], ['pillar', 2210, 200],
  ['vwall', 350, 500], ['block', 690, 530], ['hwall', 1030, 490],
  ['pillar', 1370, 525], ['vwall', 1710, 490], ['block', 2050, 520],
  ['pillar', 180, 800], ['pillar', 520, 790], ['vwall', 860, 805],
];

const place = (kind: Kind, cx: number, cy: number): Rect => {
  const [w, h] = SIZE[kind];
  return { x: cx - w / 2, y: cy - h / 2, w, h };
};

export const OBSTACLES: readonly Rect[] = [
  ...HALF.map(([k, x, y]) => place(k, x, y)),
  place('block', ARENA.width / 2, ARENA.height / 2),
  ...HALF.map(([k, x, y]) => place(k, ARENA.width - x, ARENA.height - y)),
];
