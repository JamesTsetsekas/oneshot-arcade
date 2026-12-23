# Farestorm

An arcade taxi game for the browser. You drive a storm cab through Galeport, a steep harbour city. Pick up a passenger, beat their patience, and every fare you deliver buys more time on the clock.

![Gameplay](oneshot/screenshot.png)

## Run it

Needs Node 22.12 or newer.

```sh
npm ci
npm run dev      # http://localhost:5970
npm test         # simulation and rules, headless
npm run build    # static site in dist/, works from any sub-path
npm run preview  # serves dist/ on http://localhost:5971
```

Use desktop Chrome or Edge with WebGL 2.

## Controls

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Accelerate, brake or reverse | W, S (or up, down) | RT, LT |
| Steer | A, D (or left, right) | Left stick |
| Handbrake and drift | Space | A |
| Tailwind boost | Shift | B |
| Look | Drag the mouse | Right stick |
| Glance left, glance right, look back | Z, C, X | Y looks back |
| Horn | E or H | X |
| Reset the taxi (hold) | R | Back |
| Map, camera, pause | M, V, Esc | D-pad down, D-pad up, Start |

Keyboard controls can be changed in Settings.

**Moves**

- **Surge Start:** from a stop, release the brake and press the throttle at once.
- **Snap Drift:** above 35 km/h, steer hard and tap the handbrake.
- **Grip Turn:** mid-drift, tap the brake and then the throttle.
- **Tailwind:** hold boost once the meter passes the notch.

## What's in it

- One city of about 1.4 by 1 km: six districts, 32 destinations, 19 shortcuts and an elevated highway
- Arcade Shift, Quick Shift, six Time Trials with ghosts, and a ten-lesson Skill School
- Three taxis that handle differently, and five paint schemes
- 24 passengers with their own tastes and lines
- Local records, settings and ghosts, stored only on your device; works offline after the first visit

## Code map

| Folder | Holds |
| --- | --- |
| `src/world` | City layout, geometry, destinations, shortcuts, routing |
| `src/vehicle`, `src/traffic`, `src/sim` | Taxi handling, traffic and crowds, fixed 60 Hz simulation, autopilot |
| `src/fares`, `src/score`, `src/session` | Passengers, scoring rules, modes, game loop, replays |
| `src/render`, `src/audio`, `src/ui` | Babylon.js view, synthesised sound, HUD and menus |
| `tests` | Test suite run by `npm test` |
| `tools` | Handling telemetry, balance runs, browser checks (`e2e.mjs`), frame-rate benchmark (`bench.mjs`), captures |

The tuning tables are `src/vehicle/taxis.ts` (taxis) and `src/score/rules.ts` (fares, grades, Pulse, ranks). Asset sources are in `ASSETS.md`. Build status and known gaps are in `ONESHOT-REPORT.md`.
