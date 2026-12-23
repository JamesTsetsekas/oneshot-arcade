import { type P2, dist2, segClosest } from '../core/math';
import { CANAL, EDGES, NODES, ROAD, SIDEWALK, type RoadClass } from './layout';

export interface RoadArm { edge: number; to: number; dx: number; dz: number; half: number; angle: number; cut: number }
export interface RoadNode { idx: number; id: string; x: number; z: number; arms: RoadArm[]; signal: boolean; corners: Corner[] }
/** The kerb line between arm a (its left side) and the next arm counter-clockwise b (its right side). */
export interface Corner { a: number; b: number; pts: P2[] }
export interface RoadEdge {
  idx: number; a: number; b: number; cls: RoadClass; name: string; half: number;
  len: number; dx: number; dz: number; cutA: number; cutB: number; speed: number;
}
export interface LanePath {
  id: number; kind: 'lane' | 'turn'; pts: Float32Array; cum: Float32Array; len: number; next: number[];
  edge: number; node: number; speed: number; laneIdx: number; turn: 'straight' | 'left' | 'right' | 'none';
  arm: number; conflicts: number[];
}
export interface PedNode { x: number; z: number; links: PedLink[] }
export interface PedLink { to: number; kind: 'walk' | 'cross'; node: number; arm: number; len: number }
export interface ParkingSpot { x: number; z: number; yaw: number }

/** Kerbs the player needs: the depot forecourt and the two First Shift stops. */
const KEEP_CLEAR = [{ x: -183.7, z: -232, r: 34 }, { x: -61.6, z: -128, r: 10 }, { x: -395.7, z: 338, r: 10 }];
const CORNER_R = 5;
const CROSS = 4.4; // crosswalk plus stop-line depth

export function distToCanal(x: number, z: number): number {
  return Math.min(
    segClosest(CANAL[0].x, CANAL[0].z, CANAL[1].x, CANAL[1].z, x, z).d,
    segClosest(CANAL[1].x, CANAL[1].z, CANAL[2].x, CANAL[2].z, x, z).d,
  );
}

export class RoadGraph {
  nodes: RoadNode[] = [];
  edges: RoadEdge[] = [];
  paths: LanePath[] = [];
  /** Closed kerb polygons, counter-clockwise for city blocks; the last one (negative area) is the outside. */
  faces: P2[][] = [];
  peds: PedNode[] = [];
  parking: ParkingSpot[] = [];
  private byId = new Map<string, number>();
  private laneByEdgeDir = new Map<string, number[]>();

  constructor() {
    NODES.forEach((d, idx) => { this.byId.set(d.id, idx); this.nodes.push({ idx, id: d.id, x: d.x, z: d.z, arms: [], signal: false, corners: [] }); });
    for (const e of EDGES) {
      const a = this.byId.get(e.a)!, b = this.byId.get(e.b)!;
      const A = this.nodes[a]!, B = this.nodes[b]!, len = dist2(A.x, A.z, B.x, B.z), R = ROAD[e.cls];
      const dx = (B.x - A.x) / len, dz = (B.z - A.z) / len, idx = this.edges.length;
      this.edges.push({ idx, a, b, cls: e.cls, name: e.name, half: R.half, len, dx, dz, cutA: 0, cutB: 0, speed: R.speed });
      A.arms.push({ edge: idx, to: b, dx, dz, half: R.half, angle: Math.atan2(dz, dx), cut: 0 });
      B.arms.push({ edge: idx, to: a, dx: -dx, dz: -dz, half: R.half, angle: Math.atan2(-dz, -dx), cut: 0 });
    }
    for (const n of this.nodes) this.buildNode(n);
    this.buildFaces();
    this.buildLanes();
    this.buildPeds();
    this.buildParking();
  }

  node(id: string): RoadNode { return this.nodes[this.byId.get(id)!]!; }

