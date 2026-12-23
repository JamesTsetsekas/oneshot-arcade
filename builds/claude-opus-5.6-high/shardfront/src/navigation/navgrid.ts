import { F_BLOCK, F_CHASM, MAP, type MapDef } from '../world/glassRavine';

/**
 * Hierarchical-lite grid navigation: static terrain, dynamic occupancy, connected regions per
 * clearance class and cached flow fields shared by every unit heading to the same place.
 */
export const N = MAP;
const N2 = N * N;
export const INF = 0x3fffffff;
export const SMALL = 1;
export const LARGE = 2;

export interface FlowField {
  key: number;
  cls: number;
  version: number;
  lastUsed: number;
  dist: Int32Array;
  gx: number;
  gz: number;
  target: number;
}

const DI = [1, -1, 0, 0, 1, 1, -1, -1];
const DJ = [0, 0, 1, -1, 1, -1, 1, -1];

export class NavGrid {
  readonly terrain = new Uint8Array(N2);
  /** occupying entity slot + 1, 0 when free */
  readonly occ = new Int32Array(N2);
  /** 0 blocked, 1 passable for small units, 2 passable for large units too */
  readonly clear = new Uint8Array(N2);
  version = 1;
  fieldsBuilt = 0;
  private region: [Int32Array, Int32Array] = [new Int32Array(N2), new Int32Array(N2)];
  private regionVersion = [0, 0];
  private fields = new Map<number, FlowField>();
  private pool: Int32Array[] = [];
  private buckets: Int32Array[] = Array.from({ length: 32 }, () => new Int32Array(4096));
  private bucketLen = new Int32Array(32);
  private queue = new Int32Array(N2);
  private budget = 0;
  private tick = 0;

  constructor(map: MapDef) {
    for (let k = 0; k < N2; k++) this.terrain[k] = map.flags[k] & (F_BLOCK | F_CHASM) ? 1 : 0;
    this.updateClear(0, 0, N, N);
  }

  beginTick(tick: number, budget: number): void {
    this.tick = tick;
    this.budget = budget;
  }

  blockedCell(i: number, j: number): boolean {
    return i < 0 || j < 0 || i >= N || j >= N || this.terrain[j * N + i] !== 0 || this.occ[j * N + i] !== 0;
  }

  /** Localized update: only the touched rectangle plus one ring is recomputed. */
  setFootprint(i0: number, j0: number, size: number, slotPlusOne: number): void {
    for (let j = j0; j < j0 + size; j++) for (let i = i0; i < i0 + size; i++) if (i >= 0 && j >= 0 && i < N && j < N) this.occ[j * N + i] = slotPlusOne;
    this.updateClear(i0 - 1, j0 - 1, i0 + size + 1, j0 + size + 1);
    this.version++;
  }

  private updateClear(i0: number, j0: number, i1: number, j1: number): void {
    for (let j = Math.max(0, j0); j < Math.min(N, j1); j++) {
      for (let i = Math.max(0, i0); i < Math.min(N, i1); i++) {
        let c = 2;
        if (this.blockedCell(i, j)) c = 0;
        else {
          for (let d = 0; d < 8; d++) if (this.blockedCell(i + DI[d], j + DJ[d])) { c = 1; break; }
        }
        this.clear[j * N + i] = c;
      }
    }
  }

  private regions(cls: number): Int32Array {
    const r = this.region[cls - 1];
    if (this.regionVersion[cls - 1] === this.version) return r;
    this.regionVersion[cls - 1] = this.version;
    r.fill(0);
    let label = 0;
    const q = this.queue;
    for (let s = 0; s < N2; s++) {
      if (r[s] || this.clear[s] < cls) continue;
      label++;
      let head = 0;
      let tail = 0;
      q[tail++] = s;
      r[s] = label;
      while (head < tail) {
        const c = q[head++];
        const ci = c % N;
        const cj = (c - ci) / N;
        for (let d = 0; d < 4; d++) {
          const i = ci + DI[d];
          const j = cj + DJ[d];
          if (i < 0 || j < 0 || i >= N || j >= N) continue;
          const k = j * N + i;
          if (!r[k] && this.clear[k] >= cls) { r[k] = label; q[tail++] = k; }
        }
      }
    }
    return r;
  }

