# Hosting

`npm run build` writes a static site to `dist/`. Copy it to any static host, in any folder. All URLs are relative.

- Serve over HTTPS (or localhost) so the service worker can register. The game also runs without it.
- Serve `.js` as `text/javascript`, `.webmanifest` as `application/manifest+json`. The physics WebAssembly is inlined in JavaScript, so no `.wasm` type is needed.
- Files in `assets/` have hashed names and can be cached for a long time. Do not cache `index.html` or `sw.js` for long.
- With a Content Security Policy, allow `script-src 'self' 'wasm-unsafe-eval'`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: blob:`. This policy has not been tested.
- No cross-origin isolation headers are needed. The page contacts no other origin.

The build is an installable PWA. After one full visit the service worker can serve it offline; offline play itself was not tested.

## Browser compatibility

| Browser | Status |
|---|---|
| Chrome desktop (macOS, Apple M1, headless, Metal) | Tested: smoke, playthroughs, benchmark |
| Chrome desktop, headed | Not tested |
| Edge desktop | Not tested; same engine as Chrome |
| Firefox, Safari | Not tested, not targeted |
| Windows, Linux | Not tested |
| Phones, tablets, gamepads | Not supported |
| No WebGL2 | Shows an explanation page (tested) |