  private buildNode(n: RoadNode): void {
    n.arms.sort((p, q) => p.angle - q.angle);
    const k = n.arms.length, raw: { i: P2; ta: number; tb: number; T: number; straight: boolean }[] = [];
    for (let i = 0; i < k; i++) {
      const a = n.arms[i]!, b = n.arms[(i + 1) % k]!;
      let ang = b.angle - a.angle;
      if (ang <= 0) ang += Math.PI * 2;
      const pa = { x: n.x - a.dz * a.half, z: n.z + a.dx * a.half };
      const pb = { x: n.x + b.dz * b.half, z: n.z - b.dx * b.half };
      const den = a.dx * b.dz - a.dz * b.dx;
      if (Math.abs(ang - Math.PI) < 0.25 || Math.abs(den) < 0.05) {
        raw.push({ i: pa, ta: 0, tb: 0, T: 0, straight: true });
      } else {
        const ta = ((pb.x - pa.x) * b.dz - (pb.z - pa.z) * b.dx) / den;
        const ix = pa.x + a.dx * ta, iz = pa.z + a.dz * ta;
        const tb = (ix - pb.x) * b.dx + (iz - pb.z) * b.dz;
        const th = ang > Math.PI ? Math.PI * 2 - ang : ang;
        const T = CORNER_R / Math.tan(th / 2);
        raw.push({ i: { x: ix, z: iz }, ta, tb, T, straight: false });
        a.cut = Math.max(a.cut, ta + T); b.cut = Math.max(b.cut, tb + T);
      }
    }
    for (const a of n.arms) {
      a.cut = Math.max(a.cut, 5);
      const e = this.edges[a.edge]!;
      if (e.a === n.idx) e.cutA = a.cut; else e.cutB = a.cut;
    }
    for (let i = 0; i < k; i++) {
      const a = n.arms[i]!, b = n.arms[(i + 1) % k]!, r = raw[i]!;
      const pts: P2[] = [{ x: n.x - a.dz * a.half + a.dx * a.cut, z: n.z + a.dx * a.half + a.dz * a.cut }];
      if (!r.straight) {
        const s0 = { x: r.i.x + a.dx * r.T, z: r.i.z + a.dz * r.T }, s1 = { x: r.i.x + b.dx * r.T, z: r.i.z + b.dz * r.T };
        for (let q = 0; q <= 7; q++) {
          const t = q / 7, u = 1 - t;
          // Rational quadratic through the tangent points gives a near-circular kerb.
          const w = 0.72, d = u * u + 2 * u * t * w + t * t;
          pts.push({ x: (u * u * s0.x + 2 * u * t * w * r.i.x + t * t * s1.x) / d, z: (u * u * s0.z + 2 * u * t * w * r.i.z + t * t * s1.z) / d });
        }
      }
      pts.push({ x: n.x + b.dz * b.half + b.dx * b.cut, z: n.z - b.dx * b.half + b.dz * b.cut });
      n.corners.push({ a: i, b: (i + 1) % k, pts: dedupe(pts) });
    }
    const main = n.arms.filter((a) => { const c = this.edges[a.edge]!.cls; return c === 'avenue' || c === 'arterial'; }).length;
    n.signal = k >= 3 && (main >= 1 || (k === 4 && n.x > -80));
  }

  private buildFaces(): void {
    const seen = new Set<string>();
    for (const e of this.edges) for (const dir of [0, 1]) {
      let u = dir ? e.b : e.a, v = dir ? e.a : e.b;
      if (seen.has(`${u}>${v}`)) continue;
      const poly: P2[] = [];
      for (let guard = 0; guard < 200 && !seen.has(`${u}>${v}`); guard++) {
        seen.add(`${u}>${v}`);
        const V = this.nodes[v]!, k = V.arms.length;
        const bi = V.arms.findIndex((a) => a.to === u);
        const ai = (bi - 1 + k) % k; // next arm clockwise keeps the face on our left
        const corner = V.corners[ai]!;
        for (let i = corner.pts.length - 1; i >= 0; i--) poly.push(corner.pts[i]!);
        u = v; v = V.arms[ai]!.to;
      }
      this.faces.push(dedupe(poly));
    }
    const area = (p: P2[]): number => p.reduce((s, q, i) => { const o = p[(i + 1) % p.length]!; return s + q.x * o.z - o.x * q.z; }, 0);
    this.faces.sort((a, b) => area(b) - area(a));
  }

