# Crownfall

Crownfall is a 3v3 lane-and-objective arena game for desktop browsers. Two teams push minion waves down two lanes, fight over a river and a jungle, and try to break the enemy Crown Engine. You play one hero; bots fill the other five seats. It runs entirely in the browser with no server or account.

## Run it

Needs Node 22.12 or newer.

```sh
npm ci
npm run dev       # http://localhost:5940
npm run build     # static site in dist/, works from any sub-path
npm run preview   # serves dist/ on http://localhost:5941
npm test
```

Serve `dist/` over HTTP. Opening `index.html` straight from disk will not work, because browsers block module workers on `file://`.

Play in desktop Chrome or Edge with WebGL 2 and a mouse, at 1280×720 or larger. If WebGL 2 or Web Workers are missing, the game says so instead of starting.

## Controls

Every key can be changed in Settings → Controls. Each ability can be set to quick cast, indicator (aim while held, cast on release) or normal (confirm with a click).

| Input | Action |
| --- | --- |
| Right-click | Move, or attack what is under the cursor |
| Q W E R | Abilities. Ctrl + key spends a skill point |
| D F | Your two talents |
| 1–6 | Use an item (4 places a ward if that slot has nothing to use) |
| T | Place a ward |
| A, S, H | Attack-move, stop, hold position |
| B | Recall |
| P | Shop (buying needs your fountain) |
| G or Alt + click | Ping wheel |
| Enter | Team chat. "help", "retreat", "colossus" and "defend" also ping your bots |
| Tab, C, M | Scoreboard, detailed stats, large map |
| Space, F1, Y | Follow your hero, centre on them, lock or unlock the camera |
| Arrows, Shift + WASD, screen edge, middle-drag | Pan the camera |
| Mouse wheel | Zoom |
| Hold Alt | Show ranges |
| Esc | Pause menu |

## What is in the slice

- **Modes:** an 11-step tutorial, Unranked 3v3 with bots at three skill levels, and Practice with gold, level, cooldown, dummy, objective, speed and overlay tools.
- **Six heroes**, each with a passive and four abilities, plus six talents of which you pick two.
- **32 items** with recipes, unique effects, two suggested builds per hero, undo and sell-back.
- **One map**, the Broken Diadem: two lanes, river, jungle camps, brush, fog of war and wards.
- **Objectives:** the Gale and Stone Catalysts from 3:30, and the Aether Colossus from 9:00.
- **Structures:** outer, inner and guard towers, then the lane Seal, both Core Towers and the Crown Engine, in that order.
- **After the match:** score table, gold graph, timeline, skill order, saved history and cosmetic hero mastery.
- **Options:** three quality levels, 100/125/150% interface size, colour-blind enemy colour, screen shake, captions, separate volumes.

Online play is not included. See `ONESHOT-REPORT.md` for what was left out.

## Developer tools

| Command | What it does |
| --- | --- |
| `npm run headless-match -- 4 steady 1` | Plays bot matches without a browser |
| `npm run fairness -- 24 steady 1 4` | Plays each draft from both sides; prints side, length and hero win rates |
| `npm run bench` | Tick time and snapshot size over one match |
| `npm run map` | Prints the walkable map and route lengths |

`docs/BOTS.md` explains how the bots decide.
