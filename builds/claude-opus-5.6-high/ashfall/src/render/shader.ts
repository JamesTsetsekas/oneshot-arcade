import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import '@babylonjs/core/Shaders/ShadersInclude/bonesDeclaration';
import '@babylonjs/core/Shaders/ShadersInclude/bonesVertex';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex';
import { Constants } from '@babylonjs/core/Engines/constants';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { valueNoise } from '../core/math';

export const MAX_LIGHTS = 12;

ShaderStore.ShadersStore.ashVertexShader = /* glsl */ `
precision highp float;
attribute vec3 position; attribute vec3 normal; attribute vec4 color; attribute vec2 uv;
#include<bonesDeclaration>
#include<instancesDeclaration>
uniform mat4 viewProjection; uniform mat4 lightMatrix; uniform float time; uniform float sway;
varying vec3 vW; varying vec3 vN; varying vec4 vC; varying vec2 vM; varying vec3 vL; varying vec4 vS; varying float vR;
void main(void){
  #include<instancesVertex>
  #include<bonesVertex>
  vec4 wp = finalWorld * vec4(position, 1.0);
  #ifdef SWAY
    float sw = clamp((position.y - 0.4) * 0.05, 0.0, 0.22);
    wp.x += sin(time * 0.9 + wp.x * 0.3 + wp.z * 0.2) * sw; wp.z += cos(time * 0.7 + wp.z * 0.35) * sw * 0.6;
  #endif
  vW = wp.xyz; vN = normalize(mat3(finalWorld) * normal); vC = color; vM = uv; vL = position;
  vR = fract(sin(dot(finalWorld[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
  vS = lightMatrix * wp;
  gl_Position = viewProjection * wp;
}`;

