import { DT } from '../content/rules';
import { recoilAt, UTILITY, WEAPONS, type UtilityId, type WeaponDef, type WeaponId } from '../content/weapons';
import { BTN, type Arms, type Body, type Cmd, type GunState } from '../protocol/types';
import { clamp } from './math';
import { speedOf } from './body';

export const THROW_WINDUP = 0.28;
const THROW_DRAW = 0.42;

export const newGun = (id: WeaponId): GunState => ({ id, mag: WEAPONS[id].mag, reserve: WEAPONS[id].reserve });
export function newArms(): Arms {
  return { primary: null, sidearm: newGun('vela'), util: [], slot: 1, last: 2, draw: 0, cool: 0, reload: 0, shots: 0, rp: 0, ry: 0, sustain: 0, sinceShot: 9, burst: 0, scope: 0, trigger: false, alt: false, throwing: 0, underhand: false, shotSeq: 0 };
}
export const activeGun = (a: Arms): GunState | null => (a.slot === 0 ? a.primary : a.slot === 1 ? a.sidearm : null);
export const activeDef = (a: Arms): WeaponDef => { const g = activeGun(a); return g ? WEAPONS[g.id] : WEAPONS.tool; };
export const activeItem = (a: Arms): WeaponId | UtilityId => (a.slot >= 3 ? a.util[a.slot - 3] ?? 'tool' : activeGun(a)?.id ?? 'tool');
export function carrySpeed(a: Arms): number {
  const d = activeDef(a);
  if (a.slot >= 3) return 5.2;
  return d.speed * (a.scope && d.scope ? d.scope.speedMult : 1);
}
export const slotValid = (a: Arms, s: number) => (s === 0 ? !!a.primary : s === 1 ? !!a.sidearm : s === 2 ? true : s >= 3 && s - 3 < a.util.length);

export function selectSlot(a: Arms, s: number) {
  if (s === a.slot || !slotValid(a, s)) return false;
  a.last = a.slot; a.slot = s; a.reload = 0; a.scope = 0; a.burst = 0; a.throwing = 0; a.shots = 0; a.sustain = 0;
  a.draw = s >= 3 ? THROW_DRAW : activeDef(a).draw; a.cool = Math.max(a.cool, 0);
  return true;
}

/** Fallback after losing the active item. */
export function bestSlot(a: Arms) { return a.primary ? 0 : a.sidearm ? 1 : 2; }

export type ArmsEvent =
  | { k: 'fire'; def: WeaponDef; spread: number; rp: number; ry: number }
  | { k: 'melee' }
  | { k: 'dry' }
  | { k: 'reload'; def: WeaponDef }
  | { k: 'reloaded' }
  | { k: 'draw' }
  | { k: 'scope'; level: number }
  | { k: 'throw'; util: UtilityId; under: boolean };

/** Current cone half-angle in degrees, used by the server for shots and by the client for the dynamic crosshair. */
export function currentSpread(a: Arms, b: Body, def: WeaponDef): number {
  const v = speedOf(b);
  // tight below 0.45 m/s, then ramps toward full movement penalty
  const mv = clamp((v - 0.45) / (def.speed * 0.95 - 0.45), 0, 1);
  let s = def.scope && !a.scope ? def.scope.hipSpread : def.spread;
  if (b.crouch > 0.7 && b.ground) s *= def.crouchSpread;
  s += def.moveSpread * Math.pow(mv, 0.8);
  if (!b.ground) s += def.airSpread;
  s += def.airSpread * 0.45 * b.land;
  s += a.sustain;
  return s;
}

