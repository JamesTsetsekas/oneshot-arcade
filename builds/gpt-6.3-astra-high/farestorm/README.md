# Farestorm

Drive a storm cab on the Galeport waterfront. Choose a passenger, beat their patience timer and bring the cab to a stop inside the destination ring. A good delivery buys time and recharges Tailwind. When the shift ends, try for a better grade or watch your last drive.

## Run locally

Use Node.js 22.12+ and npm. Run these commands at the project root.

```sh
npm ci
npm run dev
npm test
npm run build
```

The development server uses port 5870. Stop it before running the capture. The build type-checks the source, generates the static site in `dist/`, then writes a scoped service worker with a build-specific cache. Deploy the **contents** of that directory at any directory URL ending in a slash. Serve JS, CSS, fonts, SVG and the web manifest with their normal MIME types over HTTPS or localhost. No backend, runtime CDN, account or network API is required. Allow the first service worker install to complete before going offline.

For the optional browser check on Windows, after building, run the following from PowerShell.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH="$PWD\.browser"
node node_modules/playwright/cli.js install chromium --only-shell
npm run capture
```

The script starts a temporary server at `http://127.0.0.1:5870/play/demo/farestorm/`, drives from HUD prompts in headless Chromium, writes PNGs under `oneshot/`, and closes its browser and server. Software WebGL can take several minutes. The regular simulation tests need no browser.

## First fare

Press Enter and drive straight. Start braking when the S prompt appears. Hold the brake until the rider boards, then accelerate toward North Jetty. Stop inside the yellow ring. Look at the map after delivery for a new rider. Green circles are short fares, amber diamonds are medium, and pink stars are long. The radar plots a boulevard route. Painted chevrons lead through blocks to jump ramps, some with one-use clock sparks. The map does not pause the shift.

| Action | Keyboard / mouse | Standard gamepad |
| --- | --- | --- |
| Choose mode / cab | Up and Down / Left and Right, or click selectors | D-pad in garage |
| Start or retry | Enter | A |
| Drive / brake then reverse | W / S or arrow keys | RT / LT |
| Steer | A / D or arrow keys | Left stick |
| Drift / Tailwind | Space with steering above 35 km/h / Shift | A / B |
| Look | Drag, Q or E for sides, X for rear | Right stick / Y |
| Camera / map | C / M | D-pad up / down |
| Recover | Hold R 1.2 seconds, costs 3 seconds and up to $100 | Hold X |
| Pause / resume | Esc or P | Start |

Brake and press the accelerator within 220 ms of releasing it at low speed for a Surge Start. Repeat during a slide for a Grip Turn. Pass close to traffic at over 50 km/h, link two passes within 0.7 seconds or exit a drift cleanly to build Pulse. Repeated stunts pay less. A full Tailwind meter lasts 2.2 seconds.

## Slice and records

- Arcade Shift starts at 60 seconds. Quick Shift runs a fixed five minutes. Time Trial has a fixed three-fare route and 180-second ceiling. Skill School is an untimed guided fare.
- All three cabs are available. The garage settings button adjusts traffic for the next run, resolution, audio, music, rider subtitles and reduced motion.
- The game stores per-mode records, preferences and the most recent completed input replay in browser local storage. If storage is blocked, you can still play. The best Time Trial is the shortest completed time.
- The renderer requires WebGL 2. For implementation boundaries and browser coverage, see ONESHOT-REPORT.md. See DESIGN.md for tuning, formulas and replay format, and ASSETS.md for licenses.