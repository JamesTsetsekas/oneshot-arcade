# Ashfall Covenant: one-shot report

## Summary

Ashfall Covenant is a complete single-player act of an original isometric action RPG: refuge, seeded wilderness, three-floor crypt, two bosses, two classes, loot, crafting, saves, and a Veteran replay. It is a static browser build made with TypeScript, Babylon.js and React; all geometry, icons and audio are made in code, and there is no backend. The full act was finished headlessly by both classes and the main interactions were driven with real mouse and keyboard events in a headless browser, but no human has played it.

## Brief coverage

### Systems

| System | Status | Note |
| --- | --- | --- |
| Core loop, start to finish | Done | New character to act victory to Veteran; automated tests play the whole act with each class |
| Classes and skills | Done | 2 classes, each with a basic attack, 6 active skills, 6 passives, 2 exclusive capstones |
| Combat model | Done | Four damage types, Focus, Heat, Trace marks, evade charges, ailments, stagger, seeded and fixed at 30 Hz |
| Controls | Done | All listed keys, full rebinding, left-handed preset, attack-without-moving toggle |
| Camera | Done | 38°/45°, zoom 13–24, soft follow, boss framing, see-through walls, optional middle-mouse orbit |
| Ember Refuge | Done | Vendor, healer, stash, waypoint, Artificer after rescue, training |
| Soot March | Done | 20 authored tiles on a 4×4 grid with required landmarks, a loop and a shortcut, checked by a validator |
| Hollow Archive | Done | 3 floors, traps, lever shortcut, elite guardian, boss arena |
| Enemies and AI | Done | 10 normal types, 3 elite templates, 6 elite modifiers, attack slots, last-seen search |
| Bosses | Done | Toll-Keeper (2 phases, armor meter), Orison Engine (3 phases, conduits, stagger race) |
| Items and loot | Done | 84 bases, 59 affixes, 8 Relics, item level, exclusions, Relic bad-luck protection |
| Inventory | Done | 10×6 grid, drag, sort, search, compare, favorite, salvage |
| Crafting, glyphs, potions | Done | Identify, rework one affix, repair, sockets, 3-to-1 glyph fusion, 4-slot belt |
| Progression | Done | Level cap 20, attributes with previews, respec, two saved loadouts |
| Skill tree interface | Partial | Shows ranks, next values, tags and level requirements; not zoomable, no node-to-node prerequisites |
| Quests | Done | 7 steps plus the hunter event |
| Veteran | Done | Higher levels, elites with 1–2 modifiers, boss variants |
| Target Hunt and Training Cell | Done | Timed boss hunts after the act; dummies, spawnable enemies, damage breakdown |
| Death and Echo | Done | 10% gold, durability loss, one reclaim |
| Saves | Done | IndexedDB, checksum, migrations, backup copy, recovery messages |
| Interface and settings | Done | HUD, automap, panels, tooltips, quality presets, audio buses, accessibility options |
| Character creation | Partial | Class, name and appearance; no voice preset |
| Visual direction | Partial | Moonlit gothic look with bloom, one shadow light and capped local lights; models are low-poly |
| Animation | Partial | Procedural poses for movement, attacks, hits and deaths; no authored clips or foot planting |
| Audio | Partial | Full synthesized score, ambience and effects; no recorded sound, no speech, not judged by ear |
| Workers | Partial | Zone generation only |
| Physics and navigation stack | Partial | Custom grid navigation and circle collision instead of Rapier and Recast |
| Asset pipeline (glTF, KTX2, LODs) | Not started | Replaced by code-built geometry |
| Service worker | Not started | See deviations |
| WebGPU path | Not started | WebGL 2 only |
| Waypoint fragments | Not started | Left out as filler |
| Co-op, accounts, cloud | Not started | Deferred by the brief; no dead buttons |

### Acceptance criteria

