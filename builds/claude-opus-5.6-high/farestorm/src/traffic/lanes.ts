/** Lane graph: right-hand traffic, one or two lanes each way, plus the Highline. */
import { clamp, lerp, V3 } from "../core/math";
import { City, resample } from "../world/city";
import { edgePoint, REdge, RNode } from "../world/layout";

export interface Lane {
  id: number; pts: V3[]; len: number; step: number; kind: "road" | "conn" | "deck";
  road?: REdge; dir: 1 | -1; idx: number; count: number; limit: number;
  node?: RNode; /** intersection the lane runs into */
  from?: number; /** connectors: incoming edge slot and turn */ turn?: "left" | "right" | "straight"; axis?: "ns" | "ew";
  exits: Lane[]; mid: V3;
}
export interface LanePose { x: number; y: number; z: number; yaw: number; pitch: number }

export const LANE_LAT = { street: [2.7], avenue: [2.4, 6.7] };
export const SIGNAL_CYCLE = 15;
/** Two-phase signals with an all-red gap; offset per junction gives rolling greens. */
export function signal(n: RNode, t: number): { ns: "g" | "y" | "r"; ew: "g" | "y" | "r" } {
  const p = (t + ((n.i * 3 + n.j * 5) % 15)) % SIGNAL_CYCLE;
  return { ns: p < 5.8 ? "g" : p < 6.8 ? "y" : "r", ew: p >= 7.5 && p < 13.3 ? "g" : p >= 13.3 && p < 14.3 ? "y" : "r" };
}
export const hasSignal = (n: RNode): boolean => n.inc.length === 4 && n.inc.some((k) => k.edge.avenue);

