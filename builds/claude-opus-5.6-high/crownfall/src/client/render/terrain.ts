import * as THREE from 'three';
import { BRUSHES, CAMPS, CARVE, FOUNTAINS, LANE_HALF, MAP_HALF_X, MAP_HALF_Z, OBJECTIVES, STRUCTURES, distToCapsule } from '../../content/map';
import type { Nav } from '../../sim/nav';
import { Rng } from '../../sim/rng';
import { GB } from './geo';
import { NOISE_GLSL, U, patch } from './shared';

function hash(x: number, z: number) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x: number, z: number) { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); return (hash(ix, iz) * (1 - u) + hash(ix + 1, iz) * u) * (1 - v) + (hash(ix, iz + 1) * (1 - u) + hash(ix + 1, iz + 1) * u) * v; }
/** Positive on the island, negative over the void. */
export function landAt(sdf: number, x: number, z: number): number { return Math.max(sdf + 5.4 + (noise(x * 0.16, z * 0.16) - 0.4) * 5, 6 * (1 - Math.hypot(x / 47, (z + 1) / 26))); }
export function cliffTop(x: number, z: number): number { return 1.15 + noise(x * 0.22 + 9, z * 0.22) * 1.0; }
const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function groundHeight(nav: Nav, x: number, z: number): number {
  const s = nav.clearance(x, z); if (s > 0.05) return 0;
  const land = landAt(s, x, z), up = cliffTop(x, z) * smooth(0.05, -0.75, s);
  if (land > 0) return up * smooth(0, 1.2, land) + (1 - smooth(0, 1.2, land)) * 0.2;
  return 0.2 - Math.pow(Math.min(6, -land), 1.15) * 3.1;
}

export function buildTerrain(nav: Nav, size: number): { mesh: THREE.Mesh; bake: TerrainBake } {
  const step = 0.5, X = MAP_HALF_X + 6, Z = MAP_HALF_Z + 4, nx = Math.round((X * 2) / step), nz = Math.round((Z * 2) / step);
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    let x = i * step - X, z = j * step - Z; const s = nav.clearance(x, z);
    // Nudge vertices onto the cliff line so walls read cleanly instead of stair-stepping.
    if (Math.abs(s) < 0.36) { const [gx, gz] = nav.gradient(x, z); x -= gx * s * 0.85; z -= gz * s * 0.85; }
    const o = (j * (nx + 1) + i) * 3; pos[o] = x + (s < -0.5 ? (hash(i, j) - 0.5) * 0.24 : 0); pos[o + 1] = groundHeight(nav, x, z) + (s < -0.8 ? (hash(j, i) - 0.5) * 0.3 : 0); pos[o + 2] = z + (s < -0.5 ? (hash(i + 7, j) - 0.5) * 0.24 : 0);
  }
  const idx: number[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; const y = Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1], pos[d * 3 + 1]); if (y < -17) continue; if ((i + j) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0 });
  const [splat, sdfTex] = bakeSplat(nav);
  const bake = makeBake(splat, sdfTex, size); patchTerrain(m, splat, sdfTex, bake);
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.castShadow = false; return { mesh, bake };
}

/** R lane, G base, B river, A brush/pit. Second texture: clearance and distance to base centre. */
function bakeSplat(nav: Nav): [THREE.DataTexture, THREE.DataTexture] {
  const W = 600, H = 460, a = new Uint8Array(W * H * 4), b = new Uint8Array(W * H * 4); const caps = (k: string) => CARVE.filter((c) => c.kind === k); const L = caps('lane'), B = caps('base'), R = caps('river'), P = caps('pit');
  const cov = (cs: typeof CARVE, x: number, z: number, soft: number) => { let v = 0; for (const c of cs) { const d = c.r - distToCapsule(c, x, z); if (d > -soft) v = Math.max(v, smooth(-soft * 0.4, soft, d)); } return v; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = ((i + 0.5) / W) * MAP_HALF_X * 2 - MAP_HALF_X, z = ((j + 0.5) / H) * MAP_HALF_Z * 2 - MAP_HALF_Z, o = (j * W + i) * 4;
    a[o] = cov(L, x, z, 1.7) * 255; a[o + 1] = cov(B, x, z, 1.2) * 255; a[o + 2] = Math.max(cov(R, x, z, 1.3) * (1 - 0.55 * cov(L, x, z, 2.2)), 0) * 255; let br = 0; for (const q of BRUSHES) br = Math.max(br, 1 - smooth(q.r - 0.7, q.r + 0.4, Math.hypot(x - q.x, z - q.z))); a[o + 3] = br * 255;
    b[o] = Math.max(0, Math.min(255, 128 + nav.clearance(x, z) * 25)); b[o + 1] = cov(P, x, z, 1) * 255; b[o + 2] = nav.isOpen(x, z) ? 255 : 0; b[o + 3] = 255;
  }
  return [a, b].map((d) => { const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }) as [THREE.DataTexture, THREE.DataTexture];
}
export const terrainDebug = { value: 0 };

