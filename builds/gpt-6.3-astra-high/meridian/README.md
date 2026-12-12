# Meridian Run

Ride as Rowan Vey in a compact, original low-poly harbor district. Pick up a yellow Kite 250 at Breakwater and deliver the first parcel to Tide Market. Keep riding after the handoff, take new calls, try the street circuit, or explore on foot.

## Run locally

Use Node 22.12+ and npm.

```sh
npm ci
npm run dev
npm test
npm run build
```

The development URL is http://localhost:5860/. The build writes a static site to `dist/`. Serve the whole directory at a URL ending in a slash, including the assets, web manifest, licenses and service worker. Use HTTPS or localhost to enable the offline cache. Serve JavaScript with a JavaScript MIME type. Avoid a long cache lifetime for index.html or sw.js. No database, environment file, account or external service is needed.

The production service worker pre-caches the shell and game on first installation. Let it finish before going offline. A newer cache activates when the old tabs close. Clearing the site's stored data clears both progress and the offline cache.

## First Shift

The game opens directly in the street. Press **E** beside the gold bike. **W** accelerates. Stay on the waterfront and follow the gold GPS to the left turn. Use **S** to slow down before the junction. Turn left with **A**, ride beneath the Tide Market arches and brake inside the gold zone. Press **E** below 11 km/h to hand over the parcel. A clean delivery in under 50 seconds earns an extra $75. A pedestrian injury costs $90 of the payout and forfeits Trust and the clean bonus.

**P** opens Dispatch. On an active contract you can abandon it. While free, choose a courier job, a three-lap circuit, a van recovery if an eligible van remains, or a Signal Run after earning 1 Trust. In a recovery, dismount near the marked Porter, enter it and return it to Quay Service. Keep at least 95% condition for the bonus. In a Signal Run, outrun or break sight with patrols until the search clears, then deliver. The circuit starts at the marked intersection and requires four gates per lap in order.

## Controls

| Input | On foot | In vehicle |
| --- | --- | --- |
| WASD | Move relative to view | W throttle, S brake then reverse, A/D steer |
| Mouse | Click for pointer lock, drag to orbit, arrows also turn | Free look with auto return |
| Shift / Ctrl | Sprint / crouch | — |
| Space | Jump | Handbrake |
| E | Enter, talk, deliver or shop | Deliver or shop, otherwise exit at low speed |
| F | Enter | Exit at low speed |
| X | Swap shoulder | Hold to look back |
| C / H | — | Chase distance / horn |
| Right mouse + left mouse | Focus and trigger a nonlethal vehicle stun pulse | — |
| R / V | Recharge / use medical kit | V uses kit |
| M | Full map, click a street to mark it while free | Same |
| P or Tab | Phone, jobs, bike and service routing | Same |
| Esc / Enter | Release pointer or pause / resume | Same |

The original bike is yours. Taking someone else's ride may trigger a report. Nearby patrols can detain you after sustained contact. The **+** on the map is Quay Service for repair, medkits and quick charging. Use the pause menu to change sound, graphics and radar orientation, return home for $35, save progress while safe or start a new game. Death, wreck and detention return you to Breakwater. A first delivery can be restarted there. Other jobs close on recovery.

## Scope and persistence

First Shift, repeatable dispatch activities, walking, riding, cars, traffic lights, crowds, pursuit, a service counter and local progression are playable. The larger campaign, interiors, firearms, weather and night cycle are outside this slice. Major structures block movement. Many decorative street props do not.

Successful jobs and purchases save locally. Reload restores cash, Trust, supplies, time, completion count and best times at the start street. Active contracts, vehicle locations and damage are session state. Settings use a separate local key. If browser storage is unavailable the game runs in session-only mode. The play area uses WebGL 2 and a desktop keyboard and mouse.

## Reproduce verification

- `npm test` runs the rules with Node's test runner and tsx.
- `node --import tsx benchmark.ts` runs six deterministic keyboard rides, ignores the warmup and reports simulation tick timing. It does not measure rendering.
- After a build, `npm run capture` uses Playwright and installed Edge (or set CHANNEL to chrome). Leave port 5860 free. It hosts the production files at a nested path on loopback and closes its browser and server on exit. It controls frame time for consistent input timing, drives through the tutorial with actual keyboard events, saves images under `oneshot/`, reloads and checks further activities and offline startup.

See [the report](ONESHOT-REPORT.md) for measured results and [asset credits](ASSETS.md) for licensing.
