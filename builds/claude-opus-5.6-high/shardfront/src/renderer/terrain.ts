import * as THREE from 'three';
import { F_BLOCK, F_BRIDGE, F_BRUSH, F_CHASM, F_RAMP, LEVEL_H, MAP } from '../world/glassRavine';
import { VN } from '../world/visibility';
import { detail } from './batches';
import { flagAt, groundAt, map, terrainHeight } from './heightfield';
import { shared, worldMaterial } from './materials';
import { Kit } from './models/kit';
import { detailTexture, fbm, hash2, vnoise } from './noise';

/** Coverage of Chorus root zones (R) and Helix build fields while placing (G). */
export const zoneData = new Uint8Array(VN * VN * 4);
export const zoneTexture = new THREE.DataTexture(zoneData, VN, VN, THREE.RGBAFormat);
zoneTexture.magFilter = zoneTexture.minFilter = THREE.LinearFilter;

const terrainUniforms = { uZone: { value: zoneTexture }, uDebug: { value: 0 }, uDebugTex: { value: null as THREE.Texture | null } };
export const terrainDebug = terrainUniforms;

/** Sky light for matte rock, matched by eye and by mean brightness to the environment map the units use. */
const SKY = `
  irradiance += mix(vec3(0.05, 0.10, 0.11), vec3(0.42, 0.44, 0.47), 0.5 + 0.5 * dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)));`;

