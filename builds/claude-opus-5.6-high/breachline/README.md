# Breachline

A fast-respawn browser FPS set on Relay Station K-17, an island communications site. This repository is a playable vertical slice: one finished map, 6v6 Team Clash against bots, a Practice mode, nine weapons, and the authoritative simulation and netcode a multiplayer build would use.

Everything visible and audible except the two typefaces was made for this project, in code. See [ASSETS.md](ASSETS.md).

## Run it

Needs Node 22.12 or newer and a desktop browser with WebGL 2 (Chrome or Edge).

```sh
npm ci
npm run dev        # http://localhost:5920
npm run build      # static site in dist/, works from any sub-path
npm test           # simulation, rules, netcode, server, profile, settings
```

`dist/` needs only static hosting. `npm run preview` serves it locally.

Optional extras:

| Command | What it does |
|---|---|
| `npm run smoke` | Drives the built game in headless Chromium: menus, a full match, results, play again, error screens. Run `npm run build` first. |
| `npm run server` | Starts the optional match server on `ws://127.0.0.1:5921`. Open the game with `?server=ws://127.0.0.1:5921` and an Online entry appears in the menu. |
| `npm run balance -- 4 normal` | Plays headless bot matches and prints accuracy, kills and side balance. |
| `npm run bake` | Regenerates textures and the lightmap. Only needed after changing the map or materials. |

## Controls

All of these can be changed in Settings, Keys.

| Input | Action | Input | Action |
|---|---|---|---|
| W A S D | Move | G | Lethal equipment (hold to cook a frag) |
| Mouse | Look | Q | Tactical equipment |
| Left button | Fire | 1, 2, wheel | Primary, sidearm, swap |
| Right button | Aim down sights | 3 | Choose a support action |
| Shift | Sprint | 4 | Deploy it (hold to aim mortar and flight) |
| Ctrl or C | Crouch | X | Ping for the team |
| Space | Jump, climb ledges | B | Inspect weapon |
| R | Reload | M | Change loadout while down |
| F | Melee | Tab, Esc | Scoreboard, pause |

## What is in the slice

- **Quick Match**: Team Clash, 6v6 with bots, first to 75 or eight minutes, sudden death on a tie. Gives XP.
- **Practice**: bot count and skill, score and time limits, simulated latency through the real network path, aim readout. Everything is unlocked and nothing gives XP.
- **Relay Station K-17**: about 115 by 95 m with an operations wing, dish courtyard, service tunnel, maintenance bay, north ridge and utility route.
- **Kit**: 6 primaries, 3 sidearms, 11 attachments, 9 perks, 6 equipment items, 6 support actions, 5 loadout slots per mode.
- **Progression**: 30 levels of sidegrades, weapon finishes, reticle colors, five starter assignments, profile export, import and reset. Stored in this browser only.
- **Settings**: video, audio, full key rebinding, team color sets, reduced motion, reduced flashes, visual sound cues.

[ONESHOT-REPORT.md](ONESHOT-REPORT.md) lists what is partial or missing. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how it fits together.
