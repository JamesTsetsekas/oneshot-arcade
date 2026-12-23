# Vehicle tuning sheet

Source of truth: `src/vehicles/specs.ts`. The model is in `src/vehicles/vehicle.ts` and is shared by the player, traffic that has left its lane, Wardens and rivals.

| Make | Model | Class | Mass kg | Power W | Peak force N | Top m/s | Brake m/s² | Grip front | Grip rear | Drive | Gears | Wheelbase m | CoM m | Suspension Hz | Damping | Toughness | Value |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Pell | Tansy | compact | 980 | 78e3 | 5200 | 35 | 9.2 | 1.08 | 1.1 | fwd | 5 | 2.34 | 0.48 | 2.0 | 0.42 | 0.9 | 1800 |
| Orrin | Marlowe | sedan | 1420 | 128e3 | 7600 | 41 | 9 | 1.08 | 1.08 | rwd | 5 | 2.8 | 0.5 | 1.75 | 0.42 | 1 | 3200 |
| Castellane | Quillon | wagon | 1560 | 138e3 | 8200 | 40 | 8.8 | 1.1 | 1.14 | awd | 6 | 2.82 | 0.54 | 1.75 | 0.44 | 1.1 | 3800 |
| Dunmore | Brigand | muscle | 1540 | 285e3 | 11800 | 52 | 9.6 | 1.14 | 1.04 | rwd | 6 | 2.78 | 0.45 | 2.1 | 0.5 | 1.1 | 7600 |
| Orrin | Pike Hauler | van | 2150 | 118e3 | 8800 | 33 | 7.8 | 0.98 | 1.04 | rwd | 5 | 3.2 | 0.72 | 1.7 | 0.46 | 1.5 | 4200 |
| Orrin | Sentinel Interceptor | police | 1650 | 235e3 | 10800 | 49 | 9.8 | 1.18 | 1.18 | rwd | 6 | 2.9 | 0.49 | 2.0 | 0.5 | 1.4 | 0 |
| Pell | Kite 250 | bike | 225 | 27e3 | 1500 | 37 | 8.6 | 1.1 | 1.12 | rwd | 5 | 1.36 | 0.5 | 2.0 | 0.5 | 0.7 | 1500 |
| Castellane | Peregrine 900 | bike | 270 | 92e3 | 2900 | 55 | 9.8 | 1.24 | 1.22 | rwd | 6 | 1.44 | 0.48 | 2.2 | 0.55 | 0.8 | 6400 |

## Model

- One Rapier rigid body per vehicle. Each wheel is a suspension ray with spring, damper and anti-roll; bikes use a narrow virtual track plus a lean angle.
- Tyre forces are limited by a friction circle. Grip is the sheet value times the surface (road 1.0, pavement 0.96, paving 0.95, plaza 0.92, wood 0.85, dirt 0.76, grass 0.62), and up to 16% lower when wet.
- Drive force is the smaller of peak force and power divided by speed. A gear change briefly cuts drive.
- Steering lock narrows with speed. The steering assist (Settings, Driving) counter-steers once the car is really sliding.
- Damage is impact speed change above 3 m/s, divided by toughness. The player's own vehicle takes 1.25 per m/s, mission cargo 0.5, others 2.1. Below 55 health the steering pulls to one side; at 0 the engine stalls. Deep water floods the engine.
- Motorcycle riders are thrown when an impact exceeds 8.5 m/s.
- Traffic uses a cheap lane servo and swaps to the full model as soon as something touches it.

## Telemetry

Add `?debug` to the URL for a live line with frame rate, CPU time, triangles and entity counts. `window.__meridian.sim.player.vehicle` then exposes speed, slip, rpm, gear, health and wheel state. `tests/vehicle-*.test.ts` drive every model headless through settle, launch, braking and handling checks.