  /** Nearest passable cell to (x,z), in the same connected region as (fromX,fromZ) when possible. */
  nearest(x: number, z: number, cls: number, fromX = -1, fromZ = -1, maxR = 60): number {
    const reg = this.regions(cls);
    let want = 0;
    if (fromX >= 0) {
      const f = this.spiral(Math.floor(fromX), Math.floor(fromZ), 6, fromX, fromZ, (k) => this.clear[k] >= cls);
      if (f >= 0) want = reg[f];
    }
    return this.spiral(Math.floor(x), Math.floor(z), maxR, x, z, (k) => this.clear[k] >= cls && (want === 0 || reg[k] === want));
  }

  sameRegion(ax: number, az: number, bx: number, bz: number, cls = SMALL): boolean {
    const reg = this.regions(cls);
    const a = this.nearest(ax, az, cls, -1, -1, 6);
    const b = this.nearest(bx, bz, cls, -1, -1, 6);
    return a >= 0 && b >= 0 && reg[a] === reg[b];
  }

  private spiral(ci: number, cj: number, maxR: number, x: number, z: number, ok: (k: number) => boolean): number {
    let best = -1;
    let bestD = Infinity;
    for (let r = 0; r <= maxR; r++) {
      if (best >= 0 && (r - 1) * (r - 1) > bestD) break;
      for (let j = cj - r; j <= cj + r; j++) {
        if (j < 0 || j >= N) continue;
        const ring = j === cj - r || j === cj + r;
        for (let i = ci - r; i <= ci + r; i += ring ? 1 : Math.max(1, 2 * r)) {
          if (i < 0 || i >= N) continue;
          const k = j * N + i;
          if (!ok(k)) continue;
          const dx = i + 0.5 - x;
          const dz = j + 0.5 - z;
          const d = dx * dx + dz * dz;
          if (d < bestD) { bestD = d; best = k; }
        }
      }
    }
    return best;
  }

  /**
   * Flow field toward a cell, or toward the edge of an occupying entity when `target` (slot+1) is
   * given. Returns null when this tick's build budget is spent; callers simply retry next tick.
   */
  field(gx: number, gz: number, cls: number, target = 0): FlowField | null {
    const key = ((gz * N + gx) * 2 + (cls - 1)) * 2 + (target ? 1 : 0);
    let f = this.fields.get(key);
    if (f && f.version === this.version && f.target === target) { f.lastUsed = this.tick; return f; }
    if (this.budget <= 0) { if (f && f.target === target) { f.lastUsed = this.tick; return f; } return null; }
    this.budget--;
    if (!f) {
      if (this.fields.size >= 90) this.evict();
      f = { key, cls, version: 0, lastUsed: this.tick, dist: this.pool.pop() ?? new Int32Array(N2), gx, gz, target };
      this.fields.set(key, f);
    }
    f.version = this.version;
    f.lastUsed = this.tick;
    f.target = target;
    this.build(f);
    return f;
  }

  private evict(): void {
    let worst: FlowField | null = null;
    for (const f of this.fields.values()) if (!worst || f.lastUsed < worst.lastUsed || (f.lastUsed === worst.lastUsed && f.key < worst.key)) worst = f;
    if (worst) { this.fields.delete(worst.key); this.pool.push(worst.dist); }
  }

  private push(b: number, k: number): void {
    const n = this.bucketLen[b];
    if (n >= this.buckets[b].length) {
      const g = new Int32Array(this.buckets[b].length * 2);
      g.set(this.buckets[b]);
      this.buckets[b] = g;
    }
    this.buckets[b][n] = k;
    this.bucketLen[b] = n + 1;
  }

