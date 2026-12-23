import { FL } from '../network-protocol/snapshot';
import { map } from '../renderer/heightfield';
import type { World } from '../renderer/views';
import { T_BARRIER, T_ORE, T_POD, T_PYLON, T_SPIKE, T_VENT } from '../simulation-core/state';
import { F_BLOCK, F_BRIDGE, F_BRUSH, F_CHASM, F_RAMP, MAP } from '../world/glassRavine';
import { VN } from '../world/visibility';

export interface MapPing { x: number; z: number; t: number; color: string }

let base: HTMLCanvasElement | null = null;
/** Static terrain picture shared by the minimap and the pre-match preview. */
export function mapImage(): HTMLCanvasElement {
  if (base) return base;
  const S = 2;
  const c = document.createElement('canvas');
  c.width = c.height = MAP * S;
  const g = c.getContext('2d')!;
  const img = g.createImageData(MAP * S, MAP * S);
  const lv = (i: number, j: number) => map.level[Math.max(0, Math.min(MAP - 1, j)) * MAP + Math.max(0, Math.min(MAP - 1, i))];
  for (let j = 0; j < MAP * S; j++) for (let i = 0; i < MAP * S; i++) {
    const x = Math.floor(i / S);
    const z = Math.floor(j / S);
    const f = map.flags[z * MAP + x];
    const l = Math.max(-1, lv(x, z));
    const shade = (lv(x + 1, z) - lv(x - 1, z) + lv(x, z + 1) - lv(x, z - 1)) * 0.5;
    let c3 = [30 + l * 15, 39 + l * 16, 46 + l * 16];
    if (f & F_CHASM) c3 = [8, 52, 58];
    else if (f & F_BRIDGE) c3 = [98, 92, 80];
    else if (f & F_BLOCK) c3 = [16, 20, 26];
    else if (f & F_RAMP) c3 = [84 + l * 9, 82 + l * 9, 74 + l * 8];
    else if (f & F_BRUSH) c3 = [22, 66, 62];
    const k = 1 - Math.max(-0.35, Math.min(0.35, shade * 0.22)) + (((x * 7 + z * 13) % 5) - 2) * 0.012;
    const o = (j * MAP * S + i) * 4;
    for (let q = 0; q < 3; q++) img.data[o + q] = c3[q] * k;
    img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  base = c;
  return c;
}

/** Paints the live minimap. Runs outside React at its own rate. */
export class MinimapPainter {
  private readonly g: CanvasRenderingContext2D;
  private readonly fog = document.createElement('canvas');
  private fogV = -1;
  constructor(private readonly cv: HTMLCanvasElement) {
    this.g = cv.getContext('2d')!;
    this.fog.width = this.fog.height = VN;
  }
  paint(w: World, corners: { x: number; z: number }[], me: string, foe: string, pings: readonly MapPing[], selection: ReadonlySet<number>, now: number): void {
    const css = this.cv.clientWidth;
    if (!css) return;
    const px = Math.round(css * Math.min(2, window.devicePixelRatio || 1));
    if (this.cv.width !== px) { this.cv.width = this.cv.height = px; }
    const g = this.g;
    const k = px / MAP;
    g.imageSmoothingEnabled = true;
    g.globalAlpha = 1;
    g.drawImage(mapImage(), 0, 0, px, px);
    const col = (o: number) => (o < 0 ? '#c9d6dc' : o === w.me ? me : foe);
    const u = Math.max(1, px / 232);
    for (const v of w.views.values()) {
      if (v.def?.kind === 'unit') continue;
      const s = (v.size || 1) * k;
      if (v.type === T_ORE) { g.fillStyle = '#8fe9ff'; g.fillRect(v.x * k - 1.2 * u, v.z * k - 1.2 * u, 2.4 * u, 2.4 * u); } else if (v.type === T_VENT) { g.fillStyle = '#c9f24a'; g.beginPath(); g.arc(v.x * k, v.z * k, 1.8 * u, 0, 7); g.fill(); } else if (v.type === T_PYLON) { g.strokeStyle = col(v.owner); g.lineWidth = 1.5 * u; g.beginPath(); g.moveTo(v.x * k, v.z * k - 4 * u); g.lineTo(v.x * k + 3.4 * u, v.z * k + 3 * u); g.lineTo(v.x * k - 3.4 * u, v.z * k + 3 * u); g.closePath(); g.stroke(); } else if (v.type === T_POD) { g.fillStyle = '#ffd27a'; g.fillRect(v.x * k - u, v.z * k - u, 2 * u, 2 * u); } else if (v.type === T_BARRIER) { g.fillStyle = '#6fe0d2'; g.fillRect(v.x * k - s / 2, v.z * k - s / 2, s, s); } else if (v.def) {
        g.globalAlpha = v.flags & FL.ghost ? 0.55 : 1;
        const q = Math.max(4 * u, s);
        g.fillStyle = '#05090d';
        g.fillRect(v.x * k - q / 2 - u, v.z * k - q / 2 - u, q + 2 * u, q + 2 * u);
        g.fillStyle = col(v.owner);
        g.fillRect(v.x * k - q / 2, v.z * k - q / 2, q, q);
        g.globalAlpha = 1;
      } else if (v.type === T_SPIKE) { g.fillStyle = col(v.owner); g.fillRect(v.x * k - u, v.z * k - u, 2 * u, 2 * u); }
    }
    if (w.fog) {
      if (this.fogV !== w.fogVersion) {
        this.fogV = w.fogVersion;
        const fg = this.fog.getContext('2d')!;
        const im = fg.createImageData(VN, VN);
        for (let i = 0; i < VN * VN; i++) { im.data[i * 4] = 3; im.data[i * 4 + 1] = 6; im.data[i * 4 + 2] = 10; im.data[i * 4 + 3] = w.fog[i] === 2 ? 0 : w.fog[i] === 1 ? 84 : 158; }
        fg.putImageData(im, 0, 0);
      }
      g.drawImage(this.fog, 0, 0, px, px);
    }
    for (const v of w.views.values()) {
      if (v.def?.kind !== 'unit') continue;
      const r = (v.def.radius > 0.95 ? 2.1 : 1.6) * u;
      g.fillStyle = selection.has(v.id) ? '#ffffff' : col(v.owner);
      g.fillRect(v.x * k - r, v.z * k - r, r * 2, r * 2);
    }
    for (const p of pings) {
      const a = (now - p.t) / 2.4;
      if (a >= 1) continue;
      g.strokeStyle = p.color;
      g.lineWidth = 2 * u;
      g.globalAlpha = 1 - a;
      const r = (4 + 20 * ((a * 3) % 1)) * u;
      g.strokeRect(p.x * k - r / 2, p.z * k - r / 2, r, r);
      g.globalAlpha = 1;
    }
    g.strokeStyle = '#f2f8fb';
    g.lineWidth = 1.4 * u;
    g.beginPath();
    corners.forEach((c, i) => { const x = Math.max(-20, Math.min(180, c.x)) * k; const y = Math.max(-20, Math.min(180, c.z)) * k; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    g.closePath();
    g.stroke();
  }
}
