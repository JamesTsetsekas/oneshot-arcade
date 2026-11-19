import { Color4, Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Engine } from '@babylonjs/core/Engines/engine';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { atmosphere, box, buildWorld, color, matte, strut, tube } from './art';
import { teams, weapons, type Point } from './content';
import { clamp } from './geometry';
import { eye, type Actor, type GameEvent, type Match } from './simulation';

const vec=(p:Point)=>new Vector3(p.x,p.y,p.z);
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const FOV=(horizontal:number,aspect:number)=>2*Math.atan(Math.tan(horizontal*Math.PI/360)/aspect);
type VisualSettings = { fov:number; quality:'Sharp'|'Performance'; motion:boolean };
type BotView = { root:TransformNode; body:TransformNode; legs:TransformNode[]; arms:TransformNode[]; phase:number };
type Effect = { mesh:Mesh; age:number; duration:number; base:number; ring:boolean };
const blue='#73eee7';

export class Renderer {
  readonly engine: Engine;
  readonly scene: Scene;
  readonly camera: FreeCamera;
  readonly fp: Scene;
  private fpCamera: FreeCamera;
  private world: ReturnType<typeof buildWorld>;
  private sea: ReturnType<typeof atmosphere>;
  private bots: BotView[] = [];
  private guns: TransformNode[] = [];
  private effects: Effect[] = [];
  private charges = new Map<number,Mesh>();
  private rings = new Map<object,Mesh>();
  private projectileMaterials: StandardMaterial[];
  private impact: StandardMaterial;
  private tracer: StandardMaterial;
  private scan: StandardMaterial;
  private flash: StandardMaterial;
  private flashNode: Mesh;
  private kick=0;
  private gesture=0;
  private stance=1.68;
  private sway=0;
  private drift=0;
  private sprint=0;
  private shadow: ShadowGenerator;
  private lastShot=-10;

