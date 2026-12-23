import { clamp, damp, lookDir, type Vec3 } from '../math';
import { GRAPPLE, I_CELL, I_FLASK, I_GRAPPLE, I_MED, I_TRAUMA, ITEMS, VITALS } from '../content/items';
import { AMMO_CAPS, type WeaponStats } from '../content/weapons';
import { cameraAt, heldWeapon, pivotHeight, shotDirs, spreadOf } from './aim';
import { stepMovement, type MoveCtx } from './movement';
import { B, MODE, type Cmd, type PlayerSim } from './state';

export interface SimCtx extends MoveCtx {
  /** Weapons are disabled during staging countdowns etc. */
  canFire: boolean;
  infinite?: boolean;
  onShot?(s: PlayerSim, st: WeaponStats, cam: Vec3, camLen: number, dirs: Vec3[], c: Cmd): void;
  onDry?(s: PlayerSim): void;
  onReload?(s: PlayerSim, st: WeaponStats, stage: 'start' | 'shell' | 'done'): void;
  onUse?(s: PlayerSim, item: number, stage: 'start' | 'done' | 'cancel'): void;
  onThrow?(s: PlayerSim, item: number, dir: Vec3): void;
  onBeacon?(s: PlayerSim): void;
  onMelee?(s: PlayerSim): void;
  onEquip?(s: PlayerSim): void;
  onCharge?(s: PlayerSim): void;
}

const pressed = (s: PlayerSim, c: Cmd, bit: number): boolean => (c.b & bit) !== 0 && (s.prevB & bit) === 0;

export const canAct = (m: number): boolean => m === MODE.FOOT || m === MODE.ZIP || m === MODE.ASCEND;

/** Complete per-frame step for one player: movement, handling, weapon cadence, item use. */
export function stepPlayer(s: PlayerSim, c: Cmd, ctx: SimCtx): void {
  if (s.mode === MODE.DEAD) { s.prevB = c.b; return; }
  let mul = 1;
  const w = heldWeapon(s);
  if (s.useT > 0 && s.useItem >= 0) mul *= ITEMS[s.useItem]!.slow;
  else if (w && s.ads > 0.4 && s.mode === MODE.FOOT) mul *= w.def.adsSlow;
  stepMovement(s, c, ctx, mul);
  stepHandling(s, c, ctx);
  s.prevB = c.b;
}

export function cancelUse(s: PlayerSim, ctx: SimCtx): void {
  if (s.useT > 0) { s.useT = 0; ctx.onUse?.(s, s.useItem, 'cancel'); }
  s.useItem = -1;
}

