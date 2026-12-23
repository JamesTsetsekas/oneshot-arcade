import { clamp, damp, lerp, lookDir } from '../math';
import { MOVE } from '../content/movement';
import { GRAPPLE } from '../content/items';
import type { World } from '../world/layout';
import { MAT_TERRAIN } from '../world/collision';
import { inBounds, clampWorld } from '../world/terrain';
import { B, bodyHeight, CROUCH_H, MODE, RADIUS, STAND_H, type Cmd, type PlayerSim } from './state';

export type MoveEvent = 'jump' | 'land' | 'slide' | 'mantle' | 'vent' | 'zip' | 'ascend' | 'sail' | 'freefall' | 'splash' | 'grapple' | 'touchdown';
export interface MoveCtx { world: World; onMove?(s: PlayerSim, ev: MoveEvent, v: number): void }

const pressed = (s: PlayerSim, c: Cmd, bit: number): boolean => (c.b & bit) !== 0 && (s.prevB & bit) === 0;

export function altitude(s: PlayerSim, w: World): number { return s.y - Math.max(0, w.col.floor(s.x, s.z, s.y + 0.2).y); }

/** Nearest zipline point within reach of the hands, if any. */
export function findZip(s: PlayerSim, w: World): { id: number; t: number } | null {
  let best: { id: number; t: number } | null = null, bd = 2.9;
  for (const z of w.layout.zips) {
    const dx = z.b.x - z.a.x, dy = z.b.y - z.a.y, dz = z.b.z - z.a.z;
    const px = s.x - z.a.x, py = s.y + 2.1 - z.a.y, pz = s.z - z.a.z;
    const t = clamp((px * dx + py * dy + pz * dz) / (z.len * z.len), 0, 1);
    const d = Math.hypot(px - dx * t, (py - dy * t) * 0.8, pz - dz * t);
    if (d < bd) { bd = d; best = { id: z.id, t }; }
  }
  return best;
}
export function findAscender(s: PlayerSim, w: World): number {
  for (const a of w.layout.ascenders) {
    if (s.y < a.y0 - 1 || s.y > a.y1 + 1.5) continue;
    if (Math.hypot(s.x - a.x, s.z - a.z) < 1.9) return a.id;
    if (s.y > a.y1 - 2.6 && Math.hypot(s.x - a.exitX, s.z - a.exitZ) < 1.5) return a.id;
  }
  return -1;
}

/** Where a zipline and an ascender share a platform, standing at the ascender shaft picks the ascender. */
export const onAscender = (s: PlayerSim, w: World, id: number): boolean => { const a = w.layout.ascenders[id]!; return Math.hypot(s.x - a.x, s.z - a.z) < 1.3; };

