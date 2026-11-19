import { Match, specs } from "./sim";
import { performance } from "node:perf_hooks";

// Keep the army population stable while exercising acquisition and separation.
class Garrison extends Match {
  override ai() {}
}
const match = new Garrison();
for (let side = 0; side < 2; side++) {
  const initial = match.ents.filter(e => e.side === side && specs[e.t].speed).length;
  for (let n = initial; n < 110; n++) {
    match.spawn(side, "guard", {
      x: (side ? 24 : 0) + (n % 12) - 5.5,
      z: (side ? -30 : 0) + Math.floor(n / 12) - 4,
    });
  }
}
const samples: number[] = [];
for (let i = 0; i < 400; i++) {
  const start = performance.now();
  match.step();
  samples.push(performance.now() - start);
}
if (match.winner >= 0 || match.tick !== 400) throw new Error("Incomplete benchmark");
samples.sort((a, b) => a - b);
console.log("220 mobile units, 400 active simulation ticks. Median " + samples[200].toFixed(2) + " ms, p99 " + samples[396].toFixed(2) + " ms. Rendering excluded.");
