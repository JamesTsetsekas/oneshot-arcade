# Architecture and content

## Runtime

| Module | Responsibility |
| --- | --- |
| `main.tsx` | Shell and input bindings, fixed-step accumulator, IndexedDB writes, 12 Hz React updates |
| `session.ts` | 30 Hz session rules, state machines, targeting, cast scheduling, loot, equipment, quest gates, death, replay |
| `world.ts` | Seeded zone plans, landmark anchors, blockers, line queries, path search and shortening |
| `content.ts` | Typed skill and enemy catalogs, level curves, loot weights and affix pools |
| `scenery.ts`, `models.ts`, `renderer.ts` | Procedural WebGL 2 world, batched landmarks and scenery, articulated bodies, dynamic lighting, telegraphs and effects |
| `ui.tsx`, `theme.css` | Title, hero creation, chart, HUD, quest and equipment overlays, forge and settings |
| `audio.ts` | AudioContext master bus, ambient voices and short spatial combat cues |
| `persistence.ts` | Versioned IndexedDB envelope, checksum verification, backup reading and transactional replacement |

Simulation owns health, damage, target and quest truth. Browser input resolves to point or actor ID intents. Presentation consumes typed effects and interpolates the player between fixed updates. Enemy capsules are approximated by radii and queries against zone bounds and static obstacles. Combat effects use circle, lane, and fan queries that share dimensions with their visible floor warnings.

The local `ashfall:inspect` event gives browser verification read-only scene and encounter snapshots on demand. It makes no network requests. Consumers pass a callback in the event detail and receive a copy. The campaign driver uses projected world positions to perform normal mouse and keyboard actions.

## Data contracts

| Record | Shape and constraints |
| --- | --- |
| Skill | Unique ID, tags, effect and targeting type, Focus cost, cooldown, damage, range, width, windup, icon and effect color. The skill panel reads the same definition as combat. |
| Enemy | Kind, baseline health and speed, attack shape and reach, damage, windup, recovery, size, accent color, XP. |
| Zone | Bounds, start, ordered road waypoints, uniquely named landmarks, obstacle radii, seeded encounter spawns. |
| Item | Stable earned ID, name, rarity, item level, slot, and unique affix stats with rolled values. |
| Save | Version, ISO timestamp, hero data, settings. World plans regenerate from the stored seed. |

The content is TypeScript data with compile-time shape checks and deterministic test coverage. Fixtures include seeds 0, 1, 7, 192, 4172, 92771, and 4294967295. 

### Loot tuning

The standard rarity roll is uniform over `[0, 1)`. Thresholds are 0.36, 0.76, and 0.97. Veteran adds 0.095 to the roll and improves affix values. Bosses guarantee at least Inscribed and the Engine also drops a Relic. A slot’s primary stat always rolls first. Remaining stats are drawn without replacement from that slot’s pool.

| Slot | Primary stat | Additional pool |
| --- | --- | --- |
| Weapon | Strike power | Critical chance, max Focus |
| Ward | Armor | Max health, max Focus |
| Coat | Armor | Max health, movement speed |
| Boots | Movement speed | Max health, critical chance |
| Charm | Max Focus | Strike power, critical chance, armor, max health |

Worn, Tempered, Inscribed, and Relic roll up to one, two, three, and four stats respectively, bounded by the slot’s pool. Relics add one fixed effect for their slot. Affix scaling, tier naming, and Relic effect descriptions are in `content.ts`. Salvage returns one, two, or four dust for Worn, Tempered, or Inscribed gear. The forge charges 15 gold and two dust for a +3 weapon primary affix temper.

## Save and upgrade

IndexedDB database `ashfall-covenant` uses one `slots` store containing `current` and `backup`. Each entry contains the JSON payload and FNV-1a checksum. A readwrite transaction preserves a validated current entry as backup and then replaces current. Reads fall back to the previous entry on invalid version, invalid structure, or checksum failure. Continuing reconstructs the hero in Ember Refuge and keeps earned quest flags, cleared encounters, items, stash, ground drops, and settings.

The shipping format is version 1. Future format changes should keep a version-specific validator, migrate a copy in memory, and commit it atomically only after validation. Unknown versions are treated as unavailable for this build. Storage ownership is per browser origin.

## Compatibility

| Environment | Evidence |
| --- | --- |
| Windows Chromium headless, WebGL 2 via SwiftShader | Production static sub-path smoke and gameplay capture |
| Desktop Chrome / Edge with hardware WebGL 2 | Intended target. Hardware performance not benchmarked. |
| Firefox desktop | Intended WebGL 2 fallback. Unverified. |
| Safari / mobile | Unverified. Layout and controls target desktop. |

