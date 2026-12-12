# Asset manifest

All artwork, character shapes, scene layouts, motifs, item and ability icons, shaders, effects and audio sequences specific to this implementation were authored programmatically for this project. No external game resources are used. The project's original procedural assets and their source definitions are released under the MIT terms below.

| Resource | Source | License |
| --- | --- | --- |
| Warden, NPC, monster, boss, gear and prop geometry | geometry.ts | Original, MIT |
| Refuge, March, crypt, arena layouts and dressing | content.ts, land.ts | Original implementation, MIT |
| Vertex colors, generated noise texture, lighting shader, map and effects | view.ts, ui.tsx | Original, MIT |
| Skill and inventory pictograms, sigil, HUD and frames | icons.tsx, style.css | Original, MIT |
| Oscillator-based ambience and cues | services.ts | Original, MIT |
| Gameplay captures | Local production build via check.mjs | Project captures, underlying licenses apply |
| Latin display lettering | Cinzel 600 via @fontsource/cinzel, [upstream](https://github.com/google/fonts/tree/main/ofl/cinzel) | SIL Open Font License 1.1, see public/licenses/Cinzel.txt |
| Latin interface lettering | Alegreya Sans 500 and 700 via @fontsource/alegreya-sans, [upstream](https://github.com/google/fonts/tree/main/ofl/alegreyasans) | SIL Open Font License 1.1, see public/licenses/Alegreya-Sans.txt |

Names, setting and requested mechanics come from the provided Ashfall Covenant brief. Babylon.js core is Apache-2.0. React and React DOM are MIT. Build and test tooling stays outside the runtime. Dependency versions and source registries are pinned in package-lock.json. No browser executable is included in the game.

## MIT terms for original procedural assets

Copyright (c) 2026 Ashfall Covenant contributors

Permission is hereby granted, free of charge, to any person obtaining a copy of these assets and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions.

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

