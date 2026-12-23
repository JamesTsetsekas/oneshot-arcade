# Oneshot report: Meridian Run

## Summary

Meridian Run is a playable open-world courier action game set in one dense coastal district, with driving, on-foot play, combat, an evidence-based police system, four story missions and three repeatable activities. The loop runs from New Game through the finale and back to free roam, with saving throughout, and all of it is a static site with no backend. A scripted bot finished all four missions in the production build using key and mouse events, but no person has played it, and nobody has listened to the audio.

## Brief coverage

### Major systems

| System | Status | Note |
|---|---|---|
| South Quay district | Partial | About 0.9 x 0.9 km, seven neighbourhoods, canal, hill, viaduct trams, seven interiors. No switchback road, tunnel, ladders or parking garage. |
| World streaming | Not started | The whole district is generated at load (about 2.6 s here) and stays in memory. Only traffic and people are streamed around the player. |
| Character movement | Done | Walk, jog, sprint with stamina, crouch, jump, vault, mantle, swim. |
| Eight vehicles | Done | Shared raycast-wheel model, damage, steering pull, stall, flooding. Damage shows as smoke and handling, not dents or detached parts. |
| Traffic and signals | Partial | Lanes, signals, crossings, pull-over for sirens, recovery. No lane changes for overtaking and no parking or pulling out. |
| Pedestrians | Partial | Fourteen states, roles, witnesses, short conversations. No daily schedules: the crowd is the same at any hour. |
| Combat | Partial | Baton, stun projector, five firearms, smoke, chirper, hit zones, cover-seeking enemies. Enemies never throw grenades. |
| Alert system | Partial | Evidence, tiers 0 to 4, search, arrest, disguise, roadblocks, spike strips, drone. Tier 5 is defined but no mission uses it. The drone ignores tall buildings. |
| Four story missions | Done | Data-driven graphs with checkpoints, choices, grades, replay. |
| Three activities | Done | Courier runs, three-lap circuit with ghost, vehicle recovery. |
| Economy and Trust | Done | Shops, repairs, resprays, one garage slot, fees. |
| Map, GPS, phone | Done | |
| Saves | Done | IndexedDB journal, checksums, two backups, export and import, one real migration. |
| Audio | Partial | Everything is synthesised. Voices are wordless murmurs with captions. One indoor reverb, no occlusion or per-area zones. |
| Rendering | Partial | Procedural art, cascaded shadows, SSAO, wet surfaces. No baked GI, glTF, KTX2, WebGPU or four-level LOD. |
| Navigation in workers | Not started | Grid navigation and road routing run on the main thread. |
| Editors and debuggers | Not started | A `?debug` overlay, the benchmark and test bots exist; there are no editors. |
| PWA | Partial | Manifest and service worker ship. Offline play was not tested. |

### Acceptance criteria

| Criterion | Status | Note |
|---|---|---|
| New Game, tutorial, free roam, save, reload, resume | Done | Playthrough bot and smoke test. |
| Movement, combat, healing, recovery from death | Done | Simulation tests, plus fights in the browser runs. |
| Enter, drive, damage, repair every vehicle | Partial | All eight are driven headless. Repair and entry were not checked for each model. |
| Traffic obeys rules, recovers, no visible pop-in | Done | A 40-second headless city test checks gridlock and spawns in view. |
| Pedestrians navigate, react, return | Done | Same city test, plus a gunfire reaction test. |
| Crimes need evidence; pursuit, search, cooldown | Done | `tests/police.test.ts`, `tests/pursuit.test.ts`. |
| Arrest at low threat, resume; escalation capped | Done | Tested. |
| Four missions: start, fail, retry, abandon, replay, clean up | Partial | All four complete. Failure, retry and abandon are tested on some missions, not on every one. |
| Activities valid, scored, paid once | Done | Tested headless; not played through in the browser. |
| Streaming never exposes void or hitches | Not started | There is no streaming to test. |
| Save migration and recovery after interrupted write | Done | Interrupted at every storage step in tests. |
| 60 fps median, 50 fps 1% low at medium | Partial | Measured on High instead. See Verification. |
| Accessibility options work | Partial | Implemented; only rebinding was tested directly. |
| No proprietary material | Done | All names, art and audio are original. |

## Architecture

A deterministic 60 Hz simulation (`src/world` through `src/session`) runs without a screen and is the same code in tests and in the browser. Babylon.js rendering, synthesised audio, a plain-DOM HUD and React menus read from it and listen to typed events. The district is authored in one layout file, from which roads, lanes, colliders, navigation, map and meshes are derived. Missions are data graphs that ask systems for things and cannot reach inside them. Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/AI-STATES.md](docs/AI-STATES.md), [docs/VEHICLES.md](docs/VEHICLES.md), [docs/SAVES.md](docs/SAVES.md).

## Verification

Machine: Apple M1, macOS, Node 24.24, installed Google Chrome run headless with Metal. All browser checks used the production build served from `/arcade/games/meridian/`.

### Commands and results

