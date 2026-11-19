# Breachline one-shot report

## Summary

Breachline is a browser FPS set on a fictional island relay platform rendered in Babylon.js. Account-free Practice runs 6v6 Team Clash with three rifle kits, a sidearm, two equipment types, and three earnable support actions. A match runs from kit selection through respawns, team results, locally saved XP, and requeue.

## Brief coverage

| System or acceptance criterion | Status | Evidence or scope |
| --- | --- | --- |
| Account-free Practice through results and requeue | Done | Quick drill and full match both use the same local match loop. |
| 6v6 Team Clash rules and overtime | Done | Eleven bots fill seats, assists award no team point, and tied games enter +5 overtime. |
| Online rooms, authority, result signing, requeue and reconnect | Not started | The fixed-step authority is embedded in the browser for Practice. |
| Movement and prediction | Partial | Walk, crouch, sprint, jump, mantle, ADS slowdown, and box collision run locally. Network prediction and reconciliation are outside the slice. |
| Weapon handling and damage | Partial | Four original builds implement cadence, staged ammo insertion, falloff, hit zones, sprint recovery and recoil. Penetration and five weapon profiles are outside the slice. |
| Equipment and support | Partial | Flux charge, Signal probe, Recon Sweep, Field Pod and a delayed area Pulse Array. Full equipment choices, destruction and team limits are outside the slice. |
| Momentum thresholds and support kill rule | Done | Headless tests cover 3/5/8 unlocks, death reset, one use per tier and support eliminations. |
| Death recap | Partial | Attacker, weapon, distance and recent incoming damage recorded by the simulation. No replay camera. |
| Spawn safety | Partial | Candidate ordering prioritizes occlusion within 36 m. A 10,000-position test samples one hostile in both exposed and sheltered scenarios. Live multi-enemy spawn performance is unmeasured. |
| Bot perception and tactics | Partial | Sight cones, occlusion, reaction, strafe, asymmetric lane routes, burst and reload behavior. Bots skip equipment and support. |
| Loadouts, progression and storage | Partial | Three fixed kits, saved settings, local match stats, rank XP and up to level 30. Attachments, perks, challenges and signed validation are outside the slice. |
| Relay Station K-17 | Partial | Three interlocking lanes, cover, coastal environment and a small climbable east gantry. Full interiors, underground service tunnel and measured traversal goals are outside the slice. |
| HUD and menu | Done | Lobby, kit and settings controls, minimap, feed, scoreboard, damage cues, health, ammo, support, results and pause. |
| Visuals, animation and sound | Partial | Procedural 3D art, directional shadows, animated characters, layered first-person poses and synthesized combat audio. Reload and equipment animation use whole-weapon poses. |
| Packet loss and latency tests | Not started | Practice has no network transport. |
| Hardware performance budget | Not started | Two quality modes are implemented. No target hardware benchmark or server measurements. |
| Failure and accessibility handling | Partial | Pointer Lock retry, pause on focus loss, WebGL 2 error, graphics-context recovery via reload, reduced view bob and volume controls. Full remapping and online failure states are outside the slice. |
| Original assets | Done | Asset provenance is listed in ASSETS.md. |
| Production delivery materials | Partial | Static build, source, rules, collision, unit tests, browser smoke script, and screenshots. Online deployment documentation and gameplay video are outside the slice. |

## Architecture

- **TypeScript and Vite** produce a static build with relative asset URLs. React owns the shell, menus, scoreboard, and HUD. The render loop keeps camera and view transforms out of React.
- **Simulation** uses a fixed 60 Hz step. `src/simulation.ts` owns authoritative Practice state including actor motion, bot decisions, weapon timing, damage, score, equipment and respawn. Its deterministic random sequence takes a seed. `src/content.ts` holds weapon profiles, map blocks and spawn anchors, and `src/geometry.ts` holds ray queries, movement collision and an A* grid derived from the map.
- **Rendering and audio** use Babylon.js over WebGL 2 and Web Audio. `src/art.ts` builds geometry, textures and atmosphere, and `src/renderer.ts` interpolates positions, renders infantry with a separate weapon camera, and consumes effects events. `src/audio.ts` generates and mixes sounds locally.
- **Client** input, interpolation, pause, rendering and UI publication live in `src/runtime.ts`. `src/main.tsx` persists the local profile and preferences using Web Storage.

## Verification

- `npm ci` installed 75 packages from the lockfile after deleting `node_modules` and `dist`. The final run used the workspace npm cache with offline mode and audit disabled. The preliminary install reported three advisories before Vitest was removed. Vitest passed the assertions during development, but its fork and thread workers later timed out starting on this Windows host. The final test script runs the assertions in-process with Node.
- `npm test` passed **16 tests, 0 failed** with the Node test runner. Coverage includes a full bot match, overtime, Momentum, reload timing, collision and 10,000 seeded spawn inputs.
- `npm run build` type-checked and emitted the production site in `dist/` with relative asset URLs. Vite completed in 23.71 seconds. It reported a large-chunk notice for the 1,496.60 kB main bundle, which compresses to 387.77 kB with gzip.
- `node tools/browser-check.mjs` passed an end-to-end Playwright run on installed Microsoft Edge at 1280 ? 720 with SwiftShader, serving `dist/` at `/play/gpt-6.2-sol-high/breachline/` on port 5720. It exercised pointer lock, WASD, scoreboard, firing and ammo, reload, ADS input, pause and resume, results, saved XP, and requeue. It reported no page or WebGL console errors. A second run with `node tools/browser-check.mjs --capture-only` refreshed the 1280 ? 720 gameplay capture for a clearer view of the central relay. Screenshots are in `oneshot/`.
- Chrome and Firefox, native GPU performance, competitive balance, full-length match timing in a browser, and network behavior were not verified.

## Assumptions and deviations

- Practice is the vertical slice. The default quick drill is sized for evaluation, and full Team Clash is selectable from the same lobby.
- A compact 86 × 76 m apron uses box collision and procedural grid navigation in place of Rapier, a baked navmesh, and a game server. The layout favors outdoor readability and fast contact.
- All three kits are available immediately. Profile levels award recognition without changing combat stats.
- The bots use the same weapon cadence and hit zones with a fixed damage reduction for pacing across difficulty levels. Difficulty changes reaction delay, aim accuracy, and burst timing.
- The procedural assets and audio trade production imports and recordings for a self-contained build. Settings and profile records use Web Storage in place of IndexedDB.

## Known issues and limitations

1. Practice only. Online matchmaking, transport, server authority and account services are outside the slice.
2. Content is limited to one mostly outdoor map and three fixed primary kits with a shared sidearm. The east gantry handrails are cosmetic.
3. Bots use line-of-sight gunplay and lane routing, with no team tactics, equipment use or support deployment. Combat tuning and hardware performance are unbenchmarked.

## Self-assessment

- **Playability 8/10.** The loop is complete and low-friction, with meaningful kit choices and quick recovery between fights.
- **Visual polish 7/10.** The relay, weather and HUD share a consistent visual direction, with procedural figures and weapon poses that remain visibly low-poly.
- **Brief fidelity 5/10.** The slice delivers a functional version of local Team Clash and Momentum, while most of the requested online and production content remains unimplemented.
