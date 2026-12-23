import { decodeClient, decodeServer, encodeClient, encodeServer } from '../src/shared/codec';
import { Match, type Actor, type MatchOptions } from '../src/server/match';
import { TICK, type GameEvent, type ServerMsg } from '../src/shared/protocol';
import { newPlayer, MODE, type Cmd, type PlayerSim } from '../src/shared/sim/state';
import type { Stack } from '../src/shared/content/items';
import { buildWorld } from '../src/shared/world/layout';
import { NavGrid } from '../src/shared/world/nav';
import { NetClient } from '../src/client/netclient';
import type { Transport } from '../src/client/transport';
import type { ClientMsg } from '../src/shared/protocol';
import { Room } from '../src/server/room';

export const world = buildWorld();
let nav: NavGrid | null = null;
export const getNav = (): NavGrid => (nav ??= new NavGrid(world));

export const cmd = (o: Partial<Cmd> = {}): Cmd => ({ seq: 0, dt: 1 / 60, mx: 0, mz: 0, yaw: 0, pitch: 0, b: 0, slot: 0, vt: 0, ...o });
/** Flat, open, dry ground used as a laboratory floor: the paved strip of the staging pier. */
export const pier = world.layout.pier;
export const onPier = (lx: number, lz: number): { x: number; y: number; z: number } => {
  const c = Math.cos(pier.yaw), s = Math.sin(pier.yaw);
  return { x: pier.x + lx * c + lz * s, y: pier.y + 0.04, z: pier.z - lx * s + lz * c };
};
export function player(lx = 0, lz = -30): PlayerSim { const p = onPier(lx, lz), s = newPlayer(1, p.x, p.y, p.z, pier.yaw); s.grounded = 1; s.modeT = 1; return s; }

/** A match without bots, already in the battle phase, with every actor parked on the pier. */
export function arena(humans = 2, o: Partial<MatchOptions> = {}): { m: Match; a: Actor[]; ev: GameEvent[][]; msgs: ServerMsg[][] } {
  const m = new Match(world, getNav(), { seed: 7, mode: 'solo', pace: 'standard', difficulty: 'standard', bots: 0, stagingTime: 1e9, ...o });
  const ev: GameEvent[][] = [], msgs: ServerMsg[][] = [], a: Actor[] = [];
  for (let i = 0; i < humans; i++) { const e: GameEvent[] = [], g: ServerMsg[] = []; ev.push(e); msgs.push(g); a.push(m.join(i + 1, { name: `P${i + 1}`, outfit: 0, dye: 0, sail: 0 }, (q) => { g.push(q); if (q.t === 'ev') e.push(...q.ev); })); m.welcome(i + 1); }
  m.loot.clear();
  if ((o.mode ?? 'solo') === 'solo') m.phase = 'battle';
  a.forEach((q, i) => { const p = onPier(0, -30 + i * 12); Object.assign(q.sim, p, { mode: MODE.FOOT, grounded: 1, yaw: pier.yaw, modeT: 1 }); });
  return { m, a, ev, msgs };
}
export const give = (a: Actor, slot: number, s: Stack): void => { a.sim.slots[slot] = { ...s }; };

/** Drives one session at 60 commands per second, two per server tick. */
export class Driver {
  seq = 0; constructor(readonly m: Match, readonly client: number) {}
  run(seconds: number, f: (t: number) => Partial<Cmd>): void {
    const n = Math.round(seconds / TICK);
    for (let i = 0; i < n; i++) {
      const cs: Cmd[] = []; for (let k = 0; k < 2; k++) { const t = i * TICK + k / 60; cs.push(cmd({ seq: ++this.seq, yaw: pier.yaw, vt: this.m.time, ...f(t) })); }
      this.m.input(this.client, cs); this.m.step();
    }
  }
}

/** A Room wired straight to a NetClient, optionally through a wrapping transport. */
export function online(wrap: (t: Transport) => Transport = (t) => t, shared = false): { room: Room; net: NetClient; bytes: { down: number; up: number }; tick(dt: number, input: Parameters<NetClient['update']>[1]): void } {
  const room = new Room(world, getNav(), shared), bytes = { down: 0, up: 0 };
  const t: Transport & { id: number } = { kind: 'test', id: 0, onMessage: () => {}, onState: () => {}, send(m: ClientMsg) { const w = encodeClient(m); bytes.up += w.length; room.handle(t.id, decodeClient(w)); }, close() { room.disconnect(t.id); } };
  t.id = room.connect((m) => { const s = encodeServer(m); bytes.down += s.length; t.onMessage(decodeServer(s)); });
  const net = new NetClient(world, wrap(t));
  return { room, net, bytes, tick(dt, input) { room.advance(dt); net.update(dt, input); } };
}
