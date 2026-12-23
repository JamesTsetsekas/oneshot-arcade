import { NavGrid, N, INF } from '../navigation/navgrid';
import { F_BLOCK, F_BRIDGE, F_BRUSH, F_CHASM, F_RAMP, NODE_SIZE, type MapDef } from './glassRavine';
import { VisionGrid } from './visibility';

export interface MapMetric { metric: string; a: number; b: number; diff: string }

/** Fairness and validity checks shared by the CLI tool and the test suite. */
export function mapReport(map: MapDef): { ascii: string; metrics: MapMetric[]; problems: string[] } {
  const problems: string[] = [];
  const nav = new NavGrid(map);
  for (const e of map.entities) {
    const s = NODE_SIZE[e.kind];
    const i0 = Math.round(e.x - s / 2);
    const j0 = Math.round(e.z - s / 2);
    for (let j = j0; j < j0 + s; j++) for (let i = i0; i < i0 + s; i++) {
      if (map.flags[j * N + i] & (F_BLOCK | F_CHASM)) problems.push(`${e.kind} at ${e.x},${e.z} overlaps blocked terrain`);
    }
    if (e.kind !== 'pod' && e.kind !== 'pylon') nav.setFootprint(i0, j0, s, 9999);
  }
  const by = (side: 0 | 1, role: string) => map.bases.find((b) => b.side === side && b.role === role)!;
  const [s0, s1] = map.starts;
  const len = (a: { x: number; z: number }, b: { x: number; z: number }) => nav.pathLength(a.x, a.z, b.x, b.z);
  const center = map.bases.find((b) => b.role === 'center')!;
  const res = (p: { x: number; z: number }, r: number, kind: string) =>
    map.entities.filter((e) => e.kind === kind && (e.x - p.x) ** 2 + (e.z - p.z) ** 2 < r * r).reduce((t, e) => t + e.amount, 0);
  const sight = (p: { x: number; z: number }) => {
    const v = new VisionGrid(map);
    v.reveal(0, p.x, p.z, 26, v.levelAt(p.x, p.z));
    return v.now[0].reduce((t, c) => t + c, 0);
  };
  const choke = (b: { x: number; z: number }, vert: boolean) => {
    // width of the walkable gap through a ramp's midline
    let w = 0;
    for (let d = -14; d <= 14; d++) {
      const i = Math.floor(vert ? b.x : b.x + d);
      const j = Math.floor(vert ? b.z + d : b.z);
      if ((map.flags[j * N + i] & (F_RAMP | F_BLOCK)) === F_RAMP) w++;
    }
    return w;
  };
  const metrics: MapMetric[] = [];
  const add = (metric: string, a: number, b: number) => {
    const diff = Math.abs(a - b) / Math.max(1, Math.max(a, b));
    metrics.push({ metric, a: Math.round(a * 10) / 10, b: Math.round(b * 10) / 10, diff: `${(diff * 100).toFixed(2)}%` });
    if (diff > 0.03) problems.push(`${metric} differs by ${(diff * 100).toFixed(1)}%`);
    if (a >= INF || b >= INF) problems.push(`${metric} unreachable`);
  };
  add('rush distance', len(s0, s1), len(s1, s0));
  add('natural distance', len(s0, by(0, 'natural')), len(s1, by(1, 'natural')));
  add('own side expansion distance', len(s0, by(0, 'side')), len(s1, by(1, 'side')));
  add('center distance', len(s0, center), len(s1, center));
  add('ore near start', res(s0, 16, 'ore'), res(s1, 16, 'ore'));
  add('flux near start', res(s0, 18, 'vent'), res(s1, 18, 'vent'));
  add('ore near natural', res(by(0, 'natural'), 16, 'ore'), res(by(1, 'natural'), 16, 'ore'));
  add('sight from start', sight(s0), sight(s1));
  add('sight from natural', sight(by(0, 'natural')), sight(by(1, 'natural')));
  add('natural choke width', choke({ x: 50, z: 90.5 }, true), choke({ x: 110, z: 69.5 }, true));
  add('main choke width', choke({ x: 36, z: 114 }, false), choke({ x: 124, z: 46 }, false));

  const rows: string[] = [];
  for (let j = 0; j < N; j += 2) {
    let r = '';
    for (let i = 0; i < N; i += 1) {
      const k = j * N + i;
      const f = map.flags[k];
      const e = map.entities.find((m) => Math.abs(m.x - i - 0.5) < NODE_SIZE[m.kind] / 2 && Math.abs(m.z - j - 0.5) <= Math.max(1, NODE_SIZE[m.kind] / 2));
      const b = map.bases.find((q) => Math.abs(q.x - i - 0.5) < 3 && Math.abs(q.z - j - 0.5) < 3);
      r += e ? { ore: 'o', vent: 'V', pylon: 'W', pod: 'P', barrier: 'B' }[e.kind] : b ? 'H' : f & F_BLOCK ? '#' : f & F_CHASM ? '~' : f & F_BRIDGE ? '=' : f & F_RAMP ? '/' : f & F_BRUSH ? '"' : ['.', ',', '-', '+', '^'][Math.max(0, Math.round(map.level[k]))];
    }
    rows.push(r);
  }
  return { ascii: rows.join('\n'), metrics, problems };
}