ShaderStore.ShadersStore.ashFragmentShader = /* glsl */ `
precision highp float;
varying vec3 vW; varying vec3 vN; varying vec4 vC; varying vec2 vM; varying vec3 vL; varying vec4 vS; varying float vR;
uniform vec3 eye; uniform vec3 moonDir; uniform vec3 moonCol; uniform vec3 skyCol; uniform vec3 gndCol; uniform vec3 fogCol; uniform vec3 mistCol;
uniform vec4 lightPos[${MAX_LIGHTS}]; uniform vec4 lightCol[${MAX_LIGHTS}]; uniform float lightN;
uniform vec4 focus; uniform vec4 fogP; uniform float time; uniform vec4 fx; uniform vec4 fx2; uniform vec4 zone; uniform float shadowOn;
uniform sampler2D noiseTex; uniform sampler2D shadowTex; uniform sampler2D aoTex; uniform sampler2D seenTex;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bayer(vec2 p){ vec2 q = floor(mod(p, 4.0)); vec4 r0 = vec4(0.,8.,2.,10.), r1 = vec4(12.,4.,14.,6.), r2 = vec4(3.,11.,1.,9.), r3 = vec4(15.,7.,13.,5.); vec4 r = q.y < 1. ? r0 : q.y < 2. ? r1 : q.y < 3. ? r2 : r3; float v = q.x < 1. ? r.x : q.x < 2. ? r.y : q.x < 3. ? r.z : r.w; return (v + 0.5) / 16.0; }
float shadowAt(vec3 n){
  if (shadowOn < 0.5) return 1.0;
  vec3 p = vS.xyz / vS.w; vec2 uvS = p.xy * 0.5 + 0.5; float d = (p.z + 1.0) * 0.5;
  if (uvS.x < 0.01 || uvS.y < 0.01 || uvS.x > 0.99 || uvS.y > 0.99) return 1.0;
  float bias = 0.0016 + 0.004 * (1.0 - max(dot(n, moonDir), 0.0)), s = 0.0; float a = hash(gl_FragCoord.xy) * 6.283; vec2 r = vec2(cos(a), sin(a)) / 2048.0;
  for (int i = 0; i < 6; i++) { float k = float(i); vec2 o = mat2(cos(k*2.4), sin(k*2.4), -sin(k*2.4), cos(k*2.4)) * r * (0.6 + k * 0.42); s += step(d - bias, texture2D(shadowTex, uvS + o).x); }
  vec2 e = abs(uvS - 0.5) * 2.0; float edge = smoothstep(0.85, 0.99, max(e.x, e.y));
  return mix(s / 6.0, 1.0, edge);
}
vec4 tri(vec3 p, vec3 w){ return texture2D(noiseTex, p.zy) * w.x + texture2D(noiseTex, p.xz) * w.y + texture2D(noiseTex, p.xy) * w.z; }
void main(void){
  // --- screen-door fades: foreground cut-out, dissolve
  #ifdef CUTOUT
    vec3 ax = focus.xyz + vec3(0.0, 1.0, 0.0) - eye; float al = length(ax); ax /= al; vec3 rel = vW - eye; float t = dot(rel, ax);
    if (t < al - 1.1 && vW.y > 0.7) { float rad = length(rel - ax * t); float k = smoothstep(1.3, 2.5, rad); if (mix(0.15, 1.0, k) < bayer(gl_FragCoord.xy)) discard; }
  #endif
  if (fx2.x > 0.0) { float n = texture2D(noiseTex, vL.xy * 0.35 + vL.zz * 0.21).r; if (n * 0.9 + 0.05 < fx2.x) discard; }
  if (fx2.y < 1.0 && fx2.y < bayer(gl_FragCoord.xy)) discard;

  vec3 N = normalize(vN); float kind = floor(vM.y + 0.5); vec3 col = vC.rgb; float gloss = vM.x; float bump = 0.0;
  vec3 w = abs(N); w = w * w * w; w /= (w.x + w.y + w.z);
  #ifdef SKIN
    vec3 q = vL;
  #else
    vec3 q = vW + vR * 7.0 * (1.0 - fogP.w);
  #endif
  vec4 d1 = tri(q * 0.31, w), d2 = tri(q * 1.7, w);
  #ifdef GROUND
    q = vW; vec4 g0 = texture2D(noiseTex, q.xz * 0.043), g1 = texture2D(noiseTex, q.xz * 0.17), g2 = texture2D(noiseTex, q.xz * 0.71);
    float tile = vM.x; col = vC.rgb * (0.55 + 0.9 * g1.r) * (0.75 + 0.5 * g0.a); col = mix(col, col * vec3(1.25, 1.05, 0.9), g0.r * 0.5); bump = g1.r * 0.5 + g2.b * 0.5; gloss = 0.08 + 0.25 * vC.a;
    if (tile > 0.02) {
      vec2 tuv = q.xz * 0.8 + (g0.rg - 0.5) * 0.14; float row = floor(tuv.y); tuv.x += mod(row, 2.0) * 0.5; vec2 id = floor(tuv), f = fract(tuv);
      float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)); float h = hash(id); float joint = smoothstep(0.0, 0.07, e);
      vec3 st = vC.rgb * (0.62 + 0.62 * h) * (0.7 + 0.6 * g1.r) * mix(vec3(0.95, 0.97, 1.05), vec3(1.08, 1.0, 0.9), hash(id + 7.0)); float crack = smoothstep(0.48, 0.6, g1.g) * step(0.55, hash(id + 3.0));
      st *= 1.0 - crack * 0.5; st *= mix(0.32, 1.0, joint); float broken = step(tile, g0.a * 0.6 + g1.r * 0.55);
      col = mix(st, col, broken); bump = mix(joint * 0.8 + h * 0.4 + g2.b * 0.25, bump, broken); gloss = mix(0.22 + 0.35 * h, gloss, broken);
    }
    float ao = texture2D(aoTex, q.xz * zone.xy).r; col *= mix(0.3, 1.0, ao);
    float heat = clamp(vM.y - 6.0, 0.0, 1.0); float vein = heat * smoothstep(0.55, 0.95, g1.g * 0.75 + texture2D(noiseTex, q.xz * 0.09 + 0.3).g * 0.6) * smoothstep(0.35, 0.7, g0.r);
  #else
    if (kind < 0.5) { col *= 0.72 + 0.56 * d1.r; col *= 0.9 + 0.2 * d2.b; bump = d2.b * 0.35; }
    else if (kind < 1.5) { col *= 0.5 + 0.95 * d1.r; col *= 1.0 - 0.45 * smoothstep(0.5, 0.62, d1.g); col = mix(col, col * vec3(0.72, 0.86, 0.78), smoothstep(0.55, 0.8, d1.a) * step(0.35, N.y)); bump = d1.r * 0.7 + d2.b * 0.4; }
    else if (kind < 2.5) {
      vec2 buv = w.y > 0.6 ? q.xz : vec2(w.x > w.z ? q.z : q.x, q.y); buv *= vec2(1.15, 2.3); float row = floor(buv.y); buv.x += mod(row, 2.0) * 0.5; vec2 id = floor(buv), f = fract(buv); vec2 e2 = min(f, 1.0 - f) / vec2(1.15, 2.3); float joint = smoothstep(0.0, 0.05, min(e2.x, e2.y)); float h = hash(id);
      col *= (0.55 + 0.6 * h) * (0.55 + 0.85 * d1.r); col *= mix(0.35, 1.0, joint); bump = joint * 0.9 + h * 0.4 + d2.b * 0.3; }
    else if (kind < 3.5) { float gr = texture2D(noiseTex, vec2(q.x * 2.3 + q.z * 2.3, q.y * 0.22)).b; col *= 0.6 + 0.75 * gr; col *= 0.85 + 0.3 * d1.r; bump = gr * 0.6; }
    else if (kind < 4.5) { float rust = smoothstep(0.5, 0.75, d1.r * 0.6 + d2.a * 0.5); col = mix(col * (0.8 + 0.35 * d2.b), col * vec3(0.55, 0.62, 0.52), rust * 0.75); gloss *= 1.0 - 0.6 * rust; bump = d2.b * 0.2 + rust * 0.2; }
    else { col *= 0.65 + 0.7 * d1.r; bump = d2.r * 0.5; }
    #ifndef SKIN
      col *= 0.82 + 0.36 * vR; float h0 = clamp(vW.y * 1.1, 0.0, 1.0); col *= mix(0.55, 1.0, h0);
    #endif
  #endif
  // derivative bump
  vec3 dpx = dFdx(vW), dpy = dFdy(vW); float hx = dFdx(bump), hy = dFdy(bump); vec3 r1v = cross(dpy, N), r2v = cross(N, dpx); float det = dot(dpx, r1v); vec3 gr3 = sign(det) * (hx * r1v + hy * r2v); vec3 BN = normalize(abs(det) * N * 14.0 - gr3 * 0.9 + N * 1e-6); N = normalize(mix(N, BN, 0.65));

  vec3 V = normalize(eye - vW); float nl = dot(N, moonDir); float sh = shadowAt(normalize(vN));
  vec3 lit = mix(gndCol, skyCol, N.y * 0.5 + 0.5); lit += moonCol * max(nl * 0.85 + 0.15, 0.0) * sh * step(0.0, nl + 0.15);
  float sp = pow(max(dot(N, normalize(V + moonDir)), 0.0), mix(8.0, 60.0, gloss)) * gloss; vec3 spec = moonCol * sp * sh * 0.9;
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (float(i) >= lightN) break;
    vec3 L = lightPos[i].xyz - vW; float d = length(L), a = clamp(1.0 - d / lightPos[i].w, 0.0, 1.0); if (a <= 0.0) continue; L /= d; a = a * a * (1.0 + 1.6 * a);
    float nd = max(dot(N, L) * 0.7 + 0.3, 0.0); lit += lightCol[i].rgb * a * nd; spec += lightCol[i].rgb * a * pow(max(dot(N, normalize(V + L)), 0.0), mix(8.0, 48.0, gloss)) * gloss * 0.8;
  }
  #ifdef SKIN
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0); vec3 rc = max(moonCol, vec3(0.42, 0.46, 0.56)); lit += rc * rim * 1.1; spec += rc * rim * 0.16;
  #endif
  vec3 outc = col * lit + spec * mix(vec3(0.6), col * 2.0, step(3.5, kind) * step(kind, 4.5));
  #ifdef GROUND
    outc += vec3(1.0, 0.24, 0.04) * vein * (1.6 + 0.7 * sin(time * 1.3 + q.x * 0.7 + q.z * 0.4));
  #else
    outc += vC.rgb * vC.a * fx2.z * (4.6 + 0.6 * sin(time * 3.0 + vR * 20.0));
  #endif
  // ground mist, then distance darkness
  float dist2 = length(vW.xz - focus.xz);
  float mist = texture2D(noiseTex, vW.xz * 0.021 + time * vec2(0.006, 0.004)).r * texture2D(noiseTex, vW.xz * 0.037 - time * vec2(0.005, 0.003)).r; mist = smoothstep(0.16, 0.55, mist) * exp(-max(vW.y, 0.0) * 1.3) * fogP.z * smoothstep(3.0, 15.0, dist2);
  outc = mix(outc, mistCol, mist);
  float fg = smoothstep(fogP.x, fogP.y, dist2 - max(vW.y, 0.0) * 0.4); outc = mix(outc, fogCol, fg);
  #ifndef SKIN
    if (zone.z > 0.5) { float s = texture2D(seenTex, vW.xz * zone.xy + N.xz * zone.xy * 0.8).r; outc = mix(fogCol * 0.35, outc, smoothstep(0.05, 0.85, s)); }
  #endif
  outc += fx.rgb * fx.a;
  gl_FragColor = vec4(outc, 1.0);
}`;