| Criterion | Status | Note |
| --- | --- | --- |
| Launch, create either class, tutorial hints, refuge, no account | Done | Cinder created by mouse and keyboard; Veil only started by script. The tutorial is contextual hints, not a separate stage |
| Move, attack, cast, evade, loot, equip, salvage, craft, allocate, respec | Done | Run in the browser; potions were checked through scripted play only |
| Every seed complete, connected and reachable | Partial | 20 seeds per zone pass the validator; not exhaustive |
| Waypoint, rescue, both bosses, summary, Veteran | Done | Headless act tests; the final boss, summary and Veteran start were also run in the browser |
| Two viable level-20 builds per class | Partial | Capstones and passives support them; not tested |
| Dangerous attacks have warning, cue, avoidance and recovery | Partial | Warning times are tested in data; audio cues were not judged by ear |
| Loot rules | Done | 3,000-item test plus exclusion, seed and favorite tests |
| Save and load, interrupted writes | Done | Tests plus a damaged save recovered in the browser |
| Death, Echo, gate, full pack, confirmations | Partial | Death, Echo, gate interruption and destruction prompts tested; a full potion belt was not |
| 60 fps median, 50 fps 1% low, 1080p medium, 45 enemies | Partial | Met on the one machine tested; see the caveats below |
| Usable at 100%, 125%, 150% scaling, remapped keys, accessibility modes | Partial | 100% and 150% checked; 125%, colorblind and reduced-motion were not |
| No proprietary content | Done | Everything original except three open-licensed fonts |

### Delivery artifacts

| Artifact | Status | Note |
| --- | --- | --- |
| Source, build, tests, asset list, benchmark scene, save plan | Done | |
| Content schemas | Partial | TypeScript types plus Zod checks in the tests |
| Balance tables, encounter telemetry | Partial | Data files and local per-character statistics only |
| Browser compatibility matrix | Partial | Only headless Chromium 158 on an Apple M1 was tested |
| Video capture | Not started | Still screenshots only |

## Architecture

**Stack:** strict TypeScript, Vite, Babylon.js on WebGL 2, React, Web Audio, IndexedDB, Vitest. Babylon handles the engine, meshes and shadows; the materials are custom shaders. React draws the interface only.

**Main idea:** the simulation owns the truth. It runs at a fixed 30 Hz with a seeded random generator, takes player intents, and emits typed events. Rendering, audio and interface read state and events and never decide damage, loot or quests. That is why whole acts can run without a browser in a few seconds.

- `src/sim`: movement, combat, AI, bosses, objects.
- `src/session`: zones, quests, trading, death, hunts. `bot.ts` is the scripted player used by tests.
- `src/world`: seeded zone plans, generated in a worker with a main-thread fallback, plus the validator.
- `src/content`, `src/items`, `src/progression`: data tables, loot, crafting, characters.
- `src/render`, `src/audio`, `src/ui`: presentation.
- `src/persistence`: checksummed saves, migrations, primary and backup copies.
- `src/app`: startup, input, settings, frame loop.

## Verification

All of this ran on an Apple M1 Mac. Browser checks used headless Chromium.

### Final clean run

| Command | Result |
| --- | --- |
| `rm -rf node_modules dist`, then `npm ci` | Exit 0; one npm notice about an optional package's install script |
| `npm test` | 8 files, 66 passed, 0 failed, 4.4 s |
| `npm run build` | Type-check and build pass; `dist` is 2.6 MB, main script 1,995 kB (543 kB gzipped) |

### Browser checks

These ran on the production build, served from `/games/ashfall/v1/`. No run had a console error, a request to another origin, a missing file, or a request outside the sub-path.

| Script | What it showed |
| --- | --- |
| `play.mjs` | With real mouse and keyboard events: create a character, accept the quest, walk, evade, reach the March, get 15 kills, loot, learn a skill, drag and equip an item, take the town gate, quit, reload, Continue |
| `uicheck.mjs` | Rebinding that survives a reload, left-handed preset, buy, sell, buyback, rework, sockets, favorite lock, salvage, attributes, respec |
| `finale.mjs` | Orison Engine phases 1, 2, 3, victory summary, then a Veteran expedition at levels 15–18. The script made the hero invulnerable and drained enemy health |
| `death.mjs` | Death screen, 10% gold in the Echo, respawn, gold recovered |
| `errors.mjs` | Messages for missing WebGL and blocked storage, recovery of a damaged save, layout at 150% zoom |
| `quality.mjs` | All 9 live switches between quality, shadow and particle settings still draw the world |
| `audio.mjs` | Real output in the menu and in combat, silence when muted |

