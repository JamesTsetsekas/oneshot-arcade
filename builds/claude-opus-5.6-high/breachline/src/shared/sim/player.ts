/**
 * Predicted player state and its fixed-step update. This file is the single source of truth for movement and
 * weapon timing: the client predicts with it, the server decides with it, and bots are driven through it.
 */
import { DT, MELEE, MOVE } from '../content/rules';
import { EQUIPMENT, type EquipId, type Loadout, type PerkId } from '../content/loadout';
import { resolveWeapon, type WeaponDef } from '../content/weapons';
import { approach, clamp, dirFromAngles, hash01, saturate, DEG, type V3 } from '../math';
import { NO_GROUND, type World } from './world';

export const BTN = {
  FIRE: 1, ADS: 2, SPRINT: 4, CROUCH: 8, JUMP: 16, RELOAD: 32, MELEE: 64, LETHAL: 128, TACTICAL: 256, DEPLOY: 512, SEMI: 1024, PING: 2048,
} as const;

export interface InputCmd {
  seq: number; buttons: number;
  /** -1..1 */ mx: number; mz: number;
  yaw: number; pitch: number;
  /** Desired weapon slot 0/1 and selected support tier 0..2. */
  slot: number; support: number;
  /** Server tick the client was displaying for other players, used for lag compensation. */
  viewTick: number;
}
export const emptyCmd = (): InputCmd => ({ seq: 0, buttons: 0, mx: 0, mz: 0, yaw: 0, pitch: 0, slot: 0, support: 0, viewTick: 0 });

export const WS = { IDLE: 0, RAISE: 1, LOWER: 2, RELOAD: 3, MELEE: 4, THROW_L: 5, THROW_T: 6 } as const;

/** Every field is a number so states can be copied, compared and serialized generically. */
export class PlayerState {
  x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0; yaw = 0; pitch = 0;
  grounded = 1; crouch = 0; sprint = 0; sprintLock = 0; landing = 0;
  mantle = -1; mantleDur = 0; mfx = 0; mfy = 0; mfz = 0; mtx = 0; mty = 0; mtz = 0;
  prev = 0; semi = 0;
  slot = 0; ws = 0; wt = 0; wDur = 0; nextSlot = 0; cooldown = 0; ads = 0; bloom = 0;
  recP = 0; recY = 0; burst = 0; sinceShot = 9; shots = 0; stage = 0;
  ammo0 = 0; ammo1 = 0; res0 = 0; res1 = 0;
  lethal = 1; tactical = 1; cook = 0; melCd = 0;
}
export const STATE_KEYS = Object.keys(new PlayerState()) as (keyof PlayerState)[];
export function copyState(from: PlayerState, to: PlayerState): PlayerState { for (const k of STATE_KEYS) to[k] = from[k]; return to; }
/** Fields whose divergence is worth a reconciliation, with tolerances. */
export function stateError(a: PlayerState, b: PlayerState): number {
  let e = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  if (a.ammo0 !== b.ammo0 || a.ammo1 !== b.ammo1 || a.slot !== b.slot || a.ws !== b.ws || a.lethal !== b.lethal || a.tactical !== b.tactical || a.res0 !== b.res0 || a.res1 !== b.res1) e += 0.01;
  if (Math.abs(a.wt - b.wt) > 0.03 || Math.abs(a.cooldown - b.cooldown) > 0.03) e += 0.01;
  return e;
}

/** Immutable per-life kit derived from a loadout. */
export interface Kit { weapons: [WeaponDef, WeaponDef]; perks: ReadonlySet<PerkId>; lethal: EquipId; tactical: EquipId; loadout: Loadout }
export function makeKit(l: Loadout): Kit {
  return { weapons: [resolveWeapon(l.primary, l.attachments), resolveWeapon(l.sidearm, l.sideAttachments)], perks: new Set(l.perks), lethal: l.lethal, tactical: l.tactical, loadout: l };
}
export function resetForSpawn(p: PlayerState, kit: Kit, x: number, y: number, z: number, yaw: number) {
  copyState(new PlayerState(), p);
  p.x = x; p.y = y; p.z = z; p.yaw = yaw;
  p.ammo0 = kit.weapons[0].mag; p.ammo1 = kit.weapons[1].mag;
  p.res0 = Math.round(kit.weapons[0].mag * kit.weapons[0].reserveMags); p.res1 = Math.round(kit.weapons[1].mag * kit.weapons[1].reserveMags);
  p.lethal = EQUIPMENT[kit.lethal].count; p.tactical = EQUIPMENT[kit.tactical].count;
  p.ws = WS.RAISE; p.wDur = p.wt = kit.weapons[0].raise;
}

