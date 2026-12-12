# Crownfall

A desktop, offline-capable 3v3 lane battler set on the Broken Diadem. Play one of six heroes with two allies and three rival bots. Push either lane to its Seal, destroy both Core Towers and take the Crown Engine. Kills, gold and objectives help the push. Only losing the Engine ends the game.

## Run

Use Node 22.12 or newer with npm. Run these in the project root.

```sh
npm ci
npm run dev
npm test
npm run build
```

The development server uses port 5840. Stop it before running the optional browser check. Serve the contents of `dist/` on any static host, including at a nested path ending in a slash. The bundle contains its fonts and uses relative asset URLs. No backend or runtime connection to another site is needed. Use desktop Edge or Chrome with WebGL 2 enabled, a keyboard and a mouse.

`npm run capture` runs the production smoke test with Playwright Core and an installed Microsoft Edge. It temporarily serves the build on loopback port 5840, captures PNGs in `oneshot/`, plays through a practice result at accelerated speed and checks requeue and history. Build first. The server and browser are closed on completion.

## First battle

Select a hero, inspect each skill and click either talent to change it. Suri Vale is a ranged starting choice. Select **Enter battle**. The clock waits for your first order, so open the forge with P and buy a suggested starter. Right-click the upper lane on the minimap to join the two-hero push. Right-click on the ground again to reposition. Try releasing Q along a wave and E just ahead of your target. Use W to get out of tower range. Take the last hit for gold, then recall away from enemies to spend it.

Every 20 seconds both sides send Guards and Bolts to each lane. Every third wave also has Siege units. Use allied waves to soak tower fire and get full damage against buildings. Attacking a defending hero can turn the tower on you. Each lane has an outer tower, a second tower and a Seal. Breaking a Seal permanently adds Vanguards to that lane and opens both Core Towers. Both must fall before you can attack the Engine.

Purple objective markers indicate the northern Gale Catalyst, southern Forge Catalyst and central Colossus. Catalysts arrive at 0:55 and grant movement outside combat or bonus structure damage. The Colossus arrives at 2:30 and boosts allied waves and recall speed. Orange dots are smaller neutral camps. Stand in brush for concealment, or ward it to expose enemies.

Select **Tutorial** for a field manual and guided practice challenges. **Practice** also offers time scale and gold/XP grants in the pause menu. All modes run locally. Match history keeps the most recent 24 results in this browser if storage is available.

## Controls

| Input | Action |
| --- | --- |
| Right or left click | Move on ground or chase and basic-attack an enemy. Idle heroes attack in range. |
| A then click, S or H | Attack-move, cancel movement or pursuit |
| Q W E R | Hold to preview and release to cast toward cursor. Click a HUD skill then the battlefield for manual aiming. |
| Ctrl + ability or gold + | Spend a point. R requires levels 6 and 11. Use the on-screen buttons if the browser reserves a shortcut. |
| D F | Selected talents |
| 4 | Place a ward toward the cursor |
| B / P | Recall / forge. Purchases require fountain range. |
| Left / right click minimap | Look at a location / move there |
| Middle drag / wheel | Free pan / zoom |
| Y / Space / F1 | Toggle follow / hold to follow / recenter |
| Hold Alt / Tab | Ranges / scoreboard |
| M / Esc | Expand map / cancel aim, close panel or pause |
| Speaker / ? | Toggle audio / open manual |

## Scope

The simulation, hero definitions, procedural map, rendering, input, UI and synthesized audio live under `src/`. Tests in `tests/` run without a browser. See `ONESHOT-REPORT.md` for differences from the larger production brief, including simplified kits, movement and items. See `ASSETS.md` for licensing.
