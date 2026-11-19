# Last Protocol one-shot report

## Summary

Last Protocol is a local 5v5 tactical FPS set in the two-vault Aperture Annex. The player can buy equipment, secure space with a Veil, arm or disarm the Cipher, and follow teammates after death. A complete match switches sides and leads to a debrief with a round log, personal record and team cash chart.

## Brief coverage

| System or acceptance criterion | Status | Coverage |
| --- | --- | --- |
| Match flow and side swap | Done | Complete local buy, action, post-arm, recap, side swap, overtime and result flow using the quick ruleset. |
| Ten browser clients and service-backed results | Not started | One local player and nine in-process bots. No lobby service, persistence, matchmaking, rating or reconnect. |
| Economy and inventory | Done | Purchases, refunds, invalid request rejection, rifle drops and recovery, survivor carryover, tiered awards, arm bonus and balance cap. |
| Cipher objective | Done | Both vaults, carrying, drop and recovery, uninterrupted arm/disarm, kit timing and timed breach. |
| Movement, weapon and damage rules | Partial | Fixed-step running, walking, crouch, jump, cadence, recoil, spread, reload, three hit zones, vest and range falloff. Wall penetration and additional hit zones are deferred. |
| Equipment breadth | Partial | Four weapons, vest, kit and one bouncing Veil canister. |
| Aperture Annex and map analysis | Partial | Two distinct vaults, three lanes, connectors, signs and tactical map. Four route checks and central spawn sightline check. No full movement and ballistic audit, playable gantry or crawl passage. |
| Bots and information | Partial | Seeded lane assignment, grid navigation, sight and smoke perception, reaction delay, shooting, spike recovery, arm and retake. Hearing-driven planning, radio, utility and advanced coordination are deferred. |
| Spectator and HUD | Done | Living-teammate camera, ally-only tactical map, basic roster, combat feed, health, ammunition, score and objective cues. |
| Settings and accessibility | Partial | Persistent sensitivity, volume, reticle color and dynamics, captions, reduced motion and flash, and bot difficulty. No rebinding or full accessibility parity audit. |
| Visual assets and audio | Partial | Original procedural map, operator and equipment meshes, UI assets, and synthesized spatial cue mix. No full rig, LOD or sample pipeline. |
| Network budgets, jitter and integrity | Not started | No network simulation, anti-cheat, latency lab, signed results or reconnect. |
| Target framerate and server load | Not started | No representative client benchmark or dedicated server performance run. |
| Replay and recorded match | Not started | Equal-seed determinism is tested. No replay format or full-match recording. |
| Original content and delivery | Done | Original visuals and audio, asset attribution, reproducible build, simulation tests and relative asset paths. |

## Architecture

TypeScript keeps the 64 Hz simulation separate from rendering and DOM updates. Vite emits a static relative-URL bundle. Babylon.js provides WebGL 2 cameras, meshes, materials and draw batching. The project uses the DOM and Canvas 2D for requisition, tactical HUD and debrief, and Web Audio for positional synthesized effects.

| Module | Responsibility |
| --- | --- |
| `src/content.ts` | Versioned match timings, prices, weapon and recoil data |
| `src/map.ts` | Authored collision blocks, vaults, callouts, ray tests and route graph |
| `src/simulation.ts` | Match state, inputs, economy, bot perception and movement, combat, equipment and objective |
| `src/annex.ts`, `src/field.ts` | Environment construction, first-person camera, operators, weapons, traces and smoke |
| `src/main.ts`, `src/styles.css`, `src/audio.ts` | Input and pointer lock, HUD and menus, preferences, spatial audio |
| `tests/simulation.test.ts`, `tools/verify-browser.mjs` | Deterministic rules fixtures and production browser smoke test |

## Verification

- Removed the workspace's `node_modules` and `dist`, then ran `npm ci` under Node.js 22.12.0 and npm 11.4.2. Install completed with 70 packages added and zero reported vulnerabilities.
- `npm test` passed all 16 simulation tests. The fixtures cover purchasing and refunds, both vaults, both disarm timings, round resolution, route traversal, reload and damage, weapon recovery, Veil occlusion and repeatable bot matches through the final result state.
- `npm run build` passed TypeScript checking and generated `dist/index.html` plus 29 assets, 1,588,619 bytes on disk. Vite warned that the largest minified chunk exceeds 500 kB.
- `npm run verify:browser` completed in headless Microsoft Edge 157.0.4341.60 with SwiftShader at 1280×720. It loaded the production bundle under `/play/gpt-6.2-sol-high/protocol/` and verified settings, requisition and refund, mouse capture, firing, reload, roster, tactical map, movement to Turbine, holding E to arm, the armed HUD, and pause. `oneshot/screenshot.png` shows the live approach to Turbine. `oneshot/arming.png` and `oneshot/armed.png` show the interaction and its result.
- The browser check covered part of a local match. The full match, side swap and result were verified in the simulation. Firefox, Safari, hardware frame-rate targets and multiplayer behavior were unverified.

## Assumptions and deviations

- Local Cipher Breach is the vertical slice. One human loads straight into a match against or alongside bots. Running the simulation in-process keeps deployment static.
- The quick ruleset uses 14 seconds to buy, 85 seconds for action, a side swap after 3 rounds and a first-to-4 result with a two-round margin or a 9-round cap. Arming, breach and disarm timings follow the brief.
- Lightweight collision and authored navigation use shared map boxes and a two-meter route grid. The slice uses Babylon.js primitives and a DOM interface instead of Rapier, React or imported model assets.

## Known issues and limitations

- Multiplayer, persistence and competitive integrity services are absent.
- Bots rely on line of sight and lane routes. They can stall in cover and lack coordinated utility, hearing and save calls.
- The arsenal and map mechanics are smaller than the brief. There are four weapons, one smoke utility, and no wall penetration or playable vertical routes.

## Self-assessment

- **Playability 7/10.** The match has meaningful equipment and objective decisions, with limited bot coordination.
- **Visual polish 7/10.** The terminal, tactical HUD and vault signage share a distinctive palette, with primitive models and simple lighting.
- **Brief fidelity 6/10.** The slice preserves rounds, economy, high lethality and the Cipher, with local-only play and reduced map and equipment breadth.
