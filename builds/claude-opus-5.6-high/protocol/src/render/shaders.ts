import { Effect } from '@babylonjs/core/Materials/effect';
import { LM_RANGE, MATS, SKY, SUN } from '../map/materials';
import { VEIL_SQUASH } from '../sim/nades';

const f = (n: number) => { const s = n.toFixed(5); return s; };
const V = (v: readonly number[]) => `vec3(${v.map(f).join(',')})`;

export const MAX_VEILS = 8;
export const GLOBAL_UNIFORMS = ['uVP', 'uEye', 'uTime', 'uSunVP', 'uDynVP', 'uVeil', 'uVeilA', 'uVeilN'];
export const GLOBAL_SAMPLERS = ['tSun', 'tDyn'];

/** Shared by every opaque and transparent shader, so smoke occlusion is identical at every quality level. */
const COMMON = `
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec3 uEye; uniform float uTime; uniform mat4 uSunVP; uniform mat4 uDynVP;
uniform vec4 uVeil[${MAX_VEILS}]; uniform vec4 uVeilA[${MAX_VEILS}]; uniform float uVeilN;
uniform sampler2D tSun; uniform sampler2D tDyn;
const vec3 SUN_DIR = ${V(SUN.dir)}; const vec3 SUN_COL = ${V(SUN.color)};
float h31(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p), q=fract(p); q=q*q*(3.-2.*q);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),q.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),q.x),q.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),q.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),q.x),q.y),q.z); }
float fbm3(vec3 p){ return n3(p)*.55+n3(p*2.1+7.)*.29+n3(p*4.3+3.)*.16; }
vec3 skyCol(vec3 d){
  float t=max(d.y,0.), g=pow(1.-t,3.); vec3 c=mix(${V(SKY.zenith)},${V(SKY.horizon)},g);
  float s=max(dot(d,SUN_DIR),0.); c+=SUN_COL*(pow(s,900.)*18.+pow(s,24.)*.10+pow(s,5.)*.05);
  return c; }
/** composite the authoritative veil volumes between the eye and a point */
vec3 veil(vec3 col, vec3 pos, float far){
  if(uVeilN<.5) return col;
  vec3 rd=pos-uEye; float L=min(length(rd),far); rd/=max(length(rd),1e-4);
  float tr=1.; vec3 acc=vec3(0.);
  for(int i=0;i<${MAX_VEILS};i++){ if(float(i)>=uVeilN) break;
    vec4 v=uVeil[i]; vec3 q=vec3(1.,${f(1 / VEIL_SQUASH)},1.); vec3 o=(uEye-v.xyz)*q, d=rd*q;
    float A=dot(d,d),B=dot(o,d),C=dot(o,o)-v.w*v.w, D=B*B-A*C; if(D<=0.) continue;
    float s=sqrt(D), a=max((-B-s)/A,0.), b=min((-B+s)/A,L); if(b<=a) continue;
    float len=b-a, st=len/6.; float od=0.; vec3 lit=vec3(0.); float w=0.;
    for(int k=0;k<6;k++){ float t=a+st*(float(k)+.5); vec3 p=uEye+rd*t, r=(p-v.xyz)*q/v.w; float e=1.-dot(r,r);
      float n=fbm3(p*1.25+vec3(0.,-uTime*.16,float(i)*9.)); float dn=smoothstep(-.02,.34,e+(n-.5)*.42);
      float up=.62+.38*clamp(r.y*1.1+.35+(n-.5)*1.5,0.,1.); float k2=dn*exp(-od*1.6); od+=dn*st; lit+=up*k2; w+=k2; }
    float al=1.-exp(-od*5.2); al=mix(al,1.,smoothstep(.75,1.5,len));
    vec3 vc=uVeilA[i].rgb*(w>0.?lit.r/w:.8);
    acc+=tr*al*vc; tr*=1.-al; }
  return acc+tr*col; }
float pcf(sampler2D t, vec3 p, float bias, float tx){
  if(p.x<0.||p.y<0.||p.x>1.||p.y>1.||p.z>1.) return 1.; float s=0.;
  vec2 uv=p.xy/tx-.5, fr=fract(uv); uv=(floor(uv)+.5)*tx; float z=p.z-bias;
  for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ float wx=x==-1?1.-fr.x:x==2?fr.x:1., wy=y==-1?1.-fr.y:y==2?fr.y:1.;
    s+=wx*wy*step(z,texture2D(t,uv+vec2(float(x),float(y))*tx).r); }
  return s/9.; }
float sunVis(vec3 pos, vec3 n){
  vec3 q=pos+n*.035; vec4 a=uSunVP*vec4(q,1.); float s=pcf(tSun,a.xyz*.5+.5,.0004,1./4096.);
  if(s>0.){ vec4 d=uDynVP*vec4(q,1.); s*=pcf(tDyn,d.xyz*.5+.5,.0012,1./1024.); }
  return s; }
float ggx(vec3 n, vec3 v, vec3 l, float r){ vec3 h=normalize(v+l); float a=r*r, a2=a*a, nh=max(dot(n,h),0.), d=nh*nh*(a2-1.)+1.; float nv=max(dot(n,v),.05), nl=max(dot(n,l),0.); float k=a*.5; return a2/(3.1416*d*d)*.25/((nv*(1.-k)+k)*(nl*(1.-k)+k)); }
vec3 haze(vec3 c, vec3 pos){ float d=length(pos-uEye); return mix(c, vec3(.62,.72,.84), clamp(1.-exp(-d*.0021),0.,.22)); }
`;

