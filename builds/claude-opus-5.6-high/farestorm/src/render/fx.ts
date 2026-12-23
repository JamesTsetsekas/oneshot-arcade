/** Pooled billboards, skid ribbons and beams. One draw call each. */
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Effect } from "@babylonjs/core/Materials/effect";
import { Constants } from "@babylonjs/core/Engines/constants";
import type { Node } from "@babylonjs/core/node";
import type { Scene } from "@babylonjs/core/scene";
import type { V3 } from "../core/math";

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; s0: number; s1: number; r: number; g: number; b: number; a: number; grav: number; drag: number; hard: number; rot: number; spin: number }
export interface Emit { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; life: number; s0: number; s1: number; col: readonly [number, number, number]; a?: number; grav?: number; drag?: number; hard?: boolean; spin?: number }

function fxMaterial(scene: Scene, name: string, additive: boolean, frag: string): ShaderMaterial {
  Effect.ShadersStore.fsFxVertexShader = `precision highp float;attribute vec3 position;attribute vec2 uv;attribute vec4 color;uniform mat4 worldViewProjection;varying vec2 u;varying vec4 c;varying float dep;void main(){u=uv;c=color;gl_Position=worldViewProjection*vec4(position,1.);dep=gl_Position.w;}`;
  Effect.ShadersStore[`${name}FragmentShader`] = `precision highp float;varying vec2 u;varying vec4 c;varying float dep;uniform float time;void main(){${frag}}`;
  const m = new ShaderMaterial(name, scene, { vertex: "fsFx", fragment: name }, { attributes: ["position", "uv", "color"], uniforms: ["worldViewProjection", "time"], needAlphaBlending: true });
  m.backFaceCulling = false; m.disableDepthWrite = true; m.alphaMode = additive ? Constants.ALPHA_ADD : Constants.ALPHA_COMBINE; m.setFloat("time", 0); return m;
}
const dynamicQuads = (scene: Scene, name: string, n: number): Mesh => {
  const m = new Mesh(name, scene), v = new VertexData(), i = new Uint32Array(n * 6); for (let k = 0; k < n; k++) i.set([k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3], k * 6);
  v.positions = new Float32Array(n * 12); v.uvs = new Float32Array(n * 8); v.colors = new Float32Array(n * 16); v.indices = i; v.applyToMesh(m, true); m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.hasVertexAlpha = true; m.doNotSyncBoundingInfo = true; return m;
};

export class Particles {
  readonly mesh: Mesh; private live: P[] = []; private pos: Float32Array; private uv: Float32Array; private col: Float32Array; private drawn = 0; limit: number;
  constructor(scene: Scene, readonly cap = 900) { this.limit = cap; this.mesh = dynamicQuads(scene, "particles", cap); this.mesh.material = fxMaterial(scene, "fsPuff", false, `float h=step(2.,u.x);vec2 q=u-vec2(h*2.,0.);float d=length(q*2.-1.);float a=mix(smoothstep(1.,.15,d),1.,h);if(a*c.a<.004)discard;gl_FragColor=vec4(c.rgb,c.a*a);`); this.pos = new Float32Array(cap * 12); this.uv = new Float32Array(cap * 8); this.col = new Float32Array(cap * 16); this.mesh.renderingGroupId = 0; }
  emit(e: Emit): void { if (this.live.length >= this.limit) this.live.shift(); this.live.push({ x: e.x, y: e.y, z: e.z, vx: e.vx ?? 0, vy: e.vy ?? 0, vz: e.vz ?? 0, life: 0, max: e.life, s0: e.s0, s1: e.s1, r: e.col[0], g: e.col[1], b: e.col[2], a: e.a ?? 1, grav: e.grav ?? 0, drag: e.drag ?? 0, hard: e.hard ? 2 : 0, rot: Math.random() * 6, spin: e.spin ?? 0 }); }
  update(dt: number, right: V3, up: V3): void {
    let n = 0; const { pos, uv, col } = this, keep: P[] = [];
    for (const p of this.live) {
      p.life += dt; if (p.life >= p.max) continue; keep.push(p); const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k - p.grav * dt; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.spin * dt;
      const t = p.life / p.max, s = p.s0 + (p.s1 - p.s0) * Math.sqrt(t), a = p.a * (p.hard ? (t > 0.8 ? (1 - t) * 5 : 1) : (1 - t) * Math.min(1, t * 12)), c = Math.cos(p.rot) * s, q = Math.sin(p.rot) * s, o = n * 12, w = n * 16, f = p.hard ? Math.cos(p.rot * 1.7) : 1;
      for (let j = 0; j < 4; j++) { const sx = j === 0 || j === 3 ? -1 : 1, sy = (j < 2 ? -1 : 1) * f, X = sx * c - sy * q, Y = sx * q + sy * c; pos[o + j * 3] = p.x + right.x * X + up.x * Y; pos[o + j * 3 + 1] = p.y + right.y * X + up.y * Y; pos[o + j * 3 + 2] = p.z + right.z * X + up.z * Y; uv[n * 8 + j * 2] = (sx + 1) / 2 + p.hard; uv[n * 8 + j * 2 + 1] = j < 2 ? 0 : 1; col[w + j * 4] = p.r; col[w + j * 4 + 1] = p.g; col[w + j * 4 + 2] = p.b; col[w + j * 4 + 3] = a; }
      n++;
    }
    for (let k = n * 12; k < this.drawn * 12; k++) pos[k] = 0; const was = this.drawn; this.drawn = n; this.live = keep; if (n || was) { this.mesh.updateVerticesData(VertexBuffer.PositionKind, pos); this.mesh.updateVerticesData(VertexBuffer.UVKind, uv); this.mesh.updateVerticesData(VertexBuffer.ColorKind, col); }
    this.mesh.setEnabled(n > 0);
  }
}

