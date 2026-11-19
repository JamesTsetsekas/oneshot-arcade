import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Color3,Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Batch, distantWorld, propArt, rgb, sailArt, skiffArt, terrainCell } from "./art.ts";
import { clamp,distance,rarities,supplies,TAU,weapons } from "./content.ts";
import { type Actor, type Drop, Match, type Signal } from "./simulation.ts";
import { ground, path, props, trace, type Vec3 } from "./world.ts";

const v = (p:Vec3) => new Vector3(p.x,p.y,p.z);
const viewDir = (yaw:number,pitch:number) => new Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
const badgeColors = ["#e99b6e","#e48868","#deb260","#bb9583","#a880b8","#d77869"];
const skyVertex = "precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 dir; void main(){dir=position;gl_Position=worldViewProjection*vec4(position,1.0);}";
const skyFragment = `
precision highp float;
varying vec3 dir;
float hash(vec2 n) { return fract(sin(dot(n,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p) {
 vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
float field(vec2 p) { return .53*noise(p)+.27*noise(2.1*p)+.13*noise(4.2*p)+.07*noise(8.4*p); }
void main(){
 vec3 d=normalize(dir);
 float h=max(0.,d.y);
 vec3 low=vec3(.773,.881,.824), high=vec3(.231,.601,.713);
 vec3 sky=mix(low,high,pow(h,.56));
 vec3 sun=normalize(vec3(-.48,.32,.76));
 float sunDist=length(d-sun);
 sky+=vec3(.16,.12,.055)*exp(-sunDist*sunDist*7.);
 sky=mix(sky,vec3(1.,.956,.791),1.-smoothstep(.048,.053,sunDist));
 if(d.y>0.008){
   vec2 uv=d.xz/(d.y+.16);
   float c=field(uv*2.35+vec2(7.6,-1.8));
   float m=smoothstep(.51,.68,c)*smoothstep(.02,.25,h)*(.77+.22*noise(uv));
   sky=mix(sky,mix(vec3(.781,.855,.825),vec3(1.,.962,.855),smoothstep(.58,.76,c)),m*.89);
   float r=abs(d.y-.19+.09*sin(d.x*3.5)+.045*sin(d.x*8.0));
   float arc=exp(-r*62.)*(.5+.5*sin(d.x*4.0+1.2))*smoothstep(.09,.55,d.z);
   sky=mix(sky,vec3(.78,.99,.89),arc*.48);
 }
 gl_FragColor=vec4(sky,1.);
}`;
const waterVertex = "precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec2 uv;void main(){uv=position.xz;gl_Position=worldViewProjection*vec4(position,1.);}";
const waterFragment = `
precision highp float; varying vec2 uv; uniform float time; uniform vec3 eye;
void main(){
 float near=clamp(length(uv-eye.xz)/720.,0.,1.);
 float ed=length(uv/vec2(220.,187.));
 float w=sin(uv.x*.39+uv.y*.62+time*.8)+sin(uv.y*1.48-uv.x*.13-time*.67);
 float rip=pow(max(0.,w*.48),8.);
 vec3 c=mix(vec3(.18,.59,.57),vec3(.36,.72,.66),.4+.27*sin(uv.x*.071+uv.y*.075));
 c=mix(c,vec3(.51,.81,.68),(.5+.5*sin(uv.y*.032))*exp(-abs(ed-.99)*8.)*.5);
 c+=rip*vec3(.14,.22,.16)*(1.-near);
 c=mix(c,vec3(.733,.854,.806),smoothstep(.08,1.,near));
 gl_FragColor=vec4(c,1.);
}`;

type ActorView = { root: TransformNode; body:Mesh; legs:Mesh[]; weapon:Mesh; sail:Mesh };
type DropView = { root:TransformNode; box:Mesh; lid:Mesh; gem:Mesh; beam:Mesh; glow:StandardMaterial; signature:string };

