# Crownfall

## Summary

Three selectable champions lead a local 3v3 siege on a two-lane sky island. Players earn upgrades, ward brush, fight the Colossus and escort Vanguard waves. Destroying the Crown Engine opens results and a new draft.

## Brief coverage

| System or acceptance criterion | Status | Scope |
|---|---|---|
| Tutorial and practice | Partial | Field training includes six contextual tasks inside a live match. |
| Six-client draft through victory | Partial | One human, five bots, unique allied picks, economy, victory and requeue. |
| Roster, skills and talents | Partial | Three adapted four-skill kits and simplified passives. No skill ranks or talents. |
| Map, camera and movement | Partial | Two lanes, formations, camera follow, zoom, pan and minimap. Props are traversable. |
| Fog, brush and wards | Partial | Team sight and rechargeable wards affect targeting and minimap. No network serialization. |
| Economy and combat | Partial | Last hits, proximity XP, passive income, three upgrades, recall and respawn. No undo or bounties. |
| Neutral objectives | Partial | Colossus grants a 55-second siege buff and respawns. No Catalysts or camps. |
| Gated siege victory | Done | Outer spire unlocks Seal, breach adds Vanguards, both Core Towers must fall before engine destruction. Extra tower tiers and Seal restoration omitted. |
| Bots | Partial | Lane, attack, retreat, shop, cast, ward and siege. No strategic jungle planner. |
| Network, reconnect and latency tests | Not started | Local simulation only. |
| Results and progression | Partial | Local outcome history and victory count. No cosmetic progression. |
| UI, scaling and accessibility | Partial | HUD, scoreboard, paused menus, field guide, mute and training. No remapping or effects presets. |
| Frame-budget acceptance | Not started | No percentile hardware benchmark. |
| Original art and audio | Done | Original sprite art, portraits, icons and oscillator audio, documented in ASSETS.md. |
| Production tools, models and recording | Partial | Static build, browser captures and tests. No rigs, service build, replay lab or full match video. |

## Architecture

Native JavaScript ES modules separate the fixed 30 Hz rule simulation in sim.mjs from input, HUD and audio in main.mjs. art.mjs projects entities onto a seeded, prerendered Canvas 2D map. icons.mjs supplies original skill glyphs. The static build has no runtime dependencies. Playwright exercises the deployed client.

## Verification

- Node v22.12.0, npm 11.4.2. Ran npm install --no-audit --no-fund and npx playwright install chromium --only-shell with workspace-local browser storage.
- Removed node_modules and dist, then ran npm ci, npm test and npm run build. All 11 tests passed. The six-bot fixture ended at 205.1 simulated seconds with Ember victory and confirmed the simulation stopped. The build produced six files including dist/index.html.
- node capture.mjs loaded the build at /play/crownfall/ on port 5640. It exercised draft, movement, Q/R, scoreboard and shop, captured two 1440×900 PNGs, and checked field-training progression and pause at 1280×720. No page errors or HTTP errors were observed.
- A complete human-controlled match, target 1080p frame times, Firefox, Safari, network behavior and the full display scaling matrix were not verified.

## Assumptions and deviations

The offline slice starts at the first wave. Waves arrive every 14 seconds and all four skills are available immediately. Canvas 2D and JavaScript replace Three.js, React and strict TypeScript. Basic attacks resolve on the simulation tick and generate cosmetic tracers.

## Known issues and limitations

- Solo bot matches only.
- Three champions, three upgrades and one neutral boss cover a subset of the requested roster, items and jungle systems.
- Decorative terrain is traversable and nearby actors can overlap. Bots have limited strategic responses.

## Self-assessment

- Playability 7/10. The complete siege loop supports meaningful wave, objective and purchase choices.
- Visual polish 7/10. Custom portraits and scenery give the island a coherent identity, although crowded targets can be difficult to read.
- Brief fidelity 5/10. Lane economy, vision and siege gates are represented, with substantial omissions in networking and content breadth.