  private addPath(p: Omit<LanePath, 'id' | 'cum' | 'len' | 'next' | 'conflicts' | 'pts'>, pts: number[]): LanePath {
    const cum = new Float32Array(pts.length / 2);
    for (let i = 1; i < cum.length; i++) cum[i] = cum[i - 1]! + dist2(pts[i * 2]!, pts[i * 2 + 1]!, pts[i * 2 - 2]!, pts[i * 2 - 1]!);
    const path: LanePath = { ...p, id: this.paths.length, pts: new Float32Array(pts), cum, len: cum[cum.length - 1]!, next: [], conflicts: [] };
    this.paths.push(path);
    return path;
  }

  private buildLanes(): void {
    for (const e of this.edges) for (const dir of [0, 1]) {
      const from = this.nodes[dir ? e.b : e.a]!, to = this.nodes[dir ? e.a : e.b]!;
      const dx = dir ? -e.dx : e.dx, dz = dir ? -e.dz : e.dz;
      const c0 = (dir ? e.cutB : e.cutA) + CROSS, c1 = (dir ? e.cutA : e.cutB) + CROSS;
      const ids: number[] = [];
      ROAD[e.cls].lanes.forEach((off, laneIdx) => {
        const ox = dz * off, oz = -dx * off; // right-hand side of travel
        ids.push(this.addPath({ kind: 'lane', edge: e.idx, node: to.idx, speed: e.speed, laneIdx, turn: 'none', arm: to.arms.findIndex((a) => a.edge === e.idx) },
          [from.x + dx * c0 + ox, from.z + dz * c0 + oz, to.x - dx * c1 + ox, to.z - dz * c1 + oz]).id);
      });
      this.laneByEdgeDir.set(`${from.idx}>${to.idx}`, ids);
    }
    for (const n of this.nodes) {
      const turns: LanePath[] = [];
      const join = (armIdx: number, out: RoadArm, inId: number, outId: number, laneIdx: number, turn: 'straight' | 'left' | 'right'): void => {
        const I = this.paths[inId]!, O = this.paths[outId]!, m = I.pts.length, inArm = n.arms[armIdx]!, hx = -inArm.dx, hz = -inArm.dz;
        const ax = I.pts[m - 2]!, az = I.pts[m - 1]!, bx = O.pts[0]!, bz = O.pts[1]!;
        const d = dist2(ax, az, bx, bz) * (turn === 'straight' ? 0.33 : 0.42), pts: number[] = [];
        for (let q = 0; q <= 10; q++) {
          const t = q / 10, u = 1 - t, b0 = u * u * u, b1 = 3 * u * u * t, b2 = 3 * u * t * t, b3 = t * t * t;
          pts.push(b0 * ax + b1 * (ax + hx * d) + b2 * (bx - out.dx * d) + b3 * bx, b0 * az + b1 * (az + hz * d) + b2 * (bz - out.dz * d) + b3 * bz);
        }
        const t = this.addPath({ kind: 'turn', edge: -1, node: n.idx, speed: turn === 'straight' ? 11 : turn === 'left' ? 6.5 : 5, laneIdx, turn, arm: armIdx }, pts);
        t.next.push(O.id); I.next.push(t.id); turns.push(t);
      };
      n.arms.forEach((inArm, armIdx) => {
        const ins = this.lanesBetween(inArm.to, n.idx);
        for (const out of n.arms) {
          if (out === inArm && n.arms.length > 1) continue;
          const outs = this.lanesBetween(n.idx, out.to);
          const hx = -inArm.dx, hz = -inArm.dz;
          const cross = hx * out.dz - hz * out.dx, dot = hx * out.dx + hz * out.dz;
          const turn = dot > 0.7 ? 'straight' : cross > 0 ? 'left' : 'right';
          const pairs: [number, number][] = turn === 'left' || (n.arms.length === 2 && turn !== 'right') ? [[0, 0]]
            : turn === 'right' ? [[ins.length - 1, outs.length - 1]]
            : ins.map((_, i): [number, number] => [i, Math.min(i, outs.length - 1)]);
          if (n.arms.length === 2 && ins.length > 1 && outs.length > 1) { pairs.length = 0; ins.forEach((_, i) => pairs.push([i, i])); }
          for (const [i, o] of pairs) join(armIdx, out, ins[i]!, outs[o]!, i, turn);
        }
      });
      // Lane drops and gains: every lane must have somewhere to go and somewhere to come from.
      const steer = (inArm: RoadArm, out: RoadArm): 'straight' | 'left' | 'right' => (-inArm.dx * out.dx - inArm.dz * out.dz > 0.7 ? 'straight' : -inArm.dx * out.dz + inArm.dz * out.dx > 0 ? 'left' : 'right');
      n.arms.forEach((arm, armIdx) => this.lanesBetween(arm.to, n.idx).forEach((id, i) => {
        if (this.paths[id]!.next.length) return;
        const out = [...n.arms].filter((o) => o !== arm).sort((p, q) => rank(steer(arm, p), i) - rank(steer(arm, q), i))[0]!;
        const outs = this.lanesBetween(n.idx, out.to);
        join(armIdx, out, id, outs[Math.min(i, outs.length - 1)]!, i, steer(arm, out));
      }));
      n.arms.forEach((out) => this.lanesBetween(n.idx, out.to).forEach((id, i) => {
        if (turns.some((t) => t.next.includes(id))) return;
        const arm = [...n.arms].filter((o) => o !== out).sort((p, q) => rank(steer(p, out), i) - rank(steer(q, out), i))[0]!;
        const ins = this.lanesBetween(arm.to, n.idx);
        join(n.arms.indexOf(arm), out, ins[Math.min(i, ins.length - 1)]!, id, Math.min(i, ins.length - 1), steer(arm, out));
      }));
      function rank(t: 'straight' | 'left' | 'right', lane: number): number { return t === 'straight' ? 0 : (t === 'right') === lane > 0 ? 1 : 2; }
      for (const p of turns) for (const q of turns) {
        if (p.id >= q.id || p.arm === q.arm) continue;
        let hit = false;
        for (let i = 0; i < p.pts.length && !hit; i += 2) for (let j = 0; j < q.pts.length; j += 2) {
          if (dist2(p.pts[i]!, p.pts[i + 1]!, q.pts[j]!, q.pts[j + 1]!) < 2.7) { hit = true; break; }
        }
        if (hit) { p.conflicts.push(q.id); q.conflicts.push(p.id); }
      }
    }
  }
  lanesBetween(a: number, b: number): number[] { return this.laneByEdgeDir.get(`${a}>${b}`) ?? []; }