export class Renderer {
  readonly engine: Engine;
  readonly scene: Scene;
  readonly camera: FreeCamera;
  readonly sky: Mesh;
  readonly water: ShaderMaterial;
  readonly worldMat: StandardMaterial;
  readonly actors: ActorView[]=[];
  readonly loot: DropView[]=[];
  readonly storm: Mesh;
  readonly skiff: Mesh;
  readonly shadow: ShadowGenerator;
  readonly tracers: { mesh:Mesh; until:number }[]=[];
  readonly projectileViews: Mesh[]=[];
  readonly aimPosition=Vector3.Zero();
  elapsed=0;
  private lastMatch:Match|null=null;

  constructor(canvas:HTMLCanvasElement) {
    this.engine=new Engine(canvas,true,{ adaptToDeviceRatio:false, stencil:false, preserveDrawingBuffer:true, powerPreference:"high-performance" });
    if(this.engine.webGLVersion < 2) { this.engine.dispose(); throw new Error("Skybreak needs WebGL 2. Enable graphics acceleration and reload."); }
    this.engine.setHardwareScalingLevel(window.innerWidth > 1600 ? 1.13 : 1);
    this.scene=new Scene(this.engine);
    this.scene.clearColor=new Color4(.59,.79,.76,1);
    this.scene.fogMode=Scene.FOGMODE_EXP2;
    this.scene.fogColor=new Color3(.748,.848,.803);
    this.scene.fogDensity=.0028;
    this.camera=new FreeCamera("pilot camera",new Vector3(-95,32,-130),this.scene);
    this.camera.minZ=.18; this.camera.maxZ=1420; this.camera.fov=.96;
    const skyMat=new ShaderMaterial("stratosphere",this.scene,{vertexSource:skyVertex,fragmentSource:skyFragment},{attributes:["position"],uniforms:["worldViewProjection"]});
    skyMat.backFaceCulling=false; skyMat.disableDepthWrite=true;
    this.sky=CreateSphere("sky", {diameter:2360,segments:14},this.scene);
    this.sky.material=skyMat; this.sky.infiniteDistance=true; this.sky.isPickable=false;
    this.sky.renderingGroupId=0;
    this.water=new ShaderMaterial("void sea",this.scene,{vertexSource:waterVertex,fragmentSource:waterFragment},{attributes:["position"],uniforms:["worldViewProjection","time","eye"]});
    const ocean=CreateGround("void sea",{width:2400,height:2400},this.scene);
    ocean.position.y=-1.4; ocean.material=this.water; ocean.isPickable=false;
    const hemi=new HemisphericLight("sky fill",new Vector3(.2,1,-.18),this.scene);
    hemi.intensity=.88; hemi.diffuse=rgb("#fff4dc"); hemi.groundColor=new Color3(.49,.53,.49);
    const sun=new DirectionalLight("sun",new Vector3(.47,-.87,-.58),this.scene);
    sun.position.set(-24,32,-20); sun.intensity=1.38; sun.diffuse=rgb("#fff2d6");
    sun.shadowMinZ=1; sun.shadowMaxZ=120; sun.autoCalcShadowZBounds=false;
    sun.orthoLeft=-34; sun.orthoRight=34; sun.orthoTop=34; sun.orthoBottom=-34;
    this.shadow=new ShadowGenerator(1024,sun,true);
    this.shadow.usePercentageCloserFiltering=true; this.shadow.filteringQuality=ShadowGenerator.QUALITY_LOW;
    this.shadow.bias=.0014; this.shadow.normalBias=.033; this.shadow.setDarkness(.38);
    this.worldMat=this.material("weathered paint",Color3.White());
    this.worldMat.specularColor.set(.045,.045,.045);
    distantWorld(this.scene,this.worldMat).freezeWorldMatrix();
    for(let x=-225;x<225;x+=50) for(let z=-225;z<225;z+=50) {
      const terrain=terrainCell(x,z,50,35,this.scene,this.worldMat);
      terrain.receiveShadows=true; terrain.freezeWorldMatrix();
      const batch=new Batch();
      for(const p of props) if(p.x>=x&&p.x<x+50&&p.z>=z&&p.z<z+50) propArt(batch,p);
      if(batch.positions.length) {
        const cell=batch.mesh("salvage cell",this.scene,this.worldMat);
        cell.receiveShadows=true; cell.freezeWorldMatrix(); this.shadow.addShadowCaster(cell);
      }
    }
    this.skiff=skiffArt(new Batch()).mesh("transit skiff",this.scene,this.worldMat);
    this.skiff.rotation.y=Math.atan2(path.end.x-path.start.x,path.end.z-path.start.z);
    this.skiff.setEnabled(false);
    const rift=this.material("rift veil",rgb("#a465ef"),true,.22);
    rift.backFaceCulling=false;
    const ring=new Batch();
    for(let i=0;i<144;i++){
      const point=(angle:number,y:number)=>[Math.sin(angle*TAU/144),y,Math.cos(angle*TAU/144)];
      ring.triangle(point(i,-6),point(i+1,-6),point(i,38),i%9===0?"#cba2ff":"#8560d9");
      ring.triangle(point(i+1,-6),point(i+1,38),point(i,38),"#c3a5ff");
    }
    this.storm=ring.mesh("rift wall",this.scene,rift); this.storm.setEnabled(false);
    const tracerMat=this.material("ion tracer",rgb("#ffcc79"),true);
    for(let i=0;i<72;i++){
      const mesh=new Batch().shape("box",0,0,0,1,1,1,"#ffffff").mesh("tracer",this.scene,tracerMat);
      mesh.setEnabled(false);
      this.tracers.push({mesh,until:0});
    }
    const plasmaMat=this.material("charge",rgb("#8cecdc"),true);
    for(let i=0;i<42;i++) {
      const mesh=new Batch().shape("gem",0,0,0,1,1,2,"#ffffff").mesh("plasma",this.scene,plasmaMat);
      mesh.setEnabled(false); this.projectileViews.push(mesh);
    }
    for(let i=0;i<24;i++) this.actors.push(this.makeActor(i));
    for(let i=0;i<40;i++) this.loot.push(this.makeLoot(i));
  }