const mats = `const float METRES[${MATS.length}]=float[](${MATS.map((m) => f(m.metres)).join(',')}); const float METAL[${MATS.length}]=float[](${MATS.map((m) => f(m.metal)).join(',')});`;

const S = Effect.ShadersStore;

S.worldVertexShader = `
precision highp float; attribute vec3 position; attribute vec3 normal; attribute vec2 uv; attribute vec2 uv2; attribute vec4 aFace; attribute vec4 color;
uniform mat4 uVP; varying vec3 vP; varying vec3 vN; varying vec2 vUV; varying vec2 vLM; varying vec4 vF; varying vec4 vC; varying vec2 vFUV;
void main(){ vP=position; vN=normal; vLM=uv2; vF=aFace; vC=color; vFUV=uv;
  vUV = aFace.y>.5 || abs(normal.x*normal.z)>.001 ? uv : abs(normal.y)>.5 ? position.xz : abs(normal.x)>.5 ? position.zy : position.xy;
  gl_Position=uVP*vec4(position,1.); }`;
S.worldFragmentShader = `${COMMON}${mats}
uniform sampler2DArray tAlb; uniform sampler2DArray tNrm; uniform sampler2D tLM; uniform float uDetail;
varying vec3 vP; varying vec3 vN; varying vec2 vUV; varying vec2 vLM; varying vec4 vF; varying vec4 vC; varying vec2 vFUV;
void main(){
  int L=int(vF.x+.5); vec3 N=normalize(vN);
  if(vC.a>0.){ vec3 e=vC.rgb*vC.a; e=mix(e,vec3(max(e.r,max(e.g,e.b))),.18); gl_FragColor=vec4(veil(haze(e,vP),vP,1e4),1.); return; }
  float m=METRES[L]; vec2 uv=vUV/m; if(vF.y>.5) uv=vFUV/(L==8?max(vF.zw,vec2(.01)):vec2(m));
  vec3 alb=texture(tAlb,vec3(uv,float(L))).rgb; alb=pow(alb,vec3(2.2)); vec3 nm=texture(tNrm,vec3(uv,float(L))).rgb; float rough=nm.b;
  vec2 t=(nm.rg*2.-1.);
  float macro=n3(vP*.45)*.6+n3(vP*1.7+4.)*.4; alb*=vC.rgb*(.86+macro*.28);
  if(abs(N.y)<.5 && vF.y<.5){ float gr=smoothstep(.75,0.,vP.y+macro*.5-.25); alb*=1.-gr*.22; }
  // tangent frame from derivatives
  vec3 dp1=dFdx(vP),dp2=dFdy(vP); vec2 d1=dFdx(uv),d2=dFdy(uv); vec3 c2=cross(dp2,N),c1=cross(N,dp1); vec3 T=c2*d1.x+c1*d2.x,B=c2*d1.y+c1*d2.y; float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12));
  float dist=length(vP-uEye); float ns=uDetail*mix(1.,.35,smoothstep(8.,40.,dist));
  vec3 n=normalize(N+(T*t.x+B*t.y)*iv*ns);
  if(vF.y>.5){ // machined edges: bend the normal and add wear so primitives read as real objects
    vec2 q=min(vFUV,vF.zw-vFUV); float w=min(.022,.18*min(vF.z,vF.w)); vec2 e=1.-smoothstep(0.,w,q); vec2 sg=vec2(vFUV.x<vF.z*.5?-1.:1.,vFUV.y<vF.w*.5?-1.:1.);
    n=normalize(n+(T*e.x*sg.x+B*e.y*sg.y)*iv*.75); float ed=max(e.x,e.y); alb=mix(alb,alb*1.35+.02,ed*.55*(.4+macro)); rough=mix(rough,.45,ed*.4); }
  vec3 V=normalize(uEye-vP); if(dot(n,V)<0.) n=normalize(n-V*dot(n,V)*1.05);
  vec3 E=texture2D(tLM,vLM).rgb; E=E*E*${f(LM_RANGE)};
  // directional response of baked light for normal-mapped detail
  E*=1.+.55*dot(n-N,normalize(vec3(-.35,.8,-.45)));
  float metal=METAL[L]*(vF.y>.5?1.:.9);
  float nl=max(dot(n,SUN_DIR),0.)*step(0.,dot(N,SUN_DIR)); float sh=nl>0.?sunVis(vP,N):0.; vec3 sun=SUN_COL*nl*sh;
  vec3 F0=mix(vec3(.04),alb,metal); vec3 dif=alb*(1.-metal*.85);
  vec3 col=dif*(E+sun)/3.14159;
  vec3 R=reflect(-V,n); float fr=pow(1.-max(dot(n,V),0.),5.); vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*fr;
  float shape=mix(.55,1.5,smoothstep(-.3,.9,R.y))*mix(1.,.8+.8*smoothstep(.35,.6,n3(R*3.+vP*.12)),(1.-rough)*.8);
  col+=F*E/3.14159*shape*mix(1.6,.9,rough);
  col+=F0*sun*min(ggx(n,V,SUN_DIR,max(rough,.12)),12.);
  gl_FragColor=vec4(veil(haze(col,vP),vP,1e4),1.); }`;

