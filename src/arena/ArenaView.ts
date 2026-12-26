import type Phaser from 'phaser';
import { ARENA } from '../config/balance';
import { COLOR } from '../config/theme';
import type { Rect } from '../core/geometry';
import { DEPTH } from '../scenes/depth';

const TILE = 100;
const SHADOW = 12;
const INSET = 7;

/** Draws the static arena. Each wall top matches its collision rect exactly. */
export function drawArena(scene: Phaser.Scene, obstacles: readonly Rect[]): void {
  const { width: w, height: h, boundaryThickness: edge } = ARENA;

  const floor = scene.add.graphics().setDepth(DEPTH.floor);
  floor.fillStyle(COLOR.floor).fillRect(0, 0, w, h);
  floor.fillStyle(COLOR.floorTile);
  for (let row = 0; row < h / TILE; row++) {
    for (let col = row % 2; col < w / TILE; col += 2) floor.fillRect(col * TILE, row * TILE, TILE, TILE);
  }
  floor.fillStyle(COLOR.shadow).fillRect(0, 0, w, SHADOW).fillRect(0, 0, SHADOW, h);
  for (const r of obstacles) floor.fillRect(r.x + SHADOW, r.y + SHADOW, r.w, r.h);

  const walls = scene.add.graphics().setDepth(DEPTH.walls);
  walls.fillStyle(COLOR.wallTop);
  walls.fillRect(-edge, -edge, w + edge * 2, edge).fillRect(-edge, h, w + edge * 2, edge);
  walls.fillRect(-edge, 0, edge, h).fillRect(w, 0, edge, h);
  walls.lineStyle(3, COLOR.wallEdge).strokeRect(-1.5, -1.5, w + 3, h + 3);
  for (const r of obstacles) {
    walls.fillStyle(COLOR.wallEdge).fillRect(r.x, r.y, r.w, r.h);
    walls.fillStyle(COLOR.wallTop).fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
    walls.fillStyle(COLOR.wallInset).fillRoundedRect(r.x + INSET, r.y + INSET, r.w - INSET * 2, r.h - INSET * 2, 5);
  }
}