/** Side effects reported by a step. Implemented by the server (truth) and the client (cosmetics). */
export interface StepSink {
  onShot?(p: PlayerState, w: WeaponDef, shotIndex: number): void;
  onMelee?(p: PlayerState): void;
  onThrow?(p: PlayerState, kind: EquipId, cook: number): void;
  onDry?(p: PlayerState): void;
  onReload?(p: PlayerState, stage: number): void;
  onJump?(p: PlayerState): void; onLand?(p: PlayerState, speed: number): void; onMantle?(p: PlayerState): void; onSwap?(p: PlayerState): void;
}

export const eyeHeight = (p: PlayerState) => MOVE.eyeStand + (MOVE.eyeCrouch - MOVE.eyeStand) * p.crouch;
export const bodyHeight = (p: PlayerState) => MOVE.standHeight + (MOVE.crouchHeight - MOVE.standHeight) * p.crouch;
const ammoOf = (p: PlayerState) => (p.slot === 0 ? p.ammo0 : p.ammo1);
const setAmmo = (p: PlayerState, v: number) => { if (p.slot === 0) p.ammo0 = v; else p.ammo1 = v; };
const resOf = (p: PlayerState) => (p.slot === 0 ? p.res0 : p.res1);
const setRes = (p: PlayerState, v: number) => { if (p.slot === 0) p.res0 = v; else p.res1 = v; };
export const magCapacity = (w: WeaponDef, ammo: number) => w.mag + (ammo > 0 && !w.shellReload && w.mode !== 'bolt' ? 1 : 0);

const NOSINK: StepSink = {};
const pos = { x: 0, z: 0 }, vel = { vx: 0, vz: 0 };

export function stepPlayer(p: PlayerState, cmd: InputCmd, kit: Kit, world: World, sink: StepSink = NOSINK, frozen = false): void {
  p.yaw = cmd.yaw; p.pitch = clamp(cmd.pitch, -1.5, 1.5);
  const pressed = cmd.buttons & ~p.prev;
  if (frozen) { p.prev = cmd.buttons; stepTimers(p, kit); return; }
  stepMovement(p, cmd, pressed, kit, world, sink);
  stepWeapon(p, cmd, pressed, kit, sink);
  p.prev = cmd.buttons;
}
function stepTimers(p: PlayerState, _kit: Kit) { if (p.ws === WS.RAISE) { p.wt -= DT; if (p.wt <= 0) { p.ws = WS.IDLE; p.wt = 0; } } }

