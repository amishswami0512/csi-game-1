# Build "Ricochet Survivors"

Build a polished 2D top-down endless wave survival shooter that runs in the browser from a shareable URL. It is inspired by Vampire Survivors, with one twist: **the player's own ricocheting bullets can hurt them.** This is my Game Dev submission for a college club, so the ricochet mechanic must be obvious, fair and fun within the first minute. I have about a week.

## How to work
- Stack: Phaser 3, TypeScript (strict), Vite. No backend.
- Build one phase at a time (see Build order). After each phase, run it, fix errors, commit, tell me how to test it, and wait for me.
- Put every number in `src/config/balance.ts`. Keep systems modular (bullets, weapons, enemies, waves, cards, abilities, UI, audio).
- Rules marked **[default]** are starting choices I may tune. Everything else is fixed; ask before changing it.
- If something important is unclear or two rules conflict, ask me.

## Use tokens efficiently
- Read only the files a task needs, and don't re-read unchanged ones. Edit in place instead of rewriting files.
- Keep command output short (quiet flags, only failing tests). Never print `node_modules`, lockfiles or build output.
- Keep reports to a few lines: what changed, how to test. Don't paste code into chat.
- No extra features, refactors or docs beyond this file. No subagents unless I ask.
- In phase 1, create a CLAUDE.md under 60 lines (structure, commands, bullet rules, current phase) and keep it current, so a fresh session can continue from it plus this file.
- Generate sounds and art in code first. Don't search for or download assets; I'll swap in files later if needed.

## Controls
WASD move, mouse aim, R Observation, Esc pause. Firing is automatic and constant towards the cursor. There is no way to stop firing.

## Bullet rules (most important)
1. A fresh bullet damages enemies only. It cannot hurt the player.
2. On its first contact with a wall, pillar or boundary it reflects, loses 50% of its damage, and can now hurt both enemies and the player.
3. On its second contact it vanishes. Upgrades never add bounces.
4. Every player bullet vanishes 1 second after firing, bounced or not. Upgrades never extend this.
5. A bullet is consumed when it hits an enemy or the player. **[default]** Exceptions, only before the bounce: Sniper and Void Cannon pierce every enemy, Plasma Rifle and Crossbow pierce one. Homing and pull also end at the bounce.
6. Bounced bullets change colour and get a distinct trail and sound.
7. Collision must be reliable: no tunnelling through walls, no sticking inside them, correct behaviour at corners. Use swept collision or sub-steps.

Self-damage = weapon damage × 50% × (1 − Defense / (Defense + 50)). Own-bullet hits give no invulnerability frames. **[default]**

## Bank shots and near misses **[default numbers]**
Ricochets are a risk worth taking:
- A bank shot is any hit on an enemy by a bounced bullet, not only a kill: +5 score times the combo (up to ×10). The combo shows on the HUD and ends after 4 s without another bank shot. If the hit kills, the enemy also gives 50% more XP.
- A near miss is the player's own bounced bullet approaching and passing within 14 px. It gives +5 score and keeps a combo alive. It counts at the moment the bullet passes, once per bullet, never for one that hit or was dodged by Observation. At most one every 0.5 s and 10 per wave, so it cannot be farmed.
- Both have their own sound and gold text. Gold means a ricochet reward.
- Ricochet items: Close Shave, Cue Chalk, Crooked Ruler and Rally Bell. None makes the player's own bullets hurt them more.

## Tutorial
First-time players get a short practice run before their first game: bounce bullets off the great bell, let a coral bullet just miss, hit a ghost that fresh bullets pass through. It can be skipped, completion is remembered, and the menu can replay it. Nothing in it can kill the player.

## Chaos mode **[default numbers, in `MODES`]**
Optional, chosen from the menu, with its own best score. More of everything, and much easier to score in:

| | Normal | Chaos |
|---|---|---|
| Bounces | 1 | 6 |
| Bullet lifetime | 1 s | 2.5 s |
| Shots fired, by the player and by ranged zombies | 1 | 3, fanned out |
| Zombies per wave | 8 + 4w | 2.5 times as many |
| Live enemy cap | 150 | 250 |
| Mini-boss / major boss every | 3 / 10 waves | 2 / 5 waves |
| Chests per boss | 1 | 2 |
| Luck | 0 | 15, and +1 per level |
| Observation charges | 5 | 10 |
| Damage from own bullets | 100% | 35% |
| Combo time | 4 s | 6 s |
| Points | ×1 | ×2 |

Damage halves at the first bounce only, in both modes. The bullet rules above always apply to normal mode, which is the default.

## Player
100 health and 0 Defense at start. Speed 220 px/s. **[default speed]**
Each level automatically gives +5 max health (and heals 5) and +2 Defense. **[default amounts]**
Defense reduces all damage using the formula above.
Clearing a wave restores 20% of missing health. **[default]**

## Weapons
The player holds one weapon. Choosing a weapon card replaces it. All weapons have unlimited ammo, no reload, and obey the bullet rules. **[default stats]**