  material(name:string,color:Color3,unlit=false,alpha=1){
    const mat=new StandardMaterial(name,this.scene);
    mat.diffuseColor=color; mat.alpha=alpha;
    mat.specularColor.set(.05,.05,.05);
    if(unlit) { mat.disableLighting=true; mat.emissiveColor=color; mat.diffuseColor=Color3.White(); }
    return mat;
  }

  makeActor(i:number):ActorView {
    const root=new TransformNode("pilot rig",this.scene);
    const c=i===0?"#e7ba74":badgeColors[i%badgeColors.length];
    const cloth=i===0?"#3c777c":"#5d6670";
    const body=new Batch()
      .shape("round",0,1.11,0,.72,.85,.5,cloth)
      .shape("box",0,.88,0,.62,.14,.49,"#716452")
      .shape("round",0,1.63,.012,.49,.51,.46,c)
      .shape("box",0,1.64,.203,.36,.125,.115,"#344e56")
      .shape("box",0,1.665,.265,.29,.043,.024,"#98f1db")
      .shape("round",0,1.83,-.04,.34,.11,.36,c)
      .shape("round",-.38,1.24,.09,.30,.43,.29,c,0,-.53,-.16)
      .shape("round",.375,1.26,.11,.31,.43,.28,c,0,-.45,.14)
      .shape("round",-.28,1.07,.30,.23,.2,.45,cloth,0,.26,-.24)
      .shape("round",.34,1.13,.33,.24,.2,.41,cloth,0,.12,.12)
      .shape("box",0,1.16,-.28,.59,.69,.27,"#d1985e")
      .shape("box",0,1.29,-.43,.47,.28,.105,"#6b6759")
      .shape("box",0,1.18,-.49,.24,.087,.041,"#8ce0c9")
      .shape("tube",-.33,1.15,-.29,.13,.54,.13,"#b98363")
      .shape("tube",.33,1.1,-.29,.14,.47,.14,"#e2c195")
      .shape("box",0,.96,-.43,.49,.15,.15,"#a17157")
      .mesh("scavenger",this.scene,this.worldMat);
    body.parent=root; body.receiveShadows=true;
    const legs=[-.18,.18].map((x)=>{
      const leg=new Batch()
        .shape("round",0,-.16,0,.28,.46,.28,cloth,0,0,x*.28)
        .shape("box",0,-.42,.015,.245,.29,.24,"#9c8467")
        .shape("box",0,-.57,.08,.27,.20,.4,"#484e50")
        .mesh("pilot leg",this.scene,this.worldMat);
      leg.position.set(x,.67,0); leg.parent=root; return leg;
    });
    const weapon=new Batch()
      .shape("box",0,0,.05,.2,.19,.67,"#e0c9a4")
      .shape("box",0,.045,.03,.24,.065,.73,"#507178")
      .shape("box",0,-.13,.01,.15,.21,.17,"#a27658",0,.24)
      .shape("tube",0,.008,.49,.12,.43,.12,"#647d80",0,Math.PI/2)
      .shape("tube",0,.008,.68,.16,.075,.16,"#acdbcb",0,Math.PI/2)
      .mesh("ceramic wind weapon",this.scene,this.worldMat);
    weapon.parent=root; weapon.position.set(.33,1.17,.49);
    const sailRig=new TransformNode("wing-sail frame",this.scene); sailRig.parent=root;
    const sail=sailArt(new Batch()).mesh("wing-sail",this.scene,this.worldMat);
    sail.parent=sailRig;
    const rig=new Batch();
    for(const x of [-1,1]) rig.shape("tube",x*1.06,2.2,-.7,.025,2.48,.025,"#655b4d",0,-.24,-x*.8);
    rig.mesh("sail cords",this.scene,this.worldMat).parent=sailRig;
    sailRig.setEnabled(false);
    (sail.metadata ??= {}).rig=sailRig;
    if(i<12) {
      this.shadow.addShadowCaster(body);
      for(const leg of legs) this.shadow.addShadowCaster(leg);
    }
    root.setEnabled(false);
    return {root,body,legs,weapon,sail};
  }

