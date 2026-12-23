import { UTILITY, WEAPONS, type UtilityId, type WeaponId } from '../content/weapons';
import { clamp, smooth } from '../sim/math';
import { GUN_META } from './models';
import { mat, mul, point, trs, type M4 } from './mat';

export interface ViewModelIn {
  weapon: WeaponId | UtilityId; speed: number; ground: boolean; phase: number; crouch: number; vy: number;
  reload: number; draw: number; throwing: number; scope: number; yaw: number; pitch: number; inspect: boolean; act: boolean; lefty: boolean; reduced: boolean;
}

/** Procedural first-person animation. Purely cosmetic: the aim ray never reads any of this. */
export class ViewModel {
  gun: M4 = mat(); parts = new Float32Array(16 * 14); arms = new Float32Array(16 * 14);
  muzzle = { x: 0, y: 0, z: 0 }; eject = { x: 0, y: 0, z: 0 };
  hidden = false;
  private kickZ = 0; private kickP = 0; private kickR = 0; private vz = 0; private vp = 0; private vr = 0; private swayX = 0; private swayY = 0; private ly = 0; private lp = 0; private dip = 0; private vd = 0; private cycle = 0; private insp = 0; private throwT = 9; private wasThrow = 0; private wasGround = true; private lastVy = 0; private bobT = 0; private bob = 0;
  fire(w: WeaponId) { const d = WEAPONS[w], k = d.cls === 'sidearm' ? 0.8 : d.cls === 'smg' ? 0.62 : d.cls === 'rifle' ? 0.95 : w === 'atlas' ? 1 : 1.9; this.vz -= 2.1 * k; this.vp += 5.5 * k; this.vr += (Math.random() - 0.5) * 6 * k; this.cycle = 1; if (w === 'tool') this.cycle = 1; }
  released() { this.throwT = 0; }
  update(dt: number, cam: M4, s: ViewModelIn) {
    dt = Math.min(dt, 0.05); const util = s.weapon in UTILITY, w = s.weapon as WeaponId, meta = util ? GUN_META.tool : GUN_META[w], tool = s.weapon === 'tool';
    const spring = (x: number, v: number, k: number, c: number): [number, number] => { v += (-x * k - v * c) * dt; return [x + v * dt, v]; };
    [this.kickZ, this.vz] = spring(this.kickZ, this.vz, 420, 30); [this.kickP, this.vp] = spring(this.kickP, this.vp, 380, 28); [this.kickR, this.vr] = spring(this.kickR, this.vr, 300, 22);
    let dy = s.yaw - this.ly; if (dy > Math.PI) dy -= Math.PI * 2; if (dy < -Math.PI) dy += Math.PI * 2; const dp = s.pitch - this.lp; this.ly = s.yaw; this.lp = s.pitch;
    const k = Math.exp(-dt * 11); this.swayX = clamp(this.swayX * k - dy * 0.32, -0.06, 0.06); this.swayY = clamp(this.swayY * k - dp * 0.32, -0.05, 0.05);
    if (s.ground && !this.wasGround) this.vd -= clamp(-this.lastVy * 0.16, 0.1, 1.2); this.wasGround = s.ground; this.lastVy = s.vy; [this.dip, this.vd] = spring(this.dip, this.vd, 180, 20);
    const mv = s.ground ? clamp(s.speed / 5, 0, 1) : 0; this.bob += (mv - this.bob) * (1 - Math.exp(-dt * 9)); this.bobT = s.phase * Math.PI; const bk = this.bob * (s.reduced ? 0.3 : 1);
    this.cycle = Math.max(0, this.cycle - dt / (w === 'longglass' ? 1.1 : w === 'rampart' ? 0.65 : tool ? 0.42 : 0.09)); this.insp += ((s.inspect ? 1 : 0) - this.insp) * (1 - Math.exp(-dt * 6)); this.throwT += dt; this.wasThrow = s.throwing;
    const t = performance.now() / 1000;

    let x = 0.122, y = -0.158, z = 0.3, yaw = -0.02, pitch = 0.0, roll = 0.0;
    if (!meta.two && !tool && !util) { x = 0.085; y = -0.135; z = 0.4; yaw = -0.015; } if (tool) { x = 0.17; y = -0.165; z = 0.4; yaw = -0.32; pitch = 0.42; roll = 0.2; } if (util) { x = 0.16; y = -0.15; z = 0.4; pitch = 0.1; }
    if (w === 'atlas') { y -= 0.03; x += 0.012; } if (w === 'longglass') { y -= 0.022; x += 0.006; } if (w === 'rampart') { y -= 0.012; x += 0.01; } if (w === 'sable') y -= 0.012; if (w === 'kite' || w === 'vectora' || w === 'lumen') z += 0.045;
    x += Math.sin(this.bobT) * 0.0075 * bk + this.swayX * 0.5; y += -Math.abs(Math.cos(this.bobT)) * 0.009 * bk + this.swayY * 0.4 + this.dip * 0.5 + Math.sin(t * 1.5) * 0.0011 - s.crouch * 0.006; z += -bk * 0.012; roll += Math.sin(this.bobT) * 0.018 * bk + this.swayX * 1.4; yaw += this.swayX * 0.9; pitch += this.swayY * 0.8 + Math.sin(t * 1.5 + 1) * 0.0025;
    if (!s.ground) { y -= clamp(s.vy * 0.004, -0.02, 0.02); pitch += clamp(-s.vy * 0.006, -0.04, 0.04); }
    z += this.kickZ * 0.55; pitch += this.kickP * 0.42; roll += this.kickR * 0.06; y += this.kickP * 0.012;
    if (s.draw > 0) { const d = s.draw * s.draw; y -= 0.24 * d; pitch -= 0.75 * d; roll -= 0.35 * d; }
    if (s.act) { y -= 0.3; }
    let mag = [0, 0, 0], magOn = 0, bolt = 0, pump = 0, lh: [number, number, number] = [...meta.fore], lOut = 0;
    if (s.reload > 0) {
      const r = s.reload, e = smooth(r / 0.14) * (1 - smooth((r - 0.84) / 0.16));
      if (w === 'rampart') { roll += 0.5 * e; pitch += 0.18 * e; y -= 0.02 * e; const c = Math.sin(clamp(r, 0, 1) * Math.PI); lh = [0.0, -0.03 - 0.12 * (1 - c), 0.06 + 0.05 * c]; } else {
        roll += (meta.two ? 0.42 : 0.35) * e; pitch += (meta.two ? 0.16 : 0.26) * e; y -= 0.035 * e; x -= 0.035 * e; yaw += 0.22 * e;
        const out = smooth((r - 0.14) / 0.16), inn = smooth((r - 0.42) / 0.2), d = out * (1 - inn); mag = [-0.05 * d, -0.34 * d, -0.06 * d]; magOn = smooth((r - 0.06) / 0.08) * (1 - smooth((r - 0.66) / 0.1));
        const b = smooth((r - 0.74) / 0.06) * (1 - smooth((r - 0.83) / 0.05)); bolt = b; const mh = meta.magHand; lh = [meta.fore[0] + (mh[0] + mag[0] - meta.fore[0]) * magOn, meta.fore[1] + (mh[1] + mag[1] - meta.fore[1]) * magOn, meta.fore[2] + (mh[2] + mag[2] - meta.fore[2]) * magOn];
        if (b > 0) lh = [lh[0] - 0.035 * b, lh[1] + 0.05 * b, lh[2] - 0.16 * b]; if (r > 0.6 && r < 0.7) { y += 0.008; pitch += 0.03; }
      }
    }
    if (this.cycle > 0 && !util) { const c = this.cycle; if (w === 'longglass') { const q = c < 0.75 && c > 0.15 ? Math.sin(((c - 0.15) / 0.6) * Math.PI) : 0; bolt = q; roll -= 0.22 * q; pitch += 0.06 * q; } else if (w === 'rampart') { const q = c < 0.8 && c > 0.1 ? Math.sin(((c - 0.1) / 0.7) * Math.PI) : 0; pump = q; pitch += 0.05 * q; lh = [lh[0], lh[1], lh[2] - 0.085 * q]; } else if (tool) { const q = Math.sin((1 - c) * Math.PI); x -= 0.26 * q; z += 0.13 * q; yaw -= 0.8 * q; pitch -= 0.35 * q; roll += 0.5 * q; } else bolt = Math.max(bolt, c); }
    if (util) { const c = smooth(s.throwing / 0.28); y += 0.07 * c; z -= 0.13 * c; x += 0.04 * c; pitch += 0.75 * c; if (this.throwT < 0.3) { const q = Math.sin((this.throwT / 0.3) * Math.PI); z += 0.3 * q; y += 0.06 * q; pitch -= 0.9 * q; } lOut = 0.12; }
    if (this.insp > 0.01) { const i = this.insp; yaw += (0.75 + Math.sin(t * 1.3) * 0.18) * i; roll += (-0.55 + Math.sin(t * 0.9) * 0.2) * i; x -= 0.05 * i; y += 0.045 * i; z += 0.06 * i; pitch += 0.12 * i; }
    this.hidden = s.scope > 0 && !!(!util && WEAPONS[w].scope?.overlay);
    const m = s.lefty ? -1 : 1; trs(L, x * m, y, z, yaw * m, pitch, roll * m); mul(this.gun, cam, L);
    const put = (arr: Float32Array, i: number, q: M4) => arr.set(q, i * 16);
    put(this.parts, 0, this.gun); trs(L, mag[0], mag[1], mag[2], 0, -mag[1] * 0.9, 0); put(this.parts, 1, mul(A, this.gun, L));
    const bz = w === 'rook' ? 0 : w === 'longglass' ? -0.07 : -0.034; trs(L, 0, 0, bz * bolt); put(this.parts, 2, mul(A, this.gun, L)); trs(L, 0, 0, -0.085 * pump); put(this.parts, 3, mul(A, this.gun, L));
    trs(L, 0, util ? -0.01 : 0, 0, 0, 0, 0); put(this.arms, 4, mul(A, this.gun, L));
    if (lOut || tool) { trs(L, -0.2 * m, -0.34, 0.26, 0.2, 0.3, 0); mul(A, cam, L); } else { trs(L, lh[0], lh[1], lh[2], 0, 0, 0); mul(A, this.gun, L); }
    put(this.arms, 5, A);
    this.muzzle = point(this.gun, 0, meta.bore, meta.muzzle); this.eject = point(this.gun, 0.03, meta.eject[0], meta.eject[1]);
  }
}
const L = mat(), A = mat();
