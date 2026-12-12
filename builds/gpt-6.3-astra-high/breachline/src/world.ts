import { Geo, v, V, Scene, rgb, material, cyan, metal, dark, orange, white, yellow, seeded } from './geo'
import { walls } from './data'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import '@babylonjs/core/Shaders/default.vertex'
import '@babylonjs/core/Shaders/default.fragment'

function sky(scene: Scene) {
  const g = new Geo()
  g.box(0, 0, 0, 600, 600, 600, 'ffffff')
  const m = g.mesh(scene, material(scene, 'void'))
  const shader = new ShaderMaterial(
    'weather',
    scene,
    {
      vertexSource: `precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 direction;
 void main(){direction=position;gl_Position=worldViewProjection*vec4(position,1.);}`,
      fragmentSource: `precision highp float; varying vec3 direction;
 float rand(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(rand(i),rand(i+vec2(1,0)),u.x),mix(rand(i+vec2(0,1)),rand(i+1.),u.x),u.y);}
 void main(){vec3 d=normalize(direction);float y=max(.0,d.y);
 vec3 air=mix(vec3(.89,.955,1.),vec3(.11,.52,.83),pow(smoothstep(.0,.66,y),.45));
 vec2 uv=d.xz/(.09+y)*2.35;
 float n=0.,amp=.55;
 for(int i=0;i<6;i++){n+=noise(uv)*amp;uv=mat2(1.7,1.1,-1.1,1.7)*uv;amp*=.49;}
 float cloud=smoothstep(.48,.68,n)*smoothstep(.01,.13,y);
 air=mix(air,mix(vec3(.78,.85,.92),vec3(1.),smoothstep(.57,.77,n)),cloud);
 float light=max(0.,dot(d,normalize(vec3(-.57,.85,-.38))));
 gl_FragColor=vec4(air+vec3(1.,.86,.7)*(pow(light,10.)*.19+pow(light,400.)*.9),1.);}`,
    },
    { attributes: ['position'], uniforms: ['worldViewProjection'] },
  )
  shader.backFaceCulling = false
  m.material = shader
  m.infiniteDistance = true
}
export function environment(scene: Scene) {
  sky(scene)
  const hemi = new HemisphericLight('bounce', v(0, 1, 0), scene)
  hemi.diffuse = rgb('d6edff')
  hemi.groundColor = rgb('abafc0')
  hemi.intensity = 0.84
  const sun = new DirectionalLight('sun', v(0.57, -0.85, 0.38).normalize(), scene)
  sun.position = v(-55, 82, -37)
  sun.intensity = 1.08
  sun.diffuse = rgb('fff0d3')
  sun.shadowMinZ = 30
  sun.shadowMaxZ = 180
  sun.shadowFrustumSize = 132
  const shadows = new ShadowGenerator(2048, sun)
  shadows.usePercentageCloserFiltering = true
  shadows.filteringQuality = ShadowGenerator.QUALITY_LOW
  shadows.bias = 0.00064
  shadows.normalBias = 0.075
  shadows.darkness = 0.08
  const map = shadows.getShadowMap()!
  map.refreshRate = 0
  scene.fogMode = Scene.FOGMODE_LINEAR
  scene.fogStart = 12
  scene.fogEnd = 149
  scene.fogColor = rgb('c4dfed')
  const mat = material(scene, 'aggregate', 0.035),
    plain = material(scene, 'enamel')
  const rand = seeded(942)
  const noise = new DynamicTexture('aggregate', 512, scene, true)
  const ctx = noise.getContext() as CanvasRenderingContext2D
  ctx.fillStyle = '#eeeeee'
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 95000; i++) {
    const l = rand() * 110 + 140
    ctx.fillStyle = 'rgba(' + l + ',' + l + ',' + l + ',.22)'
    ctx.fillRect(rand() * 512, rand() * 512, rand() * 2 + 1, rand() * 2 + 1)
  }
  for (let i = 0; i < 550; i++) {
    ctx.fillStyle = 'rgba(65,55,48,.04)'
    ctx.fillRect(rand() * 512, rand() * 512, rand() * 10, rand() * 24)
  }
  noise.wrapU = noise.wrapV = 1
  noise.update()
  mat.diffuseTexture = noise
  const signs = material(scene, 'wayfinding', 0.02),
    atlas = new DynamicTexture('print', { width: 2048, height: 2048 }, scene, true)
  const labels = new Geo(),
    ct = atlas.getContext() as CanvasRenderingContext2D
  const ids = new Map<string, number>()
  function sign(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rot: number,
    label: string,
    bg = dark,
    ink = 'ffffff',
  ) {
    const key = label + bg + ink,
      id = ids.get(key) ?? ids.size
    ids.set(key, id)
    const col = id % 4,
      row = Math.floor(id / 4)
    ct.save()
    ct.translate(col * 512, row * 128)
    ct.fillStyle = '#' + bg
    ct.fillRect(0, 0, 512, 128)
    ct.font = '900 94px Arial'
    ct.textBaseline = 'middle'
    ct.textAlign = 'center'
    ct.fillStyle = '#' + ink
    ct.fillText(label, 256, 68, 465)
    ct.restore()
    const p = v(x, y, z),
      a = v(Math.cos(rot), 0, -Math.sin(rot)).scale(w / 2),
      b = v(0, h / 2, 0)
    const l = col / 4 + 0.002,
      r = l + 0.246,
      t = 1 - row / 16 - 0.001,
      f = t - 0.0605
    labels.face(
      p.subtract(a).subtract(b),
      p.add(a).subtract(b),
      p.add(a).add(b),
      p.subtract(a).add(b),
      'ffffff',
      v(-Math.sin(rot), 0, -Math.cos(rot)),
      1,
      [l, f, r, f, r, t, l, t],
    )
  }
  const land = new Geo(),
    g = new Geo(),
    props = new Geo(),
    back = new Geo()
  land.box(0, -0.36, 0, 78, 0.72, 96, 'adb1af')
  // poured apron, inset service channels and lane paint
  for (let i = -46; i <= 46; i += 4) land.box(0, 0.003, i, 76, 0.005, 0.023, '787f82')
  for (let i = -36; i <= 36; i += 4) land.box(i, 0.003, 0, 0.023, 0.004, 94, '787f82')
  for (const side of [-1, 1]) {
    for (const x of [8, 23, 34]) {
      land.box(side * x, 0.008, 0, 0.14, 0.008, 92, x === 23 ? white : yellow)
      for (let i = -44; i < 46; i += 4) land.box(side * (x + 0.32), 0.008, i, 0.085, 0.008, 1.85, white)
    }
    for (let i = -38; i < 38; i += 12) {
      land.box(i, 0.013, side * 11, 8, 0.006, 0.15, white)
      land.box(i, 0.014, side * 29, 10, 0.006, 0.12, yellow)
    }
    for (let j = 0; j < 4; j++) {
      const z = side * (26 + j * 1.32)
      land.beam(v(-1, 0.018, z), v(0.25, 0.018, z - side * 0.63), 0.32, white, 0.009)
      land.beam(v(1.5, 0.018, z), v(0.25, 0.018, z - side * 0.63), 0.32, white, 0.009)
    }
  }
  for (let i = 0; i < 1200; i++)
    land.box(
      rand() * 74,
      0.008,
      rand() * 92,
      0.04 + rand() * 0.7,
      0.002,
      rand() * 0.09,
      '93989a',
      rand() * 6,
    )
  for (const { x, z, w, d, h, kind, id } of walls) {
    const color = id % 3 === 0 ? 'ce5825' : id % 3 === 1 ? '197997' : 'e2e1cd'
    if (kind === 'rim') {
      g.box(x, h / 2, z, w, h, d, '919b9c')
      g.box(x, h, z, w + 0.07, 0.16, d + 0.07, white)
      for (let k = 1; k < Math.max(w, d); k += 4) {
        const a = x + (w > d ? k - w / 2 : 0),
          b = z + (d > w ? k - d / 2 : 0)
        g.box(a, h + 0.43, b, 0.1, 0.94, 0.1, metal)
      }
      g.box(x, h + 0.88, z, w > d ? w : 0.09, 0.09, d > w ? d : 0.09, yellow)
      continue
    }
    // local shadow skirt
    land.box(x, 0.018, z, w + 0.56, 0.015, d + 0.56, '838888')
    land.box(x, 0.029, z, w + 0.23, 0.012, d + 0.23, '636d70')
    if (kind === 'tank') {
      g.rod(v(x, 0, z), v(x, h, z), 2.55, white, 24)
      for (const f of [0.2, 0.7, 0.8, 1])
        g.rod(v(x, h * f - 0.18, z), v(x, h * f, z), 2.6, f === 0.7 ? orange : metal, 24)
      continue
    }
    if (kind === 'crate' || kind === 'cargo') {
      const small = kind === 'crate',
        c = small ? '74827c' : color
      g.box(x, h / 2, z, w, h, d, c)
      for (const s of [-1, 1]) {
        for (const f of [0.08, h - 0.08]) {
          g.box(x, f, z + (s * d) / 2, w + 0.06, 0.14, 0.09, dark)
          g.box(x + (s * w) / 2, f, z, 0.09, 0.14, d + 0.06, dark)
        }
        for (let j = -w / 2 + 0.1; j < w / 2; j += small ? 1.25 : 0.41)
          g.box(x + j, h / 2, z + (s * d) / 2, small ? 0.127 : 0.098, h - 0.1, 0.073, small ? dark : c)
        for (let j = -d / 2 + 0.1; j < d / 2; j += small ? 1.25 : 0.41)
          g.box(x + (s * w) / 2, h / 2, z + j, 0.073, h - 0.1, small ? 0.127 : 0.098, small ? dark : c)
        g.box(x + s * (w / 2 - 0.19), h + 0.02, z, 0.14, 0.055, d + 0.07, dark)
        sign(
          x,
          h * 0.62,
          z + s * (d / 2 + 0.055),
          small ? 1.05 : 2.35,
          small ? 0.27 : 0.61,
          s > 0 ? Math.PI : 0,
          small ? '▲  LIFT' : 'K–17  //',
          small ? yellow : dark,
          small ? dark : white,
        )
        if (!small)
          sign(x + s * (w / 2 + 0.05), h * 0.62, z, 2, 0.6, (-s * Math.PI) / 2, 'FREIGHT', dark)
      }
      continue
    }
    const stripe = kind === 'dish' ? orange : id % 3 === 0 ? '1484a1' : 'f26829'
    g.box(x, h * 0.5, z, w, h, d, white)
    g.box(x, 0.54, z, w + 0.15, 1.08, d + 0.15, '536472')
    g.box(x, 1.18, z, w + 0.17, 0.11, d + 0.17, stripe)
    g.box(x, h - 0.87, z, w + 0.07, 1.28, d + 0.07, stripe)
    g.box(x, h - 0.03, z, w + 0.38, 0.28, d + 0.38, dark)
    g.box(x, h + 0.14, z, w + 0.26, 0.09, d + 0.26, white)
    for (let j = 0; j < 4; j++) {
      const rot = (j * Math.PI) / 2,
        a = Math.cos(rot),
        b = Math.sin(rot),
        W = j % 2 ? d : w,
        D = j % 2 ? w : d
      const at = (q: number, t: number) => [x + q * a - (D / 2 + t) * b, z - q * b - (D / 2 + t) * a]
      function panel(
        q: number,
        y: number,
        t: number,
        width: number,
        height: number,
        depth: number,
        c: string,
      ) {
        const [xx, zz] = at(q, t)
        g.box(xx, y, zz, width, height, depth, c, rot)
      }
      function mark(
        q: number,
        y: number,
        width: number,
        height: number,
        text: string,
        bg: string,
        ink = white,
      ) {
        const [xx, zz] = at(q, 0.119)
        sign(xx, y, zz, width, height, rot, text, bg, ink)
      }
      for (let t = -W / 2 + 0.12; t <= W / 2; t += 2.35)
        panel(t, h * 0.5, 0.039, 0.044, h - 0.25, 0.01, '7a878d')
      for (const s of [-1, 1]) panel(s * (W / 2 - 0.15), h * 0.5, 0.08, 0.21, h - 0.17, 0.19, 'b2bcc0')
      const code =
        kind === 'dish' ? 'K–17' : x < 0 ? 'OPS  0' + ((id % 6) + 1) : 'BAY  0' + ((id % 6) + 1)
      mark(-W * 0.2, h - 0.88, Math.min(3.65, W * 0.48), 1.05, code, stripe)
      mark(W * 0.33, h - 0.88, 1.25, 0.6, '❯❯', stripe)
      if (kind === 'dish') {
        mark(0, 2, 4, 0.75, 'RELAY  STATION', dark)
        continue
      }
      if ((id + j) % 2 === 0) {
        panel(-W * 0.18, 1.54, 0.091, 3.38, 3.08, 0.16, dark)
        panel(-W * 0.18, 1.46, 0.18, 3.04, 2.92, 0.07, '788a94')
        for (let y = 0.25; y < 2.91; y += 0.23) panel(-W * 0.18, y, 0.223, 3, 0.026, 0.02, '485965')
        for (const s of [-1, 1]) panel(-W * 0.18 + 1.63 * s, 0.64, 0.22, 0.105, 1.28, 0.12, yellow)
        panel(-W * 0.18, 3.15, 0.33, 3.85, 0.12, 0.78, dark)
        panel(-W * 0.18, 3.07, 0.36, 1.8, 0.06, 0.21, cyan)
        if (W > 7) mark(W * 0.28, 2.08, 1.75, 0.5, '⚠  480V', yellow, dark)
      } else {
        panel(0, 2.74, 0.078, W - 0.91, 1.14, 0.12, dark)
        for (let t = -W / 2 + 0.63; t < W / 2 - 1.2; t += 1.48) {
          panel(t + 0.65, 2.8, 0.146, 1.31, 0.87, 0.024, '29637a')
          panel(t + 0.65, 3.08, 0.164, 1.31, 0.21, 0.02, '47849a')
        }
        panel(0, 3.39, 0.19, W - 0.52, 0.15, 0.5, metal)
      }
      if (h > 5.6) {
        panel(0, 4.16, 0.1, W - 0.3, 0.13, 0.21, '8b9aa0')
        for (let k = 0; k < 4; k++) panel(W * 0.27, 4.49 + k * 0.13, 0.08, 2.46, 0.075, 0.11, metal)
      }
    }
    if (kind !== 'dish') {
      g.box(x, h + 0.71, z, w * 0.47, 1.34, d * 0.56, 'a8b4b6')
      for (let i = 0; i < 6; i++) g.box(x, h + 0.38 + i * 0.15, z - d * 0.28, w * 0.4, 0.088, 0.1, dark)
      for (const s of [-1, 1]) {
        for (let j = -w / 2; j < w / 2 + 0.1; j += 2)
          props.box(x + j, h + 0.61, z + s * (d / 2 - 0.22), 0.055, 1.09, 0.055, metal)
        props.box(x, h + 1.12, z + s * (d / 2 - 0.22), w, 0.065, 0.07, yellow)
      }
    }
  }

  function dish(base: V, r: number, yaw: number) {
    const axis = v(Math.sin(yaw) * 0.76, 0.65, -Math.cos(yaw) * 0.76).normalize()
    const i = V.Cross(axis, v(0, 1, 0)).normalize(),
      j = V.Cross(axis, i)
    const origin = base.add(v(0, r * 1.06, 0))
    const at = (f: number, t: number, depth = 0) =>
      origin
        .add(i.scale(Math.cos(t) * f * r))
        .add(j.scale(Math.sin(t) * f * r))
        .add(axis.scale((0.32 * f * f + depth) * r))
    const center = origin.add(axis.scale(r * 0.98))
    props.rod(base, origin, r * 0.29, '53636d', 16, r * 0.18)
    props.rod(base, base.add(v(0, r * 0.21, 0)), r * 0.43, orange, 16)
    for (const s of [-1, 1])
      props.beam(base.add(v(r * 0.44 * s, 0, 0)), origin.add(v(s * 0.1, 0, 0)), r * 0.134, white)
    for (let n = 0; n < 36; n++) {
      const a = (n * Math.PI) / 18,
        b = ((n + 1) * Math.PI) / 18
      for (let k = 0; k < 8; k++) {
        const t = k / 8,
          u = t + 0.125,
          c = k === 7 && n % 6 < 2 ? orange : n % 2 ? 'dae2e4' : 'f9f9ed'
        props.face(at(t, a), at(u, a), at(u, b), at(t, b), c)
        props.face(at(t, b, -0.018), at(u, b, -0.018), at(u, a, -0.018), at(t, a, -0.018), '8197a1')
        if (n % 3 === 0) props.beam(at(t, a, -0.026), at(u, a, -0.026), r * 0.023, dark)
      }
      props.beam(at(1, a), at(1, b), r * 0.026, white)
      if (n % 9 === 0) props.rod(at(0.92, a), center, r * 0.013, dark)
    }
    props.rod(center, center.add(axis.scale(r * 0.18)), r * 0.093, orange, 12, r * 0.061)
    props.rod(origin, origin.add(axis.scale(r * 0.16)), r * 0.13, metal)
  }
  dish(v(-2, 4.15, 0), 7.85, 0.48)
  dish(v(-29, 4.85, -12), 2.9, 1.29)
  dish(v(28, 4.85, 12), 2.9, 3.56)
  function tower(x: number, z: number, h: number) {
    for (let n = 0; n < 10; n++) {
      const width = 1.5 - n * 0.115,
        y = (h * n) / 10,
        c = n % 2 ? white : 'e84219'
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          const p = v(x + width * sx, y, z + width * sz)
          props.beam(p, v(x + (width - 0.115) * sx, y + h * 0.1, z + (width - 0.115) * sz), 0.138, c)
          props.beam(p, v(x - (width - 0.115) * sx, y + h * 0.1, z + (width - 0.115) * sz), 0.071, c)
          props.beam(p, v(x + width * sx, y, z - width * sz), 0.095, c)
        }
      if (n === 6 || n === 8) {
        props.box(x, y, z, 2.85, 0.22, 2.85, metal)
        props.rod(v(x, y + 1, z - 0.87), v(x, y + 1, z - 1.58), 0.76, white, 16)
        props.box(x + 1.18, y + 1.52, z, 0.3, 2.8, 0.5, white)
      }
    }
    props.rod(v(x, h, z), v(x, h + 3, z), 0.058, metal)
    props.box(x, h + 3, z, 0.23, 0.26, 0.23, orange)
  }
  tower(16, 30, 23)
  tower(-25, -32, 26)
  tower(40, -3, 21)
  tower(-14, 48, 22)
  for (const s of [-1, 1]) {
    for (const x of [-33, 33]) {
      const z = 18 * s
      props.rod(v(x, 0, z), v(x, 10, z), 0.11, dark)
      props.box(x, 10, z, 3, 0.33, 0.42, dark)
      for (let i = -1; i <= 1; i++) props.box(x + i, 10, z, 0.86, 0.25, 0.45, white)
    }
    for (let k = 0; k < 3; k++) {
      const p = (t: number) =>
        v(s * (14 + 15 * t), 7.9 - 2.25 * Math.sin(t * Math.PI) + 0.24 * k, s * (19 - 29 * t) + k * 0.23)
      for (let j = 0; j < 18; j++) props.beam(p(j / 18), p((j + 1) / 18), 0.038, dark)
    }
  }
  back.box(0, -4, 0, 360, 1, 360, '148498')
  for (let k = 0; k < 68; k++) {
    const a = rand() * 6.28,
      l = 72 + rand() * 65,
      h = rand() * 18 + 3
    const x = Math.sin(a) * l,
      z = Math.cos(a) * l
    back.rod(v(x, -7, z), v(x + rand() * 9, h, z), 16 + rand() * 13, '486775', 7, rand() * 6 + 1)
  }
  atlas.update()
  signs.diffuseTexture = atlas
  for (const [geo, m] of [
    [land, mat],
    [g, mat],
    [props, plain],
    [labels, signs],
    [back, plain],
  ] as const) {
    const mesh = geo.mesh(scene, m)
    mesh.receiveShadows = geo !== back
    mesh.freezeWorldMatrix()
    if (geo === g || geo === props) shadows.addShadowCaster(mesh)
  }
  return shadows
}