The full set ran on the build just before the last one. The last build only added license files (its main script has the same hash), and `play`, `uicheck`, `errors` and `quality` were run on it again.

### Performance

`bench.mjs`: 1920×1080, 45 live enemies, constant casting, 18 seconds.

| Quality | Median fps | 1% low fps | CPU median / p99 |
| --- | --- | --- | --- |
| Medium, Cinder | 59.9 | 54.2 | 2.9 / 6.0 ms |
| Medium, Veil | 59.9 | 59.5 | 3.6 / 7.9 ms |
| Medium, Cinder again | 59.9 | 59.5 | 3.1 / 5.7 ms |
| High, Cinder | 59.9 | 59.5 | 2.7 / 5.7 ms |
| Low, Cinder (older script) | 59.9 | 59.5 | 2.4 / 5.3 ms |

- About 180 draw calls and 245,000 triangles per frame on Medium.
- Frame rate is capped at 60 by the display timing.
- Earlier runs gave Medium 1% lows between 13.7 and 59.5. That version of the script took a screenshot and counted draw calls inside the timed window. After I moved both out, the four runs above were steady. Other programs were also using the machine's GPU, so I cannot rule them out as part of the cause.

### Bugs these checks found, now fixed

- Changing to Low quality or turning shadows off made the world disappear.
- Hitting a boss from outside its arena skipped the start of the fight: no boss bar and no sealed arena.
- A large enough hit could carry a boss past a phase. In one browser run the Engine was seen only in phase 1 before it died. I did not reproduce that run exactly; three later runs, recorded every frame, went through every phase.

### Not verified

- Play by a human, in a visible browser window, or with a physical mouse and keyboard.
- Edge, Firefox, Safari, Windows, or any other graphics hardware.
- How the audio sounds, and how the difficulty feels to a person.
- GPU frame time, memory use, garbage-collection pauses.
- Session length. Scripted runs finish the act in about 7–10 minutes; a person will be slower.

### Screenshots

All are unedited captures from the production build. In `screenshot.png`, 02, 03 and 04 a scripted player is fighting with a character set to a suitable level and shop-bought gear, and some start beside the boss with tutorial hints marked as seen. 05–08 come from the check scripts, which also set up character state.

## Assumptions and deviations

- **Navigation and collision** are a custom deterministic grid and circle solver, not Rapier and Recast. This keeps fights reproducible and testable. Walkable ground is flat.
- **Code-built art and audio** replace glTF, texture and OGG files, because every asset had to be original. There are no LODs; triangle counts are well inside the budget.
- **No service worker.** On a shared site a stale cache could break later builds. The game makes no network requests after loading, but it will not start offline.
- **Ambient occlusion** is baked into the level geometry instead of SSAO.
- **Skill nodes** unlock by level, and the two capstones exclude each other.
- **Evade** gives no damage immunity, as the brief says. Only Mothcloak does.
- **Bosses** cannot be hurt until the player enters the arena.
- **Developer hooks** (`?dev`, `?bench`) ship in the build but are not linked from the game.

## Known issues and limitations

1. **Balance is tuned against a scripted player.** Difficulty for people, Veteran in particular, and level-20 builds need real playtesting. One scripted Veteran run was completed, on an earlier build.
2. **Models and animation are simple.** Characters are low-poly with procedural poses, and look plain at the closest zoom.
3. **Only one browser and one machine were tested**, all headless.
4. In boss fights, damage numbers can overlap the boss bar, and tall boss models can hide the player.
5. The March is dark by design and may be hard to read on dim screens; there is no brightness setting.
6. The main script is one 2 MB file (543 kB gzipped), so the first load on a slow connection shows a loading screen.

## Self-assessment

- **Playability: 8/10.** The whole act, death, crafting, saving and replay work from start to finish, but no person has tested the feel or difficulty.
- **Visual polish: 7/10.** Lighting, telegraphs and interface hold together well, while the low-poly models and procedural animation fall short of the painterly target.
- **Brief fidelity: 8/10.** Nearly all of the playable MVP is present; the prescribed asset, physics and caching technology was replaced or left out.
