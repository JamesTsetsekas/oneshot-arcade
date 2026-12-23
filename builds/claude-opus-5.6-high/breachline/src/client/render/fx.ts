/** Pooled effects: one dynamic quad mesh for particles, streaks and markers, and one ring-buffered mesh for decals. */
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import type { Scene } from '@babylonjs/core/scene';
import type { Surface } from '../../shared/sim/world';
import { clamp, damp, hash01, lerp } from '../../shared/math';
import type { Rgb } from './geo';

export const FR = { GLOW: 0, PUFF: 1, PUFF2: 2, STREAK: 3, STAR: 4, RING: 5, CHUNK: 6, HOLE: 7, DENT: 8, SCORCH: 9, PRINT: 10, CRACK: 11, STAR2: 12, SPECK: 13, SOLID: 14, MARK: 15 } as const;
ShaderStore.ShadersStore['fxVertexShader'] = 'precision highp float;attribute vec3 position;attribute vec2 uv;attribute vec4 color;attribute float soft;varying float vS;uniform mat4 viewProjection;uniform vec3 eye;varying vec2 vU;varying vec4 vC;varying float vF;void main(){vU=uv;vC=color;vS=soft;float d=length(position-eye)*.0032;vF=exp(-d*d);gl_Position=viewProjection*vec4(position,1.);}';
ShaderStore.ShadersStore['fxFragmentShader'] = 'precision highp float;varying vec2 vU;varying vec4 vC;varying float vF;varying float vS;uniform sampler2D atlas;void main(){vec2 t=texture2D(atlas,vU).rg;float k=vF*clamp(vS,0.,1.);gl_FragColor=vec4(vC.rgb*t.r*t.g*k,vC.a*t.g*k);}';

function atlas(scene: Scene): RawTexture {
  const C = 128, N = C * 4, d = new Uint8Array(N * N * 4); const n2 = (x: number, y: number, s: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash01(i, j, s), hash01(i + 1, j, s), u), lerp(hash01(i, j + 1, s), hash01(i + 1, j + 1, s), u), v); }; const fbm = (x: number, y: number, s: number) => n2(x, y, s) * 0.5 + n2(x * 2.1, y * 2.1, s + 1) * 0.28 + n2(x * 4.3, y * 4.3, s + 2) * 0.15 + n2(x * 9, y * 9, s + 3) * 0.07; const S = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const f: ((x: number, y: number, r: number, a: number) => [number, number])[] = [
    (_x, _y, r) => [1, Math.pow(Math.max(0, 1 - r), 2.4)],
    (x, y, r) => { const n = fbm(x * 2.2 + 5, y * 2.2 + 5, 3); return [0.62 + 0.5 * n + y * 0.16, S(1, 0.25, r + (n - 0.5) * 1.15) * 0.95]; },
    (x, y, r) => { const n = fbm(x * 2.6 + 9, y * 2.6 + 2, 17); return [0.58 + 0.55 * n + y * 0.16, S(0.98, 0.3, r + (n - 0.5) * 1.35) * 0.95]; },
    (x, y) => [1, Math.pow(Math.max(0, 1 - Math.abs(x) * 1.05), 1.6) * Math.pow(Math.max(0, 1 - Math.abs(y)), 0.7)],
    (_x, _y, r, a) => { const k = Math.pow(Math.abs(Math.cos(a * 2.5 + 0.4)), 5) * 0.62 + Math.pow(Math.abs(Math.cos(a * 3.5 + 1.7)), 9) * 0.3 + 0.24; return [1, Math.pow(Math.max(0, 1 - r / k), 1.1)]; },
    (_x, _y, r) => [1, S(0.55, 0.86, r) * S(0.98, 0.9, r)],
    (x, y, r, a) => { const e = 0.6 + 0.22 * Math.sin(a * 3 + 1) + 0.12 * Math.sin(a * 5); return [0.6 + 0.4 * (x * 0.5 + y * 0.5 + 0.5), r < e ? 1 : 0]; },
    (x, y, r) => { const n = fbm(x * 5 + 3, y * 5, 31); const core = S(0.24, 0.16, r); const chip = S(0.72, 0.42, r + (n - 0.5) * 0.9); return [core > 0.5 ? 0.12 : 1.4 + n * 1.6, Math.max(core, chip * 0.62)]; },
    (x, y, r) => { const n = fbm(x * 4, y * 4, 41); return [r < 0.2 ? 0.1 : r < 0.32 ? 3.2 : 0.7, Math.max(S(0.36, 0.3, r), S(0.8, 0.3, r + (n - 0.5) * 0.6) * 0.35)]; },
    (x, y, r) => { const n = fbm(x * 3 + 1, y * 3 + 8, 53); return [0.3 + n * 0.4, S(1, 0.15, r + (n - 0.5) * 0.9) * 0.88]; },
    (x, y) => { const s = Math.hypot(x / 0.36, (y - 0.32) / 0.55), h = Math.hypot(x / 0.3, (y + 0.62) / 0.28), t = Math.abs(((y * 7) % 1) + (y < 0 ? 1 : 0) - 0.5) < 0.34 ? 1 : 0.35; return [1, Math.max(S(1, 0.86, s), S(1, 0.82, h)) * t]; },
    (_x, _y, r, a) => { const k = Math.abs(Math.sin(a * 4.5 + Math.sin(r * 9) * 0.5)); return [2.4, clamp(S(0.09, 0.0, k) * S(1, 0.3, r) + S(0.16, 0.08, r), 0, 0.9)]; },
    (_x, _y, r, a) => { const k = Math.pow(Math.abs(Math.cos(a)), 14) * 0.9 + Math.pow(Math.abs(Math.sin(a)), 30) * 0.45 + 0.2; return [1, Math.pow(Math.max(0, 1 - r / k), 1.2)]; },
    (x, y, r) => [1, n2(x * 9 + 20, y * 9 + 20, 71) > 0.7 ? S(1, 0.4, r) : 0], () => [1, 1],
    (x, y, r) => [1, S(0.76, 0.82, r) * S(0.94, 0.88, r) * (Math.abs(x) > 0.16 && Math.abs(y) > 0.16 ? 1 : 0) + S(0.12, 0.07, r)],
  ];
  for (let c = 0; c < 16; c++) for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const u = ((x + 0.5) / C) * 2 - 1, v = ((y + 0.5) / C) * 2 - 1, r = Math.hypot(u, v), [b, a] = f[c]!(u * 1.04, v * 1.04, r * 1.04, Math.atan2(v, u)), i = (((c >> 2) * C + y) * N + (c % 4) * C + x) * 4, edge = c === 14 ? 1 : Math.min(1, Math.min(x, y, C - 1 - x, C - 1 - y) / 2); d[i] = clamp(b / 4, 0, 1) * 255; d[i + 1] = clamp(a, 0, 1) * 255 * edge; d[i + 3] = 255; }
  const t = RawTexture.CreateRGBATexture(d, N, N, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; return t;
}

