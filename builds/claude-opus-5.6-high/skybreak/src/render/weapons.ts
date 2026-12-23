import type { Scene } from '@babylonjs/core/scene';
import { Geo, rgb, type RGB } from './meshkit';

/** Weapon silhouettes: ceramic housings, copper pipes and organ-like vents. Barrel along +z, origin at the grip. */
export interface WeaponModel { geo: Geo; muzzle: number; fore: number; up: number; len: number }
const CER = rgb(0xf1ead9), COP = rgb(0xc9794a), DK = rgb(0x3b4248), WD = rgb(0x8a5a38), TEAL = rgb(0x3aa79c), GL = rgb(0x8ff5e6), RED = rgb(0xd9553b), GOLD = rgb(0xe0aa3e), IND = rgb(0x4b5fa8), VIO = rgb(0x8a6bd0);
const CU = 3, ST = 4, GLOW = 9, CL = 0;

function tube(g: Geo, z0: number, z1: number, r: number, c: RGB, m = CU, x = 0, y = 0, r1 = r): void { g.lathe([[0.001, z0], [r, z0], [lerp2(r, r1, 0.5), (z0 + z1) / 2], [r1, z1], [0.001, z1]], 10, c, m, 'z', x, y, 0); }
const lerp2 = (a: number, b: number, t: number): number => a + (b - a) * t;
function grip(g: Geo, c: RGB = WD): void { const f = g.verts; g.box(0, -0.075, 0, 0.042, 0.15, 0.06, c, CL, 0.9); g.rot(f, 'x', 0.28); g.box(0, -0.035, 0.065, 0.014, 0.012, 0.07, DK, ST); }
function stock(g: Geo, c: RGB, len = 0.24): void { const f = g.verts; g.box(0, -0.01, -len / 2 - 0.04, 0.045, 0.085, len, c, CL, 1, 1); g.xform(f, (p) => ({ x: p.x, y: p.z < -len * 0.6 ? p.y * 1.35 - 0.02 : p.y, z: p.z })); g.box(0, -0.03, -len - 0.05, 0.05, 0.13, 0.025, DK, CL); }

