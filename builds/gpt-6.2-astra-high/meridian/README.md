# Meridian Run

Ride Rowan Vey’s Vesper 250 through South Quay, a sunlit freight district in Port Meridian. The game opens on the motorcycle beside Quay Garage. Press **E** to take First Shift, follow the amber road markings to Tide Market, brake inside the marked bay and press **E** to collect the manifest. Deliver it to Breakwater the same way.

A delivery pays ¤120, plus ¤40 for finishing in under 100 seconds and ¤40 for avoiding impacts. Each signed receipt awards one Trust, up to five. Continue riding, take another dispatch or explore on foot. At the starting garage, ¤30 buys a full repair. The game saves at dispatch milestones and places you back at the garage on reload.

## Run

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
npm test
npm run build
```

Open the local URL printed by Vite (port 5660). For hosting, copy the contents of `dist/` to any static directory. Serve its `index.html` over HTTP or HTTPS. The production worker caches the game after its first successful load over HTTPS or localhost. WebGL 2 and a desktop keyboard are required.

## Controls

| Input | Action |
|---|---|
| W / S or ↑ / ↓ | Accelerate and brake, then reverse |
| A / D or ← / → | Steer |
| Space | Handbrake in a vehicle, jump on foot |
| F | Dismount at low speed, enter a nearby parked or stopped vehicle |
| E or Enter | Accept dispatch, collect or deliver when stopped in the bay |
| WASD + Shift | Move and sprint on foot |
| Drag / C | Look around / change chase distance |
| H / Q | Vehicle horn / on-foot distraction chirp |
| M / Esc | District map / pause and controls |
| R | Repair while stopped at Quay Garage |

The pause terminal includes sound, original sequenced radio, return to garage, and abandon job. In free roam you can take another delivery at any time. A witnessed vehicle incident may bring the harbor patrol. Keep moving and break sight to end the search. Remaining stopped beside an investigating patrol results in a citation.

## Implementation

`sim.mjs` defines road axes, parcel anchors, vehicle tuning, the fixed-step movement rules, job transitions, payouts and the version-one save payload. `city.ts` builds architecture, road markings, harbor infrastructure and collision footprints from a repeatable seed. `actors.ts` and `geometry.ts` construct original meshes. `main.ts` integrates traffic, pedestrians, response, input, rendering and dispatch. `map.ts` draws the same road and delivery data into the navigation displays. `audio.ts` synthesizes all sounds locally.

`node verify.mjs` serves the production build at `/play/test/meridian/` on port 5660 and launches a private headless Microsoft Edge session through Playwright. It drives the delivery with keyboard events and writes genuine gameplay captures into `oneshot/`. This check requires installed Edge. See [the report](ONESHOT-REPORT.md) for coverage and limitations.