# Crownfall: one-shot report

## Summary

Crownfall is a playable 3v3 lane-and-objective game that runs entirely in the browser, with six heroes, 32 items, one map, a tutorial, Unranked against bots, and Practice. The match rules run in a separate authoritative simulation that sends each player only what their team can see, and all 109 automated tests pass. Online play is the main part of the brief that is missing: the room, reconnect and lossy-network logic exist and are tested, but there is no server, matchmaking or account system.

## Brief coverage

### Acceptance criteria

| Criterion | Status | Note |
| --- | --- | --- |
| Tutorial teaches the basics, then leads to Practice | Done | 11 lessons. Each was completed in a browser with mouse and keyboard, across three runs rather than one |
| Six clients draft and reach one victory | Partial | Six simulated clients play one room to a single shared result. No real networked clients, and no live shared draft |
| Six complete heroes, two builds each | Partial | All passives and abilities work, are tested and are used by bots. "Viable" builds were not measured separately |
| Fog, brush and wards never leak hidden positions | Done | Snapshots are filtered before they are serialised; tests check the raw output |
| Deterministic rules fixtures | Done | Minion aggro, tower targeting and ramp, last hits, shared XP, passive gold, bounties, respawn, recall, shop, undo |
| Catalysts and Colossus | Done | Spawn, leash, reset, team reward, dodgeable attacks, timers |
| Seal, Vanguards, Core Towers, Crown Engine | Done | Order enforced; victory fires once |
| Bots cover the whole match fairly | Done | Same commands and vision as a player. Three levels; all finish matches |
| 120 ms RTT, 20 ms jitter, 1% loss | Partial | Simulated link: every command applied once and in order. No client prediction, so there is no movement correction to bound |
| Reconnect | Partial | Works at room level: a bot takes over after 20 s and full filtered state comes back. The 120 s window is not enforced, and nothing in the game's UI uses it |
| 60 FPS median, 50 FPS 1% low, server tick budget | Partial | Median 60 FPS. Slowest 1% of frames is about 46 FPS on Medium. Tick p95 0.28 ms against an 18 ms budget |
| UI at 100/125/150%, cast modes, remapping, low effects, colour-blind | Done | Checked in a browser. There is one colour-blind palette. At 125% and above the stat column moves to a hotkey |
| No proprietary IP | Done | Original names, kits, map, art and audio; also searched the source for genre trademarks |

### Major systems

| System | Status | Note |
| --- | --- | --- |
| Movement, combat, stats | Done | 30 Hz simulation, attack windups, crowd control, shields, penetration |
| Items, shop and talents | Done | 32 items, recipes, recommendations, six talents |
| Map, jungle, vision | Done | Walking times are longer than the brief asks (see deviations) |
| Unranked, Practice, Tutorial | Done | Unranked is bots only |
| Draft | Partial | Hero, role and talents with a timer; both teams may pick the same hero |
| HUD, minimap, pings, scoreboard, results, history | Done | History and settings stay in local storage |
| Chat | Partial | Team chat only; some words become pings for bots |
| Audio | Partial | Adaptive music and effects are synthesised. No voice lines. Never listened to |
| Models and animation | Partial | Low-poly models animated in code, not authored glTF assets |
| Online server, matchmaking, accounts, reports | Not started | The brief's services layer |
| Delivery artefacts | Partial | Included: fairness script, fog tests, bot guide, benchmark, asset licences. Not included: replay inspector, load tests, browser matrix, full match recording |

## Architecture

- **TypeScript, Vite, React, Three.js.** React draws menus, shop and results. The in-match HUD writes to the DOM directly, so it does not re-render every tick.
- **`src/content`**: heroes, items, units, map and constants as data. Tooltips are generated from the same numbers the rules use.
- **`src/sim`**: the deterministic game. `World` holds the rules, `Room` holds seats and command order, and `snapshot.ts` applies fog.
- **`src/worker`**: runs a `Room` in a Web Worker. The client talks to it only through messages defined in `src/protocol`, which a network server could reuse.
- **`src/ai`**: a shared team planner plus one bot per hero. See `docs/BOTS.md`.
- **`src/client`**: rendering, input, HUD, audio and menus. The ground is painted once into textures, because computing it live took about 15 ms per frame.

## Verification

### Final clean run

After deleting `node_modules` and `dist`:

