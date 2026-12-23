import { Room } from '../src/sim/room';
import { DT } from '../src/content/rules';
import { newBody } from '../src/sim/body';
import type { Cmd, GameEvent, Phase, Team } from '../src/protocol/types';
import type { Player } from '../src/sim/player';

export const cmd = (p: Partial<Cmd> = {}): Cmd => ({ seq: 0, btn: 0, yaw: 0, pitch: 0, slot: -1, view: 0, ...p });
/** A duel room: every bot removed from play except the ones a test asks for. */
export function duel(side: Team = 'attack', seed = 5) {
  const r = new Room({ mode: 'match', format: 'full', difficulty: 'regular', seed }); const id = r.start([{ name: 'P', side }])[0]; r.join(id);
  const me = r.players[id]; const foe = r.players.find((p) => p.squad !== me.squad)!; const mate = r.players.find((p) => p.squad === me.squad && p.id !== id)!;
  return { r, id, me, foe, mate };
}
/** Skip to a phase by running the real clock down. */
export function toPhase(r: Room, ph: Phase, max = 64 * 200) { while (r.phase !== ph && max-- > 0) { if (r.timer > 0.05) r.timer = 0.05; r.step(); } if (r.phase !== ph) throw new Error('never reached ' + ph); }
export function freezeBots(r: Room) { r.brains.command = (p: Player) => cmd({ yaw: p.body.yaw }); }
export const put = (p: Player, x: number, y: number, z: number, yaw = 0) => { p.body = newBody(x, y, z, yaw); };
export class Driver { seq = 1; constructor(public r: Room, public id: number) {} step(c: Partial<Cmd> = {}, n = 1) { for (let i = 0; i < n; i++) { this.r.pushCmds(this.id, [cmd({ yaw: this.r.players[this.id].body.yaw, pitch: this.r.players[this.id].body.pitch, view: this.r.tick, ...c, seq: this.seq++ })]); this.r.step(); } } }
export const secs = (s: number) => Math.round(s / DT);
export function events(r: Room, id: number): GameEvent[] { return r.snapshot(id).events; }
export const alone = (r: Room, keep: Player[]) => { for (const p of r.players) if (!keep.includes(p)) p.alive = false; };
