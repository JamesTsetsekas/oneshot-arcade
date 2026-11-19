# Crownfall — The Broken Diadem

An offline 3v3 lane battler on a fractured sky island. Select Suri Vale, Brannoch or Ilyra Quill. Choose Field training for contextual objectives during a live match.

## Run

Use Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
npm test
npm run build
```

Development serves http://127.0.0.1:5640/. Host the contents of dist/ at any static path.

## Play

Escort minions down either lane. Destroy its outer spire and Seal, destroy both enemy Core Towers, then attack the Crown Engine. A fallen Seal adds allied Vanguards to that lane. Last hits earn gold. Nearby kills grant XP. The central Colossus grants 55 seconds of bonus damage to the team landing the final hit. Ward the reeds to reveal concealed enemies.

| Input | Action |
|---|---|
| Left or right click | Move or pursue an enemy |
| A then click | Attack-move |
| Q W E R | Cast toward cursor. W is mobility. Hover over icons for descriptions |
| 4 | Place ward within 12 units |
| B / P | Recall / open outfitter. Buy at the fountain |
| S | Stop and interrupt recall |
| Space / arrows | Follow hero / pan camera |
| Middle drag / wheel | Pan / zoom |
| Click minimap | Inspect position |
| Tab / Esc | Scoreboard / pause or close |

The field guide and menus pause the match. Results save locally when browser storage is available. Choose Draft again to replay.

## Browser capture

Set PLAYWRIGHT_BROWSERS_PATH to the absolute .browser directory inside this project, then run npx playwright install chromium --only-shell and node capture.mjs after building. The check serves the production build at /play/crownfall/ on port 5640, owns its headless browser and stops both when finished.
