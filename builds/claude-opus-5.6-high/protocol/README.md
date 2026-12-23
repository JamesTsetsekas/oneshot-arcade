# Last Protocol

A tactical 5v5 breach-and-hold shooter that runs in a desktop browser. Intruders carry the Cipher into the Aperture Annex and arm it at vault A or B; Custodians stop them or disarm it. One life per round, an economy that carries over, and guns whose recoil you can learn. You play with four bot teammates against five bot opponents, entirely on your own machine.

## Run it

Needs Node 22.12 or newer and desktop Chrome or Edge with WebGL 2.

```
npm ci
npm run dev        # http://localhost:5930
npm run build      # static site in dist/, works from any sub-path
npm run preview    # serves dist/ on http://localhost:5931
npm test           # headless rules, simulation, netcode and map tests
```

`dist/` must be served over HTTP (any static server); opening the file directly will not load the worker or assets.

## Controls

| Input | Action |
|---|---|
| W A S D | Move |
| Mouse, left, right | Look; fire or throw far; scope or lob underhand |
| Shift, Ctrl, Space | Walk silently; crouch; jump |
| R, E, F, G, Q | Reload; arm, disarm or pick up; inspect; drop; previous weapon |
| 1 2 3, 4–7, wheel | Primary, sidearm, Breach Tool; utility; cycle |
| B, Tab, M | Buy; scoreboard; tactical map (click to ping) |
| X or middle mouse, Z | Ping; radio orders to your bots (then 1–9) |
| Enter | Skip the rest of the buy phase |
| Esc | Pause |

When you are out of a round, click to change who you watch and hold Space to fast-forward. Every key can be rebound in Settings. To hand off the Cipher, switch to the Breach Tool and press G.

## What is in the slice

- **Cipher Breach** on one finished map, as a full match (first to 9, sides swap after 8, win by 2) or a short one (first to 5), with three bot skill levels and a choice of first side.
- **Practice range**: the whole map, free weapons, moving or still targets, throw previews, and a readout of damage, zone and distance for every hit.
- Twelve purchasable weapons plus the Breach Tool, five kinds of utility, armor and disarm kits.
- Buy menu with refunds and auto-buy, scoreboard, radar, tactical map, spectating, radio orders, round summaries.
- Match summary with round timeline, equipment chart and player stats, kept in a local match history.
- Settings for controls, crosshair, video, audio, accessibility and keys; five free weapon finishes.

## Other scripts

- `npm run sim-match -- [matches] [full|short] [first seed]` plays bot matches headlessly and prints balance and tick cost.
- `npm run analyze-map` prints travel times and map checks.
- `npm run textures` and `npm run bake -- [samples]` regenerate the textures and lighting. Rebake after any change to map geometry; the game refuses to start with stale lighting.
- `?lag=100&jitter=20&loss=1` on the URL runs the match through a simulated bad connection.
- `node tools/serve.mjs <folder> [port]` serves a folder, for checking the build from a sub-path.
- `npm run playtest -- [short|full] [Recruit|Regular|Veteran] [Intrusion|Custodian] [seconds] [tag] [seed]` plays the real client with a scripted player in headless Chrome and saves captures. It needs a running server (`URL`, default the dev server) and an existing capture folder (`OUT`).
