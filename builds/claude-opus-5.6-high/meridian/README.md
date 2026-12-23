# Meridian Run

A browser open-world courier action game. You are Rowan Vey, a motorcycle courier in Port Meridian who finds out what the harbour's biggest client has been shipping. Ride, drive, walk or swim around one dense coastal district, take jobs, and be careful who sees you do what: the Wardens only know what somebody witnessed.

Everything runs in the browser. There is no server, account, analytics or download beyond the page itself.

## Run it

Needs Node 22.12 or newer.

```sh
npm ci
npm run dev        # http://localhost:5960
npm run build      # static site in dist/, works from any sub-path
npm run preview    # serves dist/ on http://localhost:5961
npm test           # headless simulation and rules tests
```

Optional checks, after `npm run build`. They use an installed Google Chrome, headless:

```sh
npm run smoke                        # boots dist/ from a nested path and clicks through the app
npm run playthrough -- first-shift   # a bot plays a story mission using key and mouse events
npm run benchmark                    # fixed benchmark route, writes docs/BENCHMARK.md
```

Play in desktop Chrome or Edge with a keyboard and mouse. WebGL2 and WebAssembly are required; if either is missing you get a page that says so.

## Controls

All keys can be changed in Settings, Keys.

| On foot | | In a vehicle | |
|---|---|---|---|
| WASD, mouse | Move, look | W / S | Throttle / brake and reverse |
| Shift | Sprint | A / D | Steer |
| Ctrl | Crouch, sneak | Space | Handbrake |
| Space | Jump, vault, climb, swim up | F | Get out |
| E | Interact, get in (hold when asked) | H | Horn |
| F | Melee | C | Camera distance |
| Right / left mouse | Aim / fire | X, left mouse | Look back, fire sidearm |
| R | Reload | T | Radio station |
| 1, 2, 3 | Baton, sidearm, long weapon | R (hold) | Free a stuck vehicle, reset in races |
| G / Q | Throw gadget / switch gadget | | |
| V | Medkit | **Anywhere** | |
| X | Swap shoulder | M / P | Map / phone |
| H | Holster | Tab (hold) | Inventory wheel |
| N | Clear waypoint | Enter / Esc | Skip dialogue / pause |

## What is in the slice

- **South Quay**: about one square kilometre, seven neighbourhoods, a canal, a hill, a harbour front, seven enterable interiors, a day and night cycle, and rain that changes grip.
- **Eight vehicles**: compact, sedan, wagon, muscle car, van, Warden interceptor and two motorcycles, on one shared physics model with damage, stalling and flooding.
- **A living street**: lane-following traffic with signals and crossings, and pedestrians who browse, sit, chat, panic, hide, help or phone it in.
- **Evidence-based Alert, Tiers 0 to 4**: a crime only counts once a Warden, a camera or a completed witness call reports it. Break sight, change clothes or change vehicle to get clear.
- **Four story missions** with checkpoints and choices: First Shift, Lost Manifest, Hot Cargo, Signal at the Breakwater.
- **Three repeatable activities**: courier runs, a street circuit against your own ghost, and vehicle recovery.
- **Combat and tools**: baton, stun projector, five firearms, smoke canisters and distraction chirpers. Nonlethal options work everywhere.
- **Shops, Trust, garage storage, phone, map with GPS**, two synthesised radio stations.
- **Saves**: three slots and an autosave with rolling backups, plus export and import to a file.
- **Accessibility**: captions, colour-vision palettes, reduced motion and flashes, toggles for held keys, driving and aim assists, simpler locks, interface scale.

## Documentation

- [ONESHOT-REPORT.md](ONESHOT-REPORT.md): coverage, verification and known issues
- [ASSETS.md](ASSETS.md): asset and dependency licences
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): modules, data flow, world and mission schemas
- [docs/AI-STATES.md](docs/AI-STATES.md): traffic, pedestrian, fighter and Warden states, Alert rules
- [docs/VEHICLES.md](docs/VEHICLES.md): tuning sheet
- [docs/SAVES.md](docs/SAVES.md): save schema, migration and recovery
- [docs/HOSTING.md](docs/HOSTING.md): deploying `dist/`, browser compatibility
- [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md): checklist
- [docs/BENCHMARK.md](docs/BENCHMARK.md): latest benchmark results
