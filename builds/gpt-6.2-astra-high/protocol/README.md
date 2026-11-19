# Last Protocol

A first-person 5v5 Cipher Breach practice match at Aperture Annex. Four teammates join you against five bots. Attackers win by eliminating the defenders or arming a Cipher at Flux Chamber (A) or Culture Lab (B) and holding until discharge. Defenders can run out the clock, eliminate attackers before arming, or disarm the device.

## Run locally

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
npm test
npm run build
```

Open the development URL on port 5630. Serve dist at any static host path for production. The game requires WebGL 2, a keyboard and mouse. Click Enter Operation, purchase equipment and select Deploy Squad to capture the mouse.

## Match format

First to three wins, with a side swap after round two. Requisition waits for deployment. Operators receive a Relay M4 and Vela P5. Upgrade to a Fulcrum H6, buy armor or a pulse scan, or purchase a defender kit. Wins, losses, eliminations and successful objective actions award credits. Surviving players retain purchases until halftime.

The action clock is 105 seconds. Hold E inside a vault for 3.2 seconds to arm. The Cipher discharges in 35 seconds. Disarming takes eight seconds, or five with the kit. Releasing E cancels progress. A dropped Cipher transfers to a nearby attacker. Death switches the camera to a living teammate.

## Controls

| Input | Action |
| --- | --- |
| WASD, mouse | Move and aim |
| Left / right mouse | Fire / focus |
| Shift / Ctrl / Space | Walk / crouch / jump |
| R / F | Reload / inspect |
| 1 / 2 / Q | Primary / sidearm / quick switch |
| 4 | Activate purchased pulse scan |
| Hold E | Arm or disarm in range |
| M / hold Tab | Tactical map / roster |
| Space while spectating | Cycle living teammates |
| Esc | Pause, change sensitivity or toggle audio |

## Browser verification

On PowerShell, set `$env:PLAYWRIGHT_BROWSERS_PATH = (Join-Path (Get-Location) '.browser')`, run `npx playwright install chromium --only-shell`, then `npm run verify` after building. The check serves production under a nested URL, captures gameplay, and closes its own browser and server.

See ONESHOT-REPORT.md for coverage and ASSETS.md for credits.