/** Depth-only pass over the static world, so the expensive surface shader runs once per pixel on every GPU type. */
S.preVertexShader = `
precision highp float; attribute vec3 position; uniform mat4 uVP; void main(){ gl_Position=uVP*vec4(position,1.); }`;
S.preFragmentShader = `precision mediump float; void main(){ gl_FragColor=vec4(0.); }`;
S.depthVertexShader = `precision highp float; attribute vec3 position; uniform mat4 uLVP; varying float vZ; void main(){ gl_Position=uLVP*vec4(position,1.); vZ=gl_Position.z*.5+.5; }`;
S.depthFragmentShader = `precision highp float; varying float vZ; void main(){ gl_FragColor=vec4(vZ,vZ,vZ,1.); }`;
S.actorDepthVertexShader = `precision highp float; attribute vec3 position; attribute vec4 aMat; uniform mat4 uLVP; uniform mat4 uBones[14]; varying float vZ; void main(){ gl_Position=uLVP*(uBones[int(aMat.w+.5)]*vec4(position,1.)); vZ=gl_Position.z*.5+.5; }`;
S.actorDepthFragmentShader = S.depthFragmentShader;

/** Skinned-by-part shader for characters, weapons, viewmodels and world items. aMat = metal, rough, emissive, bone */
S.actorVertexShader = `
precision highp float; attribute vec3 position; attribute vec3 normal; attribute vec4 color; attribute vec4 aMat;
uniform mat4 uVP; uniform mat4 uBones[14]; uniform float uView; varying vec3 vP; varying vec3 vN; varying vec4 vC; varying vec3 vM; varying vec3 vL;
void main(){ mat4 b=uBones[int(aMat.w+.5)]; vec4 p=b*vec4(position,1.); vP=p.xyz; vN=mat3(b)*normal; vC=color; vM=aMat.xyz; vL=position; gl_Position=uVP*p; if(uView>.5) gl_Position.z=gl_Position.z*.04-gl_Position.w*.955; }`;
S.actorFragmentShader = `${COMMON}
uniform vec3 uAmb[6]; uniform vec3 uTeam; uniform float uView; uniform vec4 uMod; uniform vec3 uTint;
varying vec3 vP; varying vec3 vN; varying vec4 vC; varying vec3 vM; varying vec3 vL;
vec3 amb(vec3 n){ vec3 q=n*n; return q.x*(n.x>0.?uAmb[0]:uAmb[1])+q.y*(n.y>0.?uAmb[2]:uAmb[3])+q.z*(n.z>0.?uAmb[4]:uAmb[5]); }
void main(){
  if(uMod.y>0. && n3(vL*22.+3.)<uMod.y) discard;
  vec3 n=normalize(vN), V=normalize(uEye-vP); float metal=vM.x, rough=vM.y;
  vec3 alb=vC.rgb; if(vC.a>.5&&vC.a<.9) alb=uTeam*.55; if(vC.a<.5) alb*=uTint;
  float g=n3(vL*140.); rough=clamp(rough+(g-.5)*.12,.12,1.); alb*=.94+g*.12;
  float nl=max(dot(n,SUN_DIR),0.); float s=nl>0.?(uView>.5?uMod.z:sunVis(vP,n)):0.;
  vec3 sun=SUN_COL*nl*s, A=amb(n); vec3 F0=mix(vec3(.045),alb,metal);
  float nv=max(dot(n,V),0.), fr=pow(1.-nv,5.); vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*fr;
  vec3 col=alb*(1.-metal*.9)*(A+sun)/3.14159;
  vec3 R=reflect(-V,n); vec3 Ar=amb(normalize(R+n*rough));
  // studio-style reflection: broad overhead softbox, bright horizon line, dark floor
  float box=smoothstep(.5,.95,R.y)*1.5+smoothstep(.26,.0,abs(R.y-.12))*.7*(.5+.5*smoothstep(-.2,.8,sin(atan(R.x,R.z)*3.)))+.32;
  col+=F*Ar/3.14159*mix(box,1.,rough*.85)*1.9;
  col+=F*sun*min(ggx(n,V,SUN_DIR,max(rough,.16)),10.);
  float rim=pow(1.-nv,2.2)*(1.-uView); col+=uTeam*rim*.62*(dot(A,vec3(.33))*.4+.45);
  if(vM.z>0.){ vec3 e=vC.a>.5&&vC.a<.9?uTeam:vC.rgb; col+=e*vM.z*uMod.x; }
  if(uView<.5) col=veil(haze(col,vP),vP,1e4);
  gl_FragColor=vec4(col,1.); }`;