| Weapon | Rarity | Damage | Shots/s | Speed px/s | Notes |
|---|---|---|---|---|---|
| Pistol (start) | Common | 20 | 3 | 600 | Baseline |
| Revolver | Common | 35 | 1.8 | 700 | Heavy, accurate |
| SMG | Common | 9 | 8 | 600 | Slight spread |
| Uzi | Uncommon | 8 | 12 | 620 | Sprays wildly |
| Hornet | Uncommon | 14 | 5 | 480 | Steers towards enemies until it bounces |
| Shotgun | Uncommon | 12 × 6 pellets | 1.2 | 550 | Wide cone |
| Burst Rifle | Uncommon | 18 × 3 burst | 1.8 bursts | 700 | Tight burst |
| Assault Rifle | Rare | 22 | 6 | 750 | All-rounder |
| Sniper | Rare | 90 | 0.9 | 1100 | Pierces enemies before bouncing |
| Crossbow | Rare | 72 | 1.3 | 900 | Pierces one enemy, knocks back |
| Janus | Rare | 24 × 2 | 3.2 | 680 | Double-barrelled: two shots side by side, both forwards |
| Plasma Rifle | Epic | 120 | 4 | 650 | Large bullets, pierces one enemy. Clearly stronger than every Rare and lower gun |
| Comet Sling | Epic | 210 | 2.1 | 260, speeding up to 1500 | Knocks back |
| Minigun | Legendary | 80 | 16 | 750 | Spins up, wide spread |
| Void Cannon | Legendary | 600 | 1.9 | 460 | Drags enemies in, pierces all |

Legendaries stay stronger overall than the Plasma Rifle.

No flamethrower, railgun or chain lightning.

## Rarity, Luck and level locks
Base odds in percent:

| Roll | Common | Uncommon | Rare | Epic | Legendary | Legendary cap |
|---|---|---|---|---|---|---|
| Weapon cards | 70.5 | 15 | 8.5 | 4.5 | 1.5 | 4 |
| Mini-boss chests | 67.5 | 15 | 8.5 | 6.25 | 2.75 | 8 |
| Major boss chests | 47.5 | 20 | 13.5 | 11.25 | 7.75 | 15 |

Luck modifies all three, with diminishing returns **[default formula]**:
- s = Luck / (Luck + 10)
- weight = base × (1 + k × s), with k = 0, 0.5, 1, 1.5, 2 from Common to Legendary
- Normalise to 100%. Cap Legendary as shown and give any excess to Common.

Level locks, for weapons only: Common and Uncommon from level 1, Rare from level 8, Epic from level 15, Legendary from level 25. Roll first. If the rolled rarity is locked, give a weapon from the highest unlocked rarity instead.

## Level-up cards
Enemies drop XP gems that are pulled in when the player is close. When a wave ends, all XP on the map flies to the player. Several level-ups are handled one at a time. On level-up, pause and show exactly three cards; the player picks exactly one.
- Card 1: always a random weapon (rarity as above). Show its stats against the current weapon.
- Cards 2 and 3: always attributes, rolled independently, each with a 1-in-6 chance of each attribute. Duplicates are allowed. Reroll a capped attribute.

Rare, Epic and Legendary cards each look clearly different, with Legendary the most colourful and animated. Text stays readable.

XP needed for the next level = (20 + 10 × (level − 1)) ÷ 3, rounded. **[default]**

| Attribute | Effect per pick **[default]** | Cap **[default]** |
|---|---|---|
| Max Health | +20 and heal 20 | none |
| Defense | +10 | none (formula never reaches immunity) |
| Luck | +1 | none (diminishing) |
| Dexterity | +8% fire rate | +80% |
| Movement Speed | +6% | +48% |
| Observation | 50/50: +1 dodge charge, or −0.5 s cooldown | 10 charges, 2 s cooldown |

## Observation
Available from the start. Inspired by Observation Haki and the dodge in Blox Fruits.
- Press R to activate with 5 charges.
- While active it automatically dodges bullets that would hit the player: their own bounced bullets and enemy bullets. It does not dodge melee or contact damage.
- Each dodge uses one charge. It stays active until all charges are used; there is no timer.
- Then a 5 s cooldown, after which charges refill and R can be pressed again.
- Show a clear aura, a dodge afterimage and sound, remaining charges and cooldown.
- Add one subtle, original One Piece nod. No copyrighted art, names or audio.

## Waves and enemies **[default numbers]**
Wave w spawns 8 + 4w enemies over about 20 s, never right next to the player. It ends when all are dead. Per wave: health +12%, damage +6%, speed +2% (speed capped at +30%), all linear.

| Enemy | From wave | Health | Speed | Damage | XP |
|---|---|---|---|---|---|
| Basic zombie | 1 | 40 | 90 | 10 contact | 5 |
| Fast zombie | 3 | 25 | 170 | 8 contact | 6 |
| Tank zombie | 5 | 140 | 55 | 20 contact | 12 |
| Ranged zombie | 7 | 35 | 80 | 12 per shot | 10 |

Contact damage has a 0.6 s cooldown. Enemy shots are visibly different from player bullets and do not bounce. Cap live enemies at 150 and queue the rest.

