# Ashfall Covenant

Ashfall Covenant is an original isometric action RPG set on the ash-covered Varrow frontier. Swear an oath at Ember Refuge, fight through the Soot March and Hollow Archive, and stop the star beneath Orison. Start as a shield-bearing Cinder Vow or a mobile Veil Ranger.

## Run locally

Use Node 22.12 or later and npm.

```sh
npm ci
npm run dev
npm test
npm run build
```

Open the Vite URL on port 5710. To host the production build, serve the contents of `dist/` as static files from any directory or URL prefix. No account, credentials, backend, or external game requests are required once loaded. The renderer requires WebGL 2 and a desktop keyboard and mouse.

## Controls

| Input | Action |
| --- | --- |
| Left click or hold | Move toward ground, attack a foe, or approach and use a landmark |
| Right click | Brand Arc or Splinter Volley |
| Shift + left click | Basic attack in place |
| Q / W / E / R | Assigned skills |
| Space | Evade toward the cursor |
| 1 / 2 / 3 / 4 | Mend / Focus / Refresh / Fortify potion |
| F | Interact or loot nearby |
| Alt | Toggle extended ground loot labels |
| T | Channel to town, return to the expedition, or travel to Ashway |
| I / K / C / J | Satchel / skills / character / journal |
| M or Tab | Region chart |
| Mouse wheel | Zoom |
| Escape | Pause or close |

## Expedition

1. Click Keeper Vey and accept the covenant. Follow the road to the gate.
2. Break enemy packs with basics and Focus skills. Ground shapes show where danger will land. Step out before the attack resolves.
3. Attune the Ashway Shrine and defeat the Toll-Keeper, then descend into Hollow Archive.
4. Free Solen, raise the counterweight, and defeat the elite guardian. Use T outside combat to visit Solen’s forge and resupply. Press T again to return.
5. Defeat the Orison Engine. Destroy its Star Conduits when the ward comes up, then finish the Engine and collect the drops before taking the refuge portal.
6. Start a stronger Veteran seed from Escape. The Hunt Gate in Ember Refuge gives repeat access to the Engine.

Each class has six active skills, a distinct basic attack, and a different approach to melee or ranged combat. Spend a point to learn an ability, then assign it in the skills panel. Compare and equip randomized gear from the satchel. At the refuge you can stash gear, and Solen can salvage or temper it after the rescue.

The game keeps one character in IndexedDB and resumes at Ember Refuge with expedition progress, equipment, inventory, and skills. The default seed is 4172. Enter any 32-bit unsigned seed at creation to vary the expedition.

## Verification and reference

`npm test` runs renderer-independent rules and seeded expedition tests. After building, run `node scripts/verify.mjs` for production browser smoke coverage. Run `node scripts/verify.mjs --campaign` for a browser-driven expedition capture. Install the Playwright Chromium headless shell locally first.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path (Get-Location) '.browser'
npx playwright install chromium --only-shell
```

See [Architecture and content](ARCHITECTURE.md), [Asset manifest](ASSETS.md), and [delivery report](ONESHOT-REPORT.md).

