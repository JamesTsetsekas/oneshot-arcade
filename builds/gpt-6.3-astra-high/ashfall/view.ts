import {Engine} from '@babylonjs/core/Engines/engine'
import {Scene} from '@babylonjs/core/scene'
import {Color4} from '@babylonjs/core/Maths/math.color'
import {Vector3,Matrix} from '@babylonjs/core/Maths/math.vector'
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera'
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import {Texture} from '@babylonjs/core/Materials/Textures/texture'
import '@babylonjs/core/Engines/Extensions/engine.rawTexture'
import '@babylonjs/core/Engines/Extensions/engine.alpha'
import '@babylonjs/core/Culling/ray'
import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import {Geo,figure} from './geometry'
import {land,prop,type Flame} from './land'
import {type Game} from './game'
import {dir,point,offset,dist,species,tints,mods,random,type P,type Mob,type Obj} from './content'
const vertexSource=`
 precision highp float;
 attribute vec3 position;
 attribute vec4 color;
 uniform mat4 worldViewProjection;
 uniform mat4 world;
 varying vec3 col;
 varying vec3 pos;
 varying vec3 local;
 uniform float walk;
 uniform float actor;
 void main(){
 vec3 animated=position;
 if(actor==2. && position.z>-.26 && position.y<.9) {
 float stride=sin(walk)*sign(position.x);
 animated.z+=stride*.26*(.9-position.y);
 animated.y+=max(0.,cos(walk)*sign(position.x))*.1*(.9-position.y);
 }
 gl_Position=worldViewProjection*vec4(animated,1.);
 pos=(world*vec4(position,1.)).xyz;
 local=position;
 col=color.rgb;
 }`
const fragmentSource=`
 precision highp float;
 varying vec3 col;
 varying vec3 pos;
 varying vec3 local;
 uniform sampler2D grain;
 uniform vec3 eye;
 uniform vec3 hero;
 uniform vec3 lights[10];
 uniform float time;
 uniform float actor;
 uniform float flash;
 void main(){
 if(actor<0.){
 float d=length(local.xz);
 gl_FragColor=vec4(.008,.012,.02,.82*(1.-smoothstep(.2,1.,d)));
 return;
 }
 vec2 uv=pos.xz+pos.y*vec2(.57,.93);
 float n=texture2D(grain,uv*.015).r;
 float n2=texture2D(grain,uv*.12).r;
 float n3=texture2D(grain,uv*.0019).r;
 vec3 base=col;
 float dist=length(eye-pos);
 float h=length(pos.xz-hero.xz);
 float surface=actor>.0?.92+n2*.16:.45+n*.32+n2*.36+n3*.36;
 vec3 light=vec3(.49,.65,.85)*(.67+.58*n3);
 light+=vec3(.38,.42,.47)*max(0.,1.-h*.17);
 if(actor>0.)light+=vec3(.36,.32,.24);
 for(int i=0;i<10;i++){
 vec3 v=pos-lights[i];
 light+=(lights[i].y<.9?vec3(.04,.86,1.):vec3(2.25,.72,.15))*(1.+.068*sin(time*7.))/(1.+dot(v,v)*.53);
 }
 if(actor>0.)light=min(light,vec3(1.51,1.4,1.43));
 vec3 c=base*surface*light;
 c=mix(c,1.-exp(-c*1.28),smoothstep(.63,1.32,c));
 if(max(base.r,base.g)>1.08)c=base;
 c+=vec3(flash);
 float fog=smoothstep(17.,39.,dist)*.93;
 c=mix(c,vec3(.098,.154,.215),fog);
 gl_FragColor=vec4(c,1.);
 }`
