import * as T from "three"
import {Actor,Match,Fx} from "./sim"
import {world} from "./world"
import {Batch,V,glow} from "./mesh"
import {avatar,viewmodel} from "./models"
import {guns} from "./content"
import {dist,clamp} from "./map"
export class Renderer{
 scene=new T.Scene();camera=new T.PerspectiveCamera(58,1,.04,180)
 arms=new T.Scene();lens=new T.PerspectiveCamera(58,1,.025,5)
 game:T.WebGLRenderer
 models=Array.from({length:10},(_,i)=>avatar(+(i>=5)))
 items=guns.map((_,i)=>viewmodel(i))
 flashes:number[]=Array(10).fill(0);death:number[]=Array(10).fill(0)
 traces:{mesh:T.Mesh,life:number,max:number}[]=[]
 spike=new T.Group()
 smoke:T.Mesh[]=[];loot:T.Group[]=[]
 recoil=0;sway=0;inspect=0;draw=0;prevId=-1
 constructor(canvas:HTMLCanvasElement){
  this.game=new T.WebGLRenderer({canvas,antialias:true,powerPreference:"high-performance"})
  this.game.autoClear=false;this.game.shadowMap.enabled=true;this.game.shadowMap.type=T.PCFShadowMap
  this.game.shadowMap.autoUpdate=false;this.game.shadowMap.needsUpdate=true
  world(this.scene)
  this.models.forEach(m=>this.scene.add(m.root))
  this.items.forEach(m=>this.arms.add(m.root))
  const sun=new T.DirectionalLight(0xfff5ec,2.37);sun.position.set(-3,6,1)
  this.arms.add(new T.HemisphereLight(0xebfaff,0x869aba,1.62),sun)
  const b=new Batch(),l=new Batch()
  b.tube("#162538",0,.12,0,.32,.24);b.tube("#515d68",0,.34,0,.215,.55)
  for(let i=0;i<5;i++)l.tube("#ff4779",0,.2+i*.083,0,.221,.044)
  for(let i=0;i<3;i++)b.box("#151c28",Math.cos(i*2.094)*.239,.36,Math.sin(i*2.094)*.239,.123,.72,.114)
  b.build(this.spike,undefined,false);l.build(this.spike,glow,false);this.scene.add(this.spike)
  this.resize()
 }
 resize(){
  this.game.setPixelRatio(Math.min(1.5,window.devicePixelRatio,1920/innerWidth))
  this.game.setSize(innerWidth,innerHeight,false)
  this.camera.aspect=this.lens.aspect=innerWidth/innerHeight;this.lens.updateProjectionMatrix()
 }
 project(x:number,y:number,z:number){
  const p=new V(x,y,z).project(this.camera)
  return {x:(p.x+1)*640,y:(1-p.y)*360,on:p.z>=-1&&p.z<1}
 }
 effect(e:Fx){
  const p=e.p
  if(e.kind==="kill")this.death[e.victim!.id]=1
  if(e.kind!=="shot")return
  this.flashes[p.id]=.055
  if(!p.id)this.recoil=Math.min(1.3,this.recoil+.75*p.spec.kick)
  const start=new V(p.x,p.eye-.19,p.z)
  start.x+=Math.sin(p.yaw)*.6+Math.cos(p.yaw)*.18;start.z+=-Math.cos(p.yaw)*.6+Math.sin(p.yaw)*.18
  const end=new V(e.x!,e.y!,e.z!),b=new Batch()
  b.bar("#ffe486",start.clone().lerp(end,.17),end,.013)
  if(!e.victim)b.gem("#ffbd56",end.x,end.y,end.z,.07,.09,.07)
  const mesh=b.build(this.scene,new T.MeshBasicMaterial({vertexColors:true,transparent:true}),false)
  this.traces.push({mesh,life:.077,max:.077})
 }
 render(match:Match,p:Actor,menu:boolean,zoom:boolean,dt:number,t:number,motion:number){
  const aspect=this.camera.aspect,cam=this.camera
  if(menu){
   cam.position.set(-10.5,7.65,1.1)
   cam.lookAt(-24.3+Math.sin(t*.13)*.8,4.9,-10.5)
   cam.fov=61
  }else{
   cam.position.set(p.x,p.eye,p.z)
   cam.rotation.set(p.pitch,-p.yaw,0,"YXZ")
   cam.fov=zoom?28:58.72
  }
  cam.updateProjectionMatrix();cam.updateMatrixWorld()
  for(const a of match.players){
   const {root,body,legs}=this.models[a.id]
   const dead=this.death[a.id]
   root.visible=!menu&&a!==p&&(a.alive||dead>0)&&(a.team!==p.team||dist(a,p)>.82)
   this.flashes[a.id]-=dt
   if(!root.visible)continue
   if(a.alive)this.death[a.id]=0;else this.death[a.id]-=dt*.65
   root.position.set(a.x,a.y,a.z);root.rotation.set(a.alive?0:-clamp((1-dead)*4)*1.52,-a.yaw,0,"YXZ")
   body.position.y=-a.duck*.48;legs.forEach((leg,i)=>{
    leg.scale.y=1-a.duck*.5;leg.position.y=.88-a.duck*.45
    leg.rotation.x=Math.sin(a.stride*2.8+i*Math.PI)*.54*clamp(a.speed/4)
   })
  }
  this.spike.visible=!menu&&match.carrier<0
  this.spike.position.set(match.spike.x,0,match.spike.z)
  while(this.loot.length<match.drops.length){
   const root=new T.Group(),b=new Batch()
   b.box("#273447",0,.12,0,.88,.12,.19);b.box("#efebe2",0,.185,0,.41,.04,.16)
   b.box("#233448",.17,.13,.18,.14,.1,.28);b.box("#1d252e",-.53,.12,0,.4,.07,.07)
   b.build(root,undefined,false);this.scene.add(root);this.loot.push(root)
  }
  this.loot.forEach((s,i)=>{const d=match.drops[i];s.visible=!!d&&!menu;if(d)s.position.set(d.x,0,d.z)})
  while(this.smoke.length<match.clouds.length){
   const m=new T.Mesh(new T.SphereGeometry(3.2,26,18),new T.MeshLambertMaterial({color:0x81909f,side:T.DoubleSide,flatShading:true}))
   this.scene.add(m);this.smoke.push(m)
  }
  this.smoke.forEach((s,i)=>{
   const c=match.clouds[i];s.visible=!!c&&!menu
   if(c){s.position.set(c.x,1.25,c.z);s.rotation.y=t*.16}
  })
  this.traces=this.traces.filter(({mesh},i)=>{
   const e=this.traces[i];e.life-=dt
   ;(mesh.material as T.Material).opacity=clamp(e.life/e.max)
   if(e.life<=0){this.scene.remove(mesh);mesh.geometry.dispose();(mesh.material as T.Material).dispose();return false}
   return true
  })
  this.game.clear()
  this.game.render(this.scene,cam)
  if(menu)return
  const id=p.weapon.id,item=this.items[id],model=item.root
  this.items.forEach((m,j)=>m.root.visible=j===id)
  this.recoil*=Math.exp(-dt*18);this.sway+=(p.speed/5-this.sway)*clamp(dt*10)
  if(id!==this.prevId){this.draw=1;this.prevId=id}
  this.draw=Math.max(0,this.draw-dt*5);this.inspect=Math.max(0,this.inspect-dt)
  const bob=this.sway*.013*motion,phase=p.stride*2.65,fire=this.recoil,reload=Math.sin(p.reload/p.spec.reload*Math.PI),
   inspect=Math.sin(this.inspect*Math.PI/1.6),down=p.interact?.34:0
  model.position.set(.269+Math.cos(phase)*bob+.032*reload+.065*inspect,
    -.191+Math.sin(phase*2)*bob*.65+.003*Math.sin(t*2)*motion-.115*reload-.18*this.draw-down,
    -.051+.045*fire+.02*Math.sin(phase)*bob+.06*reload)
  model.rotation.set(.075*fire-.024-.33*reload-.23*this.draw,.151+.27*inspect-.11*reload,-.04+.74*reload+.47*inspect,"YXZ")
  item.flash.visible=this.flashes[p.id]>0
  this.lens.fov=aspect<1.52?65:58
  this.lens.updateProjectionMatrix()
  this.game.clearDepth()
  if(!zoom&&(p.alive||match.phase==="end"))this.game.render(this.arms,this.lens)
 }
}