function stepHandling(s: PlayerSim, c: Cmd, ctx: SimCtx): void {
  const dt = c.dt;
  s.sinceShot += dt;
  // Slot changes.
  if (c.slot >= 0 && c.slot < 5 && c.slot !== s.slot) {
    cancelUse(s, ctx);
    s.slot = c.slot; s.reloadT = 0; s.charge = 0; s.shotIdx = 0; s.ads = 0;
    const nw = heldWeapon(s);
    s.equipT = nw ? nw.def.equip : 0.25;
    ctx.onEquip?.(s);
  }
  if (s.equipT > 0) s.equipT -= dt;
  if (s.cool > 0) s.cool -= dt;
  const w = heldWeapon(s), held = s.slots[s.slot];
  const act = canAct(s.mode);
  const adsWant = (c.b & B.ADS) !== 0 && !!w && act && s.useT <= 0 && s.mode === MODE.FOOT && !s.sprint;
  s.ads = clamp(s.ads + (adsWant ? dt / 0.17 : -dt / 0.13), 0, 1);
  // Bloom and recoil settle.
  if (w) s.bloom = Math.max(0, s.bloom - w.def.bloomMax * 2.6 * w.bloomRecover * dt * (s.sinceShot > w.interval ? 1.6 : 0.45));
  if (s.sinceShot > 0.13) { const k = damp(7.5, dt); s.recP -= s.recP * k; s.recY -= s.recY * k; }
  if (s.sinceShot > 0.4) s.shotIdx = 0;

  // Item use timer.
  if (s.useT > 0) {
    const it = s.slots[s.slot];
    if (!it || it.k !== 1 || it.id !== s.useItem || !act) { cancelUse(s, ctx); return; }
    if (pressed(s, c, B.ADS) || (pressed(s, c, B.JUMP) && ITEMS[it.id]!.kind === 'heal')) { cancelUse(s, ctx); return; }
    s.useT -= dt;
    if (s.useT <= 0) {
      const id = s.useItem; s.useItem = -1; s.useT = 0;
      finishUse(s, id, ctx);
      if (!ctx.infinite) it.n--;
      if (it.n <= 0) s.slots[s.slot] = null;
      s.equipT = 0.22;
    }
    return;
  }
  if (!act) { s.charge = 0; s.reloadT = 0; return; }

  if (pressed(s, c, B.MELEE) && s.cool <= 0 && ctx.canFire) { s.cool = 0.62; s.reloadT = 0; s.charge = 0; s.sinceShot = 0; ctx.onMelee?.(s); return; }

  if (held && held.k === 1) {
    if (pressed(s, c, B.FIRE) && s.equipT <= 0) startUse(s, held.id, ctx);
    return;
  }
  if (!w || !held) return;

  // Reload.
  const ammo = w.def.ammo;
  const reserve = ctx.infinite ? 999 : s.ammo[ammo]!;
  if (s.reloadT > 0) {
    if (w.def.shellReload && held.n > 0 && pressed(s, c, B.FIRE)) s.reloadT = 0;
    else {
      s.reloadT -= dt;
      if (s.reloadT <= 0) {
        s.reloadT = 0;
        const n = Math.min(w.def.shellReload ? 1 : w.mag - held.n, reserve);
        held.n += n; if (!ctx.infinite) s.ammo[ammo]! -= n;
        if (w.def.shellReload && held.n < w.mag && reserve - n > 0) { s.reloadT = w.reload; ctx.onReload?.(s, w, 'shell'); } else ctx.onReload?.(s, w, 'done');
      }
      if (s.reloadT > 0) return;
    }
  }
  const wantReload = pressed(s, c, B.RELOAD) || (held.n === 0 && s.cool <= 0 && s.sinceShot > 0.25);
  if (wantReload && held.n < w.mag && reserve > 0 && s.equipT <= 0) { s.reloadT = w.reload + (w.def.shellReload ? 0.15 : 0); s.charge = 0; ctx.onReload?.(s, w, 'start'); return; }

  // Fire.
  const trigger = (c.b & B.FIRE) !== 0;
  if (!ctx.canFire || s.equipT > 0) { s.charge = 0; return; }
  let fire = false;
  if (w.def.mode === 'charge') {
    if (trigger && held.n > 0 && s.cool <= 0) {
      if (s.charge === 0) ctx.onCharge?.(s);
      s.charge += dt;
      if (s.charge >= w.charge) { fire = true; s.charge = 0; }
    } else s.charge = 0;
  } else fire = s.cool <= 0 && (w.auto ? trigger : pressed(s, c, B.FIRE) || (trigger && s.cool <= 0 && (s.prevB & B.FIRE) !== 0 && w.def.cls === 'Shotgun'));
  if (trigger && !(s.prevB & B.FIRE) && held.n === 0) ctx.onDry?.(s);
  if (!fire || held.n <= 0) return;

  held.n--;
  s.shots++;
  const spread = spreadOf(s, w);
  const dirs = shotDirs(s, w, spread);
  const cam = { x: 0, y: 0, z: 0 };
  const len = cameraAt(ctx.world, s.x, s.y, s.z, s.yaw + s.recY, s.pitch + s.recP, s.shoulder, s.ads, w.def.adsBoom, pivotHeight(s), cam);
  ctx.onShot?.(s, w, cam, len, dirs, c);
  // Carry sub-frame remainder so cadence is exact regardless of command rate.
  s.cool = Math.max(-dt, s.cool) + w.interval;
  s.bloom = Math.min(w.def.bloomMax, s.bloom + w.def.bloom);
  const pat = w.def.pattern[s.shotIdx % w.def.pattern.length]!;
  const steady = (s.ads > 0.5 ? 0.82 : 1) * (s.crouch ? 0.85 : 1) * w.recoil;
  s.recP = Math.min(0.16, s.recP + w.def.recoil[0] * steady * (s.shotIdx < 8 ? 1 : 0.55));
  s.recY = clamp(s.recY + w.def.recoil[1] * steady * pat, -0.09, 0.09);
  s.shotIdx++; s.sinceShot = 0;
}

