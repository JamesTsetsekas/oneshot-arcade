import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { Scene } from '@babylonjs/core/scene';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { clamp, fbm, lerp, smooth, valueNoise } from '../core/math';
import { FLOOR, type PropPlan, type Theme, type ZonePlan } from '../world/plan';
import type { WorldObj } from '../sim/types';
import type { World } from '../sim/world';
import { Geo, MAT, rgb, type Style } from './geo';
import { OBJECTS, PROPS, SWAYING } from './props';
import { newFx, type MeshFx } from './shader';

/** Colour, mood and fog for each theme. Linear light values. */
export interface Mood { moonDir: [number, number, number]; moon: [number, number, number]; sky: [number, number, number]; gnd: [number, number, number]; fog: [number, number, number]; mist: [number, number, number]; near: number; far: number; mistAmt: number; lamp: number; ash: number }
export const MOODS: Record<Theme, Mood> = {
  refuge: { moonDir: [-0.5, 0.75, 0.43], moon: [0.62, 0.66, 0.86], sky: [0.2, 0.2, 0.28], gnd: [0.11, 0.09, 0.08], fog: [0.022, 0.021, 0.032], mist: [0.09, 0.085, 0.11], near: 16, far: 34, mistAmt: 0.35, lamp: 0.4, ash: 0.6 },
  march: { moonDir: [-0.55, 0.68, 0.48], moon: [0.98, 1.06, 1.38], sky: [0.25, 0.28, 0.39], gnd: [0.13, 0.11, 0.1], fog: [0.02, 0.022, 0.034], mist: [0.1, 0.1, 0.13], near: 15, far: 33, mistAmt: 0.6, lamp: 0.9, ash: 1 },
  archive: { moonDir: [-0.45, 0.8, 0.4], moon: [0.4, 0.5, 0.7], sky: [0.17, 0.18, 0.24], gnd: [0.1, 0.082, 0.078], fog: [0.006, 0.006, 0.01], mist: [0.045, 0.05, 0.065], near: 14, far: 30, mistAmt: 0.45, lamp: 1.35, ash: 0.25 },
  cell: { moonDir: [-0.45, 0.8, 0.4], moon: [0.4, 0.44, 0.56], sky: [0.15, 0.15, 0.18], gnd: [0.08, 0.07, 0.06], fog: [0.008, 0.008, 0.012], mist: [0.05, 0.05, 0.06], near: 14, far: 28, mistAmt: 0.2, lamp: 0.7, ash: 0.2 },
};
interface FloorLook { c: number; tile: number; wet: number; heat?: number }
const LOOK: Record<number, FloorLook> = {
  [FLOOR.none]: { c: 0x4a4540, tile: 0, wet: 0 }, [FLOOR.ash]: { c: 0x5f5852, tile: 0, wet: 0 }, [FLOOR.path]: { c: 0x72675a, tile: 0, wet: 0.1 }, [FLOOR.stone]: { c: 0x857d73, tile: 0.95, wet: 0.2 },
  [FLOOR.scorch]: { c: 0x3a302c, tile: 0, wet: 0, heat: 1 }, [FLOOR.bog]: { c: 0x3d4238, tile: 0, wet: 1 }, [FLOOR.tile]: { c: 0x7d776f, tile: 1.3, wet: 0.35 }, [FLOOR.grate]: { c: 0x565a5e, tile: 1.3, wet: 0.8 }, [FLOOR.carpet]: { c: 0x74362c, tile: 0.0, wet: 0 },
};
interface PropSet { mesh: Mesh; list: PropPlan[]; buf: Float32Array; seed: number }
export interface ObjView { obj: WorldObj; mesh: Mesh; key: string; fx: MeshFx; y: number; open: number }
const RANGE = 30;