  makeLoot(i:number):DropView {
    const root=new TransformNode("salvage",this.scene);
    const box=new Batch()
      .shape("box",0,.26,0,1.18,.5,.72,"#566f72")
      .shape("box",0,.22,-.37,1.06,.25,.059,"#9f7e65")
      .shape("box",0,.33,-.415,.33,.15,.055,"#91f0d6")
      .shape("box",0,.07,0,1.23,.14,.77,"#3f5b61")
      .mesh("resonance carrier",this.scene,this.worldMat);
    const lid=new Batch().shape("box",0,.05,-.38,1.22,.18,.78,"#b08d6a")
      .shape("box",0,.15,-.36,1.25,.065,.22,"#c5a68a")
      .mesh("cache lid",this.scene,this.worldMat);
    lid.position.set(0,.51,.39);
    const glow=this.material("loot resonance "+i,new Color3(.6,1,.9),true);
    const gem=new Batch().shape("gem",0,0,0,.34,.55,.34,"#ffffff").mesh("rarity sigil",this.scene,glow);
    const beam=new Batch().shape("tube",0,0,0,.055,3.4,.055,"#ffffff").mesh("loot beam",this.scene,glow);
    box.parent=root; lid.parent=root; gem.parent=root; beam.parent=root;
    root.setEnabled(false);
    return {root,box,lid,gem,beam,glow,signature:""};
  }

