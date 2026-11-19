# Ashfall Covenant — implementation report

## Summary

Two Wardens follow a three-region expedition from the Ashway shrine to the Orison Engine. The combat loop combines automatic pursuit, Focus-generating attacks, movement or damage-based class resources, targeted skills, evasion and finite healing. Clearing the act awards an Inscribed charm and opens a Veteran replay that retains the character's equipment and talents.

## Brief coverage

| Major system / acceptance criterion | Status | Evidence and scope |
| --- | --- | --- |
| Launch from a static sub-path, offline after loading | Done | Relative Vite bundle and locally generated assets. Single player runs entirely in the tab. |
| Create either class, finish a tutorial, enter a refuge | Partial | Immediate entry as Cinder Vow, switchable oath, contextual controls and roadside waystation. |
| Click pursuit, basic attacks, skills, evade and draughts | Done | Direct movement is also available. Fixed 30 Hz simulation owns damage and resources. |
| Two complete level-20 class trees and multiple endgame builds | Partial | Two basic attacks, four active skills, Heat, Trace and two investable talents. Full trees and capstones are absent. |
| Encounter navigation, AI and environmental physics | Partial | Bounded movement, proximity, attack targeting, discrete wind-ups and recovery. Scenery is decorative. |
| Required landmarks and connected map seeds | Partial | Three always-connected authored spaces with seeded enemy offsets, foliage and props. No tile graph or three-floor dungeon. |
| Town, waypoint, rescue, act quests, two bosses and Veteran | Partial | Restore at shrines, clear Toll-Keeper's pack, free Artificer on archive exit, defeat Engine, claim the seal, replay. Rescue is a transition reward. |
| Enemy roster and elite modifiers | Partial | Hounds, husks, ranged scribes, two heavy guardians and a bespoke six-legged machine boss. |
| Anticipation and avoidance of dangerous attacks | Partial | Ground warnings, growing circles, beam lanes, warning tones and recovery periods. Engine thresholds add extra impacts and overlapping lanes. Full high-damage acceptance matrix unmeasured. |
| Loot, deterministic affixes, comparison and protection | Partial | Seeded power/vitality charms, two rarities, equipped-versus-bag stats, guaranteed final reward and protected Inscribed charms. |
| Grid inventory, crafting, vendor, stash and consumables | Partial | Charm list, equip/swap, confirmed salvage, forge upgrades, gold, dust and a healing belt. No grid, vendor, stash or glyph sockets. |
| XP, attributes, respec and difficulty | Partial | Earn XP and talent points, choose damage or vitality, retain upgrades and advance Veteran tiers. |
| Death, Echo, durability and checkpoint recovery | Partial | Death identifies the killer, takes 10% gold and offers a region restart. Echo retrieval and durability are absent. |
| Backed-up, versioned IndexedDB persistence | Partial | Checksummed primary and backup writes, restore during play, version validation and character reload. No legacy migrations or multi-character selection. |
| Training Cell and Target Hunt | Not started | Replay follows the full compact route. |
| UI, map, journal, equipment, camera and accessibility | Partial | Zoom, HUD orbs, live map, skill bar, tooltips, inventory, class controls and pause overlays. Key remapping, accessibility presets and fog of war are absent. |
| Original art, animation, lighting, VFX and audio | Partial | Procedural models, pigment shader, directional shadows, synth cues, ambient drone and spell effects. Character motion uses posing and root animation. |
| Multiplayer and cloud services | Not started | Deferred as specified. |
| 1080p frame budgets and load/performance benchmarks | Not started | Static scenery is batched; the prescribed stress benchmark was not measured. |
| Original asset provenance | Done | Created project-specific geometry, artwork and sounds. Manifest covers all visual and audio sources. |
| Cross-browser, scaling and high-load verification | Partial | Desktop Chromium headless verification only. Firefox, Edge, Safari, display scaling and physical GPU frame timing remain unverified. |
| Delivery tooling and evidence | Partial | Static production output, test fixtures, balance definitions, setup instructions and production captures. No separate content editor or performance benchmark scene. |

