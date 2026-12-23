# Farestorm: one-shot report

## Summary

Farestorm is a complete, playable browser taxi game: choose a taxi, pick up and deliver passengers against two clocks, get ranked, save the score and restart. It has one original city with 32 destinations and 19 shortcuts, three taxis, 24 passengers, and four modes, with all art and sound generated in code. The main gaps are no leaderboard server, no detail levels or visible damage on models, 1% low frame rates below the brief's target, and no human playtest.

## Brief coverage

### Systems

| System | Status | Note |
| --- | --- | --- |
| Arcade Shift | Done | 60 s start, fares extend it, rank D to S. |
| Quick Shift | Done | Fixed 5 minutes, no extensions. |
| Time Trial | Done | Six fixed-seed chains with medals and a ghost of your best run. |
| Skill School | Done | Ten lessons, completed in order by a scripted driver in tests. |
| Vehicle handling | Done | Raycast suspension with an arcade grip model; seven surfaces. |
| Fares and passengers | Done | 24 passengers with tastes, barks and subtitles; five grades. |
| Scoring, Pulse, Tailwind | Done | Ten style categories, decay, and anti-farm rules. |
| City | Done | Six districts, hills, viaduct, canal, beach and harbour. |
| Traffic | Partial | 38 vehicles in Arcade Shift with signals, following and knock-and-recover. No emergency vehicles, and no distant impostor traffic. |
| Pedestrians | Done | They leap clear and are never solid; scaring one costs score. |
| Camera | Done | Near, far and bumper views, free look, glances, look back. |
| Pickups | Partial | Tailwind tokens and clock sparks. No repair arch; each delivery repairs the taxi instead. |
| Damage | Partial | Crashes slightly reduce top-end performance until the next delivery. No visible dents. |
| Progression | Partial | Taxi unlocks, paint, medals, records, shortcuts. No driver rank, outfits, decals or music unlocks. |
| UI and HUD | Done | All menus, map, minimap, results, pause, and error screens. |
| Settings and accessibility | Partial | Quality presets, volumes, keys, HUD size, subtitles, high contrast, reduced motion, reduced flashes. No separate texture, shadow or reflection controls, and no gamepad remapping. |
| Audio | Partial | Everything is synthesised live: engine, tyres, crashes, voices, layered music. One adaptive score rather than several tracks; no per-district ambience mix. |
| Rendering | Partial | WebGL 2, sun shadows, instancing and three presets. No LODs, WebGPU, baked lightmaps or cell streaming; the whole city stays loaded. |
| Persistence | Done | IndexedDB with migration and recovery from damaged saves. |
| Offline play | Done | Service worker, tested with the network off. |
| Leaderboard and daily seed | Not started | Optional in the brief, and this contract requires no backend. Nothing in the UI refers to it. |
| Road and shortcut editor | Not started | The city is defined in code. |

### Acceptance criteria

| Criterion | Status | Note |
| --- | --- | --- |
| New user can go from launch to restart | Partial | Each step passes separately, in unit tests and browser checks. No single run covers the whole path, and no person has tried it. |
| Three distinct taxis, keyboard and gamepad | Partial | Measured differences below. Gamepad was tested with a simulated pad only, and "no taxi dominates" was not measured. |
| Moves trigger only under their conditions | Partial | Surge Start, Snap Drift, Grip Turn, Tailwind, oncoming, needle and clean sector have positive and negative tests. Others are covered less strictly. |
| Pulse builds, decays, resets, resists farming | Done | Unit tests. |
| Fare loop works end to end | Done | Unit and browser tests. |
| 32 destinations reachable; shortcuts valid | Partial | All routes checked by the router, and all 19 shortcuts driven forward with physics. Two save almost no distance, and Girder Leap is one-way. |
| Traffic obeys lanes and signals, recovers | Done | Two-minute test for gridlock, overlaps, red lights and pop-in, plus a crash test. |
| Pedestrian safety | Done | Tested with 12 deliberate drives at walkers. |
| Fixed-seed trial repeats exactly | Done | State hashes match, on this machine. Not compared across browsers or CPUs. |
| Reset from stuck, flipped or water | Done | Tested with penalties. |
| Scores and ghosts persist; leaderboard rejects tampering | Partial | Local scores were reloaded successfully. Ghosts were checked in the same session. There is no leaderboard. |
| 60 FPS median, 50 FPS 1% low | Partial | Median 52 to 61 at 1080p on an M1; 1% lows of 22 to 36. See Verification. |
| HUD at 100, 125, 150%; options work | Partial | Main HUD panels do not overlap at either resolution. High contrast and reduced flashes were not visually reviewed. |
| No proprietary content | Done | All names, lines, layout, art and music were made for this project. |

