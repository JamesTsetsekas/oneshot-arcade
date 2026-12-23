# Breachline: one-shot report

## Summary

This run built a playable vertical slice of Breachline: one finished island map, 6v6 Team Clash against bots, a Practice mode, all nine weapons, the full MVP kit, and level 1 to 30 progression in a static web build. The simulation is authoritative and shared by the browser, an optional Node match server and the tests, so bot matches already use the same prediction, reconciliation and lag compensation as online play. The main gaps are the service side of multiplayer (matchmaking, accounts, regions), a replay inspector, and any testing by hand or outside headless Chromium.

## Brief coverage

### Systems

| System | State | Note |
|---|---|---|
| Core loop, Team Clash, Practice | Done | First to 75 or 8 minutes, sudden death, results, XP, play again. |
| Bot backfill | Done | Bots fill every empty seat; a human joining a server replaces one. |
| Movement and camera | Done | Walk, sprint, crouch, jump, mantle, ADS slowdown. All tuning is data. |
| Controls | Partial | Full remapping and hold/toggle options. E (interact) and V (fire mode) are left out because nothing in the slice uses them. |
| Combat | Done | Hitscan with rewind, falloff, hit zones, penetration, staged reloads, regeneration, melee, spawn protection. |
| Weapons, attachments, perks | Done | 6 primaries, 3 sidearms, 11 attachments, 9 perks. |
| Equipment and support actions | Done | 6 equipment items and 6 support actions, all decided by the simulation. |
| Map: Relay Station K-17 | Done | About 115 x 95 m, six districts, path-traced lightmap. |
| Bots | Done | View cone, awareness delay, hearing, memory, routes, equipment, supports, three skill levels. |
| Physics | Partial | Own analytic collision instead of Rapier. No rigid bodies: deaths are authored falls and debris is decorative. |
| Loadouts and progression | Done | Five slots per mode, 30 levels, finishes, reticles, starter assignments. No separate badge system. |
| HUD, menus, settings | Partial | Missing: a pre-match lobby, a texture-quality setting and a high-ping warning. |
| Visuals | Partial | Everything is procedural and original. No LODs or compressed GPU textures, and characters are stylized rather than realistic. |
| Audio | Partial | Synthesized effects, ambience and music with a spatial mixer. Announcer lines are text and tones, with no recorded voice. |
| Netcode | Done | Binary protocol, 60 Hz simulation, 20 Hz snapshots, prediction, 200 ms rewind, reconnect to the same seat. |
| Online service | Partial | An optional match server fills rooms and reports health. No accounts, regions, skill matching, parties or fleet tooling. |
| Anti-cheat | Partial | Server decides everything and validates input. Enemy positions are still sent to all clients, so a wallhack is possible. |

### Acceptance criteria

| Criterion | State | Note |
|---|---|---|
| Launch, Practice or match without account, results, play again | Done | Driven end to end in a browser. The full-match check uses Quick Match with a short score limit. |
| 12 browser clients online, one result, requeue | Partial | 12 clients ran in one room over real sockets, from Node. Two real browsers were checked. Requeue online was not checked. |
| Movement, stable at 80 ms / 10 ms jitter | Done | Automated test. |
| Every weapon fires, reloads, falls off, kills | Done | Tests cover fire rate, ammo, climb and a kill for all nine; reload stages are tested on representative weapons. Falloff is implemented but has no test of its own. |
| Equipment and supports: warnings, counterplay, validation, score | Done | Automated tests per item. |
| Three Momentum tiers in one life, support kills do not extend | Done | Automated test. |
| Death recap matches server history | Done | Automated test. |
| 10,000 respawns safe | Done | Automated test. |
| Bots without hidden-state awareness | Done | By design and by reading the code; there is no dedicated perception test. |
| Persistence, tampering rejected, no health or damage unlocks | Done | Automated tests, plus a browser reload. |
| Understandable at 150 ms / 2% loss / 30 ms jitter | Partial | Ammo, position and shot counts stay in agreement in tests. How it feels to a person was not judged. |
| 60 FPS median, 50 FPS 1% low, server tick budget | Partial | Met at 1080p Medium on one Apple M1. No other hardware was measured. |
| Recovery behavior | Partial | Checked in a browser: refused pointer lock, context loss, socket drop, server shutdown, unreachable server, and tab hiding through a simulated event. Version mismatch is tested in the room only. |
| No proprietary content | Done | See `ASSETS.md`. |

### Required artifacts

Protocol schema, balance tables, profile schema, latency presets, browser matrix, threat notes and accessibility checklist are in `docs/ARCHITECTURE.md`. The load test is `tests/server.test.ts`. **Not done:** replay inspector, gameplay video, hosted deployment guide.

## Architecture

