# Skybreak implementation report

## Summary

Skybreak is an offline third-person Solo battle royale for one human and 23 simulated rivals. Its compact Highwake island centers on a rotating wind abbey, with an airborne insertion, shield and health management, caches, three weapons and a lethal contracting field. A separate practice range teaches the equipment and a results screen supports requeue and survivor spectating.

## Brief coverage

| System or acceptance criterion | Status | Scope |
| --- | --- | --- |
| Guest launch, practice and Solo entry | Done | Four regenerating targets, all three slice weapons, consumables and Enter-to-deploy. |
| 24-seat Solo lifecycle | Partial | Skiff route, manual jump, glide, landing, combat and winner. Bots begin on the ground. |
| Drop, loot, survive, results, requeue | Done | Playable offline from menu to elimination or victory. |
| Inventory and recovery | Partial | Five fixed slots, caches, three magazines, capped shared ammo, reload, Aegis, Reserve and healing. |
| Weapons and rarity | Partial | Pistol, automatic rifle and close-range scattergun. Fixed tiers and simplified hitscan. |
| Storm | Partial | Contraction, five escalating intensities, current/next map rings and a reachable final center. Continuous contraction replaces the production phase schedule. |
| Movement and camera | Partial | Shoulder swap, ADS, collision-aware camera, sprint energy, crouch, slide, jump and controllable sail. |
| Bot competition | Partial | Rival duels, sight checks, rotation, imperfect aim, death caches. No drop or loot planner. |
| World, content and assets | Partial | Four map locations, an approach road, moving wind machinery, original character and island geometry. |
| UX, spectating and results | Partial | Map, slots, kill feed, survival stats, survivor cycling, pause and requeue. |
| Audio | Partial | Synthesized combat, pickup, insertion and damage cues. |
| Accessibility and quality parity | Partial | Sensitivity, audio and shadows controls, named rarity, contextual text. Remapping and a full accessibility audit remain open. |
| Network latency, authority and reconnect | Not started | Local fixed-step simulation only. |
| Interest filtering and online spectating | Not started | No network transport or transmitted snapshots. |
| Streaming and late-cell handling | Not started | Entire compact island is resident. |
| Hardware and server performance benchmarks | Not started | No representative GPU or server measurements. |
| Identity, persistence and progression | Not started | Match state is transient. |
| Tooling and production artifacts | Partial | Source metadata, seeded simulation tests, UI smoke test and gameplay captures. Network lab and replay inspector are absent. |
| Originality and licensing | Done | Geometry, illustrations, chart and sounds are original. Sources and licenses are in ASSETS.md. |

## Architecture

Vite builds a static ES module application with Three.js and WebGL 2. World metadata and cover tests live in world.js, while sim.js owns match state, damage, equipment, bots, field progression and winner selection. The browser advances those rules at 30 Hz. The renderer uses batched character meshes, instanced scenery, a triangulated landscape, one sun, and procedural materials. art.js constructs models, chart.js draws the map, icons.js defines inventory art, and main.js connects input, camera, HUD, audio and match screens.

## Verification

- Ran `npm.cmd install --no-audit --no-fund` during development. Corrected a UTF-8 BOM that interrupted the initial Vite build.
- Removed workspace node_modules and dist, then ran `npm.cmd ci`, `npm.cmd test` and `npm.cmd run build` in order. The guarded sequence reached the production browser capture.
- `npm.cmd test` passed 14 tests with zero failures, including four independent match seeds, stable winner selection, collision, shield order, item timing, cache range, fire cadence, sprint/slide and target respawn.
- `npm.cmd run build` produced dist/index.html and relative, hashed engine, game and stylesheet assets.
- `node verify.mjs` served the production build under /arcade/test/skybreak/ on port 5650. Chromium exercised launch, glide, loot, firing, map, pause, practice healing and re-entry. Captures include menu, descent and on-foot gameplay at 1280 × 720.
- A full-match recording was attempted with `node verify.mjs --record`. Final video completion was not confirmed. The simulation tests verified match termination separately.
- Firefox, Edge, Safari, actual hardware frame budgets, audio playback quality and a human-played victory were not verified.

## Assumptions and deviations

The slice favors short offline Solo matches. The playable island is roughly 230 m across and each ground match resolves within 200 simulation seconds. A starting pistol makes every landing viable. Static building shells and simplified cover tests replace interiors and a general physics engine. Three.js, JavaScript and a DOM HUD replace Babylon.js, strict TypeScript, Rapier and React.

## Known issues and limitations

1. Bot navigation uses local steering and can stall at obstacles. Bots lack the human inventory economy.
2. The compressed island, three weapon types and fixed slots limit loadout and route variety. Advanced traversal and supply events are absent.
3. Multiplayer, persistence, streaming and hardware performance certification remain outside this build. Software rendering can slow simulation time.

## Self-assessment

- **Playability 7/10.** Short matches, a practice range and requeue support repeated play, although bots have limited tactics.
- **Visual polish 7/10.** The original abbey, wind-sails, equipment and flight-map HUD give the slice a coherent identity, with simple geometry and animation.
- **Brief fidelity 5/10.** The offline Solo loop covers insertion through results, while much of the production networking, traversal and content breadth remains open.

