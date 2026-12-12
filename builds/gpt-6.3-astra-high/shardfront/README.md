# Shardfront

A single-player real-time strategy game on Glass Ravine. Lead the Helix Directorate or the Verdant Chorus against the other faction. The player who destroys the enemy's original headquarters wins.

## Setup

Use Node 22.12+ and npm. The target is desktop Chrome or Edge with WebGL 2, a mouse and a keyboard. No account, keys, backend or CDN required.

```sh
npm ci
npm run dev
npm test
npm run build
npm run bench
```

The dev command requests port 5801. If unavailable, use `npm run dev -- --port 5802` or an available port through 5809. Serve the contents of `dist/` on any static HTTP host at a directory URL with a trailing slash. Assets resolve relative to the index. An unavailable or lost graphics context displays a reload prompt.

## First match

1. Choose a faction. Tutorial offers on-map goals and a defensive opponent. Skirmish offers three levels. Start on Easy to learn the map.
2. Six workers begin mining the cyan crystals. Click **Worker** above the bottom panel and press **B**. Place an Assembly Bay or Brood Hollow on open ground. A worker starts building it. Select another miner for simultaneous construction. Right-click an unfinished foundation with a worker to resume an interrupted project.
3. Place a Flux Tap on the purple vent and build a Grid Pylon or Root Node. The latter extends your build area and adds 12 supply. A supply-blocked queue starts automatically once there is room. Click a queue icon for a full refund. Canceling a foundation refunds 75%.
4. Select the production structure. Click portraits to queue fighters and right-click terrain to rally new units. Build the Signal Foundry or Memory Bloom for specialists, then buy attack and armor upgrades there. Hover the command card for costs, stats and requirements.
5. Move into the light around a neutral watch pylon for three seconds to link it. Walk over a salvage crate for ore and flux. Build a second headquarters near a resource cluster to mine there. The center crossing is open. Attack blocking crystals to clear side routes.
6. Use **X**, then tap **A** and click the red diamond on the minimap to take your army northeast. Bring siege and support. A braced walker or curled guard must release its stance to move. Keep producing reinforcements.

## Controls

| Input | Action |
| --- | --- |
| Click, drag, double-click or Ctrl-click | Select one, box, or same type on screen |
| Shift | Toggle selection, add a box or append an order |
| Right-click | Move, focus fire, harvest, repair, assist, follow or rally |
| Alt + right-click | Force a move |
| Tap A / S | Attack move / stop |
| H, P, G | Hold, patrol, guard a friendly target |
| B, R, Q | Build palette, rally mode, unit skill |
| Z C V N M L | Build or queue by card slot, unless rebound |
| X, I | All combat troops, idle or available worker |
| Ctrl + 1–9, Shift + number | Set a group, add units to a group |
| Number, double tap | Recall, center |
| Tab, Shift + Tab | Cycle primary type in a mixed selection |
| F, Home, Space | Focus, home base, last attack or alert |
| Arrow keys, hold WASD, middle drag | Pan. Hold Shift for fast pan |
| Wheel | Zoom |
| Minimap | Click or drag to look, right-click to order, click during attack move to direct it |
| Esc / F10 | Cancel order mode or pause |
| Backtick | Navigation and frame debug overlay |
| Speed next to clock | Cycle 1×, 2× and 4× |

The settings panel includes command rebinding, shadows, rendering scale, speed, edge pan and audio levels. Keep movement keys free when remapping commands if you prefer single-purpose keys. History and the latest replay are saved per local browser origin. Toggle the auto camera in a replay and cycle playback speed up to 16×. Replays are for this build only.

## Contents and verification

- `src/data.ts` contains unit and structure balance. The Archive lists the current faction's roster.
- `src/world.ts` defines the map and navigation. `src/sim.ts` and `src/ai.ts` run the match at 20 ticks per second without a DOM.
- `src/game.ts` integrates the clock, input, camera commands, local save and replay. `src/main.tsx` and `src/style.css` implement the HUD and menus.
- `src/models.ts`, `src/terrain.ts` and `src/view.ts` contain the procedural art and WebGL scene. `src/audio.ts` synthesizes all audio.
- `simulation.test.ts` exercises the headless simulation. `bench.ts` measures 500 simulation ticks with 220 starting mobile units. This excludes rendering.
- `playthrough.ts` issues ordinary commands from a scripted player against Easy and saves the resulting replay to `match.json`. To capture the site after building, run the following in PowerShell. This uses a local Playwright browser installation, starts a temporary loopback server and closes it on completion.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH="$PWD/.browser"
node node_modules/playwright/cli.js install chromium --only-shell
node --import tsx playthrough.ts
npm run capture
```

The browser pass takes screenshots of live play, verifies surrender and rematch, starts the other faction's tutorial, then loads the generated log as a local replay for the accelerated video. See [ONESHOT-REPORT.md](ONESHOT-REPORT.md) for verification scope and limitations.

