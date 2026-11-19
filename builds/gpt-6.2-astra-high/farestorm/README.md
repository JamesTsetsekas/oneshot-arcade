# Farestorm

Choose a cab and start a 60-second shift. Stop in the green pickup ring and deliver at the amber flag before patience expires. Successful fares add score and time. Each shift ends with a rank and local best.

## Run

Use Node 22.12+. Run `npm ci`, `npm run dev` (port 5670), `npm test` and `npm run build`. Serve dist/ from any static directory. All game assets are local. A service worker precaches the production build.

## Controls and slice

WASD or arrows drive. S brakes and reverses. Space with steering drifts. Shift with throttle boosts. Tab selects a waiting fare, M expands the map, hold R for 1.5 seconds to recover, Escape pauses. Standard gamepad uses triggers, left stick, A for drift and B for Tailwind.

Three taxi profiles, 12 stops, five concurrent fare choices, 16 traffic vehicles, service cuts, close passes, clean sectors, Pulse, Tailwind, synthesized radio and local scores are included. Arcade Shift is the playable mode.

## Screenshot reproduction

Set PLAYWRIGHT_BROWSERS_PATH to the absolute .browser directory inside this project. Run `npx playwright install chromium --only-shell` and `npm run capture` after building.
