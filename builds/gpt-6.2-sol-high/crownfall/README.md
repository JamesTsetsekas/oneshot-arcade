# Crownfall

Crownfall is a desktop browser MOBA set on **The Broken Diadem**, a two-lane floating island. Draft one of six heroes and join two Lumen Guild bots against three Cinder Court bots. Clear waves, buy gear, and use the neutral objectives to open a path to the enemy Crown Engine.

## Run locally

Use Node.js 22.12 or later and npm. In Chrome or Edge, enable graphics acceleration if WebGL 2 is unavailable.

```sh
npm ci
npm run dev
npm run build
npm test
```

The dev server uses port 5740. The production build writes to `dist/` and can be hosted at any static sub-path. To run the optional production browser smoke test and capture a gameplay screenshot, run `npm run verify:browser` after building. The smoke test uses Microsoft Edge and a temporary local HTTP server.

## Controls

| Input | Action |
| --- | --- |
| Right-click ground or enemy | Move or attack |
| A then click | Attack-move |
| S or H | Stop |
| Q, W, E, R | Quick-cast toward the cursor |
| Click an ability, then click the battlefield | Aim and cast |
| Alt + ability key | Preview while held, cast on release |
| Ctrl + Q, W, E, R or the + above an ability | Spend a skill point |
| D, F | Use the two talents you selected |
| 4, B, P | Place a ward, recall, open the outfitter |
| G or Alt + right-click | Ping |
| Space or F1, Y | Center the camera, toggle follow |
| Middle-button drag, wheel | Pan, zoom |
| Left-click or right-click minimap | Inspect a location or attack-move there |
| Tab, M, Escape | Scoreboard, expanded map, cancel or field manual |

## The slice

**Practice** starts a full local 3v3. **Field Tutorial** runs the same match with in-context prompts for equipment, ranks, movement, last hits, casting, warding, and recall. Start with a recommended item. Stay behind a wave when attacking a tower. After you take a Seal, its lane fields Vanguard minions and the two Core Towers become vulnerable. The Crown Engine opens when both Core Towers fall.

The slice includes four jungle camps, two Catalysts, the Aether Colossus, eight pieces of gear, four universal talents, results, and local match history. Rules run at a fixed 30 Hz in the browser. Everything required to play ships in the static build.