const PAVE = `vec2 pave(vec2 p){ vec2 n = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0, id = 0.0; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g = vec2(i,j); vec2 o = h22(n+g)*0.62+0.19; float d = max(abs(g.x+o.x-f.x), abs(g.y+o.y-f.y))*0.75 + length(g+o-f)*0.25; if(d<d1){ d2=d1; d1=d; id=h21(n+g+3.7);} else if(d<d2) d2=d; } return vec2(d2-d1, id); }`;
/** Everything about the ground that never moves, painted once into two textures. Colours are stored as square roots for precision. */
const PAINT = `precision highp float; varying vec2 vP; uniform sampler2D uSplat, uSdf; uniform vec2 uHalf; uniform float uWhich; ${NOISE_GLSL} ${PAVE}
  void main(){ vec2 p = vP; vec2 uv = (p + uHalf) / (uHalf * 2.0); vec4 sp = texture2D(uSplat, uv); vec4 sd = texture2D(uSdf, uv); float clr = (sd.r * 255.0 - 128.0) / 25.0;
    float n1 = fbm(p * 0.35), n2 = fbm(p * 1.7 + 4.0), n3 = vn(p * 7.0); float gRough = 0.9;
    if (uWhich > 0.5) { vec3 top = mix(vec3(0.07,0.22,0.15), vec3(0.21,0.38,0.17), n1*0.6+n2*0.5); top = mix(top, vec3(0.50,0.26,0.27), smoothstep(0.66,0.8,fbm(p*0.12+50.0))*0.45); top *= 0.85 + 0.3*n3; gl_FragColor = vec4(sqrt(top), n1); return; }
    vec3 moss = mix(vec3(0.055,0.17,0.125), vec3(0.16,0.33,0.15), smoothstep(0.25,0.75,n1)); moss = mix(moss, vec3(0.30,0.36,0.17), smoothstep(0.62,0.85,n2)*0.55); moss *= 0.82 + 0.36*n3;
    vec3 dirt = mix(vec3(0.27,0.22,0.16), vec3(0.36,0.30,0.21), n2); vec3 col = mix(moss, dirt, smoothstep(0.52,0.7, fbm(p*0.8+20.0)) * 0.55);
    vec2 pv = pave(p * 0.82 + vec2(n1*0.4)); float grout = smoothstep(0.02,0.10,pv.x); vec3 ivory = mix(vec3(0.47,0.40,0.31), vec3(0.64,0.57,0.45), pv.y); ivory *= 0.76 + 0.30*n2 + 0.12*n3; ivory = mix(vec3(0.20,0.19,0.14), ivory, grout); ivory = mix(ivory, moss*1.35, smoothstep(0.55,0.78,n1 + (1.0-sp.r)*0.5)*0.75);
    float laneM = smoothstep(0.22,0.62, sp.r + (n2-0.5)*0.35 - (1.0-grout)*0.1); col = mix(col, ivory, laneM);
    vec2 q = p - vec2(sign(p.x)*58.6, 0.0); float rr = length(q), an = atan(q.y, q.x); float rings = abs(fract(rr/3.2)-0.5)*3.2; float seg = floor(rr/3.2)*4.0+8.0; float rad = abs(fract(an/6.28318*seg + h21(vec2(floor(rr/3.2),1.0)))-0.5)/seg*6.28318*rr;
    float til = min(rings, rad); vec3 warm = p.x < 0.0 ? vec3(0.94,0.99,1.08) : vec3(1.08,0.97,0.92); vec3 tile = mix(vec3(0.38,0.36,0.34), vec3(0.54,0.50,0.44), h21(vec2(floor(rr/3.2), floor(an/6.28318*seg+0.5)))) * (0.78+0.36*n2) * (0.92+0.16*n3) * warm; float brass = 1.0 - smoothstep(0.05,0.10, rings); tile = mix(tile*0.45, tile, smoothstep(0.03,0.09,til)); tile = mix(tile, vec3(0.55,0.36,0.13), brass);
    float baseM = smoothstep(0.35,0.75, sp.g + (n2-0.5)*0.2); col = mix(col, tile, baseM); gRough = mix(gRough, 0.55, baseM);
    float pit = smoothstep(0.3,0.8,sd.g); vec3 pc = mix(vec3(0.10,0.07,0.15), vec3(0.24,0.17,0.30), n2); pc = mix(pc*0.5,pc,smoothstep(0.03,0.12,pave(p*0.7).x)); col = mix(col, pc, pit*0.95);
    col = mix(col, moss*0.62, sp.a*0.7); col *= mix(0.5, 1.0, smoothstep(-0.05,1.1,clr)); gl_FragColor = vec4(sqrt(col), gRough); }`;