export class LaneGraph {
  readonly lanes: Lane[] = [];
  readonly drivable: Lane[] = [];
  constructor(city: City) {
    const L = city.layout, into = new Map<string, Lane[]>(), outof = new Map<string, Lane[]>();
    const add = (pts: V3[], o: Partial<Lane> & Pick<Lane, "kind" | "dir" | "idx" | "count" | "limit">): Lane => {
      const p = resample(pts, 4); let len = 0; for (let k = 1; k < p.length; k++) len += Math.hypot(p[k].x - p[k - 1].x, p[k].z - p[k - 1].z);
      const l: Lane = { id: this.lanes.length, pts: p, len, step: len / (p.length - 1), exits: [], mid: p[p.length >> 1], ...o };
      this.lanes.push(l); return l;
    };
    const splits = new Map<REdge, { first: Lane[]; second: Lane[] }[]>();
    const ls = L.v(3, 4), le = L.h(10, 2);
    for (const e of L.edges) for (const dir of [1, -1] as const) {
      const lats = e.avenue ? LANE_LAT.avenue : LANE_LAT.street, limit = e.avenue ? 14.5 : 11;
      const t0 = e.padA + 0.5, t1 = e.len - e.padB - 0.5, a = dir > 0 ? t0 : t1, b = dir > 0 ? t1 : t0, node = dir > 0 ? e.b : e.a, start = dir > 0 ? e.a : e.b;
      const line = (s0: number, s1: number, lat: number): V3[] => { const r: V3[] = []; const n = 24; for (let k = 0; k <= n; k++) r.push(edgePoint(e, lerp(s0, s1, k / n), lat * dir)); return r; };
      const mk = (s0: number, s1: number, nd: RNode | undefined): Lane[] => lats.map((lat, idx) => { const l = add(line(s0, s1, lat), { kind: "road", road: e, dir, idx, count: lats.length, limit, node: nd, axis: e.axis === "v" ? "ns" : "ew" }); this.drivable.push(l); return l; });
      if (e === ls || e === le) {
        const m = e.len / 2, first = mk(a, m - dir * 11, undefined), second = mk(m + dir * 11, b, node);
        first.forEach((l, k) => l.exits.push(this.link(add, l, second[k], undefined, "straight")));
        if (!splits.has(e)) splits.set(e, []); splits.get(e)!.push({ first, second });
        into.set(`${node.id}:${e.id}`, second); outof.set(`${start.id}:${e.id}`, first);
      } else { const all = mk(a, b, node); into.set(`${node.id}:${e.id}`, all); outof.set(`${start.id}:${e.id}`, all); }
    }
    for (const n of L.nodes) n.inc.forEach((A, ai) => {
      const inLanes = into.get(`${n.id}:${A.edge.id}`)!;
      n.inc.forEach((B, bi) => {
        if (ai === bi) return;
        const out = outof.get(`${n.id}:${B.edge.id}`)!, c = -A.dx * B.dz + A.dz * B.dx, d = -(A.dx * B.dx + A.dz * B.dz);
        const turn = d > 0.6 ? "straight" : c < 0 ? "right" : "left";
        inLanes.forEach((l, k) => {
          if (turn === "right" && k !== inLanes.length - 1) return;
          if (turn === "left" && k !== 0) return;
          const o = turn === "right" ? out[out.length - 1] : turn === "left" ? out[0] : out[Math.min(k, out.length - 1)];
          l.exits.push(this.link(add, l, o, n, turn, ai));
        });
      });
      // At T-junctions and map corners a lane may have no matching turn: borrow its neighbour's.
      inLanes.forEach((l, k) => { if (!l.exits.length) for (const e of [...inLanes[k ? 0 : inLanes.length - 1].exits]) l.exits.push(this.link(add, l, e.exits[0], n, e.turn, ai)); });
    });
    // Highline: one lane each way, merging into the split streets at either end.
    const D = city.highline.pts.slice(3, -3), off = (lat: number): V3[] => D.map((p, k) => { const a = D[Math.max(0, k - 1)], b = D[Math.min(D.length - 1, k + 1)], l = Math.hypot(b.x - a.x, b.z - a.z); return { x: p.x + ((b.z - a.z) / l) * lat, y: p.y, z: p.z - ((b.x - a.x) / l) * lat }; });
    const fwd = add(off(3.2), { kind: "deck", dir: 1, idx: 0, count: 1, limit: 21 }), back = add(off(-3.2).reverse(), { kind: "deck", dir: -1, idx: 0, count: 1, limit: 21 });
    this.drivable.push(fwd, back);
    for (const s of splits.get(ls)!) { const k = s.first.length - 1; s.first[k].exits.push(this.link(add, s.first[k], fwd, undefined, "right")); back.exits.push(this.link(add, back, s.second[k], undefined, "right")); }
    for (const s of splits.get(le)!) { const k = s.first.length - 1; s.first[k].exits.push(this.link(add, s.first[k], back, undefined, "right")); fwd.exits.push(this.link(add, fwd, s.second[k], undefined, "right")); }
  }
  private link(add: (p: V3[], o: Partial<Lane> & Pick<Lane, "kind" | "dir" | "idx" | "count" | "limit">) => Lane, a: Lane, b: Lane, node: RNode | undefined, turn: Lane["turn"], from?: number): Lane {
    const p0 = a.pts[a.pts.length - 1], q0 = a.pts[a.pts.length - 2], p3 = b.pts[0], q3 = b.pts[1], d = Math.hypot(p3.x - p0.x, p3.z - p0.z), h = d * (turn === "straight" ? 0.33 : 0.42);
    const ua = Math.hypot(p0.x - q0.x, p0.z - q0.z), ub = Math.hypot(q3.x - p3.x, q3.z - p3.z);
    const p1 = { x: p0.x + ((p0.x - q0.x) / ua) * h, z: p0.z + ((p0.z - q0.z) / ua) * h }, p2 = { x: p3.x - ((q3.x - p3.x) / ub) * h, z: p3.z - ((q3.z - p3.z) / ub) * h };
    const pts: V3[] = [];
    for (let k = 0; k <= 12; k++) { const s = k / 12, r = 1 - s; pts.push({ x: r * r * r * p0.x + 3 * r * r * s * p1.x + 3 * r * s * s * p2.x + s * s * s * p3.x, y: lerp(p0.y, p3.y, s), z: r * r * r * p0.z + 3 * r * r * s * p1.z + 3 * r * s * s * p2.z + s * s * s * p3.z }); }
    const l = add(pts, { kind: "conn", dir: 1, idx: 0, count: 1, limit: turn === "straight" ? 12 : 7.5, node, from, turn, axis: a.axis });
    l.exits = [b];
    return l;
  }
}

export function lanePose(l: Lane, s: number, lat: number): LanePose {
  const f = clamp(s / l.step, 0, l.pts.length - 1.001), k = Math.floor(f), w = f - k, p = l.pts[k], q = l.pts[k + 1];
  const dx = q.x - p.x, dz = q.z - p.z, len = Math.hypot(dx, dz) || 1, yaw = Math.atan2(dx, dz);
  return { x: lerp(p.x, q.x, w) + (dz / len) * lat, y: lerp(p.y, q.y, w), z: lerp(p.z, q.z, w) - (dx / len) * lat, yaw, pitch: Math.atan2(q.y - p.y, len) };
}