S.skyVertexShader = `precision highp float; attribute vec3 position; uniform mat4 uVP; uniform vec3 uEye; varying vec3 vD; void main(){ vD=position; vec4 p=uVP*vec4(uEye+position*50.,1.); gl_Position=p.xyww; gl_Position.z=p.w*.99999; }`;
S.skyFragmentShader = `${COMMON} varying vec3 vD;
void main(){ vec3 d=normalize(vD); vec3 c=skyCol(d);
  if(d.y>.01){ vec2 p=d.xz/(d.y+.12)*1.4+uTime*.004; float n=n3(vec3(p*1.3,1.))*.5+n3(vec3(p*2.9,5.))*.28+n3(vec3(p*6.3,9.))*.15+n3(vec3(p*13.,2.))*.07; float cl=smoothstep(.5,.78,n)*smoothstep(.01,.2,d.y); float lit=smoothstep(.9,.45,n); c=mix(c,mix(vec3(.86,.92,1.02),vec3(1.7,1.66,1.58),lit),cl*.8); }
  // distant ridge line
  float a=atan(d.x,d.z); float r=.045+.035*n3(vec3(a*3.,1.,0.))+.02*n3(vec3(a*11.,4.,0.)); c=mix(c,vec3(.5,.6,.72),smoothstep(r+.004,r-.004,d.y)*.85);
  gl_FragColor=vec4(veil(c,uEye+d*80.,1e4),1.); }`;