export function useBlocked(s: PlayerSim, id: number): string | null {
  if (id === I_MED && s.hp >= 100) return 'Health is full';
  if (id === I_TRAUMA && s.hp >= 100) return 'Health is full';
  if (id === I_FLASK && s.reserve >= VITALS.reserve) return 'Reserve Shield is full';
  if (id === I_CELL && s.aegis >= VITALS.aegis) return 'Aegis is full';
  return null;
}

function startUse(s: PlayerSim, id: number, ctx: SimCtx): void {
  if (useBlocked(s, id)) { ctx.onDry?.(s); return; }
  if (id === I_GRAPPLE && !grappleTarget(s, ctx)) { ctx.onDry?.(s); return; }
  s.useItem = id; s.useT = ITEMS[id]!.useTime;
  ctx.onUse?.(s, id, 'start');
}

export function grappleTarget(s: PlayerSim, ctx: { world: MoveCtx['world'] }): Vec3 | null {
  const cam = { x: 0, y: 0, z: 0 };
  const len = cameraAt(ctx.world, s.x, s.y, s.z, s.yaw, s.pitch, s.shoulder, 0, 2, pivotHeight(s), cam);
  const d = lookDir(s.yaw, s.pitch);
  const h = ctx.world.col.raycast(cam.x + d.x * len, cam.y + d.y * len, cam.z + d.z * len, d.x, d.y, d.z, GRAPPLE.range);
  if (!h || h.t < 2.5) return null;
  const p = { x: cam.x + d.x * (len + h.t) + h.nx * 0.4, y: cam.y + d.y * (len + h.t) + h.ny * 0.4, z: cam.z + d.z * (len + h.t) + h.nz * 0.4 };
  if (p.y < 0.2) return null;
  // Aim slightly above ledges so the pull ends on top of them.
  if (Math.abs(h.ny) < 0.4) { const top = ctx.world.col.floor(p.x - h.nx * 0.9, p.z - h.nz * 0.9, p.y + 2.2).y; if (top > p.y && top - p.y < 2.2) p.y = top + 1.5; }
  return p;
}

function finishUse(s: PlayerSim, id: number, ctx: SimCtx): void {
  const kind = ITEMS[id]!.kind;
  if (kind === 'heal') {
    // Vitals are applied by the server through onUse('done').
  } else if (kind === 'throw') ctx.onThrow?.(s, id, lookDir(s.yaw, clamp(s.pitch + 0.13, -1.4, 1.4)));
  else if (kind === 'beacon') ctx.onBeacon?.(s);
  else if (id === I_GRAPPLE) {
    const t = grappleTarget(s, ctx);
    if (t) { s.bx = t.x; s.by = t.y; s.bz = t.z; s.mode = MODE.GRAPPLE; s.modeT = 0; s.grounded = 0; s.slideT = 0; s.crouch = 0; ctx.onMove?.(s, 'grapple', 0); }
    else { const it = s.slots[s.slot]; if (it && !ctx.infinite) it.n++; }
  }
  ctx.onUse?.(s, id, 'done');
}

export function addAmmo(s: PlayerSim, type: number, n: number): number {
  const take = Math.min(n, AMMO_CAPS[type as 0]! - s.ammo[type]!);
  s.ammo[type]! += Math.max(0, take);
  return Math.max(0, take);
}
