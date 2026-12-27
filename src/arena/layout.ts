import { ARENA, ARENA_ORDER, PROPS, TRAVEL, type ArenaId, type PropKind } from '../config/balance';
import type { Rect } from '../core/geometry';

/** Something solid in an arena. The rect is what bullets hit; `angle` only turns the drawing. */
export interface Prop extends Rect {
  readonly kind: PropKind;
  readonly angle: number;
}

/** Kind, centre point, and whether it is turned upright. */
type Place = readonly [kind: PropKind, x: number, y: number, upright?: boolean];

function prop([kind, cx, cy, upright = false]: Place, flipped = false): Prop {
  const { w, h, round } = PROPS[kind];
  const [pw, ph] = upright ? [h, w] : [w, h];
  const [x, y] = flipped ? [ARENA.width - cx, ARENA.height - cy] : [cx, cy];
  return { kind, x: x - pw / 2, y: y - ph / 2, w: pw, h: ph, round, angle: (upright ? 90 : 0) + (flipped ? 180 : 0) };
}

/** `half` is one half of the arena. The other half is the same, turned 180 degrees around the centrepiece. */
const layout = (centre: PropKind, half: readonly Place[]): readonly Prop[] => [
  ...half.map((p) => prop(p)),
  prop([centre, ARENA.width / 2, ARENA.height / 2]),
  ...half.map((p) => prop(p, true)),
];

export const ARENAS: Record<ArenaId, readonly Prop[]> = {
  yard: layout('bell', [
    ['column', 190, 200], ['wall', 530, 240], ['column', 850, 185], ['wall', 1190, 235, true],
    ['column', 1540, 205], ['wall', 1880, 235], ['column', 2210, 200],
    ['wall', 350, 500, true], ['tomb', 690, 530], ['wall', 1030, 490],
    ['column', 1370, 525], ['wall', 1710, 490, true], ['tomb', 2050, 520],
    ['column', 180, 800], ['column', 520, 790], ['wall', 860, 805, true],
  ]),
  ship: layout('mainmast', [
    ['longboat', 235, 195], ['cannon', 590, 170], ['cargo', 880, 205], ['barrel', 1165, 260],
    ['cannon', 1435, 220], ['cargo', 1815, 260], ['barrel', 2175, 195],
    ['cargo', 255, 535, true], ['crate', 620, 500], ['barrel', 965, 440], ['longboat', 1305, 490, true],
    ['crate', 1545, 585], ['longboat', 1930, 435],
    ['cannon', 170, 780], ['mast', 525, 840], ['barrel', 930, 710],
  ]),
  snow: layout('tree', [
    ['igloo', 195, 285], ['pine', 535, 190], ['candy', 870, 155], ['snowman', 1135, 140],
    ['sleigh', 1575, 230], ['pine', 1860, 165], ['present', 2105, 170],
    ['candy', 405, 405, true], ['pine', 825, 575], ['ice', 1110, 510], ['igloo', 1515, 505],
    ['candy', 1730, 505, true], ['pine', 1995, 540],
    ['present', 260, 805], ['ice', 555, 725, true], ['candy', 860, 795],
  ]),
};

export const arenaFor = (wave: number): ArenaId =>
  ARENA_ORDER[Math.floor((Math.max(1, wave) - 1) / TRAVEL.wavesPerArena) % ARENA_ORDER.length]!;
