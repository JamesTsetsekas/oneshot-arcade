# Map schema

A map is a `MapDef` (`src/world/glassRavine.ts`). `npm run data:export` writes the same data to [map-glass-ravine.json](map-glass-ravine.json). The game builds the map in code and does not load that file.

| Field | Type | Meaning |
| --- | --- | --- |
| `schema` | 1 | Export format version |
| `name`, `size`, `cell` | string, 160, 1 | Square grid, one metre per cell |
| `flags` | 160 strings of 160 characters | Surface per cell, `flags[z][x]` |
| `level` | 160 strings of 160 characters | Elevation in half levels, `-` below zero; one level is 3.2 m. In the source this is a `Float32Array` |
| `starts` | `{x, z}[2]` | Headquarters positions |
| `bases` | `{x, z, name, side, role}[]` | `role` is main, natural, side or center; `side` is 0, 1, or −1 for neutral |
| `entities` | `{kind, x, z, amount}[]` | `kind` is ore, vent, pylon, pod or barrier |

| Character | Surface | Ground units | Hover | Build | Blocks sight |
| --- | --- | --- | --- | --- | --- |
| `.` | Open | yes | yes | yes | no |
| `#` | Cliff, rock, rim | no | yes | no | when higher than the viewer |
| `~` | Chasm | no | yes | no | no |
| `b` | Brush | yes | yes | no | yes, for viewers outside it |
| `=` | Bridge | yes | yes | no | no |
| `/` | Ramp | yes | yes | no | no |
| `x` | Open, no building | yes | yes | no | no |

In the source these are bits in a `Uint8Array`: blocked 1, chasm 2, brush 4, bridge 8, ramp 16, no-build 32.

## Validation

`npm run map:check` prints the map and fails if any metric differs by more than 3% between the two sides: rush distance, natural, side and center distance, ore and flux near the start and natural, sight from both, and both choke widths. The same check runs in `npm test`. The largest difference is 0.67%, for the distance to the center.
