# Ashfall Covenant — Oneshot report

## Summary

Ashfall Covenant is an original isometric action RPG with two classes, two bosses, and four zones. Its expedition includes a waypoint, a rescue and forge, rolled equipment, and a three-phase finale. Victory unlocks a new Veteran seed and a repeatable shortcut hunt.

## Brief coverage

| System or criterion | Status | Scope |
| --- | --- | --- |
| Launch, creation, and refuge | Done | Two classes, three cosmetic visages, introductory quest, and safe hub. |
| Combat and input | Done | Click movement and attacks, hold, skills, evades, potions, loot, and interaction. |
| Class progression | Partial | Six actives per class, ranks, hotbar assignment, respec, and distinct class resources. Passive graphs and capstones are deferred. |
| Seeded maps | Partial | Authored landmarks with seeded terrain and encounter variation. Seven fixture seeds have traversable routes. |
| Quests, shrine, rescue, and gates | Done | Ashway, Toll-Keeper, Solen, counterweight, elite guardian, and Orison Engine. |
| Enemies and telegraphs | Partial | Ten normal families, two bosses, floor cues, sound, and recovery. Elite modifiers and role AI are simplified. |
| Replay | Done | Target Hunt and a fresh Veteran expedition unlock after the Engine. |
| Loot, inventory, stash, and forge | Partial | Five gear slots, 24 cells, deterministic affixes, fixed Relic powers, protected salvage, repair, and tempering. Glyphs, sockets, and multi-cell items are deferred. |
| Death and edge cases | Partial | Echo, durability, interrupted town channel, capacity limits, and path projection. Echoes and live location are session-only. |
| Save and recovery | Done | Checksummed, versioned IndexedDB with a previous snapshot. Continue starts in Ember Refuge. |
| HUD and accessibility | Partial | Comparison, skill panel, chart, journal, volume, reduced motion, and numbers. Full physical key remapping and colorblind settings are deferred. |
| Original visuals and audio | Partial | Procedural scenery, articulated bodies, spell trails, and synthesized ambience and cues. Full animation and score production is deferred. |
| 1080p hardware benchmark | Not started | Software WebGL captures do not measure the hardware target. |
| Training Cell and online modes | Not started | The shipped expedition is entirely local. |
| Asset provenance | Done | Original assets and system font references. |

## Architecture

Strict TypeScript owns the 30 Hz simulation, typed effects, content catalogs, deterministic world plans, and saves. Babylon.js renders the world, animated bodies, warning geometry, and particles. React presents the HUD, menus, and panels. Canvas produces the terrain atlas, Web Audio drives cues and ambience, and Vite builds relative static assets.

See ARCHITECTURE.md for the content contracts, seed fixtures, loot table, encounter probe, compatibility, and recovery plan. ASSETS.md records provenance.

## Verification

- After removing node_modules and dist, npm ci installed 74 packages and npm test passed 17 tests with zero failures. Both classes cleared the complete seeded act in simulation.
- npm run build uses TypeScript type checking and Vite. The clean build succeeded. Vite emitted a 1,465.92 kB main script (383.57 kB gzip) and warned about the uncompressed chunk size.
- node scripts/verify.mjs verified the production sub-path in Windows Chromium Headless Shell with software WebGL 2. It exercised character creation, refuge dialogue, movement and combat input, skill learning, inventory, and IndexedDB reload.
- node scripts/verify.mjs --campaign used normal mouse and keyboard input to attune Ashway, beat both bosses, rescue Solen, break the Star Conduits, claim a Relic, return to the refuge, and win a fight in a new Veteran expedition. The final clean build passed this browser run and produced the shipped screenshot and recording.
- oneshot/screenshot.png shows live Starlock gameplay at 1280×720. oneshot/expedition.webm shows the expedition and Veteran replay.
- Hardware frame budgets, human session length, browser zoom, Firefox, Edge, Safari, and real interrupted-write recovery were unverified.

## Assumptions and deviations

- The slice uses one connected archive and a separate sanctum. The default seed is 4172, with a seed field at creation.
- Circular collision and grid queries replace Rapier and Recast. Procedural meshes and synthesized sound replace GLB and recorded asset packs.
- One active character slot was chosen. Resuming restores progression and starts at the refuge.
- The initial relative patch resolved against the parent repository. The user handled recovery there. Subsequent edits resolved absolute paths inside the Ashfall project root.

## Known issues and limitations

1. The wilderness and crypt have less procedural variety than the brief’s tiled wilderness and three-floor archive.
2. Passive trees, capstones, glyphs, and sockets are outside the slice.
3. The 1080p performance and browser scaling targets remain unverified.

## Self-assessment

- **Playability 8/10.** Both callings can finish the act and the browser verified the replay unlock.
- **Visual polish 7/10.** The distinct zones, silhouettes, and warnings read well with intentionally faceted art.
- **Brief fidelity 6/10.** The full expedition loop ships, with several requested production systems deferred.