/** One fixed step of weapon handling. Emits intents; hit resolution belongs to the server. */
export function stepArms(a: Arms, b: Body, c: Cmd, frozen: boolean, infinite: boolean, emit: (e: ArmsEvent) => void) {
  if (c.slot >= 0 && c.slot !== a.slot && selectSlot(a, c.slot)) emit({ k: 'draw' });
  const def = activeDef(a), gun = activeGun(a);
  const trig = (c.btn & BTN.fire) !== 0 && !frozen, alt = (c.btn & BTN.alt) !== 0 && !frozen;
  const press = trig && !a.trigger, altPress = alt && !a.alt;
  a.trigger = trig; a.alt = alt;
  a.draw = Math.max(0, a.draw - DT);
  a.cool = a.cool > 0 ? a.cool - DT : 0; // may end a tick slightly negative so the fire rate is not rounded to whole ticks
  a.sinceShot = Math.min(99, a.sinceShot + DT);

  // recoil: the offset follows the authored path while firing, then recovers
  const interval = 60 / (def.burst > 1 ? def.burstRpm : def.rpm || 600);
  if (a.sinceShot > interval * 1.35) {
    a.shots = Math.max(0, a.shots - (def.recoilShots / def.recovery) * DT);
    const k = Math.exp((-DT * 3.6) / def.recovery);
    a.rp *= k; a.ry *= k;
    if (Math.abs(a.rp) < 0.01) a.rp = 0; if (Math.abs(a.ry) < 0.01) a.ry = 0;
    a.sustain = Math.max(0, a.sustain - (def.sustainMax / def.recovery) * DT);
  }

  if (a.slot >= 3) { // utility
    const u = a.util[a.slot - 3];
    if (!u) { selectSlot(a, bestSlot(a)); emit({ k: 'draw' }); return; }
    if (a.draw > 0) return;
    if (a.throwing === 0) { if (press || altPress) { a.throwing = DT; a.underhand = altPress; } } else {
      a.throwing = Math.min(THROW_WINDUP, a.throwing + DT);
      if (a.throwing >= THROW_WINDUP && !trig && !alt) {
        emit({ k: 'throw', util: u, under: a.underhand });
        if (!infinite) a.util.splice(a.slot - 3, 1);
        a.throwing = 0; a.last = 2;
        const s = infinite ? a.slot : bestSlot(a);
        if (s !== a.slot) { a.slot = s; a.draw = activeDef(a).draw * 0.8; emit({ k: 'draw' }); } else a.draw = 0.5;
      }
    }
    return;
  }

  if (!gun) { // tool
    if (trig && a.draw === 0 && a.cool <= 0) { a.cool += 60 / def.rpm; emit({ k: 'melee' }); }
    return;
  }

  // reload
  if (a.reload > 0) {
    a.reload = Math.max(0, a.reload - DT);
    if (def.shellReload && press && gun.mag > 0) { a.reload = 0; a.cool = Math.max(a.cool, 0.12); } else if (a.reload === 0) {
      const n = def.shellReload ? Math.min(1, gun.reserve) : Math.min(def.mag - gun.mag, gun.reserve);
      gun.mag += n; if (!infinite) gun.reserve -= n;
      if (def.shellReload && gun.mag < def.mag && gun.reserve > 0) a.reload = def.reload; else emit({ k: 'reloaded' });
    }
  }
  const wantReload = (c.btn & BTN.reload) !== 0 && !frozen;
  if (a.reload === 0 && a.draw === 0 && a.burst === 0 && gun.mag < def.mag && gun.reserve > 0 && a.cool <= 0 && (wantReload || (gun.mag === 0 && press))) {
    a.reload = def.reload; a.scope = 0; emit({ k: 'reload', def });
    return;
  }

  // scope
  if (def.scope && altPress && a.reload === 0 && a.draw === 0) {
    a.scope = (a.scope + 1) % (def.scope.fovs.length + 1); emit({ k: 'scope', level: a.scope });
  }
  if (a.reload > 0 || a.draw > 0) return;

  const wants = a.burst > 0 || (def.auto ? trig : press);
  if (!wants || a.cool > 0) return;
  if (gun.mag <= 0) { if (press) emit({ k: 'dry' }); a.burst = 0; return; }

  gun.mag--;
  if (def.burst > 1) {
    if (a.burst === 0) a.burst = def.burst;
    a.burst--;
    if (gun.mag === 0) a.burst = 0;
    a.cool += a.burst > 0 ? 60 / def.burstRpm : 60 / def.rpm;
  } else a.cool += 60 / def.rpm;
  emit({ k: 'fire', def, spread: currentSpread(a, b, def), rp: a.rp, ry: a.ry });
  a.shotSeq++;
  a.shots += 1; a.sinceShot = 0;
  a.sustain = Math.min(def.sustainMax, a.sustain + def.sustain);
  const r = recoilAt(def, a.shots, tmp);
  const crouchK = b.crouch > 0.7 ? 0.88 : 1;
  a.rp = r.p * crouchK; a.ry = r.y * crouchK;
  if (def.id === 'longglass') a.scope = 0;
}
const tmp = { p: 0, y: 0 };

export const utilName = (u: UtilityId) => UTILITY[u].name;