  constructor(canvas: HTMLCanvasElement, onLost:()=>void) {
    this.engine=new Engine(canvas,true,{stencil:true,preserveDrawingBuffer:true,disableWebGL2Support:false,powerPreference:'high-performance'});
    if(this.engine.webGLVersion<2) { this.engine.dispose(); throw new Error('WebGL 2 is required to render Relay Station K-17.'); }
    this.engine.onContextLostObservable.add(onLost);
    this.scene=new Scene(this.engine);
    this.scene.clearColor=new Color4(.55,.72,.78,1);
    this.scene.fogMode=Scene.FOGMODE_EXP2;
    this.scene.fogDensity=.008;
    this.scene.fogColor=new Color3(.63,.75,.77);
    this.scene.skipPointerMovePicking=true;
    this.camera=new FreeCamera('View',new Vector3(0,2,-30),this.scene);
    this.camera.minZ=.045; this.camera.maxZ=1150;
    this.camera.inputs.clear();
    const fill=new HemisphericLight('Marine sky',new Vector3(.1,1,.2),this.scene);
    fill.intensity=.76; fill.diffuse=color('#daeef8'); fill.groundColor=color('#7e9291');
    const sun=new DirectionalLight('Late sun', new Vector3(.58,-.68,.38),this.scene);
    sun.position.set(-38,48,-30); sun.intensity=1.16; sun.diffuse=color('#fff0d6');
    sun.autoCalcShadowZBounds=false; sun.shadowMinZ=1; sun.shadowMaxZ=126;
    sun.shadowOrthoScale=.07;
    sun.shadowFrustumSize=94;
    this.scene.ambientColor=color('#718c94');
    this.sea=atmosphere(this.scene);
    this.world=buildWorld(this.scene);
    this.shadow=new ShadowGenerator(1536,sun);
    this.shadow.usePercentageCloserFiltering=true;
    this.shadow.filteringQuality=ShadowGenerator.QUALITY_LOW;
    this.shadow.bias=.0011; this.shadow.normalBias=.075;
    this.shadow.getShadowMap()!.refreshRate=2; this.shadow.darkness=.26;
    this.world.casters.forEach(m=>this.shadow.addShadowCaster(m));
    this.createBots();
    this.tracer=matte(this.scene,'Tracer','#fff0be',1);
    this.scan=matte(this.scene,'Pulse',blue,.74);
    this.impact=matte(this.scene,'Impact','#ffab60',.83);
    this.projectileMaterials=[this.impact,this.scan];
    this.fp=new Scene(this.engine);
    this.fp.autoClear=false; this.fp.autoClearDepthAndStencil=true;
    this.fp.skipPointerMovePicking=true;
    this.fpCamera=new FreeCamera('Weapon lens',Vector3.Zero(),this.fp);
    this.fpCamera.minZ=.02; this.fpCamera.maxZ=10; this.fpCamera.inputs.clear();
    const key=new DirectionalLight('Viewmodel key',new Vector3(.45,-.75,.8),this.fp);
    key.diffuse=color('#fff3e4'); key.intensity=1.6;
    const vmFill=new HemisphericLight('Viewmodel fill',new Vector3(-.7,1,-.5),this.fp);
    vmFill.intensity=.85; vmFill.diffuse=color('#cce4f5'); vmFill.groundColor=color('#839797');
    this.buildGuns();
    this.flash=matte(this.fp,'Flash','#ffbb65',1.15);
    this.flashNode=MeshBuilder.CreateSphere('Muzzle',{diameter:.105,segments:5},this.fp);
    this.flashNode.scaling.z=2.1; this.flashNode.material=this.flash; this.flashNode.setEnabled(false);
  }
  private createBots() {
    const scene=this.scene, graphite=matte(scene,'Suit trim','#293840'), black=matte(scene,'Composite pads','#1d2a30');
    const light=matte(scene,'Steel accents','#79898b'), visor=matte(scene,'Visor','#193641',.30), gloves=matte(scene,'Gloves','#253840');
    const fabrics=[matte(scene,'Tideline fabric','#506a6b'),matte(scene,'Vanguard fabric','#706353')];
    const shells=[matte(scene,'Tideline armor','#929f90'),matte(scene,'Vanguard armor','#aa9583')];
    const accents=teams.map(t=>matte(scene,t.name+' IFF',t.rgb,.75));
    for(let i=1;i<12;i++) {
      const team=i<6?0:1, cloth=fabrics[team], armor=shells[team], iff=accents[team];
      const root=new TransformNode('Infantry '+i,scene);
      const body=new TransformNode('Torso',scene); body.parent=root;
      const detail=(n:string,w:number,h:number,d:number,x:number,y:number,z:number,m:StandardMaterial,p=body)=>box(scene,n,w,h,d,x,y,z,m,p);
      detail('Torso weave',.52,.51,.29,0,1.26,0,cloth);
      const chest=detail('Chest plate',.52,.31,.095,0,1.29,.18,armor);
      this.shadow.addShadowCaster(chest);
      detail('Utility belt',.55,.105,.36,0,1.02,0,graphite);
      detail('Carrier',.43,.45,.16,0,1.31,-.21,graphite);
      detail('Pack lid',.43,.08,.18,0,1.51,-.22,armor);
      detail('Power unit',.16,.36,.1,.14,1.27,-.28,light);
      detail('IFF',.24,.048,.033,-.095,1.38,-.308,iff);
      detail('Breast tag',.28,.046,.022,0,1.41,.24,iff);
      for(let j=-1;j<=1;j++) detail('Pouch',.109,.19,.08,j*.14,1.19,.251,cloth);
      const helm=MeshBuilder.CreateSphere('Helmet',{diameter:.39,segments:8},scene);
      helm.scaling.set(1,1.03,.91); helm.position.set(0,1.69,0); helm.parent=body; helm.material=armor;
      this.shadow.addShadowCaster(helm);
      detail('Visor',.293,.107,.074,0,1.69,.162,visor);
      detail('Mask',.244,.105,.08,0,1.60,.136,black);
      for(const side of [-1,1]) detail('Earpiece',.07,.145,.18,side*.188,1.68,-.008,graphite);
      detail('Helmet seam',.22,.055,.08,0,1.76,-.147,iff);
      const legs:TransformNode[]=[], arms:TransformNode[]=[];
      for(const side of [-1,1]) {
        const leg=new TransformNode('Leg',scene);leg.parent=root;leg.position.set(side*.153,1,0); legs.push(leg);
        const shin=detail('Trousers',.225,.80,.212,0,-.45,0,cloth,leg);
        detail('Knee plate',.17,.17,.075,0,-.46,.116,armor,leg);
        detail('Boot',.21,.15,.32,0,-.911,.046,black,leg);
        this.shadow.addShadowCaster(shin);
        const arm=new TransformNode('Arm',scene);arm.parent=body;arm.position.set(side*.34,1.40,0);arms.push(arm);
        detail('Sleeve',.175,.36,.175,0,-.124,.018,cloth,arm);
        detail('Shoulder pad',.183,.132,.181,0,-.006,0,armor,arm);
        detail('IFF patch',.111,.052,.089,side*.063,-.031,.077,iff,arm);
        detail('Forearm',.155,.17,.33,-side*.047,-.235,.153,cloth,arm);
        detail('Glove',.153,.13,.16,-side*.08,-.206,.34,gloves,arm);
        arm.rotation.x=-.45;
      }
      detail('Carbine receiver',.132,.125,.51,.19,1.36,.39,graphite);
      detail('Carbine barrel',.058,.055,.23,.19,1.365,.73,black);
      detail('Magazine',.087,.16,.111,.19,1.24,.401,graphite);
      root.setEnabled(false);
      this.bots.push({root,body,legs,arms,phase:i*1.33});
    }
  }
  private buildGuns() {
    const scene=this.fp;
    const dark=matte(scene,'Anodized slate','#26323b'), plate=matte(scene,'Receiver plate','#53646a');
    const black=matte(scene,'Molded dark','#161f26'), steel=matte(scene,'Phosphate trim','#34424b');
    const polymer=matte(scene,'Grip webbing','#8a8271'), glove=matte(scene,'Faded glove','#394b48');
    const seam=matte(scene,'Textile stitch','#667169'), tag=matte(scene,'Copper fasteners','#c39154');
    const mint=matte(scene,'Luminous reticle',blue,.9);
    for(let i=0;i<weapons.length;i++) {
      const root=new TransformNode(weapons[i].name,scene);
      const pistol=i===3, compact=i===1;
      const length=pistol?.36:compact?.64:i===2?.91:.79;
      const add=(n:string,w:number,h:number,d:number,x:number,y:number,z:number,m:StandardMaterial)=>box(scene,n,w,h,d,x,y,z,m,root);
      const pipe=(n:string,r:number,d:number,x:number,y:number,z:number,m:StandardMaterial,tess=12)=>{
        const mesh=tube(scene,n,r,d,x,y,z,m,root,tess);mesh.rotation.x=Math.PI/2;return mesh;
      };
      add('Upper receiver',.126,.115,length,0,0,length*.30,plate);
      add('Receiver crown',.111,.027,length*.99,0,.061,length*.30,steel);
      add('Lower receiver',.107,.069,length*.69,0,-.07,length*.16,black);
      add('Bolt channel',.006,.043,length*.29,.064,.022,length*.33,black);
      add('Bolt carrier',.008,.022,length*.112,.068,.021,length*.36,tag);
      add('Side plate',.011,.059,length*.30,-.063,.01,length*.031,dark);
      add('Serial insert',.013,.023,length*.128,.069,.032,length*.01,steel);
      for(let j=0;j<4;j++) add('Identification slot',.014,.004,.029,.072,.041-j*.009,length*.02,j===0?mint:seam);
      for(const side of [-1,1]) {
        add('Receiver chamfer',.020,.021,length*.98,side*.056,.054,length*.30,steel).rotation.z=side*.63;
        for(let j=0;j<7;j++) {
          add('Shroud vent',.011,.047,.024,side*.061,.012,length*(.45+j*.045),black).rotation.x=-.31;
        }
        for(const z of [length*.04,length*.42,length*.748]) add('Retaining pin',.009,.013,.016,side*.068,-.022,z,tag);
      }
      add('Optic rail',.071,.025,length*.80,0,.077,length*.31,dark);
      for(let j=0;j<11;j++) add('Rail lug',.078,.008,.017,0,.091,length*.075+j*length*.056,plate);
      if (!pistol) {
        add('Stock beam',.091,.093,.27,0,-.038,-.247,steel).rotation.x=.08;
        add('Stock pad',.12,.16,.048,0,-.069,-.382,black).rotation.x=-.17;
        const mag=add('Magazine',.094,.228,.129,0,-.184,length*.27,dark);
        mag.rotation.x=-.15;
        add('Magazine floorplate',.109,.027,.143,0,-.298,length*.25,black).rotation.x=-.15;
        for(let j=0;j<4;j++) add('Magazine ribs',.011,.169,.012,.05,-.186,length*.27-.044+j*.027,steel).rotation.x=-.15;
      }
      add('Trigger grip',.087,.181,.105,0,-.173,-.113,black).rotation.x=.21;
      add('Trigger bow lower',.061,.019,.111,0,-.136,-.003,steel);
      add('Trigger bow front',.048,.073,.019,0,-.103,.055,steel);
      const muzzle=length*.80+.094;
      pipe('Barrel',pistol?.048:.046,.23,0,.006,length*.79,black);
      pipe('Muzzle shroud',.071,.090,0,.006,muzzle,dark,8);
      pipe('Muzzle lip',.054,.007,0,.006,muzzle+.049,plate,12);
      pipe('Bore recess',.040,.008,0,.006,muzzle+.054,black,12);
      const sightZ=pistol?-.02:.125;
      add('Sight shoe',.10,.046,.16,0,.115,sightZ,black);
      if(i===2) {
        pipe('Optic body',.134,.24,0,.168,sightZ,steel);
        pipe('Optic ring',.15,.03,0,.168,sightZ-.112,black);
        pipe('Optic glass',.115,.004,0,.168,sightZ-.132,matte(scene,'Coated optic','#335c61',.32));
      } else {
        for(const sign of [-1,1]) add('Sight ear',.016,.082,.068,sign*.045,.161,sightZ,steel).rotation.z=sign*-.12;
        add('Sight crown',.092,.015,.075,0,.205,sightZ,dark);
      }
      add('Sight point',.014,.014,.009,0,.166,sightZ-.05,mint);
      add('Front tower',.034,.06,.040,0,.115,length*.74,black);
      add('Front luminous pin',.016,.021,.021,0,.151,length*.74,mint);
      // The arms are part of the separate first-person scene.
      strut(scene,'Rear sleeve',new Vector3(.31,-.45,-.47),new Vector3(.047,-.166,-.087),.177,polymer,root);
      strut(scene,'Rear cuff',new Vector3(.105,-.231,-.155),new Vector3(.050,-.174,-.094),.186,seam,root);
      const right=add('Trigger glove',.12,.134,.105,.033,-.146,-.117,glove);
      right.rotation.z=-.26;
      for(let j=0;j<3;j++) add('Trigger knuckle',.055,.025,.025,.083,-.104-j*.03,-.098,seam).rotation.x=.24;
      const leftZ=pistol?-.02:length*.59;
      strut(scene,'Support sleeve',new Vector3(-.29,-.49,-.31),new Vector3(-.07,-.145,leftZ),.172,polymer,root);
      strut(scene,'Support cuff',new Vector3(-.099,-.196,leftZ-.10),new Vector3(-.064,-.142,leftZ-.01),.185,seam,root);
      add('Support glove',.119,.131,.161,-.057,-.104,leftZ,glove).rotation.z=.24;
      for(let j=0;j<4;j++) add('Grip finger',.055,.080,.028,-.072,-.055,leftZ-.056+j*.038,glove).rotation.z=.29;
      root.metadata={muzzle:muzzle+.08};
      root.setEnabled(false);this.guns.push(root);
    }
  }
  private effect(mesh:Mesh,duration:number,ring=false,base=1) {
    this.effects.push({mesh,duration,age:0,ring,base});
    if(this.effects.length>65) this.effects.shift()?.mesh.dispose();
  }
  event(e:GameEvent) {
    if(e.type==='shot') {
      if(e.actor===0) {
        this.kick=Math.min(1.85,this.kick+1.04); this.lastShot=performance.now();
      }
      if(e.actor!==0 || Math.random()<.30) {
        const b=vec(e.pos), a=vec(e.from);
        const dist=Vector3.Distance(a,b);
        if(dist<1) return;
        const start=e.actor===0?Vector3.Lerp(a,b,.13):Vector3.Lerp(a,b,.033);
        const stop=Vector3.Lerp(a,b,Math.min(1,e.actor===0?.92:.66));
        this.effect(strut(this.scene,'Tracer flash',start,stop,.020,this.tracer),.045);
      }
      if(e.actor===0 && !e.hit) {
        const spark=MeshBuilder.CreateSphere('Dust spark',{diameter:.11,segments:4},this.scene);
        spark.position.copyFrom(vec(e.pos)); spark.material=this.impact;
        this.effect(spark,.11);
      }
    }
    if(e.type==='scan'||e.type==='burst') {
      const radius=e.type==='burst'?7:13;
      const ring=MeshBuilder.CreateTorus('Pressure ring',{diameter:2,thickness:.028,tessellation:40},this.scene);
      ring.position.copyFrom(vec(e.pos)); ring.position.y=Math.max(.09,ring.position.y);
      ring.material=e.type==='scan'?this.scan:this.impact;
      this.effect(ring,e.type==='scan'?.72:.34,true,radius);
      if(e.type==='burst') {
        const core=MeshBuilder.CreateSphere('Charge flash',{diameter:1.4,segments:8},this.scene);
        core.position.copyFrom(vec(e.pos));core.material=this.impact;this.effect(core,.12);
      }
    }
    if((e.type==='throw'||e.type==='melee') && e.actor===0) this.gesture=1;
  }
  resize() { this.engine.resize(); }
  render(game:Match|null, dt:number, alpha:number, settings:VisualSettings, time:number) {
    const a=game?.player;
    const scale=settings.quality==='Sharp'?1:1.45;
    this.scene.shadowsEnabled=settings.quality==='Sharp';
    if(this.engine.getHardwareScalingLevel()!==scale) this.engine.setHardwareScalingLevel(scale);
    const aspect=this.engine.getRenderWidth()/this.engine.getRenderHeight();
    const active=!!game && game.phase!=='results';
    this.kick*=Math.exp(-dt*18); this.gesture=Math.max(0,this.gesture-dt*3);
    if(game && a) {
      const gun=a.guns[a.slot], w=weapons[gun.id], aim=a.aim;
      const speed=Math.hypot(a.vx,a.vz);
      this.stance=lerp(this.stance,eye(a).y-a.pos.y,Math.min(dt*19,1));
      this.sway+=dt*(2+speed*1.6);
      this.sprint=lerp(this.sprint,a.sprint?1:0,Math.min(1,dt*12));
      const bob=settings.motion?Math.sin(this.sway)*Math.min(1,speed/5)*.019:0;
      this.camera.position.set(lerp(a.previous.x,a.pos.x,alpha),lerp(a.previous.y,a.pos.y,alpha)+this.stance+bob-(a.hp<=0?.87:0),lerp(a.previous.z,a.pos.z,alpha));
      this.camera.rotation.set(-a.pitch,a.yaw,a.hp>0?(settings.motion?bob*.12:0):.15);
      this.camera.fov=FOV(lerp(settings.fov,w.zoom,aim),aspect);
      this.bots.forEach((v,i)=>{
        const b=game.players[i+1], alive=b.hp>0;
        v.root.setEnabled(active && alive);
        if(!alive) return;
        v.root.position.set(lerp(b.previous.x,b.pos.x,alpha),lerp(b.previous.y,b.pos.y,alpha),lerp(b.previous.z,b.pos.z,alpha));
        v.root.rotation.y=b.yaw;
        const stride=Math.min(1,Math.hypot(b.vx,b.vz)/6);
        v.phase+=dt*(3+stride*11);
        v.body.position.y=b.crouch?-.36:Math.abs(Math.sin(v.phase))*stride*.046;
        v.body.rotation.x=b.sprint?.16:-b.pitch*.19;
        v.legs.forEach((leg,j)=>{
          leg.position.y=b.crouch?.66:1;
          leg.scaling.y=b.crouch?.70:1;
          leg.rotation.x=Math.sin(v.phase+j*Math.PI)*stride*.44+(b.crouch?.26:0);
        });
        v.arms.forEach((arm,j)=>arm.rotation.x=(b.sprint?-.3:-.48)+Math.sin(v.phase+j*Math.PI)*stride*.085-b.pitch*.48);
      });
      this.guns.forEach((node,i)=>node.setEnabled(i===gun.id && a.hp>0 && active));
      const vm=this.guns[gun.id];
      const rev=gun.reloadEnd?clamp((gun.reloadEnd-game.time)/(w.reload+(gun.ammo===0?.24:0)),0,1):0;
      const reload=gun.reloadEnd?Math.sin(rev*Math.PI):0;
      const move=settings.motion?Math.sin(this.sway*.5)*Math.min(1,speed/6)*.019:0;
      this.drift=lerp(this.drift,move,Math.min(1,dt*12));
      this.fpCamera.fov=FOV(74,aspect);
      vm.position.set(lerp(.286,0,aim)+this.drift*(1-aim)+this.sprint*.125,
        lerp(-.277,-.165,aim)+bob*(1-aim)-reload*.183-this.sprint*.13-this.gesture*.16,
        lerp(.56,.66,aim)-this.kick*.068);
      vm.rotation.set(-this.kick*.077+reload*.23+this.sprint*.30+this.gesture*.28,lerp(-.087,0,aim)+this.sprint*.31,-reload*.49+this.sprint*.15);
      this.flashNode.parent=vm;
      this.flashNode.position.set(0,0,vm.metadata.muzzle);
      this.flashNode.rotation.z=time*41;
      this.flashNode.setEnabled(a.hp>0 && performance.now()-this.lastShot<33);
      this.syncEquipment(game);
    } else {
      this.camera.position.set(-.58+Math.sin(time*.15)*1.3,4.3,-20);
      this.camera.rotation.set(.012,-.105+Math.sin(time*.15)*.03,0);
      this.camera.fov=FOV(100,aspect);
      this.bots.forEach(v=>v.root.setEnabled(false));
      this.guns.forEach(v=>v.setEnabled(false));
      for(const mesh of this.charges.values()) mesh.dispose();
      this.charges.clear();
      for(const mesh of this.rings.values()) mesh.dispose();
      this.rings.clear();
    }
    for(let i=this.effects.length-1;i>=0;i--) {
      const f=this.effects[i]; f.age+=dt;
      if(f.age>f.duration) { f.mesh.dispose();this.effects.splice(i,1);continue; }
      if(f.ring) { const r=.3+f.age/f.duration*f.base;f.mesh.scaling.set(r,.65,r); }
    }
    this.world.turbines.forEach((node,i)=>node.rotation.z=time*(.32+i*.074));
    this.sea.setFloat('time',time); this.sea.setVector3('cameraPosition',this.camera.position);
    this.scene.render();
    if(active && a && a.hp>0) this.fp.render();
  }
  private syncEquipment(game:Match) {
    for(const [id,mesh] of this.charges) if(!game.charges.some(c=>c.id===id)) {mesh.dispose();this.charges.delete(id);}
    for(const c of game.charges) {
      let mesh=this.charges.get(c.id);
      if(!mesh) {
        mesh=MeshBuilder.CreateSphere('Equipment',{diameter:.24,segments:6},this.scene);
        mesh.material=this.projectileMaterials[c.type==='frag'?0:1];this.charges.set(c.id,mesh);
      }
      mesh.position.copyFrom(vec(c.pos));
    }
    for(const [key,mesh] of this.rings) if(!game.fields.includes(key as Match['fields'][number])) {mesh.dispose();this.rings.delete(key);}
    for(const f of game.fields) {
      if(this.rings.has(f)) continue;
      const pulse=f.type==='array';
      const mesh=MeshBuilder.CreateTorus('Equipment perimeter',{diameter:pulse?20:.7,thickness:pulse?.042:.057,tessellation:48},this.scene);
      mesh.position.copyFrom(vec(f.pos)); mesh.position.y=Math.max(.075,f.pos.y); mesh.material=pulse?this.impact:this.scan; this.rings.set(f,mesh);
    }
  }
  dispose() { this.engine.dispose(); }
}

