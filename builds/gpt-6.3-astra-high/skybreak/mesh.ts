import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData'
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import {Scene} from '@babylonjs/core/scene'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import {TAU,ground,clamp,type Vec} from './world'
export {Mesh,Scene,Vector3,TransformNode}
export type P=[number,number,number]
export type C=string|P
const pal=new Map<string,P>()
export function rgb(s:C):P{
 if(typeof s!=='string')return s
 if(!pal.has(s)){const v=parseInt(s.slice(1),16);pal.set(s,[(v>>16)/255,(v>>8&255)/255,(v&255)/255])}
 return pal.get(s)!
}
export function tint(s:C,f:number):P{const [a,b,c]=rgb(s);return [a*f,b*f,c*f]}
export const blend=(a:C,b:C,f:number):P=>{const u=rgb(a),v=rgb(b);return [u[0]*(1-f)+v[0]*f,u[1]*(1-f)+v[1]*f,u[2]*(1-f)+v[2]*f]}
const sin=Math.sin,cos=Math.cos
export function material(scene:Scene,mode='solid'){
 const m=new ShaderMaterial(mode,scene,{
 vertexSource:`precision highp float;
 attribute vec3 position;
 attribute vec4 color;
 uniform mat4 world,worldViewProjection;
 varying vec4 shade;
 varying vec3 wp;
 void main(){
 wp=(world*vec4(position,1.)).xyz;
 shade=color;
 gl_Position=worldViewProjection*vec4(position,1.);
 }`,
 fragmentSource:`precision highp float;
 varying vec4 shade;
 varying vec3 wp;
 uniform sampler2D sunMask;
 uniform vec3 eye;
 uniform float clock;
 void main(){
 vec3 d=wp-eye;
 float len=length(d);
 vec3 ray=d/len;
 float h=clamp(ray.y,0.,1.);
 vec3 haze=mix(vec3(.86,.968,1.),vec3(.42,.836,.973),smoothstep(0.,.45,h));
 float fog=1.-exp(-pow(len*.0058,1.8));
 vec3 col=shade.rgb;
 float alpha=shade.a;
 ${mode==='land'?`
 float occlusion=texture2D(sunMask,wp.xz/384.+.5).a;
 col*=mix(vec3(1.02,1.,.97),vec3(.51,.66,.85),occlusion);
 `:''}
 ${mode==='solid'?`
 col*=1.+.035*clamp(wp.y*.12,-1.,1.);
 `:''}
 ${mode==='sky'?`
 float sun=max(dot(ray,normalize(vec3(.55,.47,.82))),0.);
 col=mix(vec3(.82,.969,1.),vec3(.075,.555,.929),pow(min(1.,h*1.5),.65));
 col+=vec3(1.,.83,.47)*(.24*pow(sun,12.)+.43*pow(sun,110.)+smoothstep(.998,.9984,sun));
 fog=0.;`:mode==='storm'?`
 float v=wp.y+.8*sin(wp.x*.24+clock)+1.1*cos(wp.z*.23+clock*.4);
 float ribs=pow(.5+.5*cos((wp.x+wp.z)*.65+v*.04+clock),8.);
 col=mix(vec3(.34,.16,1.),vec3(.72,.58,1.),ribs*.7+pow(.5+.5*sin(v*1.4-clock*1.4),14.)*.5);
 alpha=(.45+ribs*.12)*(1.-smoothstep(15.,85.,v));
 fog*=.4;`:mode==='water'?`
 float rip=sin(wp.z*3.+clock*2.+sin(wp.x*1.3))+sin(wp.x*.4+wp.z*6.+clock);
 col=mix(vec3(.075,.63,.8),vec3(.18,.91,.9),.45+.11*rip)+vec3(.6)*smoothstep(1.92,2.,rip);
 fog*=.94;`:`fog=min(.97,fog*.88);`}
 gl_FragColor=vec4(mix(col,haze,fog),alpha);
 }`
 },{attributes:['position','color'],samplers:mode==='land'?['sunMask']:[],uniforms:['world','worldViewProjection','eye','clock'],needAlphaBlending:['storm','alpha'].includes(mode)})
 m.backFaceCulling=false
 if(mode==='sky')m.disableDepthWrite=true
 return m
}
export class Geo{
 xyz:number[]=[];cols:number[]=[];ind:number[]=[]
 transform:(p:P)=>P=p=>p
 group(x:number,y:number,z:number,fn:()=>void,rz=0,rx=0,ry=0,s=1){
  const old=this.transform
  const a=cos(rz),b=sin(rz),c=cos(rx),d=sin(rx),e=cos(ry),f=sin(ry)
  this.transform=([i,j,k])=>{
   const u=i*a-j*b,v=i*b+j*a,w=v*d+k*c
   return old([x+(u*e+w*f)*s,y+(v*c-k*d)*s,z+(w*e-u*f)*s])
  }
  fn();this.transform=old
 }
 face(points:P[],color:C,f=1,alpha=1){
  const n=this.xyz.length/3,[r,g,b]=rgb(color)
  for(const p of points){this.xyz.push(...this.transform(p));this.cols.push(r*f,g*f,b*(.27+f*.73),alpha)}
  for(let i=2;i<points.length;i++)this.ind.push(n,n+i-1,n+i)
 }
 box(x:number,y:number,z:number,w:number,h:number,d:number,col:C){
  const a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,f=z-d/2,g=z+d/2
  this.face([[a,e,f],[b,e,f],[b,e,g],[a,e,g]],col,1.08)
  this.face([[a,c,f],[b,c,f],[b,c,g],[a,c,g]],col,.52)
  for(const i of [a,b])this.face([[i,c,f],[i,e,f],[i,e,g],[i,c,g]],col,i===a?.96:.67)
  for(const i of [f,g])this.face([[a,c,i],[a,e,i],[b,e,i],[b,c,i]],col,i===f?.87:.72)
 }
 tube(x:number,y:number,z:number,r:number,t:number,h:number,col:C,n=10,sz=1){
  const row=(a:number,w:number,v:number):P=>[x+w*sin(a),v,z+w*cos(a)*sz]
  const top:P[]=[],bot:P[]=[]
  for(let i=0;i<n;i++){
   const a=TAU*i/n,b=TAU*(i+1)/n,A=row(a,r,y-h/2),B=row(b,r,y-h/2),D=row(a,t,y+h/2),E=row(b,t,y+h/2)
   top.push(D);bot.push(A)
   this.face([A,B,E,D],col,.83-.19*sin((a+b)/2+.55)+clamp((r-t)/h,-.5,.5)*.2)
  }
  if(t)this.face(top,col,1.09)
  if(r)this.face(bot,col,.57)
 }
 blob(x:number,y:number,z:number,w:number,h:number,d:number,col:C,n=7){
  const row=(i:number,j:number):P=>{const a=(i+j*.37)*TAU/n,k=[.07,.84,1,.72,.09][j];return [x+w*sin(a)*k*.5,y+[-.5,-.31,.04,.34,.5][j]*h,z+d*cos(a)*k*.5]}
  for(let j=0;j<4;j++)for(let i=0;i<n;i++){
   const a=row(i,j),b=row(i+1,j),c=row(i,j+1),e=row(i+1,j+1)
   const f=.61+j*.155-.135*sin((i+.6)*TAU/n+.4)
   this.face([a,b,c],col,f);this.face([b,c,e],col,f+.044)
  }
  for(const j of [0,4])this.face(Array.from({length:n},(_,i)=>row(i,j)),col)
 }
 bar(a:P,b:P,r:number,col:C,t=r,n=7){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],h=Math.hypot(x,y,z)
  this.group(...a,()=>this.tube(0,h/2,0,r,t,h,col,n),0,Math.atan2(Math.hypot(x,z),y),Math.atan2(x,z))
 }
 ring(x:number,y:number,z:number,r:number,w:number,col:C,n=20,alpha=1){
  const p=(i:number,u:number):P=>[x+Math.sin(i*TAU/n)*u,y,z+Math.cos(i*TAU/n)*u]
  for(let i=0;i<n;i++)this.face([p(i,r),p(i+1,r),p(i+1,r-w),p(i,r-w)],col,1,alpha)
 }
 shadow(x:number,z:number,w:number,d:number,y?:number,alpha=.24){
  const point=(a:number,s:number):P=>{const X=x+sin(a)*w*s,Z=z+cos(a)*d*s;return [X,(y??ground(X,Z))+.065,Z]}
  for(let i=0;i<12;i++){
   const a=i*TAU/12,b=(i+1)*TAU/12
   for(let j=0;j<3;j++)this.face([point(a,j/3),point(b,j/3),point(b,(j+1)/3),point(a,(j+1)/3)],'#172a53',1,alpha*(1-j*.19))
  }
 }
 build(mat:ShaderMaterial,name='batch',parent?:TransformNode){
  const m=new Mesh(name,mat.getScene()),v=new VertexData()
  v.positions=new Float32Array(this.xyz);v.indices=this.xyz.length/3>65535?new Uint32Array(this.ind):new Uint16Array(this.ind);v.colors=new Float32Array(this.cols)
  v.applyToMesh(m);m.material=mat;m.isPickable=false
  if(parent)m.parent=parent
  return m
 }
}
export const pos=(m:TransformNode,a:Vec)=>m.position.set(a.x,a.y,a.z)
