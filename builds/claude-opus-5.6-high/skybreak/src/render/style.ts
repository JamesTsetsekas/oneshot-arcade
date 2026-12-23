import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { NOISE, SKY } from './glsl';

/** Per-frame values every styled surface reads. */
export const shared = {
  time: 0,
  storm: [0, 0, 900, 0] as [number, number, number, number], // field centre xz, radius, active
  murk: 0,                                                     // 0..1 how deep the camera is in the storm
  ground: null as BaseTexture | null,
  height: null as BaseTexture | null,
  cam: [0, 0, 0] as [number, number, number],
  grassRange: 60,
};

export type StyleKind = 'solid' | 'terrain' | 'grass' | 'foliage' | 'actor';
export const MATID_TERRAIN = 20, MATID_SKIN = 30;

class StylePlugin extends MaterialPluginBase {
  constructor(material: StandardMaterial, readonly kind: StyleKind) {
    // The kind must be a define: Babylon caches compiled effects by their define string.
    super(material, 'SkybreakStyle', 200, { [`SB_${kind.toUpperCase()}`]: true });
    this._enable(true);
  }
  override getClassName(): string { return 'SkybreakStyle'; }
  override getAttributes(attributes: string[]): void { attributes.push('matuv'); }
  override getSamplers(samplers: string[]): void { if (this.kind === 'terrain' || this.kind === 'grass') samplers.push('sbGround'); if (this.kind === 'grass') samplers.push('sbHeight'); }
  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; vertex: string; fragment: string } {
    const plain = 'uniform vec4 sbStorm;uniform vec4 sbMisc;uniform vec4 sbCam;\n'; // when uniform buffers are unavailable
    return { vertex: plain, fragment: plain, ubo: [{ name: 'sbStorm', size: 4, type: 'vec4' }, { name: 'sbMisc', size: 4, type: 'vec4' }, { name: 'sbCam', size: 4, type: 'vec4' }] };
  }
  override bindForSubMesh(ub: UniformBuffer): void {
    ub.updateFloat4('sbStorm', ...shared.storm);
    ub.updateFloat4('sbMisc', shared.time, shared.murk, shared.grassRange, 0);
    ub.updateFloat4('sbCam', shared.cam[0], shared.cam[1], shared.cam[2], 0);
    if ((this.kind === 'terrain' || this.kind === 'grass') && shared.ground) ub.setTexture('sbGround', shared.ground);
    if (this.kind === 'grass' && shared.height) ub.setTexture('sbHeight', shared.height);
  }
  override getCustomCode(type: string): { [k: string]: string } | null {
    if (type === 'vertex') {
      const grassDefs = this.kind === 'grass' ? `
uniform sampler2D sbHeight;uniform sampler2D sbGround;varying vec3 vGrass;
float sb_ht(vec2 p){vec2 g=clamp((p+600.)/2.,0.,599.);ivec2 i=ivec2(floor(g));vec2 f=fract(g);
float a=texelFetch(sbHeight,i,0).r,b=texelFetch(sbHeight,i+ivec2(1,0),0).r,c=texelFetch(sbHeight,i+ivec2(0,1),0).r,d=texelFetch(sbHeight,i+ivec2(1,1),0).r;
return f.x+f.y<=1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}` : '';
      const grassMain = this.kind === 'grass' ? `
{vec2 rootXZ=(finalWorld*vec4(matuv.x,0.,matuv.y,1.)).xz;
vec4 gc=textureLod(sbGround,(rootXZ+600.)/1200.,0.);
float dC=distance(rootXZ,sbCam.xz);
float k=smoothstep(.12,.7,gc.a-matuv.w*.35)*(1.-smoothstep(sbMisc.z*.55,sbMisc.z,dC+matuv.w*10.));
float up=matuv.z;
worldPos.xz=mix(rootXZ,worldPos.xz,step(.01,k));
float w=sin(sbMisc.x*1.7+rootXZ.x*.35+rootXZ.y*.22)*.5+sin(sbMisc.x*3.1+rootXZ.x*.9)*.22;
worldPos.xz+=vec2(.75,.45)*w*up*up*.16;
worldPos.y=sb_ht(rootXZ)+position.y*k-.03;
vGrass=vec3(up,k,matuv.w);vSbc=vec4(gc.rgb,1.);}` : '';
      const sway = this.kind === 'foliage' ? `
{float sw=matuv.w;vec2 q=worldPos.xz;float t=sbMisc.x;
worldPos.x+=(sin(t*1.3+q.x*.16+q.y*.11)*.10+sin(t*3.7+worldPos.y*1.9+q.x*1.3)*.035)*sw;
worldPos.z+=(cos(t*1.1+q.y*.15)*.08+sin(t*4.1+q.x*2.1+worldPos.y)*.03)*sw;
worldPos.y+=sin(t*2.9+q.x*1.7+q.y*1.3)*.025*sw;}` : '';
      return {
        CUSTOM_VERTEX_DEFINITIONS: `attribute vec4 matuv;varying vec4 vMat;varying vec4 vSbc;${grassDefs}`,
        CUSTOM_VERTEX_MAIN_BEGIN: 'vMat=matuv;vSbc=vec4(1.);',
        CUSTOM_VERTEX_UPDATE_WORLDPOS: grassMain + sway,
      };
    }
    if (type !== 'fragment') return null;
    const ground = this.kind === 'terrain' ? 'uniform sampler2D sbGround;' : '';
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `varying vec4 vMat;varying vec4 vSbc;${this.kind === 'grass' ? 'varying vec3 vGrass;' : ''}${ground}${NOISE}${SKY}
float sbGlow=0.;float sbAO=1.;float sbSpec=0.;float sbTrans=0.;
float sb_line(float x,float w){float f=fwidth(x)+1e-4;float d=abs(fract(x-.5)-.5);return mix(1.-smoothstep(w,w+f*1.5,d),w*2.,smoothstep(.18,.55,f));}
vec3 sb_bump(vec3 n,vec3 p,float h,float k){vec3 dx=dFdx(p),dy=dFdy(p);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);vec3 g=(r1*hx+r2*hy)*sign(det);return normalize(abs(det)*n-g*k);}
`,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
baseColor.rgb=pow(max(baseColor.rgb,0.),vec3(2.2));
#ifdef VERTEXCOLOR
sbAO=vColor.a;
#endif
{
float dist=distance(vPositionW,sbCam.xyz);float near=1.-smoothstep(35.,95.,dist);
${this.kind === 'terrain' ? TERRAIN_FRAG : this.kind === 'grass' ? GRASS_FRAG : this.kind === 'foliage' ? FOLIAGE_FRAG : this.kind === 'actor' ? ACTOR_FRAG : SOLID_FRAG}
}`,
      CUSTOM_FRAGMENT_BEFORE_FOG: `
{
vec3 V=viewDirectionW;float d=distance(vPositionW,sbCam.xyz);
vec3 L=diffuseBase*baseColor.rgb*mix(.42,1.,sbAO);
float rim=pow(1.-max(dot(V,normalW),0.),3.);
L+=baseColor.rgb*sb_sky(normalize(vec3(-V.x,.35,-V.z)))*rim*${this.kind === 'actor' ? '.75' : '.14'}*sbAO;
if(sbTrans>0.)L+=baseColor.rgb*vec3(1.,.9,.5)*sbTrans*pow(max(dot(-V,SUN_DIR),0.),2.)*(.35+.65*shadow);
if(sbSpec>0.){vec3 H=normalize(V+SUN_DIR);L+=vec3(1.,.88,.7)*pow(max(dot(normalW,H),0.),46.)*sbSpec*shadow;vec3 R=reflect(-V,normalW);R.y=abs(R.y);L=mix(L,sb_sky(R)*(baseColor.rgb*.8+.2),sbSpec*(.1+rim*.4)*sbAO);}
L+=baseColor.rgb*sbGlow;
vec3 dir=-V;
float fog=1.-exp(-pow(d*.00125,1.35));fog*=mix(1.,.72,smoothstep(0.,140.,vPositionW.y));
L=mix(L,sb_sky(normalize(vec3(dir.x,max(dir.y,.02),dir.z))),clamp(fog,0.,.93));
if(sbStorm.w>0.){float out1=distance(vPositionW.xz,sbStorm.xy)-sbStorm.z;float o=smoothstep(0.,14.,out1)*sbStorm.w;float g=dot(L,vec3(.3,.55,.15));L=mix(L,mix(vec3(g),vec3(.42,.27,.72),.55)*(.35+g*.9),o*.62);}
if(sbMisc.y>0.)L=mix(L,vec3(.20,.12,.36),clamp((1.-exp(-d*.022))*sbMisc.y,0.,.86));
color.rgb=pow(max(L,0.),vec3(1./2.2));
}`,
    };
  }
}

const TERRAIN_FRAG = `
vec2 p=vPositionW.xz;vec4 g=texture2D(sbGround,(p+600.)/1200.);
vec3 c=pow(g.rgb,vec3(2.2));float slope=1.-normalW.y;
float n1=sb_f(p*.9),n2=sb_n(p*6.3),n3=sb_f(p*.13);
float grass=g.a;
c*=mix(1.,.72+n1*.42+(n2-.5)*.16*near,.9);
c=mix(c,c*vec3(1.16,1.06,.72),smoothstep(.45,.75,n3)*grass*.6);
float rk=smoothstep(.20,.36,slope+(n1-.5)*.14);
float strata=sb_n(vec2(vPositionW.y*1.9+n1*1.6,p.x*.06+p.y*.05));
vec3 rock=mix(vec3(.40,.31,.21),vec3(.68,.58,.42),strata)*(.72+.5*sb_n(p*2.1+vPositionW.y));
c=mix(c,rock,rk);
float wet=1.-smoothstep(.05,1.1,vPositionW.y+n1*.3);c*=mix(1.,.55,wet);
if(near>0.){float h=(n1*.5+n2*.12)*mix(.10,.28,rk);normalW=sb_bump(normalW,vPositionW,h,near*.9);}
baseColor.rgb=c;`;

const GRASS_FRAG = `
if(vGrass.y<.02)discard;
vec3 c=pow(vSbc.rgb,vec3(2.2));
c*=mix(.50,1.55,vGrass.x);c=mix(c,c*vec3(1.35,1.18,.6),vGrass.z*.55*vGrass.x);
baseColor.rgb=c;normalW=normalize(vec3(0.,1.,0.)+normalW*.12);sbTrans=vGrass.x*.9;`;

const FOLIAGE_FRAG = `
if(!gl_FrontFacing)normalW=normalW;
float n=sb_n(vPositionW.xz*.35+vPositionW.y*.2);
baseColor.rgb*=.82+n*.36;sbTrans=vMat.w>.05?.75:0.;`;

const ACTOR_FRAG = `
float id=floor(vMat.z+.5);vec2 q=vMat.xy;
if(id==9.){sbGlow=2.6;}
else if(id==3.||id==4.){sbSpec=.55;}
else if(id==7.){float w=sin(q.x*140.)*sin(q.y*140.);baseColor.rgb*=1.+w*.05*near;}`;

/** Procedural surface detail keyed by material id (see M in layout.ts). */
const SOLID_FRAG = `
float id=floor(vMat.z+.5);vec2 q=vMat.xy;float rnd=vMat.w;vec3 c=baseColor.rgb;float h=0.,hk=0.;
float big=sb_f(vPositionW.xz*.35+vPositionW.y*.31+rnd*7.);
if(id<.5){ // limestone blocks
  vec2 b=vec2(q.x/1.05,q.y/.52);float row=floor(b.y);b.x+=.5*mod(row,2.);float cell=sb_h(vec2(floor(b.x),row)+rnd*9.);
  float ln=max(sb_line(b.x,.018),sb_line(b.y,.034));float n=sb_f(q*3.3+cell*7.);
  c*=(.84+cell*.2)*(.86+n*.26);c=mix(c,c*vec3(.56,.52,.47),ln*(.35+.5*near));c=mix(c,c*vec3(.80,.88,.72),smoothstep(.52,.8,big)*.5);
  h=-ln*.05+n*.03;hk=1.;
}else if(id<1.5){ // plaster over stone
  float n=sb_f(q*1.7+rnd*5.);c*=.87+n*.22;float chip=smoothstep(.70,.74,sb_f(q*1.1+rnd*17.));
  vec2 b=vec2(q.x/.42,q.y/.2);b.x+=.5*mod(floor(b.y),2.);float ln=max(sb_line(b.x,.05),sb_line(b.y,.09));
  c=mix(c,vec3(.50,.30,.19)*(.8+.4*sb_h(floor(b)))*(1.-ln*.45),chip);c*=1.-.22*(1.-smoothstep(0.,.9,q.y))*n;h=-chip*.05+n*.015;hk=1.;
}else if(id<2.5){ // planks
  float pl=q.y/.24;float i=floor(pl);float pf=1.-smoothstep(.3,1.,fwidth(pl));float r=mix(.5,sb_h(vec2(i,rnd*31.)),pf);float gr=mix(.5,sb_n(vec2(q.x*2.+r*40.,q.y*34.)),pf*near);float ln=sb_line(pl,.05);float bt=sb_line(q.x/2.4+r*3.,.006);
  c*=(.80+r*.28)*(.86+gr*.22);c*=1.-max(ln,bt)*.42;h=(-ln*.03+gr*.008)*pf;hk=1.;
}else if(id<3.5){ // copper with verdigris
  vec2 b=q/vec2(1.5,1.1);float ln=max(sb_line(b.x,.012),sb_line(b.y,.016));float n=sb_f(q*2.3+rnd*13.);
  c*=.80+n*.36;c=mix(c,vec3(.16,.42,.35),smoothstep(.56,.76,n)*.62);c*=1.-ln*.45;sbSpec=.55*(1.-smoothstep(.55,.7,n)*.7);h=-ln*.03;hk=1.;
}else if(id<4.5){ // painted steel
  vec2 b=q/vec2(1.9,1.3);float ln=max(sb_line(b.x,.008),sb_line(b.y,.012));float n=sb_f(q*2.1+rnd*13.);
  c*=.86+n*.22;c=mix(c,vec3(.28,.13,.07),smoothstep(.64,.80,n)*.55);c*=1.-ln*.4;sbSpec=.34;h=-ln*.03;hk=1.;
}else if(id<5.5){ // rock
  float n=sb_f(vPositionW.xz*1.1+vPositionW.y*.7),st=sb_n(vec2(vPositionW.y*2.6+n*2.2,rnd*20.));
  c*=(.66+n*.5)*(.82+st*.3);float top=smoothstep(.62,.88,normalW.y+(n-.5)*.35);c=mix(c,vec3(.16,.27,.07)*(.7+n*.7),top*.72);h=n*.22+st*.05;hk=.9;
}else if(id<6.5){ // roof tiles
  vec2 b=vec2(q.x/.34,q.y/.42);float row=floor(b.y);b.x+=.5*mod(row,2.);float r=sb_h(vec2(floor(b.x),row)+rnd*3.);vec2 f=fract(b);
  float sc=length(vec2(f.x-.5,max(0.,.55-f.y)))*1.6;c*=(.74+r*.36)*(1.-.45*smoothstep(.62,.9,sc)*max(near,.35))*(.78+f.y*.3);h=(1.-f.y)*.05;hk=near;
}else if(id<7.5){ // woven canopy
  float st=step(.5,fract(q.x/1.1));c=mix(c,vec3(.80,.72,.55),st*.86);c*=.92+.12*sb_n(q*vec2(40.,3.));sbTrans=.5;
}else if(id<8.5){ // flagstones
  vec2 b=q/.92;vec2 i=floor(b);b+=.18*vec2(sb_h(i.yy+rnd),sb_h(i.xx+3.));float ln=max(sb_line(b.x,.03),sb_line(b.y,.03));float r=sb_h(floor(b)+rnd),n=sb_f(q*2.7);
  c*=(.78+r*.24)*(.84+n*.28);c*=1.-ln*(.2+.32*near);h=-ln*.04+n*.02;hk=1.;
}else if(id<9.5){sbGlow=2.4;
}else if(id<10.5){ // crate: q is 0..1 per face
  vec2 e=min(q,1.-q);float fr=1.-step(.13,min(e.x,e.y));float dg=1.-step(.075,abs(q.x-q.y));float pl=sb_line(q.x*5.,.06);float gr=sb_n(vec2(q.x*9.,q.y*60.)+rnd*9.);
  float fm=max(fr,dg);c*=mix(.66*(1.-pl*.4),1.02,fm)*(.84+gr*.24);float ed=(1.-smoothstep(0.,.02,abs(min(e.x,e.y)-.13)));c*=1.-ed*.45;h=fm*.05;hk=1.;
}else if(id<11.5){ // corrugated container
  float cr=sin(q.x*13.);float n=sb_f(q*1.4+rnd*9.);c*=(.86+cr*.10*(1.-smoothstep(30.,80.,dist)))*(.84+n*.26);c=mix(c,vec3(.27,.12,.06),smoothstep(.63,.78,n+(.4-min(q.y,.4))*.35)*.7);h=cr*.035;hk=1.-smoothstep(30.,80.,dist);sbSpec=.14;
}else if(id<12.5){ // heat channel
  vec2 s=vPositionW.xz*.55;float t=sbMisc.x*.16;float n=sb_f(s+vec2(t,-t*.7)+sb_f(s*1.7-t)*1.4);float crust=smoothstep(.42,.60,n);c=mix(vec3(1.,.30,.05),vec3(.13,.05,.035),crust);sbGlow=mix(3.4,.15,crust);
}else if(id<13.5){float f=pow(1.-abs(dot(viewDirectionW,normalW)),2.);sbGlow=.55+f*1.9;sbSpec=.6;
}else if(id<14.5){c*=.7+.6*sb_f(q*4.);sbTrans=.3;
}else{c*=.93+.1*sb_f(q*2.);sbSpec=.25;}
if(hk>0.&&near>0.)normalW=sb_bump(normalW,vPositionW,h,hk*near);
baseColor.rgb=c;`;

export function styled(scene: Scene, name: string, kind: StyleKind, twoSided = false): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.specularColor = Color3.Black();
  m.diffuseColor = Color3.White();
  m.ambientColor = Color3.Black();
  m.maxSimultaneousLights = 2;
  if (twoSided) { m.backFaceCulling = false; m.twoSidedLighting = kind !== 'foliage' && kind !== 'grass'; }
  new StylePlugin(m, kind);
  return m;
}