function stepMovement(p: PlayerState, cmd: InputCmd, pressed: number, kit: Kit, world: World, sink: StepSink) {
  const w = kit.weapons[p.slot]!, b = cmd.buttons;
  p.landing = Math.max(0, p.landing - DT);
  if (p.mantle >= 0) {
    p.mantle += DT / p.mantleDur;
    const t = Math.min(1, p.mantle), up = saturate(t / 0.62), fw = saturate((t - 0.42) / 0.58);
    p.x = p.mfx + (p.mtx - p.mfx) * fw; p.z = p.mfz + (p.mtz - p.mfz) * fw; p.y = p.mfy + (p.mty - p.mfy) * (1 - (1 - up) * (1 - up));
    p.vx = p.vy = p.vz = 0; p.sprint = 0; p.sprintLock = w.sprintToFire * 0.6;
    if (p.mantle >= 1) { p.mantle = -1; p.x = p.mtx; p.y = p.mty; p.z = p.mtz; p.grounded = 1; p.vx = Math.sin(p.yaw) * 2; p.vz = Math.cos(p.yaw) * 2; }
    return;
  }

  // Stance
  const wantCrouch = (b & BTN.CROUCH) !== 0;
  if (wantCrouch) p.crouch = Math.min(1, p.crouch + DT / MOVE.crouchTime);
  else if (p.crouch > 0) {
    const h = bodyHeight(p);
    if (world.ceilingHeight(p.x, p.z, p.y + 0.8) - p.y > h + 0.08) p.crouch = Math.max(0, p.crouch - DT / MOVE.crouchTime);
  }

  // Wish direction
  let mx = clamp(cmd.mx, -1, 1), mz = clamp(cmd.mz, -1, 1);
  const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  const busy = p.ws === WS.MELEE || p.ws === WS.THROW_L || p.ws === WS.THROW_T;
  const wantsFire = (b & BTN.FIRE) !== 0 && p.ws !== WS.RELOAD;
  const sprinting = (b & BTN.SPRINT) !== 0 && mz > 0.3 && !wantCrouch && !(b & BTN.ADS) && !wantsFire && !busy && p.crouch < 0.5 && (p.grounded === 1 || p.sprint > 0);
  p.sprint = sprinting ? Math.min(1, p.sprint + DT / MOVE.sprintIn) : Math.max(0, p.sprint - DT / 0.1);
  const stf = w.sprintToFire * (kit.perks.has('lightkit') ? 0.8 : 1);
  if (p.sprint > 0.5 && sprinting) p.sprintLock = stf; else p.sprintLock = Math.max(0, p.sprintLock - DT);

  let speed = MOVE.stand + (MOVE.crouch - MOVE.stand) * p.crouch;
  if (sprinting) speed += (MOVE.sprint * (kit.perks.has('fleet') ? 1.06 : 1) - speed) * p.sprint;
  speed *= w.moveMul * (1 + (w.adsMove - 1) * p.ads);
  if (mz < 0) speed *= 0.9;
  if (p.landing > 0) speed *= 0.82;
  const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
  const tx = (mx * cy + mz * sy) * speed, tz = (-mx * sy + mz * cy) * speed;
  let ax = tx - p.vx, az = tz - p.vz;
  const al = Math.hypot(ax, az);
  let rate = (ml > 0.01 ? MOVE.accel : MOVE.decel) * DT;
  if (!p.grounded) rate = MOVE.accel * MOVE.airControl * DT * (ml > 0.01 ? 1 : 0.1);
  if (al > rate) { ax *= rate / al; az *= rate / al; }
  p.vx += ax; p.vz += az;

  // Jump / mantle
  if (pressed & BTN.JUMP || ((b & BTN.JUMP) && !p.grounded)) {
    if (tryMantle(p, kit, world, mz > 0.1 || !p.grounded)) { sink.onMantle?.(p); return; }
  }
  if ((pressed & BTN.JUMP) && p.grounded && p.crouch < 0.6) { p.vy = MOVE.jumpVel; p.grounded = 0; sink.onJump?.(p); }

  // Horizontal move with collision
  const h = bodyHeight(p), step = p.grounded ? MOVE.step : MOVE.airStep;
  pos.x = p.x + p.vx * DT; pos.z = p.z + p.vz * DT; vel.vx = p.vx; vel.vz = p.vz;
  world.resolve(pos, p.y + step, p.y + h, MOVE.radius, vel);
  p.vx = vel.vx; p.vz = vel.vz;
  // Refuse to step somewhere the body does not fit (low ceilings over steps).
  const g0 = world.groundHeight(pos.x, pos.z, p.y + step);
  if (g0 > p.y + 0.05 && world.ceilingHeight(pos.x, pos.z, p.y + 0.9) < g0 + h) { p.vx = p.vz = 0; pos.x = p.x; pos.z = p.z; }
  p.x = pos.x; p.z = pos.z;

  // Vertical
  const ground = world.groundHeight(p.x, p.z, p.y + step);
  if (p.grounded) {
    if (ground > NO_GROUND && ground >= p.y - MOVE.step) { p.y = ground; p.vy = 0; }
    else { p.grounded = 0; p.vy = 0; }
  }
  if (!p.grounded) {
    p.vy -= MOVE.gravity * DT;
    let ny = p.y + p.vy * DT;
    if (p.vy > 0) { const c = world.ceilingHeight(p.x, p.z, p.y + h - 0.1); if (ny + h > c) { ny = c - h; p.vy = 0; } }
    const g = world.groundHeight(p.x, p.z, p.y + MOVE.airStep);
    if (p.vy <= 0 && g > NO_GROUND && ny <= g) { ny = g; const sp = -p.vy; p.vy = 0; p.grounded = 1; p.landing = sp > 5 ? 0.18 : 0; sink.onLand?.(p, sp); }
    p.y = ny;
    if (p.y < -30) { p.y = 0; p.vy = 0; } // Safety net; perimeter clips make this unreachable.
  }
}

