# Last Protocol: one-shot report

## Summary

Last Protocol is a playable first-person 5v5 bomb-defusal-style match in the browser: you and four bots play Cipher Breach against five bots on one original map, from the buy phase through halftime to a match summary. The match runs in an authoritative 64 Hz simulation inside a Web Worker, and the client talks to it only through commands and filtered snapshots, with prediction, interpolation and lag compensation. Human multiplayer, matchmaking, rating, reconnect and replays were not built; you can only play with and against bots.

## Brief coverage

### Major systems

| System | Status | Notes |
|---|---|---|
| Cipher Breach rules | Done | 20 s buy, 105 s round, 35 s armed, 3.2 s arm, 8 or 5 s disarm, first to 9, swap after 8, win by 2, 20-round maximum |
| Economy and buying | Done | Server-priced, idempotent purchases, refunds, loss bonus, drops, auto-buy, requests to teammates |
| Weapons | Done | 12 purchasable weapons plus the Breach Tool; recoil paths, spread, falloff, armor, penetration |
| Utility | Done | Veil, flash, thermite, pulse, fragment; practice preview matches the real throw in tests |
| Movement | Done | Carry speeds, silent walk, crouch, jump, counter-strafe. No collision between players |
| Aperture Annex | Partial | Two vaults, mid, gantry, crawl passage, callouts, baked lighting. The mid rotation takes 12.2 s against the brief's 8–10 s |
| Bots | Done | Sight, smoke, hearing, roles, team plans, three skill levels, radio orders |
| Netcode | Partial | Prediction, reconciliation, interpolation, capped rewind, interest filtering and a latency lab, all in one browser. No WebSocket transport; full snapshots, not deltas |
| Human multiplayer | Not started | No server process, lobby, matchmaker or accounts |
| Unranked and Competitive queues, rating | Not started | Offered as full and short matches against bots |
| Reconnect, abandon handling | Not started | |
| Server replays | Not started | The simulation is deterministic for a seed (tested), but nothing is recorded |
| Practice | Done | Free weapons, still or moving targets, throw preview, hit readout. No recoil wall or nav debug view |
| HUD, scoreboard, radar, tactical map | Done | |
| Match summary and history | Done | Round timeline, equipment chart, player stats; stored locally |
| Settings and accessibility | Done | Rebinding, crosshair editor, captions, reduced flash and motion, color palettes |
| Audio | Partial | Synthesized, positional, with obstruction and reverb. Never judged by ear |
| Art | Partial | Stylized procedural models and textures; no glTF, KTX2 or authored LOD chain |
| Anti-cheat, moderation, services | Not started | Only command validation and rate limits exist |

### Acceptance criteria

| Criterion | Status | Notes |
|---|---|---|
| Ten browser clients finish one match | Not started | One human and nine bots finish a match, save one result and return to the menu |
| Economy fixtures | Done | Automated tests |
| Cipher carried, dropped, armed, disarmed, detonated | Done | Tests, plus arm and disarm seen in the running game |
| Authoritative, reproducible gunplay | Done | Automated tests |
| 100 ms / 20 ms jitter / 1% loss | Done | Tested, and played for 200 s on a simulated link, not a real network |
| No hidden enemy state | Partial | Snapshot tests pass. The server runs in the player's own browser, so a determined local player could inspect it |
| Map checks | Partial | Scanner finds no spawn sight lines, traps or narrow chokes; it flags 3 cells without a callout and 12 visible parts with no collision under them. Light contrast is not tested |
| Coordinated bots | Partial | Takes, holds, arms, retakes and disarms occur in simulated matches. Each tactic is not tested on its own |
| Spectator limits | Partial | Teammates only, filtered to what the team knows. No dedicated test |
| Reconnect | Not started | |
| Performance | Partial | Client target met on one Apple M1. The tick budget was measured with bots only and no network |
| Settings persist | Partial | Reduced flash was changed and survived a reload; the others use the same storage and were not checked one by one |
| No proprietary content | Done | All original or generated; two open-license typefaces |

## Architecture

- `src/content`: rules, prices and weapon data.
- `src/sim`: movement, weapons, damage, throws, economy, objective and the `Room` that owns all match truth. No rendering or browser code, so it runs headlessly.
- `src/bots`: senses, team plan and combat. Bots act through the same commands as a player.
- `src/protocol`: command, request, snapshot and event types.
- `src/client`: the worker that hosts the room, prediction, input, settings and the game loop.
- `src/map`: map geometry, navigation, callouts and the collision hash.
- `src/render`: Babylon.js scene, shaders, models, viewmodel and effects. Lighting is path traced offline by `tools/bake.ts`; the game refuses to start if it does not match the map hash.
- `src/ui`: React for menus, a plain DOM layer for the in-match HUD.
- `src/audio`: sounds synthesized at start-up.

