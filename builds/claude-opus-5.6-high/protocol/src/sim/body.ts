import { DT, MOVE } from '../content/rules';
import { BTN, type Body, type Cmd } from '../protocol/types';
import type { CollisionWorld } from './collision';
import { clamp, lerp } from './math';

export function newBody(x: number, y: number, z: number, yaw: number): Body {
  return { x, y, z, vx: 0, vy: 0, vz: 0, yaw, pitch: 0, ground: true, crouch: 0, land: 0, hop: 0, phase: 0, jumpHeld: false };
}

export const eyeHeight = (b: Body) => lerp(MOVE.eye, MOVE.crouchEye, b.crouch);
export const speedOf = (b: Body) => Math.hypot(b.vx, b.vz);

export interface MoveOut { jumped: boolean; landed: number; step: boolean }
const out: MoveOut = { jumped: false, landed: 0, step: false };
const p = { x: 0, y: 0, z: 0 };

/** One fixed 64 Hz movement step. Pure with respect to (body, cmd, world); used by server, prediction and bots. */
export function stepBody(b: Body, c: Cmd, world: CollisionWorld, maxSpeed: number, frozen: boolean): MoveOut {
  out.jumped = false; out.landed = 0; out.step = false;
  b.yaw = c.yaw; b.pitch = clamp(c.pitch, -1.54, 1.54);

  // stance
  const wantCrouch = (c.btn & BTN.crouch) !== 0;
  const prevH = lerp(MOVE.height, MOVE.crouchHeight, b.crouch);
  let nc = clamp(b.crouch + (wantCrouch ? DT : -DT) / MOVE.crouchTime, 0, 1);
  if (nc < b.crouch) {
    const h = lerp(MOVE.height, MOVE.crouchHeight, nc);
    if (h > prevH && !world.fits(b.x, b.z, MOVE.radius - 0.01, b.y, h, MOVE.stepUp)) nc = b.crouch;
  }
  b.crouch = nc;
  const height = lerp(MOVE.height, MOVE.crouchHeight, b.crouch);

  // wish direction
  let f = 0, s = 0;
  if (!frozen) {
    if (c.btn & BTN.fwd) f++; if (c.btn & BTN.back) f--;
    if (c.btn & BTN.right) s++; if (c.btn & BTN.left) s--;
  }
  const sy = Math.sin(b.yaw), cy = Math.cos(b.yaw);
  let wx = sy * f + cy * s, wz = cy * f - sy * s;
  const wl = Math.hypot(wx, wz);
  if (wl > 0) { wx /= wl; wz /= wl; }
  let speed = maxSpeed;
  if (b.crouch > 0.4) speed *= MOVE.crouchMult; else if (c.btn & BTN.walk) speed *= MOVE.walkMult;
  speed *= 1 - 0.45 * b.land - 0.25 * b.hop;
  if (b.ground) {
    const tx = wl > 0 ? wx * speed : 0, tz = wl > 0 ? wz * speed : 0;
    const dx = tx - b.vx, dz = tz - b.vz, d = Math.hypot(dx, dz);
    // stopping or reversing uses the stronger counter-strafe rate
    const opposing = wl === 0 || b.vx * wx + b.vz * wz < -0.05 || Math.hypot(b.vx, b.vz) > speed + 0.05;
    const a = (opposing ? MOVE.decel : MOVE.accel) * DT;
    if (d <= a) { b.vx = tx; b.vz = tz; } else { b.vx += (dx / d) * a; b.vz += (dz / d) * a; }
  } else if (wl > 0) {
    const cur = Math.hypot(b.vx, b.vz);
    const nx = b.vx + wx * MOVE.airAccel * DT, nz = b.vz + wz * MOVE.airAccel * DT, n = Math.hypot(nx, nz);
    const lim = Math.max(cur, 1.6), k = n > lim ? lim / n : 1;
    b.vx = nx * k; b.vz = nz * k;
  }

  // jump: edge triggered, no auto-hop
  const jump = (c.btn & BTN.jump) !== 0 && !frozen;
  if (jump && !b.jumpHeld && b.ground && b.crouch < 0.5) {
    b.vy = MOVE.jumpVel * (1 - 0.3 * b.hop); b.ground = false; b.hop = Math.min(1, b.hop + 0.5); out.jumped = true;
  }
  b.jumpHeld = jump;
  b.land = Math.max(0, b.land - DT / 0.32);
  b.hop = Math.max(0, b.hop - DT / 1.1);

  // horizontal move + push-out
  p.x = b.x + b.vx * DT; p.y = b.y; p.z = b.z + b.vz * DT;
  const wantX = p.x, wantZ = p.z;
  world.resolveCircle(p, MOVE.radius, b.y, height, b.ground ? MOVE.stepUp : 0.12);
  // a step only counts when there is headroom above it
  if (b.ground) {
    const sup = world.support(p.x, p.z, MOVE.radius * 0.6, b.y, MOVE.stepUp, 0);
    if (sup > b.y + 0.02 && !world.fits(p.x, p.z, MOVE.radius - 0.01, sup, height, 0.02) && !world.fits(p.x, p.z, MOVE.radius - 0.01, sup, height, MOVE.stepUp)) { p.x = b.x; p.z = b.z; }
  }
  if (Math.abs(p.x - wantX) > 1e-5 || Math.abs(p.z - wantZ) > 1e-5) {
    b.vx = clamp((p.x - b.x) / DT, -Math.abs(b.vx), Math.abs(b.vx)); b.vz = clamp((p.z - b.z) / DT, -Math.abs(b.vz), Math.abs(b.vz));
  }
  const moved = Math.hypot(p.x - b.x, p.z - b.z);
  b.x = p.x; b.z = p.z;

  // vertical
  if (b.ground) {
    const sup = world.support(b.x, b.z, MOVE.radius * 0.6, b.y, MOVE.stepUp, 0.45);
    if (sup === -Infinity) { b.ground = false; b.vy = 0; } else b.y = sup;
  }
  if (!b.ground) {
    const oldY = b.y;
    b.vy -= MOVE.gravity * DT;
    let ny = b.y + b.vy * DT;
    if (b.vy > 0) {
      const ceil = world.ceiling(b.x, b.z, MOVE.radius * 0.8, oldY + 0.5, height + 0.4);
      if (ny + height > ceil) { ny = ceil - height; b.vy = 0; }
    } else {
      const sup = world.support(b.x, b.z, MOVE.radius * 0.6, oldY, 0.12, oldY - ny);
      if (sup > -Infinity && ny <= sup) {
        ny = sup; b.ground = true;
        const impact = -b.vy; b.vy = 0;
        out.landed = impact;
        b.land = clamp((impact - 2) / 5, 0.15, 1);
      }
    }
    b.y = ny;
    if (b.y < -20) { b.y = 0; b.vy = 0; b.ground = true; }
  }

  // gait
  if (b.ground && moved > 0.002) {
    const before = Math.floor(b.phase);
    b.phase += moved / 0.78; // ~0.78 m per footfall
    if (Math.floor(b.phase) !== before) out.step = true;
    if (b.phase > 1024) b.phase -= 1024;
  }
  return out;
}
