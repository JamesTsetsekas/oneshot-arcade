import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import type { Material } from '@babylonjs/core/Materials/material';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { SphericalHarmonics, SphericalPolynomial } from '@babylonjs/core/Maths/sphericalPolynomial';
import { Color3, Vector3 } from '@babylonjs/core/Maths/math';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import type { Scene } from '@babylonjs/core/scene';
import { clamp01, lerp, smoothstep } from '../core/math';
import { HALF_EXTENT } from '../world/layout';
import type { World } from '../world/world';

type C = [number, number, number];
interface Key { h: number; zen: C; hor: C; sun: C; sunI: number; gnd: C; fog: number; exp: number; amb: number }
/** Hand-tuned light script for the day, in linear colour. */
const KEYS: Key[] = [
  { h: 0, zen: [0.011, 0.02, 0.05], hor: [0.035, 0.05, 0.085], sun: [0.45, 0.58, 0.9], sunI: 0.34, gnd: [0.02, 0.022, 0.03], fog: 0.0017, exp: 1.4, amb: 1.6 },
  { h: 5.2, zen: [0.03, 0.05, 0.12], hor: [0.3, 0.2, 0.2], sun: [0.5, 0.5, 0.75], sunI: 0.25, gnd: [0.05, 0.045, 0.05], fog: 0.0026, exp: 1.25, amb: 1.1 },
  { h: 6.8, zen: [0.12, 0.24, 0.5], hor: [0.95, 0.6, 0.38], sun: [1, 0.66, 0.4], sunI: 2.4, gnd: [0.16, 0.13, 0.11], fog: 0.0019, exp: 1.25, amb: 1.15 },
  { h: 9.5, zen: [0.1, 0.27, 0.68], hor: [0.56, 0.71, 0.88], sun: [1, 0.93, 0.8], sunI: 4.2, gnd: [0.31, 0.28, 0.24], fog: 0.001, exp: 1.28, amb: 1.2 },
  { h: 15.2, zen: [0.09, 0.25, 0.62], hor: [0.62, 0.72, 0.82], sun: [1, 0.87, 0.66], sunI: 4.4, gnd: [0.34, 0.29, 0.23], fog: 0.0011, exp: 1.3, amb: 1.2 },
  { h: 17.3, zen: [0.1, 0.22, 0.52], hor: [0.95, 0.68, 0.45], sun: [1, 0.68, 0.38], sunI: 4.3, gnd: [0.24, 0.18, 0.13], fog: 0.0014, exp: 1.3, amb: 1.15 },
  { h: 18.8, zen: [0.085, 0.15, 0.34], hor: [0.9, 0.5, 0.31], sun: [1, 0.5, 0.24], sunI: 2.9, gnd: [0.14, 0.11, 0.1], fog: 0.0012, exp: 1.3, amb: 1.2 },
  { h: 19.8, zen: [0.03, 0.062, 0.155], hor: [0.21, 0.185, 0.23], sun: [0.5, 0.55, 0.8], sunI: 0.45, gnd: [0.045, 0.045, 0.06], fog: 0.0015, exp: 1.3, amb: 1.35 },
  { h: 21, zen: [0.012, 0.022, 0.056], hor: [0.05, 0.068, 0.122], sun: [0.45, 0.58, 0.9], sunI: 0.36, gnd: [0.022, 0.024, 0.034], fog: 0.0017, exp: 1.4, amb: 1.6 },
  { h: 24, zen: [0.011, 0.02, 0.05], hor: [0.035, 0.05, 0.085], sun: [0.45, 0.58, 0.9], sunI: 0.34, gnd: [0.02, 0.022, 0.03], fog: 0.0017, exp: 1.4, amb: 1.6 },
];

/** Frame-global look state shared by the sky, every material and the post stack. */
export class Env {
  zen: C = [0, 0, 0]; hor: C = [0, 0, 0]; sun: C = [1, 1, 1]; gnd: C = [0, 0, 0]; sunI = 1; fog = 0.001; exposure = 1; amb = 1; night = 0; wet = 0; rain = 0; time = 0; dusk = 0; indoor = 0;
  readonly sunDir = new Vector3(0, 1, 0); private lastSh = -9;
  lightmap: RawTexture | null = null;
  /** Hue of police/emergency light near the camera; xyz position, w radius. */
  readonly beacon = { x: 0, y: -99, z: 0, r: 0, cr: 0, cg: 0, cb: 0 };
  readonly head = { x: 0, y: -99, z: 0, on: 0, dx: 0, dy: 0, dz: 1 };

