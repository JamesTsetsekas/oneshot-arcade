# Farestorm implementation report

## Summary

Farestorm delivers a complete score-chasing Arcade Shift on the Galeport waterfront. Three taxi tunings share market blocks, gantry cranes, palms and a pier wheel. Timed deliveries, service cuts, drifting and close passes feed the player's score and rank.

## Brief coverage

| Area | Status | Scope |
| --- | --- | --- |
| Garage, shift, pickup, payout, rank and retry | Done | Complete 60-second extendable shift |
| Skill School, Quick Shift and Time Trial | Not started | Arcade Shift only |
| Three taxis and input | Partial | Distinct caps, steering and acceleration, common base chassis; keyboard and standard gamepad inputs |
| Passengers and patience | Partial | Five candidates, three trip lengths, twelve stops and five rider names |
| City, destinations and cuts | Partial | Flat waterfront grid, landmarks and 18 repeated service alleys |
| Advanced maneuvers | Partial | Drift, near miss, clean sector, precision stop, shortcut and boost |
| Pulse and anti-farm | Partial | Chain decay, crash reset, repeat discount, first discoveries and traffic cooldown |
| Time and score | Done | Graded payout, shift extensions, patience failure and in-zone overtime |
| Traffic | Partial | Sixteen deterministic lane vehicles; no signals or yielding |
| Pedestrian avoidance | Not started | Nonphysical rider |
| Recovery | Partial | Hold-to-reset with time penalty, planar controller |
| Fixed seed Time Trial and ghosts | Not started | No input recording or time trials |
| Persistence and results | Partial | Local best, rank, tips, collisions, discoveries, deliveries and chain |
| Camera, HUD and accessibility | Partial | Retracting chase arm, route markers, map, instrument cluster, pause and mute |
| Audio | Partial | Synthesized radio, engine and scoring cues |
| Static and offline | Done | Nested deployment and offline garage reload verified |
| Performance | Partial | Static instances and merged cars; no native hardware benchmark |
| Original content | Done | Procedural meshes, original synthesis and licensed fonts |
| Production tooling and leaderboard | Not started | No replay verifier, editor or online scores |

## Architecture

Vite packages a static JavaScript client. Three.js renders generated meshes with instanced static geometry and a shadow map. rules.js contains 60 Hz kinematics, traffic, fares and scoring. world.js builds the scene and controls the camera. main.js owns input, state transitions, local records, HUD and map. audio.js synthesizes the soundtrack and engine.

## Verification

Removed node_modules and dist before npm ci --no-audit --no-fund, npm test and npm run build on Node v22.12.0. All 15 rules tests passed. Vite emitted dist/index.html and local assets. node --check dist/sw.js passed.

npm run capture served the production build at /play/gpt-6.2-astra-high/farestorm/ on port 5670. Keyboard input boarded Mika, delivered for $565, paused, resumed, reached results and restarted. Three 1280 by 720 PNG captures are in oneshot/. Controlled frame timestamps and skipped idle GPU draws make this a functional check. The initial persistent browser profile failed to open CacheStorage. A separate production check using node probe.mjs in a fresh Chromium context loaded the garage and all three cabs after disconnecting the network and reloading. Physical gamepads, other browsers and native GPU frame budgets were not verified.

## Assumptions and deviations

One compact short shift takes priority over full-city scale. Three.js, JavaScript, DOM UI and planar kinematics replace Babylon, strict TypeScript, React and Rapier. Stopping tolerance favors the smaller grid. Best score and mute preference use localStorage.

## Known issues and limitations

1. Repeating traffic paths lack intersection negotiation.
2. Flat terrain and repeated alleys limit stunt variety.
3. One mode, one district and 12 stops cover part of the production brief. Ghosts and training are absent.

## Self-assessment

- Playability 7/10. Short trips and clear stops support repeated shifts, while traffic has limited tactics.
- Visual polish 7/10. Port landmarks and cab instruments establish a distinctive setting, while architecture and character models are simple.
- Brief fidelity 5/10. The fare loop and scoring work, while production physics, scale and supporting modes are deferred.
