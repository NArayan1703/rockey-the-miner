# Rockey the Miner

**Play now on Reddit:**
https://www.reddit.com/r/Rockey_The_Miner/comments/1uhtudj/rockeytheminer/

A fast-paced, retro pixel-art mining game that runs as an interactive post on Reddit's **Developer Platform (Devvit)**. Dig through dirt, blast ruby ore, dodge falling rocks, and rack up the highest score before the clock runs out. Compete against other Redditors on the daily leaderboard.

## Play the Game

🎮 **Launch Rockey the Miner:**
https://www.reddit.com/r/Rockey_The_Miner/comments/1uhtudj/rockeytheminer/

## Gameplay

You control Rockey on a 50×50 procedurally generated underground grid. The goal: collect as many rubies as possible before time runs out.

* **Mine** dirt and ore by walking or holding a direction into a block.
* **Rubies** are worth `10` points and add `+1s` to the clock. **Golden rubies** are worth `50` points and add `+3s`.
* **Stone** can't be mined and obeys gravity. Dig out the block beneath a stone and it falls. Get caught underneath and you lose a life.
* **Fall damage:** dropping 5+ tiles costs a life.
* You start with **3 lives** and **60 seconds**. Run out of either and the game ends. Your best score is saved to the leaderboard.

### Controls

| Action                 | Keyboard                                         | Touch             |
| ---------------------- | ------------------------------------------------ | ----------------- |
| Move / mine left-right | `A` `D` or `←` `→`                               | D-pad             |
| Mine up / down         | `↑` `↓`                                          | D-pad             |
| Jump                   | `Space`                                          | `JMP` button      |
| Mine a tile            | Hold a direction into it or tap an adjacent tile | Tap adjacent tile |
| Pause / resume         | `Esc` or `P`                                     | ⏸ button          |

## Tech Stack

* **Devvit** — Reddit's platform for building interactive posts and games
* **Phaser 4** — 2D game engine driving the mining scene (`src/client/game/`)
* **React 19** — Menus, HUD, leaderboard, and settings overlays
* **Hono** — Backend API server (`src/server/`)
* **Redis** — Leaderboard persistence (sorted set, best-score-per-user)
* **Vite** + **TypeScript** — Bundling and type safety

Sound effects are generated at runtime using the Web Audio API (`src/client/game/SoundEffects.ts`), so no audio files are shipped.

## Project Structure

```text
src/
  client/
    App.tsx              # React shell: menus, HUD, leaderboard, settings
    game/
      GameScene.ts       # Phaser scene — map generation, mining, gravity, scoring
      SoundEffects.ts    # Web Audio sound effects
  server/
    index.ts             # Hono app entry
    routes/              # API, menu, forms, triggers
    core/post.ts         # Post creation
  shared/
    api.ts               # Shared client/server types
public/assets/           # Sprites (player, dirt, stone, ruby ore, gems)
devvit.json              # Devvit configuration
```

The Phaser scene communicates with the React UI through `window` `CustomEvent`s (`rockey-event`) carrying messages such as `SCORE_UPDATE`, `TIME_UPDATE`, `LIVES_UPDATE`, `GAMEOVER`, and `VICTORY`.

## Getting Started

> Requires **Node.js 22+** and a Reddit account connected to Reddit Developers.

1. Install dependencies:

```sh
npm install
```

2. Log in to Reddit:

```sh
npm run login
```

3. Start a live playtest:

```sh
npm run dev
```

## Commands

| Command              | Description                                 |
| -------------------- | ------------------------------------------- |
| `npm run dev`        | Live playtest on Reddit (`devvit playtest`) |
| `npm run build`      | Build client and server with Vite           |
| `npm run deploy`     | Type-check, lint, and upload a new version  |
| `npm run launch`     | Deploy and publish for review               |
| `npm run login`      | Log the CLI into Reddit                     |
| `npm run type-check` | Run the TypeScript compiler                 |
| `npm run lint`       | Lint `src/**/*.{ts,tsx}`                    |
| `npm run prettier`   | Format the project                          |

## Demo

<img width="695" height="522" alt="Screenshot from 2026-06-28 15-20-05" src="https://github.com/user-attachments/assets/bdc893aa-ba7c-4aca-8671-1ace3571ee5f" />


<img width="701" height="521" alt="Screenshot from 2026-06-28 15-21-20" src="https://github.com/user-attachments/assets/1ca3b0a0-5080-4486-aa73-076419eee96e" />



## License

BSD-3-Clause. See [LICENSE](./LICENSE).

## Credits

Built on Reddit's Devvit platform.

Special thanks to the Phaser team for the Vite + TypeScript template that helped bootstrap the project.
