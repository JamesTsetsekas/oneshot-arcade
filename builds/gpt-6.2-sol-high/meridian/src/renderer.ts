import {Color3, Color4} from '@babylonjs/core/Maths/math.color.js';
import {Matrix, Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Engine} from '@babylonjs/core/Engines/engine.js';
import {Scene} from '@babylonjs/core/scene.js';
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js';
import {DirectionalLight} from '@babylonjs/core/Lights/directionalLight.js';
import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight.js';
import {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator.js';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import '@babylonjs/core/Meshes/instancedMesh.js';
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import {CreateSphere} from '@babylonjs/core/Meshes/Builders/sphereBuilder.js';
import {CreateTorus} from '@babylonjs/core/Meshes/Builders/torusBuilder.js';
import {CreateCylinder} from '@babylonjs/core/Meshes/Builders/cylinderBuilder.js';
import {CreateGround} from '@babylonjs/core/Meshes/Builders/groundBuilder.js';
import {angleDelta,distance,rand} from './district';
import {material,scenery} from './scenery';
import {Game,viewLimit,type CarType,type Vehicle} from './simulation';

const paints=['#bb573c','#589e91','#dea556','#d0c5a0','#648394','#954b4e','#ded7c2','#39595e'];
type Shape='box'|'sphere'|'wheel'|'torso'|'disc';
type Body={root:TransformNode;arms:TransformNode[];legs:TransformNode[]};
type Car={root:TransformNode;chassis:TransformNode;wheels:TransformNode[];lights:TransformNode[];rider:Body|null};

export class View {
  engine:Engine;
  scene:Scene;
  camera:FreeCamera;
  actor:Body;
  sources=new Map<string,Mesh>();
  mats=new Map<string,StandardMaterial>();
  people=new Map<number,Body>();
  cars=new Map<number,Car>();
  beacon:Mesh;
  pulse:Mesh;
  camPos=new Vector3();
  camTarget=new Vector3();
  marker?:{x:number;y:number};
  private snapped=false;
  private shadowMat:StandardMaterial;
  private sky:Mesh;
  constructor(readonly canvas:HTMLCanvasElement){
    this.engine=new Engine(canvas,true,{stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance',disableWebGL2Support:false});
    if(this.engine.webGLVersion<2)throw Error('WebGL 2 is required to play.');
    this.scene=new Scene(this.engine);
    this.scene.clearColor=new Color4(.77,.79,.69,1);
    this.scene.ambientColor=new Color3(.55,.55,.51);
    this.scene.fogMode=Scene.FOGMODE_LINEAR;
    this.scene.fogColor=new Color3(.77,.78,.68);
    this.scene.fogStart=79;this.scene.fogEnd=420;
    this.scene.skipPointerMovePicking=true;
    this.scene.performancePriority=1;
    const ambient=new HemisphericLight('Marine sky',new Vector3(.03,.97,.17),this.scene);
    ambient.intensity=.83;ambient.diffuse=new Color3(.96,.99,1);
    ambient.groundColor=new Color3(.57,.52,.51);
    const sun=new DirectionalLight('Late afternoon',new Vector3(.53,-.76,.48),this.scene);
    sun.diffuse=new Color3(1,.88,.69);sun.intensity=1.23;
    this.camera=new FreeCamera('Shoulder',new Vector3(0,3,-104),this.scene);
    this.scene.activeCamera=this.camera;
    this.camera.minZ=.12;this.camera.maxZ=850;this.camera.fov=1.08;
    this.sky=this.makeSky();
    this.shadowMat=new StandardMaterial('Contact shadow',this.scene);
    this.shadowMat.disableLighting=true;this.shadowMat.emissiveColor=new Color3(.13,.19,.19);
    this.shadowMat.disableDepthWrite=true;
    const shadow=new DynamicTexture('Soft edge',{width:64,height:64},this.scene,false);
    const ctx=shadow.getContext(),g=ctx.createRadialGradient(32,32,7,32,32,31);
    g.addColorStop(0,'rgba(0,0,0,.49)');g.addColorStop(.57,'rgba(0,0,0,.22)');g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64);shadow.update();shadow.hasAlpha=true;
    this.shadowMat.opacityTexture=shadow;
    scenery(this.scene);
    const shadows=new ShadowGenerator(2048,sun);
    shadows.usePercentageCloserFiltering=true;
    shadows.filteringQuality=ShadowGenerator.QUALITY_LOW;
    shadows.bias=.0012;
    shadows.normalBias=.12;
    sun.shadowMinZ=-79;sun.shadowMaxZ=386;
    for(const mesh of this.scene.meshes) {
      if(mesh.name.startsWith('Block ')) shadows.addShadowCaster(mesh,false);
      if(mesh.name.startsWith('Block ')||mesh.name==='Road grid and floodwall')mesh.receiveShadows=true;
    }
    shadows.getShadowMap()!.refreshRate=0;
    this.actor=this.body(101,true);
    this.beacon=CreateTorus('Handoff ring',{diameter:2.7,thickness:.115,tessellation:36},this.scene);
    this.beacon.material=material(this.scene,'Beacon','#dafa9b',.63);this.beacon.isPickable=false;
    this.pulse=CreateCylinder('Pulse discharge',{diameter:.044,height:1,tessellation:7},this.scene);
    this.pulse.material=material(this.scene,'Pulse','#efffb5',1);this.pulse.setEnabled(false);
    window.addEventListener('resize',()=>this.resize());this.resize();
  }
  resize(){
    this.engine.setHardwareScalingLevel(Math.max(1,this.canvas.clientWidth/1920));
    this.engine.resize();
  }
  private makeSky(){
    const sky=CreateSphere('Sea haze',{diameter:1450,segments:22,sideOrientation:Mesh.BACKSIDE},this.scene);
    const mat=new ShaderMaterial('Horizon',this.scene,{
      vertexSource:`
      precision highp float;
      attribute vec3 position;
      uniform mat4 worldViewProjection;
      varying vec3 ray;
      void main(){ ray=normalize(position);gl_Position=worldViewProjection*vec4(position,1.0); }
      `,
      fragmentSource:`
      precision highp float;
      varying vec3 ray;
      void main(){
        vec3 dir=normalize(ray); float y=dir.y;
        vec3 coast=vec3(.913,.848,.699);
        vec3 mist=vec3(.776,.821,.746);
        vec3 high=vec3(.344,.588,.643);
        vec3 col=mix(coast,mist,smoothstep(-.06,.19,y));
        col=mix(col,high,smoothstep(.10,.74,y));
        vec3 sun=normalize(vec3(-.69,.29,-.62)); 
        float s=max(0.,dot(dir,sun)); col+=vec3(.135,.088,.024)*pow(s,10.);
        col=mix(col,vec3(1.,.956,.758),smoothstep(.99928,.99955,s));
        gl_FragColor=vec4(col,1.);
      }
      `
    },{attributes:['position'],uniforms:['worldViewProjection']});
    sky.material=mat;sky.infiniteDistance=true;sky.isPickable=false;return sky;
  }
  private piece(shape:Shape,hex:string,parent:TransformNode,x:number,y:number,z:number,w:number,h:number,d:number){
    const key=shape+hex;
    let mesh=this.sources.get(key);
    if(!mesh){
      switch(shape){
        case 'sphere':mesh=CreateSphere(key,{diameter:1,segments:5},this.scene);break;
        case 'wheel':mesh=CreateCylinder(key,{diameter:1,height:1,tessellation:12},this.scene);break;
        case 'torso':mesh=CreateCylinder(key,{diameterTop:.9,diameterBottom:.68,height:1,tessellation:7},this.scene);break;
        case 'disc':mesh=CreateGround(key,{width:1,height:1},this.scene);break;
        default:mesh=CreateBox(key,{size:1},this.scene);
      }
      if(shape==='disc')mesh.material=this.shadowMat;
      else{
        let mat=this.mats.get(hex);
        if(!mat){mat=material(this.scene,hex,hex,.09);this.mats.set(hex,mat);}
        mesh.material=mat;
      }
      mesh.position.y=-1000;
      mesh.isPickable=false;
      this.sources.set(key,mesh);
    }
    const i=mesh.createInstance('part');i.isPickable=false;i.parent=parent;
    i.position.set(x,y,z);i.scaling.set(w,h,d);return i;
  }
  private node(name:string,parent?:TransformNode,x=0,y=0,z=0){
    const n=new TransformNode(name,this.scene);
    n.parent=parent??null;n.position.set(x,y,z);return n;
  }
  private body(id:number,hero=false,parent?:TransformNode):Body {
    const r=rand(id*1677+172),root=this.node('Figure',parent);
    const skin=['#ae7552','#8b553a','#d5a684','#ba8765','#855747'][id%5];
    const jacket=hero?'#b86242':['#769986','#579294','#dcb77c','#b97f65','#565f69','#be9f6f','#746f8e','#a75956'][id%8];
    const den=['#34494d','#5e655e','#625a51','#47556a'][id%4];
    const arm:TransformNode[]=[],leg:TransformNode[]=[];
    const b=(s:Shape,c:string,n:TransformNode,x:number,y:number,z:number,w:number,h:number,d:number)=>this.piece(s,c,n,x,y,z,w,h,d);
    if(!parent)b('disc','#000000',root,0,.112,0,1.45,1,1.34);
    b('torso',jacket,root,0,1.19,0,.67,.59,.39);
    b('box',den,root,0,.93,.006,.33,.21,.225);
    b('sphere',skin,root,0,1.57,.012,.24,.29,.247);
    b('sphere',hero?'#2f3d3c':['#392e2a','#504b3d','#aa865d'][id%3],root,0,1.685,-.019,.256,.14,.246);
    if(hero){
      b('box','#486259',root,0,1.24,-.221,.367,.438,.235);
      b('box','#d6b56e',root,0,1.29,-.343,.264,.073,.024);
      b('box','#293b3b',root,0,1.065,-.34,.28,.059,.027);
      b('box','#ac6248',root,0,1.504,.021,.306,.071,.234);
    }else if(id%4===0){
      b('box','#eee0ae',root,0,1.721,.05,.288,.067,.332);
    }
    for(const s of [-1,1]){
      const a=this.node('Arm',root,s*.25,1.39,.003);arm.push(a);
      b('torso',jacket,a,0,-.144,0,.162,.32,.16);
      b('torso',skin,a,0,-.368,.011,.112,.19,.108);
      b('sphere',skin,a,0,-.473,.015,.095,.11,.095);
      const l=this.node('Leg',root,s*.107,.91,.004);leg.push(l);
      b('box',den,l,0,-.218,0,.167,.446,.18);
      b('box',den,l,0,-.618,0,.14,.4,.138);
      b('box','#384545',l,0,-.818,.06,.159,.147,.259);
    }
    const size=hero?1.13:.86+r()*.25;root.scaling.setAll(size);
    return {root,arms:arm,legs:leg};
  }
  private car(v:Vehicle):Car{
    const root=this.node('Vehicle '+v.id),chassis=this.node('Chassis',root);
    const p=paints[v.paint%paints.length],black='#303b3f',glass='#426066',trim='#bcc6b7',tire='#273337';
    const wheels:TransformNode[]=[],lights:TransformNode[]=[];
    const part=(s:Shape,c:string,x:number,y:number,z:number,w:number,h:number,d:number)=>this.piece(s,c,chassis,x,y,z,w,h,d);
    const box=(c:string,x:number,y:number,z:number,w:number,h:number,d:number)=>part('box',c,x,y,z,w,h,d);
    const bike=v.type==='bike',van=v.type==='van',coupe=v.type==='coupe',police=v.type==='patrol';
    let rider:Body|null=null;
    if(bike){
      this.piece('disc','#000000',root,0,.074,0,1.65,1,3.2);
      box(black,0,.47,-.1,.35,.36,1.42);
      box(p,0,.81,.25,.52,.37,.78);
      box(trim,0,.468,.08,.5,.27,.35);
      box('#384e51',0,.93,-.55,.39,.15,.65);
      box(p,0,.795,-.88,.49,.21,.58);
      box(black,0,.91,.81,.48,.31,.31);
      box('#fff0ba',0,.95,1.014,.31,.17,.052);
      box('#df624d',0,.81,-1.195,.27,.09,.048);
      box(trim,0,1.17,.75,.71,.07,.08);
      for(const side of [-1,1]){
        const fork=box(trim,side*.133,.6,.82,.069,.85,.07);fork.rotation.x=-.25;
      }
      for(const z of [-.86,.91]){
        const wheel=this.node('Hub',chassis,0,.36,z);wheels.push(wheel);
        const t=this.piece('wheel',tire,wheel,0,0,0,.71,.145,.71);t.rotation.z=Math.PI/2;
        const hub=this.piece('wheel',trim,wheel,0,0,0,.42,.178,.42);hub.rotation.z=Math.PI/2;
      }
      box('#3e5e54',0,1.105,-.95,.63,.46,.43);
      box('#ddba72',0,1.138,-1.176,.5,.085,.022);
      rider=this.body(101,true,chassis);rider.root.position.set(0,.07,-.19);rider.root.scaling.setAll(.92);
      for(const a of rider.arms){a.rotation.x=-1.12;a.rotation.z=-Math.sign(a.position.x)*.27;}
      for(const l of rider.legs){l.rotation.x=-.62;l.rotation.z=Math.sign(l.position.x)*.19;}
      rider.root.rotation.x=.32;
    }else{
      const w=van?2.18:1.91,len=van?4.7:coupe?4.48:4.24,top=van?2.35:coupe?1.38:1.58;
      this.piece('disc','#000000',root,0,.075,0,w*1.8,1,len*1.48);
      box(black,0,.425,0,w,.27,len+.035);
      box(p,0,.81,0,w,.61,len);
      box(p,0,1.107,.16,w*.96,.105,len-.17);
      box(trim,0,.55,len/2+.022,w*.89,.11,.072);
      box(trim,0,.55,-len/2-.027,w*.9,.09,.076);
      box(black,0,.78,len/2+.023,w*.44,.242,.079);
      box(trim,0,.771,len/2+.068,.33,.1,.032);
      box('#ded5b9',0,.748,-len/2-.069,.43,.115,.034);
      const roofH=top-1.105;
      box(p,0,top+.034,van?-.22:-.25,w*.8,.096,van?3.35:1.93);
      box(glass,0,1.1+roofH*.51,van?.98:.58,w*.804,roofH,van?.13:.12).rotation.x=van?-.20:-.49;
      box(glass,0,1.105+roofH*.49,van?-1.85:-1.19,w*.801,roofH-.02,.078).rotation.x=van?.04:.42;
      box(van?p:glass,0,1.11+roofH*.48,van?-.28:-.32,w*.809,roofH*.95,van?3.16:1.63);
      if(van)box('#e7d3a5',0,1.51,-2.27,1.75,.12,.09);
      for(const s of [-1,1]){
        const x=s*w*.495;
        if(police)box('#dacaa6',x,.93,0,.08,.22,len*.8);
        if(van)box('#cbb888',x,1.67,-.5,.073,.18,1.92);
        box(p,s*w*.409,1.11+roofH*.5,-.27,.075,roofH,van?.15:.1);
        box(p,s*w*.55,1.09,.55,.245,.107,.15);
        box('#f5deb0',s*w*.354,.933,len/2+.045,w*.23,.21,.073);
        box('#c65c4a',s*w*.366,.925,-len/2-.046,w*.205,.187,.065);
        box(black,x,1.01,-.11,.068,.052,.16);
        for(const z of [-len*.317,len*.32]){
          const wheel=this.node('Hub',chassis,s*w*.47,.348,z);wheels.push(wheel);
          const t=this.piece('wheel',tire,wheel,0,0,0,.689,.254,.689);t.rotation.z=Math.PI/2;
          const hub=this.piece('wheel',trim,wheel,s*.117,0,0,.409,.051,.409);hub.rotation.z=Math.PI/2;
        }
        if(police){
          lights.push(box('#e1d28c',s*.38,top+.16,-.27,.58,.135,.25)); 
        }
      }
    }
    return {root,chassis,wheels,lights,rider};
  }
  private figure(body:Body,x:number,y:number,z:number,yaw:number,gait:number,time:number,crouch=false,aim=false,stun=false){
    body.root.position.set(x,y,z);
    body.root.rotation.y=yaw;
    body.root.rotation.z=stun?1.2:0;
    body.root.scaling.y=(crouch?.75:1)*body.root.scaling.x;
    const stride=Math.sin(time*(gait>4.6?11:7.8))*Math.min(.78,gait*.2);
    for(let i=0;i<2;i++){
      const d=i===0?1:-1;
      body.legs[i].rotation.x=stride*d+(crouch?.31:0);
      body.arms[i].rotation.x=aim?-.94:stride*-d*.63;
      body.arms[i].rotation.z=aim?d*.18:d*.055;
    }
  }
  reset(){
    this.snapped=false;this.marker=undefined;
    for(const c of this.cars.values())c.root.dispose();
    this.cars.clear();
  }
  draw(game:Game,dt:number,yaw:number,pitch:number,aim:boolean,mode:number,shoulder:number){
    const p=game.player,v=game.driving,t=game.time;
    let a=yaw,boom=aim?3.13:4.93,h=aim?.65:2.31;
    if(v){boom=mode===2?.22:mode===1?10.4:7.65;h=mode===2?1.56:mode===1?4.08:3.08;}
    const focus=new Vector3(p.x,1.48+p.y,p.z);
    const ax=Math.sin(a),az=Math.cos(a),sb=v?(mode===2?0:1.18):shoulder*(aim?.68:.72);
    const target=new Vector3(focus.x+ax*(v?5.8:4.8),focus.y+(v?-.35:.04)+pitch*11,focus.z+az*(v?5.8:4.8));
    const raw=new Vector3(focus.x-ax*boom+az*sb,focus.y+h-pitch*5,focus.z-az*boom-ax*sb);
    const f=viewLimit({x:focus.x,z:focus.z},{x:raw.x,z:raw.z},Math.min(focus.y,raw.y));
    if(mode!==2||!v){raw.x=focus.x+(raw.x-focus.x)*f;raw.z=focus.z+(raw.z-focus.z)*f;}
    const blend=1-Math.exp(-dt*(aim?17:10));
    if(!this.snapped){this.camPos.copyFrom(raw);this.camTarget.copyFrom(target);this.snapped=true;}
    else {Vector3.LerpToRef(this.camPos,raw,blend,this.camPos);Vector3.LerpToRef(this.camTarget,target,blend,this.camTarget);}
    this.camera.position.copyFrom(this.camPos);
    this.camera.setTarget(this.camTarget);
    this.camera.fov+=((aim?.77:v?1.06+Math.abs(v.speed)*.004:1.04)-this.camera.fov)*blend;
    this.actor.root.setEnabled(!v);
    if(!v)this.figure(this.actor,p.x,p.y+.032,p.z,p.yaw,p.moving,t,p.crouch,aim);
    for(const actor of game.people){
      let body=this.people.get(actor.id);
      if(!body&&distance(p,actor)<105){body=this.body(actor.id);this.people.set(actor.id,body);}
      if(!body)continue;
      const visible=distance(p,actor)<110;
      body.root.setEnabled(visible);
      if(visible)this.figure(body,actor.x,.1,actor.z,actor.yaw,actor.moving,t+actor.id*.217,false,false,actor.stun>0);
    }
    const active=new Set<number>();
    for(const car of game.vehicles){
      active.add(car.id);
      let model=this.cars.get(car.id);
      if(!model&&distance(p,car)<146){model=this.car(car);this.cars.set(car.id,model);}
      if(!model)continue;
      const visible=distance(p,car)<150;
      model.root.setEnabled(visible&&(car!==v||mode!==2));
      if(!visible)continue;
      model.root.position.set(car.x,.019,car.z);
      model.root.rotation.y=car.yaw;
      model.chassis.rotation.z=car.steer*(car.type==='bike'?-.275:-.031)*Math.min(1,Math.abs(car.speed)/8);
      for(const wheel of model.wheels)wheel.rotation.x+=dt*car.speed*2.74;
      model.rider?.root.setEnabled(car===v||car.kind==='traffic');
      for(const [i,lamp] of model.lights.entries()){
        lamp.scaling.y=game.alert.tier&&Math.floor(t*1.9+i)%2===0?.19:.11;
        lamp.scaling.x=.58;
      }
    }
    for(const [id,car] of this.cars)if(!active.has(id)){car.root.dispose();this.cars.delete(id);}
    const g=game.goal,evade=game.progress.stage==='evade';
    this.beacon.setEnabled(!evade&&distance(p,g)<170);
    this.beacon.position.set(g.x,.18+Math.sin(t*2.4)*.064,g.z);
    this.beacon.scaling.setAll(game.progress.stage==='mount'?.74:1);
    const ray=game.shot;
    this.pulse.setEnabled(!!ray&&ray.time>0);
    if(ray&&ray.time>0){
      const dx=ray.b.x-ray.a.x,dz=ray.b.z-ray.a.z;
      this.pulse.position.set((ray.a.x+ray.b.x)/2,1.3,(ray.a.z+ray.b.z)/2);
      this.pulse.scaling.y=Math.hypot(dx,dz);
      this.pulse.rotation.set(Math.PI/2,Math.atan2(dx,dz),0);
    }
    this.scene.render();
    const width=this.engine.getRenderWidth(),height=this.engine.getRenderHeight();
    const d=new Vector3(g.x,g.z===p.z&&distance(p,g)<3?2.15:2.65,g.z);
    const pt=Vector3.Project(d,MeshIdentity,this.scene.getTransformMatrix(),this.camera.viewport.toGlobal(width,height));
    this.marker=!evade&&pt.z>=0&&pt.z<1&&pt.x>width*.18&&pt.x<width*.86&&pt.y>height*.15&&pt.y<height*.78
      ?{x:pt.x/width*100,y:pt.y/height*100}:undefined;
  }
}

const MeshIdentity=Matrix.Identity();

