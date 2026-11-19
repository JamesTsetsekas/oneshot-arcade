# Meridian Run

## Summary

Meridian Run is an original third-person driving sandbox in the working harbor of Port Meridian. Rowan starts with a motorcycle delivery and takes a second job to copy a port ledger and evade Harbor Patrol. The district stays open for courier contracts, vehicle service and exploration.

## Brief coverage

| System | Status | Scope |
| --- | --- | --- |
| Launch, tutorial and resume | Done | First Shift covers mount, drive, exit, handoff and checkpoint rewards. |
| Movement and combat | Partial | Jog, sprint, crouch, jump, aim, stun coil, damage and retry. |
| Vehicles | Partial | Five handling profiles, braking, reverse, handbrake, damage, stall and repair. |
| Traffic and pedestrians | Partial | Street loops, intersection holds, obstruction braking, sidewalk routes, witnesses and flight. |
| Alert and arrest | Partial | Delayed reports, five thresholds, capped road patrol, search, cooldown and fines. |
| Story and activities | Partial | First Shift, Lost Manifest and rotating courier contracts. No racing, recovery or replay. |
| World and streaming | Partial | Sixteen blocks, market, seafront, tram and docks. No interiors or background streaming. |
| UI and controls | Partial | Map, waypoints, search area, captions, mute, sensitivity and reduced camera motion. |
| Progression and saves | Partial | Cash, Trust, service and versioned checkpoint saves with a backup. |
| Static hosting and offline | Done | Production sub-path and offline checkpoint resume verified in Chromium. |
| Original visuals and sound | Done | Procedural architecture, vehicles, figures, interface and synthesized sound. |
| Time, weather and radio | Partial | Fixed afternoon and a short synthesized score. |
| Performance and tooling | Partial | Batching, instancing, distance culling and a scripted capture route. No hardware benchmark. |

## Architecture

Strict TypeScript runs gameplay at 60 Hz. Babylon.js renders a WebGL 2 district with batched city blocks and instanced figures and vehicles. HTML, CSS and Canvas 2D provide the interface. District data drives geometry, routing and footprint queries. The Alert module tracks evidence and response, a mission graph consumes typed events, and versioned snapshots preserve progression. Vite emits the relative production bundle and precache list. Node test verifies rules and Playwright drives the capture.

## Verification

- After deleting the workspace's node_modules and dist, `npm ci` installed 69 packages on Node 22.12.0.
- `npm test` passed all 11 simulation and rules tests, with 0 failures. The suite exercises tutorial driving, mission rewards, Lost Manifest dispatch and escape, witness timing, service costs and save recovery.
- `npm run build` passed TypeScript checking and produced dist/index.html, a 1,195.46 kB main JS bundle (294.78 kB gzip) and a hashed asset precache list.
- `npm run capture` served the final dist build on port 5760 at /play/gpt-6.2-sol-high/meridian/. Headless Chromium 159.0.8154.6 using WebGL 2 and SwiftShader verified title, bike throttle and exit, First Shift and the 160 CR reward, the full map, Lost Manifest acceptance, online resume, and offline resume. The final run had no page errors or failed HTTP responses.
- The actual production gameplay capture is oneshot/screenshot.png at 1600 × 900. Additional title, on-foot and map captures are in oneshot/.
- Lost Manifest completion and courier payouts were verified in the simulation suite. A browser playthrough of the second mission, separate Edge and Firefox runs, physical input testing, PWA installation and hardware performance measurements were not performed.

## Assumptions and deviations

- Two jobs and rotating courier work fit a condensed 320 × 320 m district. Story and shop interactions use outdoor kiosks.
- A recorded gate-camera sighting starts the ledger escape. Pulse combat is nonlethal and can draw reports.
- Planar arcade dynamics and footprint queries replace Rapier and raycast suspension. Versioned local storage with a backup replaces IndexedDB.

## Known issues and limitations

1. The story ends after two jobs. Courier delivery is the sole repeatable activity, and all interactions are outdoors.
2. Lightweight AI can stack traffic behind obstacles. Patrol has no foot units, roadblocks or disguise recognition.
3. Reload restores progression and earnings while resetting position, inventory, vehicles and settings. Target-hardware performance remains unverified.

## Self-assessment

- **Playability 8/10.** A short tutorial leads into a complete two-job arc, with some abrupt entry and traffic behavior.
- **Visual polish 7/10.** The harbor has a consistent palette and distinct landmarks, with rigid animation and repeating facades.
- **Brief fidelity 6/10.** The core systems share one city and use the requested WebGL renderer, with a smaller world and simpler simulation.

