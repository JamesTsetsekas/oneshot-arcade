# Last Protocol

A desktop, first-person Cipher Breach practice match on Aperture Annex. One human and four squadmates face five bots. The entire match runs in the browser.

![A live round at Vault A](oneshot/screenshot.png)

## Run locally

Use Node 22.12 or newer and npm. From this directory run the following commands.

```sh
npm ci
npm run dev
```

Open the local Vite URL on port 5830. Use a desktop browser with WebGL 2 and allow mouse capture. The game needs no account, backend, or third-party runtime requests.

```sh
npm test
npm run build
```

Tests run headlessly with Node's test runner and tsx. Serve the contents of `dist/` over HTTP at any directory path. Vite writes relative asset links. The source HTML needs Vite during development.

## Play

Choose **Quick** for a first-to-three match. You start with an Aster 4 purchased from a $3,800 budget. Press **B** and use **Refund last** to reverse the auto-purchase if you want another loadout. **Enter** ends the buy period immediately. You swap sides after two rounds.

**Full** starts at $800 with a sidearm and gives you 20 seconds to buy. You swap sides after eight rounds. Reach at least nine wins with a lead of two, or take the higher score after 20 rounds. A 10–10 result is a draw.

- Your team wears cyan on both sides. The amber-orange team opposes you. You get one life per round.
- On Intrusion, carry the Spike to the A or B ring, stop and hold E for 3.2 seconds. Protect it for 35 seconds. If dropped, attackers recover it by walking over it.
- On Custodian, prevent arming for 105 seconds or hold E near the armed Spike for eight seconds. A kit cuts this to five. Interrupted interactions restart.
- Eliminating the defenders wins immediately. Eliminating the attackers wins for defense only before arming.
- Surviving gear and credits carry over until the swap. Buy a Veil to temporarily obscure a lane. The radar tracks allies, and the large map shows both vaults.
- The results screen shows the round winners, your closing balances, and both rosters. Hover the round bars for the reason and exact balance. Select Play again or Main menu.

| Input | Action |
| --- | --- |
| Mouse / left button | Look / fire |
| Right button | Hold to scope with the Sable DMR |
| WASD / Shift / Ctrl / Space | Move / walk quietly / crouch / jump |
| B / Enter | Open or close supply during buy / start round |
| R / F | Reload / inspect |
| 1 / 2 / Q or wheel | Primary / sidearm / switch |
| 4 | Deploy a purchased Veil forward |
| G / V | Drop primary / hand off Spike |
| E | Hold to link or disarm, tap near a dropped primary to exchange |
| M / Tab | Hold for tactical map / scoreboard |
| Esc | Pause or return |
| Left click / hold Space after death | Cycle live teammates / advance time at 4× |

Settings save sensitivity, volume, weapon motion, crosshair choices and bot difficulty locally. Losing pointer lock pauses play. If capture is unavailable, cursor movement has a limited range. Click the game to retry.

## What is included

The slice includes five equipment profiles, armor and helmets, a kit, one utility type, original procedural art, synthesized sound, local bots and an offline result flow. See [the report](ONESHOT-REPORT.md) for departures from the production brief. Online matchmaking, persistence of match history and multiplayer are outside this slice.

## Reproduce the browser check

After building, install a local headless Chromium binary with the project's Playwright CLI. In PowerShell run

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH="$PWD\.browser"
node node_modules/playwright-core/cli.js install chromium --only-shell
node capture.mjs --match
```

The harness temporarily serves the built site at `http://127.0.0.1:5830/play/gpt-6.3-astra-high/protocol/`, controls the animation clock and sends keyboard and mouse inputs. It writes PNGs to `oneshot/` and closes its own browser and HTTP listener. Omit `--match` to end after the first-round smoke test. The optional browser install is separate from the game and unit tests.
