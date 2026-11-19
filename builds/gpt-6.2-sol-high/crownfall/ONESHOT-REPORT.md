# Crownfall One-Shot Report

## Summary

Crownfall is a playable solo 3v3 MOBA on a procedural floating island called The Broken Diadem. Draft any of six heroes, choose two talents, and use lane pressure, neutral objectives, gear, and abilities to win the siege. The browser build includes Field Tutorial, Practice, results, and local match history.

## Brief coverage

| System or acceptance criterion | Status | Scope |
| --- | --- | --- |
| Launch, draft, play, finish, and repeat | Done | Local 3v3 with unique allied heroes, talent selection, results, history, and restart. |
| Tutorial and Practice | Partial | Tutorial adds guided prompts to a regular match. The field manual pauses the match and offers three speeds. |
| Six clients, matchmaking, authoritative rooms, reconnect | Not started | Five bots fill the other slots in the local simulation. |
| Six heroes, passives, Q/W/E/R, build choices | Partial | All 24 skills run with cooldowns, targeting and cast feedback. Several hero effects are simplified. |
| Combat, level progression, recall, economy, and shop | Partial | Last-hit gold, shared XP, levels 1–12, damage, shields, death, respawn, recall, eight items, and fountain transactions. |
| Fog, brush, wards | Partial | Sight filters hostile actors for local rendering and targeting. Brush hides enemies and wards grant vision. |
| Waves, siege units, tower priority, ramp, backdoor | Done | Lane waves have Guard, Bolt, and Siege units. Towers prefer the army and retaliate against heroes who attack protected allies. |
| Seal, Vanguards, Core Towers, Crown Engine, single victory | Done | Gate checks, Vanguard waves, one-time Seal recovery, and match freeze on victory. |
| Jungle, Twin Catalysts, Aether Colossus | Partial | Four camps, spawn timers, leashing and resets, movement and siege Catalyst buffs, and Colossus minion empowerment. |
| Bot roles and strategy | Partial | Bots defend, buy, trade, recall, clear waves and siege. Neutral targeting is opportunistic. |
| Camera and input | Partial | Follow and free camera, zoom, minimap navigation, quick cast, hold preview, click targeting, and keyboard rank. |
| HUD, scoreboard, and post-match analysis | Partial | Team score, clock, wave and objective status, health and shields, minimap, item slots, scoreboard, results with gear and timeline. |
| Persistent progression and cosmetics | Partial | Match history stores the last ten results locally. |
| Original graphics and audio | Partial | Procedural scenery, many actor silhouettes, basic locomotion, combat effects, and generated sound cues. |
| Network lab, reconnect, replay, and load budget | Not started | No network mode or replay tooling. |
| Performance, scaling, accessibility, and browser coverage | Partial | Desktop Edge smoke test. No frame-time benchmark, remapping, effects tiers, or formal scaling/accessibility matrix. |
| Original assets | Done | Original procedural and authored assets documented in ASSETS.md. |

## Architecture

- Strict TypeScript and Vite ship a static build. Three.js uses WebGL 2 with a DOM UI and canvas combat overlays.
- `src/content.ts` defines heroes, abilities, items, talents, lanes, brush, and terrain blockers.
- `src/sim.ts` owns 30 Hz state, commands, movement, combat, economy, visibility, AI, and victory. Tests import it directly without rendering.
- `src/world.ts`, `src/models.ts`, `src/render.ts`, and `src/minimap.ts` handle geometry, actors, smoothing, camera, aiming, effects, and presentation. Static scenery uses instancing.
- `src/main.ts`, `src/ui.ts`, and `src/audio.ts` handle input, overlays, sampled HUD updates, local history, and generated sound.

## Verification

- Removed the workspace’s `node_modules` and `dist` directories, then ran `npm ci --no-audit --no-fund` with Node.js 22.12.0 and npm 11.4.2. The clean install added 75 packages.
- `npm test` passed 15 tests with zero failures. The suite exercises all 24 skill actions, combat timing, rewards, shop transactions, ward visibility, towers, objective buffs, siege gates, and a complete 3v3 simulation.
- `npm run build` passed TypeScript and Vite. The output includes `dist/index.html`, 18.14 kB of CSS and 592.08 kB of JavaScript before gzip. Vite reported its 500 kB chunk-size warning.
- `npm run verify:browser` passed using headless Edge with WebGL 2. It served the production build at `/play/gpt-6.2-sol-high/crownfall/`, entered Field Tutorial, changed hero selection, bought and undid gear, ranked Q, placed a ward, opened scoreboard and map, moved into lane and used an aimed cast. The run verified results, history, and the next draft at 4× match speed with accelerated frame timestamps. Screenshots came from actual gameplay and results at 1600×900 and 1280×720, respectively.
- A manual full match, full video recording, target-hardware frame rates, Chrome/Firefox compatibility, and formal UI scaling checks were not verified.

## Assumptions and deviations

- The playable slice is solo with five bots. Players and bots use the same local rules.
- Economy, map scale, movement, and objective timings are compressed for an arcade session. The tested headless Suri match took about three minutes with all slots bot-controlled and about eight minutes with the player idle.
- Core Towers open after the first Seal falls. The Engine also requires both Core Towers. Siege structures take basic attacks and are outside spell hit shapes.
- Tutorial guidance runs inside a regular match. Terrain, models, effects, and sound are generated locally.

## Known issues and limitations

1. Play is local-only. Online rooms, matchmaking, reconnect, and network performance are absent.
2. Bots use lane and proximity heuristics. They sometimes stack, overcommit, or choose a siege over a neutral objective.
3. Hero effects, item variety, fog presentation, sound, and accessibility are reduced in scope. Examples include Vey’s mirror flare, eight items, and actor hiding without a terrain fog mask.

## Self-assessment

- **Playability 8/10.** The full local siege supports repeat play, with lane-focused bots that sometimes make odd rotations.
- **Visual polish 7/10.** The island and readable HUD have a coherent identity, with simple rigs and short animation loops.
- **Brief fidelity 6/10.** The local slice delivers the lane, objective, progression, and siege loop with condensed content and rules.
