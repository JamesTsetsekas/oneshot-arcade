# Assets

Everything in the game except the two fonts was made for this project. No third-party art, models, audio or icons are used.

| Asset | Source | Licence |
| --- | --- | --- |
| Hero, minion, monster, tower and scenery models | Built from code in `src/client/render/geo.ts`, `heroes.ts`, `npcs.ts`, `terrain.ts` | Original |
| Ground, water, fog, sky and effect shaders | `src/client/render/*` | Original |
| Ability, item, talent and interface icons | SVG drawn in `src/client/ui/icons.ts` | Original |
| Hero portraits | Rendered at start-up from the game's own models | Original |
| Music and sound effects | Synthesised while you play, `src/client/audio/audio.ts` | Original |
| Map layout, names, lore and text | `src/content/*` | Original |
| Archivo Variable (interface font) | npm `@fontsource-variable/archivo`, by Omnibus-Type | SIL Open Font License 1.1 |
| Marcellus (heading font) | npm `@fontsource/marcellus`, by Astigmatic | SIL Open Font License 1.1 |

## Code shipped in the build

| Package | Licence |
| --- | --- |
| three 0.188.0 (including its example post-processing passes) | MIT |
| react and react-dom 19.3.1 | MIT |

Vite, Vitest, vite-node, TypeScript and playwright-core are used only for development and are not in `dist/`.
