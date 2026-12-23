# Assets and licenses

No third-party models, textures, sounds, music, maps or fonts are included other than the ones listed under "Third-party".

## Made for this project

| Asset | Where | How it was made |
|---|---|---|
| Relay Station K-17 geometry and collision | `src/shared/content/map.ts`, `src/shared/content/props.ts` | Authored as data in code |
| Props, dish, vehicles, machinery | `src/client/render/props3d.ts` | Procedural meshes |
| Weapons, attachments, equipment, drone, pod, jet | `src/client/render/guns.ts` | Procedural meshes |
| Hands, sleeves, both character kits and their animation | `src/client/render/hands.ts`, `character.ts` | Procedural meshes, code-driven poses |
| Surface textures (`public/tex/*.webp`) | `scripts/bake-textures.ts` | Generated from noise functions, regenerate with `npm run bake` |
| Lightmap and light probes (`public/bake/*`) | `scripts/bake-lightmap.ts` | Path traced from the map, regenerate with `npm run bake` |
| Sky, sea, islands | `src/client/render/sky.ts` | Shaders and generated geometry |
| Particles and decals | `src/client/render/fx.ts` | Atlas generated at load |
| All sound effects, ambience and music | `src/client/audio/synth.ts` | Synthesized at load |
| Icons and logo | `src/client/ui/icons.ts`, `index.html` | Weapon and equipment icons are silhouettes of the game models; the rest are hand-written SVG |

Breachline, Relay Station K-17, Tidewatch, Ironquay and all weapon names come from the project brief or were invented for it.

## Third-party

| Item | Used for | License |
|---|---|---|
| Barlow, Barlow Condensed (Jeremy Tribby), via `@fontsource` | Interface type | SIL Open Font License 1.1 |
| `@babylonjs/core` | Rendering | Apache-2.0 |
| `react`, `react-dom` | Menus | MIT |
| `ws` | Optional match server and its test | MIT |
| Vite, Vitest, TypeScript, tsx, sharp, Playwright | Build, tests, texture encoding, browser checks | MIT, MIT, Apache-2.0, MIT, Apache-2.0, Apache-2.0 |