  private buildPeds(): void {
    const key = new Map<string, number>();
    const add = (x: number, z: number): number => { this.peds.push({ x, z, links: [] }); return this.peds.length - 1; };
    const link = (a: number, b: number, kind: 'walk' | 'cross', node = -1, arm = -1): void => {
      const A = this.peds[a]!, B = this.peds[b]!, len = dist2(A.x, A.z, B.x, B.z);
      A.links.push({ to: b, kind, node, arm, len }); B.links.push({ to: a, kind, node, arm, len });
    };
    for (const n of this.nodes) {
      n.arms.forEach((a, i) => {
        const t = a.cut + 2.1, w = a.half + SIDEWALK * 0.5;
        const L = add(n.x + a.dx * t - a.dz * w, n.z + a.dz * t + a.dx * w);
        const R = add(n.x + a.dx * t + a.dz * w, n.z + a.dz * t - a.dx * w);
        key.set(`${n.idx}:${a.to}:L`, L); key.set(`${n.idx}:${a.to}:R`, R);
        link(L, R, 'cross', n.idx, i);
      });
      n.corners.forEach((c) => link(key.get(`${n.idx}:${n.arms[c.a]!.to}:L`)!, key.get(`${n.idx}:${n.arms[c.b]!.to}:R`)!, 'walk'));
    }
    for (const e of this.edges) {
      link(key.get(`${e.a}:${e.b}:L`)!, key.get(`${e.b}:${e.a}:R`)!, 'walk');
      link(key.get(`${e.a}:${e.b}:R`)!, key.get(`${e.b}:${e.a}:L`)!, 'walk');
    }
  }

