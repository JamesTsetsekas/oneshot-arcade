# Farestorm — Oneshot report

## Summary

Farestorm is a WebGL 2 arcade driving game set in a compact coastal city with a waterfront, terraced boulevards and jump alleys. A shift includes garage selection, pickup, timed delivery, chained tips, time extensions, grading, a local record and immediate retry. The slice also includes a five-minute mode, a fixed three-fare trial, a guided first fare and playback of the last completed drive.

## Brief coverage

| System or acceptance criterion | Status | Evidence and boundary |
| --- | --- | --- |
| Start, pickup, delivery, time, rank and restart | Done | Enter launches from the garage. Stops trigger boarding and payment. Results include retry and replay. |
| Skill School and progression | Partial | One guided untimed fare with four prompts. Cabs start unlocked. No medals or progression tree. |
| Three handling variants | Done | Three original bodies and tunes, tested through the opening fare and differentiated by launch, top speed, steering, drift, grip and traffic mass response. |
| Keyboard, mouse and gamepad | Partial | Keyboard driving, mouse look, clickable menus and standard pad bindings. Physical pad, remapping and vibration unverified or absent. |
| Arcade and Quick Shift | Done | 60 seconds plus awards or a fixed five minutes. Records are local. |
| Fixed-seed Time Trial | Partial | One three-fare chain with fixed traffic, par and best time. No six-course series or medals. |
| Camera | Partial | Near, far and bumper, yaw follow, look controls, building obstruction check, tilt, FOV and shake. No full collision sphere cast. |
| Arcade physics and recovery | Partial | Fixed-step speed, angular velocity alignment, wall slide, traffic knockback, ramp flight and hold-to-reset penalty. No rigid-body rollovers, damage or raycast suspension. |
| Advanced driving events | Partial | Surge, drift, grip turn, Tailwind, jump, near miss, needle, oncoming, clean run, stop accuracy and cuts. No landing alignment grade or full condition matrix. |
| Pulse and Tailwind | Done | Tested chain decay, diminishing returns, tier loss, hard reset and charge depletion. |
| Fares, patience and grading | Done | Three marked tiers, candidates, automatic stops, four successful grades, failure, two grace windows, payout breakdown and repeat fares. |
| Passenger variety | Partial | 24 names and appearance combinations with six job preferences and text barks. No recorded voices, seated reactions, doors or special fare class. |
| 32 destinations and 18 shortcuts | Partial | Tested candidate coverage, main-road access and 18 collision-clear ramp traversals. Passages reuse one jump treatment. No route-by-route advantage study. |
| Traffic | Partial | Seeded lane rectangles, light phases, spacing, collisions and return offsets. No lane changes, horn response, bus logic or dynamic portals. |
| Pedestrian safety | Partial | Noncolliding sidewalk figures and disappearing pickup riders. No pedestrian crossing AI, safety penalty or jump-away animation. |
| Optional items | Partial | One-use clock sparks on alternate ramps, capped at three per Arcade Shift. No repair arch or charge token. |
| Audiovisual identity and originality | Done | Original procedural skyline, cab meshes, signage, HUD, particles, effects and Web Audio music. External dependencies and type are documented in ASSETS.md. |
| Local score and replay | Partial | Local best and last input tape. Tested full deterministic re-simulation. No race-against-ghost overlay, upload or replay library. |
| Verified leaderboard or multiplayer | Not started | No server, remote account, score submission or network gameplay. Design note only. |
| Static build, offline and errors | Partial | Scoped service worker, manifest, relative paths, WebGL 2 check, context loss screen and resilient storage reads. No installation UI or asset retry manager. |
| Settings, HUD and accessibility | Partial | Map, shape-coded fares, text cues, reduced motion, audio, resolution and traffic. No full binding editor, explicit photosensitivity mode or zoom matrix. |
| Frame budget, streaming, tools and validation | Partial | Resident procedural world, static batches, bounded traffic and effect pools, fixed-step tests, lane soak and capture script. No target GPU benchmark, stream manager, editor or profiling dashboard. |
| Additional delivery artifacts | Partial | README deployment guide, ASSETS, DESIGN, source data, test scenarios, screenshots and replay format. No video, telemetry plots or hardware certification. |

## Architecture

Strict TypeScript, npm, Vite and Babylon.js render a client-only site. The simulation in `src/game.ts` consumes typed controls at 60 Hz and owns the clock, vehicle, fares, scores and results. It has no rendering dependency. `src/world.ts` supplies layout, routing, stops and tuning to both simulation and renderer. `src/traffic.ts` advances seeded lane followers. `src/replay.ts` compresses input runs and replays them through the same game.

