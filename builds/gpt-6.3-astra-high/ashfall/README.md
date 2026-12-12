# Ashfall Covenant

A single-player, isometric 3D action RPG for desktop browsers. Enter Varrow as a Cinder Vow or Veil Ranger. Rescue a smith, light a waypoint, fight through the Hollow Archive and break the Orison Engine. After victory, take your Warden into a new story or a short hunt for either boss on Normal or Veteran.

## Run locally

Use Node.js 22.12 or newer and npm. Run these from the directory containing this file.

```sh
npm ci
npm run dev
npm test
npm run build
```

The development server uses port 5810. Stop it before running the browser check. Serve the **contents** of dist/ from a static HTTP directory with a trailing slash. Keep assets/ adjacent to index.html. Paths are relative. No backend, API keys, CDN, or remote assets are needed. After initial loading, play proceeds locally. For a cold start without a network connection, serve the files locally.

For the optional Chromium run on Windows PowerShell, after building, run

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH="$PWD/.browser"
npx playwright install chromium --only-shell
npm run capture
```

This starts a temporary HTTP listener on 127.0.0.1 port 5810 and a fresh headless Chromium instance. It uses the production files under a nested path, plays the opening, checks save and resume, and writes PNGs in oneshot/. It closes its own listener and browser. The selected arcade image is a copy of a gameplay frame from the recorded verification run. Timing and loot will vary.

## How to play

1. Choose a class and mantle, create a Warden and read the controls. **F** walks to Vesper from the initial position. Accept the covenant and click the Soot March label above the northeastern arch.
2. In the March, click an enemy once to keep attacking. Space away from filling circles. Strikes refill Focus. Right click for your core attack. Use Q and W on groups. Only the Ranger can cast at long range. Try K early. You start with one free point.
3. Follow the gold arrow. Interact with the Ashway Shrine, free the Artificer, then kill the Toll-Keeper. Click loot labels or get close and press F. Use I to compare, equip or salvage. Hold T to return to the Refuge. Use its cyan Ashway to travel back. The smith upgrades equipped items using gold and salvage dust.
4. Descend through the Archive. In the Reliquary, kill the gold-marked guardian, pull the lever, then take the gate. Before entering, spend skill and attribute points and top up potions at the Merchant.
5. In the vault, evade the red lanes. Break the three star conduits when the Engine raises its ward. Collect the reward, then use J for the results and replay options. New journeys replace the current expedition and uncollected drops.

## Controls

| Input | Action |
| --- | --- |
| Left click | Move to floor, pursue and attack a foe, or walk up and interact with a label |
| Hold left | Follow cursor on ground or continue attacking a target |
| Shift | Stand still for a strike |
| Right click / hold | Core skill toward pointer |
| Q, W, E, R, D | Class skills. Unlock the last three with K |
| Space | Evade toward pointer. Three charges, no base invulnerability |
| 1, 2, 3, 4 | Life, Focus, cleanse and refresh steps, resistance tonic |
| F / Alt | Approach nearest object / show item labels |
| T | Hold two seconds to return to town. Damage interrupts |
| I, K, C, J | Backpack, skills, character, journal or victory summary |
| Tab or M / wheel | Area map / zoom |
| Esc | Close a panel or pause, settings, save and title |

The Cinder Vow converts damage into Heat. W spends it in an eruption and R can consume it for a burst of speed. The Veil Ranger marks through movement and basic attacks. Q detonates marks. W roots packs. Hover skill icons for costs. Refund points on the Skills page. Resets are free through level eight.

## Persistence and scope

One local Warden slot per origin. Creating a replacement requires a second click. Settings and the entire current expedition are included. If browser storage is disabled, keep the tab open. Use Save & title before leaving. The short routes are authored with seeded encounter placements, loot, elites and set dressing. The full tile-graph world, large item catalog, training mode, online play and production performance targets are outside this slice.

See [ENGINEERING.md](ENGINEERING.md) for simulation, balance, storage and compatibility notes, [ASSETS.md](ASSETS.md) for provenance, and [ONESHOT-REPORT.md](ONESHOT-REPORT.md) for coverage and validation.

