# Crownfall — one-shot report

## Summary

Crownfall is a local 3v3 MOBA with a six-hero draft, two selectable talents, two lanes and five bots. Play from the fountain through item purchases, skill ranks, objective fights, a broken Seal and the final Crown Engine siege. Guided practice, accelerated practice, a results screen, local history and immediate requeue round out the slice.

## Brief coverage

“Done” describes the named rule or deliverable. “Partial” marks a reduction from the requested product.

| System or acceptance criterion | State | Evidence and scope |
| --- | --- | --- |
| Static sub-path launch, offline gameplay, WebGL 2 check | Done | Relative Vite build, local fonts, capability and context-loss messages. |
| Tutorial and Practice | Partial | A manual launches nine live prompts. Esc pauses, grants XP/gold or changes practice speed. The final prompt ends with the match. |
| Simultaneous draft and six connected clients | Partial | One human selects any of six unique picks and two of six talents. The other five seats run locally. |
| Match loop | Done | Draft, combat, progression, victory or defeat, summary and another match. |
| Six complete kits | Partial | All 24 spell slots and six passives function, with simplified mechanics, shared effect types, icons and cooldowns. |
| Combat model and progression | Partial | Levels 1–12, mana, cooldowns, armor, shields, slows, stun, silence, healing, passive gold, shared XP, last hits, K/D/A and respawn. No comprehensive damage taxonomy or bounties. |
| Minions and tower aggro | Partial | Two waves per side per cycle, four classes, hero aggression, tower ramp, backdoor mitigation. Simplified chase and attack timing. |
| Seal and base gating | Done | A protected Seal cannot take damage. Its fall adds Vanguards, both Core Towers must then fall, and one Engine death freezes the match. |
| Broken Diadem and navigation | Partial | Two curved roads, brush, four camps, objective pads and base exits. Direct movement, world bounds and soft contact replace navmesh navigation. |
| Fog, brush and wards | Partial | Team sight, local hidden-unit filtering, minimap filtering, two-charge ward and brush reveal. No network boundary. |
| Twin Catalysts and Aether Colossus | Partial | Spawn, leash, reset, team rewards, timed buffs, HUD timers and respawn with accelerated rules. |
| Inventory and forge | Partial | Six slots, 12 unique stat items, suggestions, fountain-only purchases, sale and conditional undo. No recipes or item actives. |
| AI decision making | Partial | Bots lane, target weakened creeps, harass, use abilities, place wards, retreat, recall, buy, sometimes pursue a Catalyst and finish games. No coordinated jungle or Colossus plan. |
| Fixed simulation and rendering | Partial | 30 Hz stepping independent of Three.js, perspective camera, terrain chunks, cached actor meshes, instanced shadows and Canvas effects. No server ECS or network interpolation. |
| Browser input and accessibility | Partial | Keyboard and clickable skills, aim previews, hold ranges, camera follow and pan, map enlargement, sound toggle and pause. No remapping, colorblind presets or chat controls. |
| Results and persistence | Partial | K/D/A, builds, damage, objectives, last hits, wards, gold and up to 24 local match records. No mastery, commendation or event timeline. |
| Art, animation and sound | Partial | Custom procedural models, SVG portraits, icons, original map, movement and attack poses, synthesized tones. No rig library, music or recorded voices. |
| Accounts, matchmaking, authoritative server and reconnect | Not started | All gameplay is in one browser process. |
| Network impairment and reconnection acceptance | Not started | No transport, latency tests, replay service or reconnect snapshots. |
| Frame, memory and server budgets | Not started | No representative hardware benchmark or load lab. |
| Originality and licenses | Done | Project artwork and synthesized audio are original. ASSETS.md lists dependencies and license copies. |
| Delivery artifacts | Partial | Client source, static build, package lock, content definitions, rules tests, guide, licenses and screenshots. No server build, replay inspector, formal map fairness report or full video recording. |

## Architecture

The browser hosts a fixed-step TypeScript match. The renderer and DOM consume state from the match, which can also run headlessly. This makes testing the complete objective chain possible with Node alone. The UI uses direct DOM updates, with the HUD refreshed roughly ten times per second and simulation effects drawn over WebGL.

| File | Responsibility |
| --- | --- |
| src/data.ts | Typed skills, hero stats, talents, gear, build orders, brush and road equations. |
| src/sim.ts | Unit state, match clock, bots, targeting, wards, projectiles, delayed zones, leveling, economy and victory. |
| src/map.ts and src/models.ts | Seeded surface painting, clustered geometry and authored mesh assemblies. |
| src/view.ts | Camera, projection, picking, sight veil, actors, overhead labels, VFX and tactical map. |
| src/main.ts and src/style.css | Draft, player commands, guide, shop, HUD, pause, practice, results and local history. |
| src/art.ts, src/sky.ts and src/audio.ts | SVG art and Web Audio cues. |
| tests/match.test.ts and capture.mjs | Node rules fixtures and a Playwright production smoke test. |

