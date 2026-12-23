# Shardfront: one-shot report

## Summary

Shardfront is a playable browser real-time strategy game with two different factions, one map, a tutorial for each faction, skirmish against three AI levels, fog of war, replays and full results. A match runs from the first worker to the destroyed headquarters, then to the results, a rematch or a self-checking replay, and an automated run played that whole loop through real mouse and keyboard events. It has been checked only in headless Chrome on one Apple M1 computer: no person has played it, and nobody has listened to its sound.

## Brief coverage

### Major systems

| System | Status | Note |
| --- | --- | --- |
| Deterministic simulation | Done | 20 Hz, typed arrays, own trigonometry, state hash every 10 s |
| Economy, supply, construction | Done | Two resources, saturation display, paused queues, refunds |
| Helix Directorate | Done | 7 units, 6 structures, 8 technologies |
| Verdant Chorus | Done | 8 units, 6 structures, 8 technologies |
| Combat and abilities | Done | Tags, bonuses, projectiles, splash, shields, silence, slow, setup times |
| Navigation | Partial | Shared flow fields, regions, two clearance classes, local avoidance. Regions are connectivity only, with no hierarchical path search, and there is no separate path worker |
| Fog of war | Done | Hidden enemy state never leaves the worker |
| Glass Ravine map | Done | Two bridges, lower route, brush, barriers, two Watch Pylons |
| AI, three levels | Done | Works from scouted memory only. Hard harasses while its main army fights, but does not split that army |
| Tutorial | Done | One per faction, checks results and not exact clicks |
| Camera, input, rebinding | Done | |
| HUD, minimap, command card, tooltips | Done | |
| Results, history, replays, cosmetic progression | Done | Stored in the browser only |
| Audio | Partial | Synthesized effects, unit voices and an adaptive score exist and run. Nobody has heard them |
| Graphics quality | Partial | WebGL 2 only, three presets with automatic step-down. No WebGPU path |
| Accessibility | Done | Team palettes, captions, reduced motion, interface scale. Not reviewed by users who need them |
| Sandbox | Done | `?sandbox`, outside normal progression |
| Online play | Not started | The brief defers it. Host and transport are separated for it, but there is no server |

### Acceptance criteria

| Criterion | Status | Note |
| --- | --- | --- |
| Open the URL, pass detection, load the tutorial, get useful errors | Done | Browser check, including the unsupported-device screen |
| Tutorial proves every listed action | Done | Both tutorials completed by automation |
| Skirmish: both resources, supply block, research, expansion, 40+ units, victory, results, rematch | Done | Automated win on Easy with 47 to 51 units in the last runs |
| Both factions complete, every entry with purpose, tooltip, cost, prerequisite, animation, sound, counter | Partial | Data is checked by test and models animate. The automated full skirmish used Helix; Chorus was played by automation in its tutorial and by the AI. Sound unheard |
| Fog hides live state, keeps last-known structures, AI cannot use hidden information | Done | Tests show the AI issues identical commands whatever happens out of its sight |
| Queues, groups, rally, minimap orders, camera jumps, rebinding at 100, 125 and 150% | Done | Scaling was emulated through the device pixel ratio |
| Replay reaches the same hashes and outcome | Done | Test plus an in-browser replay after a page reload, 67 checkpoints |
| Normal AI does the full list without cheating | Done | Two whole AI matches are asserted step by step |
| No permanent overlap, nobody stuck over 3 s in the narrowest choke | Done | Tested with 40 units, and with two groups meeting head-on |
| 60 FPS median, 50 FPS 1% low, 1080p Medium, 220 units | Partial | Met here: 59.9 and 59.5 FPS with a free GPU. An M1 is not the brief's target PC, and the count falls to 129 as units die |
| Survives graphics context loss | Done | Recovery screen, then the same match continues |
| No proprietary content | Done | Everything is original except two OFL typefaces |

### Delivery artifacts

| Artifact | Where |
| --- | --- |
| Setup, architecture, protocol, map schema | [README](README.md), [architecture](docs/architecture.md), [protocol](docs/protocol.md), [map schema](docs/map-schema.md) |
| Balance data, asset manifest, browser matrix | [balance](docs/balance.md), [assets](ASSETS.md), [browsers](docs/browser-support.md) |
| Tests and benchmark | `npm test`, `npm run check:browser`, `npm run bench:sim` |
| Complete-loop capture | `oneshot/gameplay-loop.webm` |
| Debug captures | `oneshot/debug-navigation.jpg`, `oneshot/debug-fog.jpg` |

## Architecture

- **TypeScript, strict.** One language for simulation, tools and tests.
- **Simulation in a Web Worker.** It owns the truth and sends each player only what they may see. The camera stays smooth if a tick runs long.
- **Three.js on WebGL 2.** A thin instanced renderer suits many small units better than a full engine.
- **React for menus and HUD only.** It never holds per-frame state.
- **Vite and Vitest.** The build is static and works from any folder.

