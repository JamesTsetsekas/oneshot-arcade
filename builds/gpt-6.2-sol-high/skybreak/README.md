# Skybreak

An offline third-person battle royale. Drop from the Highwake skiff, scavenge a loadout, and outlast 23 rival pilots and the Riftstorm.

## Run

Node.js 22.12 or newer and desktop WebGL 2 are required.

```sh
npm ci
npm run dev
npm run build
npm test
```

Vite serves locally on port 5750. Serve the production `dist/` directory over HTTP at any base path. The URL parameter `?seed=42` selects a repeatable seed.

## Play

In **Quick Drop**, choose a landing site using the chart, then steer into a settlement and open a resonance cache. The dashed chart ring marks the next safe area. **Practice Range** starts you with gear, spare weapons, and resetting targets. Slot 3 has a Med Injector for the starting health deficit.

| Key | Action |
| --- | --- |
| WASD, mouse | Move, aim |
| Left mouse, right mouse | Fire or use supply, aim down sights |
| Shift, Ctrl | Sprint, crouch or slide |
| Space, Z | Eject or jump or ride an updraft, toggle wing-sail |
| E, R, F | Salvage, reload, melee |
| 1–5 or mouse wheel, Q | Equip, drop equipped item |
| Tab | Pack with equip and drop controls |
| M, click chart | Tactical chart and waypoint |
| Middle mouse, X | Ping point under reticle, swap camera shoulder |
| Escape | Pause or close a panel |
| Arrow keys, J | Keyboard aim and fire fallback |

Click the game view to capture the pointer. Right-button drag also aims. Settings include effects volume, mouse sensitivity, and render quality.

The slice includes six settlements, eight landmarks, nine weapons, five rarity tiers, a five-slot pack, a prototype capsule, six field phases, results, and immediate requeue. All game rules run locally at 30 Hz.

To regenerate Chromium evidence after building, set `PLAYWRIGHT_BROWSERS_PATH` to the local `.browsers` directory, run `npx playwright install chromium`, then run `npm run capture`.
