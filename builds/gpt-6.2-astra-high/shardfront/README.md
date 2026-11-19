# Shardfront

A desktop, single-player 3D real-time strategy skirmish on the fractured shelves of Glass Ravine. Harvest Prism Ore, tap Flux, raise a fighting force and destroy every opposing headquarters.

## Run

Use Node.js 22.12 or later and npm.

```sh
npm ci
npm run dev
npm test
npm run build
npm run benchmark
```

Open the local address printed by Vite (port 5600). Serve the contents of `dist/` from any static directory. All client assets load from relative URLs. Desktop Chromium with WebGL 2 is the verified target.

## Play

The opening expedition is already deployed. The Helix Directorate begins with a Core Relay, an Assembly Bay, a Grid Pylon, six mining Fabricators, one Kestrel and three Bulwarks. Click the Assembly Bay to queue reinforcements. Use the minimap to find the opposing headquarters at the northeast marker.

The pause menu offers a guided training mission and fresh skirmishes for either faction on three difficulties. Helix fields longer-ranged basic walkers. The Chorus fields cheaper, faster melee Thornlings and ranged Sporecasters. Hold the neutral Watch Pylon with an uncontested mobile unit for three seconds to gain route vision.

Workers deliver finite ore to the closest friendly headquarters. Select a worker and place a Flux Tap on a violet vent. Supply structures add 12 capacity and can research a permanent 10% damage upgrade after a tap comes online. An additional headquarters can shorten the haul from another seam. Right-click a seam with a worker selected to assign it.

## Controls

| Input | Action |
| --- | --- |
| Left-click / drag / Shift-click | Select, box-select mobile units, toggle selection |
| Double-click / Ctrl-click | Select nearby matching units |
| Right-click | Move, engage a visible enemy, gather, or set a production rally |
| Shift + order | Append a movement waypoint |
| Tap A, then click | Attack-move on terrain or minimap |
| Tap S / Q | Stop / toggle brace with a suitable selection |
| Z | Select all friendly combat units |
| Ctrl + 1–9 / number / double-tap number | Store group / recall / center |
| WASD or arrows / Shift | Pan / faster pan |
| Middle-drag / scroll | Pan / zoom |
| F or Space / Home | Center selection / return to base |
| Click / right-click minimap | Jump camera / order selected units |
| Click timer | Cycle 1×, 2×, 4× and 8× simulation speed |
| Esc or F10 / F1 | Cancel or pause / field manual |
| Backquote | Toggle diagnostics and unseen walkable-cell markers on the minimap |

Command cards show contextual hotkeys and costs. Production pauses automatically at the supply limit. The results screen offers a rematch and a replay. The latest command recording and ten recent outcomes are saved in browser-local storage when available.

## Source and verification

- `sim.ts` contains the faction balance tables, map schema (island ellipses, bridge centerlines, ore, vents and pylon), command schema, tick simulation, navigation and AI.
- `view.ts` generates original meshes, terrain, shadows, selection rings, vision shading, weapons and mining effects.
- `app.ts` owns browser input, camera, clock, HUD, procedural audio, replay playback and local history. `icons.ts` contains the interface artwork.
- `sim.test.ts` exercises game rules and outcomes. `capture-fixture.ts` plays a funded attack through the normal command interface for repeatable replay verification.
- `npm run benchmark` times 400 headless simulation ticks with 220 starting mobile units.
- To repeat the production browser capture on Windows, build first, set `$env:PLAYWRIGHT_BROWSERS_PATH=(Join-Path (Get-Location) '.browsers')`, run `npx playwright install chromium --only-shell`, then run `node --import tsx verify.mjs --record`. The verifier serves the build under `/arcade/shardfront/` and cleans up its server and browser.
- `oneshot/` contains real captures. `ASSETS.md` documents provenance. `ONESHOT-REPORT.md` records coverage and limitations.

