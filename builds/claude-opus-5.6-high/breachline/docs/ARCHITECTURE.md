# How Breachline is put together

```
src/shared/    Pure TypeScript, no DOM. Runs in the browser, in Node and in tests.
  content/     Weapons, loadouts, rules, props and the K-17 map, as data
  sim/         Movement, weapon state, match rules, hitboxes, spawns, nav grid, bots
  net/         Binary protocol and the authoritative GameRoom
  profile.ts   Profile schema, migration, XP, unlocks
src/client/
  runtime/     Input, transports, prediction, reconciliation, interpolation
  render/      Babylon stage, materials, baked light, weapons, characters, effects
  audio/       Synthesis and the spatial mixer
  hud/         In-match HUD. Plain DOM, no React
  game/        Frame loop that joins the above
  ui/          React menus and settings
server/        Optional Node host for GameRoom over WebSocket
scripts/       Bakers, headless balance runs, browser smoke and performance checks
tests/         Vitest
```

The shared code never imports the client. The menus never touch simulation state; they call `Game` and receive callbacks.

## One simulation, three hosts

`MatchSim` steps at a fixed 60 Hz. `GameRoom` wraps it with seats, validation, snapshots and results. The same room runs:

1. in the page, for Quick Match and Practice, behind `LocalTransport`;
2. in Node, behind `server/server.ts`;
3. in tests, with no transport at all.

The client always speaks the wire protocol, even to a room in the same page, so a bot match exercises the same prediction and reconciliation as an online one. `LocalTransport` can add delay, jitter and loss, which is what Practice exposes.

## Netcode

- **Inputs** go out at 60 Hz: sequence, buttons, move axes, view angles, slot, support choice, and the tick the player was looking at.
- **Snapshots** come back at 20 Hz: score, clock, every player, live entities, broken panes, the receiver's own full state, and the events since the last one.
- **Prediction** runs `stepPlayer`, the function the server runs, on quantized inputs. On each snapshot the client compares its stored state for the acknowledged input, and replays from there if they differ.
- **Other players** are drawn from a buffer that grows with jitter.
- **Hits** rewind targets to the tick the shooter saw, up to 200 ms.
- **Privacy**: enemy health, momentum and loadouts are not sent. Enemy *positions* are sent to everyone, so a modified client could draw them through walls. Interest filtering is not implemented.

### Protocol, version 1

Text frames are JSON and rare. Binary frames are little-endian and typed by their first byte.

| Frame | Direction | Content |
|---|---|---|
| `hello` | up | version, name, loadout, optional seat token |
| `loadout`, `ping` | up | next-life loadout; clock probe |
| `INPUT` (1) | up | count, then per input: seq u32, buttons u16, axes 2 x i8, yaw u16, pitch i16, slot and support u8, view tick f32 |
| `welcome`, `roster`, `result`, `error`, `pong` | down | seat, names, final result, refusal code, echo |
| `SNAP` (2) | down | described above; schema in `src/shared/net/protocol.ts` |

Error codes: `version`, `full`, `loadout`, `kicked`, `shutdown`.

### Latency presets in Practice

| Preset | Round trip | Jitter | Loss |
|---|---|---|---|
| None | 0 | 0 | 0 |
| 40 ms | 40 ms | 4 ms | 0 |
| 90 ms | 90 ms | 12 ms | 0.5% |
| 160 ms | 160 ms | 30 ms | 2% |

Loss is modelled as a retransmission delay that holds up later packets, because that is what a WebSocket does.

## Physics

Collision is a small analytic world of boxes, ramps and cylinders in a uniform grid, with a swept capsule for players and a ray query that reports entry and exit for penetration. The brief suggested Rapier. A single deterministic TypeScript implementation shared by prediction, server and bots was simpler to keep in step and has no WASM to load. The cost is that there are no general rigid bodies: ragdolls are authored falls.

## Rendering

- The map shell is meshed from the collision data and lit by a path-traced lightmap. `public/bake/bake.json` stores a hash of the layout, and a test fails if the map changes without a new bake.
- Props take per-vertex light from a probe grid. Characters and weapons sample the same grid each frame.
- The sun is real time with cascaded shadows. On Medium the shadow map refreshes every second frame.
- The weapon draws in its own pass with its own field of view. Shots always start at the camera; only the tracer starts at the muzzle.
- Decorative motion (bob, roll, shake) moves the picture, never the aim ray.

