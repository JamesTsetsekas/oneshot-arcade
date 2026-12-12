# Asset provenance

| Material | Origin | License |
| --- | --- | --- |
| Aperture Annex layout, campus architecture, structural details, foliage, towers, and sky shader | Authored for this run in `src/map.ts` and `src/world.ts` | Original project art, provided for use and distribution with Last Protocol |
| Floor, signage, geometry utilities and material treatments | Generated at runtime by `src/world.ts` and `src/mesh.ts` | Original project art, same permission |
| Operators, hands, equipment, Spike, effects and animations | Procedural geometry and transforms in `src/models.ts` and `src/render.ts` | Original project art, same permission |
| Interface, wordmark, insignia, HUD symbols and radar | Authored with SVG, CSS, Canvas 2D and text in `src/main.ts`, `src/style.css` and `src/hud.ts` | Original project art, same permission |
| Game sound cues | Original Web Audio oscillators, generated noise, envelopes and filters in `src/sound.ts` | Original project audio, same permission |
| Gameplay and interface PNGs | Captured from this build with Playwright | Original project screenshots, same permission |
| Barlow and Barlow Condensed | The Barlow Project Authors via @fontsource/barlow and @fontsource/barlow-condensed, Latin 600 and 800 | SIL Open Font License 1.1, see [Barlow](public/licenses/barlow.txt) and [Condensed](public/licenses/barlow-condensed.txt) |
| IBM Plex Mono | IBM Corp. via @fontsource/ibm-plex-mono, Latin 500 | [SIL Open Font License 1.1](public/licenses/ibm-plex-mono.txt) |
| Three.js and RoundedBoxGeometry helper | npm three, including the examples geometry module | [MIT](public/licenses/three.txt) |

The game title, faction and equipment terminology, objective, and named map locations come from the supplied design brief. No external game models, maps, images, sound samples or downloaded game code are included. Vite serves the local notices from `public/licenses/` and copies them into the static distribution.