function tryMantle(p: PlayerState, kit: Kit, world: World, moving: boolean): boolean {
  if (!moving) return false;
  const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
  for (let r = 0.45; r <= 0.95; r += 0.25) {
    const x = p.x + sy * r, z = p.z + cy * r;
    const top = world.groundHeight(x, z, p.y + MOVE.mantleMax, 0.05), rise = top - p.y;
    if (top <= NO_GROUND || rise < MOVE.mantleMin || rise > MOVE.mantleMax) continue;
    const tx = p.x + sy * (r + 0.12), tz = p.z + cy * (r + 0.12);
    if (world.ceilingHeight(tx, tz, top + 0.05) - top < MOVE.crouchHeight + 0.05) continue;
    if (world.blocked(tx, tz, top + MOVE.step, top + MOVE.crouchHeight, MOVE.radius)) continue;
    if (world.ceilingHeight(p.x, p.z, p.y + 1) < top + MOVE.crouchHeight) continue;
    p.mantle = 0; p.mantleDur = MOVE.mantleTime * (kit.perks.has('mantle') ? 0.6 : 1) * (0.7 + 0.3 * rise);
    p.mfx = p.x; p.mfy = p.y; p.mfz = p.z; p.mtx = tx; p.mty = top; p.mtz = tz; p.grounded = 0;
    if (world.ceilingHeight(tx, tz, top + 0.05) - top < MOVE.standHeight + 0.05) p.crouch = 1; // Squeeze into low openings.
    if (p.ws === WS.RELOAD) cancelReload(p);
    return true;
  }
  return false;
}
function cancelReload(p: PlayerState) { p.ws = WS.IDLE; p.wt = 0; p.stage = 0; }

export function reloadTime(p: PlayerState, w: WeaponDef) { return ammoOf(p) > 0 || w.shellReload ? w.reloadTac : w.reloadEmpty; }

