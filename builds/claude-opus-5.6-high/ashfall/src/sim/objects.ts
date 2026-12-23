import { dist } from '../core/math';
import { enemyDmg } from '../content/enemies';
import { openChest, smashUrn, dropItem, lootRng } from './loot';
import type { World } from './world';
import type { WorldObj } from './types';

/** Interactions the world resolves by itself. NPCs, exits, waypoints and cages are forwarded to the session. */
export function interactObject(w: World, o: WorldObj) {
  const p = o.plan;
  switch (p.type) {
    case 'chest':
      if (o.state !== 'idle') return;
      o.state = 'open'; o.t = 0; w.emit({ e: 'object', type: 'chest', id: o.id, x: o.x, z: o.z, state: 'open' });
      openChest(w, o.x, o.z, p.tier ?? 1, w.zoneLevel()); w.onInteract(o); return;
    case 'lever':
      if (o.state !== 'idle') return;
      o.state = 'done'; o.t = 0; w.emit({ e: 'object', type: 'lever', id: o.id, x: o.x, z: o.z, state: 'done' });
      w.openGate(p.gate!); w.emit({ e: 'toast', text: 'Somewhere, a counterweight falls', tone: 'good' }); w.onInteract(o); return;
    case 'shrine':
      if (o.state !== 'idle') return;
      o.state = 'done'; o.t = 0; w.emit({ e: 'object', type: 'shrine', id: o.id, x: o.x, z: o.z, state: p.buff! });
      if (p.buff === 'shrineEmber') { w.addPlayerBuff('shrineEmber', 45, 'Shrine of Embers: +30% damage', 'shrineEmber'); w.emit({ e: 'toast', text: 'Shrine of Embers: +30% damage for 45 s', tone: 'good' }); }
      else if (p.buff === 'shrineStone') { w.addPlayerBuff('shrineStone', 45, 'Shrine of Stone: 25% less damage taken', 'shrineStone'); w.emit({ e: 'toast', text: 'Shrine of Stone: 25% less damage taken for 45 s', tone: 'good' }); }
      else { w.heal(w.d.maxHp); w.addFocus(999); w.player.statuses = []; for (const b of w.char.belt) if (b.potion === 'health' || b.potion === 'focus') b.count = Math.max(b.count, Math.min(3, w.char.potionCap)); w.emit({ e: 'toast', text: 'Mended. Your belt holds at least three draughts.', tone: 'good' }); }
      return;
    case 'gate':
      if (o.state === 'idle') { w.emit({ e: 'toast', text: ({ toll: 'The Toll-Keeper holds this gate', artificer: 'Sealed. Someone caged nearby might know the lock.', guardian: 'The Castellan carries the only key', lever: 'A counterweight lever opens this from elsewhere' } as Record<string, string>)[p.gate!] ?? 'It will not move', tone: 'info' }); w.emit({ e: 'ui', sound: 'invalid' }); }
      return;
    case 'camp':
      if (o.state !== 'idle') return;
      if (w.actors.some((a) => a.tag === 'camp' && !a.dead)) { w.emit({ e: 'toast', text: 'The hounds are still guarding it', tone: 'bad' }); return; }
      o.state = 'done'; w.emit({ e: 'object', type: 'chest', id: o.id, x: o.x, z: o.z, state: 'open' }); dropItem(w, o.x, o.z, { ilvl: w.zoneLevel() + 1, min: 'tempered' }, lootRng(w)); w.onInteract(o); return;
    case 'cage':
      if (o.state !== 'idle') return;
      if (w.actors.some((a) => a.tag === 'jailer' && !a.dead)) { w.emit({ e: 'say', who: 'Artificer Ioan', text: 'Behind you! Deal with them first. The cage and I can wait.' }); return; }
      o.state = 'open'; o.t = 0; w.openCells(o); w.emit({ e: 'object', type: 'cage', id: o.id, x: o.x, z: o.z, state: 'open' }); w.onInteract(o); return;
    default: w.onInteract(o);
  }
}

export function smashObject(w: World, o: WorldObj) {
  if (o.state !== 'idle') return;
  if (o.plan.type === 'urn') { o.state = 'broken'; o.t = 0; w.emit({ e: 'object', type: 'urn', id: o.id, x: o.x, z: o.z, state: 'broken' }); if (!w.practice) smashUrn(w, o.x, o.z, w.zoneLevel()); }
  if (o.plan.type === 'barricade') { o.state = 'broken'; o.t = 0; w.openCells(o); w.emit({ e: 'object', type: 'barricade', id: o.id, x: o.x, z: o.z, state: 'broken' }); w.onInteract(o); }
  if (o.plan.type === 'brazier') {
    o.state = 'fuse'; o.t = 0;
    const tele = w.addTelegraph({ shape: 'circle', x: o.x, z: o.z, a: 0, r: 3.2, angle: 360, len: 0, width: 0, dur: 0.75, type: 'ember', owner: -1, friendly: false });
    w.blasts.push({ id: w.newId(), x: o.x, z: o.z, r: 3.2, t: 0, dur: 0.75, type: 'ember', coef: 0, friendly: false, dmg: enemyDmg(w.zoneLevel()) * 1.8, opts: { burn: 100, knock: 1.5 }, skill: 'Pitch Cask', look: 'explosion', follow: false, src: -1, hurtsAll: true, tele });
    w.emit({ e: 'object', type: 'brazier', id: o.id, x: o.x, z: o.z, state: 'fuse' });
  }
}

export const SPIKE_CYCLE = { idle: 2.1, warn: 0.75, up: 0.45 };
export function stepObjects(w: World, dt: number) {
  const p = w.player;
  for (const o of w.objects) {
    o.t += dt;
    if (o.state === 'fuse' && o.t > 0.75) o.state = 'broken';
    if (o.plan.type !== 'spikes' || dist(o.x, o.z, p.x, p.z) > 24) continue;
    // Plates share one clock per zone so a hall reads as a rhythm, offset by row.
    const T = SPIKE_CYCLE.idle + SPIKE_CYCLE.warn + SPIKE_CYCLE.up, ph = (w.time + (Math.floor(o.z / 2) % 3) * 1.1) % T;
    const was = o.state; o.state = ph < SPIKE_CYCLE.idle ? 'idle' : ph < SPIKE_CYCLE.idle + SPIKE_CYCLE.warn ? 'fuse' : 'open';
    if (o.state === 'open' && was !== 'open') {
      o.t = 0;
      if (Math.abs(p.x - o.x) < 0.62 && Math.abs(p.z - o.z) < 0.62 && !w.dash?.evade) w.hurtPlayer(enemyDmg(w.zoneLevel()) * 1.1, 'physical', null, 'Penance Spikes', { dir: 0 });
      for (const e of w.actors) if (!e.dead && Math.abs(e.x - o.x) < 0.7 && Math.abs(e.z - o.z) < 0.7 && e.def!.mass !== 'boss' && e.alert) { w.status(w, e, 'slow', 1, 40); }
      if (dist(o.x, o.z, p.x, p.z) < 9) w.emit({ e: 'object', type: 'spikes', id: o.id, x: o.x, z: o.z, state: 'up' });
    }
  }
}
