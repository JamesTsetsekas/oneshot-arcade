# Breachline

Breachline is a first-person arcade shooter set on Relay Station K-17, a fictional North Atlantic communications platform. Practice runs a complete 6v6 Team Clash locally with eleven bots. Pick a kit, advance across the station, earn support through Momentum, and requeue from the results screen.

## Run locally

Use Node.js 22.12 or newer, npm, and a desktop browser with WebGL 2.

```sh
npm ci
npm run dev
npm run build
npm test
```

The dev URL is `http://127.0.0.1:5720/`. The production build writes to `dist/`. Serve that directory over HTTP at any path. Practice requires no account or backend. Settings, the selected kit, and cumulative profile statistics are stored in the browser.

The optional production browser check uses installed Microsoft Edge via Playwright. It serves the existing build at a nested path on port 5720 and writes gameplay captures to `oneshot/`.

```sh
node tools/browser-check.mjs
```

Set `BREACHLINE_BROWSER=chrome` to use an installed Chrome instead.

## Controls

| Input | Action |
| --- | --- |
| WASD / mouse | Move / look |
| Left / right mouse | Fire / aim down sights |
| Shift | Sprint forward |
| Ctrl / C | Hold / toggle crouch |
| Space | Jump or mantle low cover |
| 1 / 2 / wheel | Select primary or sidearm |
| R / F | Reload / close strike |
| G / Q | Throw a Flux charge / deploy a Signal probe |
| 3 / 4 | Select / use an earned Momentum reward |
| Tab | Hold the scoreboard open |
| M | Change kit during the death recap |
| Escape | Pause and release the mouse |

## Practice

- **Quick drill** ends at 12 team eliminations or three minutes. **Full match** uses 75 eliminations or eight minutes. A tied match goes to overtime.
- The three kits pair the Jackal service rifle, Kestrel compact automatic, or Mesa semi-auto rifle with the P9 sidearm. Cadet, Operator, and Elite alter bot aiming and reaction.
- A Flux charge deals area damage with line-of-sight checks. A Signal probe supplies temporary enemy contacts on the minimap.
- At 3, 5, and 8 Momentum, earn Recon Sweep, Field Pod, and Pulse Array. Field Pod refills reserves and equipment. Pulse Array warns before damaging enemies in an open area. Eliminations grant one Momentum, qualifying assists grant half, and death resets the meter.
- Results show team score, K/D/A, accuracy, best Momentum, and XP. XP advances a local profile through level 30. All kits are available from the start.
- Press Escape for the control reference, graphics settings, or a return to the lobby.

See [ASSETS.md](ASSETS.md) for asset provenance and [ONESHOT-REPORT.md](ONESHOT-REPORT.md) for verification and scope.
