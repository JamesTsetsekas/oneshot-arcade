# Breachline

Deploy to Relay Station K-17 for a local 6v6 first-person team match. Select one of three primary field kits, then choose the short 35-point drill or regulation 75-point match. Eliminate hostile Cinder operators, earn a Recon Sweep with three eliminations in one life, respawn with your squad, and collect field XP at match end.

## Running locally

Use Node 22.12 or later and npm. Run these from the project root.

```sh
npm ci
npm run dev
npm test
npm run build
```

The development server uses port 5620. Serve the contents of dist from a static host at any URL prefix. Desktop keyboard, mouse and WebGL 2 are required.

## Controls

| Input | Action |
| --- | --- |
| WASD / mouse | Move / aim |
| Left / right mouse | Fire / aim down sight |
| Shift / C or left Ctrl | Hold sprint / crouch |
| Space | Jump or mantle low cover while moving forward |
| R / F | Reload / melee |
| 1 / 2 or mouse wheel | Primary / sidearm |
| G / Q | Fragmentation charge / short signal pulse |
| 4 | Deploy earned Recon Sweep |
| Tab / Escape | Roster / pause and settings |
| M while down | Cycle field kit for next spawn |

Click for each shot with the Mesa and P9. The Jackal and Kestrel are automatic. Mint indicators mark allies. Recent gunfire and signal pulses expose enemies on the radar. Each elimination scores one team point. The results screen records XP locally and offers requeue. The pause screen includes look sensitivity and sound volume.

## Browser check

Build, install Playwright Chromium with `npx playwright install chromium --only-shell`, then run `node verify.js`. It serves the production files under a nested URL, exercises controls, captures gameplay, waits for match completion and tests requeue.
