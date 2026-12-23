import { MOVE } from '../content/rules';
import type { CollisionWorld } from '../sim/collision';
import { type V3 } from '../sim/math';
import { WORLD, type MapData } from './annex';

const CELL = 0.4;
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];

/** Layered walk grid generated from the same collision geometry the simulation uses. */
export class NavGrid {
  readonly cell = CELL;
  readonly w = Math.round((WORLD.x1 - WORLD.x0) / CELL);
  readonly h = Math.round((WORLD.z1 - WORLD.z0) / CELL);
  x: number[] = []; y: number[] = []; z: number[] = [];
  /** 1 = must crouch */
  crouch: number[] = [];
  clearance!: Float32Array;
  links!: Int32Array; // 8 per node, -1 = none
  private byCell = new Map<number, number[]>();
  private g!: Float32Array; private from!: Int32Array; private seen!: Int32Array; private closed!: Int32Array; private run = 0;
  private heap!: Int32Array; private hf!: Float32Array; private hn = 0;

  constructor(private world: CollisionWorld, map: MapData) {
    const queue: number[] = [];
    const links: number[][] = [];
    const add = (cx: number, cz: number, y: number, crouch: number) => {
      const key = cz * this.w + cx;
      let l = this.byCell.get(key);
      if (!l) this.byCell.set(key, (l = []));
      for (const n of l) if (Math.abs(this.y[n] - y) < 0.3) return n;
      const id = this.x.length;
      this.x.push(WORLD.x0 + (cx + 0.5) * CELL); this.z.push(WORLD.z0 + (cz + 0.5) * CELL); this.y.push(y); this.crouch.push(crouch);
      links.push([]); l.push(id); queue.push(id);
      return id;
    };
    const probe = (cx: number, cz: number, y: number): { y: number; crouch: number } | null => {
      if (cx < 0 || cz < 0 || cx >= this.w || cz >= this.h) return null;
      const x = WORLD.x0 + (cx + 0.5) * CELL, z = WORLD.z0 + (cz + 0.5) * CELL;
      const s = world.support(x, z, MOVE.radius * 0.6, y, MOVE.stepUp, 1.7);
      if (s === -Infinity) return null;
      if (world.fits(x, z, MOVE.radius, s, MOVE.height, MOVE.stepUp)) return { y: s, crouch: 0 };
      if (world.fits(x, z, MOVE.radius, s, MOVE.crouchHeight, MOVE.stepUp)) return { y: s, crouch: 1 };
      return null;
    };
    for (const s of [...map.spawns.attack, ...map.spawns.defend]) {
      const cx = Math.floor((s.x - WORLD.x0) / CELL), cz = Math.floor((s.z - WORLD.z0) / CELL);
      const p = probe(cx, cz, s.y); if (p) add(cx, cz, p.y, p.crouch);
    }
    while (queue.length) {
      const n = queue.pop()!;
      const cx = Math.floor((this.x[n] - WORLD.x0) / CELL), cz = Math.floor((this.z[n] - WORLD.z0) / CELL);
      for (let d = 0; d < 8; d++) {
        links[n][d] = -1;
        const p = probe(cx + DX[d], cz + DZ[d], this.y[n]);
        if (!p) continue;
        if (d >= 4) { // no corner cutting
          const a = probe(cx + DX[d], cz, this.y[n]), b = probe(cx, cz + DZ[d], this.y[n]);
          if (!a || !b || Math.abs(a.y - this.y[n]) > 0.45 || Math.abs(b.y - this.y[n]) > 0.45) continue;
        }
        // falling off ledges is legal, but must have clearance at the edge
        if (this.y[n] - p.y > 0.45 && !world.fits(WORLD.x0 + (cx + DX[d] + 0.5) * CELL, WORLD.z0 + (cz + DZ[d] + 0.5) * CELL, MOVE.radius, this.y[n], MOVE.height, MOVE.stepUp)) continue;
        links[n][d] = add(cx + DX[d], cz + DZ[d], p.y, p.crouch);
      }
    }
    const N = this.x.length;
    this.links = new Int32Array(N * 8).fill(-1);
    for (let i = 0; i < N; i++) for (let d = 0; d < 8; d++) this.links[i * 8 + d] = links[i][d] ?? -1;
    this.clearance = new Float32Array(N).fill(9);
    // multi-source distance from blocked edges
    let front: number[] = [];
    for (let i = 0; i < N; i++) for (let d = 0; d < 4; d++) { const l = this.links[i * 8 + d]; if (l < 0 || this.y[i] - this.y[l] > 0.45) { this.clearance[i] = 0; front.push(i); break; } }
    for (let dist = 1; dist < 6; dist++) {
      const next: number[] = [];
      for (const i of front) for (let d = 0; d < 4; d++) { const l = this.links[i * 8 + d]; if (l >= 0 && this.clearance[l] > dist) { this.clearance[l] = dist; next.push(l); } }
      front = next;
    }
    this.g = new Float32Array(N); this.from = new Int32Array(N); this.seen = new Int32Array(N); this.closed = new Int32Array(N);
    this.heap = new Int32Array(N * 9); this.hf = new Float32Array(N * 9);
  }

  get size() { return this.x.length; }