export interface TerrainBake { flat: THREE.WebGLRenderTarget; top: THREE.WebGLRenderTarget; paint(r: THREE.WebGLRenderer): void }
function makeBake(splat: THREE.Texture, sdf: THREE.Texture, size: number): TerrainBake {
  const rt = (w: number) => { const t = new THREE.WebGLRenderTarget(w, Math.round((w * MAP_HALF_Z) / MAP_HALF_X), { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); t.texture.anisotropy = 4; return t; };
  const b: TerrainBake = { flat: rt(size), top: rt(size / 2), paint(r) {
    const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uSplat: { value: splat }, uSdf: { value: sdf }, uHalf: U.uHalf, uWhich: { value: 0 } }, vertexShader: 'varying vec2 vP; uniform vec2 uHalf; void main(){ vP = position.xy * uHalf; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: PAINT }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), sc = new THREE.Scene(), cam = new THREE.Camera(); q.frustumCulled = false; sc.add(q);
    for (const [i, t] of [b.flat, b.top].entries()) { m.uniforms.uWhich.value = i; r.setRenderTarget(t); r.render(sc, cam); } r.setRenderTarget(null); m.dispose(); q.geometry.dispose();
  } }; return b;
}

function patchTerrain(m: THREE.MeshStandardMaterial, splat: THREE.Texture, sdf: THREE.Texture, bake: TerrainBake) {
  patch(m, {}); const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r); s.uniforms.uSplat = { value: splat }; s.uniforms.uSdf = { value: sdf }; s.uniforms.uDebug = terrainDebug; s.uniforms.uFlat = { value: bake.flat.texture }; s.uniforms.uTop = { value: bake.top.texture };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWN;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvWN = objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWN; uniform sampler2D uSplat, uSdf, uFlat, uTop; uniform float uDebug; ${NOISE_GLSL}
      vec3 gEmit; float gRough;`)
      .replace('#include <map_fragment>', `
      { vec2 p = vWP.xz; vec2 uv = (p + uHalf) / (uHalf * 2.0); vec4 sp = texture2D(uSplat, uv); vec4 sd = texture2D(uSdf, uv); vec4 fl0 = texture2D(uFlat, uv), tp = texture2D(uTop, uv); float clr = (sd.r * 255.0 - 128.0) / 25.0; vec3 col = fl0.rgb * fl0.rgb; gRough = fl0.a; gEmit = vec3(0.0);
        vec3 tcol = p.x < 0.0 ? vec3(0.10,0.42,1.0) : vec3(1.0,0.20,0.12);
        if (sp.g > 0.05) { float rr = length(p - vec2(sign(p.x)*58.6, 0.0)), fr = length(p - vec2(sign(p.x)*67.0,0.0)); gEmit += tcol*(1.0 - smoothstep(0.03,0.16,abs(rr-9.6)))*0.9; gEmit += tcol * smoothstep(5.2,0.0,fr) * (0.12+0.06*sin(uTime*1.5 + fr*2.0)); gEmit += tcol*(1.0-smoothstep(0.04,0.16,abs(fr-5.0)))*0.9; }
        // Aether river: glassy, always moving toward the pit
        if (sp.b > 0.1) { float n1 = tp.a, rv = smoothstep(0.30,0.75, sp.b + (n1-0.5)*0.18); vec2 fl = vec2(p.x, p.y + sign(p.y+2.0)*uTime*1.1); float w1 = fbm(fl*0.9 + vec2(sin(uTime*0.2),0.0)), w2 = fbm(fl*1.9 - uTime*0.12); float ca = pow(max(0.0, 1.0-abs(w1-w2)*2.4), 6.0); vec3 riv = mix(vec3(0.03,0.13,0.21), vec3(0.07,0.32,0.38), w1); col = mix(col, riv, rv*0.92); gRough = mix(gRough, 0.22, rv); gEmit += rv*(vec3(0.10,0.55,0.62)*ca*0.50 + vec3(0.75,0.12,0.62)*pow(max(0.0,w2-0.35),2.0)*1.1); gEmit += rv*(1.0-smoothstep(0.55,0.95,sp.b))*vec3(0.12,0.42,0.45)*0.25; }
        if (sd.g > 0.2) { float pr = length(p-vec2(0.0,-2.0)); gEmit += smoothstep(0.3,0.8,sd.g)*(1.0-smoothstep(0.03,0.14,abs(fract(pr/2.1)-0.5)*2.1))*vec3(0.85,0.14,0.70)*(0.30+0.18*sin(uTime*1.3-pr*1.5)); }
        if (clr < 0.02) { float wall = smoothstep(0.0,-0.30,clr), steep = 1.0 - smoothstep(0.55,0.86,vWN.y), n2 = vn(p*1.7+4.0); vec3 rock = mix(vec3(0.30,0.27,0.28), vec3(0.58,0.52,0.44), smoothstep(0.2,0.9, fract(vWP.y*0.9 + tp.a*1.3))); rock *= 0.72+0.4*n2; vec3 cl = mix(tp.rgb*tp.rgb, rock, steep); float deep = smoothstep(0.0,-9.0,vWP.y); cl = mix(cl, vec3(0.10,0.10,0.24), deep); col = mix(col, cl, wall); gEmit *= 1.0-wall; gEmit += deep*vec3(0.05,0.03,0.14); gRough = mix(gRough,0.95,wall); }
        if (uDebug > 0.5) { col = mix(col, sd.b > 0.5 ? vec3(0.1,0.8,0.3) : vec3(0.8,0.1,0.1), 0.45); }
        diffuseColor.rgb = col; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gEmit;');
  };
  m.customProgramCacheKey = () => 'terrain';
}