## Architecture

- **Simulation** (`src/sim`, `world`, `vehicle`, `traffic`, `fares`, `score`): a fixed 60 Hz step with seeded randomness and Rapier physics. It has no access to the page or renderer, and a test enforces that.
- **Events:** the simulation emits typed events. Scoring, HUD, audio and effects react to those events and read simulation state; they never change it.
- **Presentation:** Babylon.js draws interpolated states. React handles menus. The in-game HUD is plain DOM for speed.
- **City:** built at load from one layout, which feeds geometry, collision, lanes, routing and the map.
- **Autopilot** (`src/sim/bot.ts`): drives through the same inputs as a player. Tests, balance runs and captures use it.

The production build accepts URL options for checks: `?debug`, `?mode=`, `?seed=`, `?quality=` and `?bot=fast`. Autopilot shifts are not added to the score table, but autopilot Time Trials do save times.

## Verification

Machine: Apple M1, macOS, Node 24.24.0, headless Google Chrome. Other work was running on the machine during the benchmarks.

| Check | Command | Result |
| --- | --- | --- |
| Clean install, tests, build | `npm ci && npm test && npm run build` | From a clean state: install succeeded, 84 tests passed and 0 failed, build succeeded |
| Browser checks on `dist/` from a sub-path | `node tools/e2e.mjs` | 64 checks passed, run group by group. Three gamepad checks failed once when several browsers started together; the test tapped before the menu had settled. I added a wait, and they passed again under similar load |
| Handling | `npx vitest run --config tools/vitest.tools.ts telemetry` | 0 to 100 km/h in 4.60, 4.72 and 5.07 s; top speed 146, 158 and 167 km/h (Gull, Breaker, Tempest) |
| Balance, 3 seeds per skill | `npx vitest run --config tools/vitest.tools.ts balance` | Casual autopilot 168 to 176 s, rank C to D. Steady 310 to 367 s, A to C. Fast 360 to 610 s, A to S |
| Frame rate, 1920×1080, two 8 s runs each | `node tools/bench.mjs <url> 8 high,medium` | High: median 59.9 and 56.2, 1% low 36.4 and 22.2. Medium: median 60.6 and 51.5, 1% low 34.7 and 25.4 |

An empty page on the same machine had a 1% low of about 44 to 48 FPS, so part of the shortfall is the test environment. High draws about 580 calls per frame, over the brief's 350 to 550 budget.

Screenshots in `oneshot/` are unedited captures of the production build. The gameplay ones were driven by the autopilot.

**Not verified**

- Play by a person: feel, difficulty and fun are judged only from measurements, autopilot runs and screenshots.
- Sound by ear. The mix was measured as active and not clipping, but nobody has listened to it.
- A physical gamepad, including vibration.
- Edge, Firefox, Safari, Windows, or a visible browser window.
- Long-session memory use.

## Assumptions and deviations

- **Boarding a passenger adds shift time.** The brief's delivery bonuses alone could not sustain a 5 to 12 minute shift. Delivery grades add 5, 3, 1 or 0 seconds plus a distance bonus, and all awards shrink as the shift goes on.
- **The pickup ring is 6.5 m wide in radius.** The brief's 3.5 m zone sits inside it and earns the clean-stop bonus.
- **Camera is on V,** because the brief assigns C to both camera and glance.
- **Two taxis reach 100 km/h slightly faster** than the brief's 5 to 7 seconds.
- **Assets are generated in code,** not loaded as glTF, KTX2 or audio files. The build is about 7 MB in total.
- **Traffic below 100% or Easy Drift marks a score as assisted.** Time Trials always use set traffic.

## Known issues and limitations

1. Frame rate dips under load. 1% lows miss the 50 FPS target on an M1 at 1080p. Automatic quality steps down when this persists.
2. Weaker players get short shifts. The casual autopilot lasted about three minutes, below the brief's 5 to 12.
3. Low Tide Line and Seawall Skim are about as long as the legal route. They avoid traffic but save little distance.
4. Rank S may be too easy for experts: the fast autopilot reached it in two of three runs.
5. The camera can still be briefly blocked by lamp posts, walkers or tree trunks.
6. Taxi interiors are hidden behind dark glass, and passengers hop in through a roof hatch rather than a door.
7. Ghosts from a changed rules version are not detected as outdated.

## Self-assessment

- **Playability: 8/10.** The full loop, all modes and restart work, but nobody has played it by hand.
- **Visual polish: 8/10.** The city is colourful, coherent and readable at speed, though models are simple and have no detail levels.
- **Brief fidelity: 7/10.** The core game is all there; the leaderboard, streaming, visible damage and some progression are not.