/** Advance one input frame. Deterministic: same state + command + world gives the same result anywhere. */
export function stepMovement(s: PlayerSim, c: Cmd, ctx: MoveCtx, speedMul: number): void {
  const dt = c.dt, w = ctx.world, col = w.col;
  s.yaw = c.yaw; s.pitch = clamp(c.pitch, -1.45, 1.45);
  s.modeT += dt;
  if (s.slideGate > 0) s.slideGate -= dt;
  if (pressed(s, c, B.SHOULDER)) s.shoulder = -s.shoulder;
  const ml = Math.hypot(c.mx, c.mz), k = ml > 1 ? 1 / ml : 1;
  const mx = c.mx * k, mz = c.mz * k;
  const sy = Math.sin(s.yaw), cy = Math.cos(s.yaw);
  const wx = mx * cy + mz * sy, wz = -mx * sy + mz * cy; // wish direction, world space

  switch (s.mode) {
    case MODE.DEAD: case MODE.SKIFF: return;
    case MODE.MANTLE: {
      s.mt += dt;
      const t = clamp(s.mt / s.md, 0, 1);
      const up = clamp(t / 0.62, 0, 1), fw = clamp((t - 0.35) / 0.65, 0, 1);
      s.x = lerp(s.ax, s.bx, fw * fw * (3 - 2 * fw)); s.z = lerp(s.az, s.bz, fw * fw * (3 - 2 * fw)); s.y = lerp(s.ay, s.by, Math.sin((up * Math.PI) / 2));
      if (t >= 1) { setMode(s, MODE.FOOT); s.grounded = 1; s.vx = (s.bx - s.ax) * 3; s.vz = (s.bz - s.az) * 3; s.vy = 0; }
      return;
    }
    case MODE.ZIP: {
      const z = w.layout.zips[s.link]!;
      s.linkT += (s.linkDir * MOVE.zipSpeed * dt) / z.len;
      const t = clamp(s.linkT, 0, 1), dx = (z.b.x - z.a.x) / z.len, dy = (z.b.y - z.a.y) / z.len, dz = (z.b.z - z.a.z) / z.len;
      const tx = lerp(z.a.x, z.b.x, t), ty = lerp(z.a.y, z.b.y, t) - 2.1, tz = lerp(z.a.z, z.b.z, t);
      const f = damp(18, dt);
      s.x = lerp(s.x, tx, f); s.y = lerp(s.y, ty, f); s.z = lerp(s.z, tz, f);
      s.vx = dx * s.linkDir * MOVE.zipSpeed; s.vy = dy * s.linkDir * MOVE.zipSpeed; s.vz = dz * s.linkDir * MOVE.zipSpeed;
      const off = pressed(s, c, B.JUMP) && s.modeT > 0.2;
      if (off || s.linkT <= 0 || s.linkT >= 1) {
        setMode(s, MODE.FOOT); s.grounded = 0; s.safeFall = 1; s.coyote = 0;
        const v = off ? 0.7 : 0.45;
        s.vx = s.vx * v + wx * 3.5; s.vz = s.vz * v + wz * 3.5; s.vy = off ? 5 : 1.5;
        col.resolve(s, RADIUS, STAND_H, 0.3);
      }
      return;
    }
    case MODE.ASCEND: {
      const a = w.layout.ascenders[s.link]!;
      s.x = lerp(s.x, a.x, damp(14, dt)); s.z = lerp(s.z, a.z, damp(14, dt));
      s.y += s.linkDir * MOVE.ascSpeed * dt; s.vx = s.vz = 0; s.vy = s.linkDir * MOVE.ascSpeed;
      if (pressed(s, c, B.JUMP) && s.modeT > 0.25) { setMode(s, MODE.FOOT); s.grounded = 0; s.safeFall = 0; s.vx = wx * 5; s.vz = wz * 5; s.vy = 3; return; }
      if (s.linkDir > 0 && s.y >= a.y1) {
        const f = col.floor(a.exitX, a.exitZ, a.y1 + 1.2);
        s.ax = s.x; s.ay = s.y; s.az = s.z; s.bx = a.exitX; s.by = f.y; s.bz = a.exitZ; s.mt = 0; s.md = 0.38; setMode(s, MODE.MANTLE);
      } else if (s.linkDir < 0 && s.y <= a.y0 + 0.05) { s.y = a.y0; setMode(s, MODE.FOOT); s.grounded = 0; s.vy = 0; }
      return;
    }
    case MODE.GRAPPLE: {
      const dx = s.bx - s.x, dy = s.by - s.y - 1, dz = s.bz - s.z, d = Math.hypot(dx, dy, dz) || 1;
      const sp = GRAPPLE.speed * clamp(s.modeT * 5, 0.25, 1);
      s.vx = (dx / d) * sp; s.vy = (dy / d) * sp; s.vz = (dz / d) * sp;
      const px = s.x, py = s.y, pz = s.z;
      integrate(s, dt, w, 0.6);
      const adv = Math.hypot(s.x - px, s.y - py, s.z - pz);
      if (d < 1.7 || s.modeT > GRAPPLE.maxTime || (s.modeT > 0.25 && adv < sp * dt * 0.3) || (pressed(s, c, B.JUMP) && s.modeT > 0.15)) {
        setMode(s, MODE.FOOT); s.grounded = 0; s.vx *= 0.45; s.vz *= 0.45; s.vy = Math.max(5.5, s.vy * 0.35); s.safeFall = 1;
      }
      return;
    }
    case MODE.FREEFALL: case MODE.GLIDE: { aerial(s, c, ctx, wx, wz, mz); return; }
    case MODE.SWIM: {
      const wantSprint = (c.b & B.SPRINT) !== 0 && mz > 0.2 && s.energy > 0;
      energy(s, wantSprint, dt);
      s.sprint = wantSprint ? 1 : 0;
      const sp = (wantSprint ? MOVE.swimSprint : MOVE.swim) * speedMul;
      const f = damp(5, dt);
      s.vx = lerp(s.vx, wx * sp, f); s.vz = lerp(s.vz, wz * sp, f);
      s.x += s.vx * dt; s.z += s.vz * dt;
      col.resolve(s, RADIUS, 1.5, MOVE.step); bounds(s);
      s.y = lerp(s.y, -1.28, damp(6, dt)); s.vy = 0; s.crouch = 0;
      if ((c.b & B.JUMP) !== 0 && tryMantle(s, ctx, wx, wz, 2.3)) return;
      const fl = col.floor(s.x, s.z, s.y + 0.5);
      if (fl.y > -MOVE.swimDepth) { setMode(s, MODE.FOOT); s.y = Math.max(s.y, fl.y); s.grounded = 1; }
      return;
    }
    default: onFoot(s, c, ctx, wx, wz, mz, speedMul);
  }
}