  private buildParking(): void {
    for (const e of this.edges) {
      if (!ROAD[e.cls].parking) continue;
      const A = this.nodes[e.a]!;
      for (let t = e.cutA + 13; t < e.len - e.cutB - 13; t += 6.6) for (const side of [1, -1]) {
        const off = (e.half - 1.25) * side, x = A.x + e.dx * t + e.dz * off, z = A.z + e.dz * t - e.dx * off;
        if (distToCanal(x, z) < 30) continue;
        if (KEEP_CLEAR.some((k) => Math.hypot(x - k.x, z - k.z) < k.r)) continue;
        this.parking.push({ x, z, yaw: Math.atan2(e.dx * side, e.dz * side) });
      }
    }
  }

  nearestEdge(x: number, z: number): { edge: RoadEdge; t: number; d: number } {
    let best = this.edges[0]!, bt = 0, bd = Infinity;
    for (const e of this.edges) {
      const A = this.nodes[e.a]!, B = this.nodes[e.b]!, r = segClosest(A.x, A.z, B.x, B.z, x, z);
      if (r.d < bd) { bd = r.d; best = e; bt = r.t * e.len; }
    }
    return { edge: best, t: bt, d: bd };
  }

  /** Shortest node route between two world points; returns centre-line way points including both projections. */
  route(from: P2, to: P2, blocked?: Set<number>): { pts: P2[]; nodes: number[]; length: number } {
    const s = this.nearestEdge(from.x, from.z), g = this.nearestEdge(to.x, to.z);
    const at = (e: RoadEdge, t: number): P2 => ({ x: this.nodes[e.a]!.x + e.dx * t, z: this.nodes[e.a]!.z + e.dz * t });
    const ps = at(s.edge, s.t), pg = at(g.edge, g.t);
    if (s.edge === g.edge) return { pts: [ps, pg], nodes: [], length: Math.abs(s.t - g.t) };
    const N = this.nodes.length, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
    dist[s.edge.a] = s.t; dist[s.edge.b] = s.edge.len - s.t;
    for (;;) {
      let u = -1, bd = Infinity;
      for (let i = 0; i < N; i++) if (!done[i] && dist[i]! < bd) { bd = dist[i]!; u = i; }
      if (u < 0) break;
      done[u] = 1;
      for (const a of this.nodes[u]!.arms) {
        if (blocked?.has(a.edge)) continue;
        const nd = bd + this.edges[a.edge]!.len;
        if (nd < dist[a.to]!) { dist[a.to] = nd; prev[a.to] = u; }
      }
    }
    const da = dist[g.edge.a]! + g.t, db = dist[g.edge.b]! + g.edge.len - g.t;
    const nodes: number[] = [];
    for (let u = da < db ? g.edge.a : g.edge.b; u >= 0; u = prev[u]!) nodes.push(u);
    nodes.reverse();
    return { pts: [ps, ...nodes.map((i) => ({ x: this.nodes[i]!.x, z: this.nodes[i]!.z })), pg], nodes, length: Math.min(da, db) };
  }