## Bots

A bot sees through a view cone with line-of-sight and smoke checks, and must build up awareness over a skill-dependent delay before it may fire. It also hears sounds, shares sightings with nearby teammates, and remembers last known positions. It acts by producing the same input a player sends, so it has no special powers. Difficulty changes reaction, aim noise, burst length, recoil control and grenade use.

## Balance table

Damage is per hit to the chest. The last column is hits to down a full-health player at 5, 20 and 45 m, with the time between the first and last in milliseconds. Source of truth: `src/shared/content/weapons.ts`.

| Weapon | Damage near / far | Falloff | RPM | Mag | Reload, empty | Aim | Hits to down (ms) |
|---|---|---|---|---|---|---|---|
| AR-4 Jackal | 28 / 20 | 26 / 52 m | 720 | 30 | 1.95 / 2.5 s | 230 ms | 4 (250), 4 (250), 5 (333) |
| M7 Kestrel | 24 / 14 | 13 / 30 m | 900 | 32 | 1.7 / 2.2 s | 170 ms | 5 (267), 6 (333), 8 (467) |
| BR-12 Mesa | 45 / 34 | 38 / 70 m | 360 | 18 | 2.1 / 2.75 s | 270 ms | 3 (333), 3 (333), 3 (333) |
| SG-8 Breacher | 17 x8 / 4 | 7 / 18 m | 72 | 7 | 0.52 / 0.52 s | 210 ms | 1 (0), 4 (2500), 4 (2500) |
| LMG-60 Anchor | 30 / 24 | 34 / 64 m | 600 | 60 | 3.7 / 4.4 s | 320 ms | 4 (300), 4 (300), 4 (300) |
| MR-1 Warden | 100 / 78 | 60 / 85 m | 50 | 5 | 2.4 / 3.1 s | 310 ms | 1 (0), 1 (0), 1 (0) |
| P9 Relay | 29 / 18 | 14 / 32 m | 450 | 15 | 1.35 / 1.7 s | 150 ms | 4 (400), 4 (400), 6 (667) |
| H3 Rook | 50 / 34 | 18 / 42 m | 240 | 8 | 1.65 / 2.05 s | 200 ms | 2 (250), 3 (500), 3 (500) |
| Cinder Auto | 21 / 12 | 9 / 22 m | 960 | 18 | 1.45 / 1.85 s | 160 ms | 5 (250), 8 (438), 9 (500) |

Movement and rules live in `src/shared/content/rules.ts`.

## Profile

Schema version 2, stored under `breachline.profile` in `localStorage`. `loadProfile` accepts anything and returns a legal profile: numbers are clamped, loadouts that fail validation for the owned set fall back to starters, and version 1 (one shared loadout list) is migrated. A result is applied once per `matchId`, so replays of the same result give nothing.

## Trust and abuse

What the server decides: movement, ammunition, fire rate, spread, hits, damage, spawns, supports, score. What it checks: packet shape and size, message rate, loadout legality, one step per tick no matter how many inputs arrive. Seat tokens are random UUIDs and restore a dropped seat for 30 seconds.

What is not covered: accounts, signed results, telemetry, position hiding, aim-assistance detection. In single-player everything runs in the page, so the local profile can be edited by its owner.

## Browser support

| Browser | Status |
|---|---|
| Chromium, headless, macOS on Apple silicon | Tested, see the report |
| Chrome and Edge, desktop | Expected to work, not tested by hand |
| Firefox, Safari | Not tested |
| Phones, tablets, controllers | Not supported |

## Accessibility checklist

| Item | State |
|---|---|
| Rebind every key, hold or toggle for aim, crouch, sprint | Yes |
| Team color sets, plus names, minimap shapes and outlines | Yes |
| Reduced motion, camera shake and bob sliders | Yes |
| Reduced flashes | Yes, also dims flash pulses |
| Visual cues for nearby shots and sprinting | Yes, off by default |
| Announcer lines shown as text | Yes, the lines are text and tones, there is no recorded voice |
| Interface scale | Yes, 70 to 130% |
| Keyboard use of menus, visible focus | Yes |
| Screen reader use of menus | Labels present, not tested with one |