  /** Closest node to a point, searching outward. */
  nearest(p: V3, maxR = 6): number {
    const cx = Math.floor((p.x - WORLD.x0) / CELL), cz = Math.floor((p.z - WORLD.z0) / CELL);
    let best = -1, bd = Infinity;
    for (let r = 0; r <= maxR; r++) {
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const l = this.byCell.get((cz + dz) * this.w + cx + dx);
        if (!l || cx + dx < 0 || cx + dx >= this.w) continue;
        for (const n of l) {
          const d = (this.x[n] - p.x) ** 2 + (this.z[n] - p.z) ** 2 + ((this.y[n] - p.y) * 2.5) ** 2;
          if (d < bd) { bd = d; best = n; }
        }
      }
      if (best >= 0 && r >= 1) break;
    }
    return best;
  }

  pos(n: number): V3 { return { x: this.x[n], y: this.y[n], z: this.z[n] }; }

  private push(n: number, f: number) {
    let i = this.hn++;
    while (i > 0) { const p = (i - 1) >> 1; if (this.hf[p] <= f) break; this.heap[i] = this.heap[p]; this.hf[i] = this.hf[p]; i = p; }
    this.heap[i] = n; this.hf[i] = f;
  }
  private pop() {
    const top = this.heap[0]; const n = this.heap[--this.hn], f = this.hf[this.hn];
    let i = 0;
    for (;;) {
      let c = i * 2 + 1; if (c >= this.hn) break;
      if (c + 1 < this.hn && this.hf[c + 1] < this.hf[c]) c++;
      if (this.hf[c] >= f) break;
      this.heap[i] = this.heap[c]; this.hf[i] = this.hf[c]; i = c;
    }
    this.heap[i] = n; this.hf[i] = f;
    return top;
  }

  /** A* path as node ids. `cost` adds a per-node penalty (danger, fire, route bias). */
  path(a: number, b: number, cost?: (n: number) => number): number[] | null {
    if (a < 0 || b < 0) return null;
    const run = ++this.run; this.hn = 0;
    const H = (n: number) => { const dx = Math.abs(this.x[n] - this.x[b]), dz = Math.abs(this.z[n] - this.z[b]); return (Math.max(dx, dz) + 0.414 * Math.min(dx, dz)) * 1.001; };
    this.g[a] = 0; this.from[a] = -1; this.seen[a] = run; this.push(a, H(a));
    while (this.hn) {
      const n = this.pop();
      if (this.closed[n] === run) continue;
      this.closed[n] = run;
      if (n === b) { const out: number[] = []; for (let c = b; c >= 0; c = this.from[c]) out.push(c); return out.reverse(); }
      for (let d = 0; d < 8; d++) {
        const m = this.links[n * 8 + d];
        if (m < 0 || this.closed[m] === run) continue;
        const cl = this.clearance[m];
        const g = this.g[n] + (d < 4 ? CELL : CELL * 1.414) * (1 + (cl < 1 ? 1.1 : cl < 2 ? 0.35 : 0) + (this.crouch[m] ? 1.6 : 0)) + (this.y[n] - this.y[m] > 0.45 ? 0.8 : 0) + (cost ? cost(m) : 0);
        if (this.seen[m] !== run || g < this.g[m]) { this.seen[m] = run; this.g[m] = g; this.from[m] = n; this.push(m, g + H(m)); }
      }
    }
    return null;
  }

  /** Can an agent walk straight from a to b on the grid? */
  straight(a: number, b: number): boolean {
    let n = a; const tx = this.x[b], tz = this.z[b];
    for (let i = 0; i < 80; i++) {
      if (n === b) return true;
      const dx = tx - this.x[n], dz = tz - this.z[n];
      const ax = Math.abs(dx), az = Math.abs(dz), len = Math.max(ax, az);
      if (len < CELL * 0.5) return n === b;
      const sx = ax > len * 0.4 ? Math.sign(dx) : 0, sz = az > len * 0.4 ? Math.sign(dz) : 0;
      let d = -1; for (let k = 0; k < 8; k++) if (DX[k] === sx && DZ[k] === sz) d = k;
      const m = this.links[n * 8 + d];
      if (m < 0 || Math.abs(this.y[m] - this.y[n]) > 0.45 || this.clearance[m] < 1) return m === b;
      n = m;
    }
    return false;
  }

  /** Simplified world-space waypoints. */
  route(a: V3, b: V3, cost?: (n: number) => number): V3[] | null {
    const ids = this.path(this.nearest(a), this.nearest(b), cost);
    if (!ids) return null;
    const out: V3[] = []; let i = 0;
    while (i < ids.length - 1) {
      let j = Math.min(ids.length - 1, i + 24);
      while (j > i + 1 && !this.straight(ids[i], ids[j])) j--;
      out.push(this.pos(ids[j])); i = j;
    }
    if (!out.length) out.push(this.pos(ids[ids.length - 1]));
    return out;
  }

  length(a: V3, b: V3, cost?: (n: number) => number): number {
    const ids = this.path(this.nearest(a), this.nearest(b), cost);
    if (!ids) return Infinity;
    let L = 0;
    for (let i = 1; i < ids.length; i++) L += Math.hypot(this.x[ids[i]] - this.x[ids[i - 1]], this.z[ids[i]] - this.z[ids[i - 1]]);
    return L * 0.96; // grid paths overestimate slightly
  }

  /** Flood of floor cells around a point, used for authored thermite spread. */
  flood(p: V3, radius: number, max: number): number[] {
    const s = this.nearest(p, 3); if (s < 0) return [];
    const out = [s]; const seen = new Set(out);
    for (let i = 0; i < out.length && out.length < max; i++) for (let d = 0; d < 4; d++) {
      const l = this.links[out[i] * 8 + d];
      if (l < 0 || seen.has(l) || Math.abs(this.y[l] - this.y[out[i]]) > 0.45) continue;
      if ((this.x[l] - p.x) ** 2 + (this.z[l] - p.z) ** 2 > radius * radius) continue;
      seen.add(l); out.push(l);
    }
    return out;
  }
}
