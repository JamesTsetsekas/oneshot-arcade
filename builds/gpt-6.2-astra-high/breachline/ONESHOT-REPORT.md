# Breachline one-shot report

## Summary

Breachline is a standalone first-person Team Clash game set in a coastal communications yard. One player and eleven bots fight around a segmented carrier dish using hitscan firearms, equipment, cover and fast respawns. Matches award local field XP and return the player to kit selection.

## Brief coverage

| System or acceptance criterion | Status | Delivered scope |
| --- | --- | --- |
| Offline practice loop | Done | Briefing, three selectable kits, spawn, team score, death, results, XP and play again. |
| Online 12-client match | Not started | No room server, matchmaking, authentication or backfill. |
| Team Clash rules | Partial | Regulation 75 / 8 min and short 35 / 4 min drills, one-point overtime. |
| Movement and camera | Partial | Walk, sprint, crouch, jump, low-cover mantle, collision, pointer lock and interpolated ADS. No prediction or reconciliation. |
| Weapon simulation | Partial | Three primaries and a sidearm, fire cadence, spread, range falloff, head hits, melee and recoil. Reload uses a single completion event. |
| Equipment and support | Partial | Bouncing frag with cover-aware blast, signal pulse and single-use earned recon. |
| Momentum tiers | Partial | Three eliminations arm recon. No tier five or eight. |
| Health and death recap | Partial | Regeneration, attacker, source, distance, recent damage amounts, directional hit feedback and three-second respawn. |
| Safe-spawn acceptance | Partial | Candidate scoring combines sight and distance. The requested 10,000-spawn guarantee is unverified. |
| Bot play | Partial | Fixed-step movement, connected cover-aware routes, lost sight checks, delay, strafe, bursts, reloads and scoring. No hearing, coordinated support or equipment use. |
| Inventory and loadouts | Partial | Three kits, a shared sidearm and next-life kit cycling. No attachment or perk editor. |
| Progression and persistence | Partial | Kit, XP, matches, wins, look sensitivity and volume in local storage. No unlock tree or remote persistence. |
| Station and art | Partial | Three surface lanes, connectors, functional cover and an original dish, architecture, port cranes, markers and industrial props. No tunnels or accessible building interiors. |
| Presentation and audio | Partial | Independent viewmodel, ADS, recoil, reload, animated legs, radar, roster, results, synthesized spatially panned combat audio. |
| Network loss and latency tests | Not started | No networking layer. |
| Hardware performance gate | Not started | No representative GPU or 1% low benchmark. |
| Failure recovery | Partial | Pause on pointer-lock loss, focus loss and tab hiding. WebGL startup and context loss have recovery messages. |
| Original asset boundary | Done | Procedural geometry, signage, effects and audio authored here. See ASSETS.md. |
| QA and production artifacts | Partial | Automated simulation tests, production build, browser harness and screenshots. No video, replay inspector or compatibility matrix. |

## Architecture

Vite bundles browser ES modules with relative asset paths. Three.js provides WebGL 2 rendering, merged stationary geometry, directional shadows, a second camera for the viewmodel, and procedurally generated materials. rules.js owns the map primitives, navigation graph, fixed 60 Hz simulation, weapon data, spawn director, local bots, scores and match clock. It imports no renderer or DOM APIs. game.js handles controls, a bounded simulation accumulator, event-driven presentation and the DOM HUD. world.js builds the renderable map and actors. audio.js synthesizes the mix. rules.test.js runs against the same standalone simulation used in the browser.

## Verification

- Ran `npm install --no-audit --no-fund` to create the lockfile and installed the Playwright Chromium headless shell inside the workspace.
- Ran `npm test`. Final simulation suite passed 14 tests, zero failures. It covers teams, spawns, movement, collision, wall rays, spawn immunity, hitscan, cadence, magazines, reload, assists, respawn, support eligibility, frag, seeded bot victory, overtime, mantle and melee.
- Removed node_modules and dist, then ran `npm ci`, `npm test`, and `npm run build` in sequence. The clean build produced dist/index.html and hashed JS and CSS. The JS bundle is 527,100 bytes. Vite warned about chunk size.
- Ran `node verify.js` with a workspace-local Playwright browser. Headless Chromium loaded the production build under /play/local/breachline/ on port 5620. The harness captured actual briefing and in-match frames at 1440×810. Browser checks exercised deployment, firing, reload, roster, weapon swap and pointer-lock pause.
- The production browser match ended in a 35–23 Cinder victory, awarded 100 XP and requeued with the Kestrel kit. The browser harness recorded zero page or console errors.
- Firefox, Safari, online multiplayer, manual play on physical hardware and target frame rate were not verified.

## Assumptions and deviations

The local practice slice takes priority over online infrastructure. The default short drill lets reviewers finish a match sooner, with the regulation score and clock available before deployment. The compact yard is approximately 58 × 66 simulation meters. Three.js, ES modules and custom collision queries replace Babylon.js, React, strict TypeScript and Rapier in this slice. The simulation is local and shares one execution context with presentation. Local profile state is trusted.

## Known issues and limitations

1. Practice is offline only. There is no human matchmaking, room authority or latency handling.
2. Bots sometimes converge at one cover position and have limited flanking and tactical variety. The station has no playable interiors.
3. The arsenal includes four firearms, one Momentum tier and three fixed kits. Reloads, weapon animations and progression are simplified.

## Self-assessment

- Playability **7/10**. The local drill delivers scored firefights, equipment, quick recovery and a short route to results, with repetitive bot behavior.
- Visual polish **7/10**. The carrier dish, field signage, kit silhouettes and HUD give the station a recognizable identity, while primitive geometry and limited animation remain visible.
- Brief fidelity **5/10**. The slice covers the offline match loop and much of the interaction model, with substantial omissions in multiplayer, content breadth and progression.