function setMode(s: PlayerSim, m: PlayerSim['mode']): void { s.mode = m; s.modeT = 0; }

function energy(s: PlayerSim, using: boolean, dt: number): void {
  if (using) { s.energy = Math.max(0, s.energy - dt); s.energyDelay = MOVE.energyDelay; if (s.energy === 0) s.energyDelay = MOVE.energyDelay + 0.6; }
  else if (s.energyDelay > 0) s.energyDelay -= dt;
  else s.energy = Math.min(MOVE.energy, s.energy + MOVE.energyRegen * dt);
}

function bounds(s: PlayerSim): void { if (!inBounds(s.x, s.z)) { s.x = clampWorld(s.x); s.z = clampWorld(s.z); } }

/** Collide-and-step integration shared by every free-moving mode. Returns landing speed or -1. */
function integrate(s: PlayerSim, dt: number, w: World, snap: number): number {
  const col = w.col, h = bodyHeight(s);
  const dist = Math.hypot(s.vx, s.vz) * dt, n = Math.max(1, Math.ceil(dist / 0.24));
  const prevY = s.y;
  for (let i = 0; i < n; i++) {
    const ox = s.x, oz = s.z;
    s.x += (s.vx * dt) / n; s.z += (s.vz * dt) / n;
    // Steep natural slopes are walls when walking up them.
    const th = w.terrain.height(s.x, s.z);
    if (th > s.y - 0.4 && th - w.terrain.height(ox, oz) > 0) {
      const nr = w.terrain.normal(s.x, s.z);
      const steep = Math.sqrt(1 - nr.y * nr.y) / nr.y;
      if (steep > MOVE.maxSlope && col.floor(ox, oz, s.y + 0.3).id === MAT_TERRAIN) {
        const l = Math.hypot(nr.x, nr.z) || 1, nx = nr.x / l, nz = nr.z / l, dot = (s.x - ox) * nx + (s.z - oz) * nz;
        if (dot < 0) { s.x -= nx * dot; s.z -= nz * dot; const vd = s.vx * nx + s.vz * nz; if (vd < 0) { s.vx -= nx * vd; s.vz -= nz * vd; } }
      }
    }
    if (col.resolve(s, RADIUS, h, s.grounded ? MOVE.step : 0.22)) {
      const ax = (s.x - ox) * n / dt, az = (s.z - oz) * n / dt;
      if (ax * ax + az * az < s.vx * s.vx + s.vz * s.vz) { s.vx = ax; s.vz = az; }
    }
  }
  bounds(s);
  s.y += s.vy * dt;
  if (s.vy > 0) {
    const ce = col.ceiling(s.x, s.z, prevY + h - 0.4);
    if (s.y + h > ce) { s.y = Math.max(prevY, ce - h - 0.01); s.vy = 0; }
  }
  const fl = col.floor(s.x, s.z, Math.max(prevY, s.y) + (s.grounded ? MOVE.step : 0.2));
  if (s.grounded) {
    if (fl.y >= s.y - snap) { s.y = fl.y; s.vy = 0; return -1; }
    s.grounded = 0; s.coyote = 0.12;
    return -1;
  }
  if (s.y <= fl.y && s.vy <= 0.01) { const v = -s.vy; s.y = fl.y; s.vy = 0; s.grounded = 1; return v; }
  if (s.y < fl.y) s.y = fl.y;
  return -1;
}

