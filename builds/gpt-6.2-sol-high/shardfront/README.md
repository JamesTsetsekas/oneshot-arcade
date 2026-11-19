# Shardfront

Shardfront is a single-player, asymmetric real-time strategy game set on Glass Ravine, a fractured moon. Run a worker economy, establish a second base, scout enemy routes, and lead a combined-arms attack on the opposing headquarters. Your starting relay must survive.

## Run locally

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
npm test
npm run build
```

The dev server listens on port 5700. The production build is in `dist/` and can be served under any URL sub-path. Chrome or Edge with WebGL 2, a mouse, and a keyboard are the target. No account or game server is required.

## First operation

Choose **Field Training** for an action-based tutorial or start a skirmish as Helix Directorate or Verdant Chorus. In skirmish, your six starting workers automatically mine local Prism. Try the following opening.

1. Select a worker. Press **B**, then **A** to place your production structure near the relay.
2. Press **B**, then **X** to place an extractor directly on the purple Flux vent. Its builder begins extracting when it finishes. Assign more workers with right-click.
3. Select your production structure and click a basic attacker to queue it. Right-click open ground to set a rally. Build a supply node before the queue stalls.
4. Use the scout to reveal the crossings. Leave a unit beside a Watch Pylon for three uncontested seconds to capture it.
5. Put a new relay on the dashed expansion marker, then mine the nearby seams. Build a tech structure, complete Combat systems, and add specialists to your force.
6. Select the army with **F2**, press **A**, and click beyond the crossing. Destroy the original enemy headquarters to win.

## Controls

| Input | Action |
| --- | --- |
| Left click / drag | Select a unit or structure / box-select friendly mobile units |
| Shift click / Ctrl click / double-click | Toggle selection / select visible units of the same role |
| Right click | Travel, harvest, repair, attack, or rally |
| Shift + order / Alt + right click | Queue an order / force movement |
| A then click / S / H | Attack move / stop / hold |
| P then click / G then click on an ally | Patrol / guard |
| B / Q / R | Open construction / use selected ability / set rally |
| Num 1–6 | Queue a unit in the corresponding production slot |
| Ctrl + 1–9 / Shift + 1–9 / 1–9 | Assign group / add units to group / recall group |
| Double-tap group / Tab / Shift + Tab | Center on group / cycle selected roles |
| Arrows / W and D / middle drag / wheel | Pan / alternate up and right pan / drag camera / zoom |
| Shift while panning / F / Space / Home | Faster pan / focus selected / last alert / home |
| Minimap left click / right click | Center camera or complete an armed command / issue contextual order |
| I / F2 / F10 / Escape | Idle worker / select army / pause / cancel current mode or pause |

Pause settings include volume, pan speed, edge scroll, reduced motion, simulation pace, and a navigation and performance overlay. The Tech Archive lists costs, prerequisites, and combat stats. Finished matches show a timeline and army value graph, can be replayed or rematched immediately, and are remembered locally.

## Slice and verification

The game includes fourteen mobile roles across two factions, six structures per faction including the Flux extractor, three difficulty levels, two Watch Pylons, a two-resource economy, fog with remembered structures, upgrades, and a deterministic tick-based command log. See [ONESHOT-REPORT.md](ONESHOT-REPORT.md) for acceptance coverage and known limitations, [ARCHITECTURE.md](ARCHITECTURE.md) for map and protocol contracts, and [ASSETS.md](ASSETS.md) for provenance.

Run `npm run benchmark` for the headless simulation workload. To reproduce the browser run on PowerShell, install the local Chromium shell once and then run the capture script.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path (Get-Location) '.browser'
npx playwright install chromium --only-shell
npm run build
npm run capture
```
