/** Navigation grid baked from the collision world. Multi-level, with drop and mantle links. */
import { BOUNDS } from '../content/map';
import { MOVE } from '../content/rules';
import type { World } from './world';

const S = 0.8, R = 0.36, HEAD = 1.75;
const DX = [1, 0, -1, 0, 1, -1, -1, 1], DZ = [0, 1, 0, -1, 1, 1, -1, -1];

export class NavGrid {
  readonly nx = Math.floor((BOUNDS.x1 - BOUNDS.x0) / S); readonly nz = Math.floor((BOUNDS.z1 - BOUNDS.z0) / S);
  x: Float32Array; y: Float32Array; z: Float32Array;
  /** 8 link targets per node, -1 when absent; link kind 0 walk, 1 drop, 2 jump/mantle. */
  link: Int32Array; kind: Uint8Array; wall: Float32Array; count = 0;
  private col: Int32Array[];
  private g: Float32Array; private from: Int32Array; private mark: Int32Array; private closed: Int32Array; private stamp = 0;
  private heap: Int32Array; private hk: Float32Array; private hn = 0;
  /** Decaying danger from recent deaths, one layer per team. */
  readonly heat: [Float32Array, Float32Array];
  readonly comp: Int32Array;

  constructor(readonly world: World) {
    const xs: number[] = [], ys: number[] = [], zs: number[] = [];
    this.col = Array.from({ length: this.nx * this.nz }, () => new Int32Array(0));
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) {
      const x = BOUNDS.x0 + (i + 0.5) * S, z = BOUNDS.z0 + (j + 0.5) * S, list: number[] = [];
      let maxY = 9;
      for (let guard = 0; guard < 8; guard++) {
        const g = world.groundHeight(x, z, maxY, 0.05);
        if (g < -10) break;
        const top = world.prims[world.groundPrim]!;
        maxY = Math.min(g - 0.3, top.y0 - 0.01);
        if (g > 5) continue;
        if (world.ceilingHeight(x, z, g + 0.5, 0.1) - g < HEAD) continue;
        if (world.blocked(x, z, g + MOVE.step, g + HEAD, R - 0.04)) continue;
        list.push(xs.length); xs.push(x); ys.push(g); zs.push(z);
      }
      this.col[j * this.nx + i] = Int32Array.from(list);
    }
    const n = (this.count = xs.length);
    this.x = Float32Array.from(xs); this.y = Float32Array.from(ys); this.z = Float32Array.from(zs);
    this.link = new Int32Array(n * 8).fill(-1); this.kind = new Uint8Array(n * 8); this.wall = new Float32Array(n);
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) for (const a of this.col[j * this.nx + i]!) {
      for (let d = 0; d < 8; d++) {
        const ii = i + DX[d]!, jj = j + DZ[d]!;
        if (ii < 0 || jj < 0 || ii >= this.nx || jj >= this.nz) continue;
        let best = -1, bk = 0, bd = 9;
        for (const b of this.col[jj * this.nx + ii]!) {
          const dy = this.y[b]! - this.y[a]!;
          const k = this.classify(a, b, dy, d >= 4);
          if (k >= 0 && Math.abs(dy) < bd) { best = b; bk = k; bd = Math.abs(dy); }
        }
        this.link[a * 8 + d] = best; this.kind[a * 8 + d] = bk;
      }
    }
    // Wall proximity makes paths keep to the middle of corridors.
    for (let a = 0; a < n; a++) { let m = 0; for (let d = 0; d < 8; d++) if (this.link[a * 8 + d]! < 0 || this.kind[a * 8 + d]) m++; this.wall[a] = m / 8; }
    this.g = new Float32Array(n); this.from = new Int32Array(n); this.mark = new Int32Array(n); this.closed = new Int32Array(n);
    this.heap = new Int32Array(n * 8); this.hk = new Float32Array(n * 8);
    this.heat = [new Float32Array(n), new Float32Array(n)];
    this.comp = this.components();
  }

  private classify(a: number, b: number, dy: number, diag: boolean): number {
    const w = this.world, ax = this.x[a]!, az = this.z[a]!, bx = this.x[b]!, bz = this.z[b]!, mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const ya = this.y[a]!, yb = this.y[b]!, hi = Math.max(ya, yb);
    if (Math.abs(dy) <= 0.62) {
      const mid = w.groundHeight(mx, mz, hi + MOVE.step, 0.2);
      if (Math.abs(mid - ya) > 0.46 || Math.abs(mid - yb) > 0.46) return -1;
      return w.blocked(mx, mz, Math.max(mid, hi) + MOVE.step - 0.05, hi + HEAD, diag ? R : R - 0.04) ? -1 : 0;
    }
    if (diag) return -1;
    if (w.blocked(mx, mz, hi + MOVE.step, hi + HEAD, R - 0.06)) return -1;
    if (dy < 0) return dy >= -3.4 ? 1 : -1;
    return dy <= MOVE.mantleMax - 0.05 ? 2 : -1;
  }

  private components(): Int32Array {
    // Forward-reachable set from the largest walk component; used to reject isolated roof/prop nodes.
    const comp = new Int32Array(this.count).fill(-1); let best = 0, bestN = 0, id = 0;
    const stack: number[] = [];
    for (let s = 0; s < this.count; s++) {
      if (comp[s]! >= 0) continue;
      let n = 0; stack.push(s); comp[s] = id;
      while (stack.length) { const a = stack.pop()!; n++; for (let d = 0; d < 8; d++) { const b = this.link[a * 8 + d]!; if (b >= 0 && this.kind[a * 8 + d] === 0 && comp[b]! < 0) { comp[b] = id; stack.push(b); } } }
      if (n > bestN) { bestN = n; best = id; } id++;
    }
    for (let a = 0; a < this.count; a++) comp[a] = comp[a] === best ? 1 : 0;
    return comp;
  }

  /** Nearest node to a position on roughly the same level. */
  nearest(x: number, y: number, z: number, mainOnly = false): number {
    const ci = Math.floor((x - BOUNDS.x0) / S), cj = Math.floor((z - BOUNDS.z0) / S);
    let best = -1, bd = 1e9;
    for (let r = 0; r < 7; r++) {
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= this.nx || j >= this.nz) continue;
        for (const a of this.col[j * this.nx + i]!) {
          if (mainOnly && !this.comp[a]) continue;
          const d = Math.hypot(this.x[a]! - x, this.z[a]! - z) + Math.abs(this.y[a]! - y) * 2.5;
          if (d < bd) { bd = d; best = a; }
        }
      }
      if (best >= 0 && bd < r * S + 0.5) break;
    }
    return best;
  }

  private push(n: number, k: number) {
    let i = this.hn++; const h = this.heap, q = this.hk;
    while (i > 0) { const p = (i - 1) >> 1; if (q[p]! <= k) break; h[i] = h[p]!; q[i] = q[p]!; i = p; }
    h[i] = n; q[i] = k;
  }
  private pop(): number {
    const h = this.heap, q = this.hk, top = h[0]!, n = h[--this.hn]!, k = q[this.hn]!; let i = 0;
    for (;;) { let c = i * 2 + 1; if (c >= this.hn) break; if (c + 1 < this.hn && q[c + 1]! < q[c]!) c++; if (q[c]! >= k) break; h[i] = h[c]!; q[i] = q[c]!; i = c; }
    h[i] = n; q[i] = k; return top;
  }

  /** A*. `bias` returns an extra per-metre cost for a node (lane preference, danger). */
  path(start: number, goal: number, bias?: (n: number) => number): number[] | null {
    if (start < 0 || goal < 0) return null;
    const id = ++this.stamp; this.hn = 0;
    const gx = this.x[goal]!, gz = this.z[goal]!;
    this.g[start] = 0; this.mark[start] = id; this.from[start] = -1; this.push(start, 0);
    while (this.hn > 0) {
      const a = this.pop();
      if (a === goal) { const out: number[] = []; for (let c = goal; c >= 0; c = this.from[c]!) out.push(c); return out.reverse(); }
      if (this.closed[a] === id) continue;
      this.closed[a] = id;
      for (let d = 0; d < 8; d++) {
        const b = this.link[a * 8 + d]!; if (b < 0 || this.closed[b] === id) continue;
        const k = this.kind[a * 8 + d]!, len = (d < 4 ? 1 : 1.414) * S;
        const c = this.g[a]! + len * (1 + this.wall[b]! * 0.9 + (bias ? bias(b) : 0)) + (k === 1 ? 1.2 : k === 2 ? 3.5 : 0);
        if (this.mark[b] !== id || c < this.g[b]!) { this.g[b] = c; this.mark[b] = id; this.from[b] = a; this.push(b, c + Math.hypot(this.x[b]! - gx, this.z[b]! - gz)); }
      }
    }
    return null;
  }

  /** Can you walk straight from node a to node b on the grid without leaving walk links? */
  straight(ax: number, ay: number, az: number, b: number): boolean {
    const bx = this.x[b]!, bz = this.z[b]!, d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.45);
    let y = ay;
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, g = this.world.groundHeight(x, z, y + MOVE.step, 0.2);
      if (Math.abs(g - y) > 0.46 || this.world.blocked(x, z, g + MOVE.step, g + 1.5, R - 0.02)) return false;
      y = g;
    }
    return Math.abs(y - this.y[b]!) < 0.6;
  }
  length(path: number[]): number { let l = 0; for (let i = 1; i < path.length; i++) l += Math.hypot(this.x[path[i]!]! - this.x[path[i - 1]!]!, this.y[path[i]!]! - this.y[path[i - 1]!]!, this.z[path[i]!]! - this.z[path[i - 1]!]!); return l; }

  addHeat(team: 0 | 1, x: number, y: number, z: number, amount: number, radius = 5) {
    const h = this.heat[team];
    for (let a = 0; a < this.count; a++) { const d = Math.hypot(this.x[a]! - x, this.z[a]! - z) + Math.abs(this.y[a]! - y); if (d < radius) h[a] = Math.min(3, h[a]! + amount * (1 - d / radius)); }
  }
  decayHeat(f: number) { for (const h of this.heat) for (let a = 0; a < h.length; a++) h[a]! *= f; }
}