function tryMantle(s: PlayerSim, ctx: MoveCtx, wx: number, wz: number, maxH: number = MOVE.mantleMax): boolean {
  const col = ctx.world.col;
  let dx = wx, dz = wz;
  if (Math.hypot(dx, dz) < 0.2) return false;
  const l = Math.hypot(dx, dz); dx /= l; dz /= l;
  for (const reach of [0.62, 0.85]) {
    const px = s.x + dx * reach, pz = s.z + dz * reach;
    const f = col.floor(px, pz, s.y + maxH + 0.04, 0.05);
    const h = f.y - s.y;
    if (f.id === MAT_TERRAIN || h < (s.grounded ? MOVE.mantleMin : 0.25) || h > maxH) continue;
    const ex = s.x + dx * (reach + 0.12), ez = s.z + dz * (reach + 0.12);
    const top = col.floor(ex, ez, f.y + 0.3, 0.05).y;
    if (Math.abs(top - f.y) > 0.4) continue;
    const y = Math.max(top, f.y);
    const stand = col.fits(ex, y, ez, 0.3, STAND_H);
    if (!stand && !col.fits(ex, y, ez, 0.3, CROUCH_H)) continue;
    if (col.ceiling(s.x, s.z, s.y + 1.2) < y + 1.1) continue;
    s.ax = s.x; s.ay = s.y; s.az = s.z; s.bx = ex; s.by = y; s.bz = ez;
    s.mt = 0; s.md = 0.24 + 0.2 * Math.max(0.3, h); s.crouch = stand ? 0 : 1; s.slideT = 0;
    setMode(s, MODE.MANTLE); ctx.onMove?.(s, 'mantle', h);
    return true;
  }
  return false;
}

/** Clipping a roof or tower on the way in must not kill: a glide's first step off a ledge is protected for a while. */
const landingGrace = (s: PlayerSim): boolean => s.safeFall === 2 && s.modeT < MOVE.landingGrace;

