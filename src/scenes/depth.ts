/** Draw order, back to front. Walls sit above the player so a gun barrel never overlaps them. */
export const DEPTH = { floor: 0, bullets: 10, player: 20, walls: 30, effects: 40, cursor: 50 } as const;
