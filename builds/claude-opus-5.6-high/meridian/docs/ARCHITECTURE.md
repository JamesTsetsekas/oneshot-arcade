# Architecture

## Layers

```
src/world        authored layout -> road graph, lanes, terrain, nav grid, props, colliders (deterministic)
src/sim          Rapier wrapper, input and event types
src/vehicles     vehicle model, tuning sheet, path-following driver
src/character    actor movement, player
src/{traffic,peds,combat,police,missions}   systems, one per concern
src/session      Sim: owns the 60 Hz step, wires the systems, serialises
src/persistence  journalled save repository
------------------------------------------------ nothing above this line knows about a screen
src/render       Babylon.js stage, city meshes, crowds, vehicles, camera, effects
src/audio        synthesised effects, engines, ambience, radio
src/ui           HUD (plain DOM), menus, map, phone and shops (React)
src/app          Game: sessions, input, settings, main loop
```

- `Sim` steps at a fixed 60 Hz from a `PlayerInput` value and uses a seeded random generator. Tests, the browser and the playthrough bot all use the same entry point.
- Presentation reads simulation state and listens to a typed `EventBus`. It interpolates between the last two steps and never writes back.
- React renders only menus, map, phone and shops through `useSyncExternalStore`. The per-frame HUD does not go through React.
- Missions request systems (spawn, car, alert, checkpoint) and cannot reach into vehicle, combat or police internals.

## World data

`src/world/layout.ts` is the single authored source. Everything else is derived from it, so roads, colliders, navigation, the map and the meshes agree.

| Type | Fields |
|---|---|
| `NodeDef` | `id, x, z` |
| `EdgeDef` | `a, b, cls` (avenue, arterial, collector, street), `name` |
| `ROAD[cls]` | half width, lane offsets, speed limit, parking allowed |
| `SiteDef` | enterable building: position, yaw, half extents, height, doors, partitions, style |
| `LanePath` | derived lane or turn: polyline, cumulative length, successors, conflicts, node arm, speed |
| Nav grid | derived walkability grid with A* and string pulling, used by everyone on foot |

The district is built once at load. Physics colliders exist for the whole district; traffic and pedestrians live in a bubble around the player and are recycled only outside the camera's view.

## Mission schema

`src/missions/types.ts`, schema version 1. A mission is data: `id, version, name, brief, contact, kind, after, trust, reward, par, start, nodes, optional`, plus flags such as `cargoCar`, `fragile`, `quiet` and `area`.

| Node | Purpose |
|---|---|
| `say` | dialogue, blocking or not |
| `goto`, `interact`, `collect`, `enter`, `search` | objectives in the world |
| `choice`, `if`, `flag` | branching |
| `spawn`, `person`, `car` | populate a scene |
| `stopCar`, `evade`, `survive`, `alert` | pursuit and combat objectives |
| `checkpoint` | snapshot, with the list of setup nodes to replay on retry |
| `gates` | races |
| `end` | grade, pay, clean up |

`tests/missions.test.ts` rejects dangling links, unreachable nodes and missions that cannot end. Courier runs, the circuit and recovery calls are generated as ordinary mission graphs.
