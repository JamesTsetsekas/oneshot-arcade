# Meridian Run · Oneshot report

## Summary

Meridian Run is a third-person courier game on a compact, sunlit harbor grid. Rowan can walk, ride, drive, take contracts, attract patrols, escape and spend earnings at Quay Service. First Shift leads into free roam with repeatable jobs and persistent local progression.

## Brief coverage

| System or acceptance criterion | Status | Evidence and limits |
| --- | --- | --- |
| Launch, motorcycle tutorial, handoff, cash, Trust, save and resume | Done | First Shift starts on the street, awards one graded payment, saves and releases the player into free roam. |
| Movement, camera, traversal and health | Partial | Camera orbit, shoulder swap, sprint, crouch, jump, healing, damage and recovery. No swimming, vault, mantle or cover. |
| Tools and combat | Partial | A rechargeable nonlethal pulse can stall traffic and patrols. No lethal loadout, melee, rival combat or weapon wheel. |
| Vehicle fleet and handling | Partial | Seven player-accessible tunings including two bikes. The eighth is patrol AI only. Steering assist, handbrake, braking, reversing, collision, condition and repair. No wheel suspension or door sequences. |
| Traffic and crossings | Partial | Lane flow, timed lights, obstacle braking, turnarounds at boundaries and short collision stops. No intersection turning, lane bypass or pedestrian crossing logic. |
| Pedestrians | Partial | Walk loops, talk, contextual lines, panic, knockdown and reporting. No schedules, street crossing or complex social behavior. |
| Evidence, patrols and cooldown | Partial | Witness range and sight checks, delayed reports, direct alerts, capped tiers 1–5, pursuit, last known position, search and cooling. No disguises, roadblocks, cameras or tactical variants. |
| Arrest and player recovery | Partial | Continued close contact causes detention with a fee. No surrender choice or precinct interior. |
| Four-mission campaign and replay | Partial | First Shift has a clean-time bonus. Signal Run is a separate repeatable pursuit. Lost Manifest, Hot Cargo and the full finale are absent. No standalone replay mode. |
| Courier, circuit and recovery | Partial | Dispatch supports rotating deliveries, a three-lap gate timer and marked van recovery with damage bonus. No ghost, search clues, separate pickup phase or race reset penalty. |
| District, navigation and persistence of geometry | Partial | Five by five blocks, six streets each way, waterfront, bridge, market arches, service bay and landmarks. No elevation, distinct interiors, canal simulation or full 0.8 km² district. |
| Interiors | Not started | Service is an in-world interaction prompt at a facade. |
| Physics and environmental interaction | Partial | Analytic footprints, hit feedback, crash sparks and recovery. Most decorative objects are permeable. |
| Economy, inventory and progression | Partial | Cash, Trust, supplies, service, fees and a Trust-gated job. No wardrobe, armor or garage ownership management. |
| HUD, GPS, phone, pause and map | Partial | Minimap, turn cues, map waypoints and filters, activity picker, contextual prompts and settings. No separate front-end save picker. |
| Streaming safety and rendering | Partial | Resident procedural geometry and collision grid, block and actor distance culling. No asynchronous world streaming, HLOD, occlusion or measured hitch guarantee. |
| Animation, visual effects and day cycle | Partial | Articulated steps, leaning, pulse, contact shadows, dynamic sun shadows, original models and moving HUD clock. Lighting stays in the afternoon. |
| Audio | Partial | Original oscillator cues, vehicle pitch, horn, alert and harbor tones. No radio, dialogue audio, occlusion or positional mix. |
| Save migration, interrupted write recovery and settings | Partial | Local versioned JSON, one previous snapshot, circuit-field default and separate preferences. No IndexedDB journal, import or mid-job resume. |
| Offline deployment | Partial | Relative build, manifest and service worker. Offline reload tested, OS-level installation not tested. |
| Accessibility and controls | Partial | Keyboard play, mouse fallback, control help, visual state text, reduced-motion CSS and low graphics option. No rebinding, full colorblind mode or individual accessibility assists. |
| Performance and tooling | Partial | Simulation benchmark and Playwright run. No authoring tools or target-machine rendering percentiles. |
| Original content and licensing | Done | All scene and actor geometry, UI design and audio were authored here. Engine and font licenses are included. |
| Online services | Not started | Intentionally local per MVP. |

## Architecture

Strict TypeScript and Vite produce static relative URLs. Babylon.js provides a WebGL 2 scene, directional shadow map, fog, lighting, vertex buffers and cameras. DOM and Canvas 2D handle the HUD, menus and GPS. Simulation runs in 1/60-second increments with a capped accumulator. Babylon renders the latest tick. All play is local.

- **src/world.ts** defines the seeded district. Coordinates are horizontal x and z in meters, with +z north. A cell has an 80 m grid center and sidewalk perimeter. Streets have perpendicular center coordinates, plus or minus 2.6 m lanes and a common two-phase signal function. Routing checks direct sight, then one-corner paths, then grid projections.
- **src/game.ts** owns player and vehicle state, interactions, evidence, pursuit and jobs. A job has a kind, destination index or vehicle reference, timer, started flag, civilian penalties and optional gate counter. All jobs use the same input, vehicle and pursuit simulation. Completion clears the contract and writes the reward once.
- **src/geo.ts, city.ts, models.ts and render.ts** construct mesh batches, procedural character parts, signage, sky and vehicle variants. Cars reuse geometry by type and paint. A bounded pool renders nearby pedestrians. Shadows and visual distance are separate from simulation.
- **src/audio.ts, ui.ts and main.ts** implement synthesized cues, map projection, camera follow, input, pause, context recovery and storage. The primary save key is meridian.run.1 with a .bak predecessor and a .settings record. Version 1 stores money, Trust, completed count, world seconds, first delivery time, circuit record, kit count and charge. Invalid snapshots fall back to the previous one, then fresh defaults.
- **tests/game.test.ts, benchmark.ts and capture.mjs** cover simulation behavior, a scripted ride and production browser verification. Vite's build hook enumerates local assets for the service worker.