export function buildWeapon(id: number): WeaponModel {
  const g = new Geo();
  switch (id) {
    case 0: // Wayfarer Rifle
      grip(g); stock(g, WD); g.box(0, 0.025, 0.14, 0.062, 0.1, 0.36, CER, CL, 0.86); g.box(0, 0.035, 0.42, 0.05, 0.055, 0.24, WD, CL); tube(g, 0.3, 0.74, 0.014, COP); tube(g, 0.7, 0.8, 0.022, COP, CU, 0, 0, 0.026); tube(g, 0.32, 0.56, 0.01, COP, CU, 0, 0.055);
      g.box(0, -0.09, 0.17, 0.034, 0.15, 0.07, DK, ST); g.box(0, 0.095, 0.16, 0.02, 0.03, 0.14, DK, ST); g.ball(0, 0.12, 0.13, 0.024, GL, GLOW, 1, 1, 0.5, 8); g.box(0.034, 0.03, 0.1, 0.006, 0.03, 0.14, TEAL, CL); g.box(-0.034, 0.03, 0.1, 0.006, 0.03, 0.14, TEAL, CL);
      return { geo: g, muzzle: 0.8, fore: 0.4, up: 0.03, len: 1.06 };
    case 1: // Tempest Carbine
      grip(g, DK); g.box(0, 0.0, -0.14, 0.03, 0.03, 0.22, COP, CU); g.box(0, -0.02, -0.25, 0.045, 0.12, 0.03, DK, CL); g.box(0, 0.03, 0.12, 0.068, 0.115, 0.3, IND, CL, 0.8); g.lathe([[0.02, 0.26], [0.05, 0.29], [0.034, 0.34], [0.048, 0.38], [0.032, 0.43], [0.044, 0.47], [0.02, 0.5]], 10, COP, CU, 'z', 0, 0.02); tube(g, 0.48, 0.6, 0.017, DK, ST, 0, 0.02);
      g.box(0, -0.1, 0.13, 0.034, 0.17, 0.06, CER, CL); g.box(0, 0.105, 0.08, 0.024, 0.03, 0.1, DK, ST); g.box(0, 0.125, 0.12, 0.026, 0.026, 0.01, GL, GLOW);
      return { geo: g, muzzle: 0.6, fore: 0.3, up: 0.03, len: 0.86 };
    case 2: // Breakwater Scattergun
      grip(g); stock(g, WD, 0.28); g.box(0, 0.02, 0.1, 0.07, 0.1, 0.24, COP, CU, 0.9); tube(g, 0.2, 0.84, 0.024, DK, ST, 0, 0.045); tube(g, 0.2, 0.72, 0.02, COP, CU, 0, -0.008); g.box(0, -0.01, 0.46, 0.066, 0.062, 0.18, WD, CL, 0.9); g.lathe([[0.03, 0.8], [0.046, 0.86], [0.04, 0.86]], 12, COP, CU, 'z', 0, 0.045); g.box(0.037, 0.03, 0.1, 0.006, 0.03, 0.08, RED, GLOW);
      return { geo: g, muzzle: 0.86, fore: 0.46, up: -0.02, len: 1.18 };
    case 3: // Coil Shotgun
      grip(g, DK); g.box(0, 0.0, -0.13, 0.05, 0.07, 0.2, CER, CL); g.box(0, 0.025, 0.12, 0.08, 0.11, 0.26, CER, CL, 0.85); for (let i = 0; i < 6; i++) g.lathe([[0.03, 0.26 + i * 0.05], [0.05, 0.275 + i * 0.05], [0.03, 0.29 + i * 0.05]], 12, i % 2 ? COP : GOLD, CU, 'z', 0, 0.03); tube(g, 0.24, 0.62, 0.028, DK, ST, 0, 0.03); g.box(0, -0.06, 0.3, 0.04, 0.05, 0.14, WD, CL); g.box(0.042, 0.03, 0.12, 0.006, 0.02, 0.16, GL, GLOW);
      return { geo: g, muzzle: 0.62, fore: 0.32, up: -0.04, len: 0.86 };
    case 4: // Needler SMG
      grip(g, DK); g.box(0, 0.03, 0.09, 0.058, 0.09, 0.28, TEAL, CL, 0.8); tube(g, 0.2, 0.38, 0.013, COP, CU, 0, 0.03); g.box(0, 0.03, 0.27, 0.034, 0.05, 0.1, CER, CL); g.lathe([[0.001, -0.045], [0.07, -0.04], [0.07, 0.04], [0.001, 0.045]], 14, COP, CU, 'y', 0, -0.05, 0.16); g.box(0, 0.09, 0.05, 0.016, 0.03, 0.08, DK, ST); g.box(0, 0.0, -0.09, 0.02, 0.02, 0.14, DK, ST); g.box(0, -0.02, -0.16, 0.03, 0.08, 0.02, DK, ST); g.box(0, 0.108, 0.08, 0.018, 0.012, 0.012, RED, GLOW);
      return { geo: g, muzzle: 0.38, fore: 0.24, up: -0.02, len: 0.56 };
    case 5: // Sundial DMR
      grip(g); stock(g, WD, 0.3); g.box(0, 0.02, 0.16, 0.056, 0.085, 0.42, CER, CL, 0.85); g.box(0, 0.015, 0.48, 0.046, 0.05, 0.26, WD, CL); tube(g, 0.36, 1.02, 0.013, DK, ST, 0, 0.02); g.lathe([[0.016, 1], [0.03, 1.03], [0.03, 1.1], [0.018, 1.12]], 10, COP, CU, 'z', 0, 0.02);
      g.lathe([[0.03, 0.02], [0.034, 0.06], [0.024, 0.12], [0.024, 0.24], [0.036, 0.3], [0.036, 0.33], [0.001, 0.325]], 12, GOLD, CU, 'z', 0, 0.115); g.ball(0, 0.115, 0.325, 0.028, GL, GLOW, 1, 1, 0.2, 8); g.box(0, 0.08, 0.17, 0.016, 0.03, 0.1, DK, ST); g.box(0, -0.065, 0.2, 0.034, 0.09, 0.08, DK, ST); g.lathe([[0.001, -0.006], [0.05, -0.004], [0.05, 0.004], [0.001, 0.006]], 14, GOLD, CU, 'y', 0, 0.07, 0.42);
      return { geo: g, muzzle: 1.12, fore: 0.48, up: 0.0, len: 1.42 };
    case 6: // Longwake Rail
      grip(g, DK); stock(g, CER, 0.26); g.box(0, 0.02, 0.14, 0.066, 0.1, 0.34, VIO, CL, 0.85); for (const s of [-1, 1]) { g.box(s * 0.026, 0.025, 0.68, 0.014, 0.05, 0.86, CER, CL); g.box(s * 0.017, 0.025, 0.7, 0.004, 0.018, 0.82, GL, GLOW); } for (let i = 0; i < 4; i++) g.lathe([[0.03, 0.36 + i * 0.2], [0.048, 0.37 + i * 0.2], [0.048, 0.4 + i * 0.2], [0.03, 0.41 + i * 0.2]], 12, COP, CU, 'z', 0, 0.025);
      g.lathe([[0.034, -0.02], [0.03, 0.06], [0.026, 0.22], [0.042, 0.32], [0.042, 0.36], [0.001, 0.355]], 12, DK, ST, 'z', 0, 0.125); g.ball(0, 0.125, 0.355, 0.034, VIO, GLOW, 1, 1, 0.2, 8); g.box(0, -0.06, 0.2, 0.04, 0.08, 0.1, COP, CU);
      return { geo: g, muzzle: 1.12, fore: 0.44, up: -0.01, len: 1.4 };
    case 7: // Harbor Pistol
      grip(g); g.box(0, 0.03, 0.07, 0.036, 0.05, 0.2, CER, CL, 0.85); tube(g, 0.14, 0.22, 0.012, COP, CU, 0, 0.03); g.box(0, 0.06, 0.06, 0.014, 0.014, 0.16, COP, CU); g.box(0.02, 0.03, 0.05, 0.004, 0.016, 0.06, TEAL, GLOW);
      return { geo: g, muzzle: 0.22, fore: 0.03, up: -0.05, len: 0.3 };
    default: // Gale Launcher
      grip(g, DK); g.box(0, 0.0, -0.14, 0.05, 0.07, 0.2, WD, CL); g.lathe([[0.05, -0.02], [0.085, 0.03], [0.085, 0.2], [0.06, 0.24]], 14, COP, CU, 'z', 0, 0.03); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; g.ball(Math.sin(a) * 0.075, 0.03 + Math.cos(a) * 0.075, 0.12, 0.032, GL, GLOW, 1, 1, 1.4, 8); }
      g.lathe([[0.05, 0.22], [0.046, 0.4], [0.06, 0.5], [0.1, 0.58], [0.092, 0.58], [0.05, 0.5]], 16, CER, CL, 'z', 0, 0.03); g.box(0, -0.055, 0.34, 0.04, 0.05, 0.12, WD, CL);
      return { geo: g, muzzle: 0.58, fore: 0.34, up: -0.05, len: 0.82 };
  }
}

