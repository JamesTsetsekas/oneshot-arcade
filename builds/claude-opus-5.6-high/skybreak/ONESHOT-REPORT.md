# Skybreak: one-shot report

## Summary

Skybreak is an original no-build battle royale that plays from start to finish in the browser: pier, skiff, freefall, wing-sail, looting, fights, eight storm phases, one winner, results and requeue. You play against 23 bots on a 1.2 km island, using nine weapons in five rarities and eight items, with the authoritative match server running in a Web Worker so nothing needs a backend. All 77 rules tests and 16 production-build browser checks pass, but the 1% low frame rate misses the brief's target on the M1 I tested, and nobody has yet played it by hand or listened to it.

## Brief coverage

### Systems

| System | Status | Note |
| --- | --- | --- |
| Core loop, 24-seat Solo | Done | Pier to results and requeue. Every soak match ended with one winner |
| Practice Range | Partial | All weapons and items, moving targets, traversal course, checklist. No graphics benchmark or recoil plot in the game |
| Movement and traversal | Done | Sprint, slide, mantle, swim, zipline, ascender, vent, grapple, freefall, glide |
| Combat | Done | Server-side cadence, ammo, spread, zones, falloff, shields, lag compensation, assists |
| Weapons and rarity | Done | Nine weapons, five rarities, Masterwork and Prototype traits. No attachments |
| Items and inventory | Done | Five slots, stacks, split and drop, swap, comparison card, ammo caps |
| Loot sources | Done | Floor, chests, vaults, lockers, death caches, supply capsules, caravan drone |
| Island | Partial | Six named locations and smaller landmarks. No doors or breakable crates |
| Calmfield and Riftstorm | Done | The brief's phase table, contained circles, moving endgame |
| Bots | Partial | Drop, loot, rotate, fight, heal and use mist and orbs. They do not use ziplines, ascenders, vents or grapples |
| Interface | Done | HUD, map, inventory, spectating, results, settings, career, error screens |
| Accessibility | Partial | Remapping, captions, visual sound, colourblind palette, reduced motion and flashes. No formal audit |
| Progression | Partial | Local XP, wing-sail unlocks, match history, weapon mastery. No challenges, banners or emotes |
| Audio | Partial | Synthesised effects, ambience and adaptive music. Never checked by ear |
| Multiplayer | Partial | Prediction, interest filtering and rejoin work, and there is an optional LAN host. No matchmaking, regions or accounts |
| Services and replay inspector | Not started | No database, telemetry, player reports or internal replay. Matches do replay exactly from a seed for bots |

### Acceptance criteria

| Criterion | Status | Note |
| --- | --- | --- |
| Practice without an account, then queue Solo | Done | Browser check covers moving, firing, reloading and healing |
| 24 seats, full flow, one winner or tie-break | Done | Full-match test, tie-break test, 10 soak matches |
| Looting, slots, ammo, healing, shields, utility | Done | Rules tests for each |
| Nine weapons apply correct server behaviour | Done | Cadence and ammo tested per weapon. Zone and range damage tested on the rifle, shotgun cap on the Breakwater |
| Storm centres valid, damage correct, fields reachable | Done | 2,000 seeds, no unreachable or uncontained field |
| Traversal validated and safe when interrupted | Done | Every zipline, ascender and vent is ridden in tests |
| Bots play fairly and contest the end | Partial | They use sight and sound only and arm quickly, but skip advanced traversal |
| 120 ms, 25 ms jitter, 1% loss | Done | No hard snaps, corrections under 0.6 m, no duplicated actions |
| No distant enemy data sent | Done | Tested for players and spectators. The radius is 300 m, or 420 m for airborne players |
| Streaming never exposes missing collision | Partial | The whole island is built at start, so there is nothing to stream |
| 60 fps median, 50 fps 1% low, server tick p95 | Partial | Median and server tick met. 1% low was 40 to 42 fps on medium |
| Low quality parity and accessibility modes | Partial | Mist, captions and the colourblind palette viewed on low. No side-by-side storm comparison |
| No proprietary content | Done | All names, art and audio are original. See `ASSETS.md` |

Of the brief's delivery artifacts, the loot, storm and soak reports are in `reports/`. A full-match recording, browser matrix, threat model and replay inspector were not produced.

## Architecture

- **Stack:** strict TypeScript, Vite, Babylon.js on WebGL 2, React for menus, and a hand-written DOM HUD that avoids React work every frame.
- **`src/shared`:** content tables, deterministic movement and weapon simulation, terrain, collision, navigation and the wire protocol. Client and server run the same code.
- **`src/server`:** `Match` runs at 30 Hz and owns every outcome. `Room` handles versions, quotas and rejoining. Bots send the same commands a player does.
- **`src/client`:** 60 Hz prediction, reconciliation, 100 to 150 ms interpolation, retransmitted actions, input and settings.
- **`src/render`, `src/audio`, `src/ui`:** generated geometry and shaders, Web Audio synthesis, menus and HUD.
- The same `Room` runs in the Web Worker, in the tests and in the optional WebSocket host, so solo play uses the real protocol.

