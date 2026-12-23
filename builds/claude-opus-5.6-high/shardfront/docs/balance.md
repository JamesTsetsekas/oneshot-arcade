# Balance data

Generated from `src/faction-data/content.ts` by `npm run data:export`. The full records are in `balance.json`. Times are seconds, distances are metres.

## Helix Directorate

| Unit | Role | Ore | Flux | Supply | Time | HP | Armor | Speed | Damage / period | Range | Bonus damage | Strong against | Weak to | Needs |
| --- | --- | --: | --: | --: | --: | --: | --: | --: | --- | --: | --- | --- | --- | --- |
| Fabricator | Worker | 50 |  | 1 | 11 | 50 |  | 5.2 | 4 / 1 | 0.4 |  | Economy | Any attacker |  |
| Kestrel | Scout | 60 |  | 1 | 13 | 70 |  | 8.6 | 5 / 0.8 | 6 | +3 worker | Scouting, chasing workers | Bulwark, Sporecaster |  |
| Bulwark | Line rifle | 80 |  | 2 | 15 | 115 | 1 | 4.3 | 10 / 0.95 | 8 | +3 light | Thornling, light units | Carapace Guard, siege |  |
| Arc Lancer | Anti-armor | 110 | 35 | 3 | 21 | 135 | 1 | 3.6 | 24 / 2 | 9.5 | +24 armored, +12 massive | Carapace Guard, Crownbeast | Thornling swarms | Signal Foundry |
| Mender Rig | Support | 75 | 40 | 2 | 20 | 95 |  | 4.6 |  |  |  | Keeping a line alive | Hush Patch, flanks | Signal Foundry |
| Mortar Crawler | Siege | 150 | 80 | 4 | 28 | 150 | 1 | 3.2 | 42 / 3.4 | 17 | +45 structure | Structures, clumped units | Anything that gets close | Siege Doctrine |
| Aegis Frame | Heavy | 260 | 140 | 6 | 40 | 420 + 220 shield | 3 | 3.3 | 17 / 0.6 | 7 |  | Sporecaster, Bulwark | Melee, flanks, Hush Patch | Lattice Doctrine |

| Structure | Role | Ore | Flux | Time | HP | Size | Supply | Makes or researches | Needs |
| --- | --- | --: | --: | --: | --: | --: | --: | --- | --- |
| Core Relay | Headquarters | 400 |  | 60 | 2600 | 7×7 | 16 | Fabricator |  |
| Grid Pylon | Supply | 80 |  | 16 | 480 | 3×3 | 10 |  |  |
| Assembly Bay | Production | 150 |  | 30 | 1250 | 5×5 |  | Kestrel, Bulwark, Arc Lancer, Mender Rig, Mortar Crawler, Aegis Frame | Core Relay |
| Flux Tap | Extractor | 60 |  | 15 | 560 | 3×3 |  |  |  |
| Signal Foundry | Technology | 150 | 60 | 32 | 1000 | 5×5 |  | Coil Tuning I, Coil Tuning II, Coil Tuning III, Layered Plating I, Layered Plating II, Layered Plating III, Siege Doctrine, Lattice Doctrine | Assembly Bay |
| Sentry Arc | Defense | 125 |  | 20 | 560 | 2×2 |  |  | Assembly Bay |

| Research | Effect | Ore | Flux | Time | Needs |
| --- | --- | --: | --: | --: | --- |
| Coil Tuning I | +8% damage for all units and Sentry Arcs. | 100 | 75 | 52 |  |
| Layered Plating I | All units take 6% less damage. | 100 | 75 | 52 |  |
| Coil Tuning II | +8% damage for all units and Sentry Arcs. | 140 | 115 | 64 | Coil Tuning I, a doctrine |
| Layered Plating II | All units take 6% less damage. | 140 | 115 | 64 | Layered Plating I, a doctrine |
| Coil Tuning III | +8% damage for all units and Sentry Arcs. | 180 | 155 | 76 | Coil Tuning II, a doctrine |
| Layered Plating III | All units take 6% less damage. | 180 | 155 | 76 | Layered Plating II, a doctrine |
| Siege Doctrine | Unlocks the Mortar Crawler and second-tier upgrades. | 100 | 75 | 38 |  |
| Lattice Doctrine | Unlocks the Aegis Frame and second-tier upgrades. | 125 | 100 | 45 |  |