S.leafVertexShader = `precision highp float; attribute vec3 position; attribute vec3 normal; attribute vec4 color; uniform mat4 uVP; uniform float uTime; varying vec3 vP; varying vec3 vN; varying vec4 vC;
void main(){ vec3 p=position; p.x+=sin(uTime*1.3+position.z*2.+position.y*3.)*.008; vP=p; vN=normal; vC=color; gl_Position=uVP*vec4(p,1.); }`;
S.leafFragmentShader = `${COMMON} varying vec3 vP; varying vec3 vN; varying vec4 vC;
void main(){ vec3 n=normalize(vN), V=normalize(uEye-vP); if(dot(n,V)<0.) n=-n; float nl=dot(n,SUN_DIR); float s=sunVis(vP,n*.5); vec3 sun=SUN_COL*(max(nl,0.)*.8+max(-nl,0.)*.55+.12)*s; vec3 E=vec3(1.)*vC.a*${f(LM_RANGE)}; vec3 alb=vC.rgb; vec3 col=alb*(E*vec3(.95,1.,.98)+sun)/3.14159; col+=.04*pow(1.-max(dot(n,V),0.),4.)*E*.5; gl_FragColor=vec4(veil(haze(col,vP),vP,1e4),1.); }`;

S.glassVertexShader = `precision highp float; attribute vec3 position; attribute vec3 normal; uniform mat4 uVP; varying vec3 vP; varying vec3 vN; void main(){ vP=position; vN=normal; gl_Position=uVP*vec4(position,1.); }`;
S.glassFragmentShader = `${COMMON} varying vec3 vP; varying vec3 vN;
void main(){ vec3 n=normalize(vN), V=normalize(uEye-vP); if(dot(n,V)<0.) n=-n; float fr=pow(1.-abs(dot(n,V)),4.); vec3 R=reflect(-V,n); vec3 c=mix(vec3(.55,.8,.85)*.5, max(skyCol(vec3(R.x,abs(R.y),R.z)),0.)*.55, .35+fr*.6);
  float st=smoothstep(.47,.5,fract((vP.x+vP.y+vP.z)*.22))*smoothstep(.62,.59,fract((vP.x+vP.y+vP.z)*.22)); float a=.05+fr*.42+st*.035;
  vec3 v=veil(c,vP,1e4); float dv=length(v-c); a=clamp(a,0.,1.); gl_FragColor=vec4(v, uVeilN>.5&&dv>.02?max(a,min(dv*2.,1.)*.0+a):a); }`;

/** Batched camera-facing quads: uv in [-1,1], color premultiplied by intensity, aKind picks the procedural sprite. */
S.fxVertexShader = `precision highp float; attribute vec3 position; attribute vec2 uv; attribute vec4 color; attribute vec2 aKind; uniform mat4 uVP; varying vec3 vP; varying vec2 vU; varying vec4 vC; varying vec2 vK; void main(){ vP=position; vU=uv; vC=color; vK=aKind; gl_Position=uVP*vec4(position,1.); }`;
S.fxFragmentShader = `${COMMON} varying vec3 vP; varying vec2 vU; varying vec4 vC; varying vec2 vK;
void main(){ int k=int(vK.x+.5); float r=length(vU), a=0.; vec3 c=vC.rgb;
  if(k==0) a=smoothstep(1.,.0,r); // soft dot
  else if(k==1){ float n=fbm3(vec3(vU*1.6+vK.y*17.,uTime*.25+vK.y)); a=smoothstep(1.,.25,r+(n-.5)*.9); } // puff
  else if(k==2){ a=smoothstep(1.,0.,abs(vU.x))*smoothstep(1.,.7,abs(vU.y)); } // streak
  else if(k==3){ float an=atan(vU.y,vU.x), sp=.55+.45*sin(an*5.+vK.y*20.)*sin(an*3.+vK.y*9.); a=smoothstep(sp,.0,r); a=a*a*1.4; c=mix(c,vec3(max(c.r,max(c.g,c.b)))*1.2,smoothstep(.45,0.,r)); } // muzzle star
  else if(k==4){ float n=fbm3(vec3(vU.x*2.2+vK.y*9.,vU.y*1.6-uTime*2.4+vK.y*5.,vK.y*3.)); float s=smoothstep(1.,.1,abs(vU.x)*(1.15+vU.y*.7))*smoothstep(1.,.2,vU.y)*smoothstep(-1.,-.72,vU.y); a=smoothstep(.34,.72,n*s+s*.28); c=mix(c*vec3(1.,.32,.08),c*vec3(1.,.86,.45),smoothstep(.3,.85,n*s+.2)); } // flame
  else if(k==5){ a=smoothstep(1.,.86,r)*smoothstep(.62,.8,r)+smoothstep(1.,.2,r)*.12; } // ring
  else if(k==6){ vec2 q=abs(vU); a=smoothstep(1.,.8,max(q.x,q.y)); } // chip
  a*=vC.a; if(a<.004) discard; vec3 b=veil(vec3(0.),vP,1e4); vec3 w=veil(vec3(1.),vP,1e4)-b; float tr=clamp(w.g,0.,1.); gl_FragColor=vec4(c,a*tr); }`;