function onFoot(s: PlayerSim, c: Cmd, ctx: MoveCtx, wx: number, wz: number, mz: number, speedMul: number): void {
  const dt = c.dt, w = ctx.world, col = w.col;
  // Links first: zipline or ascender on USE, or SPACE while airborne near a line.
  if (pressed(s, c, B.USE) || (!s.grounded && pressed(s, c, B.JUMP))) {
    const near = findAscender(s, w), z = near >= 0 && onAscender(s, w, near) && (c.b & B.USE) !== 0 ? null : findZip(s, w);
    if (z && s.modeT > 0.3) {
      const line = w.layout.zips[z.id]!;
      const d = lookDir(s.yaw, 0);
      const dot = d.x * (line.b.x - line.a.x) + d.z * (line.b.z - line.a.z);
      s.link = z.id; s.linkT = z.t; s.linkDir = z.t < 0.04 ? 1 : z.t > 0.96 ? -1 : dot >= 0 ? 1 : -1; s.slideT = 0; s.crouch = 0; s.grounded = 0;
      setMode(s, MODE.ZIP); ctx.onMove?.(s, 'zip', 0); return;
    }
    const a = near;
    if (a >= 0 && (c.b & B.USE) !== 0) {
      const as = w.layout.ascenders[a]!;
      s.link = a; s.linkDir = s.y > (as.y0 + as.y1) / 2 ? -1 : 1; s.slideT = 0; s.crouch = 0; s.grounded = 0;
      setMode(s, MODE.ASCEND); ctx.onMove?.(s, 'ascend', 0); return;
    }
  }
  const speed = Math.hypot(s.vx, s.vz);
  const wantCrouch = (c.b & B.CROUCH) !== 0;
  // Slide.
  if (s.slideT > 0) {
    s.slideT -= dt;
    if (!wantCrouch || s.slideT <= 0 || speed < 2.6 || !s.grounded) { s.slideT = 0; s.slideGate = MOVE.slideGate; }
  } else if (wantCrouch && !(s.prevB & B.CROUCH) && s.grounded && speed > MOVE.slideMin && s.slideGate <= 0) {
    s.slideT = MOVE.slideTime;
    const k = Math.max(speed, MOVE.slideSpeed) / speed; s.vx *= k; s.vz *= k;
    ctx.onMove?.(s, 'slide', speed);
  }
  // Stance.
  if (wantCrouch) s.crouch = 1;
  else if (s.crouch && col.ceiling(s.x, s.z, s.y + 0.9, 0.28) > s.y + STAND_H) s.crouch = 0;
  const moving = Math.hypot(wx, wz) > 0.1;
  const busy = (c.b & (B.ADS | B.FIRE)) !== 0;
  const sprint = (c.b & B.SPRINT) !== 0 && mz > 0.3 && !busy && !s.crouch && s.energy > 0 && speedMul > 0.8;
  energy(s, sprint && moving, dt); s.sprint = sprint && moving ? 1 : 0;

  let target = s.crouch ? MOVE.crouch : sprint ? MOVE.sprint : mz > 0.3 ? MOVE.run : MOVE.walk;
  target *= speedMul;
  if (!s.crouch && w.terrain.height(s.x, s.z) < -0.45 && s.y < -0.4) target *= 0.72; // wading
  if (s.slideT > 0) {
    const n = w.terrain.normal(s.x, s.z);
    const onT = Math.abs(w.terrain.height(s.x, s.z) - s.y) < 0.1;
    const ax = onT ? n.x * 26 : 0, az = onT ? n.z * 26 : 0;
    s.vx += (ax + wx * 5) * dt; s.vz += (az + wz * 5) * dt;
    const v = Math.hypot(s.vx, s.vz), nv = Math.max(0, Math.min(14, v - 5.2 * dt));
    if (v > 0.01) { s.vx *= nv / v; s.vz *= nv / v; }
  } else {
    const a = (s.grounded ? MOVE.accel : moving ? MOVE.airAccel : 1.5) * dt;
    let ex = wx * target - s.vx, ez = wz * target - s.vz;
    // Airborne momentum above target speed is kept.
    if (!s.grounded && moving && speed > target) { const d = (s.vx * wx + s.vz * wz); if (d > 0) { ex = wx * speed - s.vx; ez = wz * speed - s.vz; } }
    const el = Math.hypot(ex, ez);
    if (el <= a) { s.vx += ex; s.vz += ez; } else { s.vx += (ex / el) * a; s.vz += (ez / el) * a; }
  }

  if (s.coyote > 0) s.coyote -= dt;
  const jumpNow = pressed(s, c, B.JUMP);
  if (jumpNow || ((c.b & B.JUMP) !== 0 && !s.grounded && s.vy < 3.5)) { if (tryMantle(s, ctx, wx, wz)) return; }
  if (jumpNow && (s.grounded || s.coyote > 0)) {
    const steep = w.terrain.slope(s.x, s.z) > MOVE.maxSlope && col.floor(s.x, s.z, s.y + 0.3).id === MAT_TERRAIN;
    if (!steep) { s.vy = MOVE.jump; s.grounded = 0; s.coyote = 0; if (!landingGrace(s)) s.safeFall = 0; if (s.slideT > 0) { s.slideT = 0; s.slideGate = MOVE.slideGate; } ctx.onMove?.(s, 'jump', 0); }
  } else if (!s.grounded && (jumpNow || pressed(s, c, B.SAIL)) && (s.sailOk || altitude(s, w) > 24) && altitude(s, w) > MOVE.sailMinAlt && s.modeT > 0.25) {
    setMode(s, MODE.GLIDE); s.vy = Math.max(s.vy, -8); s.crouch = 0; ctx.onMove?.(s, 'sail', 1); return;
  }
  if (!s.grounded) s.vy = Math.max(-50, s.vy - MOVE.gravity * dt);

  const v = integrate(s, dt, w, 0.55);
  if (v >= 0) {
    if (v > 2.5) ctx.onMove?.(s, 'land', s.safeFall ? Math.min(v, MOVE.fallSafe) : v);
    if (!landingGrace(s) || v > MOVE.fallSafe) { s.safeFall = 0; s.sailOk = 0; }
  }
  // Air vents.
  for (const q of w.layout.vents) if (s.vy <= 3 && Math.abs(s.y - q.y) < 0.6 && Math.hypot(s.x - q.x, s.z - q.z) < q.r) {
    s.vy = q.power; s.grounded = 0; s.coyote = 0; s.sailOk = 1; s.safeFall = 1; s.modeT = 0; s.y += 0.1; s.slideT = 0; ctx.onMove?.(s, 'vent', q.power);
  }
  // Water entry.
  if (s.y < -0.95 && col.floor(s.x, s.z, s.y + 0.5).y < -MOVE.swimDepth) { setMode(s, MODE.SWIM); s.slideT = 0; s.crouch = 0; s.grounded = 0; s.safeFall = 0; s.sailOk = 0; ctx.onMove?.(s, 'splash', -s.vy); }
}

