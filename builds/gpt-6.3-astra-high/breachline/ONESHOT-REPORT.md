# Breachline — Oneshot report

## Summary

Breachline is a local first-person Team Clash game set on the sunlit industrial deck of Relay Station K-17. One human and up to eleven bots share a fixed-step match with configurable rules, five editable kits, short respawns and three Momentum rewards. The loop ends with a team scoreboard, personal statistics, locally saved XP and a Play Again option.

## Brief coverage

| System or acceptance criterion | Status | Evidence and scope |
| --- | --- | --- |
| Launch into Practice, kit selection, match, results and requeue | Done | Account-free local menu, countdown, live HUD, results, replay and saved profile. |
| Team Clash scoring and clock | Done | 6v6, 75 points or 8 minutes, assist credit, overtime and score cap. |
| Practice configuration | Partial | Team size, difficulty, time and score are selectable. No latency lab, zero-bot option or aim diagnostics. |
| Online twelve-client match, single signed result and requeue | Not started | No room server, matchmaking, online transport or signed results. |
| Movement and 80 ms reconciliation | Partial | Walk, sprint, crouch, jump, low mantle, ADS and collision run locally. No reconciliation or RTT test. |
| Nine functional weapons against authoritative opponents | Partial | Nine simulated profiles, staged reload timing, recoil, ammo, falloff, hit zones and feedback. Local authority only. No penetration. |
| Equipment and all support actions | Partial | Frag, line-of-sight flash, scan, delayed mortar and equipment refresh. Missing alternate options, physical support devices and advanced targeting checks. |
| Earn all Momentum tiers without support chaining | Done | Thresholds at 3, 5 and 8, half credit for assists, reset on death and support elimination exclusion tested locally. |
| Death recap and privacy | Partial | Attacker, distance, source, direction and recent damage amounts. No time-scaled timeline, replay or attacker camera. |
| Spawn safety over 10,000 trials | Partial | Randomized single-opponent scenarios check the 22 m visibility exclusion. No full-team stress proof or explosion danger scoring. |
| AI perception and legal combat | Partial | Occlusion, reaction, noise, strafing, graph routes, reload, equipment and support. Simplified tactics and memory. |
| Loadout integrity and progression | Partial | Five saved kits, nine profiles, three modification and three perk choices, XP and levels. ID checks on load, no service validation, mastery or unlock tree. |
| 150 ms RTT with packet loss and jitter | Not started | No network path to emulate. |
| K-17 world and navigation | Partial | Three connected outdoor lanes, spawns, industrial buildings and dish. No accessible interiors, tunnel, flank doors or catwalk. |
| Graphics and animation | Partial | Generated hard-surface meshes, static sun shadow map, custom sky, fog, articulated legs and first-person action animations. No LOD chain, baked GI or ragdolls. |
| Audio and visual feedback | Partial | Panned procedural sound, HUD, feed, hit indicators, impacts, tracers and direction warnings. No soundtrack, recorded voice or convolution. |
| HUD, settings, accessibility | Partial | Radar, score, names, ammo, support, health, sensitivity, motion, volume, FOV and resolution controls. No rebinding, contrast presets or full accessibility suite. |
| 60 FPS median and server budget | Not started | No target-machine frame percentile benchmark or server timing capture. |
| Pointer, visibility, graphics and network recovery | Partial | Focus and lock loss pause, denial has a drag fallback, WebGL errors offer reload. No network recovery. |
| Original assets and identity | Done | Original generated environment, HUD, models and sounds, licensed fonts. See ASSETS.md. |
| Hosted artifacts, replay tools, benchmark, video | Partial | Static build, source, tests, browser harness, screenshots and local run guide. No hosted stack, replay inspector, benchmark suite or video. |

## Architecture

- Strict TypeScript and Vite bundle a relative-path static application. React renders menus and the scoreboard. A separate Canvas 2D HUD draws the radar, events, reticle and status information without React rendering each frame.
- `src/data.ts` holds the balance table, equipment choices, wall primitives and ray queries. `src/nav.ts` derives a two-meter waypoint graph and searches it for bot routes. The same geometry informs visibility, collision and radar.
- `src/sim.ts` owns the 60 Hz match, seeded random stream, units, bots, equipment, cooldowns, score, damage log and event queue. The simulation imports no renderer or UI. It uses planar collision against expanded boxes plus vertical movement and surface heights.
- `src/geo.ts`, `src/world.ts`, `src/models.ts` and `src/render.ts` construct Babylon.js vertex batches, lighting, camera, procedural models and a bounded effect pool. The viewmodel is rendered separately from the simulation's eye ray. `src/audio.ts` synthesizes and pans sounds with a voice cap.
- `src/main.tsx` connects browser input to the fixed-step accumulator, handles transitions and stores versioned guest data in localStorage. Simulation tests live in `src/*.test.ts`. The production smoke harness is `check.mjs`.

