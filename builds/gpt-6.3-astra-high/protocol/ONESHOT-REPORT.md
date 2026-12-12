# Last Protocol

## Summary

Last Protocol is a complete local Cipher Breach practice loop for one player and nine bots. The player can buy gear, contest either vault, spectate, switch sides and finish a quick or extended match. A first-person WebGL scene, a live HUD and a post-match round chart present the simulation without an external service.

## Brief coverage

Status refers to the requested production feature. The arcade manifest separately rates completion of the playable slice.

| System or acceptance criterion | Status | Evidence and boundary |
| --- | --- | --- |
| URL launch and local practice | Done | Static sub-path build, WebGL 2 check, bot-filled teams and two lengths. |
| Matchmaking, warmup and ten connected clients | Not started | There are no online rooms, reservations, ready checks or warmup. |
| Match flow, both halves, overtime and result | Partial | Local 5v5, side reset, timed rounds, cap and replay button work. Results are ephemeral. |
| Purchase, refund, survival, loss steps, drop, pickup, rewards and cap | Partial | Fixtures exercise local transactions and carryover. No teammate requests, transaction IDs or replay log. |
| Cipher carrier, recovery, both vaults, defense and disarm | Done | Local fixtures cover 3.2-second links, both disarm times, interruptions, elimination and expiry. |
| First-person camera and movement | Partial | Pointer lock, walk, crouch, jump, acceleration, stance and speed effects. No remapping, toggles or pose quantization. |
| Firing, recoil, reload, hit zones, protection and falloff | Partial | Seeded hitscan, three height bands, fixed cooldown and timed magazine transfer. No penetration, rewind, team damage or melee. |
| Twelve weapons, utilities and equipment | Partial | Five fictional profiles, one smoke type, armor, helmets and kit. No bouncing throwable simulation. |
| World, material kit and original routes | Partial | Compact grade-level lanes, painted directions and distinct A/B structures. No walkable gantry, crawl route, glass breakage or split-level mid. |
| Map scanner and route consistency | Partial | Tests check spawn safety, vault bounds, solid centers, sample rays and corner paths. No exhaustive visual, light, grenade or stuck-point scan. |
| Bot tactics and information | Partial | Local vision queries, smoke, reaction delays, waypoint travel, pickup, site takes, holds, rotation and retakes. No utility planner, saves, or complete hearing model. |
| Spectator and minimap information | Partial | Team-only camera cycling and ally radar. Local scene state is accessible to the browser. No secure visibility filtering. |
| HUD, buy, settings, scoreboard and post-match analysis | Partial | Live status, local purchases, map, round winner bars, personal closing cash and roster stats. No trade breakdown or history browser. |
| Rendering, animation and LOD | Partial | Original procedural environment, two team palettes, articulated legs, first-person motion, shadows and short effects. No rigged content pipeline or LOD tiers. |
| Sound and accessible cues | Partial | Synthesized spatial cues, direction feedback, timers and feed. No announcer, music, captions, room acoustics or perceptual validation. |
| Persistence and accessibility | Partial | Local preferences cover sensitivity, volume, viewmodel motion, amber reticle, dynamic gap and difficulty. No key editor or full colorblind mode. |
| Competitive, unranked, progression and services | Not started | Practice only, no accounts, ratings, persistent cosmetics, reports or service layer. |
| Network authority, reconciliation, latency and packet-loss criteria | Not started | No wire protocol, server, lag lab, clock sync, or 100 ms RTT test. |
| Reconnect, duplicate control and anti-cheat | Not started | Offline pause only. No remote identity, reconnect, or anti-cheat mechanisms. |
| Performance acceptance | Not started | No representative hardware frame-time or server-load benchmark. |
| Originality and licensed assets | Done | Project-authored geometry, sound, layout and interface with licensed library and typefaces listed in ASSETS.md. |
| Production artifacts | Partial | Source, static build, rules, map, automated checks, screenshots and notices. No hosting guide, rating notes, threat model, collision hash, replay tools or recorded match video. |

## Architecture

- **Simulation** uses strict TypeScript and a 1/64 second step. `src/sim.ts` owns local actors, bots, objective, purchases, equipment, rewards, side changes and results. Inputs are sampled in `src/main.ts`. The same movement and combat methods run for the user and bots. Timing-dependent tests advance ticks without a browser.
- **Map runtime** in `src/map.ts` supplies bounds, callouts, zone checks, expanded solid queries, ray tests and a visibility graph with precomputed shortest distances. The renderer and both maps consume the same source blocks. A separate Y motion term handles jumps.
- **Content** lives in `src/content.ts` under ruleset `annex-1`. The local input interface includes movement, stance, jump, fire and interaction. Look angles and one-off actions are applied directly in the local client. There is no network schema.
- **Rendering** uses Three.js with WebGL 2, merged colored geometry, a generated ground texture and a cached static shadow map. `src/mesh.ts`, `src/world.ts`, `src/models.ts` and `src/render.ts` handle construction and presentation. A separate viewmodel pass keeps animation independent of aim.
- **Interface and audio** use DOM menus, Canvas 2D HUD in `src/hud.ts` and Web Audio synthesis in `src/sound.ts`. Keeping these independent of tick code made it possible to test the game rules directly. Vite bundles all runtime dependencies and fonts locally.

