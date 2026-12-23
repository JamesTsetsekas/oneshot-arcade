# Protocol, version 3

Source of truth: `src/network-protocol/*.ts` and `src/host/match.ts`. `PROTOCOL_VERSION` is stored in replays, and a replay from another version is refused with a message.

## Commands, client to host

```ts
{ k: CommandKind, ids: number[], x?, z?, t?, q?, a?, f?, n? }
```

| Field | Meaning | Limits |
| --- | --- | --- |
| `k` | Command kind | One of the list below |
| `ids` | Acting entities | Positive integers, at most 240, duplicates removed; required except for `concede` |
| `x`, `z` | Ground point | Finite, clamped to the map, rounded to 1/64 |
| `t` | Target entity | Non-negative integer |
| `q` | Append to the queue | Boolean |
| `a` | Entity, technology or ability id | At most 24 characters |
| `f` | Facing of a placed structure, radians | Finite, rounded to 1/256 |
| `n` | Queue index | 0 to 16 |

| Kind | Needs | Does |
| --- | --- | --- |
| `move`, `fmove`, `amove`, `patrol` | point | Move, move without engaging, attack-move, patrol |
| `attack`, `guard`, `gather`, `repair` | target | |
| `stop`, `hold`, `return` | | `return` brings cargo home |
| `build` | point, `a`, `f` | Place a structure |
| `cancelBuild`, `cancelTrain` | `n` for the latter | Cancel with refund |
| `cast` | `a`, and a point or target when the ability asks for one | |
| `train` | `a` | Queue a unit or research |
| `rally` | point, optional target | |
| `concede` | | Ends the match |

The host stamps `p` (player) and `seq`. Clients cannot set them. It drops malformed commands, more than 40 commands per player per tick, and any command about entities the player does not own or cannot perceive.

## Messages

| To host | Fields |
| --- | --- |
| `start` | `config: MatchConfig` |
| `replay` | `replay: Replay` |
| `cmd` | `cmd` |
| `watch` | `ids`: entities whose order queue the client wants to draw |
| `pause`, `speed`, `seek`, `stop` | `on`, `v`, `tick` |
| `reveal`, `spawn` | Sandbox tools |

| From host | Fields |
| --- | --- |
| `snap` | See below |
| `over` | `summary`, `replay`, `desyncAt` (−1 when every hash matched) |
| `seeking` | `tick`, `to` |
| `error` | `message` |

## Snapshot

Entities, projectiles and ground zones are packed into `Float32Array`s and transferred. Field order is the wire format.

- **Entity row, 24 values:** id, type, owner, x, z, facing, aim, hp, maxHp, flags, progress, cargo, energy, target, wind, speed, cdA, cdB, amount, size, seen, shield, order, deploy
- **Projectile row, 11 values:** id, type, kind, x, z, sx, sz, tx, tz, progress, owner
- **Zone row, 9 values:** id, kind, owner, x, z, r, born, active, end
- `fog`: 80 × 80 bytes, 0 hidden, 1 explored, 2 visible; sent only when it changed
- `hud`: the player's own economy, technology, queues and bases
- `events`: sounds, hits, deaths and alerts this player may perceive
- `orders`: queued orders of watched entities

Flag bits: moving 1, windup 2, deployed 4, mode 8, silenced 16, slowed 32, gathering 64, working 128, ghost 256, complete 512, frenzy 1024, healing 2048, hurt 4096, rooted 8192, cloaked 16384, weld 32768, unit 65536, structure 131072. `ghost` marks a last-known structure.

## Replay

```ts
{ version, config: { seed, factions, scenario, human, ai, ... },
  log: [tick, Command][], hashes: number[], ticks, winner }
```

Commands from both seats are recorded, so playback runs no AI. The state hash is compared every 200 ticks, and the first mismatch is reported to the viewer as a desync.