## Verification

Measured on an Apple M1 with headless Chromium. The last clean run started with `node_modules` and `dist` deleted.

| Command | Result |
| --- | --- |
| `npm ci` | 56 packages, 0 vulnerabilities |
| `npm test` | 77 passed, 0 failed, 7 files |
| `npm run build` | Type check and build pass. `dist/` is 2.9 MB, main script 505 kB gzipped |
| `npm run e2e` | 16 passed, 0 failed, served from `/arcade/play/skybreak/` with no missing or outside requests |
| `npm run soak -- 4 standard` | 433 to 649 s per match, one winner each |
| `npm run soak -- 6 swift` | 309 to 366 s per match, one winner each |
| `npm run report:storm` | 2,000 seeds, 0 bad fields |
| `npm run report:loot` | 40 matches, 222 weapons per match |
| `npm run bench -- medium 1920x1080 7` | See below |

| Scene, dynamic resolution off | Median | 1% low |
| --- | --- | --- |
| Aerie Market combat, medium, 1080p | 62 fps | 40 fps |
| Late field, medium, 1080p | 60 fps | 42 fps |
| Aerie Market combat, low, 1080p setting | 60 fps | 51 fps |
| Late field, low, 1080p setting | 60 fps | 53 fps |

- The 1% low is the 99th-percentile frame time. The late-field scene had two or three survivors and did not reach the last phases.
- The low preset renders at no more than 1280×720 and scales up. Its figures were taken before a final shadow change that affected only medium and high.
- Network use in the busiest town was 16.7 KB/s down and 3.4 KB/s up, uncompressed, in a simulated session.
- Server tick p95 in the soak was 0.43 ms or less.
- In a check of four swift matches, bots found a weapon a median of 6.4 s after landing. The slowest tenth took over 34 s.
- Two headless browsers joined the LAN host, saw each other move and launched together.
- I also viewed the win screen, spectating, zipline, ascender, grapple, mist, captions, settings and the no-WebGL screen in captures. These used a debug hook to place the player or skip time.

- `oneshot/screenshot.png` is an automated player's elimination in Aerie Market at 1080p on high quality. All images in `oneshot/` come from production builds, taken just before one unused line was removed from the client. A repeat capture on the final build ran normally but caught no elimination.

**Not verified:**

- Play by a person, including aim feel, difficulty and fun. All browser play was scripted.
- Pointer lock and mouse capture in a visible browser window.
- How anything sounds.
- Edge, Windows, other GPUs, or high quality frame rates.
- Memory or stability over a long session.

## Assumptions and deviations

- **Single-player first.** The rules forbid external services, so the server is a Web Worker and profiles live in local storage.
- **Custom collision instead of Rapier.** One small deterministic collision world keeps client and server identical.
- **Generated art and audio instead of GLB, KTX2 and OGG files.** This keeps everything original and the download under 1 MB compressed.
- **JSON over plain WebSockets instead of Colyseus.** Messages are packed and rounded, but not delta-compressed.
- **No world streaming or WebGPU.** The island builds in under a second and fits in memory.
- **Landing grace.** For 8 seconds after a glide lands, stepping off a roof causes no fall damage and the sail can reopen. The brief limits redeploys to vents and high jumps.
- **Matches are short.** Bots fight early, so a full match takes about 6 to 13 minutes.

## Known issues and limitations

1. Medium quality drops to about 40 fps in the worst 1% of frames on an M1. Low quality holds above 50.
2. Bots ignore ziplines, ascenders, vents and grapples, so rooftops are safer than they should be.
3. Audio balance and hands-on aim feel are untested by a person.
4. When aiming, the character's head and shoulder cover a large part of the lower left of the view.
5. The camera can end up close behind furniture in small rooms.
6. Browsers reserve Ctrl+W, so crouching with Ctrl while moving forward can trigger the close-tab shortcut. C also crouches, and the page asks before closing.
7. The optional LAN host has no encryption or accounts and is meant for trusted networks only.

## Self-assessment

- **Playability: 8/10.** The whole loop works with varied weapons, traversal and capable bots, but no person has tuned the feel.
- **Visual polish: 7/10.** The island, sky and HUD have a consistent original style, though characters are simple and town ground is plain.
- **Brief fidelity: 7/10.** The playable feature list is nearly all there, while online services, replays, streaming and the 1% low target are not.
