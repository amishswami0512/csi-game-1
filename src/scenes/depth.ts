/** Draw order, back to front. Walls sit above the player so a gun barrel never overlaps them. */
export const DEPTH = { floor: 0, bullets: 10, gems: 5, enemies: 15, player: 20, enemyShots: 25, walls: 30, effects: 40, cursor: 50 } as const;