Moving the room to a Node server would mean replacing the worker's message port with a socket and adding seats, delta compression and reconnect.

## Verification

Machine: Apple M1, macOS, Node 24.24, headless Chrome. Node 22 was not tried.

| Command or check | Result |
|---|---|
| Delete `node_modules` and `dist`, then `npm ci` | Succeeded |
| `npm test` | 61 passed, 0 failed, 7 files |
| `npm run build` | Succeeded, type check included. 5.1 MB `dist/`, identical to the build used for the 1080p playtests, performance run and all captures except `match-end.png` |
| Built site at `/games/protocol/` | Loads; no console errors, failed requests or requests to other hosts |
| `npm run playtest`, short match, Regular, 1920×1080 | Played to a 5–1 finish in 259 s, including an arm and a disarm |
| Same with `?lag=100&jitter=20&loss=1`, 200 s | 4 corrections, no errors |
| Frame times, 1080p, vsync off, two views from spawn | Median: high 9.7 and 8.1 ms, medium 9.4 and 7.7, low 5.0 and 3.6. Worst p99: 14.4 ms |
| Frame times in scripted matches, vsync on | Median 16.7 ms, p99 16.8 ms |
| `npm run sim-match -- 3 full <seed>`, four seeds | 12 of 12 full matches finished, in 15.8–26.2 simulated minutes; attackers won 33–53% of rounds per batch |
| Simulation step in those matches | p95 about 0.10 ms, max 22 ms with four runs in parallel |
| Snapshot size for an idle player, 32 Hz | Median 1.9 KB, p95 4.7 KB, about 67 KB/s uncompressed |
| `npm run analyze-map` | Attack to A 10.7 s, to B 10.8 s; safe rotation 13.9 s, mid 12.2 s; no spawn sight lines |

The scripted player steers through the game's input object, not a physical mouse, and skips the buy timer. After the 259 s match and the lag run, the only source change was a dark backing behind the health and ammo readouts. `match-end.png` dates from before it; that screen does not show those readouts.

**Not verified**

- Play by a person: mouse feel, pointer lock in a visible window, and difficulty.
- How anything sounds. I only checked that the audio engine runs and that the generated buffers are not silent.
- Edge, Firefox, Windows, and any GPU other than the M1.
- The error screens for missing WebGL 2 and for a lost graphics context.

## Assumptions and deviations

- **Bots only.** The brief wants hosted rooms, but the one-shot rules require a game with no backend. I put the room behind a message boundary in a worker.
- **Own collision code instead of Rapier.** Client and server share one small deterministic implementation.
- **No Colyseus, PostgreSQL or Redis,** for the same no-backend reason.
- **Procedural models and WebP textures** instead of glTF and KTX2.
- **Friendly fire from bullets is off,** which the brief allows for an unmoderated mode.
- **A 20-round tie goes to the team with more damage.** The brief sets the maximum but no tiebreak.
- **Extra short match,** first to 5, so a whole match fits in a few minutes.
- **Automatic resolution** lowers render scale when frames run long. It can be turned off, and was off for the vsync-off figures above.
- **Process note.** While stopping my own test browsers I once ran `pkill -f "chrome.*headless"`, which matches by name and not by the processes I had started. It did not match mine. I cannot rule out that it closed someone else's headless Chrome on this machine. After that I stopped processes only by ID.

## Known issues and limitations

1. No human multiplayer, and therefore no queues, rating, reconnect or replays.
2. Snapshots are full, uncompressed JSON at about 67 KB/s, over the brief's 30 KB/s. This costs nothing in a worker but would need delta encoding on a network.
3. Sound and mouse feel have not been judged by a person.
4. Players do not collide, so bots can overlap. Teammates very close to the camera fade out.
5. The mid rotation is about 2 s slower than the brief asks, which makes rotating through mid less tempting.
6. Foliage and the edges of smoke can show slightly through thin walls.
7. Characters are stylized and faceted, with simple hands and procedural animation.
8. `window.__game` stays exposed in the build for automation. It would have to go before any networked release.

## Self-assessment

- **Playability: 7/10.** Full matches work from start to finish with capable bots and a real economy, but no person has yet judged the feel or balance.
- **Visual polish: 7/10.** Baked light, a clear HUD and strong site signage hold together well, while the characters and hands are visibly simple.
- **Brief fidelity: 5/10.** The rules, weapons, economy, map and simulation follow the brief closely, but its multiplayer, rating, reconnect and replay requirements are missing.