  impact(signal:Signal) {
    if(signal.type!=="shot") return;
    const from=v(signal.from), to=v(signal.to), n=Vector3.Distance(from,to);
    if(n<.065||Vector3.Distance(this.camera.position,from)>130) return;
    const item=this.tracers.find(x=>x.until<=this.elapsed);
    if(!item) return;
    const end=Vector3.Lerp(from,to,Math.min(n,100)/n);
    const start=Vector3.Lerp(from,end,Math.max(0,1-18/n));
    item.mesh.position.copyFrom(Vector3.Center(start,end));
    item.mesh.lookAt(end);
    item.mesh.scaling.set(.032,.032,Math.min(18,n));
    item.until=this.elapsed+.072;
    item.mesh.setEnabled(true);
  }

  update(match:Match|null, yaw:number,pitch:number,shoulder:number,dt:number) {
    this.elapsed+=dt;
    for(const fx of this.tracers) if(fx.until<=this.elapsed) fx.mesh.setEnabled(false);
    if(match!==this.lastMatch){
      this.lastMatch=match;
      for(const loot of this.loot) loot.root.setEnabled(false);
    }
    const look=viewDir(yaw,pitch);
    const player=match?.player;
    if(!match || !player) {
      const t=this.elapsed*.045;
      this.camera.position.set(-123+Math.sin(t)*20,39+Math.sin(t*.7)*6,-132+Math.cos(t)*6);
      this.camera.setTarget(new Vector3(-30,5,38));
      this.camera.fov=.90;
    } else if(player.mode==="aboard") {
      const angle=this.skiff.rotation.y;
      const pos=match.ship;
      this.camera.position.set(pos.x-Math.sin(angle)*17+Math.cos(angle)*8,pos.y+10,pos.z-Math.cos(angle)*17-Math.sin(angle)*8);
      this.camera.setTarget(new Vector3(pos.x+Math.sin(angle)*9,pos.y-5,pos.z+Math.cos(angle)*9));
      this.camera.fov=.99;
    } else {
      const air=player.mode!=="ground";
      const eye=new Vector3(player.x,player.y+(player.crouch?1.15:1.67),player.z);
      const dist=air?7.2:player.ads?2.45:4.45;
      const offset=air?.7:player.ads?.59:1.14;
      const side=new Vector3(Math.cos(yaw),0,-Math.sin(yaw));
      const desired=eye.subtract(look.scale(dist)).add(side.scale(offset*shoulder));
      desired.y+=air?1.15:.43;
      const delta=desired.subtract(eye);
      const n=delta.length();
      const safe=trace(eye,delta.normalizeToNew(),n,.23);
      this.aimPosition.copyFrom(safe<n ? eye.add(delta.scale(Math.max(.15,safe-.3)/n)) : desired);
      this.aimPosition.y=Math.max(this.aimPosition.y,ground(this.aimPosition.x,this.aimPosition.z)+.38);
      const teleport=Vector3.DistanceSquared(this.camera.position,this.aimPosition)>100;
      this.camera.position.copyFrom(teleport?this.aimPosition:Vector3.Lerp(this.camera.position,this.aimPosition,1-Math.exp(-dt*(air?12:21))));
      this.camera.setTarget(this.camera.position.add(look.scale(20)));
      this.camera.fov+=( (air?1.04:player.ads?.69:.95)-this.camera.fov)*(1-Math.exp(-dt*10));
    }
    this.water.setFloat("time",this.elapsed);
    this.water.setVector3("eye",this.camera.position);

    const sun=this.scene.lights.find(light=>light.name==="sun") as DirectionalLight;
    const cam=player && player.mode==="ground" ? player : {x:-71,y:4,z:-67};
    sun.position.set(cam.x-24,cam.y+30,cam.z+21);
    if(match && player) {
      this.skiff.setEnabled(match.phase==="staging"||match.phase==="insertion");
      this.skiff.position.copyFrom(v(match.ship));
      for(const [i,view] of this.actors.entries()) {
        const a=match.actors[i];
        const visible=Boolean(a?.alive && a.mode!=="aboard" && (i===0||distance(player,a)<155));
        view.root.setEnabled(visible);
        if(!visible) continue;
        this.updateActor(view,a);
      }
      const nearby=match.drops.filter(d=>distance(player,d)<100&&(!d.opened||d.items.length||Object.values(d.ammo).some(Boolean))).sort((a,b)=>distance(a,player)-distance(b,player)).slice(0,this.loot.length);
      this.loot.forEach((view,i)=>this.updateLoot(view,nearby[i]));
      this.storm.setEnabled(!match.practice&&match.field.damage>0);
      this.storm.position.set(match.field.current.x,0,match.field.current.z);
      this.storm.scaling.set(match.field.current.r,1,match.field.current.r);
    } else {
      this.skiff.setEnabled(true);
      this.skiff.position.set(-56,24,-32);
      this.storm.setEnabled(false);
      for(const view of this.actors) view.root.setEnabled(false);
    }
    for(const [i,mesh] of this.projectileViews.entries()) {
      const projectile=match?.projectiles[i];
      mesh.setEnabled(Boolean(projectile));
      if(!projectile) continue;
      mesh.position.copyFrom(v(projectile.from));
      mesh.lookAt(mesh.position.add(v(projectile.direction)));
      mesh.scaling.setAll(projectile.weapon==="gale"?.65:.22);
    }
    this.scene.render();
  }

