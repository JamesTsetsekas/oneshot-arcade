# Meridian Run

## Summary

First Shift puts Rowan Vey on a motorcycle to collect a manifest at Tide Market and deliver it to Breakwater. Traffic, pedestrians and the harbor patrol share the streets. A signed receipt pays cash and Trust before returning control for repeat dispatches, vehicle changes and garage repairs.

## Brief coverage

| Acceptance area | Status | Delivered scope |
|---|---|---|
| Launch, tutorial, free roam and reload | Done | Completed both handoffs and restored the payout in a production browser run. |
| On foot, combat and recovery | Partial | Walk, sprint, jump, orbit, distraction chirp and return to garage. Firearms and advanced traversal are absent. |
| Vehicles, driving, damage and repairs | Partial | Rideable motorcycle, coupe, compact and van. Speed-sensitive steering, handbrake, reverse, lean, condition loss and paid repairs. |
| Traffic and signals | Partial | Seventeen initial lane-following drivers, signal approaches and braking. Basic turns and crosswalk behavior. |
| Pedestrians and witnesses | Partial | Thirty-six residents, walking routes, reactions and witnesses. No dialogue or schedules. |
| Evidence, pursuit, arrest and escape | Partial | Reporting delay, one physical patrol, sight checks, search, citations and cooldown. No five-tier escalation. |
| Story, checkpoint and replay | Partial | First Shift, persistent milestones, abandon and grading. Three later chapters and isolated replay are absent. |
| Repeat activities | Partial | Courier pairings and single-payment rewards. Circuit and recovery absent. |
| District, streaming and interiors | Partial | Contiguous waterfront grid, four contacts, viaduct and moving tram. Resident procedural geometry and outdoor interactions. |
| Map, phone and HUD | Partial | Minimap, full map, recalculated route, guidance paint, dispatch panel and instrumentation. |
| Economy and inventory | Partial | Cash, Trust, bonuses, citations and repairs. Gear and unlocks absent. |
| Save and recovery | Partial | Validated version-one local storage, safe garage placement and corrupt-data fallback. No backups or migration suite. |
| Lighting, weather and audio | Partial | Custom sky, animated sea, shadows, fixed afternoon, engine sounds and optional synth radio. |
| Offline client | Done | Static sub-path deployment and offline reload verified. |
| Performance and tooling | Partial | Fixed-step rules, batched environment and automated driving route. Hardware frame percentiles unmeasured. |
| Accessibility and settings | Partial | Named keyboard prompts, alternate arrows, mute, camera distances and nonflashing alerts. Limited settings. |
| Original assets | Done | All models, signs, interface art and sounds authored here. See ASSETS.md. |
| Production artifacts | Partial | Source, static build, hosting guide, tests, screenshots and limitations. No full editor suite, telemetry dossier or video. |

## Architecture

Babylon.js renders seeded WebGL 2 meshes with directional shadows and procedural sky and water. The strict TypeScript browser client in main.ts integrates input, camera, traffic, residents, patrol and HUD. sim.mjs owns 60 Hz movement, tuning, road coordinates, mission phases, evidence timers, grade, wallet and save validation. city.ts, geometry.ts and actors.ts generate the district and vehicles. map.ts and audio.ts draw navigation and synthesize all sound. Vite emits relative asset paths and an offline worker.

## Verification

- Node v22.12.0 and npm 11.4.2. Ran npm install --no-audit --no-fund to produce the lockfile. The first npm run build exposed canvas alignment and vector indexing typing errors, both corrected.
- npm test passed all 12 rule tests covering handoff conditions, payment, bonuses, Trust, braking, reverse, steering, collision, reporting delay, repairs, save recovery, routing and on-foot motion.
- npm run build produced dist/index.html and bundled static assets. Vite printed a large-chunk warning for the engine bundle.
- node verify.mjs served production files under /play/test/meridian/ on port 5660. Headless Edge captured 1280 by 720 gameplay, opened the map, dismounted and remounted, accelerated, braked and restored the job. It drove both delivery legs with keyboard events, obtained a receipt, resumed free roam, reloaded the payment and loaded gameplay offline.
- Clean validation removed the workspace node_modules and dist before npm ci, npm test and npm run build. The chained build recreated dist.
- Hardware frame rate, speaker quality, installation UI, a complete police encounter and other browsers were not verified.

## Assumptions and deviations

The approximately 165 by 304 metre district prioritizes one complete courier shift. Rowan starts seated at the garage. Dispatch posts stand in for interiors, vehicles share condition, and reload restores the job at a safe garage position. The slice uses planar dynamics, a resident world, local storage and explicit mission phases in place of Rapier suspension, streaming, IndexedDB and a general mission graph.

## Known issues and limitations

1. First Shift and repeat courier contracts are the playable mission content. Later chapters, interiors, firearms, circuit and recovery are absent.
2. Simplified traffic and police can turn abruptly or queue. Residents can overlap street furniture. One patrol handles all response.
3. The compact district stays in afternoon light. Hardware performance and browser compatibility beyond Edge remain unverified.

## Self-assessment

- **Playability 8/10.** The keyboard-driven delivery loop is readable and recoverable, with incentives to protect the bike and arrive quickly.
- **Visual polish 7/10.** The harbor silhouettes, viaduct, courier equipment and dispatch interface establish a consistent identity, while animation is limited.
- **Brief fidelity 5/10.** Seamless travel, witnesses, navigation, progression and offline saving are present, but the larger world and narrative remain outside this slice.