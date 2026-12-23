import { Constants } from '@babylonjs/core/Engines/constants';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Matrix, Quaternion, Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { clamp, fbm, lerp, noise2, Rng, saturate, smoothstep, type Vec3 } from '../shared/math';
import type { StormView } from '../shared/protocol';
import { M, type World } from '../shared/world/layout';
import { coastDist, GRID_N, GRID_STEP, HALF, placeById, PLACES, riverDist, roadDist } from '../shared/world/terrain';
import type { Stage } from './engine';
import { NOISE, SKY } from './glsl';
import { Geo, rgb, shade, type RGB } from './meshkit';
import { MATID_TERRAIN, shared, styled } from './style';

const GTEX = 1200;
const nextFrame = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** Growable thin-instance buffer refilled each time visibility changes. */
export class Instances {
  private buf: Float32Array; private col: Float32Array | null; n = 0; private cap: number;
  constructor(readonly mesh: Mesh, cap: number, colors = false) {
    this.cap = cap; this.buf = new Float32Array(cap * 16); this.col = colors ? new Float32Array(cap * 4).fill(1) : null;
    mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true;
    mesh.thinInstanceSetBuffer('matrix', this.buf, 16, false); if (this.col) mesh.thinInstanceSetBuffer('color', this.col, 4, false);
    mesh.thinInstanceCount = 0; mesh.setEnabled(false);
  }
  begin(): void { this.n = 0; }
  add(m: Float32Array | number[], o = 0, r = 1, g = 1, b = 1, a = 1): void {
    if (this.n >= this.cap) return;
    const k = this.n++ * 16; for (let i = 0; i < 16; i++) this.buf[k + i] = m[o + i]!;
    if (this.col) { const c = (this.n - 1) * 4; this.col[c] = r; this.col[c + 1] = g; this.col[c + 2] = b; this.col[c + 3] = a; }
  }
  addMatrix(m: Matrix, r = 1, g = 1, b = 1): void { this.add(m.m as unknown as Float32Array, 0, r, g, b); }
  end(): void {
    const on = this.n > 0; if (this.mesh.isEnabled() !== on) this.mesh.setEnabled(on);
    this.mesh.thinInstanceCount = this.n;
    if (on) { this.mesh.thinInstanceBufferUpdated('matrix'); if (this.col) this.mesh.thinInstanceBufferUpdated('color'); }
  }
}

interface LodSet { near: Instances; far: Instances; mats: Float32Array; cols: Float32Array; pos: Float32Array; count: number; range: number; shadowRange: number }

export class WorldView {
  private chunks: { x: number; z: number; lods: Mesh[]; cur: number }[] = [];
  private cells: { mesh: Mesh; x: number; z: number }[] = [];
  private sets: LodSet[] = [];
  private grass: Instances | null = null; private grassMesh: Mesh | null = null; private grassKey = '';
  private spinners: { mesh: Mesh; speed: number; axis: 'z' }[] = [];
  private water!: ShaderMaterial; private sky!: ShaderMaterial; private skyMesh!: Mesh; private stormMat!: ShaderMaterial; private stormMesh!: Mesh;
  private lastLod = 0; private lastCam = new Vector3(1e9, 0, 0); private lastFwd = new Vector3();
  groundPixels!: Uint8Array;
  visibleCells = 0;

  constructor(readonly stage: Stage, readonly world: World) {}

  async build(progress: (f: number, label: string) => void): Promise<void> {
    progress(0.02, 'Painting the island'); await nextFrame();
    await this.bakeGround((f) => progress(0.02 + f * 0.3, 'Painting the island'));
    progress(0.34, 'Raising terrain'); await nextFrame();
    this.buildTerrain();
    await this.buildStructures((f) => progress(0.38 + f * 0.4, 'Setting stone and timber'));
    progress(0.8, 'Planting orchards'); await nextFrame();
    this.buildVegetation(); this.buildGrass();
    progress(0.9, 'Filling the void-sea'); await nextFrame();
    this.buildSky(); this.buildWater(); this.buildStorm(); this.buildSpinners(); this.buildLinks();
  }

  // ------------------------------------------------------------ ground bake

  private ao(x: number, y: number, z: number, n: Vec3, len = 5): number {
    const col = this.world.col; let open = 0; const N = 6;
    for (let i = 0; i < N; i++) {
      const a = i * 1.0472 + 0.3, el = i % 2 ? 0.95 : 0.45, c = Math.cos(el);
      let dx = Math.sin(a) * c + n.x * 0.75, dy = Math.sin(el) + n.y * 0.75, dz = Math.cos(a) * c + n.z * 0.75;
      const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      const h = col.raycast(x + n.x * 0.06, y + n.y * 0.06 + 0.02, z + n.z * 0.06, dx, dy, dz, len, 0, true, false);
      open += h ? saturate(h.t / len) * 0.75 : 1;
    }
    return open / N;
  }

