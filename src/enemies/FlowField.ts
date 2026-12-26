import { ENEMY_AI } from '../config/balance';
import { rectSurface, type Rect, type Vec } from '../core/geometry';

const STRAIGHT = 10;
const DIAGONAL = 14;
const NEIGHBOURS = [
  [1, 0, STRAIGHT], [-1, 0, STRAIGHT], [0, 1, STRAIGHT], [0, -1, STRAIGHT],
  [1, 1, DIAGONAL], [1, -1, DIAGONAL], [-1, 1, DIAGONAL], [-1, -1, DIAGONAL],
] as const;

/** Walking distance from every cell to the player, shared by all enemies. */
export class FlowField {
  private readonly cols: number;
  private readonly rows: number;
  /** Cost multiplier per cell. Zero means solid. */
  private readonly weight: Uint8Array;
  private readonly cost: Int32Array;
  private readonly buckets: number[][];
  private target = -1;

  constructor(
    rects: readonly Rect[], width: number, height: number,
    clearance: number = ENEMY_AI.wallClearance, private readonly cell: number = ENEMY_AI.pathCell,
  ) {
    this.cols = Math.ceil(width / cell);
    this.rows = Math.ceil(height / cell);
    this.weight = new Uint8Array(this.cols * this.rows);
    this.cost = new Int32Array(this.cols * this.rows);
    this.buckets = Array.from({ length: DIAGONAL * ENEMY_AI.wallCost + 1 }, () => []);
    for (let i = 0; i < this.weight.length; i++) {
      const { x, y } = this.centre(i);
      const gap = Math.min(x, y, width - x, height - y, ...rects.map((r) => rectSurface(x, y, r).dist));
      this.weight[i] = gap <= 0 ? 0 : gap < clearance ? ENEMY_AI.wallCost : 1;
    }
  }

  /** Recomputes distances, but only when the player has moved to another cell. */
  update(x: number, y: number): void {
    const target = this.index(x, y);
    if (target === this.target) return;
    this.target = target;
    this.cost.fill(-1);

    // Dijkstra with a ring of buckets: costs are small integers, so no heap is needed.
    const ring = this.buckets;
    ring[0]!.push(target);
    const best = new Map<number, number>([[target, 0]]);
    let waiting = 1;
    for (let d = 0; waiting > 0; d++) {
      const bucket = ring[d % ring.length]!;
      while (bucket.length > 0) {
        const i = bucket.pop()!;
        waiting--;
        if (this.cost[i] !== -1) continue;
        this.cost[i] = d;
        this.eachNeighbour(i, (n, step) => {
          const next = d + step * this.weight[n]!;
          if (this.cost[n] !== -1 || next >= (best.get(n) ?? Infinity)) return;
          best.set(n, next);
          ring[next % ring.length]!.push(n);
          waiting++;
        });
      }
    }
  }

  /** Centres of the next few cells on the way to the player, nearest first. */
  path(x: number, y: number, steps: number): Vec[] {
    const out: Vec[] = [];
    let i = this.index(x, y);
    while (out.length < steps && i !== this.target) {
      let next = i;
      let nextCost = this.cost[i] === -1 ? Infinity : this.cost[i]!;
      this.eachNeighbour(i, (n) => {
        const c = this.cost[n]!;
        if (c !== -1 && c < nextCost) {
          nextCost = c;
          next = n;
        }
      });
      if (next === i) break;
      i = next;
      out.push(this.centre(i));
    }
    return out;
  }

  private index(x: number, y: number): number {
    const col = Math.max(0, Math.min(this.cols - 1, Math.floor(x / this.cell)));
    const row = Math.max(0, Math.min(this.rows - 1, Math.floor(y / this.cell)));
    return row * this.cols + col;
  }

  private centre(i: number): Vec {
    return { x: ((i % this.cols) + 0.5) * this.cell, y: (Math.floor(i / this.cols) + 0.5) * this.cell };
  }

  private open(col: number, row: number): boolean {
    return col >= 0 && row >= 0 && col < this.cols && row < this.rows && this.weight[row * this.cols + col] !== 0;
  }

  private eachNeighbour(i: number, visit: (n: number, step: number) => void): void {
    const col = i % this.cols;
    const row = Math.floor(i / this.cols);
    for (const [dc, dr, step] of NEIGHBOURS) {
      if (!this.open(col + dc, row + dr)) continue;
      // Never cut across the corner of a wall.
      if (step === DIAGONAL && !(this.open(col + dc, row) && this.open(col, row + dr))) continue;
      visit((row + dr) * this.cols + col + dc, step);
    }
  }
}
