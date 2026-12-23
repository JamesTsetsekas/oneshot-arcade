import { F_BRUSH, F_CHASM, MAP, type MapDef } from './glassRavine';

/** Fog of war on a coarse grid. One cell covers 2x2 world units. */
export const VN = MAP / 2;
export const VIS_HIDDEN = 0;
export const VIS_EXPLORED = 1;
export const VIS_VISIBLE = 2;

export class VisionGrid {
  /** walking height per coarse cell */
  private h = new Float32Array(VN * VN);
  readonly brush = new Uint8Array(VN * VN);
  /** per player: tick stamp of last visibility refresh and explored bits */
  readonly now: Uint8Array[] = [new Uint8Array(VN * VN), new Uint8Array(VN * VN)];
  readonly explored: Uint8Array[] = [new Uint8Array(VN * VN), new Uint8Array(VN * VN)];

  constructor(map: MapDef) {
    for (let j = 0; j < VN; j++) {
      for (let i = 0; i < VN; i++) {
        let m = -9;
        let br = 0;
        for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
          const k = (j * 2 + b) * MAP + i * 2 + a;
          m = Math.max(m, map.flags[k] & F_CHASM ? 0 : map.level[k]);
          if (map.flags[k] & F_BRUSH) br++;
        }
        this.h[j * VN + i] = m;
        this.brush[j * VN + i] = br >= 2 ? 1 : 0;
      }
    }
  }

  levelAt(x: number, z: number): number {
    const i = x >> 1;
    const j = z >> 1;
    return i < 0 || j < 0 || i >= VN || j >= VN ? 0 : this.h[j * VN + i];
  }

  clearNow(): void {
    this.now[0].fill(0);
    this.now[1].fill(0);
  }

  revealAll(p: number): void {
    this.now[p].fill(1);
    this.explored[p].fill(1);
  }

  /** Marks everything a viewer sees. `eye` is the viewer's elevation in levels. */
  reveal(p: number, x: number, z: number, radius: number, eye: number): void {
    const now = this.now[p];
    const exp = this.explored[p];
    const cx = x / 2 - 0.5;
    const cz = z / 2 - 0.5;
    const r = radius / 2;
    const ci = Math.min(VN - 1, Math.max(0, x >> 1));
    const cj = Math.min(VN - 1, Math.max(0, z >> 1));
    const inBrush = this.brush[cj * VN + ci] === 1;
    const i0 = Math.max(0, Math.ceil(cx - r));
    const i1 = Math.min(VN - 1, Math.floor(cx + r));
    const j0 = Math.max(0, Math.ceil(cz - r));
    const j1 = Math.min(VN - 1, Math.floor(cz + r));
    const lim = eye + 0.55;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = j * VN + i;
        if (now[k]) continue;
        const dx = i - cx;
        const dz = j - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 > r * r) continue;
        if (this.h[k] > lim) continue;
        if (this.brush[k] && !inBrush && d2 > 4) continue;
        if (d2 > 2.2 && !this.ray(ci, cj, i, j, lim, inBrush)) continue;
        now[k] = 1;
        exp[k] = 1;
      }
    }
  }

  private ray(i0: number, j0: number, i1: number, j1: number, lim: number, inBrush: boolean): boolean {
    const di = i1 - i0;
    const dj = j1 - j0;
    const n = Math.max(di < 0 ? -di : di, dj < 0 ? -dj : dj);
    for (let s = 1; s < n; s++) {
      const i = Math.round(i0 + (di * s) / n);
      const j = Math.round(j0 + (dj * s) / n);
      const k = j * VN + i;
      if (this.h[k] > lim) return false;
      if (this.brush[k] && !inBrush) return false;
    }
    return true;
  }

  visible(p: number, x: number, z: number): boolean {
    const i = x >> 1;
    const j = z >> 1;
    return i >= 0 && j >= 0 && i < VN && j < VN && this.now[p][j * VN + i] === 1;
  }

  isExplored(p: number, x: number, z: number): boolean {
    const i = x >> 1;
    const j = z >> 1;
    return i >= 0 && j >= 0 && i < VN && j < VN && this.explored[p][j * VN + i] === 1;
  }
}
