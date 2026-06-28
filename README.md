# Rockey the Miner

A fast-paced, retro pixel-art mining game that runs as an interactive post on Reddit's [Developer Platform (Devvit)](https://developers.reddit.com/). Dig through dirt, blast ruby ore, dodge falling rocks, and rack up the highest score before the clock runs out — then climb the daily leaderboard against other redditors.

## Gameplay

You control Rockey on a 50×50 procedurally generated underground grid. The goal: collect as many rubies as possible before time runs out.

- **Mine** dirt and ore by walking or holding a direction into a block.
- **Rubies** are worth `10` points and add `+1s` to the clock. **Golden rubies** are worth `50` points and add `+3s`.
- **Stone** can't be mined — and it obeys gravity. Dig out the block beneath a stone and it falls. Get caught underneath and you lose a life.
- **Fall damage:** dropping 5+ tiles costs a life.
- You start with **3 lives** and **60 seconds**. Run out of either and the game ends; your best score is saved to the leaderboard.

### Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move / mine left–right | `A` `D` or `←` `→` | D-pad |
| Mine up / down | `↑` `↓` | D-pad |
| Jump | `Space` | `JMP` button |
| Mine a tile | hold direction into it, or tap an adjacent tile | tap adjacent tile |
| Pause / resume | `Esc` or `P` | ⏸ button |

## Tech Stack

- **[Devvit](https://developers.reddit.com/)** — Reddit's platform for building interactive posts and games
- **[Phaser 4](https://phaser.io/)** — 2D game engine driving the mining scene (`src/client/game/`)
- **[React 19](https://react.dev/)** — menus, HUD, leaderboard, and settings overlays
- **[Hono](https://hono.dev/)** — backend API server (`src/server/`)
- **[Redis](https://developers.reddit.com/docs/)** — leaderboard persistence (sorted set, best-score-per-user)
- **[Vite](https://vite.dev/)** + **[TypeScript](https://www.typescriptlang.org/)** — bundling and type safety

Sound effects are generated at runtime via the Web Audio API (`src/client/game/SoundEffects.ts`) — no audio files shipped.

## Project Structure

```
src/
  client/
    App.tsx              # React shell: menus, HUD, leaderboard, settings
    game/
      GameScene.ts       # Phaser scene — map gen, mining, gravity, scoring
      SoundEffects.ts    # Web Audio SFX
  server/
    index.ts             # Hono app entry
    routes/              # api, menu, forms, triggers
    core/post.ts         # post creation
  shared/
    api.ts               # types shared between client and server
public/assets/           # sprites (player, dirt, stone, ruby ore, gems)
devvit.json              # Devvit app config (entrypoints, menu, triggers)
```

The client and Phaser scene communicate with the React layer through `window` `CustomEvent`s (`rockey-event`) carrying `SCORE_UPDATE`, `TIME_UPDATE`, `LIVES_UPDATE`, `GAMEOVER`, and `VICTORY` messages.

## Getting Started

> Requires **Node 22+** and a Reddit account connected to [Reddit Developers](https://developers.reddit.com/).

1. Install dependencies:
   ```sh
   npm install
   ```
2. Log your CLI into Reddit:
   ```sh
   npm run login
   ```
3. Start a live development playtest on your test subreddit (`rockey_the_miner_dev`):
   ```sh
   npm run dev
   ```

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Live playtest on Reddit (`devvit playtest`) |
| `npm run build` | Build client and server with Vite |
| `npm run deploy` | Type-check, lint, and upload a new version |
| `npm run launch` | Deploy and publish for review |
| `npm run login` | Log the CLI into Reddit |
| `npm run type-check` | Run the TypeScript build |
| `npm run lint` | Lint `src/**/*.{ts,tsx}` |
| `npm run prettier` | Format the codebase |

## License

BSD-3-Clause — see [LICENSE](./LICENSE).

## Credits

Built on Reddit's Devvit platform. Thanks to the Phaser team for [the Vite + TypeScript template](https://github.com/phaserjs/template-vite-ts).