export class Skids {
  readonly mesh: Mesh; private k = 0; private last: (({ l: V3; r: V3 }) | null)[] = [null, null]; private pos: Float32Array; private col: Float32Array; private dirty = false;
  constructor(scene: Scene, private n = 700) { this.mesh = dynamicQuads(scene, "skids", n); const m = fxMaterial(scene, "fsSkid", false, "gl_FragColor=c;"); m.zOffset = -3; m.zOffsetUnits = -6; this.mesh.material = m; this.pos = new Float32Array(n * 12); this.col = new Float32Array(n * 16); }
  lift(w: number): void { this.last[w] = null; }
  add(w: number, p: V3, rx: number, rz: number, a: number): void {
    const h = 0.13, l = { x: p.x - rx * h, y: p.y + 0.035, z: p.z - rz * h }, r = { x: p.x + rx * h, y: p.y + 0.035, z: p.z + rz * h }, q = this.last[w]; if (q && Math.hypot(q.l.x - l.x, q.l.z - l.z) < 0.35) return;
    if (q && Math.hypot(q.l.x - l.x, q.l.z - l.z) < 3) { const o = this.k * 12, c = this.k * 16; [q.l, q.r, r, l].forEach((v, j) => { this.pos[o + j * 3] = v.x; this.pos[o + j * 3 + 1] = v.y; this.pos[o + j * 3 + 2] = v.z; this.col.set([0.03, 0.025, 0.05, a], c + j * 4); }); this.k = (this.k + 1) % this.n; this.dirty = true; } this.last[w] = { l, r };
  }
  flush(): void { if (!this.dirty) return; this.dirty = false; this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.pos); this.mesh.updateVerticesData(VertexBuffer.ColorKind, this.col); }
}
/** Soft vertical light column used by pickup and arrival rings. */
export function beamMesh(scene: Scene, name: string, r: number, h: number, col: readonly [number, number, number], mat: ShaderMaterial): Mesh {
  const m = new Mesh(name, scene), v = new VertexData(), n = 28, p: number[] = [], u: number[] = [], c: number[] = [], i: number[] = []; for (let k = 0; k <= n; k++) { const a = (k / n) * 6.2832; for (const y of [0, 1]) { p.push(Math.sin(a) * r, y * h, Math.cos(a) * r); u.push(k / n, y); c.push(...col, 1); } if (k < n) i.push(k * 2, k * 2 + 1, k * 2 + 3, k * 2, k * 2 + 3, k * 2 + 2); } v.positions = p; v.uvs = u; v.colors = c; v.indices = i; v.applyToMesh(m); m.material = mat; m.isPickable = false; m.hasVertexAlpha = true; return m;
}
export const beamMaterial = (scene: Scene): ShaderMaterial => fxMaterial(scene, "fsBeam", true, `float y=u.y;float s=.75+.25*sin(y*30.-time*5.);gl_FragColor=vec4(c.rgb*1.2,(pow(1.-y,2.2)*.55*s+smoothstep(.05,.0,y)*.7)*smoothstep(8.,30.,dep));`);
/** Camera-space streaks at speed. Lives in the WebGL scene: a full-screen 2D canvas cost several milliseconds to composite. */
export class SpeedLines {
  readonly mesh: Mesh; private l: { a: number; r: number; w: number; v: number }[] = []; private pos: Float32Array; private col: Float32Array;
  constructor(scene: Scene, camera: Node, n = 44) { this.mesh = dynamicQuads(scene, "speed", n); this.mesh.material = fxMaterial(scene, "fsSpeed", true, "float e=1.-abs(u.x*2.-1.);gl_FragColor=vec4(c.rgb,c.a*e);"); this.mesh.parent = camera; this.pos = new Float32Array(n * 12); this.col = new Float32Array(n * 16); const uv = new Float32Array(n * 8); for (let k = 0; k < n; k++) { uv.set([0, 0, 1, 0, 1, 1, 0, 1], k * 8); this.l.push({ a: Math.random() * 6.28, r: Math.random(), w: 0.05 + Math.random() * 0.12, v: 0.8 + Math.random() }); } this.mesh.updateVerticesData(VertexBuffer.UVKind, uv); }
  update(k: number, boost: boolean, fov: number, aspect: number, dt: number): void {
    this.mesh.setEnabled(k > 0.02); if (k <= 0.02) return; const z = 1.2, H = Math.tan(fov / 2) * z, W = H * aspect, C = boost ? [0.5, 0.95, 1] : [1, 0.95, 0.85];
    this.l.forEach((q, i) => { q.r += dt * q.v * (1.2 + k * 2); if (q.r > 1.4) { q.r = 0.66 + Math.random() * 0.2; q.a = Math.random() * 6.28; } const c = Math.cos(q.a), s = Math.sin(q.a), r1 = q.r + q.w * (0.8 + k), t = 0.0014 * (0.6 + q.r) * H * 2; [[q.r, -t], [q.r, t], [r1, t], [r1, -t]].forEach(([r, o], j) => { this.pos.set([c * r * W - s * o, s * r * H + c * o, z], (i * 4 + j) * 3); this.col.set([C[0], C[1], C[2], k * (j < 2 ? 0.05 : 0.6)], (i * 4 + j) * 4); }); });
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.pos); this.mesh.updateVerticesData(VertexBuffer.ColorKind, this.col);
  }
}