  /** Offsets a centre-line route onto the right-hand lane and rounds the corners, for AI drivers. */
  driveLine(pts: P2[], offset = 2.6): P2[] {
    const out: P2[] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!, q = pts[i + 1], o = pts[i - 1];
      const dir = (a: P2, b: P2): P2 => { const l = dist2(a.x, a.z, b.x, b.z) || 1; return { x: (b.x - a.x) / l, z: (b.z - a.z) / l }; };
      const din = o ? dir(o, p) : dir(p, q!), dout = q ? dir(p, q) : din;
      if (!o || !q) { out.push({ x: p.x + din.z * offset, z: p.z - din.x * offset }); continue; }
      const back = Math.min(11, dist2(o.x, o.z, p.x, p.z) * 0.45), fwd = Math.min(11, dist2(p.x, p.z, q.x, q.z) * 0.45);
      const a = { x: p.x - din.x * back + din.z * offset, z: p.z - din.z * back - din.x * offset };
      const b = { x: p.x + dout.x * fwd + dout.z * offset, z: p.z + dout.z * fwd - dout.x * offset };
      const m = { x: p.x + (din.z + dout.z) * offset * 0.5, z: p.z - (din.x + dout.x) * offset * 0.5 };
      for (let k = 0; k <= 5; k++) { const t = k / 5, u = 1 - t; out.push({ x: u * u * a.x + 2 * u * t * m.x + t * t * b.x, z: u * u * a.z + 2 * u * t * m.z + t * t * b.z }); }
    }
    return out;
  }
}

function dedupe(p: P2[]): P2[] {
  const o: P2[] = [];
  for (const q of p) { const l = o[o.length - 1]; if (!l || dist2(l.x, l.z, q.x, q.z) > 0.02) o.push(q); }
  while (o.length > 2 && dist2(o[0]!.x, o[0]!.z, o[o.length - 1]!.x, o[o.length - 1]!.z) <= 0.02) o.pop();
  return o;
}

export function samplePath(p: LanePath, s: number, out: { x: number; z: number; dx: number; dz: number }): typeof out {
  const n = p.cum.length;
  let i = 1;
  while (i < n - 1 && p.cum[i]! < s) i++;
  const a = p.cum[i - 1]!, b = p.cum[i]!, t = Math.max(0, Math.min(1, (s - a) / (b - a || 1)));
  const ax = p.pts[i * 2 - 2]!, az = p.pts[i * 2 - 1]!, bx = p.pts[i * 2]!, bz = p.pts[i * 2 + 1]!, l = b - a || 1;
  out.x = ax + (bx - ax) * t; out.z = az + (bz - az) * t; out.dx = (bx - ax) / l; out.dz = (bz - az) / l;
  return out;
}

export type Phase = 'green' | 'yellow' | 'red';
/** Globally synchronised signals: arms are grouped by axis; missions may only *request* a phase via `hold`. */
export class Signals {
  time = 0;
  static readonly CYCLE = 34;
  constructor(private g: RoadGraph) {}
  update(dt: number): void { this.time += dt; }
  static group(a: RoadArm): number { return Math.abs(a.dx) > Math.abs(a.dz) ? 0 : 1; }
  /** Seconds into this node's cycle; offset gives a rough green wave. */
  private local(n: RoadNode): number { return (this.time + (n.x + n.z) / 24 + 1000) % Signals.CYCLE; }
  vehicle(node: number, arm: number): Phase {
    const n = this.g.nodes[node]!;
    const t = (this.local(n) + (Signals.group(n.arms[arm]!) ? Signals.CYCLE / 2 : 0)) % Signals.CYCLE;
    return t < 12 ? 'green' : t < 14.5 ? 'yellow' : 'red';
  }
  /** Pedestrians may start crossing an arm while traffic on that arm is held. */
  walk(node: number, arm: number): boolean {
    const n = this.g.nodes[node]!;
    if (!n.signal) return true;
    const t = (this.local(n) + (Signals.group(n.arms[arm]!) ? Signals.CYCLE / 2 : 0)) % Signals.CYCLE;
    return t > 16 && t < 25;
  }
}