| Fictional profile | Cost | Magazine | Base game damage | Reload in seconds |
| --- | ---: | ---: | ---: | ---: |
| P-5 Vela | Included | 15 | 29 | 1.45 |
| Kite-9 | 1,250 | 32 | 22 | 1.70 |
| Aster 4 | 2,650 | 30 | 35 | 2.00 |
| Krait 7 | 2,900 | 24 | 44 | 2.30 |
| Sable DMR | 3,100 | 12 | 62 | 2.25 |

| Economy rule | Credits |
| --- | ---: |
| Full opening / Quick opening before auto-buy | 800 / 3,800 |
| Vest / vest with helmet | 650 / 1,000 |
| Kit / Veil | 400 / 300 |
| Win / first loss / maximum loss | 3,000 / 1,900 / 3,100 |
| Consecutive loss increment | 400 |
| Surviving timeout loss | 1,000 |
| Individual arm or disarm / attacking team arm bonus | 300 / 600 |
| Elimination / Kite-9 elimination | 300 / 430 |
| Balance cap | 12,000 |

## Verification

On Windows with Node 22.12.0 and npm 11.4.2, I removed the local `node_modules` and `dist` directories and ran the following checks in order. npm used a workspace cache with offline preference and audit and funding messages disabled.

| Command | Observed result |
| --- | --- |
| `npm ci` | Installed 108 packages from the lockfile. |
| `npm test` | 20 passed, 0 failed. Includes a repeatable quick match, forced extended scoring sequence, route checks, economy fixtures, bot objective drill, smoke, movement and combat checks. |
| `npm run build` | TypeScript passed, Vite 6.4.6 transformed 16 modules. Output includes dist/index.html, 536.60 kB JS (145.75 kB gzip), 6.60 kB CSS and local fonts. Vite warned about a chunk over 500 kB. |
| `npm run capture -- --match` | PowerShell/npm consumed the flag. Smoke checks passed, including a positive immediate pointer lock reading, with no extended match in this invocation. |
| `node capture.mjs --match` | Headless Chromium completed a 3–0 quick match, saved the result and returned to the menu. No uncaught page or console errors recorded. |

The harness served `dist/` at `/play/gpt-6.3-astra-high/protocol/` on localhost port 5830. It opened guide and settings, started play, bought, refunded and bought again, moved, fired, sent reload input, checked the scoreboard and opened the tactical map. The gameplay frame in [oneshot/screenshot.png](oneshot/screenshot.png) and [result](oneshot/result.png) are 1280 × 720. I inspected rendered screenshots. The driver reported readback stalls with software GL. The harness advances requestAnimationFrame timestamps deliberately and uses a smaller viewport during the automated match continuation, restoring 1280 × 720 for the result. These are functional checks only.

The first test run exposed a fixture assigning a read-only player name. I fixed the fixture to assign coordinates only and added a voluntary handoff test before the clean run. I copied the third-party license texts into `public/licenses` and the finished `dist/licenses` after building.

| Browser or check | Result |
| --- | --- |
| Chromium headless shell with SwiftShader | Smoke, screenshot and quick match passed. An immediate pointer-lock probe was false in the extended run and true in the clean smoke run. |
| Desktop Chrome, Edge, Firefox and Safari | Not tested directly. |
| Physical mouse feel, audible mix, 1080p performance and 1% lows | Not verified. |
| Full extended match in the browser, all possible bot states and cross-browser parity | Not verified. Extended scoring and side changes tested in simulation. |

## Assumptions and deviations

- Complete status describes a playable local vertical slice. All simulation truth is in one tab. The production multiplayer scope remains open.
- Quick practice defaults to first to three, a 12-second buy phase, a refundable starting rifle and side swap after two rounds. Full practice uses the requested phase clocks and side swap after eight rounds. At the 20-round limit, a tie is a draw.
- Three.js, DOM screens, analytic collision, Node tests and a visibility graph substitute for Babylon.js, React, Rapier, Vitest and a navmesh. The design favors a small self-contained build.
- Survival keeps equipment, with ammunition replenished at each new buy. Death drops the primary and the Spike when carried. The local player can voluntarily hand off the Spike. There is no friendly damage.
- The Veil deploys directly at a bounded point and blocks sight for 17 seconds. No carving or grenade preview is modeled. After death, holding Space advances the entire local simulation at 4× while the round is active.

## Known issues and limitations

1. Single-tab practice has no ten-client networking, remote authority, matchmaking, reconnect, competitive services or durable match records.
2. The compact map, five equipment profiles and one utility type cover a subset of the brief. Bots can overlap, choose repetitive routes and decide a round before the player reaches a vault. They share objective information and their timing is faster than the production targets.
3. Software-rendered headless checks do not establish competitive frame rate, mouse feel or browser compatibility. Pointer capture depends on browser permissions. Decorative trims and elevated structures have simpler collision than their rendered geometry.

## Self-assessment

- **Playability 8/10.** The quick match, side changes, purchases, team spectating and results form a playable loop, though bot behavior can dominate a round.
- **Visual polish 8/10.** The campus, signage, equipment, consistent HUD and menus provide a distinct identity, while the characters and animation remain stylized and simple.
- **Brief fidelity 5/10.** The local rules cover much of Cipher Breach, but the central multiplayer contract and much of the content pipeline remain unbuilt.