The main modules are `simulation-core`, `faction-data`, `world`, `navigation`, `ai`, `host`, `network-protocol`, `renderer`, `input-camera`, `ui`, `audio`, `persistence` and `app-shell`. [docs/architecture.md](docs/architecture.md) explains each one and the rules between them.

## Verification

All of this ran on an Apple M1 with macOS and headless Chrome 159, after deleting `node_modules` and `dist`.

| Command | Result |
| --- | --- |
| `npm ci` | 152 packages, 0 vulnerabilities |
| `npm test` | **69 passed, 0 failed**, 12 files, 11.5 s |
| `npm run lint` | Clean |
| `npm run build` | Clean. 1,176 kB of client script (340 kB gzip), 104 kB worker, 24 kB CSS, 1.4 MB in total |
| `npm run map:check` | Every fairness metric within 3%; the largest difference is 0.67% |
| `npm run check:browser` | **86 passed, 0 failed**, 188 s, served from `/games/shardfront/` |
| `npm run bench:sim` | 220 units: 0.17 ms median tick, 2.04 ms p99. 400 units: 0.69 and 3.57 ms |

**Browser benchmark**, 1920 × 1080, capped at 60 Hz:

| Units | Preset | Median FPS | 1% low | Peak draw calls | Peak triangles |
| --: | --- | --: | --: | --: | --: |
| 220 | Medium | 59.9 | 59.5 | 130 | 0.99 M |
| 220 | High | 59.9 | 59.5 | 144 | 1.28 M |
| 220 | Low | 59.9 | 59.5 | 115 | 0.59 M |
| 400 | Medium | 59.9 | 59.5 | 130 | 1.32 M |

These figures need a free GPU. Another program on the same computer was rendering in bursts, and runs that overlapped with it fell as low as 20 FPS median and 12 FPS 1% low with an identical build. The benchmark now waits for an idle GPU and records whether it got one; all four rows above did.

**AI against AI**, `npm run balance`:

| Series | Result |
| --- | --- |
| 24 games, Hard against Normal | Hard won 19 |
| 12 mixed games, Normal against Normal | Chorus won 7, Helix 5 |
| 8 games, Normal against Easy | Normal won 8, in about 8 minutes each |

Match length was 10 to 24 minutes in the first two series, with medians of 12 and 13.

**Earlier failures worth knowing.** Two late full runs failed one gameplay check each. In one, a menu click timed out while the computer was busy. In the other, the script won before its research finished. I raised the timeout and made the script wait for the upgrade. Everything has passed since, but these checks depend on timing.

**Not verified:**

- Play by a person: difficulty, pacing and feel are judged from automated runs only.
- Sound. It plays without errors, but nobody has listened to it.
- A visible browser window, a physical mouse, real tab switching and fullscreen. Hiding the tab was simulated.
- Edge, Firefox, Safari, Windows and Linux.
- Performance on any other graphics hardware, or above 60 FPS.
- A Chorus skirmish won through the interface, or a win over Normal or Hard that way.
- Dragging to set the direction of a Sentry Arc.

## Assumptions and deviations

- **WebGL 2 only.** The brief allows a WebGPU path once it passes parity tests. I kept one path and made it solid.
- **No model, texture or audio files.** Everything is generated in code, so there is no glTF, KTX2 or Opus pipeline.
- **Path queries run in the simulation worker.** A second worker would make results depend on timing.
- **One package with enforced module boundaries,** not a monorepo.
- **Extra stalemate breaker.** The brief's rules alone let two mined-out players stand off forever. After 18 minutes both sides also receive a trickle of ore, and the AI commits its army.
- **Medium is the default preset.** The game steps down one level if it runs below 45 FPS for six seconds, unless the player chose the preset.
- **Easy has a ceiling on army size.** Without one, its first wave was too large for a new player.
- **WASD pans only while nothing is selected** by default, because the same keys give orders. Arrow keys always pan, and a setting changes this.
- **Alt + digit also assigns control groups,** because some browsers keep Ctrl + digit.
- **Supply stops at 120.** The brief sets no figure.

## Known issues and limitations

- **Sound has never been heard by a person.** Levels and character may need work.
- **Balance is only tested by AI play.** Human players may find dominant strategies.
- **Only headless Chrome on Apple silicon is checked.** Other browsers and weaker GPUs may differ.
- Large armies stand very close together, so single units can be hard to pick out.
- The match start corner is random, but the map is the only one.
- Replays from another protocol version are refused, not converted. The newest 20 are kept.
- The client script is one 1.2 MB file (340 kB compressed) and is not split.
- There is no offline install and no online play.

## Self-assessment

- **Playability: 7/10.** The whole loop works with both factions and three AI levels, but no person has tested its difficulty or feel.
- **Visual polish: 7/10.** Models, terrain, fog and effects share one style and run smoothly, though generated models have less character than hand-made art and dense armies blur together.
- **Brief fidelity: 8/10.** Nearly every requirement is present and checked, with WebGPU, the asset pipeline and hierarchical pathfinding left out.
