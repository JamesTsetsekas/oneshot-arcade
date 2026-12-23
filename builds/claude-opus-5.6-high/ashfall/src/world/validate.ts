import type { ZonePlan } from './plan';
import { Nav } from '../sim/nav';

const REQUIRED: Partial<Record<ZonePlan['id'], string[]>> = {
  march: ['refugeGate', 'shrine', 'hunterCamp', 'crater', 'vista', 'tollhouse', 'cryptMouth'],
  archive1: ['landing', 'oubliette', 'stairwell'], archive2: ['landing', 'nave', 'stairwell'], archive3: ['antechamber', 'arena'],
};
/** Returns a list of problems; empty means the seed is playable. */
export function validatePlan(p: ZonePlan): string[] {
  const out: string[] = [];
  const have = new Set(p.nodes.map((n) => n.template));
  for (const r of REQUIRED[p.id] ?? []) if (!have.has(r)) out.push(`missing landmark ${r}`);
  const start = p.points.start;
  if (!start) return [...out, 'no start point'];
  const gates = p.objects.filter((o) => ['gate', 'barricade', 'seal'].includes(o.type));
  const open = new Nav(p);
  const comp = open.compAt(start.x, start.z);
  if (!comp) return [...out, 'start blocked'];
  const reach = (n: Nav, c: number, x: number, z: number, r = 1.6) => { const q = n.nearest(x, z, c, r); return !!q; };
  for (const [k, pt] of Object.entries(p.points)) if (!reach(open, comp, pt.x, pt.z, 1)) out.push(`point ${k} unreachable`);
  for (const o of p.objects) if (!reach(open, comp, o.x, o.z, 2.2)) out.push(`object ${o.id} unreachable`);
  for (const k of p.packs) if (!reach(open, comp, k.x, k.z, 2)) out.push(`pack ${k.id} unreachable`);
  for (const n of p.nodes) if (!reach(open, comp, n.x, n.z, 5)) out.push(`node ${n.template} unreachable`);
  // With every gate shut the critical path up to its first lock must still work, and the lock must actually lock.
  if (gates.length) {
    const shut = new Nav(p);
    for (const g of gates) if (g.type !== 'seal') shut.setBox(g.x, g.z, g.rot, g.hx!, g.hz!, 1);
    shut.rebuild();
    const c = shut.compAt(start.x, start.z);
    if (!c) out.push('start sealed');
    for (const o of p.objects) {
      if (o.type === 'waypoint' && !reach(shut, c, o.x, o.z, 2)) out.push(`waypoint ${o.id} behind a gate`);
      if ((o.type === 'lever' || o.type === 'cage' || o.type === 'camp') && !reach(shut, c, o.x, o.z, 2.2)) out.push(`${o.id} behind its own gate`);
      if (o.type === 'exit' && ['archive1', 'archive2', 'archive3'].includes(o.to ?? '') && p.id !== 'refuge' && o.toPoint === 'start' && reach(shut, c, o.x, o.z, 1.5)) out.push('progress gate can be bypassed');
    }
    for (const k of p.packs) if (k.tag && !reach(shut, c, k.x, k.z, 2)) out.push(`objective ${k.id} behind a gate`);
  }
  for (const e of p.edges) if (p.id !== 'march' && p.nodes[e.a]!.template === p.nodes[e.b]!.template) out.push('repeated adjacent room');
  if (p.id === 'march' || p.id === 'archive1' || p.id === 'archive2') {
    if (!p.edges.some((e) => e.kind === 'loop')) out.push('no loop');
    if (!p.edges.some((e) => e.kind === 'shortcut')) out.push('no shortcut');
    for (const n of p.nodes) {
      const links = p.edges.filter((e) => e.a === n.id || e.b === n.id);
      if (links.length === 1 && links[0]!.kind === 'branch' && !p.objects.some((o) => ['chest', 'camp'].includes(o.type) && (o.x - n.x) ** 2 + (o.z - n.z) ** 2 < 150)) out.push(`dead end ${n.template} has no reward`);
    }
  }
  return out;
}
