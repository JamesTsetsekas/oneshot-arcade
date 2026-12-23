import * as THREE from 'three';
import { MAP_HALF_X, MAP_HALF_Z } from '../../content/map';

export const FOG_W = 150, FOG_H = 116;
export const fogData = new Uint8Array(FOG_W * FOG_H * 4).fill(255);
export const fogTex = new THREE.DataTexture(fogData, FOG_W, FOG_H, THREE.RGBAFormat);
fogTex.magFilter = fogTex.minFilter = THREE.LinearFilter; fogTex.needsUpdate = true;
/** Uniform objects shared by reference across every world material. */
export const U = { uTime: { value: 0 }, uFog: { value: fogTex as THREE.Texture }, uHalf: { value: new THREE.Vector2(MAP_HALF_X, MAP_HALF_Z) }, uFogAmt: { value: 1 }, uCam: { value: new THREE.Vector3() }, uHeroPos: { value: new THREE.Vector3() }, uBrushOn: { value: -1 } };

export const FOG_GLSL = /* glsl */ `
uniform sampler2D uFog; uniform vec2 uHalf; uniform float uFogAmt; uniform float uTime;
float fogVis(vec2 p){ return mix(1.0, texture2D(uFog, (p + uHalf) / (uHalf * 2.0)).r, uFogAmt); }
vec3 applyFow(vec3 c, vec2 p){ float v = smoothstep(0.08, 0.92, fogVis(p)); float g = dot(c, vec3(0.3,0.55,0.15)); vec3 d = mix(vec3(g), c, 0.45) * vec3(0.24,0.29,0.42); return mix(d, c, v); }
`;
export const NOISE_GLSL = /* glsl */ `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p + n * 17.0 + 3.1)); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.0, w = 0.5; for(int i=0;i<3;i++){ a += w*vn(p); p = p*2.03 + 7.1; w *= 0.5; } return a; }
`;
interface PatchOpts { fow?: boolean; sway?: number; rim?: number; flash?: { value: number }; tint?: { value: THREE.Color }; extra?: boolean; minion?: boolean; brush?: boolean; ghost?: { value: number } }
/** Adds fog-of-war, per-vertex emissive/metal, rim light and optional wind or limb animation to a standard material. */
export function patch<T extends THREE.MeshStandardMaterial>(m: T, o: PatchOpts = {}): T {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: U.uTime, uFog: U.uFog, uHalf: U.uHalf, uFogAmt: U.uFogAmt, uBrushOn: U.uBrushOn }); if (o.flash) s.uniforms.uFlash = o.flash; if (o.tint) s.uniforms.uTint = o.tint; if (o.ghost) s.uniforms.uGhost = o.ghost;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; uniform float uTime; ${o.extra ? 'attribute vec2 aX; varying vec2 vX;' : ''} ${o.brush ? 'attribute float aBrush; varying float vBrush;' : ''} ${o.minion ? MINION_ATTR : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      ${o.extra ? 'vX = aX;' : ''} ${o.brush ? 'vBrush = aBrush;' : ''} ${o.minion ? MINION_VERT : ''}
      ${o.sway ? `{ vec4 ip = instanceMatrix * vec4(0.0,0.0,0.0,1.0); float ph = ip.x*0.7 + ip.z*0.5; float k = position.y*position.y*${o.sway.toFixed(3)}; transformed.x += sin(uTime*1.6+ph)*k; transformed.z += cos(uTime*1.3+ph*1.3)*k*0.7; }` : ''}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      { vec4 wpp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wpp = instanceMatrix * wpp;
      #endif
      vWP = (modelMatrix * wpp).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; ${FOG_GLSL} ${o.extra ? 'varying vec2 vX;' : ''} ${o.flash ? 'uniform float uFlash;' : ''} ${o.tint ? 'uniform vec3 uTint;' : ''} ${o.brush ? 'varying float vBrush; uniform float uBrushOn;' : ''} ${o.minion ? 'varying vec3 vMin;' : ''} ${o.ghost ? 'uniform float uGhost;' : ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      ${o.extra ? 'metalnessFactor = max(metalnessFactor, vX.y); roughnessFactor = mix(roughnessFactor, 0.32, vX.y);' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      ${o.brush ? 'if (abs(vBrush - uBrushOn) < 0.5 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard;' : ''}
      ${o.ghost ? 'if (uGhost > 0.01 && fract(dot(floor(gl_FragCoord.xy), vec2(0.7548, 0.5698))) < uGhost) discard;' : ''}
      ${o.extra ? 'totalEmissiveRadiance += diffuseColor.rgb * vX.x;' : ''}
      ${o.minion ? 'totalEmissiveRadiance += vec3(1.0,0.9,0.8) * vMin.x; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.2,0.95,1.35), vMin.y); totalEmissiveRadiance += vec3(0.7,0.15,0.6)*vMin.y*0.35;' : ''}`)
      .replace('#include <opaque_fragment>', `
      ${o.rim ? `{ float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.6); outgoingLight += rim * ${o.rim.toFixed(2)} * (diffuseColor.rgb * 0.7 + vec3(0.18,0.24,0.32)); }` : ''}
      ${o.flash ? 'outgoingLight = mix(outgoingLight, vec3(1.6,1.45,1.3), uFlash);' : ''}
      ${o.tint ? 'outgoingLight += uTint;' : ''}
      ${o.fow !== false ? 'outgoingLight = applyFow(outgoingLight, vWP.xz);' : ''}
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => JSON.stringify([o.fow, o.sway, o.rim, !!o.flash, !!o.tint, o.extra, o.minion, o.brush, !!o.ghost]);
  return m;
}
export const MINION_ATTR = `attribute vec2 aPart; attribute vec4 iAnim; attribute vec4 iFx; varying vec3 vMin;`;
/** aPart.x: 0 body, 1 left leg, 2 right leg, 3 weapon arm, 4 floating. aPart.y: pivot height. */
export const MINION_VERT = `
  vMin = vec3(iFx.x, iFx.y, 0.0);
  { float ph = iAnim.x, mv = iAnim.y, at = iAnim.z; float a = 0.0; float pv = aPart.y;
    if (aPart.x > 0.5 && aPart.x < 1.5) a = sin(ph) * 0.75 * mv; else if (aPart.x > 1.5 && aPart.x < 2.5) a = -sin(ph) * 0.75 * mv;
    else if (aPart.x > 2.5 && aPart.x < 3.5) a = (at < 0.7 ? -at * 1.9 : mix(-1.33, 1.1, (at - 0.7) / 0.3)) + sin(ph) * 0.25 * mv;
    float c = cos(a), sn = sin(a); vec2 q = vec2(transformed.x, transformed.y - pv);
    if (aPart.x > 0.5 && aPart.x < 3.5) { transformed.x = q.x * c - q.y * sn; transformed.y = q.x * sn + q.y * c + pv; }
    if (aPart.x > 3.5) { transformed.y += sin(uTime * 2.4 + ph) * 0.06; }
    transformed.y += abs(sin(ph)) * 0.07 * mv; transformed.x += (at > 0.7 ? 0.16 : 0.0);
    transformed *= iFx.z; }`;
export const TEAM_COLOR = [new THREE.Color('#3fa9ff'), new THREE.Color('#ff5a4a'), new THREE.Color('#e8c66a')];
export const TEAM_HEX = ['#45aeff', '#ff5f4d', '#e8c66a'];
