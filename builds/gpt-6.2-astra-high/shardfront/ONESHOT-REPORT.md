# Shardfront · Oneshot report

## Summary

Shardfront is a complete local 1v1 RTS skirmish on a three-island Glass Ravine map. Two playable factions harvest resources, construct bases, train units and contest a central vision pylon before attacking the opposing headquarters. A fixed-tick simulation drives live play, three AI cadences, guided training and command-stream replay.

## Brief coverage

| System or acceptance criterion | Status | Delivered scope |
| --- | --- | --- |
| Open URL, capability check, training access | Done | Starts directly in a live skirmish. Pause menu opens guided training. Missing WebGL 2 displays recovery instructions. |
| Tutorial validates actions and objective | Partial | Tracks selection, move, mine, build, production, grouping, brace and attack orders. Construction and training steps accept a legal command before its timer completes. |
| Economy, construction, queues, expansion | Done | Six miners, finite ore, vent-limited Flux, additional headquarters, supply structures, timed foundations, production queues and visible supply stalls. |
| Large army, research, win, result, rematch | Partial | Combined arms, a paid weapon upgrade, army selection and destroy-HQ outcomes work. A full 40-unit match through the UI was not separately verified. |
| Rosters and visual identity | Partial | Both factions are playable with four mobile and four building types each. Brace extends range, and braced Thornlings regenerate. The remaining specializations and tech tiers are absent. |
| Glass Ravine | Partial | Two bridge routes over three mineral shelves, one expansion and one three-second Watch Pylon. Extra expansions, destructibles, salvage and brush are absent. |
| Fog, scouting and incomplete information | Partial | Hides unseen enemies, shades terrain and grants scout/pylon vision. AI approaches a known spawn. Last-known structure records and vision-blocking cliffs are absent. |
| Camera, tactical UI and orders | Partial | Picking, box selection, context orders, attack-move, waypoints, groups, rally, minimap, zoom and focus. Binding remaps, subtype cycling, repair and complete DPI coverage remain open. |
| Combat feedback | Partial | Distinct models, shadows, tracers, selected/damaged health bars, stance and audio. Hits resolve immediately and visual tracers follow. Death animations and simulated ballistics are absent. |
| AI | Partial | Uses paid queues and resource deliveries, scouts, buys supply and sends attack groups. Normal and Hard can train another worker, tap Flux, research, defend visible threats and mix units. No retreat or full rebuilding strategy. |
| Navigation and choke tests | Partial | Small waypoint graph, straight-line walkability checks, formation destinations and local mobile separation. Building footprints do not fully block movement. No worst-case three-second guarantee. |
| Replay determinism | Partial | The last local match can be replayed. A test compares final ticks, resources and surviving entities. No periodic hashes, seek or snapshot recovery. |
| Post-match and persistence | Partial | Outcome, duration, ore delivered, creations and losses, recent match history and replay. No army graphs, mastery or cosmetic unlocks. |
| Audio and settings | Partial | Synthesized orders and combat, mute and time scaling. No adaptive soundtrack, voice packs, graphics settings or full mixer. |
| Renderer/performance target | Partial | Three.js WebGL 2, merged geometry, reused unit geometry, shadow map and a headless combat benchmark. GPU frame-time targets remain unverified. |
| Context loss | Partial | Interrupt screen with reload action. No in-place match recovery; forced loss was not tested. |
| Map fairness | Partial | Mirrored openings with a tested equal harvest distance and supply. Full choke, sight-line and rush-distance tolerance suite is absent. |
| 18-minute endgame modifiers | Not started | No global reveal cycle or accelerated late extraction. |
| Online service, authenticated seats and reconnect | Not started | Local deterministic simulation only. |
| Original assets and static delivery | Done | Original procedural models, audio and interface artwork. All production gameplay assets are local. |

## Architecture

Strict TypeScript and Vite package a static client. The simulation imports no renderer, UI, network or wall clock. Its tables and map primitives describe faction costs, roles, ore seams, vents, islands and bridge corridors. Commands identify a side, selected integer IDs, an action and optional target, blueprint or queue modifier. The simulation validates purchases and ownership, advances every 50 ms and records accepted player commands with their ticks. AI uses the same purchase and order methods. Replay reconstructs the initial match and applies the validated command stream on its original ticks.

The view merges procedural geometry, keeps mobile models separate for picking and animation, and samples a dynamic visibility texture on terrain and props. The browser adapter steps the simulation with an accumulator, renders using display time and refreshes the DOM HUD at lower frequency. Canvas 2D provides an independent minimap. Local storage holds bounded match history and the last recording. See the module inventory in README.md.

## Verification

- Clean install after removing node_modules and dist: `npm ci --no-audit --no-fund` installed 82 packages under Node v22.12.0 and npm 11.4.2.
- `npm test`: 14 passed, 0 failed. Tests include mining conservation, construction, paid research, supply recovery, navigation, scouting, both match outcomes, faction pricing and deterministic replay.
- `npm run build`: strict type-check and Vite production build succeeded. Output was dist/index.html (2.97 kB), CSS (7.87 kB), game JavaScript (52.06 kB) and Three.js (481.53 kB), before gzip.
- `node --import tsx verify.mjs --record`: headless Chromium loaded the production subpath and recorded a 2,614-tick, 13-command winning replay generated by the legal-command fixture. Captured the replay, assault, diagnostics and result.
- `node verify.mjs` on the final clean build: loaded /arcade/shardfront/, captured 1440×900 and 1280×720 screenshots, exercised production, selection, group recall, minimap orders, field manual and faction restart, and checked for uncaught page errors.
- `npm run benchmark`: 220 mobile units, 400 active simulation ticks. Median 21.52 ms, p99 599.89 ms. Rendering excluded.
- Browser matrix: Chromium 141 headless with software WebGL 2 passed. Native GPU performance, Firefox, Safari, branded Edge and hardware audio output were not verified. The CPU-only benchmark does not establish a rendering frame-rate result.

## Assumptions and deviations

An immediately playable field position takes precedence over a lobby on first load. The first position includes a production building, supply pylon and three fighters so a new player can issue meaningful orders immediately. Skirmishes are intentionally shorter than the proposed 12–20 minutes. Both factions share the production footprint and command vocabulary, with differences in geometry, speed, price, reach and combat behavior. The camera uses fixed-yaw orthographic projection to preserve unit readability. The project uses a single TypeScript package, direct DOM updates, a lightweight waypoint graph, generated geometry and oscillator audio. The recording fixture is a programmatic player that spends normal resources and issues legal commands.

## Known issues and limitations

- Ground units can clip building footprints, cluster tightly around a seam or cut a corner when pursuing a target. Placement validates center distance and proximity to a worker; it does not simulate a construction worker's route.
- Reduced rosters and a compact map concentrate matches around a few production and routing decisions. AI attacks anticipate the fixed spawn, and a player can out-produce a predictable wave.
- Graphics quality, settings, faction-specific animation and match telemetry are limited. Rendering performance at scale, Firefox, Edge, Safari and non-default browser scaling were not independently certified.

## Self-assessment

- **Playability — 8/10.** Two factions can finance, maneuver and finish a match, with replay and immediate rematch, although navigation limits precision.
- **Visual polish — 7/10.** Procedural mineral shelves, machined and organic silhouettes, unit portraits and a readable command deck establish a coherent battlefield; animation and destruction feedback are comparatively sparse.
- **Brief fidelity — 6/10.** The complete economy-to-victory loop, factions and deterministic replay are present, while roster breadth, topology, advanced AI and production-scale performance are narrower than the full brief.