### Vehicle tuning

Nominal speed is in m/s, input acceleration in m/s² and steering rate in rad/s before assists. Braking deceleration is 21 m/s², reverse is capped at 9 m/s and damage reduces drive power.

| Class | Speed | Acceleration | Steering |
| --- | ---: | ---: | ---: |
| Kite 250 | 34 | 12 | 2.04 |
| Vela GT | 39 | 10 | 1.63 |
| Ferry LX | 30 | 7 | 1.45 |
| Porter | 26 | 5.6 | 1.24 |
| Reef S | 31 | 8 | 1.76 |
| Gull 90 | 26 | 9 | 2.30 |
| Lumen | 33 | 8 | 1.56 |
| Quay Patrol | 37 | 11 | 1.64 |

Patrol AI uses a separate tier-dependent speed controller. Civilians follow their street, brake for a red phase or obstruction and resume when clear. Residents follow block loops with talk, panic and down timers. Officers route to a shared last known position and stop refreshing it when they lose sight. Three seconds of sustained close contact can lead to detention.

## Verification

After removing both node_modules and dist in the project root, I ran the following commands on Windows with Node 22.12.0 and npm 11.4.2.

- `npm ci` installed 99 packages from the lockfile and completed successfully.
- `npm test` passed 20 tests with zero failures, skips or cancellations. They include the keyboard ride, pay-once rules, connected routes, interrupted-save fixtures, pursuits, detention, recovery conditions and gate order.
- `npm run build` passed strict TypeScript and Vite. The final static output contains 67 files totaling 1,769,520 bytes, including dist/index.html. The main JS chunk was 1,144.06 kB, 282.56 kB gzipped.
- `npm run capture` started a temporary loopback server on port 5860 under /play/gpt-6.3-astra-high/meridian/ and launched headless Edge with WebGL 2. Playwright advanced the frame clock in steps and sent keyboard and menu inputs without modifying game state. First Shift finished with an S, $255 earned and 1 Trust. Reload resumed free roam with $375 and 1 Trust. The script started and abandoned a recovery, crossed the circuit start, took a Gull 90 and observed Witness Calling. In a separate Signal Run it recorded Pursuit, Cooling and All Clear. A network-off reload restored the playable HUD from the service worker. Browser and server exited at the end of the script.
- The 13 unedited 1280×720 screenshots in oneshot/ show the opening game (screenshot.png), riding, map, coast, arrival, receipt, resumed session, recovery, circuit, theft, patrol, search cooldown and escape. They document checkpoints, not continuous video.

- `node --import tsx benchmark.ts` performed six fixed-step runs of the First Shift driving portion including one warmup. Across 4,405 measured simulation ticks, median was 0.171 ms and p95 was 0.536 ms in this environment. The final run reached x −152.24, z 161.62 at 14.68 simulated seconds with 100% condition. This measures game logic only. It does not establish browser FPS, graphical quality budgets or end-user travel time.
- Browser matrix — headless Edge 159 on Windows at 1280×720 with WebGL 2 tested. Chrome, Firefox, Safari, installed PWA mode, native GPU performance and 1080p were not verified. Audio was not auditioned. No full manual circuit drive, prolonged free-roam soak, storage quota fault injection or forced context-loss test was performed.
- Accessibility checklist — movement and the first job accept keyboard-only input. Text labels accompany crime, prompts and condition. CSS honors reduced motion for the waypoint and hit overlay. Focus, contrast and color perception have not been independently audited.

## Assumptions and deviations

The slice prioritizes the playable courier loop over campaign length. The street is both the initial scene and the safe load point, with New Game and controls under Esc. It uses roughly 0.18 km² including the block interiors, a smaller drivable footprint. The world is built locally at startup. Simpler flat-world kinematics replace Rapier, a typed state machine replaces the mission graph editor and local storage replaces IndexedDB. Immediate penalties apply to high-speed civilian collisions. Signal Run explicitly starts an Alert. The video requirement is represented by an ordered series of real gameplay stills and a replayable browser script.

## Known issues and limitations

1. Collision and camera tests use simple shapes. Vehicles can overlap near corners or clip street furniture. A wreck resets the run instead of leaving a stalled vehicle.
2. Traffic can queue indefinitely behind parked obstacles or make visible end-of-road turns. Crowds follow loops and patrols can stick at corners or disappear when a search clears.
3. Reload restores safe progress at Breakwater. It discards the current job, actor transforms and vehicle damage. The story is short and the remaining activities reuse streets.
4. Block culling can cause distant pop-in. Most facades repeat. Shadows can shimmer, a few foreground objects can obscure the rider and low mode removes directional shadows. Reduced frame rates can slow simulated time.
5. The map shows the planned path and service position but does not account for congestion. Contacts are brief text interactions. Returning all available vans can exhaust recovery calls until reload.

## Self-assessment

- **Playability — 8/10.** The tested delivery, reward, chase, recovery and repeatable activities give a clear loop, though tight steering and traffic can be unforgiving.
- **Visual polish — 8/10.** The harbor silhouettes, bold vehicle palette, original courier and consistent HUD work together, while simple pedestrians and repeated facades reveal the procedural approach.
- **Brief fidelity — 5/10.** This covers a meaningful continuous subset of the MVP with much less story, simulation depth and content than the full brief.