/** Trees, rocks, coral, columns, lamps. Everything tall is rejected if it would hide walkable ground from the fixed camera. */
export function buildDecor(nav: Nav, density: number): THREE.Group {
  const grp = new THREE.Group(), rng = new Rng(77); const mat = (o = {}) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }), { extra: true, rim: 0.12, ...o });
  // Camera looks along (+x, -z); something of height h hides ground up to 0.78h behind it.
  const hides = (x: number, z: number, h: number) => { for (let d = 0.2; d < h * 0.78 + 0.3; d += 0.4) if (nav.clearance(x + d * 0.707, z - d * 0.707) > -0.1) return true; return false; };
  const put = (geo: THREE.BufferGeometry, list: { x: number; z: number; y?: number; s: number; r?: number; tilt?: number }[], m: THREE.Material, shadow = true) => { if (!list.length) return; const im = new THREE.InstancedMesh(geo, m, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); list.forEach((t, i) => { e.set(t.tilt ?? 0, t.r ?? rng.range(0, 6.28), 0); q.setFromEuler(e); M.compose(new THREE.Vector3(t.x, t.y ?? groundHeight(nav, t.x, t.z) - 0.1, t.z), q, new THREE.Vector3(t.s, t.s, t.s)); im.setMatrixAt(i, M); }); im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false; grp.add(im); };

  const treeA = new GB().cyl(0.1, 0.2, 1.3, 5, '#5b4a3c', { p: [0, 0.6, 0] }).ico(0.85, 0, '#2f7a55', { p: [0, 1.75, 0], s: [1, 0.8, 1] }).ico(0.62, 0, '#4a9a5c', { p: [0.3, 2.3, 0.15], s: [1, 0.8, 1] }).ico(0.45, 0, '#79b862', { p: [-0.12, 2.75, -0.1] }).build();
  const treeB = new GB().cyl(0.08, 0.16, 1, 5, '#4d4440', { p: [0, 0.5, 0] }).cone(0.95, 1.2, 7, '#1f6153', { p: [0, 1.35, 0] }).cone(0.72, 1.1, 7, '#2b7d61', { p: [0, 2.0, 0] }).cone(0.45, 1.0, 7, '#46a06f', { p: [0, 2.65, 0] }).build();
  const coral = new GB().cyl(0.09, 0.17, 1.2, 5, '#d8695f', { p: [0, 0.5, 0] }).cyl(0.05, 0.1, 0.9, 5, '#ec8677', { p: [0.28, 1.1, 0], r: [0, 0, -0.7] }).cyl(0.05, 0.1, 1.0, 5, '#ec8677', { p: [-0.25, 1.15, 0.1], r: [0.2, 0, 0.6] }).cyl(0.04, 0.08, 0.8, 5, '#f5a893', { p: [0.05, 1.45, -0.2], r: [-0.4, 0, 0] }).ico(0.13, 0, '#ffd2b8', { p: [0.58, 1.45, 0], e: 0.5 }).ico(0.13, 0, '#ffd2b8', { p: [-0.55, 1.55, 0.2], e: 0.5 }).ico(0.12, 0, '#ffd2b8', { p: [0.05, 1.85, -0.38], e: 0.5 }).build();
  const rock = new GB().ico(0.7, 0, '#8d8378', { s: [1, 0.7, 0.85], p: [0, 0.3, 0] }).ico(0.4, 0, '#a3988a', { s: [1, 0.8, 1], p: [0.55, 0.18, 0.3] }).build();
  const crystal = new GB().oct(0.42, '#d85ad0', { p: [0, 0.8, 0], s: [0.55, 1.9, 0.55], e: 0.75 }).oct(0.26, '#ff8ae6', { p: [0.3, 0.42, 0.1], s: [0.55, 1.7, 0.55], r: [0, 0, -0.45], e: 0.75 }).oct(0.22, '#a86cff', { p: [-0.26, 0.36, 0], s: [0.55, 1.6, 0.55], r: [0, 0, 0.5], e: 0.75 }).build();
  const column = new GB().cyl(0.62, 0.68, 0.3, 8, '#cfc3a8', { p: [0, 0.15, 0] }).cyl(0.42, 0.48, 2.2, 10, '#e6dcc3', { p: [0, 1.4, 0] }).torus(0.47, 0.06, '#b98a3e', { p: [0, 0.7, 0], r: [Math.PI / 2, 0, 0], m: 0.9 }).torus(0.45, 0.06, '#b98a3e', { p: [0, 2.1, 0], r: [Math.PI / 2, 0, 0], m: 0.9 }).taper(1.0, 0.35, 1.0, 1.15, '#d8ccb0', { p: [0, 2.65, 0] }).build();
  const broken = new GB().cyl(0.6, 0.66, 0.3, 8, '#cfc3a8', { p: [0, 0.15, 0] }).cyl(0.38, 0.46, 1.0, 10, '#e6dcc3', { p: [0, 0.75, 0] }).cone(0.38, 0.4, 5, '#d5cab0', { p: [0.05, 1.4, 0] }).cyl(0.36, 0.36, 1.3, 10, '#ddd2b8', { p: [1.1, 0.35, 0.3], r: [0, 0.4, Math.PI / 2] }).build();
  const spire = new GB().taper(1.6, 4.4, 1.2, 0.35, '#e4d9bf', { p: [0, 1.6, 0] }).taper(0.9, 2.6, 0.8, 0.12, '#f0e7d0', { p: [0, 5.0, 0] }).box(1.35, 0.18, 1.05, '#b98a3e', { p: [0, 2.6, 0], m: 0.9 }).oct(0.26, '#ff7be0', { p: [0, 6.6, 0], s: [0.8, 1.6, 0.8], e: 1.2 }).build();
  const gear = new GB().torus(1.2, 0.18, '#a97c36', { m: 0.95 }).cyl(0.3, 0.3, 0.3, 8, '#c79a4b', { r: [Math.PI / 2, 0, 0], m: 0.95 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; gear.box(1.1, 0.13, 0.12, '#a97c36', { p: [Math.cos(a) * 0.65, Math.sin(a) * 0.65, 0], r: [0, 0, a], m: 0.95 }); } for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; gear.box(0.24, 0.28, 0.24, '#8f672a', { p: [Math.cos(a) * 1.42, Math.sin(a) * 1.42, 0], r: [0, 0, a], m: 0.95 }); }
  const lamp = (c: string) => new GB().cyl(0.05, 0.09, 1.5, 6, '#7d5c2c', { p: [0, 0.75, 0], m: 0.9 }).torus(0.2, 0.035, '#b98a3e', { p: [0, 1.72, 0], m: 0.9 }).oct(0.14, c, { p: [0, 1.72, 0], e: 1.6 }).build();

  const A: { x: number; z: number; s: number }[] = [], B: typeof A = [], C: typeof A = [], R: typeof A = [], X: typeof A = [], S: { x: number; z: number; s: number; r: number }[] = [], K: typeof A = [], Br: typeof A = [], G: { x: number; z: number; s: number; r: number; y: number }[] = [];
  const near = (l: { x: number; z: number }[], x: number, z: number, d: number) => l.some((q) => Math.abs(q.x - x) < d && Math.abs(q.z - z) < d);
  for (let i = 0; i < 5200 * density; i++) {
    const x = rng.range(-72, 72), z = rng.range(-55, 55), s = nav.clearance(x, z); if (s > -0.55) continue; const land = landAt(s, x, z); if (land < 0.8) continue; const pick = rng.next(), coralZone = noise(x * 0.09 + 50, z * 0.09) > 0.6, big = rng.range(0.85, 1.25);
    if (pick < 0.52) { const s2 = big; if (hides(x, z, 1.5 + 2.9 * s2)) { if (s < -0.7 && pick < 0.12 && !near(R, x, z, 1.4)) R.push({ x, z, s: rng.range(0.4, 0.85) }); continue; } if (near(A, x, z, 1.35) || near(B, x, z, 1.35) || near(C, x, z, 1.4)) continue; if (coralZone) C.push({ x, z, s: s2 * 1.25 }); else (noise(x * 0.13, z * 0.13 + 20) > 0.5 ? A : B).push({ x, z, s: s2 }); }
    else if (pick < 0.6) { if (!near(X, x, z, 6) && !hides(x, z, 1.8)) X.push({ x, z, s: rng.range(0.7, 1.2) }); }
    else if (pick < 0.64) { if (land < 3 && land > 1.3 && !near(S, x, z, 6.5) && !hides(x, z, 7)) S.push({ x, z, s: rng.range(0.65, 1.15), r: Math.atan2(-z, x) }); }
    else if (pick < 0.68) { if (!near(K, x, z, 9) && !hides(x, z, 3.6)) K.push({ x, z, s: rng.range(0.8, 1.05) }); }
    else if (pick < 0.71) { if (!near(Br, x, z, 9) && !hides(x, z, 2)) Br.push({ x, z, s: rng.range(0.8, 1.1) }); }
    else if (pick < 0.73) { if (!near(G, x, z, 13) && !hides(x, z, 2.4)) G.push({ x, z, s: rng.range(0.8, 1.3), r: rng.range(0, 3), y: cliffTop(x, z) + 0.2 }); }
  }
  put(treeA, A, mat({ sway: 0.008 })); put(treeB, B, mat({ sway: 0.006 })); put(coral, C, mat()); put(rock, R, mat()); put(crystal, X, mat()); put(spire, S, mat()); put(column, K, mat()); put(broken, Br, mat()); put(gear.build(), G.map((g) => ({ ...g, tilt: 0.5 })), mat());
  // Lane lamps in team colours, tucked against the lane edge.
  const lampL: typeof A[] = [[], []];
  for (const id of ['upper', 'lower'] as const) { const p = LANE_HALF[id]; for (let i = 1; i + 1 < p.length; i++) for (const side of [-1, 1]) { const a = p[i], b = p[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l; const x = (a.x + b.x) / 2 + nx * side * 5.0, z = (a.z + b.z) / 2 + nz * side * 5.0; for (const m of [0, 1]) { const px = m ? -x : x; if (Math.abs(nav.clearance(px, z)) < 0.9) lampL[m].push({ x: px, z, s: 1.05 }); } } }
  put(lamp('#7cc8ff'), lampL[0], mat(), false); put(lamp('#ff8a70'), lampL[1], mat(), false);
  // Brush: tall readable reeds. Fades by dither when the local hero stands inside.
  const blade = new GB(); for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.1 + i * 0.03; blade.cone(0.07, 1.25 + (i % 3) * 0.22, 3, i % 2 ? '#4fae72' : '#2f8a66', { p: [Math.cos(a) * r, 0.6, Math.sin(a) * r], r: [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3] }); } blade.ico(0.07, 0, '#ffb3d9', { p: [0.1, 1.25, 0], e: 0.4 });
  const bl: { x: number; z: number; s: number; id: number }[] = []; for (const b of BRUSHES) for (let i = 0; i < 90; i++) { const a = rng.range(0, 6.28), r = Math.sqrt(rng.next()) * (b.r - 0.1), x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r; if (nav.clearance(x, z) > 0.1) bl.push({ x, z, s: rng.range(0.75, 1.1), id: b.id }); }
  const bg = blade.build(); bg.setAttribute('aBrush', new THREE.InstancedBufferAttribute(new Float32Array(bl.map((b) => b.id)), 1)); put(bg, bl.map((b) => ({ ...b, y: 0 })), mat({ sway: 0.07, brush: true }), false);
  // Ground tufts and pebbles in the mistwood.
  const tuft = new GB(); for (let i = 0; i < 4; i++) { const a = i * 1.7; tuft.cone(0.045, 0.42, 3, i % 2 ? '#5aa35e' : '#3d8a5c', { p: [Math.cos(a) * 0.09, 0.2, Math.sin(a) * 0.09], r: [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4] }); }
  const tl: typeof A = []; for (let i = 0; i < 9000 * density && tl.length < 2400; i++) { const x = rng.range(-60, 60), z = rng.range(-46, 44); const s = nav.clearance(x, z); if (s < 0.05 || s > 1.4 + rng.next()) continue; if (CARVE.some((c) => (c.kind === 'river' || c.kind === 'pit' || c.kind === 'base') && distToCapsule(c, x, z) < c.r)) continue; tl.push({ x, z, s: rng.range(0.7, 1.4) }); }
  put(tuft.build(), tl.map((t) => ({ ...t, y: 0 })), mat({ sway: 0.12 }), false);
  void CAMPS; void OBJECTIVES; void STRUCTURES; void FOUNTAINS; return grp;
}