| Command | Result |
| --- | --- |
| `npm ci` | Succeeded, with a notice about the optional `fsevents` install script |
| `npm test` | 10 files, 109 passed, 0 failed, 12.2 s |
| `npm run build` | Succeeded. `dist/` is 1.3 MB; main script 1,053 kB (303 kB gzipped), worker 140 kB |
| `dist/` served only under `/games/crownfall/` | Loaded and played; no missing files and no requests outside that path |

### Other measurements

| Check | Result |
| --- | --- |
| `npm run bench` | Tick p50 0.12 ms, p95 0.28 ms, p99 0.53 ms. A snapshot is 12.4 KB of plain JSON |
| `scripts/fairness.ts 15 steady 801 3` and `… 1201 3`, final balance, 60 matches | All finished. Azure won 29 of 60 (48%). Median length 17.8 and 20.2 min; 70% and 77% fell inside 14–22 min; longest 25.8 min |
| Late game at 1080p, 7 s per quality level, production build | See below |

| Quality | Median | Slowest 1% | Draw calls | Triangles |
| --- | --- | --- | --- | --- |
| Low | 60 FPS | 52 FPS | 157 | 0.33M |
| Medium | 60 FPS | 46 FPS | 158 | 0.41M |
| High | 60 FPS | 29 FPS | 127 | 0.43M |

Frame rates were measured at about 10 minutes of match time, in headless Chromium on an Apple M1.

### Browser checks (headless Chromium)

- **Full Unranked match** on a production build: draft, 20:38 match, results, timeline, and history still there after a reload. A script played the hero by sending commands through the game client, not with the mouse.
- **Mouse and keyboard:** every tutorial lesson, moving, all three cast modes, buying, ranking up, chat, pinging, pausing, remapping a key, leaving a match.
- **Failure cases:** missing WebGL 2 shows an error screen, damaged saved data falls back to defaults, and the picture returns after a lost graphics context.

### Bugs these checks found, now fixed

- Buying an item called `__proto__` turned gold into `NaN`, and a malformed cast command crashed the room.
- "Lock in" was off screen at 125% and 150% interface size.
- Two brush patches were partly inside walls.
- Buying during the pause between tutorial lessons could leave the shop lesson stuck.

### Not verified

- Sound. I could not listen to it.
- A visible browser window, Edge, Windows, other graphics cards, or any human player.
- Real networking and long-session memory use.

## Assumptions and deviations

- **Single-player only.** The run's rules forbid depending on a server, so the authoritative room runs in a worker.
- **No client prediction.** The worker responds within a tick or two. A network version would need prediction.
- **30 Hz full snapshots** instead of 10–20 Hz deltas. That is fine locally, but as plain JSON it is about 370 KB/s, roughly ten times the brief's online budget.
- **Grid pathfinding** with path smoothing instead of a navmesh, and plain objects instead of typed-array ECS storage.
- **Mirrored map**, for side fairness.
- **Longer walks.** Fountain to outer tower takes about 18 s and lane to lane about 20 s at base speed, against 12–16 s and 8–11 s in the brief. The river gives 30% more speed out of combat.
- **Camera height starts at 28**, the bottom of the brief's 28–42 range, because heroes read better. You can zoom from 19 to 42.
- **Keys:** panning needs Shift with WASD because those keys are commands. Wards are on T, with 4 as a fallback.
- **Structures weaken from 15:00**, by 12.5% a minute, to stop very long matches. This is my addition.
- **Models, icons and audio are made in code** instead of glTF, KTX2 and Opus files.

## Known issues and limitations

1. No online play, matchmaking or accounts.
2. Audio has never been heard, so volume balance and tone may need work.
3. Frame dips: Medium misses the 50 FPS 1%-low target, and High dropped to 29 FPS in its slowest frames.
4. About a quarter of Steady matches fall outside 14–22 minutes. Calm bots can go longer: one took 38.7 minutes before structures were made to weaken, and Calm was not re-sampled afterwards.
5. Hero balance rests on 60 bot matches, so win rates are uncertain by 15 points or more. It says little about human play.
6. Health bars overlap when several heroes stand together.
7. The main script is over 1 MB before compression.

## Self-assessment

- **Playability: 8/10.** A full match works from draft to results with capable bots and a real tutorial, but no human has tested how it feels.
- **Visual polish: 7/10.** The map, effects and interface are cohesive and readable, while the blocky heroes and code-driven animation fall short of authored art.
- **Brief fidelity: 7/10.** Nearly all of the match design is there, but the online half of the brief is not.
