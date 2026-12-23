import * as THREE from 'three';
import { MAP } from '../world/glassRavine';
import { VN } from '../world/visibility';

/** Uniforms shared by every material in the world. */
export const shared = {
  uTime: { value: 0 },
  uFow: { value: null as THREE.Texture | null },
  uFowOn: { value: 1 },
  uDetail: { value: null as THREE.Texture | null },
  uTeamA: { value: new THREE.Color('#2f9bff') },
  uTeamB: { value: new THREE.Color('#ff4a36') },
  uNeutral: { value: new THREE.Color('#c9d2d6') },
  /** up to four hidden selections: position and fade strength */
  uFocus: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) },
};

export const fowData = new Uint8Array(VN * VN * 4);
export function createFowTexture(): THREE.DataTexture {
  const t = new THREE.DataTexture(fowData, VN, VN, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  shared.uFow.value = t;
  return t;
}

export const FOW_PARS = /* glsl */ `
uniform sampler2D uFow; uniform float uFowOn;
vec2 fowAt(vec2 xz){
  vec2 uv = xz / ${MAP.toFixed(1)};
  float o = 0.55 / ${VN.toFixed(1)};
  vec4 s = texture2D(uFow, uv + vec2(o,o)) + texture2D(uFow, uv + vec2(-o,o)) + texture2D(uFow, uv + vec2(o,-o)) + texture2D(uFow, uv + vec2(-o,-o));
  vec2 f = smoothstep(0.08, 0.92, s.rg * 0.25);
  float inside = step(0.0, uv.x) * step(0.0, uv.y) * step(uv.x, 1.0) * step(uv.y, 1.0);
  return mix(vec2(1.0), f * inside, uFowOn);
}
vec3 applyFow(vec3 c, vec2 xz){
  vec2 f = fowAt(xz);
  float l = dot(c, vec3(0.3, 0.55, 0.15));
  vec3 dimmed = mix(vec3(l), c, 0.4) * vec3(0.44, 0.50, 0.60);
  vec3 dark = vec3(l) * vec3(0.07, 0.092, 0.12) + vec3(0.003, 0.005, 0.0075);
  return mix(mix(dark, dimmed, f.y), c, f.x);
}`;

/** Dithers terrain that stands between the camera and a hidden selected unit. */
const CUTAWAY = /* glsl */ `
uniform vec4 uFocus[4];
void cutaway(vec3 p, vec2 frag){
  float k = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 f = uFocus[i];
    if (f.w < 0.01 || p.y < f.y + 0.7) continue;
    vec3 d = f.xyz - cameraPosition; float L = length(d); d /= L;
    float t = dot(p - cameraPosition, d);
    if (t < L - 0.8) k = max(k, f.w * (1.0 - smoothstep(2.0, 4.4, length(p - cameraPosition - d * t))));
  }
  if (k <= 0.0) return;
  vec2 q = mod(floor(frag), 4.0);
  float b = mod(q.x * 2.0 + q.y * 3.0 + mod(q.x * q.y, 2.0) * 5.0 + mod(q.x + q.y, 2.0) * 8.0, 16.0) / 16.0;
  if (b < k * 0.82) discard;
}`;

export function bindShared(s: { uniforms: Record<string, THREE.IUniform> }): void {
  Object.assign(s.uniforms, shared);
}

/** Adds fog of war to any standard material that is placed in the world. */
export function worldMaterial<T extends THREE.Material>(m: T, extra?: (s: THREE.WebGLProgramParametersWithUniforms) => void, key = 'w'): T {
  m.onBeforeCompile = (s) => {
    bindShared(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp;
      #endif
      vW = (modelMatrix * wp).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float uTime;${FOW_PARS}${CUTAWAY}`)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\ncutaway(vW, gl_FragCoord.xy);')
      .replace('#include <opaque_fragment>', 'outgoingLight = applyFow(outgoingLight, vW.xz);\n#include <opaque_fragment>');
    extra?.(s);
  };
  m.customProgramCacheKey = () => key;
  return m;
}