  /** Dial's algorithm: integer costs, circular buckets. */
  private build(f: FlowField): void {
    this.fieldsBuilt++;
    const { dist, cls } = f;
    const clear = this.clear;
    dist.fill(INF);
    this.bucketLen.fill(0);
    let pending = 0;
    if (f.target) {
      for (let k = 0; k < N2; k++) {
        if (this.occ[k] !== f.target) continue;
        dist[k] = 0; this.push(0, k); pending++;
        // Large units stop one ring further out, so seed that ring for them as well.
        if (cls === LARGE) for (let d = 0; d < 8; d++) {
          const q = k + DI[d] + DJ[d] * N;
          if (q >= 0 && q < N2 && clear[q] > 0 && dist[q] !== 0) { dist[q] = 0; this.push(0, q); pending++; }
        }
      }
    }
    if (!pending) { const k = f.gz * N + f.gx; dist[k] = 0; this.push(0, k); pending = 1; }
    for (let cost = 0; pending > 0; cost++) {
      const b = cost & 31;
      while (this.bucketLen[b] > 0) {
        const k = this.buckets[b][--this.bucketLen[b]];
        pending--;
        if (dist[k] !== cost) continue;
        const i = k % N;
        const j = (k - i) / N;
        for (let d = 0; d < 8; d++) {
          const a = i + DI[d];
          const c = j + DJ[d];
          if (a < 0 || c < 0 || a >= N || c >= N) continue;
          const q = c * N + a;
          if (clear[q] < cls) continue;
          let step = 10;
          if (d > 3) {
            if (clear[j * N + a] === 0 || clear[c * N + i] === 0) { if (dist[k] !== 0 || !f.target) continue; }
            step = 14;
          }
          if (clear[q] === 1) step += 5; // keep a little distance from walls
          const nd = cost + step;
          if (nd < dist[q]) { dist[q] = nd; this.push(nd & 31, q); pending++; }
        }
      }
    }
  }

  /** Picks a far, straight-line-visible point along the field: cheap string pulling. */
  waypoint(f: FlowField, x: number, z: number, out: { x: number; z: number }): boolean {
    let i = Math.floor(x);
    let j = Math.floor(z);
    if (i < 0 || j < 0 || i >= N || j >= N) return false;
    let k = j * N + i;
    if (f.dist[k] >= INF) {
      k = this.spiral(i, j, 4, x, z, (q) => f.dist[q] < INF);
      if (k < 0) return false;
      i = k % N;
      j = (k - i) / N;
      out.x = i + 0.5;
      out.z = j + 0.5;
      return true;
    }
    let bx = i + 0.5;
    let bz = j + 0.5;
    for (let step = 0; step < 14; step++) {
      let best = f.dist[k];
      let bk = -1;
      for (let d = 0; d < 8; d++) {
        const a = i + DI[d];
        const c = j + DJ[d];
        if (a < 0 || c < 0 || a >= N || c >= N) continue;
        const q = c * N + a;
        if (f.dist[q] >= best) continue;
        if (d > 3 && (this.clear[j * N + a] === 0 || this.clear[c * N + i] === 0)) continue;
        best = f.dist[q];
        bk = q;
      }
      if (bk < 0 || best === 0 && f.target) break;
      const ni = bk % N;
      const nj = (bk - ni) / N;
      if (step > 0 && !this.los(x, z, ni + 0.5, nj + 0.5, f.cls)) break;
      i = ni;
      j = nj;
      k = bk;
      bx = i + 0.5;
      bz = j + 0.5;
    }
    out.x = bx;
    out.z = bz;
    return true;
  }

  /** Walkable straight line for a unit of the given clearance class. */
  los(x0: number, z0: number, x1: number, z1: number, cls: number): boolean {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < 0.001) return true;
    const steps = Math.ceil(d * 2);
    const px = (-dz / d) * 0.45;
    const pz = (dx / d) * 0.45;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const x = x0 + dx * t;
      const z = z0 + dz * t;
      if (cls === LARGE) {
        if (this.at(x, z) < 2) return false;
      } else if (this.at(x + px, z + pz) < 1 || this.at(x - px, z - pz) < 1) return false;
    }
    return true;
  }

  private at(x: number, z: number): number {
    const i = Math.floor(x);
    const j = Math.floor(z);
    return i < 0 || j < 0 || i >= N || j >= N ? 0 : this.clear[j * N + i];
  }

  /** Path length in world units, for map validation and AI distance estimates. */
  pathLength(ax: number, az: number, bx: number, bz: number, cls = SMALL): number {
    const g = this.nearest(bx, bz, cls);
    const s = this.nearest(ax, az, cls);
    if (g < 0 || s < 0) return INF;
    const f: FlowField = { key: -1, cls, version: 0, lastUsed: 0, dist: new Int32Array(N2), gx: g % N, gz: Math.floor(g / N), target: 0 };
    this.build(f);
    return f.dist[s] >= INF ? INF : f.dist[s] / 10;
  }
}