function stepWeapon(p: PlayerState, cmd: InputCmd, pressed: number, kit: Kit, sink: StepSink) {
  const b = cmd.buttons;
  let w = kit.weapons[p.slot]!;
  p.cooldown = Math.max(p.cooldown - DT, -DT); p.melCd = Math.max(0, p.melCd - DT); p.sinceShot += DT;
  // Buffer a semi-auto click for 110 ms so fast clicking never drops shots.
  p.semi = pressed & BTN.FIRE ? 0.11 : Math.max(0, p.semi - DT);

  // Swap request (blocked mid-throw)
  const swapMul = kit.perks.has('rapid') ? 0.6 : 1;
  const throwing = p.ws === WS.THROW_L || p.ws === WS.THROW_T;
  if (cmd.slot !== p.slot && !throwing && p.ws !== WS.MELEE && !(p.ws === WS.LOWER && p.nextSlot === cmd.slot)) {
    p.ws = WS.LOWER; p.nextSlot = cmd.slot & 1; p.wDur = p.wt = w.lower * swapMul; p.stage = 0; sink.onSwap?.(p);
  }

  // Timed states
  if (p.ws !== WS.IDLE) {
    p.wt -= DT;
    switch (p.ws) {
      case WS.LOWER: if (p.wt <= 0) { p.slot = p.nextSlot; w = kit.weapons[p.slot]!; p.ws = WS.RAISE; p.wDur = p.wt = w.raise * swapMul; p.bloom = 0; p.burst = 0; p.cooldown = 0; p.ads = 0; } break;
      case WS.RAISE: if (p.wt <= 0) p.ws = WS.IDLE; break;
      case WS.RELOAD: stepReload(p, w, b, sink); break;
      case WS.MELEE: {
        const el = MELEE.time - p.wt;
        if (p.stage === 0 && el >= MELEE.hitAt) { p.stage = 1; sink.onMelee?.(p); }
        if (p.wt <= 0) { p.ws = WS.IDLE; p.stage = 0; }
        break;
      }
      case WS.THROW_L: case WS.THROW_T: stepThrow(p, b, kit, sink); break;
    }
  }

  // New actions
  const free = p.ws === WS.IDLE || p.ws === WS.RELOAD || p.ws === WS.RAISE;
  if (p.mantle < 0 && free) {
    if ((pressed & BTN.MELEE) && p.melCd <= 0) { p.ws = WS.MELEE; p.wDur = p.wt = MELEE.time; p.stage = 0; p.melCd = 0.75; }
    else if ((pressed & BTN.LETHAL) && p.lethal > 0) { p.ws = WS.THROW_L; p.wt = 9; p.stage = 0; p.cook = 0; }
    else if ((pressed & BTN.TACTICAL) && p.tactical > 0) { p.ws = WS.THROW_T; p.wt = 9; p.stage = 0; p.cook = 0; }
    else if (p.ws === WS.IDLE) {
      const am = ammoOf(p);
      const wantReload = (pressed & BTN.RELOAD) !== 0 || (am === 0 && p.cooldown <= 0 && (b & BTN.FIRE) === 0 && p.sinceShot > 0.18);
      if (wantReload && am < magCapacity(w, am) && resOf(p) > 0) {
        p.ws = WS.RELOAD; p.stage = 0; p.wDur = p.wt = reloadTime(p, w) + (w.shellReload ? 0.25 : 0); sink.onReload?.(p, 0);
      }
    }
  }

  // Aim down sights
  const canAds = (b & BTN.ADS) !== 0 && p.mantle < 0 && (p.ws === WS.IDLE || (p.ws === WS.RAISE && p.wt < 0.1)) && p.sprint < 0.9;
  p.ads = approach(p.ads, canAds ? 1 : 0, DT / (canAds ? w.adsTime : w.adsTime * 0.8));

  // Fire
  const ammo = ammoOf(p);
  const trigger = w.mode === 'auto' ? (b & BTN.FIRE) !== 0 : p.semi > 0;
  if (trigger && p.ws === WS.IDLE && p.sprintLock <= 0 && p.mantle < 0 && p.cooldown <= 0) {
    if (ammo > 0) {
      setAmmo(p, ammo - 1);
      p.cooldown += 60 / w.rpm; p.semi = 0;
      if (p.sinceShot > 0.3) p.burst = 0;
      sink.onShot?.(p, w, p.shots);
      // Recoil: deterministic climb pattern with a small seeded variance.
      const crouch = 1 - p.crouch * (w.cls === 'Support' ? 0.35 : 0.12), v = 0.9 + 0.2 * hash01(p.shots, 7);
      const hip = 1 - 0.25 * (1 - p.ads);
      p.recP -= w.recoilUp * crouch * v * hip * DEG * (p.burst < 1 ? 1.15 : 1);
      p.recY += w.recoilSide * crouch * hip * DEG * w.pattern[p.burst % w.pattern.length]!;
      p.burst++; p.shots++; p.sinceShot = 0;
      p.bloom = Math.min(w.bloomMax, p.bloom + w.bloomPerShot);
    } else if ((pressed & BTN.FIRE) !== 0) {
      sink.onDry?.(p); p.semi = 0; p.cooldown = 0.2;
      if (resOf(p) > 0) { p.ws = WS.RELOAD; p.stage = 0; p.wDur = p.wt = reloadTime(p, w) + (w.shellReload ? 0.25 : 0); sink.onReload?.(p, 0); }
    }
  }
  // Recovery
  p.bloom = Math.max(0, p.bloom - w.bloomDecay * DT * (0.35 + p.crouch * 0.2) * (p.sinceShot > 0.08 ? 1 : 0.35));
  const settle = p.sinceShot < 60 / w.rpm + 0.03 ? 0.12 : 1;
  const k = Math.exp(-w.recoilRecover * settle * DT);
  p.recP *= k; p.recY *= k;
}