class QuadMesh {
  readonly mesh: Mesh; readonly pos: Float32Array; readonly uv: Float32Array; readonly col: Float32Array; readonly soft: Float32Array; n = 0; private softDirty = false;
  constructor(scene: Scene, readonly cap: number, mat: ShaderMaterial, name: string) {
    this.pos = new Float32Array(cap * 12); this.uv = new Float32Array(cap * 8); this.col = new Float32Array(cap * 16); this.soft = new Float32Array(cap * 4).fill(1); const m = (this.mesh = new Mesh(name, scene)), idx = new Uint32Array(cap * 6); for (let i = 0; i < cap; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    const v = new VertexData(); v.positions = this.pos; v.uvs = this.uv; v.colors = this.col; v.indices = idx; v.applyToMesh(m, true); m.setVerticesData('soft', this.soft, true, 1); m.material = mat; m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.doNotSyncBoundingInfo = true; m.hasVertexAlpha = true; m.freezeWorldMatrix();
  }
  flush(count: number) { const m = this.mesh; m.setEnabled(count > 0); if (!count) return; m.updateVerticesData(VertexBuffer.PositionKind, this.pos); m.updateVerticesData(VertexBuffer.UVKind, this.uv); m.updateVerticesData(VertexBuffer.ColorKind, this.col); if (this.softDirty) { m.updateVerticesData('soft', this.soft); this.softDirty = false; } const s = m.subMeshes![0]!; s.indexCount = count * 6; s.verticesCount = count * 4; }
  /** Fades quad `i` out toward a floor height, so big sprites do not show a hard line where they meet the ground. */
  fade(i: number, floor: number, depth: number) { const q = i * 4; if (floor < -90) { if (this.soft[q] === 1 && this.soft[q + 2] === 1) return; this.soft.fill(1, q, q + 4); } else for (let k = 0; k < 4; k++) this.soft[q + k] = (this.pos[i * 12 + k * 3 + 1]! - floor) / depth; this.softDirty = true; }
  quad(i: number, frame: number, r: number, g: number, b: number, a: number, x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    const p = this.pos, o = i * 12; p[o] = x - ax - bx; p[o + 1] = y - ay - by; p[o + 2] = z - az - bz; p[o + 3] = x + ax - bx; p[o + 4] = y + ay - by; p[o + 5] = z + az - bz; p[o + 6] = x + ax + bx; p[o + 7] = y + ay + by; p[o + 8] = z + az + bz; p[o + 9] = x - ax + bx; p[o + 10] = y - ay + by; p[o + 11] = z - az + bz;
    const u = (frame % 4) / 4, v = (frame >> 2) / 4, w = this.uv, q = i * 8; w[q] = u; w[q + 1] = v; w[q + 2] = u + 0.25; w[q + 3] = v; w[q + 4] = u + 0.25; w[q + 5] = v + 0.25; w[q + 6] = u; w[q + 7] = v + 0.25; const c = this.col; for (let k = i * 16, e = k + 16; k < e; k += 4) { c[k] = r; c[k + 1] = g; c[k + 2] = b; c[k + 3] = a; }
  }
}

interface P { on: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; drag: number; age: number; life: number; s0: number; s1: number; rot: number; vr: number; r: number; gr: number; b: number; a: number; add: boolean; frame: number; streak: number; fade: number; floor: number; gy: number; d: number }
interface Tracer { x: number; y: number; z: number; dx: number; dy: number; dz: number; len: number; at: number; speed: number; r: number; g: number; b: number }
const SURF: Record<Surface, { dust: Rgb; sparks: number; frame: number; chunk: Rgb }> = {
  stone: { dust: [0.46, 0.44, 0.41], sparks: 1, frame: FR.HOLE, chunk: [0.3, 0.29, 0.27] }, metal: { dust: [0.3, 0.3, 0.31], sparks: 7, frame: FR.DENT, chunk: [0.4, 0.4, 0.4] }, plaster: { dust: [0.62, 0.6, 0.56], sparks: 0, frame: FR.HOLE, chunk: [0.6, 0.58, 0.54] }, wood: { dust: [0.5, 0.38, 0.24], sparks: 0, frame: FR.HOLE, chunk: [0.5, 0.36, 0.2] }, dirt: { dust: [0.3, 0.26, 0.21], sparks: 0, frame: FR.HOLE, chunk: [0.2, 0.17, 0.13] }, glass: { dust: [0.7, 0.8, 0.82], sparks: 0, frame: FR.CRACK, chunk: [0.7, 0.9, 0.95] }, flesh: { dust: [0.4, 0.38, 0.36], sparks: 0, frame: FR.HOLE, chunk: [0.3, 0.3, 0.3] },
};

export class Fx {
  private readonly quads: QuadMesh; private readonly decals: QuadMesh; private readonly mat: ShaderMaterial; private readonly dmat: ShaderMaterial; private readonly parts: P[] = []; private free: P[] = []; private readonly order: P[] = []; private tracers: Tracer[] = []; private imm: (() => void)[] = []; private slot = 0; private decN = 0; private decalDirty = false; private maxDecals: number; private cap: number; light: Rgb = [0.8, 0.85, 0.9]; private n = 0; private rx = 1; private ry = 0; private rz = 0; private ux = 0; private uy = 1; private uz = 0; reduced = false;
  constructor(scene: Scene, private readonly cam: FreeCamera, maxParticles: number, maxDecals: number) {
    const mk = (n: string) => { const m = new ShaderMaterial(n, scene, { vertex: 'fx', fragment: 'fx' }, { attributes: ['position', 'uv', 'color', 'soft'], uniforms: ['viewProjection', 'eye'], samplers: ['atlas'], needAlphaBlending: true }); m.setTexture('atlas', tex); m.alphaMode = Constants.ALPHA_PREMULTIPLIED; m.backFaceCulling = false; m.disableDepthWrite = true; return m; }; const tex = atlas(scene);
    this.mat = mk('fx'); this.dmat = mk('decal'); this.dmat.zOffset = -2; this.dmat.zOffsetUnits = -4; this.cap = maxParticles; this.maxDecals = maxDecals; this.quads = new QuadMesh(scene, 2600, this.mat, 'fx'); this.decals = new QuadMesh(scene, 260, this.dmat, 'decals'); this.quads.mesh.alphaIndex = 1000; this.decals.mesh.alphaIndex = 1; for (let i = 0; i < 1900; i++) { const p: P = { on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, age: 0, life: 1, s0: 1, s1: 1, rot: 0, vr: 0, r: 1, gr: 1, b: 1, a: 1, add: false, frame: 0, streak: 0, fade: 0, floor: -99, gy: -99, d: 0 }; this.parts.push(p); this.free.push(p); } this.decals.flush(0); this.quads.flush(0);
  }
  setBudget(particles: number, decals: number) { this.cap = particles; this.maxDecals = Math.min(260, decals); }
  clear() { for (const p of this.parts) if (p.on) { p.on = false; this.free.push(p); } this.order.length = 0; this.tracers = []; this.decN = this.slot = 0; this.decals.flush(0); }