/** Surface decals: bullet marks, scorch, thermite cells, ground rings. */
S.decalVertexShader = S.fxVertexShader;
S.decalFragmentShader = `${COMMON} varying vec3 vP; varying vec2 vU; varying vec4 vC; varying vec2 vK;
void main(){ int k=int(vK.x+.5); float r=length(vU), a=0.; vec3 c=vC.rgb;
  if(k==0){ float an=atan(vU.y,vU.x), j=.5+.18*sin(an*7.+vK.y*30.)+.12*sin(an*13.+vK.y*50.); float hole=smoothstep(.3,.22,r); float chip=smoothstep(j+.12,j-.05,r); a=max(hole,chip*.55); c=mix(c,vec3(.015),hole); }
  else if(k==1){ float n=fbm3(vec3(vU*2.4+vK.y*11.,vK.y)); a=smoothstep(1.,.1,r+(n-.5)*.7)*.85; }
  else if(k==2){ vec2 q=abs(vU); float ed=max(q.x,q.y); float n=fbm3(vec3(vP.xz*3.2,uTime*.9)); c=mix(vec3(1.5,.18,.02),vec3(5.,2.2,.35),smoothstep(.42,.68,n)); a=.62+.3*n; if(vK.y>.5){} }
  else if(k==3){ a=smoothstep(1.,.95,r)*smoothstep(.86,.91,r); }
  else if(k==4){ a=1.; }
  a*=vC.a; if(a<.004) discard; vec3 b=veil(vec3(0.),vP,1e4); float tr=clamp(veil(vec3(1.),vP,1e4).g-b.g,0.,1.); gl_FragColor=vec4(c,a*tr); }`;

S.signVertexShader = `precision highp float; attribute vec3 position; attribute vec2 uv; attribute vec4 color; uniform mat4 uVP; varying vec3 vP; varying vec2 vU; varying vec4 vC; void main(){ vP=position; vU=uv; vC=color; gl_Position=uVP*vec4(position,1.); }`;
S.signFragmentShader = `${COMMON} uniform sampler2D tSign; varying vec3 vP; varying vec2 vU; varying vec4 vC;
void main(){ vec4 t=texture2D(tSign,vU); if(t.a<.02) discard; vec3 alb=pow(t.rgb/max(t.a,.01),vec3(2.2)); float nl=max(dot(vec3(vC.a>.5?0.:0.,1.,0.),SUN_DIR),0.)*step(.5,vC.a); vec3 c=alb*(vC.rgb*${f(LM_RANGE)}+SUN_COL*nl*(nl>0.?sunVis(vP,vec3(0.,1.,0.)):0.))/3.14159; float worn=smoothstep(.24,.42,n3(vP*7.)); gl_FragColor=vec4(veil(haze(c,vP),vP,1e4),t.a*mix(1.,.55+.45*worn,step(.5,vC.a))); }`;
