# Farestorm one-shot report

## Summary

Farestorm is a playable Arcade Shift set on the waterfront roads of Galeport. Drivers can pick a cab and callsign, chain passenger deliveries, spend Tailwind, and chase a rank and locally saved best score. The build uses original procedural city geometry, cab models, signage, effects, and synthesized audio.

## Brief coverage

| System or acceptance criterion | Status | Slice coverage |
| --- | --- | --- |
| Launch, cab and driver selection, complete Arcade Shift, results, retry | Done | Garage selection through the ranked result screen and immediate retry. |
| Three handling variants and standard gamepad input | Partial | Three tuning profiles and a standard-mapped driving adapter. Physical controllers were unverified. |
| Advanced driving and recoveries | Partial | Surge Start, handbrake drift, Grip Turn, Tailwind, ramp airtime and penalty-based stopped/water recovery. No oncoming score or suspension model. |
| Pulse, tip chain, anti-farming, and charge | Done | Fixed-step event rules, timed multiplier tiers, repeated-style limits, collision resets and charge consumption. |
| Passenger offers, patience, grade, payout, time extension, and text radio | Done | Tier-marked rings, automatic boarding, road guidance, personal and shift grace, payout breakdown and local fare rotation. |
| Full Galeport, passengers, destinations, and cuts | Partial | One compact city, 22 offers, eight named guest profiles, 12 destinations and six gate-tracked cuts. Harbor has the most authored scenery. |
| Traffic lanes, following, collision recovery, and signals | Partial | 18/35/48 agents on seeded lane loops, with following and lateral collision recovery. Signal scheduling and intersection negotiation are absent. |
| Pedestrian safety assist and pedestrian AI | Not started | Hailing figures are visual props beside boarding rings. |
| Skill School, Quick Shift, Time Trial | Not started | Arcade Shift is the available mode. |
| Local progression, ghost runs and verified leaderboard | Partial | Local best, shortcut discoveries and settings persist. Ghosts, medals and leaderboard verification are absent. |
| Camera, controls, accessibility and errors | Partial | Three views, look controls, expanded map, text radio, tier shapes, mute, reduced motion, WebGL 2 and context-loss messages. Full remapping and scaling audits are absent. |
| Audio and original asset identity | Partial | Synthesized beat, engine, tire, countdown and fare cues, original models and text. Passenger voices, zone mix, and richer model rigging were deferred. |
| Static offline build | Done | Relative Vite paths, web manifest, and a service worker that precaches the production build. |
| Performance and streaming | Partial | Instanced traffic, material-batched geometry, bounded simulation catch-up, pooled effects and automatic resolution reduction. The city is resident and the target-hardware benchmark was unverified. |

## Architecture

Vite builds a static, sub-path-safe site. React owns menus and HUD state, and Babylon.js renders the WebGL 2 scene independently. `sim.ts` advances a headless 60 Hz model with a chassis grip and velocity approximation, block collision, seeded traffic and arcade ramp impulses. Render interpolation reads the previous and current taxi pose. `score.ts` applies payout and Pulse rules to simulation events. `world.ts`, `traffic.ts` and `fares.ts` hold road, lane and fare data independently of Babylon meshes. `city.ts`, `vehicles.ts` and `render.ts` construct the visual scene. `audio.ts` generates sound locally, and `storage.ts` validates versioned local storage.

The three tiers pay 550, 900 or 1,450 base points. Pace adds 450, 300, 150 or 0 by grade, stop accuracy adds up to 250, and in-trip tips are included in the fare breakdown. Grade and tier award one to six extra seconds before the 90-second clock cap.

## Verification

- `npm ci --no-audit --no-fund` after removing `node_modules` and `dist` installed 77 packages with Node 22.12.0 and npm 11.4.2.
- `npm test` passed 16 of 16. Tests cover a driven delivery with default traffic, fare chaining, both grace windows, payout thresholds, repeated-action limits, stopped recovery, shortcut and destination clearance, and a two-minute 48-agent seeded traffic soak.
- `npm run build` passed strict TypeScript and produced static `dist/index.html`, `dist/sw.js`, and 2.06 MB of bundled assets.
- `npm run capture` served the production build on a nested arcade path and captured a real keyboard-driven trip to Breakwater Ferry in Chromium 143 at 1440×900. The screenshot shows a boarded passenger, active patience timer, a moving cab, and the destination ring. A full run via `node scripts/capture.mjs --keep-screenshot` passed at the same sub-path. It used Light traffic and browser-frame keyboard events for reproducible stopping. The run earned a Blazing drop worth 1,450 points and four extra seconds, reached ranked results, saved the best score, retried cleanly and reloaded offline through the service worker. Pause, map, camera switching and a 1280×720 canvas resize also passed. The browser wrote `oneshot/fare-complete.png` and `oneshot/results.png`.
- The build was not tested on a physical gamepad, in Firefox or Safari, or against the brief’s GPU frame-time targets.

## Assumptions and deviations

- The slice starts from one harbor hub. The first short fare stays on the waterfront so a player can learn the stopping thresholds before taking cross-city fares.
- The compact city prioritizes a connected street grid and a distinct harbor. District names describe areas of a single resident map with mostly level roads.
- Static obstacle handling and a custom drift model replace Rapier and raycast wheels. Ramp takeoffs are triggered at authored positions.
- Driver choice changes the results callsign. Cab choice changes tuning and model. Garage choices are available immediately.
- The browser saves versioned local JSON. It uses a fixed Arcade traffic seed, with no network or telemetry.
- The principal capture is headless browser gameplay. Tuning data and scoring formulas are available in source. Full frame telemetry plots, a verifier design, and recorded ghost playback are outside this slice.

## Known issues and limitations

1. Arcade Shift is the sole mode. Skill School, time trials and ranked ghosts are absent.
2. Traffic follows lanes and queues but can bunch at crossings. It has no signal scheduling, pedestrian AI, or traffic rerouting.
3. Most districts share level streets and modular buildings. The slice has 12 destinations and six cuts, with a richer harbor than inland areas.

## Self-assessment

- **Playability 7/10.** The shift loop is complete and readable, with several viable fares and a repeatable opening, while the density of authored routes is limited.
- **Visual polish 8/10.** The cab, waterfront, signage and instruments share a coherent identity, with simpler geometry and animation outside the harbor.
- **Brief fidelity 6/10.** The delivery, clock, Pulse and Tailwind loop is in place, with smaller world and mode scope and simplified physics.