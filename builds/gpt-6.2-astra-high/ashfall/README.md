# Ashfall Covenant

A single-player isometric action RPG set on the ash-covered frontier of Varrow. Begin beside an ancient star-metal waypoint, break the Toll-Keeper's hold on the road, cross the Hollow Archive and silence the Orison Engine. A successful expedition unlocks a stronger seeded Veteran run with your equipment and talents intact.

## Run

Use Node.js 22.12 or later and npm.

```sh
npm ci
npm run dev
npm test
npm run build
```

The development server listens on 127.0.0.1:5610. Deploy the contents of `dist/` under any static directory. The build uses relative asset URLs. A desktop WebGL 2 browser, mouse and keyboard are required. Gameplay and saves work entirely on the client once the page has loaded.

## Playing

You arrive as a Cinder Vow. Click the class name above the skill bar, or open Escape → Choose Warden, to take the Veil Ranger oath. Time starts on your first gameplay input. Click an enemy once to approach and continue attacking it. Basic hits restore Focus. Red circles and amber lanes mark incoming attacks. Step outside the marked area before impact.

| Input | Action |
| --- | --- |
| Left click / hold | Move on the ground or pursue and attack an enemy |
| Shift + left click | Attack toward the pointer without pursuing |
| WASD / arrow keys | Direct movement, relative to the camera |
| Right click / Q | Brand Arc or Splinter Volley |
| E | Cinder Ring or Ghostline |
| Space | Evade in the movement direction or toward the cursor |
| 1 | Drink a healing draught |
| F | Use nearby shrine, collect a charm or enter an unlocked gate |
| Alt, held | Show all living enemy labels |
| Mouse wheel | Zoom |
| I / C | Equipment and forge |
| K | Talents and discipline details |
| M / Tab | Field map |
| J | Journal |
| Escape | Pause, controls, class selection and sound |

The skill buttons also cast directly, using automatic aim. The two Wardens use different targeting ranges. Cinder Vow stores Heat from incoming hits and releases it through skills. Veil Ranger builds Trace by moving before a basic attack and detonates marks with skills.

Each region has a restoring Ashway shrine. Once every guardian falls, collect its charm and use the northern gate. Crossing the gate collects any remaining guardian reward. Clearing the Archive releases the Artificer and opens the forge in the reliquary. A spare Tempered charm yields two dust. Two dust and 18 gold add three damage to the equipped charm. The final seal opens the victory summary and Veteran replay.

## Persistence

IndexedDB stores an explicit version-1 expedition snapshot and a checksum. Each transaction preserves the previous valid snapshot as a backup. Saves capture combat state, gear, talents, zone, class and difficulty at intervals, menu openings, transitions and tab hides. A previous valid snapshot is used when the current checksum fails. A future schema change needs an explicit migration before hydration. Clearing the site's browser data starts a fresh local character.

## Verification

`npm test` runs deterministic simulation and progression tests. For the browser smoke check, install Playwright's Chromium headless shell, build the game, then run `node tools/capture.mjs`. Add `--full` to exercise the route with browser input. The tool starts its own sub-path static server on port 5610, captures production gameplay and closes the browser and server it created. On Windows, set `PLAYWRIGHT_BROWSERS_PATH` to a workspace-local directory before installing the browser and running the capture.

See `ONESHOT-REPORT.md` for coverage, validation and limitations. Art and sound provenance are in `ASSETS.md`.