`src/mesh.ts`, `src/city.ts` and `src/car.ts` batch hand-authored geometry with flat face colors and custom sky, pavement, sea and haze shaders. `src/view.ts` manages camera and moving meshes. `src/main.ts` coordinates inputs, pause, storage, audio and frame scheduling. `src/ui.ts` builds DOM controls and HUD with a canvas radar. `src/audio.ts` synthesizes sound locally. The build runs `offline.mjs` after Vite to precache the current build.

## Verification

Final validation used Node v22.12.0 and npm 11.4.2 on Windows. I removed the project-local node_modules and dist directories first. npm used a project-local cache with prefer-offline enabled and audit and funding output disabled.

| Command | Result |
| --- | --- |
| `npm ci` | Exit 0. Installed 74 packages from package-lock.json. |
| `npm test` | Exit 0. 17 passed, 0 failed, 0 skipped in 55.31 s on the clean run. |
| `npm run build` | Exit 0. Strict type check, Vite 7.3.8, 314 modules, then cache generation. dist/index.html 1.48 kB, main JS 1,072.57 kB (270.89 kB gzip), CSS 11.45 kB. |
| `node node_modules/playwright/cli.js install chromium --only-shell` | Downloaded Chromium headless shell 160.0.8195.19 to a temporary project-local .browser directory for capture. |
| `npm run capture` | Exit 0. Served dist at http://127.0.0.1:5870/play/demo/farestorm/ with a scoped local server, then closed the browser and server. |

The script used 1280 × 720 headless Chromium with software WebGL 2. It opened the garage, paused, resumed, toggled the map, accelerated and braked using the visible prompts. It boarded a short fare, reached North Jetty and received Blazing, $1,143 and +4 s. It changed resolution through settings after delivery and let the clock expire. The result was C, one fare, $250 in tips, three collisions and a saved best of $1,143. Playback started, the garage reopened, a new run showed $0, and an offline reload displayed the saved $1,143. I inspected garage.png, screenshot.png, drive.png, delivery.png and results.png in oneshot/. These are separate production screenshots, not a video.

The headless rule suite checks seeded routes to all stops, all ramp centerlines, input-driven pickup and delivery for all three taxis, timing boundaries, repeated-action limits, traffic bounds for five simulated minutes, item caps and a complete input replay. An initial shortcut test incorrectly kept driving into the next block after crossing the exit. I corrected its stopping condition and reran the suite.

| Environment / accessibility | Verified |
| --- | --- |
| Headless Chromium, WebGL 2, keyboard, button clicks, 1280 × 720 | Production loop as described above. |
| Standard physical gamepad, desktop Chrome/Edge/Firefox/Safari, 1080p or high DPI | Not tested. |
| HUD and subtitles | Visually checked in captured scenes at 100%. No 125/150% zoom tests. |
| Reduced motion, color differentiation and audio | Code paths present. No formal accessibility review, listening test or physical controller test. |
| GPU targets and long play | No hardware frame-rate data, full route balance pass, or multi-browser replay comparison. Full replay equality was checked in Node. The browser check only started playback. |

## Assumptions and deviations

- Prioritized the complete timed fare loop. The single starting hub faces a straight introductory route. The next passenger and subsequent destinations can vary. The shorter 744 × 624 m footprint fits in memory without streaming.
- Used a custom fixed-step arcade controller with ground heights and separate vertical flight. No Rapier, suspension model, interpolated rendering, React or IndexedDB. Plain DOM and local storage suit the small menus and latest replay.
- Pickup radius is 4.6 m and destination radius is 6 m. A geometry-based brake assist makes aligned keyboard stops more forgiving. Grip turns use the same short brake-release window as Surge Start. All cabs are immediately playable.
- Shift lengths follow the explicit 60-second opening clock and small extensions. Most Arcade runs will be much shorter than the aspirational five to twelve minutes. Quick Shift gives a predictable five minutes.
- Replay is a local re-drive of the latest completed run using recorded inputs. A software browser is used for functional checks only.

## Known issues and limitations

- Tight turns and oblique wall contacts can produce abrupt camera changes, clipping or a temporary hidden cab. Some road paint and contact shadows can intersect on slope transitions.
- The six district names share a modular kit. Traffic can bunch up, intersect on turns or clip through props. Signaling is simulated but decorative street lights are static. The radar can switch its proposed route quickly near intersections.
- Course breadth, advanced training, passengers, settings and long-term progression are limited. There is no verified online competition. Local storage may be unavailable or cleared. No hardware performance guarantee.

## Self-assessment

- **Playability 8/10.** A forgiving first fare, frequent rider choices, responsive controls, time pressure and retry make a complete short session, though sharp corners demand practice.
- **Visual polish 8/10.** The waterfront, custom taxi, HUD and original music establish a consistent arcade identity, with repeated architecture and limited animation elsewhere.
- **Brief fidelity 7/10.** The shift loop and much of the scoring and map data are present, while the physics stack, traffic depth, training suite, hardware validation and progression fall short of the production brief.