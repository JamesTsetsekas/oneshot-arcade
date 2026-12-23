# Assets

No downloaded models, textures, images, sounds or music are used. Everything below marked "generated" is produced by code in this repository, written for this project.

| Asset | Source | Licence |
| --- | --- | --- |
| Island terrain, buildings, props, foliage | Generated: `src/shared/world/`, `src/render/worldview.ts` | Original |
| Characters, animation, weapons, items, skiff, drone, wing-sail | Generated: `src/render/actors.ts`, `weapons.ts`, `props.ts` | Original |
| Surface patterns, sky, water, storm and effects | Generated GLSL: `src/render/glsl.ts`, `style.ts`, `vfx.ts` | Original |
| Sound effects, ambience and music | Synthesised with Web Audio: `src/audio/audio.ts` | Original |
| Interface icons | Rendered from the game's own meshes: `src/ui/icons.ts` | Original |
| `public/icon.svg` | Drawn for this project | Original |
| Barlow and Barlow Condensed fonts | `@fontsource/barlow`, `@fontsource/barlow-condensed` | SIL Open Font License 1.1 |

## Software

| Package | Use | Licence |
| --- | --- | --- |
| Babylon.js 9 | Rendering | Apache-2.0 |
| React 19 | Menus | MIT |
| Vite, Vitest, tsx, ws | Build, tests, tools, optional host | MIT |
| TypeScript, Playwright | Type checking, browser checks | Apache-2.0 |