| Command | Result |
|---|---|
| `npm ci` (after deleting `node_modules` and `dist`) | Installed 56 packages. npm notes that the optional `fsevents` install script was not run; nothing needs it. |
| `npm test` | 58 passed, 0 failed, 12 files, about 12 s |
| `npm run build` | Type check and build succeed; `dist/` is 7.6 MB |
| `npm run smoke` | 24 of 24 checks pass: boot in about 2.6 s, rebinding, New Game, pointer lock, walking, mission start, riding at 54 km/h, map, phone, pause, save, page reload, load, lost WebGL context, missing WebGL2, no console errors |
| `npm run playthrough -- <mission>` | All four missions completed, see below |
| `npm run benchmark` | See below and [docs/BENCHMARK.md](docs/BENCHMARK.md) |

### Mission playthroughs

The bot reads game state, but acts only by dispatching key and mouse events in the page. It ran the game at 2.5 to 3 times speed. For missions after the first, the tool sets up the save (earlier missions done, some cash and gear) and places Rowan near the contact.

| Mission | Last result | Retries |
|---|---|---|
| First Shift | Completed, grade S, 2:28 | 0 |
| Lost Manifest | Completed, grade A, 2:07 | 1 (knocked out) |
| Hot Cargo | Completed, grade A, 3:35 | 1 (cargo destroyed) |
| Signal at the Breakwater | Completed, grade A, 3:38 | 0 |

The finale result is from the final source. The other three were run just before the last change, which only makes retries more generous. Results vary. Just before that change, two finale attempts were stopped unfinished after repeated knockouts, and earlier a Hot Cargo run ended after four lost cargoes, before the van was made tougher.

### Benchmark

1920x1080, High preset, dynamic resolution off, one run on the build just before the last retry change.

| Stop | Median fps | 1% low | CPU median |
|---|---|---|---|
| Market on foot, noon | 60 | 57 | 10.2 ms |
| South Quay ride, golden hour | 60 | 58 | 7.2 ms |
| Glassline ride, rain at night | 60 | 56 | 8.0 ms |
| Hill overlook, long view | 60 | 58 | 8.2 ms |
| Tier 4 pursuit, dusk | 57 | 54 | 8.3 ms |
| Tier 4 pursuit, rain at night | 63 | 44 | 7.8 ms |

With the frame limit removed, High reaches 71 to 75 fps and Low 122 to 156 fps at three stops. The brief's target (60 median, 50 for the 1% low, at medium) was not run at medium. On High, the dusk pursuit misses the median by 3 fps and the night pursuit misses the 1% low. GPU time and draw calls were not measured.

### Captures

`oneshot/screenshot.png` and the others in `oneshot/` come from the production build in headless Chrome through `tools/capture.mjs`. The script chose the place, time of day and vehicle, and steered; the pictures are unedited. There are stills only, no video.

### Not verified

- Play by a person: feel, difficulty and mission pacing were judged from captures, numbers and bots.
- Sound of any kind. The code runs without errors, but nobody has heard it.
- Headed Chrome, Edge, Firefox, Safari, Windows and Linux, and any GPU other than an M1.
- Offline use after installing the PWA.
- Most accessibility options, individually.

## Assumptions and deviations

- Scope went to a complete, polished loop in one district rather than to streaming, editors or cloud features.
- The district is small enough to generate at load, so cell streaming was skipped.
- All art and sound are generated in code. This keeps licensing simple and the build at 7.6 MB, at the cost of detail.
- Holding R frees a stuck vehicle anywhere; the brief limits reset to races. Without it a car could be stranded on street furniture.
- At most two enemies shoot at once (three on the hardest setting), with a pause between volleys. Earlier versions could kill the player in under two seconds.
- F is melee on foot and exit in a vehicle; H is holster on foot and horn in a vehicle, as the brief suggests.
- Chrome and Edge are the target, following the one-shot instructions. The brief also lists Firefox.

## Known issues and limitations

1. Nobody has played or heard the game, so handling feel, difficulty and audio mix are the least certain parts.
2. The finale's pursuit is hard. In a simulated study, a simple test driver that never fought back or healed escaped in 3 of 8 runs. Retries now start with full health, a medkit and, from the second, armour.
3. On High on an M1, the worst 1% of frames can fall below 50 fps, seen at 44 in a night pursuit.
4. Pedestrians look simple up close, and their voices are murmurs with captions.
5. The Warden drone can pass through tall buildings.
6. "Abandon" and "Free roam" after a failure differ only in where you are placed.
7. Vehicles do not dent or lose parts.
8. The whole district loads at once, so a larger map would need real streaming.

## Self-assessment

- **Playability: 7/10.** The whole loop works and is finishable, but the tuning has never met a human player.
- **Visual polish: 7/10.** The city has a consistent look with strong lighting at dusk and in rain, though characters and surfaces are plain up close.
- **Brief fidelity: 7/10.** Nearly every MVP gameplay item is present, while streaming, workers, editors and the asset pipeline are not.
