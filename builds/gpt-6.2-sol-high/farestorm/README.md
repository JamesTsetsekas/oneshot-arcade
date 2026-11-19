# Farestorm

Farestorm is a single-player 3D arcade taxi game set in Galeport. Pick a cab, run fares against a 60-second clock, and build Pulse to earn tips and charge Tailwind. Each delivery buys more time to hunt for the next passenger.

## Run it

Use Node.js 22.12 or later and npm.

```sh
npm ci
npm run dev
npm test
npm run build
```

Open the dev URL printed by Vite, normally `http://127.0.0.1:5770`. To deploy, serve the contents of `dist/` from any static host. Open the directory URL with its trailing slash, including when mounting under a sub-path. HTTPS or localhost enables the service worker and offline reload after the initial cache install. WebGL 2 and a desktop browser are required.

## Drive

| Input | Action |
| --- | --- |
| W / A / S / D or arrow keys | Accelerate, steer, brake and reverse |
| Space | Handbrake. Steer with it at speed to drift |
| Shift | Tailwind when charged |
| C | Cycle chase, far chase, and bumper cameras |
| Z / E / X or drag the view | Glance left, right, or back, or look freely |
| M | Expand or collapse the city map |
| Hold R while stopped | Recover at the last safe point for 3 seconds and up to 150 points |
| Esc | Pause or resume |

Standard gamepad bindings use RT/LT to drive, left stick to steer, A for drift, B for Tailwind, right stick to look, Y to look back, D-pad up/down for camera/map and Start to pause. The garage and pause menus use a keyboard or mouse.

Stop fully inside a fare ring. Green circles are short trips, amber diamonds are mid-range and pink stars are long. For the first ferry run, pull away along the waterfront, stop for Mika, and continue straight to the teal ring at Breakwater Ferry. The route card and map give directions around the road grid. Gold dashes mark optional cuts through blocks.

## In this slice

- Arcade Shift with three cabs and driver callsigns, three traffic densities, 22 pickup offers, 12 destinations, eight guest profiles and six cuts.
- Fixed-step driving with drift, jumps, collision recovery and traffic near misses. Varied style earns tips and Tailwind charge.
- Payouts, patience grades, bonus seconds, rank, best score, and immediate retry.
- Procedural 3D city, synthesized music and driving effects, text passenger radio, mute and reduced-motion settings.

World and shortcut data live in `src/world.ts`. Passenger and trip data are in `src/fares.ts`. Taxi tuning and fixed-step rules are in `src/sim.ts`, lane loops and following in `src/traffic.ts`, and score tables in `src/score.ts`.

The headless capture is reproducible with Playwright. In PowerShell, run `$env:PLAYWRIGHT_BROWSERS_PATH = (Join-Path (Get-Location) '.cache/browsers')` and `npx playwright install chromium`, then run `npm run capture` after building. It serves `dist/` under an arcade-style sub-path, drives a fare, and writes screenshots to `oneshot/`.
