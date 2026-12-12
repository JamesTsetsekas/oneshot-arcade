# Engineering notes

## Runtime and content schema

A static ESM entry point owns one local session. main.tsx collects input, advances a 30 Hz accumulator with a 200 ms frame cap, and refreshes React at roughly 12 Hz during play. The Babylon scene renders separately. Camera smoothing uses render time. Actor transforms sample the latest tick. Input and views share a Game instance. A future authoritative server would need a serializable intent interface, snapshot replication and reconciliation before any networking is appropriate.

- **content.ts** supplies version-one TypeScript structures. Positions are ground coordinates in meters. Zone holds Mob[], Obj[] and a reveal frontier named seen. Mob extends position with identity, family index, facing, home, life, modifiers, timers, statuses, phase and action counter. Obj holds name, type, point, optional item and used flag. The walkable strip is x from −6 through 6 and y from −6 through each authored end plus 0.3. Side props and arch decoration do not block travel.
- **Abilities** use Skill records with name, icon, color, cooldown and windup in seconds, cost, power multiplier and tooltip. Cast and resolve in game.ts implement targeting, shape, status and cancellation rules. Species tuples hold display name, base life, damage, speed, reach, warning duration, radius and recovery. TypeScript checks structure. Runtime schema compilation is deferred.
- **Combat** uses angle and distance queries, target circles, beam lanes and timed fields. Basic strikes add 12 Focus on contact. Direct hits can crit at 1.8×. Physical slam damage is scaled by 65 / (65 + armor). Other attack types use Ward capped at 75%. Guard applies a 0.4 multiplier. No regenerative life outside explicit healing, level-ups or refuge visits. Render events are short-lived objects in Game.log. They and the Web Audio callbacks can be inspected locally for encounters. No events are transmitted or recorded remotely.
- **Geometry** combines faces into static indexed meshes by zone and actor. The shader colors vertices using face orientation, sampled procedural grain, distance fog, the hero position and up to ten local lights. Shadows are transparent contact discs. view.ts projects world coordinates onto a separate effects canvas for warnings, labels and particles. Clicks use camera rays intersecting the walk plane, projected actor bounds and label rectangles.
- **UI and sound** use React panels and CSS, SVG silhouettes and maps, and Web Audio envelopes with a voice cap. Audio starts on a user gesture.

## Fixtures and balance

Seed **14213** is the deterministic Normal simulation fixture for both roles. Seed **14214** is the adjacent variation check. Seeds 0 through 99 exercise map constraints. Content uses a 32-bit linear congruential generator. Zone RNG derives from seed + 253 × zone index. Gear RNG derives from seed + 6791 × serial. The first equipment roll is a class weapon. New runs advance the seed, preserve gear and level, and reset encounter flags. Normal life values and attack timings appear in species in content.ts. Veteran applies 2.45× enemy life, 1.55× incoming damage, shorter windups, extra elites, a crossing beam pattern, +5 to drop level up to 25, and a Tempered minimum on dropped gear.

| Slot | Base stat | Relic |
| --- | --- | --- |
| Weapon | Power | Last Word |
| Crown | Armor | Unsetting Sun |
| Coat | Armor | Windless Sea |
| Gloves | Armor | Red Harvest |
| Boots | Armor | Dancing Coal |
| Amulet | Focus | Jade Choir |
| Ring | Life | Violet Eye |
| Belt | Armor | Dusk Thread |

An Item carries id, slot, name, level, tier, eight stats, optional favorite flag and temper count. Generated base stats equal ceil((0.75 + level × 0.26) × unit). Each affix uses ceil(unit × (0.45 + random × 0.6 + level × 0.055 + tier × 0.08)). Picks are uniform without replacement, excluding the base stat. Relics double the base stat.

| Affix | Unit | Meaning |
| --- | ---: | --- |
| Power | 3 | Added to attack before multipliers |
| Armor | 6 | Reduces physical slams |
| Life | 16 | Maximum health |
| Focus | 12 | Maximum Focus |
| Critical | 4 | Percentage points |
| Speed | 4 | Movement percent |
| Ward | 5 | Non-slam damage reduction percent |
| Recovery | 2 | Focus per second |

| Rarity | Unforced roll | Additional affixes |
| --- | ---: | ---: |
| Worn | 17% | 0 |
| Tempered | 60% | 1–2 |
| Inscribed | 18.5% | 3–4 |
| Relic | 4.5% | 3 |

A boss awards Inscribed or higher, with a guaranteed Relic by the third consecutive boss roll without one. Salvage yields tier index + 1 dust. Tempering takes 15 gold and 1, 2 then 3 dust for one unit of a chosen stat. Normal XP costs 60 + 20 × current level. Every level adds one skill point and each even level adds an attribute point. Level 20 is the cap.

## Local save format

IndexedDB database ashfall-covenant-v1, schema 1, object store warden. Each record contains version, JSON string, signed 32-bit rolling checksum n, and epoch milliseconds when. This detects accidental corruption. The payload is the Save structure from game.ts and includes all five zone states, item serials, map visibility, hero stats, gear, stash, progression and settings. Volatile combat queues, effects, cooldowns, temporary boosts and pointer state restart on load. Writes move the prior valid main to backup and replace main in the same transaction. Loads prefer a valid main, falling back to backup. A future version should preserve a copy, validate and migrate each prior payload in sequence, recompute the checksum and then write in a single transaction. Unknown versions currently fail validation. There is no cross-version migration or synchronization yet.

## Compatibility and measurement

| Target | Evidence |
| --- | --- |
| Headless Chromium 141, 1280×720, WebGL 2 SwiftShader | Production opening and reload tested with Playwright |
| Chrome and Edge with a physical GPU | Targeted, not measured |
| Firefox, Safari | Not tested |
| 1080p frame budget, high-density benchmark, 125–150% scale | Not verified |

For manual profiling, enter the Soot March, zoom out, draw the first two packs together, then cast W and compare the CPU and GPU tracks in the browser profiler. This is a repeatable stress scenario. There is no dedicated 45-agent benchmark scene or performance certification.