  private gy = -99;
  emit(o: Partial<P>): void { if (this.order.length >= this.cap) return; const p = this.free.pop(); if (!p) return; Object.assign(p, { on: true, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, age: 0, life: 1, s0: 0.1, s1: 0.1, rot: Math.random() * 6.28, vr: 0, r: 1, gr: 1, b: 1, a: 1, add: false, frame: 0, streak: 0, fade: 0, floor: -99, gy: this.gy }, o); this.order.push(p); }
  /** One-frame primitives, for beams and markers that follow live state. */
  line(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: Rgb, a = 1, add = true) { this.imm.push(() => this.seg(ax, ay, az, bx, by, bz, w, c[0] * a, c[1] * a, c[2] * a, add ? 0 : a, FR.STREAK)); }
  sprite(x: number, y: number, z: number, s: number, frame: number, c: Rgb, a = 1, add = true, rot = 0) { this.imm.push(() => { const cr = Math.cos(rot) * s, sr = Math.sin(rot) * s; if (this.n < this.quads.cap) this.quads.quad(this.n++, frame, c[0] * a * 4, c[1] * a * 4, c[2] * a * 4, add ? 0 : a, x, y, z, this.rx * cr + this.ux * sr, this.ry * cr + this.uy * sr, this.rz * cr + this.uz * sr, this.ux * cr - this.rx * sr, this.uy * cr - this.ry * sr, this.uz * cr - this.rz * sr); }); }
  flat(x: number, y: number, z: number, s: number, yaw: number, frame: number, c: Rgb, a = 1, add = true, w = s) { this.imm.push(() => { const cy = Math.cos(yaw), sy = Math.sin(yaw); if (this.n < this.quads.cap) this.quads.quad(this.n++, frame, c[0] * a * 4, c[1] * a * 4, c[2] * a * 4, add ? 0 : a, x, y, z, cy * w, 0, -sy * w, sy * s, 0, cy * s); }); }
  private seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, r: number, g: number, b: number, a: number, frame: number) {
    if (this.n >= this.quads.cap) return; const e = this.cam.position, dx = bx - ax, dy = by - ay, dz = bz - az, vx = (ax + bx) / 2 - e.x, vy = (ay + by) / 2 - e.y, vz = (az + bz) / 2 - e.z; let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx; const l = Math.hypot(sx, sy, sz) || 1; sx *= w / l; sy *= w / l; sz *= w / l; this.quads.quad(this.n++, frame, r * 4, g * 4, b * 4, a, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, dx / 2, dy / 2, dz / 2, sx, sy, sz);
  }