  updateActor(view:ActorView,a:Actor) {
    view.root.position.copyFrom(v(a));
    view.root.rotation.y=a.yaw;
    const air=a.mode!=="ground";
    const stride=Math.min(1,a.speed/7);
    const walk=Math.sin(this.elapsed*(a.speed>6.5?12.5:8.5)+a.id);
    view.body.position.y=(a.crouch?-.40:0)+(air?0:Math.abs(walk)*stride*.07);
    view.body.rotation.x=air?.2:a.speed>7?.16:0;
    view.legs.forEach((leg,i)=>{
      leg.position.y=a.crouch?.42:.67;
      leg.rotation.x=air?(i===0?-.35:.28):walk*stride*(i===0?-1:1)*.68+(a.crouch?.37:0);
    });
    const item=a.inventory[a.slot];
    view.weapon.setEnabled(!air && item?.kind==="weapon");
    view.weapon.position.y=(a.crouch?.76:1.16)+(a.ads?.09:0);
    view.weapon.rotation.x=-a.pitch;
    view.weapon.scaling.z=item?.kind==="weapon" ? (weapons[item.id].range>95?1.36:weapons[item.id].range<45?.74:1) : 1;
    (view.sail.metadata.rig as TransformNode).setEnabled(a.mode==="sail");
  }

  updateLoot(view:DropView,d:Drop|undefined) {
    view.root.setEnabled(Boolean(d));
    if(!d) return;
    const item=d.items[0];
    const color=item?.kind==="weapon"?rarities[item.tier].color:item?.kind==="supply"?supplies[item.id].color:"#ced8ad";
    if(view.signature!==color) {
      view.signature=color;
      view.glow.emissiveColor=rgb(color);
    }
    view.root.position.set(d.x,d.y+.04,d.z);
    view.root.rotation.y=d.id*.72;
    view.box.setEnabled(d.type!=="ground");
    view.lid.setEnabled(d.type!=="ground");
    view.lid.rotation.x=d.opened?1.1:0;
    view.gem.position.set(0,(d.type==="ground"?.49:.99)+Math.sin(this.elapsed*2.7+d.id)*.12,0);
    view.gem.rotation.y=this.elapsed*1.6+d.id;
    view.beam.position.set(0,d.type==="ground"?1.2:1.65,0);
    view.beam.scaling.y=d.type==="capsule"?2.8:d.type==="ground"?.52:1;
  }

  aim(match:Match,yaw:number,pitch:number) {
    return match.aimPoint(this.camera.position,yaw,pitch,match.player.id);
  }

  quality(low:boolean) {
    this.engine.setHardwareScalingLevel(low?1.5:1);
    this.scene.shadowsEnabled=!low;
  }
}