## Verification

Environment was Windows, Node.js v22.12.0 and npm 11.4.2. Browser checks used Playwright's Chromium headless shell with software WebGL 2. I started and closed a temporary HTTP server bound to 127.0.0.1 on port 5820. The game loaded at `/play/gpt-6.3-astra-high/breachline/`.

| Command or check | Result |
| --- | --- |
| `node --version`, `npm --version` | v22.12.0 and 11.4.2. |
| `node node_modules/playwright/cli.js install chromium --only-shell` | Downloaded Chromium 141.0.7390.37 into a temporary workspace-local browser directory. |
| `npm test` during development | First 18 passed. During a subsequent run the expanded suite reached 23 passed and one timeout while Chromium was active. The timeout was raised and final tests ran serially. |
| Clean removal of `node_modules` and `dist`, then `npm ci` | 116 packages installed. npm reported 1 moderate and 2 critical dependency advisories. I did not assess exposure or apply a forced update. |
| `npm test` after clean install | **24 passed, 0 failed** in 2 files, 14.75 s total. Tests include seeded input reproduction, movement, hit and reload behavior on all nine profiles, HP, respawn, assist, tier and overtime logic. A stationary observer match ended 75–73 at 199.57 s of simulated time. |
| `npm run build` after clean install | Strict TypeScript and Vite succeeded. Static dist/index.html and relative asset chunks, main JS 1,518.50 kB (384.16 kB gzip). |
| `$env:REQUEUE="1"; node check.mjs` | Earlier production build, real 10-point match observed hands-off at reduced resolution. Vector won 10–8. Play Again started a fresh round, then 350 XP persisted across a page reload. See oneshot/results.png. |
| `$env:FULL='1'; $env:DENIED='1'; node check.mjs` | Fresh production build, exit 0. Loaded menu and kit editor, deployed, acquired Pointer Lock, moved, aimed, fired, showed scoreboard and paused. Forced a lock refusal on resume and observed the fallback notice. Captured the gameplay PNG and supplemental views at 1440 × 810. |

For the browser commands I set `$env:PLAYWRIGHT_BROWSERS_PATH="$PWD/.browsers"` in each shell. The browser download was removed after capture. Earlier captures exposed a camera inside a roof and a blocked first view. Both were fixed before final capture. The results/requeue check preceded the final cosmetic changes and protection-distance adjustment. I did not run a full 75-point match in the browser or test physical mouse feel, perceived audio quality, a real browser embedding restriction, context loss, other browsers, network conditions or GPU frame-time percentiles.

## Assumptions and deviations

- The evaluation prioritizes a complete offline loop. A single player occupies seat 01 on Vector. Bots fill the remaining selected seats. There are no simulated online counts, login flow, or remote services.
- K-17 is compressed to roughly 76 × 94 m. The deck is built around connected outdoor approaches and an oversized central dish. Static boxes replace dynamic doors and Rapier capsules. Models use shared procedural families with changes in proportions, accent materials, attachments and timing.
- Practice makes all choices available immediately. Each slot supports a primary, sidearm, one modification and one perk. Lethal, tactical and support options are shared. XP tracks participation and performance without stat bonuses.
- A tie after the extra minute is recorded as a draw. The local match pauses for the kit editor, including during the recap. Browser-local data is a convenience and carries no online trust.

## Known issues and limitations

1. Local bots only. There is no online room, client prediction, reconnect, dedicated authority or hosted profile persistence.
2. Bots can hesitate at corners, cluster in a lane, or lose a route. The small outdoor arena lacks much of the production map's vertical and indoor play. Cover, equipment collision and animated hit regions are approximations.
3. Software WebGL can run slowly. The accumulator caps catch-up at 150 ms per rendered frame, so severe stalls slow match time. The render-scale control can reduce GPU cost. No physical desktop GPU performance or cross-browser quality claim is made.
4. The smaller equipment and support roster, simplified animation and audio, and local progression omit several production systems. A Pointer Lock denial makes looking and firing less independent in drag mode.

## Self-assessment

- **Playability — 8/10.** The local loop works through requeue, with quick resets and meaningful kits, though bots occasionally bunch up.
- **Visual polish — 8/10.** The station has a recognizable skyline and legible HUD, while angular characters and simple material shading are visible compromises.
- **Brief fidelity — 6/10.** The local core reproduces the requested match cadence and scoring, with online infrastructure and much of the content breadth still missing.
