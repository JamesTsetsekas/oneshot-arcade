# Skybreak — Oneshot Arcade

## Summary

Skybreak is an offline third-person Solo battle royale with one human and 23 simulated pilots on a compact version of the Highwake. The player can practice, choose a drop, glide, loot, fight, recover, follow shrinking fields, spectate after elimination and requeue. Babylon.js renders original low-poly scenery and characters, with React overlays and synthesized Web Audio.

## Brief coverage

Status describes the requested production system. A partial row identifies the subset that shipped.

| System or acceptance criterion | Status | Evidence or gap |
| --- | --- | --- |
| Browser launch, guest Practice, transition into Solo | Done | No account required. Practice has regenerating targets, guns, consumables, a grapple and a Quick drop action in the pause menu. |
| Solo match and requeue | Done | 24 actors, no Solo respawns, placement and winner resolution, replayable local rounds. |
| Queue, staging, skiff and descent | Partial | Three-second skippable countdown on the skiff, one route, voluntary or forced exit, freefall and early or automatic sail. No matchmaking or staging pier. |
| World and level design | Partial | Six named clusters on roughly 320 m of traversable island, satellite caches, windmills, paths, rocks and trees. Houses are exterior cover. |
| Camera, controls and movement | Partial | Shoulder change, aim zoom, cover trace, sprint and stamina, crouch, slide, jump, shallow water movement, grapple and updraft. No zipline, ascender, dedicated mantle, swim animation or fall damage. |
| Shields, heals, damage and recovery | Done | Health, timed Aegis regeneration, reserve, timed items, slot-change cancellation and damage-interruptible Trauma Kit. |
| Combat, ballistics and rarity | Partial | Seven hitscan weapons, seeded dispersion, cadence, reloads, recoil, pellets, falloff, body zones, melee and five tiers. No rail, launcher, projectile model or attachments. |
| Inventory, pickups and utility | Partial | Five slots, keyboard swap and drop, three capped ammo pools, four restorative items, grapple and basic comparisons. No split stacks, ammo dropping, mist, echo or wind orb. |
| Loot distribution | Partial | Seeded floor sockets, resonance chests, player drops and one high-value supply pod. No locker, caravan or consolidated death container. |
| Calmfield / Riftstorm | Partial | Seven timed stages including moving field and final collapse, escalating health damage, current and next rings, direction and distance. Short timings and a small set of authored end areas. |
| Bots | Partial | Seeded drop plans, loot, line-of-sight tests, aim scatter, strafing, healing and rotation. No navigation mesh, sophisticated cover selection or sound memory. |
| HUD, map, inventory, results and spectator | Partial | Compass, map marker, field, counters, feedback, placement, damage, accuracy, travel and survivor follow. No assist tally, replay map or report flow. |
| Art, animation and effects | Partial | Custom pilot rig and palette variants, sail, skiff, weapon shapes, animated turbines, stylized storm and terrain shadows. Limited poses and cosmetic variety. |
| Audio | Partial | Procedural positional combat effects, footsteps, pickup and recovery sounds and an aerial motif. No full score, portal acoustics or captions. |
| Settings, accessibility and visual parity | Partial | Volume, sensitivity, FOV, kick and resolution. Shared cover geometry, text and rarity symbols. No rebinding, dedicated colorblind palettes, caption mode or automated parity check. |
| Local simulation authority | Partial | Fixed-step in-page rules own bots, loot, field, cooldowns, damage and victory. No remote authority. |
| Network, latency, reconnect and interest filtering | Not started | No WebSocket server, reconciliation, lag compensation, packet-loss testing or remote spectator traffic. |
| Streaming and missing collision | Partial | Full lightweight collision and visual geometry created before play. No streamed bundles or late-arrival conditions. |
| Rendering and tick performance targets | Partial | Batches, visibility checks, nearby loot and lower resolution available. Hardware budgets unmeasured. |
| Profiles, mastery, services and operations | Not started | Session-only state without identity, storage, anti-cheat backend or telemetry. |
| Original assets and IP boundary | Done | Procedural geometry, original graphics and synthesis, licensed local fonts. Credits in ASSETS.md. |
| Automated tools and production artifacts | Partial | Static build, rules tests, seeded simulations, production capture script and stills. No replay inspector, content hash pipeline, network lab, threat model or full-match recording. |

## Architecture

TypeScript strict checking and Vite produce a relative-URL static bundle. The simulation imports no browser APIs. A fixed 1/30 second update consumes held keys and one-shot actions. React renders the menu and periodic HUD updates while the frame loop owns rendering and input. A local match can run entirely under Node for tests.

