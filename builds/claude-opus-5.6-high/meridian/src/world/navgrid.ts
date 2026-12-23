import { type P2, clamp } from '../core/math';
import { HALF_EXTENT } from './layout';

/** Coarse walkability grid with bounded A* and line-of-sight smoothing, used by anyone who leaves the pavement graph. */
export class NavGrid {
  static readonly CELL = 1;
  readonly n = (HALF_EXTENT * 2) / NavGrid.CELL;
  readonly blocked = new Uint8Array(this.n * this.n);
  private g = new Float32Array(this.n * this.n);
  private from = new Int32Array(this.n * this.n);
  private stamp = new Uint32Array(this.n * this.n);
  private tick = 0;

  idx(x: number, z: number): number {
    const i = clamp(Math.floor((x + HALF_EXTENT) / NavGrid.CELL), 0, this.n - 1), j = clamp(Math.floor((z + HALF_EXTENT) / NavGrid.CELL), 0, this.n - 1);
    return j * this.n + i;
  }
  pos(c: number): P2 { return { x: (c % this.n + 0.5) * NavGrid.CELL - HALF_EXTENT, z: (Math.floor(c / this.n) + 0.5) * NavGrid.CELL - HALF_EXTENT }; }
  free(x: number, z: number): boolean { return !this.blocked[this.idx(x, z)]; }
  nearestFree(x: number, z: number, r = 6): P2 | null {
    if (this.free(x, z)) return { x, z };
    for (let k = 1; k <= r; k++) for (let a = 0; a < 16; a++) {
      const px = x + Math.cos((a / 16) * 6.283) * k, pz = z + Math.sin((a / 16) * 6.283) * k;
      if (this.free(px, pz)) return { x: px, z: pz };
    }
    return null;
  }
  clear(ax: number, az: number, bx: number, bz: number): boolean {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.45);
    for (let i = 0; i <= n; i++) if (this.blocked[this.idx(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)]) return false;
    return true;
  }
  path(ax: number, az: number, bx: number, bz: number, maxExpand = 9000): P2[] | null {
    if (this.clear(ax, az, bx, bz)) return [{ x: bx, z: bz }];
    const s0 = this.nearestFree(ax, az), g0 = this.nearestFree(bx, bz);
    if (!s0 || !g0) return null;
    const start = this.idx(s0.x, s0.z), goal = this.idx(g0.x, g0.z), n = this.n, gx = goal % n, gz = Math.floor(goal / n);
    const tick = ++this.tick, heap: number[] = [], key: number[] = [];
    const push = (c: number, k: number): void => {
      let i = heap.length; heap.push(c); key.push(k);
      while (i > 0) { const p = (i - 1) >> 1; if (key[p]! <= k) break; heap[i] = heap[p]!; key[i] = key[p]!; i = p; }
      heap[i] = c; key[i] = k;
    };
    const pop = (): number => {
      const top = heap[0]!, c = heap.pop()!, k = key.pop()!, len = heap.length;
      if (len) {
        let i = 0;
        for (;;) { let l = i * 2 + 1; if (l >= len) break; if (l + 1 < len && key[l + 1]! < key[l]!) l++; if (key[l]! >= k) break; heap[i] = heap[l]!; key[i] = key[l]!; i = l; }
        heap[i] = c; key[i] = k;
      }
      return top;
    };
    const h = (c: number): number => { const dx = Math.abs((c % n) - gx), dz = Math.abs(Math.floor(c / n) - gz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    this.stamp[start] = tick; this.g[start] = 0; this.from[start] = -1; push(start, h(start));
    let found = -1;
    for (let it = 0; it < maxExpand && heap.length; it++) {
      const c = pop();
      if (c === goal) { found = c; break; }
      const ci = c % n, cj = (c / n) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= n || j >= n) continue;
        const q = j * n + i;
        if (this.blocked[q] || (di && dj && (this.blocked[cj * n + i] || this.blocked[j * n + ci]))) continue;
        const ng = this.g[c]! + (di && dj ? 1.414 : 1);
        if (this.stamp[q] === tick && ng >= this.g[q]!) continue;
        this.stamp[q] = tick; this.g[q] = ng; this.from[q] = c; push(q, ng + h(q) * 1.05);
      }
    }
    if (found < 0) return null;
    const raw: P2[] = [];
    for (let c = found; c >= 0; c = this.from[c]!) raw.push(this.pos(c));
    raw.reverse();
    const out: P2[] = [];
    let i = 0;
    while (i < raw.length - 1) {
      let j = Math.min(raw.length - 1, i + 40);
      while (j > i + 1 && !this.clear(raw[i]!.x, raw[i]!.z, raw[j]!.x, raw[j]!.z)) j--;
      out.push(raw[j]!); i = j;
    }
    out.push({ x: g0.x, z: g0.z });
    return out;
  }
}
