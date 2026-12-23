# Architecture

One rule shapes the code: **the simulation owns the truth, everything else only looks at it.** The renderer, the HUD and the AI all read what one player is allowed to know, and all three can only change the match by sending a command.

```
 main thread                                   Web Worker
┌──────────────────────────────┐   commands   ┌───────────────────────────────────┐
│ input-camera ─► transport ───┼─────────────►│ host/session ─► host/match        │
│                              │              │   validate, quota, sequence, log  │
│ renderer ◄─ views (World) ◄──┼──────────────┤   simulation-core  (20 Hz)        │
│ ui (React) ◄─ hud-model ◄────┼─ snapshots ──┤   navigation, world, faction-data │
│ audio ◄── events             │ (fog applied)│   ai (through AiView only)        │
└──────────────────────────────┘              └───────────────────────────────────┘
        persistence (IndexedDB)
```

## Modules

| Folder | Owns | Must not |
| --- | --- | --- |
| `simulation-core` | Entity arrays, orders, movement, combat, economy, production, state hash | Use wall-clock time, `Math.random`, `Math.sin` and friends, or any client code (ESLint enforces it) |
| `faction-data` | Every unit, structure, technology and ability as data, checked by tests | Contain behaviour |
| `world` | Glass Ravine, its validator, vision grid | Know about players' units |
| `navigation` | Passability per clearance class, regions, flow fields, line walks | Move units itself |
| `ai` | Planner, scouting memory, squads | Read the simulation directly: it only gets `AiView` |
| `host` | Match authority, command log, snapshots, replay, worker session, transport | Touch the DOM |
| `network-protocol` | Command validation, message and snapshot types | |
| `renderer` | Scene, models, effects, fog, quality levels | Decide damage or resources |
| `input-camera` | Selection, command modes, bindings, placement preview | Change game state |
| `ui` | Menus, HUD, settings, results in React | Hold per-frame state |
| `audio` | Synthesis, buses, voice limits, adaptive score | |
| `persistence` | Settings, profile, history, replays behind a `Repository` interface | |

## Simulation

- 20 fixed ticks per second. Entities live in typed arrays (structure of arrays) with stable integer ids; 1,024 slots.
- Only `+ - * /` and `sqrt` are used on state, because IEEE 754 fixes their results. Trigonometry goes through polynomial versions in `dmath.ts`. Positions are quantised each tick.
- A match is a pure function of its config and command stream. An FNV-1a hash of the quantised state is stored every 200 ticks (10 s), and playback compares against it.

## Navigation

The map is a 160 × 160 grid. Each cell is passable for nothing, for small units, or for large ones. Connected regions reject unreachable orders at once and pick the nearest reachable point instead. Units heading to the same place share one cached flow field, built with a bucketed Dijkstra. Building or destroying a structure recomputes only the touched rectangle. A unit with a clear straight walk skips the field.

Local separation, formation slots, crowd-aware arrival and a stuck detector with sidestep and repath sit on top in `movement.ts` and `orders.ts`.

**Difference from the brief:** path queries run in the simulation worker, not in a second one. A second worker would make results depend on timing, and the whole tick stays small enough (see the report).

## Vision

`Perception` keeps, per player, live sightings plus last-known structures and neutral sites. Snapshots and `AiView` are both built from it. Hidden enemy state never crosses to the main thread, so there is nothing for a modified client to reveal.

## AI

A utility planner runs on a cadence set by difficulty. It keeps scouted enemies with a last-seen time and a confidence that decays, estimates the enemy army from that memory, and weighs supply, workers, production, technology and expansion against it. Squads rally, approach, engage, kite, retreat and regroup. Difficulty changes cadence, ambition and control, never income or vision. Easy also has a ceiling on army value so its waves stay small.

## Rendering

- Three.js on WebGL 2. Every model is built in code from a small kit and drawn instanced: about one batch per model.
- Each model has two detail levels. Shadows always use the simple one; Low uses it everywhere.
- Terrain is 5 × 5 culled chunks with a half-resolution index buffer for shadows and Low.
- Snapshots arrive at 20 Hz and are blended to the display rate. The camera runs on render time and never waits for the simulation.
- Particles are written once and animated in the vertex shader. Ground marks are one draw call, health bars another.
- `High` adds 2× multisampling and column shadows to `Medium`. If a match runs below 45 FPS for six seconds, the preset steps down one level, unless the player chose it.

## Context loss

The simulation does not live on the GPU, so losing the context costs no match state. The match pauses, a recovery screen appears, and the renderer is rebuilt when the browser returns the context. The player can also leave for the menu.

## Towards multiplayer

`HostSession` is message-driven and knows nothing about workers. A Node process could host it behind a WebSocket by implementing `Transport`. **None of that exists yet**: there is no server, lobby or reconnect code in this slice. See [protocol.md](protocol.md).
