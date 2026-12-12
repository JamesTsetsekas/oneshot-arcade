# Ashfall Covenant

## Summary

This build follows a Warden from Ember Refuge to the Orison Engine across a wilderness and three crypt zones. Two classes use different resource interactions, attacks and upgrade paths to clear packs, collect equipment, rescue an Artificer and defeat two bosses. Victory unlocks Veteran, fresh expeditions and short boss hunts on the same locally saved Warden.

## Brief coverage

“Done” applies to the named slice criterion. “Partial” indicates specific cuts or missing verification against the full production target.

| System or acceptance criterion | Status | Evidence and scope |
| --- | --- | --- |
| Launch, create either class, tutorial, enter refuge | Done | Browser-local creation, cosmetic cloak choice and a skippable control guide with contextual prompts. |
| Main menu, character selection and presets | Partial | Continue and replace one Warden, with save date. No roster, body or voice editor. |
| Click combat, skills, evade, potions and interaction | Done | Target pursuit, ground movement, aim-based attacks, three steps, four stacks and contextual labels. |
| Collect, compare, equip, salvage, craft, invest and respec | Done | Backpack comparison, protected salvage, targeted tempering and spendable points. |
| Cinder Vow and Veil Ranger | Partial | Each has a basic, six actives, six passives and two exclusive oaths. Several effects are simplified. D carries the sixth active. |
| Two proven level-20 builds per class | Partial | Level cap and branching bonuses implemented. Endgame balance and four distinct builds unverified. |
| Ember Refuge services | Partial | Keeper, restorative visits, Merchant, repairs, stash, rescued smith and travel. No training dummies. |
| Seeded March, connected objectives and three crypt floors | Partial | Authored traversable strips with variable pack positions, elite types, coffers and scenery. No tile graph, optional camp or room sequence solver. |
| Activate shrine, rescue, open Archive, defeat both bosses | Done | Simulated end-to-end on both classes, including the guarded seal lever and phase transitions. |
| Ten enemies and three elite effects | Partial | Ten family records, melee and ranged behaviors, exploding mites, healing and three affixes. Some rigs and attacks are shared. |
| Toll-Keeper and Orison Engine mechanics | Partial | Summoned mites, radial attacks, beam patterns, three conduits and faster final cycle. No armor break, stagger race or enrage. |
| Telegraph, cue, dodge window, recovery on dangerous actions | Partial | Projected danger areas and warning tones use attack timers. Avoidability across all builds and overlapping packs unverified. |
| Items, affix rules, class fit, favorites, pity | Partial | Four tiers, eight stats, eight slot-based Relics, seeded class weapons and three-boss guarantee. Smaller catalog, fixed Relic bonus, one cell per item. |
| Glyphs, sockets, identification and reroll | Not started | Loot is immediately legible. Crafting instead increases a selected stat. |
| Attributes, leveling, quests, travel | Done | Four attributes, levels 1–20, main quest gates, checkpoint and channel return. |
| Summary, credits, Veteran and Target Hunt | Done | Collect loot first, then J for summary, credit line and routes. Simulation checks Veteran entry. |
| Training Cell | Not started | No training mode or reward-free sandbox. |
| Local versioned saves, corruption and interrupted writes | Partial | IndexedDB transaction and backup with checksum. Reload tested, interrupted writes not fault-injected. |
| Echo, durability, town channel, full bag and belt, bounds, destruction | Partial | Gold reclaim, blessing, repair, interruption, caps, coordinate clamping and two-step salvage. No invalid cursor or full navigation mesh. |
| Camera, lighting, meshes, VFX and audio | Partial | Babylon perspective camera, zoom, procedural assets, custom shader, projected effects and Web Audio. No skeletal pipeline, baked probes or recorded soundtrack. |
| Physics, navigation, workers | Partial | Flat-plane distances, area triggers, pursuit and local separation. No Rapier, Recast, workers, bridges or breakable props. |
| HUD, inventory, map, journal and settings | Partial | Orbs, XP, cooldowns, points, belt, objectives, reveal map and four toggles. No drag layout, hotbar rebinding or deep filters. |
| UI at multiple scales, remaps and accessibility | Partial | Viewport scaling and a damage flash toggle. No complete reduced-motion or colorblind modes, remaps or systematic scale sweep. |
| 1080p medium frame budget under 45-agent load | Not started | No representative GPU benchmark or dedicated dense test scene. |
| Asset originality | Done | Original implementation assets with locally bundled open fonts. Brief-provided names and setting retained. |
| Offline play and multiplayer preparation | Partial | No runtime remote requests. Static files needed at startup. No service worker or networking. |
| Tests, fixtures, notes, captures and content tooling | Partial | Headless logic suite, production screenshots and engineering notes. No full replay video, encounter editor or automated asset validator. |

