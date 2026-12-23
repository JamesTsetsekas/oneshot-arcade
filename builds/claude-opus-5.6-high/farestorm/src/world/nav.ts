/** Legal-road routing graph: every street plus the Highline, used for par times, guidance and tests. */
import { clamp, lerp, V3 } from "../core/math";
import { City, cum } from "./city";
import { edgePoint, projectEdge, REdge } from "./layout";

export interface NavEdge { id: number; a: number; b: number; len: number; cost: number; road?: REdge; t0: number; t1: number; deck?: V3[]; deckCum?: number[] }
export interface NavLoc { edge: NavEdge; s: number; d: number; lat: number }
export interface Route { dist: number; cost: number; turns: number; pts: V3[] }

export class Nav {
  readonly nodes: { x: number; y: number; z: number; adj: { to: number; edge: NavEdge }[] }[] = [];
  readonly edges: NavEdge[] = [];
  constructor(readonly city: City) {
    const L = city.layout;
    for (const n of L.nodes) this.nodes.push({ x: n.x, y: n.y, z: n.z, adj: [] });
    const split = new Map<REdge, number>();
    const mid = (e: REdge): number => { const p = edgePoint(e, e.len / 2, 0); this.nodes.push({ ...p, adj: [] }); split.set(e, this.nodes.length - 1); return this.nodes.length - 1; };
    const hs = mid(L.v(3, 4)), he = mid(L.h(10, 2));
    const add = (a: number, b: number, len: number, x: Partial<NavEdge>): void => {
      const e: NavEdge = { id: this.edges.length, a, b, len, cost: len, t0: 0, t1: len, ...x };
      this.edges.push(e); this.nodes[a].adj.push({ to: b, edge: e }); this.nodes[b].adj.push({ to: a, edge: e });
    };
    for (const e of L.edges) {
      const k = e.avenue ? 0.94 : 1.04, m = split.get(e);
      if (m === undefined) add(e.a.id, e.b.id, e.len, { road: e, cost: e.len * k });
      else { add(e.a.id, m, e.len / 2, { road: e, t0: 0, t1: e.len / 2, cost: (e.len / 2) * k }); add(m, e.b.id, e.len / 2, { road: e, t0: e.len / 2, t1: e.len, cost: (e.len / 2) * k }); }
    }
    const deck = city.highline.pts, dc = cum(deck), len = dc[dc.length - 1];
    add(hs, he, len, { deck, deckCum: dc, cost: len * 0.72 });
  }
  pointAt(e: NavEdge, s: number, lat = 0): V3 {
    if (e.road) return edgePoint(e.road, e.t0 + clamp(s, 0, e.len), lat);
    const c = e.deckCum!, p = e.deck!; let k = 0; while (k < c.length - 2 && c[k + 1] < s) k++;
    const w = clamp((s - c[k]) / (c[k + 1] - c[k]), 0, 1), dx = (p[k + 1].x - p[k].x) / (c[k + 1] - c[k]), dz = (p[k + 1].z - p[k].z) / (c[k + 1] - c[k]);
    return { x: lerp(p[k].x, p[k + 1].x, w) + dz * lat, y: lerp(p[k].y, p[k + 1].y, w), z: lerp(p[k].z, p[k + 1].z, w) - dx * lat };
  }
  locate(x: number, y: number, z: number): NavLoc {
    let best: NavLoc | null = null;
    for (const e of this.edges) {
      if (e.road) {
        const p = projectEdge(e.road, x, z), t = clamp(p.t, e.t0, e.t1);
        const d = Math.hypot(p.d, p.t - t);
        if (!best || d < best.d) best = { edge: e, s: t - e.t0, d, lat: p.lat };
      } else {
        const P = e.deck!, c = e.deckCum!;
        for (let k = 0; k < P.length - 1; k++) {
          const dx = P[k + 1].x - P[k].x, dz = P[k + 1].z - P[k].z, l2 = dx * dx + dz * dz, w = clamp(((x - P[k].x) * dx + (z - P[k].z) * dz) / l2, 0, 1);
          const h = Math.hypot(P[k].x + dx * w - x, P[k].z + dz * w - z), dy = Math.abs(lerp(P[k].y, P[k + 1].y, w) - y);
          if (dy > 3.5) continue;
          if (h < 9 && (!best || h < best.d + 6)) best = { edge: e, s: c[k] + w * Math.sqrt(l2), d: h, lat: ((x - P[k].x) * dz - (z - P[k].z) * dx) / Math.sqrt(l2) };
        }
      }
    }
    return best!;
  }
  /** Shortest legal route between two located points; `yaw` discourages opening with a U-turn. */
  route(from: { edge: NavEdge; s: number }, to: { edge: NavEdge; s: number }, yaw?: number): Route {
    const N = this.nodes.length, D = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), via = new Int32Array(N).fill(-1), done = new Uint8Array(N);
    const fk = from.edge.cost / from.edge.len, tk = to.edge.cost / to.edge.len;
    let uA = 0, uB = 0;
    if (yaw !== undefined) {
      const p = this.pointAt(from.edge, Math.max(0, from.s - 2)), q = this.pointAt(from.edge, Math.min(from.edge.len, from.s + 2)), f = (q.x - p.x) * Math.sin(yaw) + (q.z - p.z) * Math.cos(yaw);
      if (f > 1.5) uA = 45; else if (f < -1.5) uB = 45;
    }
    D[from.edge.a] = from.s * fk + uA; D[from.edge.b] = (from.edge.len - from.s) * fk + uB;
    for (;;) {
      let u = -1, bd = Infinity;
      for (let k = 0; k < N; k++) if (!done[k] && D[k] < bd) { bd = D[k]; u = k; }
      if (u < 0) break;
      done[u] = 1;
      for (const { to: v, edge } of this.nodes[u].adj) { const nd = bd + edge.cost + 6; if (nd < D[v]) { D[v] = nd; prev[v] = u; via[v] = edge.id; } }
    }
    const viaA = D[to.edge.a] + to.s * tk, viaB = D[to.edge.b] + (to.edge.len - to.s) * tk;
    const chain: { edge: NavEdge; s0: number; s1: number }[] = [];
    const same = from.edge === to.edge, sd = Math.abs(from.s - to.s) * fk + (to.s > from.s ? uB : uA);
    let cost: number;
    if (same && sd <= Math.min(viaA, viaB)) { chain.push({ edge: from.edge, s0: from.s, s1: to.s }); cost = sd; }
    else {
      cost = Math.min(viaA, viaB);
      let n = viaA <= viaB ? to.edge.a : to.edge.b;
      chain.push({ edge: to.edge, s0: n === to.edge.a ? 0 : to.edge.len, s1: to.s });
      while (prev[n] >= 0) { const e = this.edges[via[n]], p = prev[n]; chain.push({ edge: e, s0: e.a === p ? 0 : e.len, s1: e.a === p ? e.len : 0 }); n = p; }
      chain.push({ edge: from.edge, s0: from.s, s1: n === from.edge.a ? 0 : from.edge.len });
      chain.reverse();
    }
    let dist = 0, turns = 0; const pts: V3[] = [];
    let ld: { x: number; z: number } | null = null;
    for (const c of chain) {
      const L = Math.abs(c.s1 - c.s0); dist += L;
      const n = Math.max(1, Math.ceil(L / 10));
      for (let k = pts.length ? 1 : 0; k <= n; k++) pts.push(this.pointAt(c.edge, lerp(c.s0, c.s1, k / n)));
      if (L > 1) { const a = this.pointAt(c.edge, c.s0), b = this.pointAt(c.edge, c.s1), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, d = { x: (b.x - a.x) / l, z: (b.z - a.z) / l }; if (ld && ld.x * d.x + ld.z * d.z < 0.6) turns++; ld = d; }
    }
    return { dist, cost, turns, pts };
  }
  locOf(road: REdge, t: number): { edge: NavEdge; s: number } {
    const e = this.edges.find((k) => k.road === road && t >= k.t0 - 0.01 && t <= k.t1 + 0.01)!;
    return { edge: e, s: t - e.t0 };
  }
}
