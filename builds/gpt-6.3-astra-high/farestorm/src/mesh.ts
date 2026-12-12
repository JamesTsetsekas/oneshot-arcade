import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
export type V = [number, number, number]
export const vec = (p: V) => new Vector3(...p)
export const tau = Math.PI * 2
export const rgb = (c: string): V => [
  parseInt(c.slice(1, 3), 16) / 255,
  parseInt(c.slice(3, 5), 16) / 255,
  parseInt(c.slice(5, 7), 16) / 255,
]
export function paint(scene: Scene, sky = false) {
  const m = new ShaderMaterial(
    sky ? 'sky' : 'vinyl',
    scene,
    {
      vertexSource: `precision highp float;
 attribute vec3 position;attribute vec4 color;uniform mat4 world,worldViewProjection;
 varying vec3 pos; varying vec4 col;
 void main(){pos=(world*vec4(position,1.)).xyz;col=color;gl_Position=worldViewProjection*vec4(position,1.);}`,
      fragmentSource:
        `precision highp float;
 varying vec3 pos; varying vec4 col; uniform vec3 eye; uniform float time;
 float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 p){vec2 i=floor(p),w=fract(p);w=w*w*(3.-2.*w);return mix(mix(hash(i),hash(i+vec2(1,0)),w.x),mix(hash(i+vec2(0,1)),hash(i+1.),w.x),w.y);}
 void main(){
 vec3 v=pos-eye;vec3 d=normalize(v);float l=length(v);
 vec3 sun=normalize(vec3(.64,.39,.69));
 float light=max(0.,dot(sun,d));
 vec3 haze=vec3(.70,.922,1.)+pow(light,6.)*vec3(.29,.066,-.04);
 ` +
        (sky
          ? `
 float y=max(d.y,0.);
 vec3 c=mix(haze,vec3(.045,.565,.94),smoothstep(-.065,.48,y));
 c=mix(c,vec3(.09,.34,.87),smoothstep(.45,.98,y));
 if(d.y>.018){
 vec2 p=d.xz/(d.y+.04)*1.65+vec2(1.5,time*.009);
 float f=noise(p)*.59+noise(p*2.25)*.25+noise(p*5.)*.11+noise(p*12.)*.05;
 float f0=smoothstep(.57,.59,f)*smoothstep(.015,.17,y);
 c=mix(c,mix(vec3(.86,.946,1.),vec3(1.,.998,.96),smoothstep(.588,.68,f)),f0);
 }
 c+=pow(light,20.)*.14+pow(light,440.)*.65+smoothstep(.998,.9985,light);
 gl_FragColor=vec4(c,1.);`
          : `
 vec3 c=col.rgb;
 if(col.a<.15){
 vec2 p=pos.xz*vec2(.5,1.9);
 float v=noise(p+time*.6)*.44+noise(p*.21-time*.35)*.56;
 c=mix(vec3(.01,.49,.8),vec3(.09,.9,.86),v)+smoothstep(.725,.75,v)*.48;
 }else if(col.a<.45){
 float grain=hash(floor(pos.xz*30.))-.5;
 c+=grain*.037+noise(pos.xz*.48)*.021;
 }
 float fog=1.-exp(-.00205*max(0.,l-16.)*smoothstep(-120.,175.,l));
 gl_FragColor=vec4(mix(c,haze,fog),1.);`) +
        `}`,
    },
    {
      attributes: ['position', 'color'],
      uniforms: ['world', 'worldViewProjection', 'eye', 'time'],
    },
  )
  m.backFaceCulling = false
  return m
}
export class Geo {
  pos: number[] = []
  colors: number[] = []
  ind: number[] = []
  face(pts: V[], c: string, k = 1, mat = 1) {
    const [r, g, b] = rgb(c),
      s = this.pos.length / 3
    for (let i = 0; i < pts.length; i++) {
      this.pos.push(...pts[i])
      this.colors.push(
        r * k,
        g * k + b * 0.024 * (1 - k),
        b * (k * 0.75 + 0.25),
        mat,
      )
      if (i >= 2) this.ind.push(s, s + i - 1, s + i)
    }
  }
  flat(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    c: string,
    mat = 1,
  ) {
    this.face(
      [
        [x - w / 2, y, z - d / 2],
        [x + w / 2, y, z - d / 2],
        [x + w / 2, y, z + d / 2],
        [x - w / 2, y, z + d / 2],
      ],
      c,
      1,
      mat,
    )
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    all = true,
  ) {
    const l = x - w / 2,
      r = x + w / 2,
      b = y - h / 2,
      t = y + h / 2,
      n = z - d / 2,
      f = z + d / 2
    this.face(
      [
        [l, t, n],
        [r, t, n],
        [r, t, f],
        [l, t, f],
      ],
      c,
      1.08,
    )
    this.face(
      [
        [l, b, n],
        [r, b, n],
        [r, t, n],
        [l, t, n],
      ],
      c,
      0.83,
    )
    this.face(
      [
        [l, b, f],
        [r, b, f],
        [r, t, f],
        [l, t, f],
      ],
      c,
      0.73,
    )
    this.face(
      [
        [r, b, n],
        [r, b, f],
        [r, t, f],
        [r, t, n],
      ],
      c,
      1,
    )
    this.face(
      [
        [l, b, n],
        [l, b, f],
        [l, t, f],
        [l, t, n],
      ],
      c,
      0.68,
    )
    if (all) this.flat(x, b, z, w, d, c)
  }
  beam(a: V, b: V, r: number, c: string, n = 6, end = r) {
    const ax = vec(a),
      bx = vec(b),
      dir = bx.subtract(ax).normalize()
    const x = Vector3.Cross(
        dir,
        Math.abs(dir.y) > 0.96 ? Vector3.Right() : Vector3.Up(),
      ).normalize(),
      y = Vector3.Cross(x, dir)
    const v: V[] = [],
      w: V[] = []
    for (let i = 0; i < n; i++) {
      const p = x
        .scale(Math.cos((i * tau) / n))
        .add(y.scale(Math.sin((i * tau) / n)))
      v.push(ax.add(p.scale(r)).asArray() as V)
      w.push(bx.add(p.scale(end)).asArray() as V)
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      this.face(
        [v[i], v[j], w[j], w[i]],
        c,
        0.85 + 0.16 * Math.cos((i * tau) / n),
      )
    }
    this.face(v, c, 0.8)
    this.face(w, c)
  }
  oval(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    c: string,
    n = 12,
  ) {
    this.face(
      Array.from(
        { length: n },
        (_, i) =>
          [
            x + w * Math.sin((i * tau) / n),
            y,
            z + d * Math.cos((i * tau) / n),
          ] as V,
      ),
      c,
    )
  }
  ring(
    x: number,
    y: number,
    z: number,
    r: number,
    w: number,
    c: string,
    n = 52,
    dashed = false,
  ) {
    const v = (i: number, d: number): V => [
      x + d * Math.sin((i * tau) / n),
      y,
      z + d * Math.cos((i * tau) / n),
    ]
    for (let i = 0; i < n; i++)
      if (!dashed || i % 4 !== 0)
        this.face([v(i, r), v(i + 1, r), v(i + 1, r - w), v(i, r - w)], c)
  }
  mesh(name: string, m: ShaderMaterial) {
    const mesh = new Mesh(name, m.getScene()),
      data = new VertexData()
    data.positions = this.pos
    data.indices = this.ind
    data.colors = this.colors
    data.applyToMesh(mesh)
    mesh.material = m
    mesh.isPickable = false
    return mesh
  }
}
// Small hand-cut display alphabet for cab badges and building signs.
const glyphs: Record<string, string> = {
  A: '25755',
  B: '65656',
  C: '34443',
  D: '65556',
  E: '74747',
  F: '74744',
  G: '34553',
  H: '55755',
  I: '72227',
  J: '11152',
  K: '55655',
  L: '44447',
  M: '57755',
  N: '67775',
  O: '25552',
  P: '65644',
  Q: '25573',
  R: '65765',
  S: '74217',
  T: '72222',
  U: '55557',
  V: '55552',
  W: '55775',
  X: '55255',
  Y: '55222',
  Z: '71247',
  '0': '75557',
  '1': '26227',
  '2': '71747',
  '3': '71717',
  '4': '55711',
  '5': '74717',
  '6': '64757',
  '7': '71111',
  '8': '75757',
  '9': '75713',
  '-': '00700',
}
export function sign(
  g: Geo,
  text: string,
  x: number,
  y: number,
  z: number,
  s: number,
  c: string,
  side = 0,
) {
  for (let i = 0; i < text.length; i++)
    for (let j = 0; j < 5; j++)
      for (let a = 0; a < 3; a++) {
        if (+(glyphs[text[i]]?.[j] ?? 0) & (4 >> a)) {
          const u = (i * 4 + a + 1 - text.length * 2) * s,
            v = y + (2 - j) * s
          const f = (k: number, h: number): V =>
            side ? [x, v + h, z + side * (u + k)] : [x + u + k, v + h, z]
          const r = s * 0.506
          g.face([f(-r, -r), f(-r, r), f(r, r), f(r, -r)], c)
        }
      }
}
