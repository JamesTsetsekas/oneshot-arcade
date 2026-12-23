/** Compact replay formats: run-length input logs for verification, and sampled transforms for ghosts. */
import type { Ghost } from "../persistence/store";
import type { TaxiId } from "../vehicle/taxis";

export const REPLAY_VERSION = 1;
export interface InputReplay { v: number; rules: number; seed: number; taxi: TaxiId; mode: string; trial?: number; runs: number[]; hashes: number[]; score: number }
export function encodeInputs(frames: number[]): number[] { const r: number[] = []; for (const f of frames) { const n = r.length; if (n && r[n - 2] === f && r[n - 1] < 65535) r[n - 1]++; else r.push(f, 1); } return r; }
export function decodeInputs(runs: number[]): number[] { const r: number[] = []; for (let k = 0; k < runs.length; k += 2) for (let q = 0; q < runs[k + 1]; q++) r.push(runs[k]); return r; }

export class GhostRecorder { data: number[] = []; private n = 0; add(x: number, y: number, z: number, yaw: number, pitch: number): void { if (this.n++ % 6 === 0) this.data.push(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50), Math.round(yaw * 1000), Math.round(pitch * 1000)); } }
/** Sample a ghost at `t` seconds; null once it has finished. */
export function ghostAt(g: Ghost, t: number): { x: number; y: number; z: number; yaw: number; pitch: number } | null {
  const f = t * 10, k = Math.floor(f), n = g.data.length / 5; if (k < 0 || k >= n - 1) return null; const w = f - k, D = (o: number, q: number): number => g.data[(k + o) * 5 + q], L = (q: number, s: number): number => (D(0, q) + (D(1, q) - D(0, q)) * w) / s;
  let dy = (D(1, 3) - D(0, 3)) / 1000; if (dy > Math.PI) dy -= Math.PI * 2; if (dy < -Math.PI) dy += Math.PI * 2; return { x: L(0, 50), y: L(1, 50), z: L(2, 50), yaw: D(0, 3) / 1000 + dy * w, pitch: L(4, 1000) };
}