The two teams use the same base and structure distances and the same wave timing. Their lineups and local encounters differ. Movement targets pass through the bounds function. Units follow continuous lane curves with short-range separation. Bot decisions are staggered, use local visible targets and favor a safe wave before advancing under a tower. They share the shop, health, cooldown and damage rules with the player.

## Verification

On Windows, Node 22.12.0 and npm 11.4.2. Initial testing caught an incorrect post-tick timer expectation, a missing map helper import and a HUD overlap. I corrected all three. I also ran `npm install --save-exact -D vite@^6.4.1 --no-fund` to update Vite from 6.4.1 to 6.4.6 after an install warning.

For final acceptance I removed the project-local node_modules and dist directories and ran the following from the root in order.

| Command | Actual result |
| --- | --- |
| `npm ci` | Exit 0. Installed 82 packages. npm reported zero vulnerabilities. |
| `npm test` | Exit 0. 21 passed, 0 failed, 0 skipped. Includes six kit fixtures, vision and ward checks, swept geometry, resources, XP, economy, recall, respawn, tower priority, neutral rewards, structure gates and two complete six-bot simulations. |
| `npm run build` | Exit 0. TypeScript and Vite 6.4.6 built dist/index.html, relative assets and license notices. JS 562.06 kB, gzip 154.94 kB. CSS 15.65 kB, gzip 5.10 kB. Vite warned about a chunk above 500 kB. |
| `npm run capture` | Exit 0. Headless Edge 159.0.4402.55 loaded the static build at http://127.0.0.1:5840/play/gpt-6.3-astra-high/crownfall/ and reported no uncaught page errors. The runner shut down the browser and server. |

The smoke test opened the tutorial, selected the default marksman, purchased an item, moved by minimap, sent rank, ward and cast inputs, captured a lane fight and paused. It asserted separation of the HUD and minimap at 1440 × 810. I chose that run’s unedited 0:09 lane capture for oneshot/screenshot.png and retained the later targeting frame as oneshot/aim.png. The runner also entered guided practice, set 4× speed, bought a starter and issued a lane order. With no further player orders, the allied Engine fell at 3:55 in game time. The result showed level 9 and 0 / 2 / 2. The test confirmed a fresh 0:00 after Play again and one local history row.

I did not verify a human-controlled victory, every tutorial step, each browser input’s effect, audio quality, every build combination or the target FPS. Edge was the only browser tested. Chrome, Firefox and Safari remain unverified, as do 1080p and the full display scaling matrix.

## Assumptions and deviations

- I prioritized a short solo arcade match. Both lanes spawn waves every 20 seconds. The player starts with Q, W and E and the clock waits for the first order. I compressed map distances, increased movement speed and gave each lane two towers plus a Seal. Broken Seals stay down.
- Catalysts arrive at 55 seconds and the Colossus at 150 seconds. Team-wide bonuses last 120 and 95 seconds respectively. They respawn after 125 seconds. Siege empowerment applies to the whole allied wave.
- The six kits use common spell shapes. For example, Suri’s bolt arcs to a second enemy, Brannoch shields instead of building dynamic terrain, and Vey’s second skill is a shielded dash. Several passives and ultimates are reduced versions of the prompt.
- Navigation is planar. Scenery is decorative and the map edge constrains orders. A locked camera, middle-drag pan and minimap navigation avoid overlapping ability keys. Opening a menu or losing focus pauses play.
- The public slice needs only a static host. No remote service, user identity, game server or telemetry is included.

## Known issues and limitations

1. The match is strictly local. Opponent state exists in the same process. Neutral objectives are public, and some effects can be visible beyond normal unit sight.
2. Direct movement can cross scenery and structures. Bots can bunch, overextend, ignore a neutral objective or fail to respond to pressure in the other lane. Hero and item balance has had limited testing.
3. The abbreviated kits, twelve-item shop and accelerated pacing omit much of the production game’s strategic depth. Dense fights can overlap effects and labels. Full accessibility, animation, audio, networking and performance acceptance remain open.

## Self-assessment

- **Playability — 8/10.** The path from draft to a decisive result and requeue works, but bots and movement can be predictable.
- **Visual polish — 8/10.** Original portraits, team colors, ability icons and the detailed island establish a coherent look, with simpler actor animation and occasional combat clutter.
- **Brief fidelity — 6/10.** The local loop covers the major lane and objective rules while leaving out multiplayer infrastructure and reducing the scale of many systems.