/** RGBA noise: r fbm, g cracks, b grain, a blotches. Tileable. */
export function makeNoise(scene: Scene): RawTexture {
  const S = 256, data = new Uint8Array(S * S * 4), per = (x: number, y: number, f: number, s: number) => { // tile by blending wrapped value noise
    const u = x / S, v = y / S, a = valueNoise(u * f, v * f, s), b = valueNoise(u * f - f, v * f, s), c = valueNoise(u * f, v * f - f, s), d = valueNoise(u * f - f, v * f - f, s); const k = (t: number) => (t > 0.75 ? (t - 0.75) * 4 : 0), ku = k(u), kv = k(v); return (a * (1 - ku) + b * ku) * (1 - kv) + (c * (1 - ku) + d * ku) * kv; };
  const pts: [number, number][] = []; for (let i = 0; i < 40; i++) pts.push([valueNoise(i * 7.3, 1.5, 91) * 3 % 1 * S, valueNoise(i * 3.1, 9.5, 37) * 5 % 1 * S]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4; const f = per(x, y, 5, 1) * 0.45 + per(x, y, 11, 2) * 0.28 + per(x, y, 23, 3) * 0.17 + per(x, y, 51, 4) * 0.1;
    let d1 = 1e9, d2 = 1e9; const wx = x + (per(x, y, 14, 9) - 0.5) * 22, wy = y + (per(x, y, 14, 10) - 0.5) * 22; for (const [px, py] of pts) { let dx = Math.abs(px - wx), dy = Math.abs(py - wy); if (dx > S / 2) dx = S - dx; if (dy > S / 2) dy = S - dy; const d = Math.hypot(dx, dy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    data[i] = Math.min(255, Math.max(0, (f - 0.22) * 1.75 * 255)); data[i + 1] = Math.max(0, 1 - (d2 - d1) / 7) * 255; data[i + 2] = (per(x, y, 90, 5) * 0.6 + per(x, y, 128, 6) * 0.4) * 255; data[i + 3] = Math.min(255, Math.max(0, (per(x, y, 3, 7) * 0.7 + per(x, y, 7, 8) * 0.3 - 0.2) * 1.6 * 255));
  }
  const t = RawTexture.CreateRGBATexture(data, S, S, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = 4;
  return t;
}

export type AshKind = 'static' | 'skin' | 'ground';
export interface MeshFx { r: number; g: number; b: number; a: number; dissolve: number; fade: number; glow: number }
export const newFx = (): MeshFx => ({ r: 0, g: 0, b: 0, a: 0, dissolve: 0, fade: 1, glow: 1 });
const NEUTRAL = newFx();

export function makeAsh(scene: Scene, kind: AshKind, o: { cutout?: boolean; sway?: boolean } = {}): ShaderMaterial {
  const defines = [...(kind === 'skin' ? ['#define SKIN'] : kind === 'ground' ? ['#define GROUND'] : []), ...(o.cutout ? ['#define CUTOUT'] : []), ...(o.sway ? ['#define SWAY'] : [])];
  const m = new ShaderMaterial(`ash-${kind}`, scene, { vertex: 'ash', fragment: 'ash' }, {
    attributes: ['position', 'normal', 'color', 'uv'], defines,
    uniforms: ['world', 'viewProjection', 'lightMatrix', 'time', 'sway', 'eye', 'moonDir', 'moonCol', 'skyCol', 'gndCol', 'fogCol', 'mistCol', 'lightPos', 'lightCol', 'lightN', 'focus', 'fogP', 'fx', 'fx2', 'zone', 'shadowOn'],
    samplers: ['noiseTex', 'shadowTex', 'aoTex', 'seenTex'],
  });
  m.backFaceCulling = kind !== 'skin'; m.sideOrientation = Constants.MATERIAL_CounterClockWiseSideOrientation;
  m.onBindObservable.add((mesh: AbstractMesh) => {
    const e = m.getEffect(); if (!e) return; const f = ((mesh.metadata as { fx?: MeshFx } | null)?.fx ?? NEUTRAL);
    e.setFloat4('fx', f.r, f.g, f.b, f.a); e.setFloat4('fx2', f.dissolve, f.fade, f.glow, 0);
  });
  return m;
}
