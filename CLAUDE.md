# Ricochet Survivors

Full spec: `ricochet-survivors-prompt.md`. Build one phase at a time, commit, then wait for the user.

**Current phase: 1 done (movement, aim, auto-fire, arena, bullet rules). Next: phase 2 (health, self-damage, enemies, waves, game over).**

## Commands
- `npm run dev`: play at http://localhost:5173
- `npm test`: unit tests plus soak test
- `npm run typecheck`, `npm run build`

## Structure
- `src/config/balance.ts`: every tunable number. `theme.ts`: colours.
- `src/core/geometry.ts`: swept circle collision and push-out.
- `src/arena/`: `layout.ts` (obstacle rects), `ArenaView.ts` (drawing).
- `src/bullets/`: `BulletSystem.ts` (all bullet rules), `BulletView.ts`.
- `src/player/`, `src/weapons/AutoFire.ts`, `src/combat/damage.ts`.
- `src/audio/Sfx.ts`: code-generated sounds. List new ones in CREDITS.md.
- `src/scenes/`: `GameScene.ts` (wiring), `Effects.ts`, `depth.ts` (draw order).
- Later phases add `enemies/ waves/ cards/ abilities/ ui/`.

## Conventions
- Systems are pure TypeScript with no Phaser import, so they can be tested. `*View` classes draw.
- Frames are split into slices of at most 1/120 s. Systems push events; the scene plays the effects.
- Mint means the player's and safe. Coral means it can hurt the player. Use neither for anything else.
- Obstacles are axis-aligned rects. `tests/arena.test.ts` enforces spacing and lane width.

## Bullet rules (fixed, do not change)
1. Fresh bullets hurt enemies only.
2. First surface contact: reflect, halve damage, arm against the player too.
3. Second contact: vanish. No upgrade adds bounces.
4. Vanish 1 s after firing. No upgrade extends it.
5. Consumed on hitting an enemy or the player (Sniper pierces enemies before its bounce).
6. Bounced bullets change colour, trail and sound.
- Self-damage = weapon damage x 50% x (1 - Defense / (Defense + 50)), with no invulnerability frames.
- Shots start at the player's centre and sweep to the muzzle, so guns cannot shoot through walls.
