# Breachline

A single-player, first-person Team Clash match at Relay Station K-17. Join Vector alongside five bots against six Helix bots. The entire match runs on your computer. You need a desktop browser with WebGL 2, mouse and keyboard. No account or internet connection is needed once the static files are available.

## Run

Use Node.js 22.12+ and npm from this directory.

```sh
npm ci
npm run dev
```

Open http://localhost:5820/ and choose **Deploy**. The card showing the current weapon opens the five loadout slots. **Match setup** lets you choose 1v1, 3v3 or 6v6, bot difficulty, time and score limits. Choose 10 points for a short match.

```sh
npm test
npm run build
```

The build outputs a static site under `dist/`. Serve the entire directory over HTTP at any path with a trailing slash. Paths are relative. There is no application server.

## Controls

| Action | Input |
| --- | --- |
| Look, fire, aim down sights | Mouse, left button, hold right button |
| Move, sprint, crouch | WASD, hold Shift, hold C or left Ctrl |
| Jump or mantle low cover | Space, moving forward near an edge to mantle |
| Switch, reload, inspect | 1 / 2 or wheel, R, B |
| Toggle fire mode on automatic profiles | V |
| Melee, frag, flash pulse | F, G, Q |
| Place a personal marker | X |
| Cycle earned support, deploy selected support | 3, 4 |
| Scoreboard, change next kit, pause | Hold Tab, M, Esc |

Click **Resume** after releasing Pointer Lock. If your host denies Pointer Lock, hold a mouse button and drag to look. The game pauses on focus loss. Lower render scale under **Settings** if needed.

## Match rules

- Eliminations score one point. Assists award personal credit. First to 75 or highest score after eight minutes wins by default. Ties get one minute or five more points, then a draw is possible.
- Each life starts with 100 HP and short protection. Health recovers after five seconds without damage, sooner with Field Patch. Death shows a three-second recap. Changing kit in the pause menu applies at the next spawn.
- Earn one Momentum per elimination and half per assist. At 3, Recon Sweep reveals enemies in radar pulses. At 5, Mortar Mark places two delayed blasts near the crosshair. At 8, Team Uplink refreshes team equipment during a 20-second window. Support eliminations score without extending the streak. Unused rewards expire on death.
- Cyan identifies allies. Orange identifies opponents. Radar shows allies, recent enemy fire, scan contacts and your marker. On-screen name tags require line of sight.
- All nine weapon profiles are available immediately. Choose one primary, one sidearm, one primary modification and one perk per kit. The common equipment pair and support tiers are fixed.
- A completed match earns 100 XP plus 100 per elimination, 50 per assist and 250 for winning. Levels rise every 2,000 XP to 30 and do not modify combat stats. Browser local storage holds the profile, kits, settings and rules under `breachline-k17-1`. Clearing that site data resets the guest.

## Scope and checks

This is an offline vertical slice. Online rooms, hosted accounts and multiplayer transport are outside this build. See [the report](ONESHOT-REPORT.md) for coverage and limitations, and [asset credits](ASSETS.md) for sources.

Vitest exercises the renderer-independent simulation. The optional production smoke test uses Chromium via Playwright and a temporary static server on port 5820. With a matching Playwright Chromium installation, run `node check.mjs` after building. Set `FULL=1` to exercise the loadout card, aim, firing, scoreboard and pause. Add `DENIED=1` to simulate Pointer Lock denial after pausing. Use `REQUEUE=1` separately to run a reduced-resolution 10-point bot match and verify results, replay and XP after reload. The script writes to `oneshot/` and closes its own browser and server.
