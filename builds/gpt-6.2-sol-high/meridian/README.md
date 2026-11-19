# Meridian Run

Meridian Run is a third-person driving sandbox set in South Quay, a harbor district in the fictional city of Port Meridian. Take Rowan Vey’s motorcycle down the seafront for your first delivery, then follow a lead about a falsified port ledger. Deliveries, garages, traffic, and Harbor Patrol share the same streets.

## Run locally

Requires Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
npm test
npm run build
```

Open http://127.0.0.1:5760 after starting development. To host the game, serve the contents of `dist/` over HTTPS at any directory URL with a trailing slash. The static build uses relative URLs. The service worker enables offline revisits when the host permits service workers.

## Controls

| Key | On foot | In a vehicle |
| --- | --- | --- |
| WASD or arrows | Move | Throttle, brake, reverse and steer |
| Mouse | Orbit. Click the view to lock the pointer or right-drag to aim and look | Free look |
| Shift / Ctrl | Sprint / crouch | |
| Space | Jump | Handbrake |
| E | Interact, mount or take a nearby ride | Exit at low speed |
| F | | Exit at low speed |
| Right / left mouse | Aim / fire stun pulse | |
| R | Recharge pulse coil | |
| H | Holster | Horn |
| X | Swap shoulder | Look back |
| C | | Cycle chase, wide and hood cameras |
| M / Esc | Map / pause | Map / pause |

## In this build

- **First Shift** teaches mounting, driving, parking, and handing off a parcel at Tide Market.
- **Lost Manifest** sends Rowan to a surveilled Foundry Row terminal. Take an alley or outrun Patrol, break contact, and bring the ledger to Dispatch.
- **Free Roam** offers rotating courier drops. Visit Dock Service for repairs and a refill or rest at Vey Dispatch to save.
- Taking a ride around witnesses can trigger a delayed report. The amber area on the map shows the last known search zone. Breaking line of sight and leaving that zone lets Alert decay.
- Story milestones save automatically. Continue starts at the last safe job checkpoint. Return to Checkpoint in the pause menu also works during an interrupted run.

## Verification

`npm test` runs the pure simulation tests. To reproduce the headless capture from `dist/`, install the capture browser in this workspace and run the capture script.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path (Get-Location).Path '.browser'
npx playwright install chromium
npm run capture
```

Use port 5760 for the capture script. It serves the production build at the arcade sub-path and shuts down when the check ends. See [the report](./ONESHOT-REPORT.md) for the tested browser and coverage.