## Bosses **[default design]**
A mini-boss every 3 waves, and a major boss every 10 (3× health, faster attacks, extra volley). When both fall on the same wave, spawn only the major one. Each kind takes turns in this order:

| Boss | Tier | Attacks |
|---|---|---|
| The Warden | Mini | Charge, ring, summon |
| The Last Lamplighter | Mini | Aimed fans, bursting circles |
| Old Spadeworth | Mini | Burrow and burst out, aimed fans, summon |
| The Crowned Warden | Major | Charge, ring, summon |
| The Drowned Choirmaster | Major | Spiral, rings with one opening, summon |
| The Hollow Magistrate | Major | Crossed lines, chasing circles, aimed fans |

- 600 base health, scaled by wave.
- Every attack is clearly telegraphed. Observation dodges bullets only, not circles, lines or contact.
- Intro banner, health bar, unique sound and a satisfying death.
- Drops a large XP reward: mini 100 as one large pink crystal, major 300 as gems. Also drops a chest.

## Chests and items
Every boss drops a chest holding one item, rolled with the odds above. Opening it pauses the run and plays an animation with the rarity's colour and sound, then shows the item's name and description. Owned items show on the HUD. At least two items per rarity. **[default effects, in `balance.ts`]** No item may add bounces or bullet lifetime. If the player owns every copy of a rarity's items, the roll steps down one rarity.

## Story
The player is Kuro, shown as two photo cutouts from the user's video of their dog (`kuro.mp4`): mouth shut, and mid-yawn. The yawn shows with every shot and he shuts up before the next. It is meant to be funny, so he is not redrawn; this overrides the "drawn in code" rule for him only. He holds no gun. He buried the clapper of the Evening Bell that kept the dead of Low Vesper asleep. All names, bios and lines are original and live in `src/lore/lore.ts`. They appear in boss intros, short one-liners and a codex, and never slow play.

## Arenas
Three arenas, 10 waves each, then round again **[default order]**:

| Waves | Arena | Look |
|---|---|---|
| 1–10 | The Echo Yard | Cemetery: stone columns, tombs, the great bell, crows, fireflies |
| 11–20 | The Unpaid Debt | Pirate ship: masts, barrels, longboats, cannons, moving sea, gulls |
| 21–30 | The Last Noel | Antarctic Christmas: igloos, trees with lights, candy canes, snowfall, penguins |

After an arena's last wave there is a 6 s break, then a short travel screen. Health, weapon, items, loose XP and unopened chests come along. Each arena has its own music, and zombies dress for it. Obstacles may be round, and drawings match what bullets hit exactly.

Every arena is 2400 × 1600 with a following camera. Boundary walls plus many obstacles, placed so any open spot is within about 220 px of a surface. This keeps every shot risky. Leave lanes wide enough for large waves. Enemies must path around obstacles without getting stuck.

## Look, sound and UI
- Clean, colourful, modern vector style drawn in code or from CC0 assets. Not pixel art, not realistic. Readability beats effects.
- Smooth movement, hit flashes, particles, light screen shake, clear enemy silhouettes.
- Audio matters a lot: layered, punchy, original or CC0 sounds (Valorant is the quality bar, not a source). Cover each weapon, ricochet, hits, deaths, damage, XP, level-up, cards, Observation, boss, menus and music. Vary pitch to avoid repetition and limit simultaneous sounds. List every asset's source and licence in CREDITS.md.
- HUD: health, XP, level, wave, score, kills, weapon and rarity, attributes, Observation charges and cooldown, pause button.
- Screens: main menu (Play, Chaos mode, Tutorial, How to Play, Codex, Settings, best runs, and a note that a keyboard and mouse are needed), pause, game over.
- Game over shows score, wave, survival time, kills, damage dealt and taken, final weapon and attributes, with instant restart. Also bank shots and damage dealt to yourself. Score = 10 × kills + 250 × waves cleared + bank-shot and near-miss points. **[default]** Save the best run in localStorage.

## Debug mode
With `?debug=1`, allow setting level, weapon and wave, spawning the boss and toggling invincibility. It must be off otherwise. High rarities are hard to reach, so I need this to test and demo them.

## Build order
1. Movement, aiming, auto-fire, arena and the full bullet rules. This must feel great before anything else.
2. Health, self-damage, enemies, waves, game over.
3. XP, cards, attributes, weapons, Luck and level locks.
4. Observation and the boss.
5. Menus, audio, visual polish, performance (aim for 60 FPS), debug mode.
6. Production build and deployment to Vercel, with step-by-step instructions and a README.

## Tests
Unit test (Vitest): bullet arming, damage halving, second-contact removal and 1 s lifetime; rarity odds totalling 100% at any Luck; level-lock downgrade; chest drops; Observation charges and cooldown; boss schedule; arena layouts, round obstacles and travel; bank shots, near misses, both modes and the tutorial. Playtest each phase for stuck bullets and stuck enemies.

## Out of scope
No leaderboards. Do not build Google sign-in, profiles, friends, run history or multiplayer now. Keep run results in one clean object so they can be added later.

Start with a short plan and the folder structure, then build phase 1.