  update(dt: number) {
    const e = this.cam.position, m = this.cam.getWorldMatrix().m; this.rx = m[0]!; this.ry = m[1]!; this.rz = m[2]!; this.ux = m[4]!; this.uy = m[5]!; this.uz = m[6]!; const fx = m[8]!, fy = m[9]!, fz = m[10]!; this.n = 0; let w = 0;
    for (const p of this.order) { p.age += dt; if (p.age >= p.life) { p.on = false; this.free.push(p); continue; } const k = Math.exp(-p.drag * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.floor) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.5; p.vz *= 0.5; } p.rot += p.vr * dt; p.d = (p.x - e.x) * fx + (p.y - e.y) * fy + (p.z - e.z) * fz; this.order[w++] = p; }
    this.order.length = w; this.order.sort((a, b) => b.d - a.d);
    for (const p of this.order) {
      const t = p.age / p.life; if (p.d < 0.05 || this.n >= this.quads.cap) continue; let a = p.a * (p.fade ? Math.min(1, t / p.fade) : 1) * (1 - t * t); if (!p.add && p.d < 1.6) a *= Math.max(0, (p.d - 0.2) / 1.4); const s = p.s0 + (p.s1 - p.s0) * (1 - (1 - t) * (1 - t)), r = p.r * a, g = p.gr * a, b = p.b * a;
      if (p.streak) { const q = p.streak; this.seg(p.x, p.y, p.z, p.x - p.vx * q, p.y - p.vy * q, p.z - p.vz * q, s, r, g, b, p.add ? 0 : a, FR.STREAK); } else { const i = this.n, cr = Math.cos(p.rot) * s, sr = Math.sin(p.rot) * s; this.quads.quad(this.n++, p.frame, r * 4, g * 4, b * 4, p.add ? 0 : a, p.x, p.y, p.z, this.rx * cr + this.ux * sr, this.ry * cr + this.uy * sr, this.rz * cr + this.uz * sr, this.ux * cr - this.rx * sr, this.uy * cr - this.ry * sr, this.uz * cr - this.rz * sr); this.quads.fade(i, p.gy, Math.max(0.05, s * 0.7)); }
    }
    for (let i = this.n; i < Math.min(this.quads.cap, this.n + 200); i++) this.quads.fade(i, -99, 1);
    let tn = 0; for (const t of this.tracers) { t.at += t.speed * dt; if (t.at > t.len + 7) continue; const h = Math.min(t.at, t.len), q = Math.max(0, t.at - 7); if (h > q) this.seg(t.x + t.dx * q, t.y + t.dy * q, t.z + t.dz * q, t.x + t.dx * h, t.y + t.dy * h, t.z + t.dz * h, 0.014 + 0.0007 * Math.hypot(t.x + t.dx * h - e.x, t.z + t.dz * h - e.z), t.r, t.g, t.b, 0, FR.STREAK); this.tracers[tn++] = t; } this.tracers.length = tn;
    for (const f of this.imm) f(); this.imm.length = 0; this.quads.flush(this.n); this.mat.setVector3('eye', e); this.dmat.setVector3('eye', e); if (this.decalDirty) { this.decals.flush(this.decN); this.decalDirty = false; }
  }

  decal(x: number, y: number, z: number, nx: number, ny: number, nz: number, s: number, frame: number, c: Rgb, a = 0.95) {
    let tx = Math.abs(ny) > 0.9 ? 1 : nz, ty = 0, tz = Math.abs(ny) > 0.9 ? 0 : -nx; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; tz /= l; const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx, r = Math.random() * 6.28, cr = Math.cos(r) * s, sr = Math.sin(r) * s, i = this.slot; this.slot = (this.slot + 1) % this.maxDecals; this.decN = Math.min(this.maxDecals, Math.max(this.decN, i + 1));
    this.decals.quad(i, frame, c[0] * a * 4 * this.light[0], c[1] * a * 4 * this.light[1], c[2] * a * 4 * this.light[2], a, x + nx * 0.006, y + ny * 0.006, z + nz * 0.006, tx * cr + bx * sr, ty * cr + by * sr, tz * cr + bz * sr, bx * cr - tx * sr, by * cr - ty * sr, bz * cr - tz * sr); this.decalDirty = true;
  }

  // ── Recipes ──
  tracer(x: number, y: number, z: number, tx: number, ty: number, tz: number, c: Rgb = [1.5, 1.05, 0.55]) { const dx = tx - x, dy = ty - y, dz = tz - z, l = Math.hypot(dx, dy, dz); if (l < 3) return; this.tracers.push({ x, y, z, dx: dx / l, dy: dy / l, dz: dz / l, len: l, at: 0.5, speed: 260, r: c[0], g: c[1], b: c[2] }); }
  muzzle(x: number, y: number, z: number, dx: number, dy: number, dz: number, size: number, sup: boolean) {
    const L = this.light; if (!sup) { const k = this.reduced ? 0.45 : 1; this.emit({ x, y, z, life: 0.045, s0: 0.16 * size, s1: 0.22 * size, frame: FR.STAR, add: true, r: 3.2 * k, gr: 1.9 * k, b: 0.8 * k }); this.emit({ x: x + dx * 0.08, y: y + dy * 0.08, z: z + dz * 0.08, life: 0.05, s0: 0.1 * size, s1: 0.16 * size, frame: FR.GLOW, add: true, r: 4 * k, gr: 2.8 * k, b: 1.5 * k }); this.emit({ x, y, z, life: 0.07, s0: 0.5 * size, s1: 0.6 * size, frame: FR.GLOW, add: true, r: 0.5 * k, gr: 0.27 * k, b: 0.1 * k }); }
    for (let i = 0; i < (sup ? 1 : 2); i++) this.emit({ x: x + dx * 0.1, y, z: z + dz * 0.1, vx: dx * (1.5 + i) + (Math.random() - 0.5) * 0.4, vy: dy * 1.5 + 0.35, vz: dz * (1.5 + i) + (Math.random() - 0.5) * 0.4, drag: 4, life: 0.5 + Math.random() * 0.3, s0: 0.03, s1: 0.22 * size, frame: FR.PUFF + i, r: L[0] * 0.6, gr: L[1] * 0.6, b: L[2] * 0.6, a: 0.16, vr: 1 });
  }
  casing(x: number, y: number, z: number, vx: number, vy: number, vz: number, shell: boolean, floor: number) { this.emit({ x, y, z, vx, vy, vz, g: 11, life: 0.75, s0: shell ? 0.009 : 0.0055, s1: shell ? 0.009 : 0.0055, streak: 0.012, r: shell ? 0.8 : 0.85, gr: shell ? 0.25 : 0.62, b: shell ? 0.08 : 0.25, a: 1, floor: floor + 0.02 }); }
  impact(x: number, y: number, z: number, nx: number, ny: number, nz: number, surf: Surface, scale = 1) {
    const s = SURF[surf], L = this.light, R = () => Math.random() - 0.5; this.decal(x, y, z, nx, ny, nz, (s.frame === FR.CRACK ? 0.16 : s.frame === FR.HOLE ? 0.075 : 0.055) * scale, s.frame, s.frame === FR.HOLE ? [s.dust[0] * 0.55, s.dust[1] * 0.55, s.dust[2] * 0.55] : [0.3, 0.3, 0.31]);
    for (let i = 0; i < 3; i++) this.emit({ x: x + nx * 0.04, y: y + ny * 0.04, z: z + nz * 0.04, vx: nx * (1 + i * 0.9) + R(), vy: ny * (1 + i * 0.9) + R() + 0.35, vz: nz * (1 + i * 0.9) + R(), drag: 4.5, life: 0.45 + Math.random() * 0.45, s0: 0.05, s1: (0.24 + i * 0.09) * scale, frame: FR.PUFF + (i & 1), r: s.dust[0] * L[0] * 1.2, gr: s.dust[1] * L[1] * 1.2, b: s.dust[2] * L[2] * 1.2, a: 0.42, vr: R() * 3 });
    for (let i = 0; i < 4; i++) this.emit({ x, y, z, vx: nx * 2.4 + R() * 3.4, vy: ny * 2.4 + 1.2 + R() * 3, vz: nz * 2.4 + R() * 3.4, g: 11, life: 0.4 + Math.random() * 0.35, s0: 0.013 * scale, s1: 0.008, frame: FR.CHUNK, r: s.chunk[0] * L[0], gr: s.chunk[1] * L[1], b: s.chunk[2] * L[2], a: 1, vr: 9 });
    for (let i = 0; i < s.sparks; i++) this.emit({ x, y, z, vx: nx * 4 + R() * 8, vy: ny * 4 + R() * 8 + 1, vz: nz * 4 + R() * 8, g: 12, drag: 1.5, life: 0.14 + Math.random() * 0.24, s0: 0.007, s1: 0.003, streak: 0.018, add: true, r: 5, gr: 2.8, b: 0.9 }); if (s.sparks) this.emit({ x: x + nx * 0.03, y: y + ny * 0.03, z: z + nz * 0.03, life: 0.05, s0: 0.12, s1: 0.18, frame: FR.STAR, add: true, r: 2, gr: 1.4, b: 0.7 });
  }
  /** Armour strike on a player: sparks and dust, no gore. */
  bodyHit(x: number, y: number, z: number, c: Rgb, big: boolean) { const R = () => Math.random() - 0.5, L = this.light; for (let i = 0; i < (big ? 9 : 5); i++) this.emit({ x, y, z, vx: R() * 5, vy: R() * 5 + 0.7, vz: R() * 5, g: 9, drag: 2, life: 0.16 + Math.random() * 0.2, s0: 0.008, s1: 0.003, streak: 0.02, add: true, r: c[0] * 3 + 0.8, gr: c[1] * 3 + 0.5, b: c[2] * 3 + 0.3 }); for (let i = 0; i < 2; i++) this.emit({ x, y, z, vx: R(), vy: R() + 0.4, vz: R(), drag: 3, life: 0.4, s0: 0.06, s1: big ? 0.3 : 0.2, frame: FR.PUFF + i, r: 0.4 * L[0], gr: 0.38 * L[1], b: 0.36 * L[2], a: 0.4 }); }
  explosion(x: number, y: number, z: number, radius: number, ground: boolean, floor = -99) {
    this.gy = floor;
    const L = this.light, R = () => Math.random() - 0.5, k = radius / 6.5, f = this.reduced ? 0.35 : 1; this.emit({ x, y: y + 0.4, z, life: 0.09, s0: 2.6 * k, s1: 4.2 * k, frame: FR.GLOW, add: true, r: 9 * f, gr: 6 * f, b: 3 * f }); this.emit({ x, y: y + 0.3, z, life: 0.11, s0: 1.2 * k, s1: 2.6 * k, frame: FR.STAR, add: true, r: 7 * f, gr: 4 * f, b: 1.6 * f }); this.emit({ x, y: y + 0.25, z, life: 0.32, s0: 0.6 * k, s1: 5.2 * k, frame: FR.RING, add: true, r: 0.8, gr: 0.7, b: 0.55, rot: 0 });
    for (let i = 0; i < 13; i++) { const a = Math.random() * 6.28, u = Math.random(); this.emit({ x: x + Math.cos(a) * 0.3 * k, y: y + 0.3 + u * 0.5, z: z + Math.sin(a) * 0.3 * k, vx: Math.cos(a) * 5 * k * (1 - u * 0.5), vy: 1.5 + u * 5 * k, vz: Math.sin(a) * 5 * k * (1 - u * 0.5), drag: 4.6, life: 0.32 + Math.random() * 0.22, s0: 0.5 * k, s1: 1.25 * k, frame: FR.PUFF + (i & 1), add: true, r: 3.4 * f, gr: 1.25 * f, b: 0.3 * f, vr: R() * 4 }); }
    for (let i = 0; i < 22; i++) { const a = Math.random() * 6.28, u = Math.random(), sh = 0.13 + Math.random() * 0.16; this.emit({ x: x + Math.cos(a) * 0.5 * k, y: y + 0.35, z: z + Math.sin(a) * 0.5 * k, vx: Math.cos(a) * (3 + u * 5) * k, vy: 1 + (1 - u) * 6 * k, vz: Math.sin(a) * (3 + u * 5) * k, drag: 3.1, g: -0.35, life: 1.4 + Math.random() * 1.5, s0: 0.5 * k, s1: (1.4 + Math.random()) * k, frame: FR.PUFF + (i & 1), r: sh * L[0] * 1.6, gr: sh * L[1] * 1.5, b: sh * L[2] * 1.42, a: 0.72, fade: 0.05, vr: R() * 1.4 }); }
    for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, sp = 7 + Math.random() * 13; this.emit({ x, y: y + 0.2, z, vx: Math.cos(a) * sp, vy: 2 + Math.random() * 10, vz: Math.sin(a) * sp, g: 14, drag: 0.8, life: 0.35 + Math.random() * 0.6, s0: 0.02, s1: 0.006, streak: 0.028, add: true, r: 6, gr: 2.9, b: 0.8 }); } for (let i = 0; i < 12; i++) this.emit({ x, y: y + 0.2, z, vx: R() * 13, vy: 4 + Math.random() * 7, vz: R() * 13, g: 14, life: 0.8 + Math.random() * 0.5, s0: 0.04, s1: 0.03, frame: FR.CHUNK, r: 0.13, gr: 0.12, b: 0.11, vr: 9 }); if (ground) this.decal(x, y + 0.01, z, 0, 1, 0, 1.7 * k, FR.SCORCH, [0.05, 0.047, 0.044], 0.9);
    this.gy = -99;
  }
  flashPop(x: number, y: number, z: number) { const f = this.reduced ? 0.25 : 1; this.emit({ x, y, z, life: 0.16, s0: 2.5, s1: 5, frame: FR.GLOW, add: true, r: 14 * f, gr: 15 * f, b: 17 * f }); this.emit({ x, y, z, life: 0.22, s0: 1.6, s1: 3, frame: FR.STAR2, add: true, r: 9 * f, gr: 10 * f, b: 12 * f, rot: 0 }); for (let i = 0; i < 20; i++) this.emit({ x, y, z, vx: (Math.random() - 0.5) * 18, vy: (Math.random() - 0.3) * 13, vz: (Math.random() - 0.5) * 18, g: 9, drag: 2, life: 0.3 + Math.random() * 0.4, s0: 0.015, s1: 0.004, streak: 0.024, add: true, r: 4, gr: 4.6, b: 5.4 }); for (let i = 0; i < 7; i++) this.emit({ x, y, z, vx: (Math.random() - 0.5) * 3, vy: Math.random() * 1.5, vz: (Math.random() - 0.5) * 3, drag: 2, life: 1.2, s0: 0.3, s1: 1.1, frame: FR.PUFF, r: 0.6, gr: 0.64, b: 0.7, a: 0.3 }); }
  shards(x: number, y: number, z: number, hx: number, hy: number, hz: number, floor: number) { for (let i = 0; i < 46; i++) { const a = Math.random() * 2 - 1, b = Math.random() * 2 - 1, sz = 0.02 + Math.random() * 0.05; this.emit({ x: x + hx * a, y: y + hy * b, z: z + hz * a, vx: (Math.random() - 0.5) * 3, vy: Math.random() * 1.6, vz: (Math.random() - 0.5) * 3, g: 10, life: 0.9 + Math.random() * 0.7, s0: sz, s1: sz, frame: FR.CHUNK, r: 0.5, gr: 0.66, b: 0.7, a: 0.7, vr: (Math.random() - 0.5) * 12, floor: floor + 0.02 }); } }
  step(x: number, y: number, z: number, wet: boolean) { const L = this.light; for (let i = 0; i < 2; i++) this.emit({ x, y: y + 0.04, z, vx: (Math.random() - 0.5) * 0.9, vy: 0.35, vz: (Math.random() - 0.5) * 0.9, drag: 3, life: 0.45, s0: 0.05, s1: 0.2, frame: FR.PUFF, r: (wet ? 0.6 : 0.4) * L[0], gr: (wet ? 0.65 : 0.37) * L[1], b: (wet ? 0.7 : 0.33) * L[2], a: 0.14 }); }

  /** Opaque smoke volume whose silhouette matches the sightline radius the server uses. */
  smoke(id: number, x: number, y: number, z: number, radius: number, density: number, time: number, visible: (d: number) => boolean) {
    const L = this.light; const N = this.cap < 800 ? 26 : 44; const list: [number, number, number, number, number, number][] = []; for (let i = 0; i < N; i++) { const u = hash01(id, i, 1), th = hash01(id, i, 2) * 6.283 + time * 0.05 * (hash01(id, i, 3) - 0.5), ph = Math.acos(1 - 1.25 * u), r = radius * (0.32 + 0.56 * Math.cbrt(hash01(id, i, 4))), px = x + Math.sin(ph) * Math.cos(th) * r, py = y + Math.max(0.2, Math.cos(ph) * r * 0.72) + 0.25, pz = z + Math.sin(ph) * Math.sin(th) * r, e = this.cam.position; list.push([px, py, pz, (px - e.x) ** 2 + (py - e.y) ** 2 + (pz - e.z) ** 2, i, r]); }
    list.sort((a, b) => b[3] - a[3]); for (const [px, py, pz, d2, i] of list) { if (!visible(d2)) continue; const near = Math.min(1, Math.sqrt(d2) / 1.3), sh = 0.82 + 0.4 * clamp((py - y) / radius, 0, 1) + 0.08 * hash01(id, i, 6); this.sprite(px, py, pz, radius * (0.4 + 0.16 * hash01(id, i, 5)), FR.PUFF + (i & 1), [sh * L[0], sh * L[1], sh * L[2]], density * near, false, hash01(id, i, 7) * 6.28 + time * 0.1 * (hash01(id, i, 8) - 0.5)); }
  }
  setLight(t: Float32Array, dt: number) { const g = (c: number) => clamp((t[c]! + t[3 + c]! + t[6 + c]! * 2 + t[12 + c]! + t[15 + c]!) / 6 + 0.12, 0.12, 1.5); this.light = [damp(this.light[0], g(0), 5, dt), damp(this.light[1], g(1), 5, dt), damp(this.light[2], g(2), 5, dt)]; }
}
