# Browser compatibility

Needs WebGL 2, Web Workers, and a pointer with a keyboard. IndexedDB and Web Audio are optional: without them the game keeps settings only until the page closes, or plays silently. If WebGL 2 is missing, the game shows a screen that says so and what to try.

| Browser | Status | How it was checked |
| --- | --- | --- |
| Chrome 159, macOS on Apple silicon | **Works** | Automated runs of both tutorials, a full skirmish, input, scaling, recovery and the benchmark, in headless Chrome on the real GPU (Metal) |
| Chrome 159, visible window | Not verified | Headless only |
| Chrome on Windows or Linux | Not verified | No machine available |
| Edge | Not verified | Shares Chrome's engine, so it is expected to work |
| Firefox | Not verified | Uses only standard WebGL 2 and module workers, so it is expected to run; speed unknown |
| Safari | Not verified | Same as Firefox |
| Phones and tablets | Not supported | The controls need a mouse and a keyboard |

Some browsers reserve `Ctrl+1` to `Ctrl+9` for tabs. Use `Alt` with the digit instead.

| Layout | Status |
| --- | --- |
| 1920 × 1080 and 1280 × 720 | Checked |
| Device scale 100%, 125%, 150% | Checked: input and HUD fit, emulated through the device pixel ratio |
