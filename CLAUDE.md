# Ricochet Survivors

Full spec: `ricochet-survivors-prompt.md`. Build one phase at a time, commit, then wait for the user.

**Current phase: 5 done (menus, audio, polish, debug mode). Next: phase 6 (production build, Vercel, README).**

## Commands
- `npm run dev`: play at http://localhost:5173
- `npm test`: unit tests plus soak test
- `npm run typecheck`, `npm run build`
- Debug controls: add `?debug=1` to the URL. Runs that use them never save a best score.

## Structure
- `src/config/balance.ts`: every tunable number. `theme.ts`: colours.
- `src/core/geometry.ts`: swept circle collision and push-out.
- `src/arena/`: `layout.ts` (obstacle rects), `ArenaView.ts` (drawing).
- `src/bullets/`: `BulletSystem.ts` (all bullet rules), `BulletView.ts`.
- `src/cards/`: `rarity.ts` (odds, Luck, locks), `cards.ts` (rolling and applying). `src/xp/`: gems.
- `src/weapons/Gun.ts`: fire timing, bursts, spin-up, spread. `src/player/`, `src/combat/damage.ts`.
- `src/run/`: `Run.ts` (one whole run, no Phaser, emits `RunEvent`s), `results.ts` (score, best run), `settings.ts`.
- `src/enemies/`: `EnemySystem.ts` (movement, contact, shots), `FlowField.ts` (pathing), `EnemyView.ts`.
- `src/waves/WaveSystem.ts`: wave timing, enemy choice, spawn spots.
- `src/ui/`: DOM overlay (`Hud.ts`, `Screen.ts` base, `menus.ts`, `DebugPanel.ts`, `LevelUp.ts`, `GameOver.ts`, `ui.css`).
- `src/abilities/Observation.ts`: dodge charges and cooldown. `src/boss/BossBrain.ts`: boss attacks.
- `src/audio/`: `sounds.ts` (one recipe per sound), `Synth.ts` (building blocks), `Sfx.ts` (engine, limits), `Music.ts`.
- `src/scenes/`: `GameScene.ts` (input, draws the run, plays its events), `Effects.ts`, `depth.ts` (draw order).

## Conventions
- Systems are pure TypeScript with no Phaser import, so they can be tested. `*View` classes draw.
- Frames are split into slices of at most 1/120 s. Systems push events; the scene plays the effects.
- Mint means the player's and safe. Coral means it can hurt the player. Use neither for anything else.
- Obstacles are axis-aligned rects. `tests/arena.test.ts` enforces spacing and lane width.
- `Run.choice` holds the offered cards. The run is paused until `Run.pick(index)`.

## Bullet rules (fixed, do not change)
1. Fresh bullets hurt enemies only.
2. First surface contact: reflect, halve damage, arm against the player too.
3. Second contact: vanish. No upgrade adds bounces.
4. Vanish 1 s after firing. No upgrade extends it.
5. Consumed on hitting an enemy or the player (Sniper pierces enemies before its bounce).
6. Bounced bullets change colour, trail and sound.
- Self-damage = weapon damage x 50% x (1 - Defense / (Defense + 50)), with no invulnerability frames.
- Shots start at the player's centre and sweep to the muzzle, so guns cannot shoot through walls.
