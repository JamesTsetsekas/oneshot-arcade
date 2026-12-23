import { CELL } from '../world/plan';
import type { ZonePlan } from '../world/plan';
import { hypot } from '../core/math';

const SQ2 = Math.SQRT2;
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];

/** Half-metre navigation grid with one-cell clearance, components, A*, string pulling and a player flow field. */
export class Nav {
  gw: number; gh: number; solid: Uint8Array; pass: Uint8Array; comp: Int32Array;
  flow: Int32Array; flowStamp: Int32Array; private stamp = 0; private queue: Int32Array;
  private g: Float32Array; private from: Int32Array; private seen: Int32Array; private closed: Int32Array; private run = 0;
  version = 0;
  constructor(plan: Pick<ZonePlan, 'w' | 'h' | 'solid'>) {
    this.gw = plan.w * 2; this.gh = plan.h * 2;
    this.solid = new Uint8Array(plan.solid);
    const n = this.gw * this.gh;
    this.pass = new Uint8Array(n); this.comp = new Int32Array(n); this.flow = new Int32Array(n); this.flowStamp = new Int32Array(n);
    this.queue = new Int32Array(n); this.g = new Float32Array(n); this.from = new Int32Array(n); this.seen = new Int32Array(n); this.closed = new Int32Array(n);
    this.rebuild();
  }
  idx(x: number, z: number) { const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL); return gx < 0 || gz < 0 || gx >= this.gw || gz >= this.gh ? -1 : gz * this.gw + gx; }
  solidAt(x: number, z: number) { const i = this.idx(x, z); return i < 0 ? 1 : this.solid[i]!; }
  walkable(x: number, z: number) { const i = this.idx(x, z); return i >= 0 && this.pass[i] === 1; }
  compAt(x: number, z: number) { const i = this.idx(x, z); return i < 0 ? 0 : this.comp[i]!; }
  /** Component at or just beside a point; actors hugging a wall may stand on an uncleared cell. */
  compNear(x: number, z: number) {
    const c = this.compAt(x, z); if (c) return c;
    for (let r = 1; r <= 4; r++) for (let d = 0; d < 8; d++) { const k = this.compAt(x + DX[d]! * CELL * r, z + DZ[d]! * CELL * r); if (k) return k; }
    return 0;
  }
  /** Set a rotated box solid or free. Call rebuild() after a batch. */
  setBox(x: number, z: number, rot: number, hx: number, hz: number, v: number, saved?: Map<number, number>) {
    const c = Math.cos(rot), s = Math.sin(rot), R = hypot(hx, hz) + CELL;
    for (let gz = Math.max(0, Math.floor((z - R) / CELL)); gz <= Math.min(this.gh - 1, (z + R) / CELL); gz++) for (let gx = Math.max(0, Math.floor((x - R) / CELL)); gx <= Math.min(this.gw - 1, (x + R) / CELL); gx++) {
      const dx = (gx + 0.5) * CELL - x, dz = (gz + 0.5) * CELL - z;
      if (Math.abs(dx * c - dz * s) > hx + 0.1 || Math.abs(dx * s + dz * c) > hz + 0.1) continue;
      const i = gz * this.gw + gx;
      if (v) { if (this.solid[i] === 0) { saved?.set(i, 0); this.solid[i] = v; } } else if (saved?.has(i)) this.solid[i] = 0;
    }
  }
  rebuild() {
    const { gw, gh, solid, pass, comp } = this;
    for (let z = 0; z < gh; z++) for (let x = 0; x < gw; x++) {
      let ok = 1;
      if (x < 1 || z < 1 || x >= gw - 1 || z >= gh - 1) ok = 0;
      else for (let dz = -1; dz <= 1 && ok; dz++) for (let dx = -1; dx <= 1; dx++) if (solid[(z + dz) * gw + x + dx]) { ok = 0; break; }
      pass[z * gw + x] = ok;
    }
    comp.fill(0);
    let c = 0;
    for (let i = 0; i < pass.length; i++) {
      if (!pass[i] || comp[i]) continue;
      c++; let qh = 0, qt = 0; this.queue[qt++] = i; comp[i] = c;
      while (qh < qt) { const k = this.queue[qh++]!; for (let d = 0; d < 4; d++) { const j = k + DX[d]! + DZ[d]! * gw; if (pass[j] && !comp[j]) { comp[j] = c; this.queue[qt++] = j; } } }
    }
    this.version++;
  }
  /** Nearest passable point in component `c` within `maxR` metres. */
  nearest(x: number, z: number, c: number, maxR = 40): { x: number; z: number; d: number } | null {
    const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL), R = Math.ceil(maxR / CELL);
    if (gx >= 0 && gz >= 0 && gx < this.gw && gz < this.gh && this.comp[gz * this.gw + gx] === c) return { x, z, d: 0 };
    let best = Infinity, bx = 0, bz = 0;
    for (let r = 1; r <= R; r++) {
      if (r * CELL > best + CELL) break;
      for (let k = -r; k <= r; k++) for (const [ax, az] of [[k, -r], [k, r], [-r, k], [r, k]] as const) {
        const cx = gx + ax, cz = gz + az;
        if (cx < 0 || cz < 0 || cx >= this.gw || cz >= this.gh || this.comp[cz * this.gw + cx] !== c) continue;
        const px = (cx + 0.5) * CELL, pz = (cz + 0.5) * CELL, d = hypot(px - x, pz - z);
        if (d < best) { best = d; bx = px; bz = pz; }
      }
    }
    return best <= maxR ? { x: bx, z: bz, d: best } : null;
  }
  /** Straight walk test on the clearance grid. */
  clearLine(ax: number, az: number, bx: number, bz: number) { return this.march(ax, az, bx, bz, (i) => this.pass[i] === 1); }
  /** Sight / projectile test: only tall cells block. */
  sight(ax: number, az: number, bx: number, bz: number) { return this.march(ax, az, bx, bz, (i) => this.solid[i] !== 1); }
  private march(ax: number, az: number, bx: number, bz: number, ok: (i: number) => boolean) {
    const d = hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / 0.2));
    for (let k = 0; k <= n; k++) { const i = this.idx(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n); if (i < 0 || !ok(i)) return false; }
    return true;
  }
  /** A* with octile heuristic, then greedy string pulling. */
  path(ax: number, az: number, bx: number, bz: number): { x: number; z: number }[] | null {
    if (this.clearLine(ax, az, bx, bz)) return [{ x: bx, z: bz }];
    const c0 = this.compAt(bx, bz);
    const sIdx = (() => { const i = this.idx(ax, az); if (i >= 0 && this.pass[i]) return i; const p = this.nearest(ax, az, c0, 3); return p ? this.idx(p.x, p.z) : -1; })();
    const eIdx = this.idx(bx, bz);
    if (sIdx < 0 || eIdx < 0 || !this.pass[eIdx] || this.comp[sIdx] !== this.comp[eIdx]) return null;
    const run = ++this.run, { gw, g, from, seen, closed, pass } = this;
    const ex = eIdx % gw, ez = (eIdx / gw) | 0;
    const hf = (i: number) => { const dx = Math.abs((i % gw) - ex), dz = Math.abs(((i / gw) | 0) - ez); return dx + dz + (SQ2 - 2) * Math.min(dx, dz); };
    const heap: number[] = [sIdx], keyOf: number[] = [hf(sIdx)];
    g[sIdx] = 0; seen[sIdx] = run; from[sIdx] = -1;
    const push = (v: number, k: number) => { let i = heap.length; heap.push(v); keyOf.push(k); while (i) { const p = (i - 1) >> 1; if (keyOf[p]! <= k) break; heap[i] = heap[p]!; keyOf[i] = keyOf[p]!; i = p; } heap[i] = v; keyOf[i] = k; };
    const pop = () => { const top = heap[0]!, v = heap.pop()!, k = keyOf.pop()!; const n = heap.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && keyOf[c + 1]! < keyOf[c]!) c++; if (keyOf[c]! >= k) break; heap[i] = heap[c]!; keyOf[i] = keyOf[c]!; i = c; } heap[i] = v; keyOf[i] = k; } return top; };
    let found = false;
    while (heap.length) {
      const i = pop();
      if (i === eIdx) { found = true; break; }
      if (closed[i] === run) continue; closed[i] = run;
      for (let d = 0; d < 8; d++) {
        const j = i + DX[d]! + DZ[d]! * gw;
        if (!pass[j] || closed[j] === run) continue;
        if (d > 3 && (!pass[i + DX[d]!] || !pass[i + DZ[d]! * gw])) continue;
        const ng = g[i]! + (d > 3 ? SQ2 : 1);
        if (seen[j] === run && ng >= g[j]!) continue;
        seen[j] = run; g[j] = ng; from[j] = i; push(j, ng + hf(j));
      }
    }
    if (!found) return null;
    const pts: { x: number; z: number }[] = [{ x: bx, z: bz }];
    for (let i = from[eIdx]!; i >= 0 && i !== sIdx; i = from[i]!) pts.push({ x: ((i % gw) + 0.5) * CELL, z: (((i / gw) | 0) + 0.5) * CELL });
    pts.reverse();
    const out: { x: number; z: number }[] = [];
    let cx = ax, cz = az, k = 0;
    while (k < pts.length) {
      let far = k;
      for (let m = Math.min(pts.length - 1, k + 48); m > k; m--) if (this.clearLine(cx, cz, pts[m]!.x, pts[m]!.z)) { far = m; break; }
      out.push(pts[far]!); cx = pts[far]!.x; cz = pts[far]!.z; k = far + 1;
    }
    return out;
  }
  /** BFS distances (in cells ×10) from the player, bounded by radius. Shared by every pursuing enemy. */
  computeFlow(x: number, z: number, radius: number) {
    const start = (() => { const i = this.idx(x, z); if (i >= 0 && this.pass[i]) return i; for (let r = 1; r <= 3; r++) for (let d = 0; d < 8; d++) { const j = this.idx(x + DX[d]! * CELL * r, z + DZ[d]! * CELL * r); if (j >= 0 && this.pass[j]) return j; } return -1; })();
    if (start < 0) return;
    const s = ++this.stamp, { gw, flow, flowStamp, pass, queue } = this, lim = (radius / CELL) * 10;
    let qh = 0, qt = 0; queue[qt++] = start; flow[start] = 0; flowStamp[start] = s;
    while (qh < qt) {
      const i = queue[qh++]!, f = flow[i]!;
      if (f > lim) continue;
      for (let d = 0; d < 8; d++) {
        const j = i + DX[d]! + DZ[d]! * gw;
        if (!pass[j]) continue;
        if (d > 3 && (!pass[i + DX[d]!] || !pass[i + DZ[d]! * gw])) continue;
        const nf = f + (d > 3 ? 14 : 10);
        if (flowStamp[j] === s && flow[j]! <= nf) continue;
        const fresh = flowStamp[j] !== s;
        flow[j] = nf; flowStamp[j] = s;
        if (fresh && qt < queue.length) queue[qt++] = j;
      }
    }
  }
  /** Direction of steepest descent toward the player, or null when out of the field. */
  flowDir(x: number, z: number): [number, number] | null {
    const i = this.idx(x, z); if (i < 0) return null;
    let best = this.flowStamp[i] === this.stamp ? this.flow[i]! : Infinity, bd = -1;
    for (let d = 0; d < 8; d++) { const j = i + DX[d]! + DZ[d]! * this.gw; if (this.pass[j] && this.flowStamp[j] === this.stamp && this.flow[j]! < best) { best = this.flow[j]!; bd = d; } }
    if (bd < 0) return null;
    const tx = ((i % this.gw) + DX[bd]! + 0.5) * CELL - x, tz = (((i / this.gw) | 0) + DZ[bd]! + 0.5) * CELL - z, l = hypot(tx, tz) || 1;
    return [tx / l, tz / l];
  }
  flowDist(x: number, z: number) { const i = this.idx(x, z); return i >= 0 && this.flowStamp[i] === this.stamp ? (this.flow[i]! / 10) * CELL : Infinity; }
  /** Push a circle out of solid cells. */
  resolve(p: { x: number; z: number }, r: number) {
    for (let it = 0; it < 2; it++) {
      const x0 = Math.floor((p.x - r) / CELL), x1 = Math.floor((p.x + r) / CELL), z0 = Math.floor((p.z - r) / CELL), z1 = Math.floor((p.z + r) / CELL);
      for (let gz = z0; gz <= z1; gz++) for (let gx = x0; gx <= x1; gx++) {
        if (gx >= 0 && gz >= 0 && gx < this.gw && gz < this.gh && !this.solid[gz * this.gw + gx]) continue;
        const nx = Math.max(gx * CELL, Math.min(p.x, (gx + 1) * CELL)), nz = Math.max(gz * CELL, Math.min(p.z, (gz + 1) * CELL));
        const dx = p.x - nx, dz = p.z - nz, d = hypot(dx, dz);
        if (d >= r) continue;
        if (d > 1e-5) { p.x = nx + (dx / d) * r; p.z = nz + (dz / d) * r; }
        else { // centre inside a solid cell: leave by the nearest free side
          const cx = (gx + 0.5) * CELL, cz = (gz + 0.5) * CELL;
          if (Math.abs(p.x - cx) > Math.abs(p.z - cz)) p.x = cx + Math.sign(p.x - cx || 1) * (CELL / 2 + r); else p.z = cz + Math.sign(p.z - cz || 1) * (CELL / 2 + r);
        }
      }
    }
  }
}