/** 0.5 m grid in 5x5 culled chunks. Each index buffer holds the full grid, then a half-resolution copy for shadows and Low. */
function terrainMesh(step: number): THREE.Group {
  const cs: number[] = [];
  for (let v = -34; v < 0; v += 2.5) cs.push(v);
  for (let v = 0; v <= MAP; v += step) cs.push(v);
  for (let v = MAP + 1.5; v <= MAP + 34; v += 2.5) cs.push(v);
  const n = cs.length;
  const pos = new Float32Array(n * n * 3);
  const g = new Float32Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = cs[i];
    const z = cs[j];
    const y = terrainHeight(x, z);
    const k = j * n + i;
    pos.set([x, y, z], k * 3);
    let occ = 0;
    let ramp = 0;
    let brush = 0;
    if (x >= 0 && z >= 0 && x <= MAP && z <= MAP) {
      for (let a = 0; a < 8; a++) {
        const c = Math.cos(a * 0.785);
        const s = Math.sin(a * 0.785);
        occ += Math.min(3, Math.max(0, groundAt(x + c * 1.1, z + s * 1.1) - y)) + 0.6 * Math.min(3, Math.max(0, groundAt(x + c * 2.4, z + s * 2.4) - y));
      }
      for (let a = 0; a < 9; a++) {
        const q = flagAt(x + ((a % 3) - 1) * 0.9, z + (Math.floor(a / 3) - 1) * 0.9);
        if (q & F_RAMP) ramp += 1 / 9;
        if (q & F_BRUSH) brush += 1 / 9;
      }
    }
    g.set([Math.max(0.25, 1 - occ / 15), ramp, brush, Math.max(-1, y / LEVEL_H)], k * 4);
  }
  const cells = (i0: number, i1: number, j0: number, j1: number, by: number): number[] => {
    const out: number[] = [];
    for (let j = j0; j < j1; j += by) for (let i = i0; i < i1; i += by) {
      const a = j * n + i;
      const b = a + by;
      const c = a + n * by;
      const d = c + by;
      // split along the flatter diagonal so cliff edges stay crisp
      if (Math.abs(pos[a * 3 + 1] - pos[d * 3 + 1]) < Math.abs(pos[b * 3 + 1] - pos[c * 3 + 1])) out.push(a, c, d, a, d, b);
      else out.push(a, c, b, b, c, d);
    }
    return out;
  };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aG', new THREE.BufferAttribute(g, 4));
  geo.setIndex(new THREE.BufferAttribute(new Uint32Array(cells(0, n - 1, 0, n - 1, 1)), 1));
  geo.computeVertexNormals();
  // Rough rock shows no reflections, so it skips the environment map: sky light is two colours instead of a dozen texture reads.
  const mat = worldMaterial(new THREE.MeshLambertMaterial(), (s) => {
    Object.assign(s.uniforms, terrainUniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aG; varying vec4 vG; varying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = aG; vN = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vG; varying vec3 vN; uniform sampler2D uDetail; uniform sampler2D uZone; uniform float uDebug; uniform sampler2D uDebugTex;
        float gBump; vec3 gEmis;`)
      .replace('#include <color_fragment>', `
        vec3 P = vW; vec3 WN = normalize(vN);
        vec4 d0 = texture2D(uDetail, P.xz * 0.011 + 0.31);
        vec4 d1 = texture2D(uDetail, P.xz * 0.043);
        vec4 d2 = texture2D(uDetail, P.xz * 0.16 + 0.17);
        vec4 d3 = texture2D(uDetail, P.xz * 0.55);
        float flatK = smoothstep(0.72, 0.9, WN.y);
        float lvl = vG.w;
        // basalt pavement: large polygon plates with fine grit
        vec3 basalt = mix(vec3(0.040, 0.047, 0.056), vec3(0.100, 0.106, 0.112), d1.r * 0.55 + d3.a * 0.45);
        basalt *= 0.80 + 0.42 * d1.b;
        basalt = mix(basalt, basalt * vec3(0.78, 0.98, 1.06), clamp(1.0 - lvl, 0.0, 1.0));
        basalt = mix(basalt, basalt * vec3(1.16, 1.05, 0.92), clamp((lvl - 1.0) * 0.5, 0.0, 1.0));
        float crack = 1.0 - smoothstep(0.0, 0.16, d1.g);
        basalt *= 1.0 - crack * 0.55;
        // pale mineral shelves gather on higher ground
        float sh = d0.r * 0.74 + d1.r * 0.14 + d2.r * 0.12 + clamp(lvl, 0.0, 3.0) * 0.016;
        float shelf = smoothstep(0.535, 0.60, sh);
        vec3 pale = mix(vec3(0.150, 0.150, 0.142), vec3(0.245, 0.242, 0.226), d3.r) * (0.84 + 0.25 * d2.b);
        pale *= 1.0 - (1.0 - smoothstep(0.0, 0.1, d2.g)) * 0.28;
        vec3 ground = mix(basalt, pale, shelf * 0.7);
        float rimLine = smoothstep(0.515, 0.538, sh) * (1.0 - smoothstep(0.538, 0.565, sh));
        ground *= 1.0 - rimLine * 0.35;
        // ramps: compacted, paler, ribbed across the slope
        float rib = smoothstep(0.35, 0.65, abs(fract((P.y) * 1.55) - 0.5) * 2.0);
        ground = mix(ground, vec3(0.150, 0.134, 0.112) * (0.74 + 0.36 * rib) * (0.7 + 0.6 * d3.r) * (0.75 + 0.5 * d2.r), smoothstep(0.25, 0.75, vG.y + (d2.r - 0.5) * 0.7) * 0.82);
        // brush floor
        ground = mix(ground, vec3(0.035, 0.085, 0.085) * (0.6 + d3.a), smoothstep(0.1, 0.9, vG.z) * 0.8);
        // cliffs: vertical basalt columns
        float along = abs(WN.x) > abs(WN.z) ? P.z : P.x;
        vec4 c1 = texture2D(uDetail, vec2(along * 0.21, P.y * 0.035));
        vec4 c2 = texture2D(uDetail, vec2(along * 0.09 + 0.4, P.y * 0.22));
        vec3 cliff = mix(vec3(0.036, 0.042, 0.050), vec3(0.120, 0.122, 0.122), c1.b * 0.6 + c2.r * 0.4) * (0.45 + 0.55 * smoothstep(0.0, 0.3, c1.g));
        diffuseColor.rgb = mix(cliff, ground, flatK) * mix(0.35, 1.0, vG.x);
        gBump = mix(c1.g * 0.35, d1.g * 0.05 + d2.g * 0.04 * (1.0 - shelf) + d3.a * 0.05 + shelf * 0.06, flatK);
        // teal seams in deep cracks, energy glow rising out of the chasm
        float seam = (1.0 - smoothstep(0.0, 0.055, d1.g)) * smoothstep(0.56, 0.68, texture2D(uDetail, P.zx * 0.019 + 0.6).r) * flatK * (1.0 - shelf);
        gEmis = vec3(0.05, 0.62, 0.58) * seam * 0.75;
        float deep = smoothstep(0.4, -9.0, P.y);
        gEmis += vec3(0.02, 0.42, 0.44) * deep * deep * (0.7 + 0.6 * d2.r) + vec3(0.05, 0.5, 0.5) * deep * (1.0 - smoothstep(0.0, 0.1, c1.g)) * (1.0 - flatK) * 0.7;
        // faction ground: living roots, or the survey grid shown while placing Helix structures
        vec4 zn = texture2D(uZone, P.xz / ${MAP.toFixed(1)});
        float inMap = step(0.0, P.x) * step(0.0, P.z) * step(P.x, ${MAP.toFixed(1)}) * step(P.z, ${MAP.toFixed(1)});
        float rootK = smoothstep(0.30, 0.62, zn.r + (d2.r - 0.5) * 0.45) * flatK * inMap;
        float vein = 1.0 - smoothstep(0.02, 0.14, texture2D(uDetail, P.xz * 0.095 + d2.r * 0.03).g);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.040, 0.048, 0.036), vec3(0.095, 0.115, 0.068), d2.r) + vein * vec3(0.05, 0.03, 0.055), rootK * 0.82);
        gEmis += vec3(0.36, 0.14, 0.66) * vein * rootK * (0.16 + 0.12 * sin(uTime * 1.3 + P.x * 0.35 + P.z * 0.27));
        float gx = min(abs(fract(P.x) - 0.5), abs(fract(P.z) - 0.5));
        gEmis += vec3(0.9, 0.55, 0.18) * zn.g * inMap * (smoothstep(0.46, 0.5, 0.5 - gx + 0.0) * 0.22 + 0.03);
        gBump += rootK * vein * 0.09;`)
      .replace('#include <normal_fragment_maps>', `
        { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); float hx = dFdx(gBump) * 1.6, hy = dFdy(gBump) * 1.6;
          vec3 r1 = cross(q1, normal), r2 = cross(normal, q0); float det = dot(q0, r1);
          normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2)); }`)
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>${SKY}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gEmis;')
      .replace('#include <opaque_fragment>', `
        if (uDebug > 0.5) { vec4 dbg = texture2D(uDebugTex, vW.xz / ${MAP.toFixed(1)}); outgoingLight = mix(outgoingLight, dbg.rgb, dbg.a); }
        #include <opaque_fragment>`);
  }, 'terrain');
  const group = new THREE.Group();
  const N = 5;
  // Even cell boundaries, so the half-resolution copy lines up with its neighbours.
  const cut = Array.from({ length: N + 1 }, (_, i) => Math.round(((n - 1) / 2) * (i / N)) * 2);
  for (let cj = 0; cj < N; cj++) for (let ci = 0; ci < N; ci++) {
    const full = cells(cut[ci], cut[ci + 1], cut[cj], cut[cj + 1], 1);
    const half = cells(cut[ci], cut[ci + 1], cut[cj], cut[cj + 1], 2);
    const c = new THREE.BufferGeometry();
    for (const k of ['position', 'aG', 'normal']) c.setAttribute(k, geo.getAttribute(k));
    c.setIndex(new THREE.BufferAttribute(new Uint32Array([...full, ...half]), 1));
    const box = new THREE.Box3();
    const p = new THREE.Vector3();
    for (const v of half) box.expandByPoint(p.fromArray(pos, v * 3));
    c.boundingBox = box.expandByScalar(1);
    c.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(c, mat);
    m.receiveShadow = m.castShadow = true;
    m.name = 'terrain';
    m.onBeforeShadow = () => c.setDrawRange(full.length, half.length);
    m.onAfterShadow = () => (detail.simple ? c.setDrawRange(full.length, half.length) : c.setDrawRange(0, full.length));
    m.onBeforeRender = () => m.onAfterShadow(null!, null!, null!, null!, null!, null!, null!);
    group.add(m);
  }
  return group;
}

