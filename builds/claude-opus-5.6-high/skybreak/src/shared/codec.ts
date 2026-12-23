import { CMD_DT, type ClientMsg, type NetActor, type ServerMsg, type Snapshot } from './protocol';
import { newPlayer, type Cmd, type PlayerSim } from './sim/state';

/**
 * Compact text encoding for real network links (the in-browser worker passes objects directly).
 * Positions travel in centimetres, angles in 1/10000 rad, the owner's own state at 0.1 mm so replays stay exact.
 */
const r = (v: number, k: number): number => Math.round(v * k) / k;
const SELF = (Object.keys(newPlayer(0, 0, 0, 0, 0)) as (keyof PlayerSim)[]).filter((k) => k !== 'slots' && k !== 'ammo');
/** Input angles are quantised before prediction so both ends simulate identical commands. */
export const quantAngle = (v: number): number => r(v, 1e4);
export const quantTime = (v: number): number => r(v, 1e3);

const packActor = (a: NetActor): number[] => [a.id, Math.round(a.x * 100), Math.round(a.y * 100), Math.round(a.z * 100), Math.round(a.vx * 10), Math.round(a.vy * 10), Math.round(a.vz * 10), Math.round(a.yaw * 1000), Math.round(a.pitch * 1000), a.mode, a.f, a.w, ...(a.dummy ? [1] : [])];
const unpackActor = (p: number[]): NetActor => ({ id: p[0]!, x: p[1]! / 100, y: p[2]! / 100, z: p[3]! / 100, vx: p[4]! / 10, vy: p[5]! / 10, vz: p[6]! / 10, yaw: p[7]! / 1000, pitch: p[8]! / 1000, mode: p[9]!, f: p[10]!, w: p[11]!, ...(p[12] ? { dummy: true } : {}) });

const packCmd = (c: Cmd, base: number): number[] => [c.seq - base, r(c.mx, 1e3), r(c.mz, 1e3), Math.round(c.yaw * 1e4), Math.round(c.pitch * 1e4), c.b, c.slot, Math.round(c.vt * 1e3)];

export function encodeClient(m: ClientMsg): string {
  if (m.t !== 'in') return JSON.stringify(m);
  const base = m.cmds[0]?.seq ?? 0;
  return JSON.stringify({ t: 'in', s: base, c: m.cmds.map((c) => packCmd(c, base)) });
}
export function decodeClient(text: string): ClientMsg {
  const m = JSON.parse(text) as { t: string; s?: number; c?: number[][] };
  if (m.t !== 'in') return m as unknown as ClientMsg;
  if (!Array.isArray(m.c) || !Number.isInteger(m.s)) throw new Error('bad input packet');
  return { t: 'in', cmds: m.c.slice(0, 40).map((p) => ({ seq: m.s! + p[0]!, dt: CMD_DT, mx: p[1]!, mz: p[2]!, yaw: p[3]! / 1e4, pitch: p[4]! / 1e4, b: p[5]!, slot: p[6]!, vt: p[7]! / 1e3 })) };
}

export function encodeServer(m: ServerMsg): string {
  if (m.t !== 'snap') return JSON.stringify(m, (_k, v: unknown) => (typeof v === 'number' && !Number.isInteger(v) ? r(v, 1e3) : v));
  const { self, actors, projs, ...rest } = m;
  return JSON.stringify({ ...rest, time: r(m.time, 1e4), actors: actors.map(packActor), projs: projs.map((p) => ({ ...p, x: r(p.x, 100), y: r(p.y, 100), z: r(p.z, 100), vx: r(p.vx, 10), vy: r(p.vy, 10), vz: r(p.vz, 10) })), self: self ? [SELF.map((k) => r(self[k] as number, 1e4)), self.slots.map((s) => (s ? [s.k, s.id, s.r, s.n] : 0)), self.ammo] : null });
}
export function decodeServer(text: string): ServerMsg {
  const m = JSON.parse(text) as { t: string };
  if (m.t !== 'snap') return m as unknown as ServerMsg;
  const w = m as unknown as Omit<Snapshot, 'self' | 'actors'> & { actors: number[][]; self: [number[], (number[] | 0)[], number[]] | null };
  let self: PlayerSim | null = null;
  if (w.self) {
    const [v, sl, ammo] = w.self, o: Record<string, number> = {}; SELF.forEach((k, i) => { o[k] = v[i]!; });
    self = { ...(o as unknown as PlayerSim), slots: sl.map((s) => (s ? { k: s[0] as 0 | 1, id: s[1]!, r: s[2]!, n: s[3]! } : null)), ammo };
  }
  return { ...w, actors: w.actors.map(unpackActor), self };
}
