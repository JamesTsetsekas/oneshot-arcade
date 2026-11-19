## Summary

Skybreak is an offline third-person battle royale on the Highwake. Twenty-four pilots deploy from a skiff, fight for salvage, and converge through six Calmfield phases. Practice provides resetting targets, spare weapons, and a stocked pack.

## Brief coverage

| System | Coverage | Scope |
| --- | --- | --- |
| Offline Practice, Solo staging and drop | Done | Local menu, 24 seats, transit, ejection and wing-sail. |
| Combat and loot | Partial | Nine weapon profiles, five tiers, five pack slots, four ammo pools, caches and capsule. |
| Recovery and utility | Partial | Health, Reserve, delayed Aegis and grapple. |
| Movement and camera | Partial | Shoulder swap, ADS, jump, low ledge, sprint, slide, crouch, shallows, wing-sail and updraft. |
| Island | Partial | Six settlements and eight landmarks on a compact world. |
| Storm and winner | Done | Six nested rings, authored anchors, damage, placement and a collapse fallback. |
| Bots | Partial | Loot, line-of-sight combat, strafing, rotation and healing. |
| Results | Partial | Placement, damage, accuracy, survival, travel, salvage and requeue. |
| Visuals, audio and accessibility | Partial | Procedural art, synthetic effects, low preset and keyboard aim fallback. |
| Original assets | Done | See ASSETS.md. |
| Network latency, interest, reconnect and spectating | Not started | All match state is local. |
| Streaming, profiles and services | Not started | The entire world is generated before play. |
| Production benchmarks and full recordings | Not started | No hardware FPS or network evidence. |

## Architecture

Strict TypeScript and Vite build a static site. Babylon.js renders WebGL 2. The 30 Hz rules engine in src/simulation.ts is independent of presentation. The content module defines weapons and items, world holds height and collision metadata, art and renderer generate the scene, and main, chart and audio handle input, presentation and effects.

## Verification

- `npm ci --offline --no-audit --no-fund` installed 71 packages from the local cache after the interrupted install directory was moved aside.
- `npm test` passed 10 tests, with 0 failures and 0 skips. Coverage included four complete bot matches, deterministic seeds, field containment, insertion and landing, inventory caps, occlusion, weapon cadence and reload, shields, healing, death caches, and winner selection.
- `npm run build` passed strict TypeScript and generated `dist/index.html` and relative assets. Vite reported the 1,188.21 kB main chunk at 292.85 kB gzip and issued a size warning.
- `npm run capture` loaded the production build at `/play/gpt-6.2-sol-high/skybreak/` in headless Chromium using WebGL 2. The final run exited 0 and exercised healing, firing, reload, pack, a tactical waypoint, Solo staging, ejection, wing-sail and touchdown. The earlier landing wait timed out on the standard preset. The successful Solo check used Low on the software renderer. Screenshots are 1600 × 900.
- Hardware frame rate, additional browsers, and a complete human-played browser match remain unverified.

## Assumptions and deviations

The slice uses offline bots, a roughly 450 m island, four seconds of staging, and a compressed storm schedule. Storm damage bypasses shields. The UI uses DOM and Canvas 2D. Lightweight collision keeps the client independent of a physics runtime and backend.

## Known issues and limitations

1. Multiplayer, reconnect, spectating, and progression are absent.
2. Reactive bots may snag on cover and use simplified aim and positioning.
3. The map has compact settlements and limited traversal. Ziplines and ascenders are absent.

## Self-assessment

- **Playability 8/10.** Solo connects the skiff, combat, rotation, and results in a short match.
- **Visual polish 7/10.** The island and HUD share a cohesive style with simple geometry and animation.
- **Brief fidelity 6/10.** The offline loop follows the brief while several production systems remain out of the slice.