  private async bakeGround(progress: (f: number) => void): Promise<void> {
    const { terrain, col } = this.world, px = new Uint8Array(GTEX * GTEX * 4);
    const G1 = rgb(0x7fa644), G2 = rgb(0x5f8f3c), G3 = rgb(0xa9b04e), SAND = rgb(0xe6d3a2), DIRT = rgb(0xb99565), PAVE = rgb(0xcbb893), SOOT = rgb(0x8d7763), MUD = rgb(0x7d8a5e), DEEP = rgb(0x4d8f86);
    const up = { x: 0, y: 1, z: 0 };
    const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    // Building footprints and boulders darken their surroundings; mark cells worth ray casting.
    for (let j = 0; j < GTEX; j++) {
      if (j % 60 === 0) { progress(j / GTEX); await nextFrame(); }
      for (let i = 0; i < GTEX; i++) {
        const x = i + 0.5 - HALF, z = j + 0.5 - HALF, k = (j * GTEX + i) * 4;
        const h = terrain.height(x, z);
        if (h < -9) { px[k] = 60; px[k + 1] = 110; px[k + 2] = 110; continue; }
        const n = noise2(x * 0.02, z * 0.02, 3) * 0.6 + noise2(x * 0.09, z * 0.09, 4) * 0.4, big = noise2(x * 0.006, z * 0.006, 12);
        let c = mix(G1, G2, saturate(0.5 + n * 0.8)); c = mix(c, G3, saturate(big * 1.4) * 0.6 + smoothstep(30, 60, h) * 0.45);
        let g = 0.86 + n * 0.3;
        const rd = roadDist(x, z), edge = 2.5 + n * 1.3, road = h > 0.2 ? 1 - smoothstep(edge - 0.6, edge + 1.1, rd) : 0;
        c = mix(c, DIRT, road * 0.92); g *= 1 - road; if (rd < edge + 4) g *= 0.75;
        const beach = 1 - smoothstep(1.2, 2.8, h + n * 0.9); if (beach > 0 && (coastDist(x, z) < 70 || riverDist(x, z) < 40)) { c = mix(c, SAND, beach); g *= 1 - beach; }
        const ar = placeById('array'), da = Math.hypot(x - ar.x, z - ar.z); if (da < ar.r + 24) { const w = smoothstep(ar.r + 24, ar.r, da); c = mix(c, MUD, w * 0.75); g *= 1 - w * (h < 0.4 ? 1 : 0.4); }
        if (h < 0) c = mix(c, DEEP, saturate(-h / 5));
        for (const p of PLACES) {
          if (p.r <= 0 || p.id === 'array') continue;
          const d = Math.hypot(x - p.x, z - p.z); if (d > p.r + 16) continue;
          if (p.id === 'aerie' || p.id === 'kiln' || p.id === 'docks' || p.id === 'quarry') {
            const w = smoothstep(p.r + 8, p.r - (p.id === 'aerie' ? 24 : 12), d + n * 9) * (p.id === 'aerie' ? 0.9 : 0.82); c = mix(c, p.id === 'kiln' ? SOOT : p.id === 'docks' ? DIRT : p.id === 'quarry' ? SAND : PAVE, w); g *= 1 - w;
          } else { const w = smoothstep(p.r * 0.75, p.r * 0.25, d + n * 6) * 0.7; c = mix(c, DIRT, w); g *= 1 - w; }
        }
        const cell = col.near(x, z);
        if (cell.length && h > -2) {
          let close = false;
          for (let q = 0; q < cell.length && !close; q++) { const b = col.colliders[cell[q]!]!; if (b.y0 > h + 5 || b.y1 < h + 0.15 || b.noclip) continue; const r = (b.cyl ? b.hx : Math.hypot(b.hx, b.hz)) + 2.2; if ((b.x - x) ** 2 + (b.z - z) ** 2 < r * r) close = true; }
          if (close) { const a = this.ao(x, h, z, up, 4); c = shade(c, 0.42 + a * 0.58); const f = col.floor(x, z, h + 2.4, 0.3); if (f.y > h + 0.1) g = 0; if (col.ceiling(x, z, h + 0.5, 0.2) < h + 5) g = 0; }
        }
        if (terrain.slope(x, z) > 0.62) g *= 0.2;
        px[k] = c[0] * 255; px[k + 1] = c[1] * 255; px[k + 2] = c[2] * 255; px[k + 3] = saturate(g) * 255;
      }
    }
    this.groundPixels = px;
    const s = this.stage.scene;
    const t = new RawTexture(px, GTEX, GTEX, Constants.TEXTUREFORMAT_RGBA, s, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = 0; shared.ground = t;
    const ht = new RawTexture(terrain.h, GRID_N, GRID_N, Constants.TEXTUREFORMAT_R, s, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT); ht.wrapU = ht.wrapV = 0; shared.height = ht;
  }

  // ------------------------------------------------------------ terrain

  private buildTerrain(): void {
    const { scene } = this.stage, h = this.world.terrain.h, mat = styled(scene, 'terrain', 'terrain');
    const C = 50; // grid cells per chunk (100 m)
    const H = (i: number, j: number): number => h[clamp(j, 0, GRID_N - 1) * GRID_N + clamp(i, 0, GRID_N - 1)]!;
    for (let cj = 0; cj < 12; cj++) for (let ci = 0; ci < 12; ci++) {
      let top = -99; for (let j = 0; j <= C; j += 2) for (let i = 0; i <= C; i += 2) top = Math.max(top, H(ci * C + i, cj * C + j));
      if (top < -7) continue;
      const lods: Mesh[] = [];
      for (const st of [1, 2, 5]) {
        const g = new Geo(), n = C / st;
        const put = (i: number, j: number, drop: number): number => {
          const gi = ci * C + i * st, gj = cj * C + j * st, y = H(gi, gj);
          const nx = H(gi - 1, gj) - H(gi + 1, gj), nz = H(gi, gj - 1) - H(gi, gj + 1), l = Math.hypot(nx, 4, nz);
          return g.vert(gi * GRID_STEP - HALF, y - drop, gj * GRID_STEP - HALF, nx / l, 4 / l, nz / l, [1, 1, 1], 1, 0, 0, MATID_TERRAIN, 0);
        };
        for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) put(i, j, 0);
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; g.i.push(a, b, c, b, d, c); }
        // Skirts hide LOD seams.
        const skirt = (f: (k: number) => [number, number], flip: boolean): void => {
          let pa = -1, pb = -1;
          for (let k = 0; k <= n; k++) { const [i, j] = f(k), a = j * (n + 1) + i, b = put(i, j, 3 + st); if (k > 0) { if (flip) g.i.push(pa, a, pb, a, b, pb); else g.i.push(pa, pb, a, a, pb, b); } pa = a; pb = b; }
        };
        skirt((k) => [k, 0], false); skirt((k) => [k, n], true); skirt((k) => [0, k], true); skirt((k) => [n, k], false);
        const m = g.mesh(`t${ci}_${cj}_${st}`, scene); m.doNotSyncBoundingInfo = false; m.refreshBoundingInfo(); m.material = mat; m.receiveShadows = true; m.freezeWorldMatrix(); m.setEnabled(false); lods.push(m);
      }
      this.chunks.push({ x: ci * 100 + 50 - HALF, z: cj * 100 + 50 - HALF, lods, cur: -1 });
      this.stage.cast(lods[1]!);
    }
  }

  // ------------------------------------------------------------ buildings

  private async buildStructures(progress: (f: number) => void): Promise<void> {
    const { layout, terrain } = this.world, scene = this.stage.scene, mat = styled(scene, 'solid', 'solid');
    const geos = new Map<string, Geo>(); const CS = 60;
    const at = (x: number, z: number): Geo => { const k = `${Math.floor(x / CS)}_${Math.floor(z / CS)}`; let g = geos.get(k); if (!g) geos.set(k, (g = new Geo())); return g; };
    const aoF = (x: number, y: number, z: number, n: Vec3): number => this.ao(x, y, z, n);
    let i = 0;
    for (const b of layout.boxes) {
      if (++i % 260 === 0) { progress(i / layout.boxes.length); await nextFrame(); }
      const g = at(b.x, b.z), col = rgb(b.tint), r = (Math.abs(Math.sin(b.x * 12.9 + b.z * 78.2 + b.y)) * 43758.5) % 1;
      if (b.steps) { this.stairs(g, b.x, b.y, b.z, b.hx, b.hy, b.hz, b.yaw, b.slope, col, b.mat, r); continue; }
      this.box(g, b.x, b.y, b.z, b.hx, b.hy, b.hz, b.yaw, b.slope, col, b.mat, r, aoF, b.y - b.hy > terrain.height(b.x, b.z) + 0.5);
    }
    for (const c of layout.cyls) {
      const g = at(c.x, c.z), col = rgb(c.tint), from = g.verts, h = c.y1 - c.y0;
      const pr: [number, number][] = [[0.001, h], [c.r1 * 0.98, h], [c.r1, h - 0.001], ...(h > 3 ? [[lerp(c.r1, c.r0, 0.33), h * 0.67], [lerp(c.r1, c.r0, 0.67), h * 0.33]] as [number, number][] : []), [c.r0, 0]];
      g.lathe(pr.reverse(), c.seg, col, c.mat, 'y', c.x, c.y0, c.z);
      for (let k = from; k < g.verts; k++) g.c[k * 4 + 3] = this.ao(g.p[k * 3]!, g.p[k * 3 + 1]!, g.p[k * 3 + 2]!, { x: g.n[k * 3]!, y: g.n[k * 3 + 1]!, z: g.n[k * 3 + 2]! }, 3);
    }
    for (const s of layout.sheets) {
      const [a, b, c, d] = s.p, g = at(a.x, a.z), col = rgb(s.tint), U = 8, V = s.sag > 0 ? 5 : 1;
      const w = Math.hypot(b.x - a.x, b.z - a.z), l = Math.hypot(d.x - a.x, d.y - a.y, d.z - a.z);
      const pos = (u: number, v: number): Vec3 => ({ x: lerp(lerp(a.x, b.x, u), lerp(d.x, c.x, u), v), y: lerp(lerp(a.y, b.y, u), lerp(d.y, c.y, u), v) - s.sag * Math.sin(u * Math.PI) * Math.sin(v * Math.PI), z: lerp(lerp(a.z, b.z, u), lerp(d.z, c.z, u), v) });
      for (const side of [1, -1]) {
        const base = g.verts;
        for (let j = 0; j <= V; j++) for (let k = 0; k <= U; k++) {
          const u = k / U, v = j / V, p = pos(u, v), pu = pos(Math.min(1, u + 0.05), v), pv = pos(u, Math.min(1, v + 0.05)), qu = pos(Math.max(0, u - 0.05), v), qv = pos(u, Math.max(0, v - 0.05));
          const ux = pu.x - qu.x, uy = pu.y - qu.y, uz = pu.z - qu.z, vx = pv.x - qv.x, vy = pv.y - qv.y, vz = pv.z - qv.z;
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = (Math.hypot(nx, ny, nz) || 1) * (ny < 0 ? -1 : 1) * side; nx /= nl; ny /= nl; nz /= nl;
          g.vert(p.x, p.y + side * 0.015, p.z, nx, ny, nz, side > 0 ? col : shade(col, 0.72), side > 0 ? 1 : 0.8, u * w, v * l, M.FABRIC, 0.4);
        }
        // Decide winding from the actual normal so both sides render.
        const e = base * 3, nn = { x: g.n[e]!, y: g.n[e + 1]!, z: g.n[e + 2]! }, p0 = pos(0, 0), p1 = pos(1 / U, 0), p2 = pos(0, 1 / V);
        const cx = (p1.y - p0.y) * (p2.z - p0.z) - (p1.z - p0.z) * (p2.y - p0.y), cy = (p1.z - p0.z) * (p2.x - p0.x) - (p1.x - p0.x) * (p2.z - p0.z), cz = (p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x);
        const flip = cx * nn.x + cy * nn.y + cz * nn.z < 0;
        for (let j = 0; j < V; j++) for (let k = 0; k < U; k++) { const q = base + j * (U + 1) + k, w1 = q + U + 1; if (flip) g.i.push(q, q + 1, w1, q + 1, w1 + 1, w1); else g.i.push(q, w1, q + 1, q + 1, w1, w1 + 1); }
      }
    }
    for (const [k, g] of geos) {
      const m = g.mesh(`cell_${k}`, scene); m.doNotSyncBoundingInfo = false; m.refreshBoundingInfo(); m.material = mat; m.receiveShadows = true; m.freezeWorldMatrix(); this.stage.cast(m);
      const c = m.getBoundingInfo().boundingBox.centerWorld; this.cells.push({ mesh: m, x: c.x, z: c.z });
    }
  }

  private box(g: Geo, x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw: number, slope: number, col: RGB, mat: number, r: number, ao: ((x: number, y: number, z: number, n: Vec3) => number) | undefined, under: boolean): void {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const P = (sx: number, sy: number, sz: number): Vec3 => { const lx = sx * hx, lz = sz * hz; return { x: x + lx * c + lz * s, y: y + sy * hy + slope * lz, z: z - lx * s + lz * c }; };
    const N = (lx: number, ly: number, lz: number): Vec3 => ({ x: lx * c + lz * s, y: ly, z: -lx * s + lz * c });
    const sub = (l: number): number => clamp(Math.ceil(l / 2.4), 1, 9), nx = sub(hx * 2), ny = sub(hy * 2), nz = sub(hz * 2), unit = mat === M.CRATE;
    const sw = mat === M.WOOD && hy > Math.max(hx, hz) * 1.6;
    const q = (a: Vec3, b: Vec3, d: Vec3, e: Vec3, n: Vec3, su: number, sv: number, u: number, v: number): void => {
      const from = g.verts; g.quad(a, b, d, e, n, col, mat, r, su, sv, 0, 0, unit ? 1 : u, unit ? 1 : v, ao);
      if (sw || (mat === M.WOOD && v > u * 1.5)) for (let k = from; k < g.verts; k++) { const t = g.m[k * 4]!; g.m[k * 4] = g.m[k * 4 + 1]!; g.m[k * 4 + 1] = t; }
    };
    const l = Math.hypot(1, slope);
    q(P(-1, -1, -1), P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1), N(0, 0, -1), nx, ny, hx * 2, hy * 2);
    q(P(1, -1, 1), P(-1, -1, 1), P(-1, 1, 1), P(1, 1, 1), N(0, 0, 1), nx, ny, hx * 2, hy * 2);
    q(P(1, -1, -1), P(1, -1, 1), P(1, 1, 1), P(1, 1, -1), N(1, 0, 0), nz, ny, hz * 2, hy * 2);
    q(P(-1, -1, 1), P(-1, -1, -1), P(-1, 1, -1), P(-1, 1, 1), N(-1, 0, 0), nz, ny, hz * 2, hy * 2);
    q(P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1), N(0, 1 / l, -slope / l), nx, nz, hx * 2, hz * 2);
    if (under) q(P(-1, -1, 1), P(1, -1, 1), P(1, -1, -1), P(-1, -1, -1), N(0, -1 / l, slope / l), nx, nz, hx * 2, hz * 2);
  }

  private stairs(g: Geo, x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw: number, slope: number, col: RGB, mat: number, r: number): void {
    const rise = slope * hz * 2, n = Math.max(2, Math.round(rise / 0.24)), c = Math.cos(yaw), s = Math.sin(yaw), d = (hz * 2) / n, top = y + hy;
    for (let i = 0; i < n; i++) {
      const lz = -hz + (i + 0.5) * d, yy = top + slope * lz;
      this.box(g, x + lz * s, yy - 0.09, z + lz * c, hx, 0.13, d / 2 + 0.03, yaw, 0, shade(col, 0.9 + (i % 2) * 0.1), mat, (r + i * 0.13) % 1, undefined, true);
    }
    for (const sd of [-1, 1]) this.box(g, x + sd * hx * c, y - 0.05, z - sd * hx * s, 0.05, hy + 0.1, hz, yaw, slope, shade(col, 0.62), mat, r, undefined, true);
  }

  // ------------------------------------------------------------ vegetation

  private lodSet(near: Geo, far: Geo, items: { m: Matrix; x: number; y: number; z: number; c: RGB }[], range: number, foliage: boolean): void {
    const s = this.stage.scene, mat = foliage ? this.foliage : this.rockMat, n = items.length;
    const mk = (g: Geo, id: string): Instances => { const m = g.mesh(id, s); m.material = mat; m.receiveShadows = true; this.stage.cast(m); return new Instances(m, n, true); };
    const set: LodSet = { near: mk(near, `lodN${this.sets.length}`), far: mk(far, `lodF${this.sets.length}`), mats: new Float32Array(n * 16), cols: new Float32Array(n * 3), pos: new Float32Array(n * 3), count: n, range, shadowRange: 0 };
    items.forEach((it, i) => { it.m.copyToArray(set.mats, i * 16); set.cols.set(it.c, i * 3); set.pos.set([it.x, it.y, it.z], i * 3); });
    this.sets.push(set);
  }
  private foliage!: ReturnType<typeof styled>; private rockMat!: ReturnType<typeof styled>;

  private buildVegetation(): void {
    const s = this.stage.scene, L = this.world.layout; this.foliage = styled(s, 'foliage', 'foliage', true); this.rockMat = styled(s, 'rock', 'solid');
    const BARK = rgb(0x7a5a3e), rng = new Rng(77);
    const leaves = (g: Geo, cx: number, cy: number, cz: number, rx: number, ry: number, n: number, size: number, lo: RGB, hi: RGB, fruit = 0): void => {
      for (let i = 0; i < n; i++) {
        const u = rng.next() * 2 - 1, a = rng.next() * 6.283, q = Math.sqrt(1 - u * u), nx = q * Math.sin(a), ny = u, nz = q * Math.cos(a), k = 0.78 + rng.next() * 0.3;
        const x = cx + nx * rx * k, y = cy + ny * ry * k, z = cz + nz * rx * k;
        // Rhombic leaf card facing roughly outward, shaded with the canopy normal.
        const t1 = Math.abs(ny) > 0.9 ? { x: 1, y: 0, z: 0 } : { x: nz, y: 0, z: -nx }, l1 = Math.hypot(t1.x, t1.z) || 1; t1.x /= l1; t1.z /= l1;
        const tw = rng.range(-0.9, 0.9), ct = Math.cos(tw), st = Math.sin(tw), bx = ny * t1.z, by = nz * t1.x - nx * t1.z, bz = -ny * t1.x;
        const ex = t1.x * ct + bx * st, ey = by * st, ez = t1.z * ct + bz * st, fx = -t1.x * st + bx * ct + nx * 0.5, fy = by * ct + ny * 0.5 - 0.15, fz = -t1.z * st + bz * ct + nz * 0.5;
        const sz = size * rng.range(0.7, 1.25), h = saturate((ny + 1) * 0.5 * 0.75 + rng.next() * 0.35), isFruit = rng.next() < fruit;
        const c: RGB = isFruit ? rgb(0xe8632c) : [lerp(lo[0], hi[0], h), lerp(lo[1], hi[1], h), lerp(lo[2], hi[2], h)], ao = 0.35 + h * 0.65, b = g.verts, q2 = isFruit ? 0.45 : 1;
        for (const [p, w] of [[-1, 0], [0, -0.55], [1, 0], [0, 0.55]] as const) g.vert(x + (ex * p + fx * w) * sz * q2, y + (ey * p + fy * w) * sz * q2, z + (ez * p + fz * w) * sz * q2, nx * 0.85, ny * 0.7 + 0.3, nz * 0.85, c, ao, 0, 0, M.LEAF, 1);
        g.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
    };
    const core = (g: Geo, x: number, y: number, z: number, rx: number, ry: number, c: RGB, seg = 8): void => { const f = g.verts; g.ball(x, y, z, rx, c, M.LEAF, 1, ry / rx, 1, seg); for (let k = f; k < g.verts; k++) { g.m[k * 4 + 3] = 0.8; const t = (g.p[k * 3 + 1]! - y) / ry; g.c[k * 4 + 3] = 0.3 + 0.5 * saturate(t * 0.5 + 0.5); } };
    const trunk = (g: Geo, h: number, r0: number, r1: number, seg = 7): void => { const f = g.verts; g.lathe([[r0 * 1.5, -0.4], [r0, 0.35], [lerp(r0, r1, 0.5), h * 0.5], [r1, h]], seg, BARK, M.WOOD); for (let k = f; k < g.verts; k++) g.m[k * 4 + 3] = 0; };
    // Broadleaf.
    const o1 = rgb(0x3f7a2c), o2 = rgb(0x9cc04a), blobs: [number, number, number, number, number][] = [[0, 4.7, 0, 1.75, 1.45], [1.25, 3.9, 0.5, 1.25, 1], [-1.1, 4.0, 0.7, 1.3, 1.05], [0.1, 3.8, -1.2, 1.3, 1], [0.3, 5.8, 0.2, 1.1, 0.9]];
    const a0 = new Geo(), a1 = new Geo(); trunk(a0, 4.2, 0.3, 0.14); trunk(a1, 4.2, 0.3, 0.14, 4);
    for (const [x, y, z, rx, ry] of blobs) { core(a0, x, y, z, rx * 0.86, ry * 0.86, shade(o1, 0.75)); leaves(a0, x, y, z, rx, ry, Math.round(rx * 105), 0.34, o1, o2); core(a1, x, y, z, rx * 1.02, ry * 1.02, [0.42, 0.62, 0.24], 6); }
    // Slender spire tree.
    const c1 = rgb(0x1f5a3c), c2 = rgb(0x5fa35a), b0 = new Geo(), b1 = new Geo(); trunk(b0, 2.6, 0.24, 0.16); trunk(b1, 2.6, 0.24, 0.16, 4);
    for (let i = 0; i < 5; i++) { const y = 2.2 + i * 1.25, r = 1.75 - i * 0.31; core(b0, 0, y, 0, r * 0.72, 0.8, shade(c1, 0.8)); leaves(b0, 0, y, 0, r, 0.72, 105 - i * 13, 0.36, c1, c2); core(b1, 0, y, 0, r * 0.95, 0.85, [0.22, 0.45, 0.27], 6); }
    // Orchard tree with fruit.
    const d0 = new Geo(), d1 = new Geo(); trunk(d0, 2.2, 0.2, 0.12); trunk(d1, 2.2, 0.2, 0.12, 4);
    for (const [x, y, z, r] of [[0, 3.1, 0, 1.35], [0.75, 2.7, 0.5, 0.9], [-0.7, 2.75, -0.3, 0.95]] as const) { core(d0, x, y, z, r * 0.84, r * 0.7, shade(o1, 0.7)); leaves(d0, x, y, z, r, r * 0.84, Math.round(r * 115), 0.28, rgb(0x2f6b2a), rgb(0x7fb043), 0.055); core(d1, x, y, z, r, r * 0.85, [0.32, 0.52, 0.2], 6); }
    const inst = (t: (typeof L.trees)[number]): { m: Matrix; x: number; y: number; z: number; c: RGB } => ({ m: Matrix.Compose(new Vector3(t.s, t.s * (0.92 + t.tint * 0.2), t.s), Quaternion.RotationYawPitchRoll(t.yaw, 0, 0), new Vector3(t.x, t.y, t.z)), x: t.x, y: t.y, z: t.z, c: [0.86 + t.tint * 0.3, 0.9 + ((t.tint * 7) % 1) * 0.18, 0.82 + ((t.tint * 13) % 1) * 0.25] });
    const near = 1;
    this.lodSet(a0, a1, L.trees.filter((t) => t.kind === 0).map(inst), near, true); this.lodSet(b0, b1, L.trees.filter((t) => t.kind === 1).map(inst), near, true); this.lodSet(d0, d1, L.trees.filter((t) => t.kind === 2).map(inst), near, true);
    // Bushes.
    const e0 = new Geo(), e1 = new Geo(); core(e0, 0, 0.3, 0, 0.6, 0.45, shade(o1, 0.8), 7); leaves(e0, 0, 0.32, 0, 0.85, 0.6, 80, 0.26, rgb(0x3f7a2c), rgb(0xb7b94e)); core(e1, 0, 0.3, 0, 0.8, 0.6, [0.4, 0.55, 0.24], 5);
    this.lodSet(e0, e1, L.bushes.map(inst), 0.6, true);
    // Boulders: blocky, slightly undercut forms that agree with their cylinder colliders.
    for (let v = 0; v < 3; v++) {
      const mk = (seg: number, rows: number): Geo => {
        const g = new Geo(), f = g.verts; const pr: [number, number][] = [];
        for (let i = 0; i <= rows; i++) { const t = i / rows; pr.push([Math.max(0.001, t < 0.72 ? 0.96 + 0.08 * Math.sin(t * 5) : 0.98 * Math.cos(((t - 0.72) / 0.28) * 1.52)), t < 0.72 ? -0.35 + (t / 0.72) * 1.13 : 0.78 + 0.22 * Math.sin(((t - 0.72) / 0.28) * 1.57)]); }
        g.lathe(pr, seg, rgb(0xb8a67f), M.ROCK);
        g.xform(f, (p) => { const a = Math.atan2(p.x, p.z), n = fbm(Math.sin(a) * 1.4 + v * 9, Math.cos(a) * 1.4 + p.y * 1.1, 3, 5 + v), k = 1 + n * 0.26; return { x: p.x * k, y: p.y * (1 + n * 0.12), z: p.z * k }; });
        recomputeNormals(g, f); for (let k = f; k < g.verts; k++) { g.c[k * 4 + 3] = 0.4 + 0.6 * saturate(g.p[k * 3 + 1]! * 1.6 + 0.2); g.m[k * 4 + 3] = v * 0.3 + 0.1; }
        return g;
      };
      this.lodSet(mk(18, 9), mk(8, 5), L.rocks.filter((r) => r.variant === v).map((r) => ({ m: Matrix.Compose(new Vector3(r.r, r.h, r.r), Quaternion.RotationYawPitchRoll(r.yaw, 0, 0), new Vector3(r.x, r.y, r.z)), x: r.x, y: r.y, z: r.z, c: [0.92 + (r.yaw % 0.16), 0.94, 0.95] as RGB })), 0.8, false);
    }
  }

  private buildGrass(): void {
    const s = this.stage.scene, dens = this.stage.q.grass; this.grassMesh?.dispose();
    const g = new Geo(), rng = new Rng(5), P = 12, n = Math.round(470 * dens + 60);
    for (let i = 0; i < n; i++) {
      const x = rng.range(-P / 2, P / 2), z = rng.range(-P / 2, P / 2), rnd = rng.next(), h = 0.24 + rng.next() * 0.24 + (rnd > 0.9 ? 0.16 : 0);
      for (let b = 0; b < 3; b++) {
        const a = rng.range(0, 6.283), w = 0.035 + rng.next() * 0.02, lean = rng.range(0.06, 0.2), ox = x + rng.range(-0.12, 0.12), oz = z + rng.range(-0.12, 0.12), ca = Math.cos(a), sa = Math.sin(a), hh = h * rng.range(0.7, 1.1), v = g.verts;
        const pt = (sx: number, t: number): void => { const ww = w * sx * (1 - t * 0.55), l = lean * t * t; g.vert(ox + ca * ww + sa * l, hh * t, oz - sa * ww + ca * l, sa * 0.4, 1, ca * 0.4, [1, 1, 1], 1, ox, oz, t, rnd); };
        pt(-1, 0); pt(1, 0); pt(1, 0.55); pt(-1, 0.55); pt(0, 1);
        g.i.push(v, v + 1, v + 2, v, v + 2, v + 3, v + 3, v + 2, v + 4);
      }
    }
    const m = this.grassMesh = g.mesh('grass', s); m.material = styled(s, 'grass', 'grass', true); m.receiveShadows = true;
    this.grass = new Instances(m, 420); this.grassKey = ''; shared.grassRange = this.stage.q.grassRange;
  }
  qualityChanged(): void { this.buildGrass(); this.lastCam.x = 1e9; }

  // ------------------------------------------------------------ sky, sea, storm

  private buildSky(): void {
    Effect.ShadersStore['sbSkyVertexShader'] = 'precision highp float;attribute vec3 position;uniform mat4 viewProjection;uniform vec3 cam;varying vec3 vD;void main(){vD=position;vec4 p=viewProjection*vec4(position*3000.+cam,1.);gl_Position=p;}';
    Effect.ShadersStore['sbSkyFragmentShader'] = `precision highp float;varying vec3 vD;uniform float time;uniform float murk;${NOISE}${SKY}
float crack(vec2 p){vec2 i=floor(p),f=fract(p);float d1=9.,d2=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=vec2(sb_h(i+g),sb_h(i+g+7.7));float d=length(g+o-f);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}return d2-d1;}
void main(){vec3 d=normalize(vD);vec3 c=sb_sky(d);float s=max(dot(d,SUN_DIR),0.);
c+=vec3(1.,.88,.66)*(smoothstep(.9992,.9996,s)*14.+pow(s,900.)*3.);
if(d.y>-.02){float y=max(d.y,.015);
// Sky fractures: old wind-engine scars, a landmark to orient by.
vec2 q=d.xz/(y+.35);vec2 fc=q-vec2(-1.05,1.0);float mask=exp(-dot(fc*vec2(.85,1.5),fc*vec2(.85,1.5))*1.5);float w=sb_f(q*3.)*.35;float k=crack(q*2.1+w);float ln=(1.-smoothstep(.0,.045,k))+.35*(1.-smoothstep(.0,.2,k));
c=mix(c,c+vec3(.18,1.05,.95)*ln*(.85+.15*sin(time*.5+q.x*3.)),mask*smoothstep(.10,.3,d.y));
vec2 u=d.xz/(y+.12);float t=time*.006;float n=sb_f(u*.62+vec2(t,t*.4))+.35*(sb_f(u*2.1-t)-.5);float cov=smoothstep(.52,.80,n);float lit=smoothstep(.45,1.,sb_f((u+SUN_DIR.xz*.22)*.62+vec2(t,t*.4)));
vec3 cl=mix(vec3(1.,.97,.90),vec3(.60,.72,.82),lit*.75)+vec3(1.,.7,.4)*pow(s,8.)*.4;c=mix(c,cl*1.05,cov*smoothstep(.03,.22,d.y)*.88);}
else c=mix(c,vec3(.30,.52,.60),clamp(-d.y*3.,0.,.8));
c=mix(c,vec3(.17,.10,.32)+.05*sb_f(d.xz*4.+time*.1),murk*.85);
gl_FragColor=vec4(c,1.);}`;
    const s = this.stage.scene, m = this.skyMesh = CreateSphere('sky', { diameter: 2, segments: 24, sideOrientation: 1 }, s);
    const mat = this.sky = new ShaderMaterial('sky', s, 'sbSky', { attributes: ['position'], uniforms: ['viewProjection', 'cam', 'time', 'murk'] });
    mat.backFaceCulling = false; mat.disableDepthWrite = true; m.material = mat; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.renderingGroupId = 0; m.alphaIndex = -100;
  }

  private buildWater(): void {
    Effect.ShadersStore['sbSeaVertexShader'] = 'precision highp float;attribute vec3 position;uniform mat4 viewProjection;uniform vec3 cam;varying vec3 vP;void main(){vec3 p=position;p.xz+=floor(cam.xz/40.)*40.;vP=p;gl_Position=viewProjection*vec4(p,1.);}';
    Effect.ShadersStore['sbSeaFragmentShader'] = `precision highp float;varying vec3 vP;uniform vec3 cam;uniform float time;uniform sampler2D hgt;uniform vec4 storm;uniform float murk;${NOISE}${SKY}
float hAt(vec2 p){vec2 g=(p+600.)/2.;if(g.x<1.||g.y<1.||g.x>598.||g.y>598.)return -14.;ivec2 i=ivec2(g);vec2 f=fract(g);float a=texelFetch(hgt,i,0).r,b=texelFetch(hgt,i+ivec2(1,0),0).r,c=texelFetch(hgt,i+ivec2(0,1),0).r,d=texelFetch(hgt,i+ivec2(1,1),0).r;return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float wv(vec2 p){float t=time;return sb_n(p*.16+vec2(t*.22,t*.13))*.55+sb_n(p*.41-vec2(t*.31,-t*.2))*.28+sb_n(p*1.25+vec2(t*.6,t*.5))*.12;}
void main(){vec3 V=normalize(cam-vP);float d=distance(cam,vP);vec2 p=vP.xz;float dep=-hAt(p);float det=1.-smoothstep(60.,420.,d);
float e=.35+d*.004;float h0=wv(p);vec3 N=normalize(vec3((h0-wv(p+vec2(e,0.)))/e*.75*(.35+det),1.,(h0-wv(p+vec2(0.,e)))/e*.75*(.35+det)));
float fr=.03+.97*pow(1.-max(dot(N,V),0.),5.);
vec3 deep=mix(vec3(.012,.115,.17),vec3(.05,.06,.19),smoothstep(500.,1500.,length(p)));vec3 sh=vec3(.09,.50,.47);
vec3 c=mix(sh,deep,smoothstep(.2,6.5,dep));
float vein=smoothstep(.80,.97,1.-abs(sb_f(p*.017+time*.012)*2.-1.));c+=vec3(.05,.32,.34)*vein*smoothstep(7.,13.,dep)*.5;
vec3 R=reflect(-V,N);R.y=abs(R.y);c=mix(c,sb_sky(R),clamp(fr*.85,0.,.8));
vec3 H=normalize(V+SUN_DIR);c+=vec3(1.,.85,.6)*pow(max(dot(N,H),0.),260.)*5.*(.3+det);
float fo=sb_f(p*.9+time*.12);float ring=sin(dep*5.2-time*1.5+fo*3.4);float foam=(1.-smoothstep(.0,.42,dep-fo*.22))+smoothstep(.72,.95,ring)*(1.-smoothstep(.35,1.5,dep))*.65;
c=mix(c,vec3(.93,.96,.92),clamp(foam,0.,1.)*.85);
float fog=1.-exp(-pow(d*.00125,1.35));c=mix(c,sb_sky(normalize(vec3(-V.x,.02,-V.z))),clamp(fog,0.,.97));
if(storm.w>0.){float o=smoothstep(0.,14.,distance(p,storm.xy)-storm.z)*storm.w;float g=dot(c,vec3(.3,.5,.2));c=mix(c,vec3(.36,.22,.62)*(.3+g),o*.65);}
c=mix(c,vec3(.20,.12,.36),clamp((1.-exp(-d*.022))*murk,0.,.86));
float a=clamp(smoothstep(-.02,.55,dep)*.55+smoothstep(.4,3.6,dep)*.45+foam,0.,1.);gl_FragColor=vec4(c,a*smoothstep(-.03,.03,dep));}`;
    const s = this.stage.scene, m = CreateGround('sea', { width: 7000, height: 7000, subdivisions: 24 }, s);
    const mat = this.water = new ShaderMaterial('sea', s, 'sbSea', { attributes: ['position'], uniforms: ['viewProjection', 'cam', 'time', 'storm', 'murk'], samplers: ['hgt'], needAlphaBlending: true });
    mat.setTexture('hgt', shared.height!); mat.backFaceCulling = false; m.material = mat; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.alphaIndex = 1;
  }

  private buildStorm(): void {
    Effect.ShadersStore['sbStormVertexShader'] = 'precision highp float;attribute vec3 position;uniform mat4 viewProjection;uniform vec4 storm;varying vec3 vP;varying float vY;void main(){vec3 p=vec3(position.x*storm.z+storm.x,mix(-12.,210.,position.y+.5),position.z*storm.z+storm.y);vP=p;vY=position.y+.5;gl_Position=viewProjection*vec4(p,1.);}';
    Effect.ShadersStore['sbStormFragmentShader'] = `precision highp float;varying vec3 vP;varying float vY;uniform vec3 cam;uniform float time;uniform vec4 storm;uniform sampler2D hgt;uniform float calm;${NOISE}
void main(){vec2 r=vP.xz-storm.xy;float ang=atan(r.x,r.y)*storm.z;float d=distance(cam,vP);float t=time;
vec2 q=vec2(ang*.045,vP.y*.05);float n=sb_f(q+vec2(t*.05,-t*.10)+sb_f(q*1.9-t*.06));float n2=sb_f(q*3.1+vec2(-t*.12,t*.2));
float strands=pow(1.-abs(n*2.-1.),6.);float fine=pow(1.-abs(n2*2.-1.),9.);
vec2 g=clamp((vP.xz+600.)/2.,0.,600.);float gh=max(texelFetch(hgt,ivec2(g),0).r,0.);float foot=1.-smoothstep(0.,3.2,vP.y-gh);
vec3 c=mix(vec3(.24,.12,.55),vec3(.62,.36,1.),n)+vec3(.55,.75,1.)*strands*.75+vec3(1.,.8,1.)*fine*.35;c+=vec3(.75,.55,1.)*foot*1.3;
float a=.17+n*.26+strands*.36+fine*.16+foot*.5;a*=smoothstep(1.,.45,vY)*.95+.05*(1.-vY);
// Nearby enemies must stay readable through the wall.
a*=mix(.42,1.,smoothstep(4.,45.,d))*calm;gl_FragColor=vec4(c,clamp(a,0.,.82));}`;
    const s = this.stage.scene, m = this.stormMesh = CreateCylinder('storm', { diameter: 2, height: 1, tessellation: 128, cap: 0 }, s);
    const mat = this.stormMat = new ShaderMaterial('storm', s, 'sbStorm', { attributes: ['position'], uniforms: ['viewProjection', 'cam', 'time', 'storm', 'calm'], samplers: ['hgt'], needAlphaBlending: true });
    mat.setTexture('hgt', shared.height!); mat.backFaceCulling = false; m.material = mat; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.alphaIndex = 3; m.setEnabled(false);
  }

  private buildSpinners(): void {
    const s = this.stage.scene, mat = styled(s, 'spin', 'solid', true), COP = rgb(0xc77b4a), CREAM = rgb(0xf3ead2), V = rgb(0x5fae9a);
    for (const q of this.world.layout.spinners) {
      const g = new Geo();
      if (q.kind === 'dish') {
        g.lathe([[0.3, 0.2], [q.r * 0.3, 0.32], [q.r * 0.62, 1.1], [q.r, 2.9], [q.r * 1.02, 2.95], [q.r * 1.0, 2.7], [q.r * 0.6, 0.85], [0.3, -0.1]], 28, CREAM, M.DISH, 'z'); g.lathe([[q.r * 0.98, 2.7], [q.r * 1.06, 2.75], [q.r * 1.06, 3.05], [q.r * 0.98, 3.05]], 28, V, M.COPPER, 'z');
        for (let i = 0; i < 3; i++) { const f = g.verts; g.box(q.r * 0.36, 0, 2.6, 0.14, 0.14, q.r * 0.95, COP, M.COPPER); g.rot(f, 'y', -0.5, q.r * 0.36, 0, 2.6); g.rot(f, 'z', i * 2.094); } g.ball(0, 0, 4.4, 0.55, V, M.GLOW, 1, 1, 1, 10); g.box(0, -1.2, -0.6, 1.4, 2.6, 1.4, COP, M.COPPER);
        g.rot(0, 'x', -0.62);
      } else {
        for (let i = 0; i < q.blades; i++) { const f = g.verts; if (q.kind === 'turbine') g.box(0, q.r * 0.55, 0, 0.85, q.r * 0.95, 0.12, CREAM, M.PLASTER, 0.35, 1); else g.box(0, q.r * 0.55, 0, q.r * 0.42, q.r * 0.8, 0.08, i % 2 ? rgb(0xe4573d) : rgb(0xf0b13c), M.FABRIC, 1.35, 1); g.rot(f, 'y', 0.35); g.box(0, q.r * 0.5, 0, 0.12, q.r, 0.14, COP, M.COPPER); g.rot(f, 'z', (i / q.blades) * 6.2832); }
        g.ball(0, 0, -0.15, 0.5, COP, M.COPPER, 1, 1, 1.5);
      }
      const m = g.mesh('spin', s); m.material = mat; m.position.set(q.x, q.y, q.z); m.rotation.y = q.yaw; m.receiveShadows = true; m.doNotSyncBoundingInfo = false; this.stage.cast(m); if (q.speed) this.spinners.push({ mesh: m, speed: q.speed, axis: 'z' });
    }
  }

  private buildLinks(): void {
    const g = new Geo(), L = this.world.layout, CAB = rgb(0x3a4650), GL = rgb(0x8ff5e6);
    for (const z of L.zips) {
      const f = g.verts; g.lathe([[0.035, 0], [0.035, z.len]], 6, CAB, M.STEEL, 'z'); const yaw = Math.atan2(z.b.x - z.a.x, z.b.z - z.a.z), pit = -Math.asin((z.b.y - z.a.y) / z.len);
      for (let k = 0.5; k < z.len; k += 6) g.box(0, 0, k, 0.1, 0.1, 0.26, GL, M.GLOW);
      g.rot(f, 'x', pit); g.rot(f, 'y', yaw); g.xform(f, (p) => ({ x: p.x + z.a.x, y: p.y + z.a.y, z: p.z + z.a.z }));
    }
    for (const a of L.ascenders) {
      const h = a.y1 - a.y0 + 1.4; for (const s of [-0.4, 0.4]) g.lathe([[0.045, 0], [0.045, h]], 6, CAB, M.STEEL, 'y', a.x + s, a.y0, a.z);
      for (let k = 0.6; k < h; k += 2.2) g.box(a.x, a.y0 + k, a.z, 0.95, 0.06, 0.09, GL, M.GLOW); g.lathe([[0.9, 0], [0.9, 0.12], [0.7, 0.16], [0.001, 0.16]], 16, rgb(0xc77b4a), M.COPPER, 'y', a.x, a.y0 - 0.05, a.z);
    }
    const m = g.mesh('links', this.stage.scene); m.material = styled(this.stage.scene, 'links', 'solid'); m.alwaysSelectAsActiveMesh = true; m.freezeWorldMatrix();
  }

  // ------------------------------------------------------------ per frame

  update(dt: number, storm: { x: number; z: number; r: number; on: boolean; hurts: boolean } | null, view: StormView | null): void {
    void view;
    const cam = this.stage.camera.globalPosition, sm = this.stage;
    shared.time += dt; shared.cam = [cam.x, cam.y, cam.z];
    if (storm && storm.on) {
      const out = Math.hypot(cam.x - storm.x, cam.z - storm.z) - storm.r; const want = storm.hurts ? saturate(out / 10) : 0; shared.murk += (want - shared.murk) * Math.min(1, dt * 4);
      shared.storm = [storm.x, storm.z, Math.max(0.5, storm.r), storm.hurts ? 1 : 0.12];
    } else { shared.murk = 0; shared.storm = [0, 0, 900, 0]; }
    const sv = new Vector4(...shared.storm);
    this.sky.setVector3('cam', cam); this.sky.setFloat('time', shared.time); this.sky.setFloat('murk', shared.murk);
    this.water.setVector3('cam', cam); this.water.setFloat('time', shared.time); this.water.setVector4('storm', sv); this.water.setFloat('murk', shared.murk);
    this.stormMesh.setEnabled(shared.storm[3] > 0); this.stormMat.setVector3('cam', cam); this.stormMat.setFloat('time', shared.time); this.stormMat.setVector4('storm', sv); this.stormMat.setFloat('calm', storm?.hurts ? 1 : 0.5);
    for (const s of this.spinners) s.mesh.rotation.z += s.speed * dt;

    // LOD and culling refresh when the view moved enough.
    const f = sm.camera.getDirection(Vector3.Forward()); this.lastLod -= dt;
    const moved = Vector3.DistanceSquared(cam, this.lastCam) > 2.2 || Vector3.Dot(f, this.lastFwd) < 0.9965;
    if (moved || this.lastLod <= 0) {
      this.lastLod = 0.5; this.lastCam.copyFrom(cam); this.lastFwd.copyFrom(f);
      const k = sm.q.terrainLod, up = Math.max(0, cam.y - 60) * 0.35;
      for (const c of this.chunks) {
        const d = Math.max(Math.abs(cam.x - c.x), Math.abs(cam.z - c.z)) - 50 + up, l = d < 95 * k ? 0 : d < 260 * k ? 1 : 2;
        if (l !== c.cur) { c.lods.forEach((m, i) => m.setEnabled(i === l || (i === 1 && false))); c.cur = l; }
      }
      const cosHalf = Math.cos(Math.min(1.5, Math.atan(Math.tan(sm.camera.fov / 2) * sm.engine.getAspectRatio(sm.camera)) + 0.16));
      for (const s of this.sets) {
        s.near.begin(); s.far.begin(); const nd = sm.q.treeNear * s.range, far = s.range < 0.7 ? 150 : 900;
        for (let i = 0; i < s.count; i++) {
          const x = s.pos[i * 3]! - cam.x, y = s.pos[i * 3 + 1]! - cam.y, z = s.pos[i * 3 + 2]! - cam.z, d = Math.sqrt(x * x + y * y + z * z);
          if (d > far) continue;
          if (d > 34 && (x * f.x + y * f.y + z * f.z) / d < cosHalf) continue;
          (d < nd ? s.near : s.far).add(s.mats, i * 16, s.cols[i * 3], s.cols[i * 3 + 1], s.cols[i * 3 + 2]);
        }
        s.near.end(); s.far.end();
      }
    }
    // Grass patches follow the camera on a 12 m lattice.
    if (this.grass) {
      const R = sm.q.grassRange, ci = Math.round(cam.x / 12), cj = Math.round(cam.z / 12), key = `${ci}_${cj}_${Math.round(f.x * 5)}_${Math.round(f.z * 5)}`;
      const low = cam.y - this.world.terrain.height(cam.x, cam.z) < 70;
      if (key !== this.grassKey) {
        this.grassKey = key; this.grass.begin(); const n = Math.ceil(R / 12), m = Matrix.Identity(), a = m.asArray().slice();
        if (low) for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
          const dx = i * 12 + (ci * 12 - cam.x), dz = j * 12 + (cj * 12 - cam.z), d = Math.hypot(dx, dz); if (d > R + 8 || (d > 18 && dx * f.x + dz * f.z < -4 + d * 0.12)) continue;
          const wx = (ci + i) * 12, wz = (cj + j) * 12; if (this.world.terrain.height(wx, wz) < -1) continue;
          a[12] = wx; a[13] = 0; a[14] = wz; this.grass.add(a);
        }
        this.grass.end();
      }
    }
    void Vector2;
  }
}

