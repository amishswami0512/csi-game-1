# Ricochet Survivors

Full spec: `ricochet-survivors-prompt.md`. It is kept up to date with later decisions.

**Status: all phases built, including chests, items, six bosses and lore. Left: the user deploys to Vercel (steps in README.md).**

## Commands
- `npm run dev`: play at http://localhost:5173
- `npm test`: unit tests plus soak test
- `npm run typecheck`, `npm run build`
- Debug controls: add `?debug=1` to the URL. Runs that use them never save a best score.

## Structure
- `src/config/balance.ts`: every tunable number. `theme.ts`: colours.
- `src/core/geometry.ts`: swept circle collision and push-out.
- `src/arena/`: `layout.ts` (obstacles of all three arenas), `propArt.ts` (drawings), `scenery.ts` (floors, animals), `ArenaView.ts`.
- `src/bullets/`: `BulletSystem.ts` (all bullet rules), `BulletView.ts`.
- `src/cards/`: `rarity.ts` (three odds tables, Luck, locks), `cards.ts` (rolling and applying). `src/xp/`: gems.
- `src/weapons/Gun.ts`: fire timing, bursts, spin-up, spread. `src/player/`, `src/combat/damage.ts`.
- `src/run/`: `Run.ts` (one whole run, no Phaser, emits `RunEvent`s), `results.ts` (score, best run), `settings.ts`.
- `src/enemies/`: `EnemySystem.ts` (movement, contact, shots), `FlowField.ts` (pathing), `EnemyView.ts`.
- `src/waves/WaveSystem.ts`: wave timing, enemy choice, spawn spots.
- `src/ui/`: DOM overlay (`Hud.ts`, `Screen.ts` base, `menus.ts`, `DebugPanel.ts`, `LevelUp.ts`, `GameOver.ts`, `ui.css`).
- `src/abilities/Observation.ts`: dodge charges and cooldown. `src/boss/BossBrain.ts`: every boss attack.
- `src/items/`: `items.ts` (items, inventory, chest roll), `ChestView.ts`. `src/lore/`: `lore.ts` (all story text), `Voice.ts`.
- `src/enemies/art.ts`: enemy and boss drawings, also used by `src/ui/Codex.ts`.
- `src/audio/`: `sounds.ts` (one recipe per sound), `Synth.ts` (building blocks), `Sfx.ts` (engine, limits), `Music.ts`.
- `src/scenes/`: `GameScene.ts` (input, draws the run, plays its events), `Effects.ts`, `depth.ts` (draw order).

## Conventions
- Systems are pure TypeScript with no Phaser import, so they can be tested. `*View` classes draw.
- Frames are split into slices of at most 1/120 s. Systems push events; the scene plays the effects.
- Mint means the player's and safe. Coral means it can hurt the player. Use neither for anything else.
- Obstacles are rects with an optional corner radius (`round`), so circles and capsules work too. `tests/arena.test.ts` enforces spacing and lane width in every arena.
- `Run.travelling` pauses the run until `arrive()`. `Run.obstacles` is refilled in place, because every system shares it.
- Sizes of solid things live in `PROPS`. A drawing must never reach past them, and floor details must look flat.
- `Run.choice` (cards) and `Run.reward` (chest item) pause the run until `Run.pick(index)` or `Run.takeReward()`.
- Pink means an enemy attack or its warning. Every boss attack needs a warning and a way out.
- A new weapon needs a `ShotSound`, a sound recipe, an `AUDIO.sounds` entry and a `BARREL` size.

## Bullet rules (fixed, do not change)
1. Fresh bullets hurt enemies only.
2. First surface contact: reflect, halve damage, arm against the player too.
3. Second contact: vanish. No upgrade adds bounces.
4. Vanish 1 s after firing. No upgrade extends it.
5. Consumed on hitting an enemy or the player. Piercing, homing and pull work only before the bounce.
6. Bounced bullets change colour, trail and sound.
- Self-damage = weapon damage x 50% x (1 - Defense / (Defense + 50)), with no invulnerability frames.
- The player is Kuro the dog: two photo cutouts in `src/assets/` swapped by `src/player/kuro.ts`. The photos are the joke, so don't redraw him. `kuro.mp4` is a home video: git-ignored on purpose, never publish it.
- Shots start at the player's centre and sweep to the muzzle, so guns cannot shoot through walls.
