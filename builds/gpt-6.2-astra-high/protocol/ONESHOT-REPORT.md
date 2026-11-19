# Last Protocol — Oneshot Arcade report

## Summary

Last Protocol is a static, offline-capable 5v5 first-person practice match in an industrial research annex. One human plays alongside four bots, buying equipment, attacking either of two vaults and defending after the side swap. The first team to three rounds wins, with spectator play after death and an end-of-match round history.

## Brief coverage

| Brief system or acceptance target | Status | Evidence and boundaries |
| --- | --- | --- |
| Playable practice match, halves, result and return | Done | Five seats per team, one life, side swap after two rounds, local result and return to briefing. |
| Ten human clients, queues, warmup, competitive overtime | Not started | Local simulation only. |
| Economy fixtures and purchases | Partial | Balance, purchase gates, loss streak, personal rewards, survival equipment, cap and side reset. No refunds, teammate buys or gun drops. |
| Cipher carry, arm, defend, disarm and discharge | Partial | Both sites, interrupted interaction, both defuse timings, carrier death and recovery, post-arm wipe rules. No voluntary drop. |
| Movement, collision, accuracy and repeatable combat | Partial | Fixed-step acceleration, crouch, jump, movement spread, seeded recoil, two hit regions, limited magazines and reload. No penetration or network rewind. |
| Arsenal, armor, kits and utility | Partial | Two rifle profiles, sidearm, vest, kit and immediate pulse scan. No grenade flight or other utility families. |
| Aperture Annex and automated map analysis | Partial | Two vaults, sloping entry, cover, callouts, signage and navigation graph. Tests cover spawns, sample occlusion and paths to both vaults. Full geometry parity and route-timing audit outstanding. |
| Bot perception and team behavior | Partial | Sight checks, target reacquisition, route following, site holds, plants, dropped Cipher pursuit and retakes. No team blackboard, sound inference or save planner. |
| Local first-person spectator | Done | Cycle surviving teammates after elimination, no free camera. |
| HUD, legal radar, match presentation | Partial | Health, armor, ammo, alive counts, score, time, objective, local radio, roster, tactical map, coarse pulse contacts and result timeline. No replay or detailed performance breakdown. |
| Fog-of-war across network and reconnect | Not started | Local runtime has access to complete simulation state. Network privacy and adversarial clients were outside the slice. |
| Authoritative multiplayer, prediction and latency lab | Not started | No room service, transport, reconciliation, jitter tests or reconnect. |
| Identity, rating, durable results and moderation | Not started | No accounts, backend services, progression or signed results. |
| Original environment, operator and weapon assets | Partial | Authored modular geometry, wayfinding, uniforms, gloves, viewmodel, mechanical rim, materials and decals. No skinned rigs or full weapon art set. |
| Tactical audio | Partial | Synthesized firing, footsteps, reload, hits, objective beeps and scan cue; no HRTF or room acoustics. |
| Accessibility, settings and visibility parity | Partial | Persistent mute and sensitivity; objective information appears visually. Key rebinding, crosshair editor, reduced motion and colorblind presets are absent. |
| Client and server performance budgets | Not started | No hardware percentile benchmark or ten-client network load test. |
| Originality and asset licensing | Done | Original code-drawn assets and synthesized sounds catalogued in ASSETS.md. |
| Production and QA artifacts | Partial | Static build, source, rules tests, nested-path browser smoke test, real screenshots, asset register and run instructions. No fleet guide, replay viewer, latency lab or full-match video. |

## Architecture

Vite bundles the ES modules and Three.js renderer as a relative-path static site. The deterministic local Match owns health, balances, weapons, seats, objective and phase transitions and advances at 64 simulated steps per second. A seeded generator supplies combat variation. Browser input is sampled into movement and action intents; pose and loadout selection are local. It is a single-process practice implementation.

- **simulation.js** contains item prices and weapon profiles, purchases, movement, hitscan, bot decisions, objective transitions and match scoring.
- **world.js** supplies shared cover volumes, floor elevation, zones, callouts, obstruction queries and a grid-based route graph.
- **renderer.js** builds the architecture and operator meshes, merges static geometry by material, projects labels and renders the first-person weapon in a separate pass.
- **main.js, index.html and style.css** implement pointer lock, menus, the map, match HUD, audio synthesis and result screen.
- **tests/rules.test.js and verify.mjs** check rules and exercise the production browser entry point.

## Verification

- Used Node v22.12.0 and npm 11.4.2. Removed the project-local node_modules and dist before final installation and build.
- `npm ci` installed 64 packages and audited 65. npm reported one moderate and one high dependency advisory. No audit fix was applied.
- `npm test` passed all 12 tests with zero failures, including both vaults, both disarm timings, interrupted interaction, dropped Cipher transfer, cover, reloads, purchases, halftime and a complete unattended match.
- `npm run build` transformed ten modules and finished in 11.96 seconds. Vite emitted dist/index.html (1.89 kB), CSS (7.97 kB) and JavaScript (521.94 kB, 138.27 kB gzip), with a chunk-size warning.
- `npm run verify` exited successfully with zero page errors. The gameplay and briefing screenshots are 1440 × 900. The gameplay capture shows the opening attack three simulated seconds after deployment.
- Browser checks use the locally installed Playwright Chromium headless shell with software WebGL. The harness binds 127.0.0.1:5630 and serves dist under /arcade/practice/protocol/. It enters the briefing, purchases armor, deploys, sends movement input, captures real gameplay, fires, validates a reload and opens the tactical map. It closes its own browser and server on exit.
- First-pass verification exposed a Windows UTF-8 BOM in package.json and a Playwright browser-path initialization ordering issue. Both were corrected before final verification.
- No sustained FPS, hardware GPU timings, physical mouse feel, Firefox/Edge/Safari tests, network tests or recorded human playthrough were measured. The whole-match test runs the simulation without rendering.

## Assumptions and deviations

Practice is the shipped mode. The first-to-three format and ready-paced buy screen shorten the session and give players time to read. Everyone starts a round with a rifle and sidearm; opening funds are 2,100 credits. Surviving purchases carry, while ammunition is replenished between rounds. Bot inventories are issued. The pulse item is an instant short-range scan returning quantized contacts. The rifle focus view changes field of view. Three.js, JavaScript, a geometry-query collision model and DOM UI substitute for Babylon.js, TypeScript, Rapier and React.

## Known issues and limitations

1. Multiplayer, online authority, reconnect, competitive services and replay persistence are absent.
2. Bot tactics use visibility rays and discrete waypoints. They can bunch up, overlook vertical occlusion details or settle into prolonged exchanges. Agents do not use purchased utility.
3. Ballistics and inventory are simplified. There is no wall penetration, physical grenade simulation, dropped gun pickup or full arsenal. Decorative architecture and the flywheel do not all participate in movement collision.

## Self-assessment

- **Playability 7/10.** One-life rounds, purchases, objective pressure, spectating and a complete result make a coherent short match, with limited tactical variety from the bots.
- **Visual polish 7/10.** The turbine landmark, signage, layered HUD and articulated viewmodel give the annex an identity, while operators and environmental materials remain visibly procedural.
- **Brief fidelity 5/10.** The practice slice preserves the central rules and timing, but the authoritative ten-client architecture and much of the MVP breadth are absent.