/** Deep blue void: nebula plane plus drifting broken masonry. */
export function buildVoid(): THREE.Group {
  const g = new THREE.Group(); const m = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime }, depthWrite: false, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec2 vP; uniform float uTime; ${NOISE_GLSL} void main(){ vec2 p = vP*0.02; float a = fbm(p+uTime*0.008), b = fbm(p*2.1-uTime*0.012+a*1.6); vec3 c = mix(vec3(0.010,0.022,0.075), vec3(0.035,0.085,0.21), a); c = mix(c, vec3(0.20,0.05,0.22), smoothstep(0.5,0.85,b)*0.55); c += vec3(0.10,0.30,0.40)*smoothstep(0.62,0.9,a*b*2.0)*0.4; vec2 q = vP*0.35; vec2 i = floor(q); float s = h21(i); vec2 o = h22(i)*0.6+0.2; float st = smoothstep(0.07,0.0,length(fract(q)-o))*step(0.93,s)*(0.6+0.4*sin(uTime*2.0+s*90.0)); c += st*vec3(0.8,0.9,1.0); gl_FragColor = vec4(c,1.0); }` });
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), m); pl.rotation.x = -Math.PI / 2; pl.position.y = -34; pl.renderOrder = -10; g.add(pl);
  const rng = new Rng(5), rock = new GB().ico(1, 0, '#5a5570', { s: [1, 0.7, 0.8] }).taper(0.9, 0.5, 0.8, 0.8, '#b9ae98', { p: [0, 0.6, 0] }).build(); const n = 46, im = new THREE.InstancedMesh(rock, patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), { extra: true, fow: false }), n), M = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const a = rng.range(0, 6.28), r = rng.range(1.02, 1.5); M.compose(new THREE.Vector3(Math.cos(a) * 80 * r, rng.range(-20, -5), Math.sin(a) * 62 * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(rng.range(0, 6), rng.range(0, 6), rng.range(0, 6))), new THREE.Vector3().setScalar(rng.range(0.6, 3))); im.setMatrixAt(i, M); }
  im.frustumCulled = false; g.add(im); return g;
}