- `world.ts` holds the height function, prop metadata, collision proxies, loot sockets, vents and segment tests. Rendering and gameplay use the same coordinates.
- `content.ts` holds the rules version, tier tables, weapon stats, item limits and field schedule. `sim.ts` owns match lifecycle, movement, AI, combat, inventory and the signal queue.
- `mesh.ts`, `island.ts` and `models.ts` construct colored mesh batches, shaders, a projected sun mask and articulated pilots. `render.ts` manages Babylon.js, cameras, actor poses, nearby item models and transients.
- `main.tsx`, `icons.tsx` and `map.tsx` implement input, menus, HUD, map and inventory. `sound.ts` synthesizes signals in Web Audio.
- `sim.test.ts` exercises the rules without drawing. `verify.mjs` mounts the production directory at a nested URL and drives Chromium.

## Verification

Node v22.12.0 and npm 11.4.2 on Windows. Tool setup included `npm install --no-audit --no-fund --fetch-retries=2`, setting `$env:PLAYWRIGHT_BROWSERS_PATH="$pwd\.browsers"` and running `node .\node_modules\playwright\cli.js install chromium --only-shell`. I also ran `node .\node_modules\typescript\bin\tsc --noEmit`, `npm run build` and `npm run capture -- --fast` during iteration. PowerShell/npm consumed the fast flag, so that earlier run exercised the full then-current browser script.

The first rules run passed 13 of 14 tests. A next circle could extend beyond its parent. I bounded center travel by the change in radius before the moving endgame, adjusted bot pacing and repeated the suite.

For the final run I verified the resolved workspace paths and deleted node_modules and dist with PowerShell Remove-Item before running the following commands in order.

| Command | Observed result |
| --- | --- |
| `npm ci` | Exit 0, 108 packages installed. |
| `npm test` | Exit 0, 14 passed, 0 failed, 0 skipped. Includes simulated winner resolution and bounds tests over 24 field seeds. |
| `npm run build` | Exit 0, strict type check and Vite 6.4.6, 279 modules, dist/index.html 0.58 kB, primary JS 1,152.76 kB or 303.56 kB gzip. |
| `npm run capture` | Exit 0, Playwright Chromium headless with SwiftShader, 1280 × 720, WebGL 2, nested path /play/gpt-6.3-astra-high/skybreak/ on 127.0.0.1 port 5850. |

The final browser check opened the menu and Practice, fired for 150 displayed damage, used a Med Injector to go from 76 to 100 health, opened inventory and map, launched Solo, jumped, deployed and reached the ground with the pistol. The script closed Chromium and the temporary server. The primary gameplay still is [oneshot/screenshot.png](oneshot/screenshot.png) from Practice. Additional captures show [the skiff](oneshot/skiff.png), [gliding](oneshot/sail.png), [Solo after landing](oneshot/solo.png), [inventory](oneshot/inventory.png), [map](oneshot/map.png) and [menu](oneshot/menu.png).

Seeded soak results use an idle human input stream with automatic spectator continuation. The tests check that all actors land and exactly one survivor remains.

| Seed | Simulated seconds | Phase | Human placement | Winner |
| --- | ---: | ---: | ---: | --- |
| 1 | 129 | 5 | 6 | Marlin |
| 27 | 112 | 4 | 5 | Moss |
| 631 | 115 | 4 | 5 | Flick |

A separate test advanced the storm through final collapse. The browser run did not play a full human match to victory, spectate to completion, or test every control. Only headless Chromium was checked. Desktop Chrome, Edge, Firefox, Safari, real hardware frame rates, input latency and audio quality remain unverified.

## Assumptions and deviations

The delivery priority was an immediately playable, single-player static slice. I chose a compact island and a roughly three-minute maximum field schedule to keep encounters close together. Matches can end much earlier. Each pilot receives a basic sidearm on first landing to prevent an empty drop from ending a run without a fight. The map, loadout and pause menu freeze local play. On death the match waits at results until the player chooses to spectate or leave.

Lightweight collision math replaces Rapier. Procedural generation replaces imported models and streamed asset cells. The local rules engine runs on the main thread. A player may carry five weapons if desired. The grapple can pull toward an aim point in empty space within its range. Bots and players share weapon tables, while bots have extra delay and aim error.

## Known issues and limitations

1. The game is offline. It has no human multiplayer, account persistence or network protections.
2. The compressed settlements reuse layouts. Exterior collision boxes simplify rooflines and props, so sightlines and visible edges can disagree. Local steering can leave bots caught on corners or taking poor storm routes.
3. Traversal, gear, presentation and accessibility are subsets of the production brief. The short field schedule favors quick decisions. The three sample matches ended before the moving phase.
4. Geometry is prepared synchronously. Startup and software rendering can be slow. The reduced resolution option is manual, and the simulation caps long frame catch-up. Fallback mouse look is bounded by the window if pointer lock is denied.

## Self-assessment

- **Playability 8/10.** Both modes support the intended interactions and simulation tests reach a winner, though bot positioning and short rounds need more human tuning.
- **Visual polish 8/10.** The illustrated terrain, pilot, interface and animated machinery read coherently in captures, with some repetitious architecture and simple motion.
- **Brief fidelity 6/10.** The Solo loop and many core rules are present, with major gaps in network architecture, map scale, traversal, gear and production validation.