function recomputeNormals(g: Geo, from: number): void {
  const acc = new Map<string, Vec3>(), key = (k: number): string => `${g.p[k * 3]!.toFixed(3)},${g.p[k * 3 + 1]!.toFixed(3)},${g.p[k * 3 + 2]!.toFixed(3)}`;
  for (let t = 0; t < g.i.length; t += 3) {
    const [a, b, c] = [g.i[t]!, g.i[t + 1]!, g.i[t + 2]!]; if (a < from) continue;
    const ax = g.p[b * 3]! - g.p[a * 3]!, ay = g.p[b * 3 + 1]! - g.p[a * 3 + 1]!, az = g.p[b * 3 + 2]! - g.p[a * 3 + 2]!, bx = g.p[c * 3]! - g.p[a * 3]!, by = g.p[c * 3 + 1]! - g.p[a * 3 + 1]!, bz = g.p[c * 3 + 2]! - g.p[a * 3 + 2]!;
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    if (nx * g.n[a * 3]! + ny * g.n[a * 3 + 1]! + nz * g.n[a * 3 + 2]! < 0) { nx = -nx; ny = -ny; nz = -nz; }
    for (const v of [a, b, c]) { const k = key(v), e = acc.get(k) ?? { x: 0, y: 0, z: 0 }; e.x += nx; e.y += ny; e.z += nz; acc.set(k, e); }
  }
  for (let k = from; k < g.verts; k++) { const e = acc.get(key(k)); if (!e) continue; const l = Math.hypot(e.x, e.y, e.z) || 1; g.n[k * 3] = e.x / l; g.n[k * 3 + 1] = e.y / l; g.n[k * 3 + 2] = e.z / l; }
}