- `src/shared` is plain TypeScript with no DOM: content tables, movement, weapons, match rules, bots, binary protocol and `GameRoom`.
- `GameRoom` runs in the page for bot matches, in Node behind `server/`, and in tests. The client always talks to it through the protocol, even in the same page.
- `src/client` holds the Babylon.js renderer, synthesized audio, a plain-DOM HUD, and React for menus only.
- Textures and the lightmap are baked by scripts from the map data. A test fails if the map changes without a new bake.

Details are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Verification

Machine: Apple M1, macOS, Node 24. Browser: headless Chromium through Playwright.

From a clean state (`node_modules` and `dist` deleted):

| Command | Result |
|---|---|
| `npm ci` | Completed. `npm audit --omit=dev` reports 0 vulnerabilities. |
| `npm test` | 89 passed, 0 failed, 6 files, about 6 s. |
| `npm run build` | Type check and build passed. `dist/` is 7.75 MB, about 5.2 MB compressed. |
| `node scripts/smoke.mjs match` | 15 of 15 checks passed, served from `/games/breachline/`. |
| `node scripts/smoke.mjs menus` | 6 of 6 passed. |
| `node scripts/smoke.mjs failures` | 6 of 6 passed. |

The smoke checks use real browser mouse and keyboard events for the basic controls. The rest of each match is played by an autopilot that feeds the game's input object.

Performance: `scripts/perf.mjs`, a 20 s autopilot match with dynamic resolution off, on the clean build. Frame rate is capped at 60 by the browser.

| Setting | Average | Frame time p50 / p95 / p99 / max | CPU p50 / p95 | Draws p50 / max | Triangles p50 |
|---|---|---|---|---|---|
| 1080p Medium | 60 fps | 16.7 / 17.9 / 19.5 / 33.4 ms | 2.7 / 4.4 ms | 237 / 310 | 1.39 M |
| 1080p Low | 60 fps | 16.7 / 21.7 / 22.9 / 35.6 ms | 2.7 / 5.0 ms | 153 / 210 | 0.93 M |

- Triangle counts include the shadow passes. Counted that way they exceed the brief's 1.2 M and 0.65 M budgets, and Medium's typical draw count is above its 220 target.
- Low has a worse 1% low (about 44 fps) than Medium in this run. I did not find out why. Other work was running on the machine, so treat both rows as indicative.
- GPU time was not measured.

Network, 12 players: under 35 KB/s down and 12 KB/s up in simulation, and under 40 KB/s down over real sockets, all asserted by tests. The local server's p95 tick was under 4 ms.

Balance: 16 headless bot matches at normal skill ended 6 to 10 between the sides, with a median time to kill of about 0.8 s. That sample is too small to call the map balanced.

Checked during development and not repeated on the final build: two browsers in one online room, a dropped socket regaining its seat in about 2 s, and the message shown when the server shuts down.

**Not verified**

- Play by a person, with a physical mouse, in a visible browser.
- Real Chrome or Edge, Firefox, Safari, Windows, or any other GPU.
- How the audio sounds. Only level and clipping were measured.
- Long sessions, and memory over many matches.
- Internet play. All online checks were on one machine.

Screenshots in `oneshot/` are unedited frames from the production build. `screenshot.png` and `death-recap.png` came from the build just before the clean reinstall, with the same source. The others came from the clean build. Combat frames were captured with the High preset while the autopilot played.

## Assumptions and deviations

- **Custom collision instead of Rapier.** One deterministic implementation is shared by prediction, server and bots. The cost is no general rigid-body physics.
- **`localStorage` instead of accounts or IndexedDB.** The profile is small, and the task requires no backend.
- **WebGL 2 only.** WebGPU was skipped to keep one tested renderer.
- **Single player is the default.** The Online entry appears only when the page is opened with `?server=`.
- **Practice unlocks everything and gives no XP**, so gear can be tried before it is earned.
- **Packet loss is simulated as delay**, because WebSockets retransmit rather than drop.

## Known issues and limitations

1. Nobody has played this by hand. Mouse feel, recoil feel and difficulty were tuned from numbers and screenshots.
2. Triangle counts are over budget when shadow passes are included, and there are no LODs. Weaker integrated GPUs may need Low or dynamic resolution.
3. Enemy positions are sent to every client, so online play is open to wallhacks.
4. Aiming with a reflex sight fills much of the lower screen with the sight body, and it can overlap the Momentum bar.
5. There is no replay inspector, kill-cam, lobby, or recorded announcer.
6. The first load takes about 3.6 s locally, part of it spent compiling shaders ahead of play.
7. The red-dot reticle still compiles one small shader the first time it appears. In the one trace taken, it caused no frame of script work over 25 ms.

## Self-assessment

- **Playability: 7/10.** The full loop works from menu to rematch with varied kit and bots that fight properly, but the feel has never been checked by a human hand.
- **Visual polish: 7/10.** Lighting, weapons, map and interface hold together as one style, while characters and gloves look procedural up close.
- **Brief fidelity: 7/10.** Nearly all of the MVP content and rules are in, and the missing parts are mostly online services, tooling and hardware validation.