export function buildItem(id: number): Geo {
  const g = new Geo();
  switch (id) {
    case 0: g.lathe([[0.001, -0.13], [0.045, -0.12], [0.045, 0.06], [0.02, 0.09], [0.008, 0.16], [0.001, 0.16]], 12, CER, CL); g.lathe([[0.047, -0.08], [0.047, -0.02]], 12, RED, GLOW); g.box(0, -0.14, 0, 0.07, 0.02, 0.07, RED, CL); break;
    case 1: g.box(0, 0, 0, 0.34, 0.2, 0.2, CER, CL, 0.92); g.box(0, 0.13, 0, 0.12, 0.05, 0.03, DK, ST); g.box(0, 0, -0.102, 0.1, 0.03, 0.01, RED, GLOW); g.box(0, 0, -0.102, 0.03, 0.1, 0.01, RED, GLOW); g.box(0, 0, 0.102, 0.1, 0.03, 0.01, RED, GLOW); g.box(0, 0, 0.102, 0.03, 0.1, 0.01, RED, GLOW); g.box(0, 0.02, 0, 0.35, 0.02, 0.21, COP, CU); break;
    case 2: g.lathe([[0.001, -0.14], [0.09, -0.12], [0.1, -0.02], [0.06, 0.07], [0.03, 0.1], [0.03, 0.16], [0.001, 0.16]], 14, rgb(0x5bc4e8), GLOW); g.lathe([[0.032, 0.1], [0.044, 0.12], [0.044, 0.19], [0.001, 0.19]], 10, COP, CU); g.lathe([[0.102, -0.06], [0.107, -0.05], [0.107, -0.02], [0.1, -0.01]], 14, COP, CU); break;
    case 3: for (let i = 0; i < 6; i++) { const f = g.verts; g.box(0.075, 0, 0, 0.03, 0.22, 0.07, CER, CL); g.rot(f, 'y', i * 1.047); } g.ball(0, 0, 0, 0.065, rgb(0x6fb6ff), GLOW, 1, 1.5, 1); break;
    case 4: g.lathe([[0.001, -0.1], [0.06, -0.1], [0.065, 0], [0.06, 0.1], [0.001, 0.1]], 12, rgb(0x8fa3a8), CL); for (let i = 0; i < 4; i++) { const f = g.verts; g.box(0.062, 0, 0, 0.012, 0.14, 0.02, COP, CU); g.rot(f, 'y', i * 1.57); } g.ball(0, 0.12, 0, 0.03, WHITE_, GLOW); break;
    case 5: g.lathe([[0.001, -0.05], [0.12, -0.045], [0.07, -0.03], [0.07, 0.03], [0.12, 0.045], [0.001, 0.05]], 16, COP, CU, 'z'); g.box(0, 0.14, 0, 0.02, 0.14, 0.02, DK, ST); for (const s of [-1, 0, 1]) { const f = g.verts; g.box(0, 0.24, 0.0, 0.016, 0.08, 0.016, DK, ST); g.rot(f, 'z', s * 0.6, 0, 0.2, 0); } break;
    case 6: g.lathe([[0.001, -0.12], [0.09, -0.12], [0.03, -0.05], [0.03, 0.05], [0.07, 0.09], [0.001, 0.09]], 12, COP, CU); g.ball(0, 0.15, 0, 0.055, rgb(0xffd06a), GLOW); break;
    default: g.ball(0, 0, 0, 0.09, GL, GLOW); for (let i = 0; i < 3; i++) { const f = g.verts; g.lathe([[0.1, -0.012], [0.115, 0], [0.1, 0.012]], 18, COP, CU); g.rot(f, 'x', 1.2 * i); g.rot(f, 'z', 0.9 * i); }
  }
  return g;
}
const WHITE_ = rgb(0xffffff);

export function buildAmmo(type: number): Geo {
  const g = new Geo(), c = [rgb(0xe8c56a), rgb(0xd9553b), rgb(0x6d8fd0), rgb(0x7fe8dc)][type]!;
  g.box(0, 0.06, 0, 0.3, 0.12, 0.2, DK, ST, 0.94); g.box(0, 0.125, 0, 0.27, 0.012, 0.17, c, GLOW);
  for (let i = 0; i < 3; i++) g.lathe([[0.001, 0.12], [0.022, 0.12], [0.022, 0.2], [0.008, 0.24], [0.001, 0.24]], 8, type === 1 ? RED : GOLD, CU, 'y', -0.08 + i * 0.08, 0, 0);
  return g;
}
export type { Scene };