## Verdant Chorus

| Unit | Role | Ore | Flux | Supply | Time | HP | Armor | Speed | Damage / period | Range | Bonus damage | Strong against | Weak to | Needs |
| --- | --- | --: | --: | --: | --: | --: | --: | --: | --- | --: | --- | --- | --- | --- |
| Tender | Worker | 50 |  | 1 | 11 | 45 |  | 5.4 | 4 / 1 | 0.4 |  | Economy, relocation | Any attacker |  |
| Glimmerwing | Scout | 60 |  | 1 | 14 | 45 |  | 7.8 |  |  |  | Scouting, detection | Needle Pod, any ranged unit |  |
| Thornling | Melee screen | 45 |  | 1 | 9 | 72 |  | 6.3 | 10 / 0.75 | 0.5 |  | Arc Lancer, siege, workers | Bulwark, Sentry Arc |  |
| Sporecaster | Skirmisher | 85 | 10 | 2 | 16 | 100 |  | 4.9 | 14 / 1.2 | 8.5 |  | Bulwark, slow armor | Aegis Frame, siege |  |
| Carapace Guard | Tank | 120 | 25 | 3 | 22 | 260 | 2 | 4.1 | 18 / 1.2 | 0.7 | +4 light | Bulwark, Sentry Arc | Arc Lancer, siege | Memory Bloom |
| Bloom Sage | Support | 90 | 60 | 2 | 24 | 85 |  | 4.4 | 6 / 1.3 | 7 |  | Mender Rig, Aegis Frame | Kestrel, flanks | Memory Bloom |
| Rift Stag | Artillery | 160 | 85 | 4 | 29 | 150 |  | 4.4 | 40 / 3 | 14 | +28 structure | Sentry Arc, braced lines | Kestrel, anything close | Rite of the Rift |
| Crownbeast | Assault | 280 | 150 | 6 | 42 | 560 | 2 | 4.2 | 38 / 1.3 | 1 | +14 structure | Aegis Frame, structures | Arc Lancer | Rite of the Crown |

| Structure | Role | Ore | Flux | Time | HP | Size | Supply | Makes or researches | Needs |
| --- | --- | --: | --: | --: | --: | --: | --: | --- | --- |
| Heartgrove | Headquarters | 400 |  | 62 | 2400 | 7×7 | 16 | Tender |  |
| Root Node | Supply | 75 |  | 18 | 440 | 3×3 | 10 |  |  |
| Brood Hollow | Production | 150 |  | 32 | 1150 | 5×5 |  | Glimmerwing, Thornling, Sporecaster, Carapace Guard, Bloom Sage, Rift Stag, Crownbeast | Heartgrove |
| Flux Root | Extractor | 60 |  | 17 | 520 | 3×3 |  |  |  |
| Memory Bloom | Technology | 150 | 60 | 34 | 920 | 5×5 |  | Venom Memory I, Venom Memory II, Venom Memory III, Bark Memory I, Bark Memory II, Bark Memory III, Rite of the Rift, Rite of the Crown | Brood Hollow |
| Needle Pod | Defense | 110 |  | 20 | 500 | 2×2 |  |  | Brood Hollow |

| Research | Effect | Ore | Flux | Time | Needs |
| --- | --- | --: | --: | --: | --- |
| Venom Memory I | +8% damage for all units and Needle Pods. | 100 | 75 | 52 |  |
| Bark Memory I | All units take 6% less damage. | 100 | 75 | 52 |  |
| Venom Memory II | +8% damage for all units and Needle Pods. | 140 | 115 | 64 | Venom Memory I, a doctrine |
| Bark Memory II | All units take 6% less damage. | 140 | 115 | 64 | Bark Memory I, a doctrine |
| Venom Memory III | +8% damage for all units and Needle Pods. | 180 | 155 | 76 | Venom Memory II, a doctrine |
| Bark Memory III | All units take 6% less damage. | 180 | 155 | 76 | Bark Memory II, a doctrine |
| Rite of the Rift | Unlocks the Rift Stag and second-tier upgrades. | 100 | 75 | 38 |  |
| Rite of the Crown | Unlocks the Crownbeast and second-tier upgrades. | 125 | 100 | 45 |  |
