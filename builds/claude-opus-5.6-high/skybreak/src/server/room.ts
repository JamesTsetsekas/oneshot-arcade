import { PROTOCOL_VERSION, TICK, type ClientMsg, type ServerMsg } from '../shared/protocol';
import type { World } from '../shared/world/layout';
import type { NavGrid } from '../shared/world/nav';
import { Match } from './match';

const REJOIN_WINDOW = 60;
/** Per client, per second. Generous for a 60 Hz client, fatal for a flood. */
const MSG_QUOTA = 240;

interface Client { id: number; send(m: ServerMsg): void; joined: boolean; token: string; count: number; since: number }

/** Owns one match at a time and speaks the wire protocol. Used by the worker, the Node host and tests. */
export class Room {
  match: Match | null = null;
  private clients = new Map<number, Client>();
  private away = new Map<string, { actor: number; at: number }>();
  private nextId = 1; private paused = false; private acc = 0; private idle = 0;

  /** `shared` rooms accept several humans and ignore pause and practice requests. */
  constructor(readonly world: World, readonly nav: NavGrid, readonly shared: boolean) {}

  connect(send: (m: ServerMsg) => void): number { const id = this.nextId++; this.clients.set(id, { id, send, joined: false, token: '', count: 0, since: 0 }); return id; }

  disconnect(id: number): void {
    const c = this.clients.get(id); this.clients.delete(id);
    if (!c?.joined || !this.match) return;
    const a = this.match.sessions.get(id)?.actor;
    if (a && c.token) this.away.set(c.token, { actor: a.id, at: this.match.time });
    this.match.leave(id);
    if (![...this.clients.values()].some((q) => q.joined)) this.idle = 0;
  }

  handle(id: number, m: ClientMsg): void {
    const c = this.clients.get(id); if (!c || !m || typeof m !== 'object') return;
    const now = this.match?.time ?? 0;
    if (now - c.since >= 1 || now < c.since) { c.since = now; c.count = 0; }
    if (++c.count > MSG_QUOTA) return;
    if (m.t === 'join') { this.join(c, m); return; }
    if (!c.joined || !this.match) return;
    if (m.t === 'in') { if (Array.isArray(m.cmds)) this.match.input(id, m.cmds.slice(0, 40)); } else if (m.t === 'act') { if (Number.isInteger(m.n) && m.act) this.match.action(id, m.n, m.act); } else if (m.t === 'pause') { if (!this.shared) { this.paused = m.on; this.acc = 0; } } else if (m.t === 'leave') { this.match.leave(id); c.joined = false; if (!this.shared) this.match = null; }
  }

  private join(c: Client, m: Extract<ClientMsg, { t: 'join' }>): void {
    if (m.v !== PROTOCOL_VERSION) { c.send({ t: 'reject', why: 'This page is a different version from the game server. Reload to update.' }); return; }
    if (m.mapHash !== this.world.mapHash) { c.send({ t: 'reject', why: 'Island data does not match the game server. Reload to update.' }); return; }
    const back = m.token ? this.away.get(m.token) : undefined;
    if (back && this.match) { this.away.delete(m.token!); if (this.match.time - back.at <= REJOIN_WINDOW && this.match.rejoin(c.id, back.actor, c.send)) { c.joined = true; c.token = m.token!; return; } }
    if (this.shared) {
      if (m.mode !== 'solo') { c.send({ t: 'reject', why: 'Practice runs on your own computer, not on a shared server.' }); return; }
      const others = [...this.clients.values()].some((q) => q.joined && q !== c);
      if (this.match && others && this.match.phase !== 'staging' && this.match.phase !== 'ended') { c.send({ t: 'reject', why: 'That match has already launched. Try again when it ends.' }); return; }
      if (this.match && this.match.phase === 'staging' && others) { this.seat(c, m); return; }
    }
    for (const q of this.clients.values()) q.joined = false;
    this.away.clear(); this.paused = false; this.acc = 0;
    this.match = new Match(this.world, this.nav, { seed: m.seed >>> 0, mode: m.mode, pace: m.pace === 'swift' ? 'swift' : 'standard', difficulty: m.difficulty === 'relaxed' || m.difficulty === 'fierce' ? m.difficulty : 'standard' });
    this.seat(c, m, true);
  }
  private seat(c: Client, m: Extract<ClientMsg, { t: 'join' }>, fill = false): void {
    this.match!.join(c.id, { name: String(m.name ?? ''), outfit: m.outfit, dye: m.dye, sail: m.sail }, c.send);
    if (fill) this.match!.fillBots();
    this.match!.welcome(c.id); c.joined = true; c.token = m.token ?? '';
  }

  /** Advance by wall time. Drops time rather than spiralling when the host stalls. */
  advance(dt: number): number {
    if (!this.match || this.paused) return 0;
    if (this.shared && ![...this.clients.values()].some((q) => q.joined)) { this.idle += dt; if (this.idle > REJOIN_WINDOW) this.match = null; if (!this.match) return 0; }
    this.acc = Math.min(this.acc + dt, 0.25);
    let n = 0;
    while (this.acc >= TICK && this.match) { this.acc -= TICK; this.match.step(); n++; }
    return n;
  }
}
