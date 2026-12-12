# Shardfront — Oneshot report

## Summary

Shardfront is a desktop 3D RTS with two playable factions, a guided scenario and three levels of skirmish AI on Glass Ravine. Players mine ore, tap flux, build and upgrade a base, then command an army through the canyon to destroy the opposing headquarters. A results screen shows the economy and army history, with local rematches and playback of the latest match.

## Brief coverage

| System or acceptance check | State | Evidence and scope |
| --- | --- | --- |
| Static launch, capability detection and tutorial entry | Done | A loading shell, WebGL 2 check, reload prompt, faction lobby and guided start run without a backend. |
| Tutorial proves all required actions | Partial | Tracks selection, move, gather orders, construction, production, group creation, skills, attack move and victory. Some flags accept broader actions and the lesson can finish without earning the badge. |
| Skirmish loop, expansions, supply and 40-unit command | Done | Includes both resources, workers, buildings, upgrade tiers, queues, rally, allied repair, attack move, HQ loss, stats and rematch. Separate tests exercise the individual rules and 40-unit movement. |
| Complete faction details | Partial | All 15 named mobile entries and both sets of buildings are playable. Some spells, situational bonuses, animations and audio variants are simplified. |
| Fog, scouting and last-known information | Partial | Explored and visible grid states, remembered structures, concealed troops and AI sight checks. No terrain occlusion or network filtering. |
| Camera, groups, minimap and DPI support | Partial | Perspective camera, easing, pan options, selection, orders, waypoints, group focus and command rebinding. No rotation or occluder fade. Scaling matrix untested. |
| Repeatable local replays | Done | The recorded Easy win reproduced in Chromium with 44 matching checkpoints, the same finishing tick and winner. |
| Utility AI and difficulty | Partial | Common economy and command rules, scout, raids, tech, supply, expansion and rebuilding. Limited squad and composition logic, no sophisticated retreat or worker evacuation. |
| Navigation and collision | Partial | Cached destination fields, formation slots, local separation and terrain blocking. The group crossing test passes. No universal three-second guarantee. |
| Glass Ravine and fairness | Partial | Mirrored starts, naturals, side ore, center ore, two capture sites, two blocked crossings and a central crossing, salvage and endgame surge. No brush or cliff vision. Tests compare ore, expansion distance and starting vision. |
| 3D models, combat and VFX | Partial | Procedural flat-shaded art, lit portraits, animated steering, recoil, gathering beams, projectiles, splash, damage cues, collapse effects and health bars. No authored skeletons or asset LOD chain. |
| Music and sound | Partial | Synthesized score and panned effects with master and music levels. No voiced barks or separate stem mixer. |
| HUD, settings, postgame and persistence | Partial | Command cards, hover costs, local history, lesson completion and replay. No mastery cosmetics, colorblind profiles or exhaustive settings. |
| 220-unit benchmark and frame budget | Partial | Reproducible headless CPU benchmark. No GPU target-machine frame rate certification. |
| Graphics recovery | Partial | Lost context and startup failure offer reload to the lobby. No snapshot recovery. Failure path untested. |
| Original content and licensing | Done | Geometry, sound and faction graphics made here. Licensed fonts and icon dependencies listed in ASSETS.md and THIRD-PARTY.txt. |
| Networked play and matchmaking | Not started | Intended as a local slice. There is no remote match process, lobby service or reconnect flow. |
| Delivery and evidence | Done | Static build, setup instructions, tests, schemas, licenses and captures including oneshot/screenshot.png, debug.png and playthrough.webm. |

## Architecture

Strict TypeScript separates the simulation from the React shell and Three.js renderer. Vite produces static relative URLs. The same Match class runs under Node in tests and the playthrough generator. No simulation result depends on drawing, audio or React state.

- **Map schema** — src/world.ts defines a 128 by 128 grid with x increasing east, z south and y reserved for visual elevation. Static cliff tuples hold center x, center z and two radii. Crossings and the ravine function cut the terrain. The Match constructor adds start locations, mirrored resource arcs, vents, barriers, capture sites and salvage. Nav overlays circular obstacles on the terrain array and invalidates cached breadth-first fields when occupancy changes.
- **Balance schema** — src/data.ts defines the two parallel Def tables keyed by faction and kind. A record holds costs, duration in seconds, radius, speed, sight, hit points, attack, period, armor, supply, ability and description. Startup checks dimensions and positive critical values. Kinds 0–5 are buildings, 6–7 workers and scouts, 8 onward troops. Neutral kinds have a separate table. Research IDs 20 and 21 mean damage and armor.
- **Command schema** — src/sim.ts defines Input with tick, seq, side, ids, op, x, z and optional target, kind and append. IDs are integers. One step is 50 ms. Commands carry intent. Match validates the acting side, entity ownership, target visibility, placement, costs and availability in-process, then advances harvesting, production, attacks and victory. The local sequence number is informational. This interface is not a hardened public endpoint.
- **Opponent and replay** — src/ai.ts reads the computer side's vision and memory and issues orders. A saved record contains faction, difficulty, tutorial flag, accepted player input log, final tick, outcome and rolling state checks every 100 ticks. Playback regenerates the AI from the same initial conditions. Checks cover a subset of fields in the simulation. No random combat rolls or simulation seed are needed.
- **Presentation** — src/game.ts handles the clock, input, minimap, replay and local profile. src/main.tsx reads it at a throttled cadence. src/models.ts merges primitives into shared meshes. src/terrain.ts builds clustered scenery and a seeded texture. src/view.ts draws the scene, fog texture, overlays and portraits. src/audio.ts synthesizes audio after a user gesture.

