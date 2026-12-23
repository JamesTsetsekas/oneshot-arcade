# Ashfall Covenant

An original isometric action RPG that runs in the browser. You are a Warden in ash-covered Varrow: leave the refuge, cross a wilderness that changes with every seed, free the Artificer, descend a three-floor crypt, and silence the machine at the bottom. Then raise the difficulty and go again.

Single-player and fully client-side: no account, no backend, no telemetry. Saves live in your browser (IndexedDB).

![The Toll-Keeper](oneshot/screenshot.png)

## Run it

Needs Node 22.12 or newer and a desktop browser with WebGL 2.

```sh
npm ci
npm run dev      # http://localhost:5910
npm test         # 66 headless tests, about 5 seconds
npm run build    # type-checks, then writes the static site to dist/
npm run preview  # serves dist/ at http://localhost:5911
```

`dist/` uses relative URLs, so it can be served from any sub-path. It must be served over HTTP; opening `index.html` from disk will not work.

## Controls

| Input | Action |
| --- | --- |
| Left click / hold | Move, basic attack, interact |
| Right click | Core skill (spends Focus) |
| Q W E R | Other skills on the bar |
| 1 2 3 4 | Health, Focus, cleanse and tonic potions |
| Space | Evade toward the cursor (3 charges; moves you, does not make you immune) |
| Shift | Stand still while attacking |
| F | Interact or pick up |
| T | Town gate (taking damage interrupts it) |
| Alt / Ctrl | Show ground labels / compare with equipped |
| Tab, M | Automap, full map |
| I K C J | Pack, skills, character, quests |
| Wheel | Zoom |
| Esc | Close panels, pause |

Every key can be rebound in Settings. There is a left-handed preset, a mouse-button swap and an attack-without-moving toggle.

## What is in the slice

- **Two classes**, levels 1–20. The Cinder Vow is an armored battlemage who turns blocked damage into Heat. The Veil Ranger marks targets by moving, then detonates the marks. Each has a basic attack, six active skills, six passives and two exclusive capstones.
- **One act:** Ember Refuge, the Soot March (a seeded 4×4 layout from 20 authored tiles), three floors of the Hollow Archive, seven quest steps and an optional hunter event.
- **Ten normal enemies**, six elite modifiers, and two bosses: the Toll-Keeper (2 phases) and the Orison Engine (3 phases).
- **Loot:** 84 base items, 59 affixes, 8 Relics, glyphs and sockets, a 10×6 pack, stash, vendor with buyback, identify, rework, repair and salvage.
- **Replay:** Veteran difficulty, seeded expeditions, timed Target Hunts for either boss, and a Training Cell.
- **Death matters:** you leave an Echo holding a tenth of your gold and can reclaim it once.

A first run takes roughly 10–30 minutes. That is an estimate from scripted runs, not from human players.

## Developer notes

| Where | What |
| --- | --- |
| `src/sim`, `src/session` | Fixed-step simulation and game rules. No rendering or UI code. |
| `src/content` | Skills, enemies, items, affixes and story, as typed data |
| `src/world` | Seeded zone generation and its validator |
| `src/render`, `src/audio`, `src/ui` | Presentation; reads simulation state and events |
| `src/persistence` | Save format, checksum, migrations, backup |
| `tests` | Vitest suites, including two full headless playthroughs of the act |
| `tools/browser` | Headless-browser checks and the capture script |

- `?dev` exposes `window.__ashfall` for the browser checks. `?bench` runs the 45-enemy stress scene. Neither is linked from the game.
- Browser checks need a Chromium build: `CHROME_PATH=/path/to/chrome node tools/browser/play.mjs "http://localhost:5910/?dev"`.
- **Save format:** `{ v, at, sum, body }` per character (version, time, checksum, serialized character), currently version 3, stored as a primary and a backup copy. To change the format, raise the version and add a step to the migration table in `src/persistence/save.ts`; `tests/save.test.ts` covers versions 1 and 2.

See [ONESHOT-REPORT.md](ONESHOT-REPORT.md) for what was and was not verified, and [ASSETS.md](ASSETS.md) for asset sources.