## Architecture

Strict TypeScript and Vite bundle a static React shell and Babylon.js WebGL 2 renderer. game.ts owns the 30 Hz rules and publishes transient effects. content.ts holds typed templates, seeded generation and item rolls. geometry.ts and land.ts construct indexed vertex-colored meshes. view.ts handles shaders, camera, picking, effects and labels. ui.tsx and icons.tsx implement the panels and HUD. services.ts contains synthesis and transactional storage. The small walkable regions allow direct pursuit, distance tests and simple separation. ENGINEERING.md lists schemas, fixture seeds, tuning values, save migration strategy and browser coverage.

## Verification

Executed in the assigned project root with Node v22.12.0 and npm 11.4.2. The npm cache and Playwright browser directory were scoped to this workspace.

- During setup, `npm install --no-audit --no-fund` hit npm's edgesOut peer resolution exception. `npm install --no-audit --no-fund --legacy-peer-deps` succeeded. The project .npmrc records this resolver option. `npx playwright install chromium --only-shell` installed the local headless browser. An early build rejected the PowerShell byte-order mark in package.json. I removed it and reran the build.
- Final clean pass removed this project's node_modules and dist with PowerShell Remove-Item, then ran `npm ci` successfully, adding 105 packages.
- `npm test` ran Vitest 4.1.12. One test file passed, **15 passed, 0 failed**. Two tests drive the simulation through Normal victory with ticked movement, interaction, auto-targets and combat for each class, starting with the quest accepted. Other tests cover 100 layout seeds, item rolls, salvage, tempering, save checksums, level caps, Echo loss, gate and lever rules, conduits and Veteran hunt entry.
- `npm run build` completed strict type checking and a Vite 7.3.8 relative-base build, transforming 277 modules. dist/index.html was 0.48 kB. The main JS chunk was 1,161.05 kB minified and 306.81 kB gzip. Vite warned that a chunk exceeded 500 kB. CSS was 11.83 kB, 3.91 kB gzip.
- `npm run capture` ran check.mjs against dist under http://127.0.0.1:5810/play/gpt-6.3-astra-high/ashfall/ with Playwright Chromium and SwiftShader at 1280×720. It exited 0 with no page or console errors reported. It created Cinder Vow, entered the hub, accepted the quest, opened skills, clicked the gate, cast W, saved to title, continued, reloaded and continued back in the March. The script shut down its server and browser. oneshot/screenshot.png is an unchanged copy of the March arrival frame. Extra PNGs include the title, town, skills, combat, loot and reload.
- Browser combat beyond the opening pack, browser victory, full Veteran replay, audio quality, deliberate IndexedDB interruption, hardware frame rate, alternate engines and exact accessibility scaling were not verified. There is no end-to-end video.

## Assumptions and deviations

- Completion means the playable act, loot and replay loop works. The broader production MVP remains incomplete. The route is shorter than the brief’s 20–35 minute target and has no fixed minimum playtime.
- The brief specifies six class actives and five standard active inputs. D is the additional slot. Skill points can be invested in any active immediately. Level eight unlocks the exclusive oaths.
- The Artificer becomes available at home after rescue. The waypoint detour and crafting are optional. Gold and occasional Life doses are credited on kills. Equipping a two-handed item does not require an off-hand rule because the slice uses a single class weapon slot.
- Seed variation applies inside authored open routes. Co-op, services and remote telemetry are absent. The map tracks the furthest revealed stretch. The full map is a larger player-centered view.
- Choice of mantle changes color only. Audio is synthesized and story is conveyed in text. The fixed camera uses eased follow and zoom without orbit or authored occlusion volumes.

## Known issues and limitations

1. Route geometry is largely linear. Some props can be walked through, and overlapping actors, warning effects and labels can compete for space. Several enemies share behavior and silhouettes.
2. There is one local save slot. Loading restores the expedition and inventory but resets transient cooldowns, hazards and timed buffs. Veteran balance and long-term item variety need more playtesting.
3. Verification is strongest at the simulation level. Real browser play through both bosses and a Veteran clear, a full capture video, other browsers, assistive settings and 1080p performance were not verified.

## Self-assessment

- **Playability 8/10.** Two tested routes through the complete Normal act and short, responsive fights support repeat runs, though enemy positioning and class balance could use more testing.
- **Visual polish 7/10.** Original faceted geometry, luminous waypoints and illustrated HUD icons give the game a consistent look, while simple animation and repeated kits limit variety.
- **Brief fidelity 6/10.** Most requested loop milestones are playable, with a substantial reduction in world generation, simulation infrastructure, class depth and item volume.

