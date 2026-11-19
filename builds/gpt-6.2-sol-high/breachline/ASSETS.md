# Asset provenance

All game art and sound was created for Breachline. The original procedural assets below are made available under CC0 1.0.

| Asset family | Source | License |
| --- | --- | --- |
| Relay Station, signage, machinery, cover, satellite reflector, apron paint, ocean, sky, turbines, terrain | Procedural geometry, shaders and Canvas 2D textures in `src/art.ts`, placed using `src/content.ts` | CC0 1.0 |
| Tideline and Vanguard infantry, first-person weapons and arms, projectiles, flashes and tracer effects | Procedural geometry and materials in `src/renderer.ts` | CC0 1.0 |
| Gunfire, hits, reloads, footsteps, blasts, signals, match cues | Oscillators and synthesized noise in `src/audio.ts` | CC0 1.0 |
| UI marks and icons | Original inline paths and CSS in `src/main.tsx` and `src/style.css` | CC0 1.0 |
| Typography | System Bahnschrift, Arial Narrow, Arial, and Consolas with generic fallbacks | Installed system fonts, no font files distributed |
| Evidence images | Direct Playwright screenshots from the production build | In-game capture of the original assets above |

Third-party application dependencies are pinned in `package-lock.json`. Babylon.js is Apache-2.0. React is MIT. No downloaded art, samples, music, fonts, or textures are bundled.
