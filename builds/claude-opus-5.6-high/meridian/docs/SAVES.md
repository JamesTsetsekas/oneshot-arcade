# Saves

Storage is IndexedDB (memory only if the browser blocks it). Slots: `auto`, `slot1`, `slot2`, `slot3`. Settings live in `localStorage` and are sanitised on load.

## Record

`{ body, sum, ... }` where `body` is the JSON of `SaveData` and `sum` is an FNV-1a checksum that detects torn writes (it is not anti-tamper).

`SaveData` version 2: `version, when, money, trust, clock, day, rain, x, z, yaw, health, outfit, inv, completed, circuitBest, ghost, owned, landmarks, tutorial, reason, playTime, mission, checkpoint`.

## Writing

1. Write the new record to `journal:<slot>`.
2. Copy the current save to `bak1`, and `bak1` to `bak2`.
3. Write `save:<slot>` and clear the journal.

On load the journal is finished if it is valid. If the main record is damaged, the newest valid backup is used and the player is told.

## Migration

`MIGRATIONS` in `src/persistence/repo.ts` lifts one version at a time. Version 1 (flat purse, list of finished missions) is kept as a fixture in `tests/persistence.test.ts`. Unknown newer versions are refused; out-of-range values are clamped.

## Tests

`tests/persistence.test.ts` interrupts a save at every single storage operation, corrupts the primary record, round-trips an export, refuses a tampered file and restores a mission checkpoint. `npm run smoke` saves, reloads the page and loads in a real browser.
