# Shardfront · Oneshot report

## Summary

Shardfront is an original 3D skirmish RTS on Glass Ravine with two factions, three AI difficulties, and action-guided training. Players gather Prism and Flux, expand, research, fight over Watch Pylons, and destroy the enemy headquarters. The static build uses procedural art and synthesized audio and supports rematches and local replays.

## Brief coverage

| System | Status | Evidence |
| --- | --- | --- |
| Static startup and WebGL 2 recovery | Done | Nested URL, loading shell and context-loss UI. |
| Training scenario | Partial | Eight action checks lead to the HQ objective in an Easy match. No dedicated campaign scenario. |
| Skirmish core loop | Done | Both factions can gather both resources, expand, research, cross the ravine and win. Supply blocking and 40-unit orders were tested. |
| Faction rosters and abilities | Partial | Fourteen mobile roles and twelve structures. Distinct weapons, movement and passives, with a subset of active abilities. |
| Glass Ravine and objectives | Partial | Three crossings, two Watch Pylons, sight-blocking brush, expansions and overtime reveal. No destructible barriers or salvage pods. |
| Map fairness | Partial | Mirrored expansion distances and reserves tested. Sight-line and choke-width tolerances unverified. |
| Fog and scouting | Partial | Sight-gated live enemies, last-known structures and AI unit memory. Visual fog is approximate. |
| Controls and camera | Partial | Selection, queues, groups, rally, minimap, camera and keyboard orders. Full remapping and all scaling permutations remain open. |
| Replay and rematch | Done | Periodic replay hashes match in tests and terminal hashes agree in Chromium. |
| AI | Partial | Three difficulty profiles with rule-based economy, composition, scouts, attacks and retreat. Worker evacuation and full squad hierarchy are absent. |
| Navigation and benchmark | Partial | Dynamic A*, local separation, formations and 220-unit CPU test. No flow fields, worker pathing, or measured GPU target. |
| Visuals and audio | Partial | Original instanced 3D models, FX, positional cues and score. No glTF pipeline, LODs or voice library. |
| Results and progression | Partial | Stats, timeline, graph, settings, and browser-local replays. No IndexedDB or mastery cosmetics. |
| Original assets and provenance | Done | Original art and sounds documented in ASSETS.md. |
| WebGPU and multiplayer | Not started | Local versioned command interface is ready for future transport work. |

## Architecture

TypeScript and Vite produce the static build. The 20 Hz simulation owns quantized positions, economy, fog, navigation, combat and victory, and both AI and player orders use the same validated protocol. Three.js renders instanced procedural art. React owns menus, sampled HUD state and results. Web Audio synthesizes music and sound effects. Node runs simulation tests and Playwright exercises the build. Map and protocol schemas are in [ARCHITECTURE.md](ARCHITECTURE.md).

## Verification

- Removed `node_modules` and `dist`, then ran `npm ci` on Node.js 22.12.0. It installed 83 packages. npm reported two high-severity audit findings in the install tree that were not triaged.
- `npm test` passed 18 tests with zero failures, including both factions winning against Easy, Normal AI development, a 40-unit crossing, and replay determinism.
- `npm run build` passed TypeScript checks and emitted `dist/index.html`, 21.14 kB CSS and 783.96 kB JS (221.51 kB gzip). Vite emitted a large-chunk warning.
- `npm run benchmark` ran 500 simulation ticks with 220 initial combatants. Median CPU tick time was 2.694 ms and p99 was 144.938 ms. It ended with 118 entities, hash `15c59ae4`.
- `npm run capture` loaded the production build under `/play/gpt-6.2-sol-high/shardfront/`. Chromium headless with SwiftShader passed all eight training inputs and reached an Easy victory with both resources collected, an expansion, and a finished upgrade. Playback matched hash `50d27598` and winner. The result UI locator timed out after the hash assertion. An earlier build passed replay UI, rematch, a 1280×720 Chorus smoke check at DPR 1.5, and forced WebGL context-loss UI.
- The 1600×900 gameplay and debug PNGs in `oneshot/` are actual production browser frames.

| Browser | Verification |
| --- | --- |
| Headless Chromium | 1600×900 production run and 1280×720 smoke check. |
| Installed desktop Chrome and Edge | Targeted. Manual runs and hardware performance remain unverified. |
| Firefox and Safari | Not verified. |

## Assumptions and deviations

- The local simulation is the single-player authority. The slice uses one TypeScript package and no backend.
- Only the starting headquarters is the victory target. Expansion relays provide drop-off and supply. Skirmish workers begin assigned to Prism. Training leaves two idle.
- Glass Ravine uses three bridges. The southern bridge represents the lower route. One combat upgrade represents the broader tech tree.
- The capture harness accelerates waiting periods using the ordinary simulation clock and validated commands. Core input checks use actual pointer and keyboard events.

## Known issues and limitations

- Scripted matches finish in roughly three minutes. Full faction abilities, AI tactics, and the 12–20 minute pacing target remain open.
- Dense path requests can spike main-thread simulation time. Hardware performance at 220 units remains unverified.
- Full control rebinding, mastery progression, WebGPU, and online play are deferred.

## Self-assessment

- **Playability 8/10.** The full core loop is playable, with room to improve onboarding and pacing.
- **Visual polish 8/10.** The assets and interface have a coherent identity, with simpler motion and materials than the full brief.
- **Brief fidelity 6/10.** The local loop and broad rosters are present, with important gaps in AI, abilities, and infrastructure.