/** Everything in a zone that does not think: ground, walls, dressing, interactable objects, occlusion and fog-of-war textures. */
export class ZoneView {
  mood: Mood; meshes: Mesh[] = []; sets: PropSet[] = []; objs = new Map<string, ObjView>(); ao: RawTexture; seen: RawTexture; private seenData: Uint8Array; private seenCur: Float32Array; private masters = new Map<string, Mesh>(); private cx = 1e9; private cz = 1e9; readonly dungeon: boolean; private seenT = 0;
  constructor(public scene: Scene, public world: World, public mats: { solid: ShaderMaterial; sway: ShaderMaterial; ground: ShaderMaterial; prop: ShaderMaterial }, private casters: { add(m: Mesh): void; remove(m: Mesh): void }) {
    const p = world.plan; this.mood = MOODS[p.theme]; this.dungeon = p.theme === 'archive' || p.theme === 'cell';
    this.buildGround(p); if (this.dungeon) this.buildWalls(p); this.buildProps(p); this.ao = this.buildAo(p);
    this.seenData = new Uint8Array(p.w * p.h * 4).fill(255); this.seenCur = new Float32Array(p.w * p.h); this.seen = RawTexture.CreateRGBATexture(this.seenData, p.w, p.h, scene, false, false, Texture.BILINEAR_SAMPLINGMODE); this.seen.wrapU = this.seen.wrapV = Texture.CLAMP_ADDRESSMODE; this.seenT = 99;
  }
  heightAt(x: number, z: number) {
    const p = this.world.plan; if (!p.height) return 0; const W = p.w + 1, xi = clamp(Math.floor(x), 0, p.w - 1), zi = clamp(Math.floor(z), 0, p.h - 1), fx = clamp(x - xi, 0, 1), fz = clamp(z - zi, 0, 1), H = p.height;
    return lerp(lerp(H[zi * W + xi]!, H[zi * W + xi + 1]!, fx), lerp(H[(zi + 1) * W + xi]!, H[(zi + 1) * W + xi + 1]!, fx), fz);
  }
  private buildGround(p: ZonePlan) {
    const S = 24, step = this.dungeon ? 1 : 1; const at = (x: number, z: number) => (x < 0 || z < 0 || x >= p.w || z >= p.h ? 0 : p.floor[z * p.w + x]!);
    const lookAt = (x: number, z: number) => { // smooth blend for wilds, crisp cells for masonry
      let r = 0, g = 0, b = 0, t = 0, w = 0, n = 0, q = 0; for (let dz = -1; dz <= 0; dz++) for (let dx = -1; dx <= 0; dx++) { const l = LOOK[at(x + dx, z + dz)]!, c = rgb(l.c); r += c[0]; g += c[1]; b += c[2]; t += l.tile; w += l.wet; q += l.heat ?? 0; n++; } return [r / n, g / n, b / n, w / n, t / n, q / n];
    };
    for (let cz = 0; cz < p.h; cz += S) for (let cx = 0; cx < p.w; cx += S) {
      const g = new Geo();
      for (let z = cz; z < Math.min(p.h, cz + S); z += step) for (let x = cx; x < Math.min(p.w, cx + S); x += step) {
        const f = at(x, z); if (this.dungeon && !f) continue;
        const base = g.pos.length / 3;
        for (const [dx, dz] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
          const X = x + dx, Z = z + dz, h = p.height ? p.height[Z * (p.w + 1) + X]! : 0; let L: number[];
          if (this.dungeon) { const l = LOOK[f]!, c = rgb(l.c); L = [c[0], c[1], c[2], l.wet, l.tile]; } else L = lookAt(X, Z);
          const v = this.dungeon ? 1 : 0.8 + 0.4 * fbm(X * 0.11, Z * 0.11, p.seed & 255, 3); const e = 0.7;
          const hx = p.height ? this.heightAt(X + e, Z) - this.heightAt(X - e, Z) : 0, hz = p.height ? this.heightAt(X, Z + e) - this.heightAt(X, Z - e) : 0, il = 1 / Math.hypot(hx, 2 * e, hz);
          const rock = clamp(h * 0.7, 0, 1); g.pos.push(X, h + (p.height && h > 0.2 ? (valueNoise(X * 0.9, Z * 0.9, 5) - 0.5) * 0.7 * rock : 0), Z); g.nor.push(-hx * il, 2 * e * il, -hz * il); g.col.push(L[0]! * v * lerp(1, 0.75, rock), L[1]! * v * lerp(1, 0.75, rock), L[2]! * v * lerp(1, 0.78, rock), L[3]!); g.uv.push(L[4]! * (1 - rock), MAT.ground + (L[5] ?? 0) * (1 - rock));
        }
        g.idx.push(base, base + 3, base + 2, base, base + 2, base + 1);
      }
      if (!g.idx.length) continue; const m = g.mesh('ground', this.scene); m.material = this.mats.ground; m.freezeWorldMatrix(); this.meshes.push(m);
    }
  }
  /** Far walls stand tall; walls between the camera and a floor are cut low so rooms always read. */
  private buildWalls(p: ZonePlan) {
    const W = p.w, H = p.h, f = (x: number, z: number) => x >= 0 && z >= 0 && x < W && z < H && p.floor[z * W + x]! > 0, h = new Float32Array(W * H), brick: Style = { c: 0x7e776e, m: MAT.brick, shade: 0.55, jitter: 0 }, cap: Style = { c: 0x5d5852, m: MAT.stone, jitter: 0 }, trim: Style = { c: 0x99917f, m: MAT.stone, jitter: 0 }, brass: Style = { c: 0xa8803c, m: MAT.metal, jitter: 0 };
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      if (f(x, z)) continue; const south = f(x - 1, z) || f(x, z - 1) || f(x - 1, z - 1), north = f(x + 1, z) || f(x, z + 1) || f(x + 1, z + 1) || f(x - 1, z + 1) || f(x + 1, z - 1);
      // A tall wall may not hide floor behind it: look a few cells up-screen.
      let hides = false; for (let k = 1; k <= 3 && !hides; k++) hides = f(x + k, z + k) || f(x + k, z + k - 1) || f(x + k - 1, z + k);
      h[z * W + x] = south ? (hides ? 0.85 : 3.3) : north ? 0.55 : 0;
    }
    const chunks = new Map<number, Geo>(), geo = (x: number, z: number) => { const k = Math.floor(x / 20) + Math.floor(z / 20) * 64; let g = chunks.get(k); if (!g) chunks.set(k, (g = new Geo())); return g; };
    const used = new Uint8Array(W * H);
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const v = h[z * W + x]!; if (!v || used[z * W + x]) continue;
      let w = 1, d = 1; while (x + w < W && h[z * W + x + w] === v && !used[z * W + x + w] && w < 12) w++; if (w === 1) while (z + d < H && h[(z + d) * W + x] === v && !used[(z + d) * W + x] && d < 12) d++;
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) used[(z + j) * W + x + i] = 1;
      const g = geo(x, z), mx = x + w / 2, mz = z + d / 2; g.box(mx, v / 2, mz, w, v, d, brick); g.box(mx, v + 0.07, mz, w + 0.1, 0.16, d + 0.1, v > 1 ? { ...cap, c: 0x2b2829 } : cap);
    }
    // Trim on the visible faces of tall walls: plinth, cornice, pilasters and the occasional niche.
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      if (h[z * W + x]! < 2) continue; const g = geo(x, z), k = (x * 7 + z * 13) % 24;
      for (const [dx, dz, r] of [[-1, 0, -Math.PI / 2], [0, -1, Math.PI]] as const) {
        if (!f(x + dx, z + dz)) continue; const along = dx ? z : x; g.push(x + 0.5 + dx * 0.5, 0, z + 0.5 + dz * 0.5, 0, r, 0);
        g.box(0, 0.16, 0.03, 1, 0.32, 0.14, trim, 1, 0.6); g.box(0, 2.95, 0.05, 1, 0.16, 0.2, trim); g.box(0, 2.78, 0.03, 1, 0.07, 0.1, brass);
        if (along % 4 === 0) { g.box(0, 1.5, 0.1, 0.46, 2.6, 0.24, { ...trim, c: 0x8a8276, shade: 0.6 }, 0.86, 1); g.box(0, 2.74, 0.14, 0.62, 0.2, 0.34, trim); g.box(0, 0.32, 0.14, 0.62, 0.36, 0.34, trim, 0.9, 0.8); }
        else if (along % 4 === 2 && k % 3 === 0) { g.slab([[-0.34, 0], [0.34, 0], [0.34, 1.05], [0, 1.45], [-0.34, 1.05]], 0.06, { c: 0x141216, jitter: 0 }, 0, 0.75, 0.0); for (let i = 0; i < 3; i++) g.ball(-0.18 + i * 0.18, 0.92, 0.04, 0.09, { c: 0xa89c86, m: MAT.flesh }, 5); g.box(0, 0.74, 0.08, 0.8, 0.09, 0.2, trim); }
        else if (along % 4 === 2 && k % 3 === 1) { g.poly([[-0.42, 2.6, 0.08], [-0.42, 1.05, 0.1], [0, 0.75, 0.1], [0.42, 1.05, 0.1], [0.42, 2.6, 0.08]].reverse() as [number, number, number][], { c: 0x5c2620, m: MAT.cloth, jitter: 0 }); g.poly([[-0.42, 2.6, 0.08], [-0.42, 1.05, 0.1], [0, 0.75, 0.1], [0.42, 1.05, 0.1], [0.42, 2.6, 0.08]], { c: 0x5c2620, m: MAT.cloth, jitter: 0 }); g.box(0, 1.8, 0.12, 0.08, 0.7, 0.015, { ...brass, m: MAT.cloth }); g.box(0, 1.95, 0.12, 0.42, 0.08, 0.015, { ...brass, m: MAT.cloth }); }
        g.pop();
      }
    }
    for (const g of chunks.values()) { const m = g.mesh('walls', this.scene); m.material = this.mats.solid; m.freezeWorldMatrix(); this.casters.add(m); this.meshes.push(m); }
  }
  private buildProps(p: ZonePlan) {
    const by = new Map<string, PropPlan[]>(); for (const q of p.props) { const a = by.get(q.kind); if (a) a.push(q); else by.set(q.kind, [q]); }
    // Dead trees and stones on the slopes keep the edge of the world from looking like a wall.
    if (p.height) { const add = (k: string, q: PropPlan) => { const a = by.get(k); if (a) a.push(q); else by.set(k, [q]); }; for (let i = 0; i < p.w * p.h * 0.05; i++) { const x = valueNoise(i * 1.37, 3.3, p.seed & 1023) * 1.4 % 1 * p.w, z = valueNoise(9.1, i * 1.71, p.seed & 1023) * 1.7 % 1 * p.h, h = this.heightAt(x, z); if (h < 1 || h > 4.6) continue; const t = i % 9; add(t < 3 ? 'tree' : t < 4 ? 'treeBig' : t < 6 ? 'rock' : t < 8 ? 'boulder' : 'grass', { kind: '', x, z, rot: i * 2.4, s: 0.8 + (i % 5) * 0.12 }); } }
    let s = 0; for (const [k, list] of by) { const def = PROPS[k]; if (!def) continue; const g = new Geo(); def(g); if (!g.idx.length) continue; const m = g.mesh(`prop-${k}`, this.scene); m.material = SWAYING.has(k) ? this.mats.sway : this.mats.prop; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; const buf = new Float32Array(list.length * 16); m.thinInstanceSetBuffer('matrix', buf, 16, false); m.thinInstanceCount = 0; if (k !== 'grass' && k !== 'pool' && k !== 'pebbles') this.casters.add(m); this.sets.push({ mesh: m, list, buf, seed: s++ }); }
  }
  private buildAo(p: ZonePlan) {
    const gw = p.w * 2, gh = p.h * 2, d = new Uint8Array(gw * gh * 4), src = new Float32Array(gw * gh); for (let i = 0; i < src.length; i++) { const s = p.solid[i]!; src[i] = s === 1 ? 1 : s === 2 ? 0.8 : 0; if (!this.dungeon && p.height) { const x = (i % gw) / 2, z = Math.floor(i / gw) / 2; if (this.heightAt(x, z) > 0.15) src[i] = 0.35; } }
    const tmp = new Float32Array(src.length), blur = (a: Float32Array, b: Float32Array, dx: number, dz: number) => { for (let z = 0; z < gh; z++) for (let x = 0; x < gw; x++) { let s = 0, n = 0; for (let k = -2; k <= 2; k++) { const X = clamp(x + dx * k, 0, gw - 1), Z = clamp(z + dz * k, 0, gh - 1), q = 3 - Math.abs(k); s += a[Z * gw + X]! * q; n += q; } b[z * gw + x] = s / n; } }; blur(src, tmp, 1, 0); blur(tmp, src, 0, 1);
    for (let i = 0; i < src.length; i++) d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = d[i * 4 + 3] = 255 * (1 - clamp(src[i]! * 1.15, 0, 1));
    const t = RawTexture.CreateRGBATexture(d, gw, gh, this.scene, false, false, Texture.BILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE; return t;
  }
  private modelFor(o: WorldObj): string {
    const t = o.plan.type;
    switch (t) {
      case 'npc': return ''; case 'chest': return o.state === 'idle' ? 'chest' : 'chestOpen'; case 'lever': return o.state === 'idle' ? 'lever' : 'leverDone'; case 'shrine': return o.state === 'idle' ? 'shrine' : 'shrineDone'; case 'cage': return o.state === 'idle' ? 'cage' : 'cageOpen';
      case 'gate': return (o.plan.hx ?? 1) > 2.5 ? 'tollgate' : 'gate'; case 'urn': case 'brazier': case 'barricade': return o.state === 'broken' || o.state === 'done' ? '' : t; case 'exit': return o.id === 'townPortal' ? 'portal' : o.id === 'echo' ? 'echo' : 'exit'; case 'seal': return 'seal';
      default: return t;
    }
  }
  private master(k: string) { let m = this.masters.get(k); if (!m) { const g = new Geo(); OBJECTS[k]!(g); m = g.mesh(`obj-${k}`, this.scene); m.setEnabled(false); this.masters.set(k, m); } return m; }
  update(dt: number, time: number, px: number, pz: number) {
    if (Math.abs(px - this.cx) + Math.abs(pz - this.cz) > 3) {
      this.cx = px; this.cz = pz;
      for (const s of this.sets) { let n = 0; for (const q of s.list) { if (Math.abs(q.x - px) > RANGE || Math.abs(q.z - pz) > RANGE || Math.hypot(q.x - px, q.z - pz) > RANGE) continue; const y = this.heightAt(q.x, q.z), c = Math.cos(q.rot) * q.s, sn = Math.sin(q.rot) * q.s, b = s.buf, o = n * 16; b[o] = c; b[o + 1] = 0; b[o + 2] = -sn; b[o + 3] = 0; b[o + 4] = 0; b[o + 5] = q.s; b[o + 6] = 0; b[o + 7] = 0; b[o + 8] = sn; b[o + 9] = 0; b[o + 10] = c; b[o + 11] = 0; b[o + 12] = q.x; b[o + 13] = y > 0.05 ? y - 0.15 : 0; b[o + 14] = q.z; b[o + 15] = 1; n++; } s.mesh.thinInstanceCount = n; s.mesh.isVisible = n > 0; if (n) s.mesh.thinInstanceBufferUpdated('matrix'); }
    }
    // interactables
    const live = new Set<string>();
    for (const o of this.world.objects) {
      live.add(o.id); const k = this.modelFor(o); let v = this.objs.get(o.id);
      if (v && v.key !== k) { if (v.key) { this.casters.remove(v.mesh); v.mesh.dispose(); } this.objs.delete(o.id); v = undefined; }
      if (!k) continue;
      if (!v) { const m = this.master(k).clone(`o-${o.id}`)!; m.setEnabled(true); m.material = this.mats.prop; m.position.set(o.x, 0, o.z); m.rotation.y = o.plan.rot; const fx = newFx(); m.metadata = { fx }; if (k === 'barricade') m.scaling.x = Math.max(0.3, (o.plan.hx ?? 4.7) / 4.7); if (k === 'gate') m.scaling.x = Math.max(0.6, (o.plan.hx ?? 2) / 2); if (k === 'seal') m.scaling.x = (o.plan.hx ?? 2.2) / 2.1; if (!['spikes', 'waypoint', 'echo', 'seal', 'portal'].includes(k)) this.casters.add(m); v = { obj: o, mesh: m, key: k, fx, y: 0, open: o.state === 'open' ? 1 : 0 }; this.objs.set(o.id, v); }
      v.obj = o; const near = Math.abs(o.x - px) < 24 && Math.abs(o.z - pz) < 24; if (v.mesh.isEnabled() !== near) v.mesh.setEnabled(near); if (!near) continue;
      if (k === 'gate' || k === 'tollgate') { v.open = clamp(v.open + (o.state === 'open' ? dt * 0.9 : -dt * 3), 0, 1); v.mesh.position.y = -smooth(v.open) * 3.25; }
      else if (k === 'seal') { v.open = clamp(v.open + (o.state === 'done' ? dt * 1.6 : -dt * 2), 0, 1); v.mesh.position.y = -3.1 * (1 - v.open); v.fx.glow = 0.5 + 0.12 * Math.sin(time * 5); }
      else if (k === 'spikes') { v.fx.r = 1; v.fx.g = 0.3; v.fx.b = 0.05; v.fx.a = o.state === 'fuse' ? 0.25 + 0.2 * Math.sin(time * 22) : 0; let sp = this.objs.get(o.id + '^'); if (o.state === 'open' || (sp && sp.y > 0.01)) { if (!sp) { const m = this.master('spikesUp').clone('sp')!; m.setEnabled(true); m.material = this.mats.prop; const fx = newFx(); m.metadata = { fx }; m.position.set(o.x, 0, o.z); sp = { obj: o, mesh: m, key: 'up', fx, y: 0, open: 0 }; this.objs.set(o.id + '^', sp); } sp.y = clamp(sp.y + (o.state === 'open' ? dt * 14 : -dt * 4), 0, 1); sp.mesh.position.y = -0.8 + sp.y * 0.8; sp.mesh.setEnabled(sp.y > 0.01); } live.add(o.id + '^'); }
      else if (k === 'brazier' && o.state === 'fuse') { v.fx.r = 1; v.fx.g = 0.35; v.fx.b = 0.05; v.fx.a = 0.3 + 0.3 * Math.sin(o.t * 40); const s = 1 + o.t * 0.12; v.mesh.scaling.set(s, s, s); }
      else if (k === 'waypoint') v.fx.glow = this.world.char.waypoints.includes(o.plan.wp!) ? 1 + 0.15 * Math.sin(time * 2) : 0.12;
      else if (k === 'portal' || k === 'echo') { v.fx.glow = 1 + 0.2 * Math.sin(time * 3); if (k === 'echo') v.mesh.position.y = 0.12 * Math.sin(time * 2); }
      else if (k === 'shrine') v.fx.glow = 1 + 0.25 * Math.sin(time * 2.4);
    }
    for (const [id, v] of this.objs) if (!live.has(id)) { this.casters.remove(v.mesh); v.mesh.dispose(); this.objs.delete(id); }
    if (this.world.plan.theme === 'archive') { this.seenT += dt; if (this.seenT > 0.05) { this.updateSeen(this.seenT); this.seenT = 0; } }
  }
  private updateSeen(dt: number) {
    const { w, h } = this.world.plan, e = this.world.explored, c = this.seenCur; let dirty = false; const k = dt > 5 ? 1 : dt * 3.2;
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { const i = z * w + x; if (c[i]! >= 1) continue; let s = e[i]!; if (!s) for (let dz = -1; dz <= 1 && !s; dz++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Z = z + dz; if (X >= 0 && Z >= 0 && X < w && Z < h && e[Z * w + X] && !(this.world.plan.floor[i]! > 0)) { s = 1; break; } } if (!s && c[i] === 0) { if (this.seenData[i * 4]) { this.seenData[i * 4] = 0; dirty = true; } continue; } c[i] = Math.min(1, c[i]! + k); this.seenData[i * 4] = c[i]! * 255; dirty = true; }
    if (dirty) this.seen.update(this.seenData);
  }
  dispose() { for (const m of this.meshes) { this.casters.remove(m); m.dispose(); } for (const s of this.sets) { this.casters.remove(s.mesh); s.mesh.dispose(); } for (const v of this.objs.values()) { this.casters.remove(v.mesh); v.mesh.dispose(); } for (const m of this.masters.values()) m.dispose(); this.objs.clear(); this.ao.dispose(); this.seen.dispose(); }
}
void Matrix; void Constants;