function instanced(scene: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, items: { m: THREE.Matrix4; c?: THREE.Color }[], cast = true): THREE.InstancedMesh | null {
  if (!items.length) return null;
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  items.forEach((t, i) => { mesh.setMatrixAt(i, t.m); if (t.c) mesh.setColorAt(i, t.c); });
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  mesh.computeBoundingSphere();
  scene.add(mesh);
  return mesh;
}

const mtx = (x: number, y: number, z: number, ry: number, sx: number, sy: number, sz: number, rx = 0, rz = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

/** Splits scattered props into map quadrants so frustum culling has something to cull. */
function byChunk<T extends { m: THREE.Matrix4 }>(items: T[], add: (chunk: T[]) => void, size = 54): void {
  const m = new Map<string, T[]>();
  for (const t of items) {
    const k = `${Math.floor(t.m.elements[12] / size)},${Math.floor(t.m.elements[14] / size)}`;
    (m.get(k) ?? m.set(k, []).get(k)!).push(t);
  }
  for (const c of m.values()) add(c);
}

export function buildTerrain(scene: THREE.Object3D): { root: THREE.Group; mist: THREE.Mesh } {
  const root = new THREE.Group();
  scene.add(root);
  const S = 512;
  const detail = new THREE.DataTexture(detailTexture(S), S, S, THREE.RGBAFormat);
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  detail.magFilter = THREE.LinearFilter;
  detail.minFilter = THREE.LinearMipmapLinearFilter;
  detail.generateMipmaps = true;
  detail.anisotropy = 8;
  detail.needsUpdate = true;
  shared.uDetail.value = detail;
  root.add(terrainMesh(0.5));

  // ── basalt columns along every cliff line ──
  const hex = new THREE.CylinderGeometry(1, 1.04, 1, 6, 1).toNonIndexed();
  hex.translate(0, 0.5, 0);
  hex.computeVertexNormals();
  const columnMat = worldMaterial(new THREE.MeshLambertMaterial(), (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>${SKY}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uDetail;').replace('#include <color_fragment>', `#include <color_fragment>
      { vec4 a = texture2D(uDetail, vec2((vW.x + vW.z) * 0.3, vW.y * 0.12)); vec4 b = texture2D(uDetail, vW.xz * 0.4);
        diffuseColor.rgb *= 0.62 + 0.55 * mix(a.r, b.a, 0.4); }`).replace('#include <emissivemap_fragment>', `
      { float deep = smoothstep(0.0, -9.0, vW.y); totalEmissiveRadiance += vec3(0.02, 0.40, 0.42) * deep * deep; }`);
  }, 'column');
  const cols: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const crystals: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const dens = 1;
  const f = map.flags;
  for (let j = 1; j < MAP - 1; j++) for (let i = 1; i < MAP - 1; i++) {
    const k = j * MAP + i;
    if (!(f[k] & F_BLOCK)) continue;
    let hi = -99;
    let lo = 99;
    let gx = 0;
    let gz = 0;
    let chasm = false;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const q = (j + dj) * MAP + i + di;
      const v = f[q] & F_CHASM ? -1.4 : map.level[q];
      if (f[q] & F_CHASM) chasm = true;
      if (v > hi) hi = v;
      if (v < lo) lo = v;
      gx += v * di;
      gz += v * dj;
    }
    const drop = hi - lo;
    const r0 = hash2(i, j, 3);
    if (drop < 0.4) {
      // interior of rock masses and the rim: scattered stumps
      if (r0 > 0.86 * (2 - dens)) cols.push({ m: mtx(i + 0.5, groundAt(i + 0.5, j + 0.5) - 1.2, j + 0.5, r0 * 9, 0.5 + r0 * 0.5, 1.4 + hash2(i, j, 5) * 1.3, 0.5 + r0 * 0.5), c: new THREE.Color().setScalar(0.10 + hash2(i, j, 6) * 0.08) });
      continue;
    }
    const n = 1 + (hash2(i, j, 4) < 0.55 * dens ? 1 : 0);
    const gl = Math.hypot(gx, gz) || 1;
    for (let a = 0; a < n; a++) {
      const ox = (hash2(i, j, 10 + a) - 0.5) * 0.8;
      const oz = (hash2(i, j, 20 + a) - 0.5) * 0.8;
      const rad = 0.42 + hash2(i, j, 30 + a) * 0.34;
      // Taller toward the high side; caps never poke far above the plateau they hold up.
      const lean = ((ox * gx + oz * gz) / gl + 0.55) / 1.1;
      const top = (lo + drop * Math.min(1.03, 0.45 + lean * 0.6)) * LEVEL_H + (hash2(i, j, 40 + a) - 0.7) * 0.7;
      const base = lo * LEVEL_H - (chasm ? 5 : 1);
      const x = i + 0.5 + ox;
      const z = j + 0.5 + oz;
      const tone = 0.075 + hash2(i, j, 50 + a) * 0.075 + Math.max(0, hi) * 0.008;
      const warm = vnoise(i * 0.09, j * 0.09, 999, 8);
      cols.push({ m: mtx(x, base, z, hash2(i, j, 60 + a) * 1.05, rad, Math.max(0.5, top - base), rad, 0.03 * (ox), 0.03 * oz), c: new THREE.Color(tone * (1 + warm * 0.16), tone * 1.02, tone * (1.16 - warm * 0.2)) });
    }
    // crystalline seams at some cliff feet; symmetrical topology, asymmetrical dressing
    const cn = vnoise(i * 0.16, j * 0.16, 999, 12);
    if (cn > 0.66 && hash2(i, j, 70) < 0.42 * dens) {
      const x = i + 0.5 - (gx / gl) * 0.9;
      const z = j + 0.5 - (gz / gl) * 0.9;
      const y = Math.max(-3, groundAt(x, z)) - 0.15;
      for (let a = 0; a < 3; a++) crystals.push({ m: mtx(x + (hash2(i, j, 71 + a) - 0.5) * 0.9, y, z + (hash2(i, j, 75 + a) - 0.5) * 0.9, r0 * 7 + a, 0.6 + hash2(i, j, 79 + a) * 0.8, 0.5 + hash2(i, j, 83 + a) * 1.1, 0.6 + hash2(i, j, 79 + a) * 0.8, (hash2(i, j, 87 + a) - 0.5) * 0.9, (hash2(i, j, 91 + a) - 0.5) * 0.9), c: new THREE.Color(0.05, 0.34 + 0.2 * cn, 0.36) });
    }
  }
  byChunk(cols, (c) => { const m = instanced(root, hex, columnMat, c as never); if (m) { m.name = 'column'; } });

  const crystalGeo = (() => { const b = new THREE.CylinderGeometry(0.16, 0.12, 0.8, 5); b.translate(0, 0.4, 0); const c = new THREE.ConeGeometry(0.16, 0.36, 5); c.translate(0, 0.98, 0); return merge([b.toNonIndexed(), c.toNonIndexed()]); })();
  const crystalMat = worldMaterial(new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0.1, emissive: new THREE.Color(0.02, 0.32, 0.32), emissiveIntensity: 0.55 }), undefined, 'crystal');
  byChunk(crystals, (c) => instanced(root, crystalGeo, crystalMat, c as never, false));

  // ── brush: glassy reeds that sway ──
  const blade = (() => {
    const out: THREE.BufferGeometry[] = [];
    for (let a = 0; a < 4; a++) {
      const c = new THREE.ConeGeometry(0.075, 1.5 + (a % 2) * 0.5, 3, 3);
      c.translate(0, 0.75 + (a % 2) * 0.25, 0);
      c.rotateX(0.16 + a * 0.04);
      c.rotateY(a * 1.7);
      c.translate(Math.sin(a * 1.9) * 0.2, 0, Math.cos(a * 1.9) * 0.2);
      out.push(c.toNonIndexed());
    }
    return merge(out);
  })();
  const reeds: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const per = 3;
  for (let j = 0; j < MAP; j++) for (let i = 0; i < MAP; i++) if (f[j * MAP + i] & F_BRUSH) for (let a = 0; a < per; a++) {
    const x = i + hash2(i, j, 100 + a);
    const z = j + hash2(i, j, 110 + a);
    const h = 0.75 + hash2(i, j, 120 + a) * 0.6;
    const t = hash2(i, j, 130 + a);
    reeds.push({ m: mtx(x, groundAt(x, z) - 0.05, z, t * 6.3, 1.05, h, 1.05), c: new THREE.Color(0.05 + t * 0.05, 0.16 + t * 0.12, 0.17 + t * 0.09) });
  }
  const reedMat = worldMaterial(new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide }), (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 o = instanceMatrix * vec4(0.0,0.0,0.0,1.0); float w = position.y * position.y * 0.05; transformed.x += sin(uTime * 1.2 + o.x * 0.5 + o.z * 0.3) * w; transformed.z += cos(uTime * 0.9 + o.z * 0.6) * w; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n');
  }, 'reed');
  byChunk(reeds, (c) => { const m = instanced(root, blade, reedMat, c.sort((a, b) => hash2(a.m.elements[12] * 64, a.m.elements[14] * 64, 7) - hash2(b.m.elements[12] * 64, b.m.elements[14] * 64, 7)) as never); if (m) { m.name = 'reed'; m.userData.all = m.count; } });

  // ── small stones break up flat ground ──
  const stones: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const stoneGeo = new THREE.IcosahedronGeometry(0.3, 0);
  stoneGeo.computeVertexNormals();
  for (let a = 0; a < 1500 * dens; a++) {
    const x = 4 + hash2(a, 1, 200) * (MAP - 8);
    const z = 4 + hash2(a, 2, 200) * (MAP - 8);
    if (flagAt(x, z) & (F_CHASM | F_BRIDGE | F_RAMP | F_BLOCK) || fbm(x * 0.07, z * 0.07, 999, 2, 77) < 0.47) continue;
    const s = 0.35 + hash2(a, 3, 200) ** 3 * 1.3;
    const t = 0.10 + hash2(a, 4, 200) * 0.12;
    stones.push({ m: mtx(x, groundAt(x, z) + 0.02, z, a, s, s * 0.6, s * (0.7 + hash2(a, 5, 200) * 0.6)), c: new THREE.Color(t, t * 1.02, t * 1.04) });
  }
  byChunk(stones, (c) => instanced(root, stoneGeo, columnMat, c as never, false));

  buildBridges(root);

  // ── luminous mist in the depths ──
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(420, 420, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { ...shared },
    vertexShader: 'varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW,1.0); }',
    fragmentShader: `varying vec3 vW; uniform sampler2D uDetail; uniform float uTime; ${`uniform sampler2D uFow; uniform float uFowOn;`}
      void main(){ vec2 p = vW.xz; float a = texture2D(uDetail, p*0.012 + vec2(uTime*0.004, uTime*0.0025)).r; float b = texture2D(uDetail, p*0.031 - vec2(uTime*0.007, -uTime*0.003)).r;
        float e = texture2D(uDetail, p*0.02 + a*0.12 + uTime*0.002).g;
        float inside = step(0.0,p.x)*step(0.0,p.y)*step(p.x,${MAP.toFixed(1)})*step(p.y,${MAP.toFixed(1)});
        float m = smoothstep(0.32, 0.74, a*0.6 + b*0.5);
        vec3 c = mix(vec3(0.004,0.035,0.045), vec3(0.02,0.25,0.26), m) + vec3(0.2,1.0,0.92) * pow(1.0 - smoothstep(0.0,0.14,e), 2.0) * m * 0.75;
        vec2 d = max(vec2(0.0), max(-p, p - ${MAP.toFixed(1)})); float far = length(d);
        c = mix(c * 0.9, vec3(0.006,0.022,0.03) + c * 0.12, smoothstep(0.0, 26.0, far) * (1.0 - inside));
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  mist.position.set(MAP / 2, -8.6, MAP / 2);
  root.add(mist);
  return { root, mist };
}

function merge(gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  for (const g of gs) pos.push(...(g.getAttribute('position').array as Float32Array));
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  o.computeVertexNormals();
  return o;
}

/** Two service bridges. Neutral engineering: heavier than anything either faction builds. */
function buildBridges(root: THREE.Object3D): void {
  const k = new Kit();
  const L = 22;
  for (let i = 0; i < 11; i++) {
    const z = -L / 2 + 1 + i * 2;
    k.mat(i % 2 ? '#5a5f60' : '#666b6a', { r: 0.8, m: 0.25 }).box(9, 0.36, 1.9, 0, -0.18, z, 0, 0, 0, 0.06);
    k.mat('#33383b', { r: 0.7, m: 0.5 }).box(1.2, 0.04, 1.3, 2.4, 0.02, z).box(1.2, 0.04, 1.3, -2.4, 0.02, z);
  }
  k.mirror((s) => {
    k.mat('#474d50', { r: 0.6, m: 0.5 }).box(0.5, 0.7, L, s * 4.45, 0.05, 0, 0, 0, 0, 0.1);
    k.mat('#2d3235', { r: 0.6, m: 0.6 }).box(0.7, 1.2, L - 1, s * 3.6, -0.9, 0, 0, 0, 0, 0.12);
    for (let i = 0; i < 6; i++) k.mat('#ffcf8a', { e: 2.2 }).box(0.16, 0.1, 0.5, s * 4.45, 0.45, -L / 2 + 2 + i * 3.6, 0, 0, 0, 0.02);
    for (let i = 0; i < 4; i++) k.mat('#33393c', { r: 0.7, m: 0.4 }).box(0.5, 6.5, 0.7, s * 3.4, -4.2, -7.5 + i * 5, i % 2 ? 0.35 : -0.35, 0, 0, 0.1);
  });
  const g = k.build();
  const mat = worldMaterial(new THREE.MeshStandardMaterial({}), (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCol; attribute vec4 aMat; varying vec3 vCol; varying vec4 vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCol = aCol; vMat = aMat;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol; varying vec4 vMat; uniform sampler2D uDetail;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vCol * (0.5 + 0.8 * texture2D(uDetail, vW.xz * 0.35).a) * 0.6;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vCol * vMat.z;');
  }, 'bridge');
  for (const s of [-46, 46]) {
    const m = new THREE.Mesh(g, mat);
    const c = MAP / 2 + s * Math.SQRT1_2;
    m.position.set(c, LEVEL_H + 0.1, c);
    m.rotation.y = -Math.PI / 4;
    m.castShadow = m.receiveShadow = true;
    // Deck is drawn with the ground so selection rings and order marks stay on top of it.
    m.renderOrder = 0;
    root.add(m);
  }
}