function aerial(s: PlayerSim, c: Cmd, ctx: MoveCtx, wx: number, wz: number, mz: number): void {
  const dt = c.dt, w = ctx.world, gliding = s.mode === MODE.GLIDE;
  const alt = altitude(s, w);
  const dive = clamp(-s.pitch / 1.1, 0, 1);
  if (gliding) {
    const f = lookDir(s.yaw, 0);
    const sp = MOVE.glideSpeed * (mz > 0.1 ? 1 : mz < -0.1 ? 0.35 : 0.62) * (1 + dive * 0.35);
    const drift = Math.hypot(wx, wz) > 0.1 ? 1 : 0;
    const tx = drift ? wx * sp : f.x * sp, tz = drift ? wz * sp : f.z * sp;
    const k = damp(2.2, dt);
    s.vx = lerp(s.vx, tx, k); s.vz = lerp(s.vz, tz, k);
    s.vy = lerp(s.vy, -lerp(MOVE.glideSink, MOVE.glideDive, dive), damp(2.4, dt));
    if (pressed(s, c, B.SAIL) && alt > MOVE.autoSail + 8 && s.modeT > 0.4) { setMode(s, MODE.FREEFALL); ctx.onMove?.(s, 'freefall', 0); }
  } else {
    const sp = MOVE.freefallSide * (1 - dive * 0.35), k = damp(1.6, dt);
    s.vx = lerp(s.vx, wx * sp, k); s.vz = lerp(s.vz, wz * sp, k);
    s.vy = lerp(s.vy, -lerp(MOVE.freefallMin, MOVE.freefallMax, dive), damp(1.3, dt));
    if (alt < MOVE.autoSail || ((pressed(s, c, B.SAIL) || pressed(s, c, B.JUMP)) && s.modeT > 0.5)) { setMode(s, MODE.GLIDE); s.vy = Math.max(s.vy, -18); ctx.onMove?.(s, 'sail', 0); }
  }
  s.grounded = 0;
  const v = integrate(s, dt, w, 0.4);
  if (v >= 0) { setMode(s, MODE.FOOT); s.grounded = 1; s.sailOk = 1; s.safeFall = 2; ctx.onMove?.(s, 'touchdown', v); }
  else if (s.y < -0.9 && w.col.floor(s.x, s.z, s.y + 0.5).y < -MOVE.swimDepth) { setMode(s, MODE.SWIM); s.sailOk = 0; ctx.onMove?.(s, 'splash', 4); }
}