  update(clock: number, rain: number, wet: number, time: number, night: number): void {
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1]!.h <= clock) i++;
    const a = KEYS[i]!, b = KEYS[i + 1]!, t = smoothstep(0, 1, (clock - a.h) / (b.h - a.h)), m = (p: C, q: C): C => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
    this.zen = m(a.zen, b.zen); this.hor = m(a.hor, b.hor); this.sun = m(a.sun, b.sun); this.gnd = m(a.gnd, b.gnd); this.sunI = lerp(a.sunI, b.sunI, t) * lerp(1, 0.22, rain); this.fog = lerp(a.fog, b.fog, t) * lerp(1, 2.3, rain); this.exposure = lerp(a.exp, b.exp, t); this.amb = lerp(a.amb, b.amb, t);
    if (rain > 0) { const g = (c: C, k: number): C => { const l = (c[0] + c[1] + c[2]) / 3; return [lerp(c[0], l * 0.95, 0.75 * rain) * k, lerp(c[1], l, 0.75 * rain) * k, lerp(c[2], l * 1.08, 0.75 * rain) * k]; }; this.zen = g(this.zen, lerp(1, 1.5, rain)); this.hor = g(this.hor, lerp(1, 0.75, rain)); }
    this.night = night; this.rain = rain; this.wet = wet; this.time = time; this.dusk = clamp01(1 - Math.abs(clock - 18.6) / 1.8);
    // Sun by day (setting over the sea to the south-west), a steady moon by night.
    const day = clock > 5.9 && clock < 19.35, f = (clock - 5.9) / 13.45, el = day ? Math.max(0.055, Math.sin(f * Math.PI) * 0.98) : 0.75, az = day ? lerp(-1.9, 1.95, f) + Math.PI : 0.7;
    const h = Math.sqrt(Math.max(0, 1 - el * el)); this.sunDir.set(Math.sin(az) * h, el, Math.cos(az) * h);
  }
  /** Same gradient the sky shader draws; used for ambient light. */
  sky(x: number, y: number, z: number): C {
    const s = this.sunDir, d = Math.max(0, x * s.x + y * s.y + z * s.z), g = this.night > 0.5 ? 0 : Math.pow(d, 6) * 0.35, up = Math.pow(clamp01(y), 0.42), o: C = [0, 0, 0];
    for (let k = 0; k < 3; k++) { const c = y >= 0 ? lerp(this.hor[k]!, this.zen[k]!, up) + this.sun[k]! * g * Math.min(1, this.sunI * 0.3) : lerp(this.hor[k]! * 0.35, this.gnd[k]!, Math.min(1, -y * 3)); o[k] = c; }
    return o;
  }
  /** Spherical-harmonic ambient from the analytic sky; cheap enough to refresh a few times a second. */
  polynomial(): SphericalPolynomial | null {
    if (Math.abs(this.time - this.lastSh) < 0.25) return null;
    this.lastSh = this.time;
    const sh = new SphericalHarmonics(), v = new Vector3(), c = new Color3(), N = 96;
    for (let i = 0; i < N; i++) { const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), p = i * 2.399963; v.set(Math.cos(p) * r, y, Math.sin(p) * r); const q = this.sky(v.x, v.y, v.z), k = this.amb; c.set(q[0] * k, q[1] * k, q[2] * k); sh.addLight(v, c, (4 * Math.PI) / N); }
    sh.convertIncidentRadianceToIrradiance(); sh.convertIrradianceToLambertianRadiance();
    return SphericalPolynomial.FromHarmonics(sh);
  }
}

