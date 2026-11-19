# Shardfront architecture

## Runtime boundaries

- `simulation.ts` owns the 20 Hz clock, numeric position and integrity arrays, entity registry, production, resources, projectiles, construction, fog, capture, and victory. It imports no browser APIs. Dynamic positions and combat integrity are quantized to 1/1024.
- `data.ts` contains the typed faction balance and dependencies. The test suite validates definitions and references. `world.ts` contains map data, occupancy and sight rules, and a deterministic grid router.
- `ai.ts` queues commands through the same authority as the human player. It plans around supply and resource budgets and remembers visible enemy roles for 90 seconds.
- `session.ts` is the browser clock and input adapter. It translates pointer, keypad, and minimap actions into orders and reads the simulation for presentation. React polls the read model at about 7 Hz while Three.js renders an independently eased camera and transforms.
- `render.ts` and `art.ts` manage procedural Three.js assets, batching, terrain paint, interpolation, selection, visual fog, portraits, and effects. `audio.ts` synthesizes distance-attenuated effects and a minimal score.
- `main.tsx`, `hud.tsx`, and `widgets.tsx` compose the operation setup, HUD, settings, archive, and results. `profile.ts` owns versioned local persistence and replay input.

## Glass Ravine schema

World coordinates are signed `x` and `z` in units. The nominal rectangle is 120 × 96 with a one-unit play margin. `MAIN` and `NATURAL` are ordered by player side. `ROCKS` and `BRUSH` use `{x,z,rx,rz}` ellipses. Rocks block movement and sight, brush blocks sight. The ravine is a curved band defined by `fault(z)`, cut across by three passable spans. Flying Chorus scouts can traverse the ravine. Resource records are `{id,kind,x,z,amount,initial}`, with finite reserves populated in rotationally matched clusters. Watch records track owner, current uncontested faction, and progress ticks.

## Local command and replay schema

The shared TypeScript envelope is `{version:1,side:0|1,seq,tick,command}`. `Command` carries `{ids:number[],kind,point?,target?,role?,append?}`. A point is a pair of finite in-bounds world coordinates. A target integer addresses an entity or a resource node according to command kind. The authority checks version, issuing tick, sequence, selection ownership, target visibility, position, structure placement, costs, capacity and prerequisites as appropriate. Only accepted envelopes are logged.

The local replay stores faction, difficulty, tutorial flag, winner, ending tick, final state hash, and the accepted command stream for both seats. Playback applies that stream to a fresh simulation with the same configuration and compares the ending hash. The test suite compares interim hashes while varying frame batches. The hash is for regression checks and replay confirmation. No online service, network serialization transport, reconnect, signing, or per-seat snapshot API is shipped.

## Reproducibility

`npm run benchmark` advances 500 headless ticks with 220 initial combatants attempting a crossing. It reports median and p99 simulation tick times. Browser GPU, draw-call, and FPS measurements are separate from that benchmark. Enable the in-game debug overlay under Settings to inspect current entity count, draw calls, frame time, selected routes, and simulation hash.

`npm run capture` serves the production build from a nested sub-path and runs Playwright against it. The test script uses **diagnostics=1** to step the existing clock quickly and play normal, validated commands in reproducible order. The URL flag exposes the local session for diagnostics. No such automation is present in ordinary gameplay.
