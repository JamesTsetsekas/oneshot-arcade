# Skybreak

A no-build battle royale that runs entirely in the browser. You and 23 bots leave a sky pier on a skiff, freefall onto a 1.2 km island called the Highwake, open a wing-sail, scavenge weapons and stay inside the shrinking Calmfield until one player is left. There is no backend: the match server runs in a Web Worker on your own computer.

## Run it

Needs Node 22.12 or newer, and desktop Chrome or Edge with WebGL 2.

```sh
npm ci
npm run dev      # http://127.0.0.1:5950
npm run build    # static site in dist/, works from any sub-path
npm test         # headless simulation and rules tests
```

Open the built game through any static web server. `npm run preview` serves it on port 5951.

## Controls

| Action | Key |
| --- | --- |
| Move, sprint, jump or mantle | W A S D, Shift, Space |
| Crouch, or slide while sprinting | C or Ctrl |
| Fire or use item, aim | Left mouse, right mouse |
| Reload, melee, utility | R, F, G |
| Pick up, open, ride a zipline or ascender | E (hold to swap when full) |
| Slots | 1 to 5 or mouse wheel |
| Inventory, full map, marker | Tab, M, middle mouse |
| Wing-sail, swap shoulder, free look | Z, X, Alt |
| Ready up on the pier, pause | Enter, Esc |

Every key can be changed in Settings. Prefer C for crouch: browsers reserve Ctrl+W for closing the tab. The page asks before closing during a match, but it cannot block the shortcut.

## What is in the slice

- Solo Quick Drop with 24 seats, three bot difficulties, and full or swift pace.
- Practice Range with every weapon and item, moving targets, a traversal course and a nine-step checklist.
- Six named locations and smaller landmarks, with ziplines, ascenders, air vents, swimming, mantling and a grapple.
- Nine weapons in five rarities, four ammo types, eight consumables and utilities, chests, lockers, supply capsules and a caravan drone.
- Eight storm phases, spectating, match results, career history and cosmetic unlocks.
- Quality presets, key remapping, captions, visual sound cues, a colourblind palette, reduced motion and reduced flashes.

## Tools

| Command | Purpose |
| --- | --- |
| `npm run e2e` | Plays the production build in headless Chromium from a sub-path |
| `npm run bench` | Frame pacing in Aerie Market combat and a late field |
| `npm run capture -- <folder> <seed> <x> <z>` | Screenshots of automated play |
| `npm run soak -- 4 standard` | Complete bot matches with pacing and tick cost |
| `npm run report:loot`, `npm run report:storm` | Loot and storm simulation tables |
| `npm run host` | Optional LAN server on port 5955. Open the game with `?server=ws://127.0.0.1:5955` |

The browser tools need a Chromium that Playwright can launch: `npx playwright install chromium`, or set `CHROMIUM_PATH`.

Useful URL options: `?seed=7` fixes the match seed, `?lab=120,25,1` simulates 120 ms round trip, 25 ms jitter and 1% loss, and `?debug` exposes the game object to the tools.