export class View{
 canvas=document.querySelector('#world') as HTMLCanvasElement
 overlay=document.querySelector('#fx') as HTMLCanvasElement
 c=this.overlay.getContext('2d')!
 engine=new Engine(this.canvas,true,{preserveDrawingBuffer:false,stencil:false,adaptToDeviceRatio:false})
 scene=new Scene(this.engine)
 camera=new FreeCamera('Moon',new Vector3(9,10,-9),this.scene)
 materials:ShaderMaterial[]=[]
 meshes=new Map<any,Mesh>();shadows=new Map<any,Mesh>();lights:Flame[]=[]
 labelBoxes:{o:Obj,x:number,y:number,w:number}[]=[]
 stamp='';time=0;zoom=16;range=16;follow=point();w=0;h=0;scale=1;alt=false;map=false;hover:Mob|undefined
 constructor(public game:Game){
  this.scene.clearColor=new Color4(.07,.11,.156,1);this.scene.skipPointerMovePicking=true
  this.camera.minZ=.1;this.camera.maxZ=80;this.camera.fov=.733
  const rng=random(660),noise=RawTexture.CreateLuminanceTexture(Uint8Array.from({length:65536},()=>rng()*256),256,256,this.scene,false,false,Texture.BILINEAR_SAMPLINGMODE)
  noise.wrapU=noise.wrapV=Texture.WRAP_ADDRESSMODE
  for(let type of [0,1,1,-1,2]){
   const m=new ShaderMaterial('basalt',this.scene,{vertexSource,fragmentSource},{attributes:['position','color'],uniforms:['world','worldViewProjection','eye','actor','hero','time','flash','lights','walk'],samplers:['grain'],needAlphaBlending:type<0})
   m.setTexture('grain',noise);m.backFaceCulling=false;m.setFloat('actor',type);m.setFloat('flash',0);this.materials.push(m)
  }
  this.resize();window.addEventListener('resize',()=>this.resize())
 }
 resize(){
  this.w=this.overlay.width=innerWidth;this.h=this.overlay.height=innerHeight
  this.scale=Math.max(.67,Math.min(this.w/1280,this.h/720));this.engine.resize()
  document.documentElement.style.setProperty('--scale',String(this.scale))
 }
 project(p:P,h=0){
  const m=this.scene.getTransformMatrix().m
  const w=m[3]*p.x+m[7]*h+m[11]*p.y+m[15]
  return point((1+(m[0]*p.x+m[4]*h+m[8]*p.y+m[12])/w)*this.w*.5,(1-(m[1]*p.x+m[5]*h+m[9]*p.y+m[13])/w)*this.h*.5)
 }
 world(x:number,y:number){
  const ray=this.scene.createPickingRay(x,y,Matrix.Identity(),this.camera)
  let v=ray.origin.add(ray.direction.scale(-ray.origin.y/ray.direction.y))
  return point(v.x,v.z)
 }
 pick(x:number,y:number){
  let best=1e4,mob:Mob|undefined,obj:Obj|undefined
  for(let b of this.labelBoxes)if(Math.abs(x-b.x)<b.w/2&&Math.abs(y-b.y)<14*this.scale)obj=b.o
  for(let m of this.game.z.mobs)if(m.hp>0){
   let f=this.project(m),h=this.project(m,this.height(m))
   let d=Math.hypot(x-h.x,Math.max(0,y-f.y,h.y-y))
   if(d<best&&d<(m.k>=10?43:28)*this.scale){mob=m;best=d}
  }
  const p=this.world(x,y)
  if(!obj&&!mob)for(let o of this.game.z.objects)if(this.game.visible(o)&&(dist(o,p)<1.06||dist(point(x,y),this.project(o,1.1))<32*this.scale)){obj=o;break}
  this.hover=obj?undefined:mob
  return {mob:this.hover,obj,p}
 }
 height(m:Mob){return [0,4,7,8].includes(m.k)?1.22:m.k>=10&&m.k<12?4.4:2.3}
 reset(){
  for(let m of [...this.meshes.values(),...this.shadows.values()])m.dispose()
  this.meshes.clear();this.shadows.clear()
  const s=this.game.s,{g,lights}=land(s.z,s.seed)
  this.lights=lights;this.meshes.set('ground',g.mesh(this.materials[0]))
  this.follow={...s.p}
 }
 place(key:any,p:P,create:()=>Geo,a:number,size:number,shadow=0){
  let m=this.meshes.get(key)
  if(!m){
   m=create().mesh(this.materials[1]);this.meshes.set(key,m)
   if(shadow){
    let g=new Geo();g.col(0,.059,0,1,.001,0,1,18)
    this.shadows.set(key,g.mesh(this.materials[3]))
   }
  }
  m.setEnabled(true);m.position.set(p.x,0,p.y);m.rotation.y=a;m.scaling.setAll(size)
  let sh=this.shadows.get(key)
  if(sh){sh.setEnabled(true);sh.position.copyFrom(m.position);sh.scaling.set(shadow,1,shadow)}
  return m
 }
 render(delta:number){
  const g=this.game,s=g.s,menu=g.panel==='start',t=this.time+=delta
  const stamp=[s.seed,s.z,s.hero,s.variant,s.way,menu].join(':')
  if(stamp!==this.stamp){this.stamp=stamp;this.reset()}
  const f=this.follow,k=1-Math.exp(-delta*13)
  f.x+=(s.p.x-f.x)*k;f.y+=(s.p.y-f.y)*k
  this.range+=((menu?5.5:g.boss?Math.max(this.zoom,17.5):this.zoom)-this.range)*Math.min(1,delta*10)
  if(menu)this.range=5.5
  const pitch=menu?.12:.663,d=this.range*Math.cos(pitch)*.707
  const target=new Vector3(f.x-(menu?.99:0),menu?1.15:.46,f.y-(menu?.99:0))
  this.camera.position.set(target.x+d,target.y+Math.sin(pitch)*this.range,target.z-d);this.camera.setTarget(target)
  for(let m of this.meshes.values())m.setEnabled(false)
  this.meshes.get('ground')!.setEnabled(true)
  for(let m of this.shadows.values())m.setEnabled(false)
  const h=this.place('warden',s.p,()=>figure(-1-s.hero,s.variant),menu?2.12+.12*Math.sin(t*.54):s.a,1.03,1.06)
  h.material=this.materials[4]
  h.position.y=Math.abs(Math.sin(g.walk))*.047+.017*Math.sin(t*3)
  h.rotation.x=g.dash>0?.56:g.anim>0?Math.sin(g.anim*8.45)*.235:.02
  h.rotation.y+=g.anim>0?Math.sin(g.anim*16)*.64:0
  h.rotation.z=menu?Math.sin(t*1.6)*.017:Math.cos(g.walk)*.038
  const lights=this.lights.slice()
  for(let o of g.z.objects)if(g.visible(o)&&dist(o,s.p)<22){
   if(o.type==='way'||o.type==='shrine')lights.push({...o,h:.8,c:'#48efff',s:1})
   if(o.type==='gate'||menu)continue
   const m=this.place(o,o,()=>prop(o,s.way),['way','shrine','chest','stash'].includes(o.type)?-.53:dir(o,s.p),1,o.item?0:.95)
   if(o.item){m.position.y=.15+Math.sin(t*3)*.11;m.rotation.y=t*2}
  }
  for(let m of g.z.mobs)if(m.hp>0&&dist(m,s.p)<19){
   const size=m.k===11?2.06:m.k===10?1.86:m.elite>=0?1.25:m.k===0?.86:m.k===4?.71:1
   const v=this.place(m,m,()=>figure(m.k),m.a,size,size*1.06)
   v.rotation.x=m.wind>0?-.24:m.hit>0?.23:0
   v.rotation.z=Math.sin(t*5+m.id)*(m.awake?.068:.027)
   v.position.y=m.k===7?.37:Math.abs(Math.sin(t*6+m.id))*.055
   v.material=this.materials[m.hit>.045?2:1]
  }
  let list=lights.sort((a,b)=>dist(s.p,a)-dist(s.p,b)).slice(0,10).flatMap(l=>[l.x,l.h,l.y])
  while(list.length<30)list.push(200)
  for(let mat of this.materials){
   mat.setFloat('walk',g.walk);mat.setArray3('lights',list);mat.setVector3('eye',this.camera.position);mat.setVector3('hero',new Vector3(s.p.x,0,s.p.y));mat.setFloat('time',t)
  }
  this.materials[2].setFloat('flash',.52)
  this.scene.render()
  this.paint(menu,lights)
 }
 glow(p:P,r:number,color:string,alpha=.6){
  const c=this.c
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha=alpha
  let f=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r)
  f.addColorStop(0,color);f.addColorStop(.43,color+'50');f.addColorStop(1,color+'00')
  c.fillStyle=f;c.fillRect(p.x-r,p.y-r,r*2,r*2);c.restore()
 }
 circle(p:P,r:number,color:string,fill=0,width=1.5,start=0,len=Math.PI*2){
  const c=this.c;c.beginPath()
  for(let i=0;i<=48;i++){let v=this.project(offset(p,start+i*len/48,r),.086);c.lineTo(v.x,v.y)}
  c.strokeStyle=color;c.lineWidth=width*this.scale;c.stroke()
  if(fill){c.save();c.fillStyle=color;c.globalAlpha=fill;c.fill();c.restore()}
 }
 label(p:P,text:string,color:string,size=15){
  const c=this.c
  c.font='bold '+size*this.scale+'px "Alegreya Sans",serif';c.textAlign='center';c.textBaseline='middle';c.lineWidth=3
  c.strokeStyle='#090a10';c.strokeText(text,p.x,p.y);c.fillStyle=color;c.fillText(text,p.x,p.y)
 }
 paint(menu:boolean,lights:Flame[]){
  const c=this.c,t=this.time,g=this.game,s=g.s,u=this.scale,W=this.w,H=this.h
  this.labelBoxes=[];c.clearRect(0,0,W,H)
  for(let l of lights){
   if(dist(s.p,l)>18)continue
   if(menu&&l.x===-2.1)continue
   const way=l.h<1,pt=this.project(l,way?1.8:1.53)
   if(pt.x< -120||pt.x>W+120||pt.y< -160||pt.y>H+180)continue
   const v=Math.max(.45,dist(pt,this.project(l,way?2.8:2.53))/48)
   this.glow(pt,107*v,l.c,.34)
   this.glow(pt,42*v,l.c,.65)
   if(!way){
    for(let j=0;j<12;j++){
     let a=t*6+j*81+l.x,r=(t*1.8+j*.237)%1
     let x=pt.x+Math.sin(a*.43)*v*10,y=pt.y-r*v*29
     c.fillStyle=r<.41?'#fff3a6':'#ff8a22';c.globalAlpha=1-r*.66
     c.beginPath();c.moveTo(x-v*7*(1-r),y+6*v);c.lineTo(x+Math.sin(a)*6*v,y-v*19*(1-r));c.lineTo(x+v*7*(1-r),y+6*v);c.fill()
     c.globalAlpha=1
    }
   }
   for(let i=0;i<14;i++){
    let a=(t*.47+i*.71)%1
    c.globalAlpha=1-a;c.fillStyle=way?'#9bffff':'#ffc159'
    c.fillRect(pt.x+(Math.sin(i*58.4+t)*19+a*16)*v,pt.y-a*100*v,v*2,v*3);c.globalAlpha=1
   }
  }
  for(let i=0;i<(menu?220:105);i++){
   let x=((i*1273.741+t*14+Math.sin(i+t)*13)%W),y=((i*593.7+H*1000-t*(12+13*Math.sin(i*4)))%H)
   c.fillStyle=i%4?'#dfebfa66':'#ff9e4f';c.fillRect(x,y,u*(i%3+1)*.64,u*1.7)
  }
  const shade=c.createRadialGradient(W*.5,H*.46,H*.24,W*.5,H*.46,W*.59)
  shade.addColorStop(0,'#04071700');shade.addColorStop(1,'#01040ce6');c.fillStyle=shade;c.fillRect(0,0,W,H)
  if(menu)return
  for(let a of g.areas){
   let color=({frost:'#94dbff',blight:'#db68ff',ward:'#53ffe6',rain:'#fcda81',pool:'#ae94ff'} as Record<string,string>)[a.kind]||'#ff502a'
   let progress=1-a.left/a.total
   if(a.kind==='beam'){
    c.beginPath()
    for(let [i,j] of [[1,1],[-1,1],[-1,-1],[1,-1]]){
     let p=this.project(offset(offset(a,a.a,16*i),a.a+1.571,j*a.r));c.lineTo(p.x,p.y)
    }
    c.closePath();c.strokeStyle=color;c.stroke();c.fillStyle=color+'5e';c.fill()
   }else{
    this.circle(a,a.r,color,.15,2);this.circle(a,a.r*progress,color,.16,1)
   }
  }
  this.circle(s.p,.73,'#ffdd86',0,1.5)
  if(g.guard>0||g.veil>0)this.circle(s.p,1.03,'#7dfaff',.11,2.5)
  if(g.move)this.circle(g.move,.22,'#ffde80')
  if(g.flash>0&&s.settings.motion){
   c.fillStyle='#cf2221'+Math.round(g.flash*122).toString(16).padStart(2,'0');c.fillRect(0,0,W,H)
  }
  for(let m of g.z.mobs)if(m.hp>0){
   const p=this.project(m,this.height(m)+.21)
   if(g.target===m||this.hover===m)this.circle(m,m.k>=10?1.6:.86,'#ff7952',0,2.2)
   if(m.elite>=0)this.circle(m,1,'#ffa633',.12)
   if(m.mark||m.burn>0||m.wind>0)this.label(point(p.x,p.y-16*u),m.wind>0?'!':m.mark?'◆':'♨',m.mark?'#81fffa':'#ff943e',21)
   if(m.awake||m.elite>=0||m===this.hover||m.k===12){
    let w=(m.elite>=0?75:53)*u
    c.fillStyle='#130f14';c.fillRect(p.x-w/2-2,p.y-2,w+4,7*u)
    c.fillStyle=m.elite>=0?'#f6aa3f':'#e34536';c.fillRect(p.x-w/2,p.y,w*m.hp/m.max,3.7*u)
    if(this.hover===m||m.elite>=0)this.label(point(p.x,p.y-33*u),species[m.k][0]+(m.elite>=0?' • '+mods[m.elite]:''),'#ffdc97',15)
   }
  }
  for(let e of g.log){
   let a=e.age/e.duration,p=this.project(e,.9)
   c.save();c.globalAlpha=Math.min(1,(1-a)*2)
   if(e.kind==='num'){this.label(point(p.x+Math.sin(e.x*11+e.age)*14*u,p.y-(44+a*55)*u),e.text,e.color,e.r*20)}
   if(e.kind==='arc'||e.kind==='line'||e.kind==='beam'){
    c.shadowColor=e.color;c.shadowBlur=14
    for(let j=0;j<3;j++){
     c.beginPath()
     for(let i=0;i<19;i++){
      const arc=e.kind==='arc',beam=e.kind==='beam'
      let q=this.project(offset(e,e.a+(arc?(i/18-.5)*2.77:0),arc?e.r*(.8+a*.22-j*.06):beam?i*1.6-14:e.r*i/18),.93+j*.052)
      c.lineTo(q.x,q.y)
     }
     c.strokeStyle=j?e.color:'#fffada';c.lineWidth=(j?2:4)*(1-a)*u;c.stroke()
    }
   }else if(e.kind!=='num'){
    if(e.kind!=='spark')this.circle(e,e.r*(.54+.46*a),e.color,.12,2)
    if(e.kind==='burst'||e.kind==='spark'){
     this.glow(p,e.r*55*u,e.color,.54*(1-a))
     if(e.r>=2&&e.kind==='burst'){
      this.circle(e,e.r*(.48+.46*a),'#ffe5a7',0,3)
      for(let j=0;j<36;j++){
       let angle=j*.1745,r=e.r*(.54+a*.46)
       let base=this.project(offset(e,angle,r)),top=this.project(offset(e,angle+.047,r+.28),(.45+Math.sin(j*43)*.4)*Math.sin(a*3)*2)
       c.beginPath();c.moveTo(base.x-5*u,base.y);c.lineTo(top.x,top.y);c.lineTo(base.x+5*u,base.y)
       c.fillStyle=e.color+'b8';c.fill()
       this.glow(base,28*u,e.color,.44*(1-a))
      }
     }
     for(let i=0;i<23;i++){
      const q=this.project(offset(e,i*2.404,e.r*(.33+(i%7)/9)*a),.53+Math.sin(a*2.9)*(i%6)*.26)
      c.fillStyle=i%2?e.color:'#fff7c2';c.fillRect(q.x,q.y,3*u,(i%8+2)*u)
     }
    }
   }
   c.restore()
  }
  const goal=g.goal
  for(let o of g.z.objects)if(g.visible(o)){
   const d=dist(o,s.p),item=o.type==='item',active=goal===o
   if(d>14||item&&!s.settings.labels&&!this.alt&&d>2.3)continue
   const col=o.item?tints[o.item.tier]:active?'#ffcf67':o.type==='way'?'#93faf8':'#f6ebcd'
   let p=this.project(o,item?.93:o.type==='chest'||o.type==='stash'?1.39:2.85)
   if(item){if(d<2.25)p.y=Math.max(p.y,this.project(s.p).y+38*u);let q=this.project(o,.21);this.glow(q,25*u,col,.44);c.fillStyle=col;c.fillRect(q.x-1,p.y,2,q.y-p.y)}
   if(p.x<0||p.x>W||p.y<14*u||p.y>H-35*u)continue
   const text=(active?'◆  ':'')+(d<2.12?'[F]  ':'')+o.name
   c.font='bold '+16*u+'px "Alegreya Sans"'
   let w=c.measureText(text).width+21*u
   while(this.labelBoxes.some(b=>Math.abs(p.y-b.y)<24*u&&Math.abs(p.x-b.x)<(w+b.w)*.5))p.y-=25*u
   this.labelBoxes.push({o,...p,w})
   c.fillStyle='#070b11dc';c.fillRect(p.x-w/2,p.y-11*u,w,22*u)
   c.fillStyle=col;c.fillRect(p.x-w/2,p.y+11*u,w,1)
   this.label(p,text,col,16)
  }
  if(goal&&dist(s.p,goal)>6){
   let q=this.project(goal),dx=q.x-W*.5,dy=q.y-H*.5
   let a=Math.atan2(dy,dx),r=Math.min((W*.5-64*u)/Math.abs(Math.cos(a)),(H*.5-133*u)/Math.abs(Math.sin(a)))
   if(Math.hypot(dx,dy)>r){
    c.save();c.translate(W*.5+r*Math.cos(a),H*.5+r*Math.sin(a));c.rotate(a)
    c.beginPath();c.moveTo(16*u,0);c.lineTo(-9*u,10*u);c.lineTo(-3*u,0);c.lineTo(-9*u,-10*u);c.closePath()
    c.fillStyle='#ffda77';c.shadowColor='#f88720';c.shadowBlur=14;c.fill();c.restore()
   }
  }
 }
}



