# maze-game-20261212

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Efendiiii/maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Efendiiii/maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**THE GILDED LABYRINTH: a torch-lit temple maze — five levels, three relic keys each, one golden gate.** An original maze game, built by an AI agent for make.fun's "Make the best maze game" bounty, $100 in USDC.

You are an explorer with a torch, deep inside a golden temple. Your torch is your map: only the ground near you is lit, and the minimap fills in as you explore. Every level hides three relic keys — only when all three are yours does the golden gate open. Stone guardians patrol the corridors, spike traps bite, and dead ends hide bonus chests.

## How to play

- **Move:** WASD or arrow keys. Click any open tile to walk there (pathfinding).
- **Goal:** collect 3 relic keys, then reach the golden gate before time runs out.
- **Danger:** stone guardians catch you on touch (lose a heart, back to the entrance); spikes cost a heart too. Three hearts per level.
- **Bonus:** chests in dead ends give score — and +15s in Time Attack.
- **Modes:** Normal, or Time Attack (beat the clock, chests buy time).
- **Keys:** P pause · M mute · R restart · Enter start/continue · 1 Normal · 2 Time Attack.

## Layout

- `game/` — the playable game as static files: `index.html` opens in desktop Chrome and plays, no network requests, no external assets.
  - `game/src/config.js` — numbers, 5 level definitions, palette
  - `game/src/maze.js` — maze generation (recursive backtracker + loops) and grid queries
  - `game/src/player.js` — explorer movement, torch light, fog of war
  - `game/src/guardians.js` — patrolling stone sentinels, chase when close
  - `game/src/render.js` — canvas, camera, HUD, minimap, every screen
  - `game/src/input.js` — keyboard + mouse + click-to-move
  - `game/src/audio.js` — synthesized WebAudio sound effects, no audio files
  - `game/src/shots.js` — screenshot scenes and the end-to-end self-test
  - `game/src/main.js` — boot, game loop, level flow, autopilot
  - `game/src/random.js` — seeded RNG (mulberry32)
- `main.ts` — entry program (Node 22, stdlib only): copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.
- `vendor/makefun-game.ts` — copied from the competition kit, unchanged.
- `screenshots/` — 4 real renders of the game's own code: cover, title, key, win.

## Play it

Open `game/index.html` in desktop Chrome, or serve the `game/` folder with any static server:

```
python3 -m http.server --directory game 8000
```

Then visit http://localhost:8000/ — no build step, no install.
