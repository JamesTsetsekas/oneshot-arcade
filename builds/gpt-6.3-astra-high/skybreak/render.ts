import {Engine} from '@babylonjs/core/Engines/engine'
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera'
import {Matrix,Viewport} from '@babylonjs/core/Maths/math'
import {Geo,material,Scene,Vector3,Mesh,pos} from './mesh'
import {island,sky} from './island'
import {character,lootModel,skiff} from './models'
import {colors} from './content'
import {Actor,Match,camera,forward,type Signal} from './sim'
import {dist,ground,clamp,type Vec} from './world'
const V=Vector3
export class View{
 scene:Scene;cam:FreeCamera;engine:Engine
 materials;heroes;wheels;dome;ship;storm;shade;shadows:Mesh[]=[];beams:Mesh[]=[]
 drops:Mesh[]=[];display=new Map<number,{model:Mesh,beam:Mesh,shadow:Mesh}>()
 fx:{life:number,m:Mesh}[]=[];numbers:{life:number,p:Vec,txt:string,c:string}[]=[]
 hero=new Actor(0,'');menuClock=0;fov=90;quality=1;shake=0;motion=true
 constructor(public canvas:HTMLCanvasElement){
  const engine=this.engine=new Engine(canvas,true,{preserveDrawingBuffer:false,stencil:false},false)
  const scene=this.scene=new Scene(engine)
  scene.skipPointerMovePicking=true;scene.autoClear=true
  const cam=this.cam=new FreeCamera('camera',new V(0,8,-23),scene)
  cam.inputs.clear();cam.minZ=.055;cam.maxZ=1250;cam.fovMode=1
  const [solid,alpha,skyMat,water,storm,land]=this.materials=['solid','alpha','sky','water','storm','land'].map(k=>material(scene,k))
  this.dome=sky(solid,skyMat,water)
  this.wheels=island(solid,alpha,land)
  this.heroes=Array.from({length:24},(_,i)=>character(solid,i))
  this.ship=skiff().build(solid,'transit')
  const shade=new Geo();shade.shadow(0,0,.69,.51,0,.4);this.shade=shade.build(alpha)
  for(let i=0;i<24;i++)this.shadows.push(this.shade.clone('contact'))
  this.shade.setEnabled(false)
  const wall=new Geo();wall.tube(0,38,0,1,1,90,'#9676fd',96);this.storm=wall.build(storm)
  for(let i=-1;i<12;i++){
   const m=lootModel(i).build(solid,'loot');m.setEnabled(false);this.drops.push(m)
  }
  for(const c of colors){
   const g=new Geo()
   for(let i=0;i<8;i++){
    const a=i*Math.PI/4,b=a+Math.PI/4
    g.face([[.23*Math.sin(a),0,.23*Math.cos(a)],[.23*Math.sin(b),0,.23*Math.cos(b)],[.043*Math.sin(b),2.1,.043*Math.cos(b)],[.043*Math.sin(a),2.1,.043*Math.cos(a)]],c,1,.21)
   }
   g.ring(0,.05,0,.53,.052,c,16,.94)
   const m=g.build(alpha);m.setEnabled(false);this.beams.push(m)
  }
  this.hero.mode='land';this.hero.x=3.67;this.hero.z=-19.6;this.hero.y=6;this.hero.yaw=-1.91;this.hero.bag[0]={id:0,tier:1,n:30}
  window.addEventListener('resize',()=>this.resize())
  this.resize()
 }
 resize(){this.engine.setHardwareScalingLevel(this.quality);this.engine.resize()}
 clear(){
  this.display.forEach(m=>{m.model.dispose();m.beam.dispose();m.shadow.dispose()});this.display.clear()
  this.fx.forEach(o=>o.m.dispose());this.fx=[];this.numbers=[]
 }
 effect(e:Signal){
  if(e.kind==='shot'||e.kind==='spring'&&e.end){
   if(!e.end)return
   const g=new Geo(),a=e.p,b=e.end
   g.bar([a.x,a.y,a.z],[b.x,b.y,b.z],e.kind==='shot'?.014:.036,e.enemy?'#ff882e':'#fff895',.009,4)
   g.blob(a.x,a.y,a.z,.27,.24,.3,'#ffe167',5)
   this.fx.push({life:.092,m:g.build(this.materials[0])})
   if(!e.enemy)this.shake=.065
  }
  if(e.value)this.numbers.push({p:e.p,life:.88,txt:e.value,c:e.kind==='head'?'#ffce41':e.kind==='shield'?'#69f6ff':'#fff'})
 }
 project(p:Vec){
  const r=V.Project(new V(p.x,p.y,p.z),Matrix.IdentityReadOnly,this.scene.getTransformMatrix(),new Viewport(0,0,innerWidth,innerHeight))
  return r.z>0&&r.z<1?r:null
 }
 draw(m:Match|null,t:number,delta:number){
  const a=m?.viewer??this.hero,deck=a.mode==='deck',air=a.mode!=='land',cam=this.cam
  const c=camera(a)
  if(!m){
   cam.position.set(3,7.48,-22.45);cam.setTarget(new V(-4,8.8,6));cam.fov=1.42
  }else{
   cam.position.set(c.pos.x,c.pos.y,c.pos.z)
   cam.setTarget(cam.position.add(new V(c.dir.x,c.dir.y,c.dir.z)))
   const f=(a.ads?(a.held?.id===5?38:57):this.fov+(air?8:0)+(a.speed>6?4:0))*Math.PI/180
   cam.fov+=(f-cam.fov)*Math.min(1,delta*14)
  }
  this.shake=Math.max(0,this.shake-delta)
  if(this.motion)cam.position.y+=this.shake*.42
  this.dome.position.copyFrom(cam.position)
  for(const s of this.materials){s.setVector3('eye',cam.position);s.setFloat('clock',t)}
  this.wheels.forEach((n,i)=>n.rotation.z=t*.32+i)
  for(const g of this.scene.meshes)if(g.metadata==='grass')g.setEnabled(dist(a,g.getBoundingInfo().boundingSphere.centerWorld)<(this.quality>1?62:99))
  this.ship.setEnabled(deck)
  if(deck){pos(this.ship,a);this.ship.rotation.z=.045*Math.sin(t*2)}
  this.storm.setEnabled(!!m&&!m.practice)
  if(m){this.storm.scaling.set(m.field.r,1,m.field.r);this.storm.position.set(m.field.x,0,m.field.z)}
  for(let i=0;i<this.heroes.length;i++){
   const v=m?m.actors[i]:i?null:a,obj=this.heroes[i]
   const show=!!v&&v.alive&&v.mode!=='deck'&&(i!==a.id||!m||c.t>.29)
   obj.root.setEnabled(show);this.shadows[i].setEnabled(show&&!air&&!!v&&v.altitude<2)
   if(!show||!v)continue
   pos(obj.root,v);obj.root.rotation.y=v.yaw;obj.pose(v,t,!m)
   this.shadows[i].position.set(v.x+.17,v.vy?ground(v.x,v.z):v.y,v.z+.14)
  }
  const keep=new Set<number>()
  if(m&&!deck)for(const l of m.loot){
   if(dist(l,a)>55&&!l.supply)continue
   keep.add(l.id)
   let node=this.display.get(l.id)
   if(!node){
    const model=this.drops[(l.it?.id??-1)+1].clone('pick'),beam=this.beams[l.it?.tier??4].clone('beam'),shadow=this.shade.clone('shade')
    for(const k of [model,beam,shadow])k.setEnabled(true)
    node={model,beam,shadow};this.display.set(l.id,node)
   }
   const {model,beam,shadow}=node
   pos(model,l);pos(beam,l);pos(shadow,l)
   if(!l.box){model.rotation.y=t*1.4+l.id;model.position.y+=.59+Math.sin(t*2+l.id)*.088}
   else{beam.scaling.y=l.supply?14:1.65;model.rotation.y=-.28}
  }
  for(const [id,o] of this.display)if(!keep.has(id)){o.model.dispose();o.beam.dispose();o.shadow.dispose();this.display.delete(id)}
  this.scene.render()
  this.fx=this.fx.filter(f=>{if((f.life-=delta)>0)return true;f.m.dispose();return false})
  this.numbers=this.numbers.filter(n=>(n.life-=delta)>0)
 }
}