export const LM_N = 960;
/** Accumulates every street lamp, shop front and sign into one top-down light map: hundreds of lights for one texture fetch. */
export class LightMapBaker {
  private f = new Float32Array(LM_N * LM_N * 3);
  add(x: number, z: number, r: number, c: readonly [number, number, number], power = 1): void {
    const s = LM_N / (HALF_EXTENT * 2), cx = (x + HALF_EXTENT) * s, cz = (z + HALF_EXTENT) * s, R = r * s;
    for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(LM_N - 1, cz + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(LM_N - 1, cx + R); i++) {
      const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / R; if (d >= 1) continue;
      const w = Math.pow(1 - d * d, 2) * (0.35 + 0.65 / (1 + d * d * 9)) * power, k = (j * LM_N + i) * 3; this.f[k]! += c[0] * w; this.f[k + 1]! += c[1] * w; this.f[k + 2]! += c[2] * w;
    }
  }
  bake(world: World, scene: Scene): RawTexture {
    const o = new Uint8Array(LM_N * LM_N * 4);
    for (let j = 0; j < LM_N; j++) for (let i = 0; i < LM_N; i++) { const k = j * LM_N + i, x = (i + 0.5) - HALF_EXTENT, z = (j + 0.5) - HALF_EXTENT; for (let q = 0; q < 3; q++) o[k * 4 + q] = Math.min(255, Math.sqrt(this.f[k * 3 + q]! / 3) * 255); o[k * 4 + 3] = x < -60 && z > 30 ? Math.min(255, Math.max(0, world.height(x, z)) * 6) : 0; }
    const t = new RawTexture(o, LM_N, LM_N, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; t.anisotropicFilteringLevel = 4;
    return t;
  }
}

const UNI = ['mrA', 'mrHor', 'mrZen', 'mrSun', 'mrSunDir', 'mrBeacon', 'mrBeaconCol', 'mrHead', 'mrHeadDir'];
export interface CityMatOptions { ground?: number; water?: boolean; glow?: boolean }
/** Injects city lighting into any PBR material: baked lamp light, wetness with stretched neon reflections, aerial haze and emergency strobes. */
export class CityPlugin extends MaterialPluginBase {
  glow = 0;
  constructor(mat: Material, private env: Env, private o: CityMatOptions = {}) { super(mat, 'CityLight', 210, { CITYLIGHT: true, CITYGROUND: !!o.ground, CITYWATER: !!o.water }); this.registerForExtraEvents = true; this._enable(true); }
  override getClassName(): string { return 'CityPlugin'; }
  override isCompatible(): boolean { return true; }
  override prepareDefines(d: Record<string, unknown>): void { d['CITYLIGHT'] = true; d['CITYGROUND'] = !!this.o.ground; d['CITYWATER'] = !!this.o.water; }
  override getSamplers(s: string[]): void { s.push('mrLight'); }
  override getUniforms(): { externalUniforms: string[]; fragment: string } { return { externalUniforms: UNI, fragment: UNI.map((n) => `uniform vec4 ${n};`).join('\n') }; }
  /** Plain uniforms (not UBO): the same effect is shared by many materials, so bind on every draw. */
  override hardBindForSubMesh(_u: UniformBuffer, _s: Scene, _e: AbstractEngine, sub: SubMesh): void {
    const e = this.env, u = sub.effect; if (!e.lightmap || !u) return;
    u.setFloat4('mrA', Math.max(e.night, e.indoor * 0.8), e.wet * (this.o.ground ?? 0.35), e.fog, e.time); u.setFloat4('mrHor', e.hor[0], e.hor[1], e.hor[2], e.rain); u.setFloat4('mrZen', e.zen[0], e.zen[1], e.zen[2], this.glow);
    const k = Math.min(1, e.sunI * 0.3); u.setFloat4('mrSun', e.sun[0] * k, e.sun[1] * k, e.sun[2] * k, 0); u.setFloat4('mrSunDir', e.sunDir.x, e.sunDir.y, e.sunDir.z, 0);
    const b = e.beacon; u.setFloat4('mrBeacon', b.x, b.y, b.z, b.r); u.setFloat4('mrBeaconCol', b.cr, b.cg, b.cb, 0); const h = e.head; u.setFloat4('mrHead', h.x, h.y, h.z, h.on); u.setFloat4('mrHeadDir', h.dx, h.dy, h.dz, 0);
    u.setTexture('mrLight', e.lightmap);
  }
  override getCustomCode(type: string): Record<string, string> | null {
    if (type !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
uniform sampler2D mrLight;
float mrHash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float mrNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mrHash(i),mrHash(i+vec2(1,0)),f.x),mix(mrHash(i+vec2(0,1)),mrHash(i+vec2(1,1)),f.x),f.y);}
vec3 mrLamp(vec3 p,float lod){vec4 t=textureLod(mrLight,(p.xz+480.)/960.,lod);float h=max(0.,p.y-t.a*42.5);vec3 v=t.rgb*t.rgb*3.;return v/(1.+v*.55)*exp(-h*.2);}
float mrWet=0.;`,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `
float mrMacro=mrNoise(vPositionW.xz*.045+vPositionW.y*.05)*.6+mrNoise(vPositionW.xz*.31+vPositionW.y*.2)*.4;
#ifdef CITYWATER
{vec2 w=vPositionW.xz;float t=mrA.w;float e=.35;float dist=length(vPositionW-vEyePosition.xyz);
#define MRW(p) (mrNoise((p)*.22+vec2(t*.22,t*.13))*1.3+mrNoise((p)*.61-vec2(t*.31,-t*.2))*.6+mrNoise((p)*1.9+vec2(-t*.5,t*.42))*.22)
float h0=MRW(w),h1=MRW(w+vec2(e,0.)),h2=MRW(w+vec2(0.,e));float k=.3*(1.+mrHor.w)*smoothstep(420.,20.,dist)+.05;
normalW=normalize(vec3((h0-h1)/e*k,1.,(h0-h2)/e*k));}
mrWet=1.;
#elif defined(CITYGROUND)
surfaceAlbedo*=.8+.4*mrMacro;
float mrPud=smoothstep(.42,.72,mrNoise(vPositionW.xz*.16)+.25*mrNoise(vPositionW.xz*.9));
mrWet=mrA.y*smoothstep(.75,.97,normalW.y)*mix(.62,1.,mrPud);
#else
surfaceAlbedo*=.9+.2*mrMacro;
mrWet=mrA.y*(.4+.6*smoothstep(.3,.9,normalW.y));
#endif
#ifndef CITYWATER
surfaceAlbedo*=mix(1.,.52,mrWet);
#endif`,
      '!float microSurface=reflectivityOut\\.microSurface;float roughness=reflectivityOut\\.roughness;': `float roughness=mix(reflectivityOut.roughness,.09,mrWet*.92);float microSurface=1.-roughness;`,
      CUSTOM_FRAGMENT_BEFORE_FOG: `
#ifndef UNLIT
vec3 mrV=normalize(vPositionW-vEyePosition.xyz);
vec3 mrL=mrLamp(vPositionW,0.)*mix(.5,1.,clamp(normalW.y*.8+.35,0.,1.));
finalColor.rgb+=surfaceAlbedo*(mrL*mrA.x+mrZen.w);
#ifdef CITYGROUND
if(mrA.x>.02){
 vec3 mrR=reflect(mrV,normalW);float mrF=.03+.97*pow(1.-max(0.,dot(-mrV,normalW)),4.);vec3 mrS=vec3(0.);
 float jit=mrHash(gl_FragCoord.xy);
 for(int i=0;i<7;i++){float t=1.5+(float(i)+jit)*2.6;vec3 q=vPositionW+vec3(mrR.x,0.,mrR.z)*t;vec4 s=textureLod(mrLight,(q.xz+480.)/960.,1.);mrS+=s.rgb*s.rgb*3.*(1.-float(i)/9.);}
 finalColor.rgb+=mrS/(1.+mrS*.4)*mrF*mrA.x*mix(.03,.5,mrWet);
}
#endif
vec3 mrB=mrBeacon.xyz-vPositionW;float mrBd=length(mrB);
if(mrBd<mrBeacon.w){float k=1.-mrBd/mrBeacon.w;finalColor.rgb+=(surfaceAlbedo+.06*mrWet)*mrBeaconCol.rgb*k*k*(.35+.65*max(0.,dot(normalW,mrB/mrBd)));}
if(mrHead.w>0.){vec3 h=vPositionW-mrHead.xyz;float d=length(h);vec3 hn=h/max(d,.01);float c=dot(hn,mrHeadDir.xyz);float cone=smoothstep(.83,.97,c);float a=cone*mrHead.w*(18./(18.+d*d*.32))*smoothstep(58.,30.,d);finalColor.rgb+=(surfaceAlbedo*(.35+.65*max(0.,dot(normalW,-hn)))+.05*mrWet*pow(max(0.,dot(reflect(hn,normalW),-mrV)),24.)*12.)*vec3(1.,.9,.72)*a*2.2;}
float mrD=length(vPositionW-vEyePosition.xyz);
float mrFog=1.-exp(-mrD*mrA.z*mix(1.,.45,clamp((vPositionW.y-8.)/90.,0.,1.)));
vec3 mrFc=mix(mrHor.rgb,mrZen.rgb,clamp(mrV.y*1.6,0.,.6))+mrSun.rgb*pow(max(0.,dot(mrV,mrSunDir.xyz)),7.)*.4;
finalColor.rgb=mix(finalColor.rgb,mrFc,clamp(mrFog,0.,1.));
#endif`,
    };
  }
}

export function pbr(name: string, scene: Scene, env: Env, o: { color?: readonly [number, number, number]; rough?: number; metal?: number } & CityMatOptions = {}): PBRMaterial {
  const m = new PBRMaterial(name, scene); m.albedoColor = o.color ? new Color3(...o.color) : Color3.White(); m.roughness = o.rough ?? 0.85; m.metallic = o.metal ?? 0; m.maxSimultaneousLights = 1; m.environmentIntensity = 1; m.specularIntensity = 1; m.enableSpecularAntiAliasing = true; m.useHorizonOcclusion = false;
  const p = new CityPlugin(m, env, o); m.metadata = { plugin: p };
  return m;
}