function stepReload(p: PlayerState, w: WeaponDef, b: number, sink: StepSink) {
  const el = p.wDur - p.wt;
  if (p.stage === 0 && el > p.wDur * 0.22) { p.stage = 1; sink.onReload?.(p, 1); }
  if (p.stage === 1 && el >= p.wDur * w.magInAt) {
    p.stage = 2; sink.onReload?.(p, 2);
    const have = ammoOf(p), take = w.shellReload ? 1 : Math.min(magCapacity(w, have) - have, resOf(p));
    setAmmo(p, have + take); setRes(p, resOf(p) - take);
  }
  if (p.wt <= 0) {
    if (w.shellReload && ammoOf(p) < w.mag && resOf(p) > 0 && !(b & BTN.FIRE)) { p.stage = 0; p.wDur = p.wt = w.reloadTac; }
    else { sink.onReload?.(p, 3); cancelReload(p); }
  } else if (w.shellReload && (b & BTN.FIRE) && ammoOf(p) > 0 && p.stage === 2) cancelReload(p);
}

const THROW_WINDUP = 0.24, THROW_OUT = 0.34;
function stepThrow(p: PlayerState, b: number, kit: Kit, sink: StepSink) {
  const lethal = p.ws === WS.THROW_L, id = lethal ? kit.lethal : kit.tactical, eq = EQUIPMENT[id];
  if (p.stage === 0) {
    p.cook += DT;
    const held = (b & (lethal ? BTN.LETHAL : BTN.TACTICAL)) !== 0;
    if ((!held && p.cook >= THROW_WINDUP) || (eq.cook && p.cook >= eq.fuse - 0.02)) {
      p.stage = 1; p.wDur = p.wt = THROW_OUT;
      if (lethal) p.lethal--; else p.tactical--;
      sink.onThrow?.(p, id, eq.cook ? Math.max(0, p.cook - THROW_WINDUP) : 0);
    }
  } else if (p.wt <= 0) { p.ws = WS.RAISE; p.wDur = p.wt = 0.16; p.stage = 0; p.cook = 0; }
}

/** Current half-angle spread in degrees. */
export function currentSpread(p: PlayerState, w: WeaponDef): number {
  const speed = Math.hypot(p.vx, p.vz) / MOVE.stand;
  const hip = w.hipSpread * (1 - 0.22 * p.crouch) + w.moveSpread * Math.min(1.3, speed) + p.bloom + (p.grounded ? 0 : 2.2);
  // Aimed fire keeps a fraction of bloom; the first settled shot goes exactly where the sight points.
  const ads = w.adsSpread + p.bloom * 0.12 * (1 - 0.35 * p.crouch) + (p.grounded ? 0 : 1.6) + w.adsSpread * speed;
  const t = p.ads * p.ads;
  return hip + (ads - hip) * t;
}

/** Aim direction of pellet `i` of shot `shot`; deterministic from predicted state. */
export function shotDirection(p: PlayerState, w: WeaponDef, shot: number, i: number, seed: number, out: V3): V3 {
  const s = currentSpread(p, w) * DEG;
  const first = w.firstShotAccurate && p.ads > 0.98 && p.bloom < 0.02 && p.grounded === 1;
  const a = hash01(seed, shot, i * 2) * Math.PI * 2, r = first ? 0 : s * Math.sqrt(hash01(seed, shot, i * 2 + 1));
  return dirFromAngles(p.yaw + p.recY + (Math.cos(a) * r) / Math.max(0.2, Math.cos(p.pitch)), p.pitch + p.recP + Math.sin(a) * r, out);
}
