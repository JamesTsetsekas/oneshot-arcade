# Skybreak

A local third-person survival game for desktop browsers. Fly over the Highwake with 23 computer-controlled rivals, choose where to land, scavenge a loadout and stay inside the Calmfield. The last pilot standing wins. The Arcade build uses short rounds, an original procedurally constructed island, and no backend.

## Run

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
npm test
npm run build
```

The development URL is http://localhost:5850/. Stop the development server before running the capture script. Serve the contents of `dist/` with any static HTTP host. All client assets use relative paths. WebGL 2, a keyboard and a mouse are required. Use Chrome or Edge with hardware acceleration.

## First flight

**Practice range** starts in Aerie Market. Aim at the moving pilots, hold the left mouse button to fire, then equip slot 3 and click to heal. The row of pickups on the right lets you try other weapons. Practice targets regenerate. Escape opens controls and the option to start a Solo match.

**Quick drop** starts a local 24-seat round. Press Space to skip the countdown, then Space to jump. Hold W to glide toward your destination. Every pilot gets a Harbor Pistol on first landing. Open gold caches for other gear. A solid white circle shows the current field and a dashed circle shows where it's heading. Follow the direction indicator if outside the next circle. The storm bypasses shields. Watch surviving pilots after a loss or choose Drop again to requeue.

## Controls

| Input | Action |
| --- | --- |
| Mouse | Aim or steer. Click inside the game to capture the pointer |
| WASD / left Shift | Move / sprint |
| Left Ctrl or C | Crouch, or slide when sprinting |
| Space | Skip countdown, jump from skiff, jump on foot, next pilot while watching |
| Z | Open the wing-sail early during descent. It also opens automatically |
| Left / right mouse | Fire or use selected item / aim down sights |
| R / F / X | Reload / melee / change shoulder |
| E | Take nearest item or open cache. Replaces selected item when full |
| 1–5 / wheel | Equip slot / cycle occupied slots |
| Tab | Open loadout. Select a slot and press a number to swap, or Q to drop |
| M | Toggle map. Click to place a marker, right-click to clear |
| Middle mouse | Mark along sightline |
| Escape | Pause / return / stop watching |

The glowing circular vents launch pilots back into the air. Equip a Grapple Spool and click to pull toward the reticle for up to 33 m. Med Injectors and Trauma Kits restore health, flasks add reserve, and cells restart Aegis recovery. Switch slots to cancel a use. The five rarity tiers have color and symbol labels. Settings include sensitivity, field of view, volume, resolution and camera kick.

## Verification

`npm test` runs simulation tests without a browser. To repeat the production screenshot checks on Windows after building, use PowerShell in this directory.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH="$pwd\.browsers"
node .\node_modules\playwright\cli.js install chromium --only-shell
npm run capture
```

The capture script starts a temporary loopback server on port 5850, drives headless Chromium under a nested path, writes images to `oneshot/`, and closes the browser and server. The browser binary is a development dependency downloaded separately. The playable site requires no browser automation.

See [ONESHOT-REPORT.md](ONESHOT-REPORT.md) for coverage, measured results and limitations. [ASSETS.md](ASSETS.md) lists original work and third-party licensing.