## Architecture

The client uses Three.js and WebGL 2, ES modules, Vite, DOM/CSS overlays, Canvas 2D cartography, Web Audio and IndexedDB. Procedural assets keep the initial download small and make the release independent of asset servers.

- `src/sim.js` owns actor state, movement, AI, class interactions, seeded loot, encounter transitions, talents, economy and serialization. The `book` entries contain skill names, Focus costs, cooldowns, ranges and damage. Loot rolls depend on seed, tier and region.
- `src/art.js` generates both character silhouettes, the Engine, modular ruins, vegetation, terrain texture and material variation. Static meshes are merged by material.
- `src/view.js` handles projection, camera easing, picking, actor presentation, hit feedback, hazard indicators, particles and world labels.
- `src/main.js` turns pointer and keyboard events into simulation commands, steps the clock, updates panels, draws the map and handles save checkpoints.
- `src/persistence.js` performs atomic primary/backup updates. Character records carry a schema version and checksum. The current reader accepts version 1.
- `src/audio.js` synthesizes all audio after the first user gesture. `src/icons.js` contains the original UI illustrations.
- `test/` holds deterministic rules tests. `tools/` contains the sub-path server and browser capture harness.

## Verification

- Cleaned the project-local node_modules and dist directories, then ran `npm ci` with Node 22.12.0 and npm 11.4.2. It installed 68 packages and reported one high-severity audit finding.
- `npm test` passed all 17 tests with zero failures. The class route fixtures use controlled positions; separate browser checks exercise movement and targeting through the UI.
- `npm run build` produced dist/index.html (2.26 kB), CSS (10.23 kB) and JavaScript (549.55 kB, 147.31 kB gzip). Vite emitted its standard chunk-size warning.
- `node tools/capture.mjs` loaded the production bundle at /play/gpt-6.2-astra-high/ashfall/ on port 5610, captured a 1440 by 900 gameplay image, switched class, opened the map and inventory, and restored the saved class after reload.
- An earlier `node tools/capture.mjs --full` run cleared all three regions with pointer and keyboard inputs, reached the victory summary and began Veteran I.
- The final production playthrough cleared Normal and Veteran I using browser controls, equipped charms, invested talent points and reached both victory summaries. The first video export hit a Playwright context error after gameplay completed. After correcting the harness, the repeated full run exited 0 and encoded 24 chronological gameplay frames in oneshot/expedition.webm.
- Browser interaction was checked in Chromium headless using SwiftShader. Audio output, physical-GPU frame rates, backup recovery after forced interruption and alternate browsers were not independently verified.

## Assumptions and deviations

I treated the roadside waystation as the refuge and condensed the act into three short encounters. The design prioritizes immediate play, so class selection is available from the HUD or pause menu. A cleared gate collects any guardian drops left behind.

The implementation uses Three.js and a DOM HUD in place of Babylon.js and React. It uses direct ground movement and analytic hit tests in place of Rapier and Recast. Source is JavaScript, the test runner is Node's built-in runner, and all art and audio are generated locally. The page needs a static host for its initial load. A service worker and offline cold launch are outside this slice.

## Known issues and limitations

1. Movement can cross decorative props and actors. Bounds protect the arena edges, but there is no obstacle-aware pathfinding or physical collision solver.
2. Progression is compact. One equipment slot, two talents and short encounter groups give the expedition considerably less build depth and duration than the production brief.
3. Hardware performance and browser coverage are limited to the checks above. Quality selection, input rebinding, reduced-motion settings and localization are unfinished.

## Self-assessment

- **Playability — 7/10.** The two classes can complete a readable combat, loot and replay loop, but three small encounters limit tactical variety.
- **Visual polish — 7/10.** The shrine, wardens, illustrated HUD and clockwork boss share an original art direction, while the simple animation and decorative collisions reveal the slice's scope.
- **Brief fidelity — 5/10.** The defining act progression and class mechanics are playable, while the production-scale systems and prescribed middleware are only partially represented.

