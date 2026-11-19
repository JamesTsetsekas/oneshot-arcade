# Last Protocol

A desktop first-person tactical game set at Aperture Annex. Lead a five-person unit through a local **Cipher Breach** match with nine bots. Attackers carry a Cipher Spike to either vault and arm it. Defenders secure the vaults or retake and disarm the Spike. Each player has one life per round.

## Run

Requires Node.js 22.12 or newer, npm, and a desktop browser with WebGL 2 and pointer lock.

```sh
npm ci
npm run dev
npm run build
npm test
```

The development URL is `http://127.0.0.1:5730/`. Serve `dist/` with a static host. Built asset URLs are relative and the game runs without a backend. To run the production browser check with Microsoft Edge installed, run `npm run verify:browser` after building and leave port 5730 free.

## Play

Choose **Deploy to Annex** and buy a vest or a Veil. **Deploy** begins the round and captures the mouse. Use the tactical map to choose Turbine (A) or Hydroponics (B). Follow a lane, stop before shooting, and use cover while interacting. On defense, stay alive to retake an armed vault. You can buy during the next round before leaving spawn.

| Input | Action |
| --- | --- |
| WASD, mouse | Move and aim |
| Left click, right click | Fire and scope with the Sable DMR |
| Shift, Ctrl, Space | Walk, crouch and jump |
| R | Reload |
| E | Hold to arm/disarm, or pick up an available primary |
| 1, 2, Q, wheel | Primary, sidearm, previous or cycle |
| 4 | Throw a purchased Veil |
| G | Drop the Cipher if carried, otherwise the equipped primary |
| Hold M, hold Tab | Tactical map or roster |
| B, Enter | Open the buy menu in spawn, or end buy phase |
| Left/Right arrow or wheel | Follow a surviving teammate |
| Esc | Release the mouse and pause |

## Match format

- 14-second buy, 85-second action, 35-second armed timer, and 4-second recap.
- Arm in 3.2 seconds. Disarm in 8 seconds, or 5 with a kit. A nearby attacker automatically recovers a dropped Cipher after a short cooldown.
- Sides and starting cash reset after round 3. Win at 4 rounds with a two-round lead, or take the majority at the 9-round cap.
- Four fictional weapons, a vest, a throwable Veil canister, and a defender disarm tool. Cash, ammunition and surviving inventory carry between regular rounds.
- Team-only map and spectating, objective cues, kill feed, round awards, match timeline and cash chart. Settings cover sensitivity, volume, reticle, captions, reduced motion/flash and bot difficulty.

The browser owns the offline simulation. Bot navigation and sight checks use the same authored map blocks as movement and hitscan. See [ONESHOT-REPORT.md](ONESHOT-REPORT.md) for coverage and verification.
