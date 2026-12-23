import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const src = walk("src").concat(["index.html"]).map((p) => [p, readFileSync(p, "utf8")] as const);
it("ships no network calls, trackers or remote URLs", () => { for (const [p, t] of src) { expect(/https?:\/\//.test(t.replaceAll("http://www.w3.org/2000/svg", "")), p).toBe(false); expect(/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(t), p).toBe(false); } });
it("keeps simulation code free of rendering, DOM and wall-clock randomness", () => { for (const [p, t] of src) if (/src\/(core|world|vehicle|traffic|fares|score|sim)\//.test(p)) { expect(/@babylonjs|document\.|window\.|Math\.random|Date\.now|performance\.now/.test(t), p).toBe(false); } });
