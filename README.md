# Ricochet Survivors

A top-down wave survival shooter for the browser, with one twist: **your own bouncing bullets can hurt you.**

You are Kuro, the bell-ringer's dog, who buried the one part of the bell that kept the dead asleep. Now you are shut in a yard where every bullet you yawn comes back.

## How to play

**You need a keyboard and mouse.** There are no touch controls. A short tutorial runs before your first game; you can skip it or replay it from the menu.

| Control | Action |
|---|---|
| WASD | Move |
| Mouse | Aim. Your gun never stops firing |
| R | Observation: automatically dodge bullets until its charges run out |
| 1, 2, 3 or click | Pick a card |
| Esc | Pause |

- **Mint bullets are safe.** They only hurt enemies.
- **Coral bullets hurt you too.** They have bounced, do half damage, and vanish on the next wall.
- **Bank shots pay.** Every hit with a bounced bullet scores, and each one in a row scores more. Kills that way give 50% more XP. A coral bullet that just misses you scores too.
- Every bullet is gone 1 second after you fire it.
- Every 10 waves you travel to a new arena: a cemetery, a pirate ship, then Christmas in Antarctica.
- **Chaos mode** is optional and wild: triple shots, 6 bounces, hordes of zombies, constant bosses, lots of Luck and double points. It keeps its own best score.
- Collect crystals to level up. Bosses come every 3 waves, with a bigger one every 10, and each drops a chest with an item.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.12 or newer.

```
npm install
npm run dev
```

Then open http://localhost:5173.

| Command | What it does |
|---|---|
| `npm test` | Runs the tests |
| `npm run build` | Makes the production version in `dist` |
| `npm run preview` | Serves that version locally |

Add `?debug=1` to the address for test controls. Runs that use them never save a best score.

## Put it online with Vercel

You need a free account from https://vercel.com/signup. The game has no server or secret keys, so there is nothing else to set up.

1. Open a terminal in this folder.
2. Sign in and follow the instructions:
   ```
   npx vercel login
   ```
3. Publish:
   ```
   npx vercel --prod
   ```
4. The first time, it asks some questions. Say yes to setting up the project, pick your own account, say no to linking an existing project, and name it `ricochet-survivors`. Accept the suggested answers for the rest: it recognises Vite by itself.
5. Open the project on https://vercel.com and copy the address listed under **Domains**. That is the one to share.
6. Check that address in a private window. If it asks you to sign in, turn off **Deployment Protection** in the project's settings.

To update the game later, run `npx vercel --prod` again.

## Built with

Phaser 3, TypeScript and Vite. All art, sound, music and writing were made for this project. See [CREDITS.md](CREDITS.md).