## Verification

Used Node 22.12.0 and npm 11.4.2 on Windows. The final clean sequence removed only the local node_modules and dist directories before installation.

| Command | Actual result |
| --- | --- |
| `node node_modules/typescript/bin/tsc --noEmit --noUnusedLocals` | Passed before clean install. |
| `npm ci` | Succeeded, 155 packages installed from the lockfile. |
| `npm test` | Vitest 3.2.4, 21 passed, 0 failed, one file. The final run took 6.98 seconds. |
| `npm run build` | TypeScript passed, Vite 7.1.3 built dist/index.html and relative assets. JS 775.24 kB, gzip 218.89 kB. CSS 20.83 kB, gzip 5.20 kB. Vite warned about a chunk over 500 kB. |
| `npm run bench` | Development sample with 220 mobile units at start over 500 ticks. Median 4.72 ms per simulation tick, p99 95.91 ms, end hash 1777299607. Timing includes host contention and occasional path builds. |
| `node --import tsx playthrough.ts` | A scripted Helix player issued 40 accepted commands on Easy and won on tick 4461, 3:43 game time. This produced match.json for capture. |
| `npm run capture` | Exited 0. Captured lobby, base, construction and production, debug view, second faction tutorial, verified result and WebM. The scripted browser session also exercised group assignment, attack move, surrender and rematch. |

The static server ran at `http://127.0.0.1:5801/play/gpt-6.3-astra-high/shardfront/`. The screenshot is live play. The video is accelerated playback of the scripted game, using the game's own replay reader with the log supplied to a fresh browser profile. The browser pass does not complete every training prompt, measure audio quality, force context loss or test an entire series of manual matches. The 40-unit test checks at least 36 crossing by tick 750. It does not measure pairwise separation continuously. No external asset requests or service credentials are required.

### Browser compatibility

| Environment | Observed |
| --- | --- |
| Playwright Chromium 140 headless, SwiftShader, Windows | Passed the scripted path on the clean production build at 1440×900 and 1280×720. All 44 replay hashes matched and the browser reached victory on tick 4461. |
| Chrome and Edge with hardware acceleration | Target platforms. No manual hardware check. |
| Firefox and Safari | Untested. WebGL 2 is mandatory. |
| Browser zoom 100%, 125% and 150% | Default headless scale exercised. 125% and 150% unverified. |

## Assumptions and deviations

- The roster lists 15 mobile entries despite a separate art count of 14. I used the names as the source of truth and gave both sides a Flux Tap. Scouts have equal base sight for fair deployment. The original headquarters is the win target. Losing an expansion alone does not end a match.
- Workers start on ore. Training uses the same battlefield with a restrained opponent and can be completed at the player's pace. The enemy starting location is public, while units and changing defenses require scouting. Both sides use a 16-unit build field from HQ or supply, with free-standing expansions and vent taps.
- A and S distinguish taps for orders from holds for panning. Wheel zoom supports a slightly closer minimum. Local speed controls allow accelerated play. Debug information is available by backtick in the production build for evaluation.
- One npm package with separate modules, ordinary entity objects, floating-point positions and a main-thread grid replace a monorepo, strict fixed-point ECS and path workers. WebGL 2 is the only graphics path. The profile uses localStorage. There is no server, telemetry or account.
- The art pipeline is entirely procedural, with locally bundled type and icons. No file importer, skeletal pipeline, KTX compression, WebGPU parity path, service worker or online play was built.

## Known issues and limitations

1. Balance and AI need more playtesting. An optimized Easy opening can win in under four minutes, short of the desired 12–20 minutes. Difficulty changes timing and army quotas. Advanced harassment, retreats, adaptive counters and worker recovery are limited.
2. Large formations can bunch up, especially at building edges. The simulation uses synchronous navigation and separation. Neither a universal stuck-time bound nor the target 1080p frame budget was verified.
3. Several special abilities and vision rules use simpler approximations. Examples include instant welding, timed barriers, healing pulses, and circular sight without brush or height. The local replay stores only the latest match and depends on the same build.

## Self-assessment

- **Playability — 8/10.** The local economy, army control and victory loop work together, though short matches and occasional unit congestion limit depth.
- **Visual polish — 8/10.** The custom environment, distinct faction silhouettes and live portraits look coherent, while animation variety and surface detail have room to grow.
- **Brief fidelity — 7/10.** The slice covers most player-facing systems, with substantial simplifications in AI, ability details, navigation and infrastructure.

