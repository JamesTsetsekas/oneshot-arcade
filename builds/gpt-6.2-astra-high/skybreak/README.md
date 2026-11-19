# Skybreak

An offline third-person battle royale on the Highwake. Jump from the moving Kite Tender, steer a wing-sail to a resonance cache, and survive 23 rival pilots inside the contracting Calmfield. Practice Range offers four regenerating targets, three guns, medical supplies, and a direct route into Solo.

## Run

Use Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
npm test
npm run build
```

Open the Vite URL on port 5650. Serve the generated dist directory with a static HTTP host. All asset URLs are relative. Play requires WebGL 2, a keyboard and a mouse.

## Controls

| Input | Action |
| --- | --- |
| WASD / mouse | Move and look. Click the world to capture the mouse, or drag to look. |
| Space | Leave skiff, jump on foot, or cycle survivors in spectator mode |
| Z | Fold or deploy wing-sail during descent |
| Shift + W / Ctrl | Sprint / crouch. Press Ctrl while sprinting to slide. |
| Left / right mouse | Fire or use selected item / aim down sights |
| X / R | Swap shoulder / reload |
| E | Open nearby resonance or elimination cache |
| 1–5 / wheel | Choose equipment |
| M | Open field map. The offline simulation pauses. |
| P / Escape | Pause, change audio/shadows/sensitivity, resume or return to menu |
| Enter | Start Solo from practice, or return to results from spectator mode |

You land with a Harbor Pistol. Gold caches supply a rifle or scattergun, ammunition and an injector. Aegis recovers after eight seconds without damage. Flasks replenish Reserve and injectors restore Health. Both take two seconds and switching slots cancels use. Storm damage bypasses shields. Rounds last at most 200 seconds after landing. Health, eliminations, then seat number break a deadline tie.

## Browser verification

After building, install the Playwright Chromium headless shell and run the production smoke test. The optional recording continues a second match through its result. The script hosts dist temporarily under /arcade/test/skybreak/ on port 5650.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path (Get-Location) '.browsers'
node node_modules/playwright-core/cli.js install chromium --only-shell
node verify.mjs --record
```

