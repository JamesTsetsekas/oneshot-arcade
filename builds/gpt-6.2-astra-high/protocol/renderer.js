import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {blocks,height,sites} from './world.js';
const PI=Math.PI,boxes=new T.BoxGeometry(1,1,1),tube=new T.CylinderGeometry(1,1,1,16);
const mat=(c,rough=.83)=>new T.MeshStandardMaterial({color:c,roughness:rough});
const pale=mat(0xb7b4a5),edge=mat(0x777d75),dark=mat(0x303b3b),black=mat(0x182323),steel=mat(0x69756e),yellow=mat(0xd5af40),red=mat(0xae4f36),green=mat(0x4f6853),ink=mat(0x101917),glass=mat(0x547173,.33);
const glow=c=>new T.MeshBasicMaterial({color:c}),lamp=glow(0xffe8ac),amber=glow(0xffad52),cyan=glow(0x80eee0);
function mesh(parent,g,m,x,y,z,sx=1,sy=1,sz=1){let v=new T.Mesh(g,m);v.position.set(x,y,z);v.scale.set(sx,sy,sz);v.castShadow=true;v.receiveShadow=true;parent.add(v);return v}
function box(p,x,y,z,w,h,d,m){return mesh(p,boxes,m,x,y,z,w,h,d)}
function cyl(p,x,y,z,r,h,m){return mesh(p,tube,m,x,y,z,r,h,r)}
function beam(p,a,b,w,d,m){let A=new T.Vector3(...a),B=new T.Vector3(...b),mid=A.clone().lerp(B,.5),o=box(p,mid.x,mid.y,mid.z,w,A.distanceTo(B),d,m);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.sub(A).normalize());return o}
function ring(p,x,y,z,r,thick,m){return mesh(p,new T.TorusGeometry(r,thick,8,80),m,x,y,z)}
function bake(p){p.updateMatrixWorld(true);let bins=new Map();p.traverse(o=>{if(!o.isMesh)return;let g=o.geometry.clone().applyMatrix4(o.matrixWorld);if(g.index)g=g.toNonIndexed();if(!bins.has(o.material))bins.set(o.material,[]);bins.get(o.material).push(g)});p.clear();for(let [m,gs] of bins){let g=mergeGeometries(gs);mesh(p,g,m,0,0,0);gs.forEach(x=>x.dispose())}}
function sign(p,{x,y,z,w,h,text,sub='',bg='#252e29',fg='#e7e3c8',rot=0}){let c=document.createElement('canvas');c.width=1024;c.height=Math.max(90,Math.round(1024*h/w));let q=c.getContext('2d');q.fillStyle=bg;q.fillRect(0,0,c.width,c.height);q.fillStyle=fg;q.textBaseline='middle';let S=sub?c.height*.56:c.height*.78;q.font='900 '+S+'px Arial';q.fillText(text,32,sub?c.height*.39:c.height*.52,960);if(sub){q.font='bold '+Math.max(17,c.height*.14)+'px monospace';q.fillText(sub,36,c.height*.82,950)}let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;let o=mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}),x,y,z);o.rotation.y=rot;return o}
function texture(){let c=document.createElement('canvas');c.width=c.height=256;let ctx=c.getContext('2d'),im=ctx.createImageData(256,256),seed=73;for(let i=0;i<im.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;let v=212+(seed%37);im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255}ctx.putImageData(im,0,0);ctx.fillStyle='#454b471b';for(let i=0;i<50;i++)ctx.fillRect((i*77)%256,(i*117)%256,1,2+i%31);let t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;return t}
function building(p){let tex=texture();pale.map=tex;let floor=mat(0x8e9388);floor.map=tex;
 for(let i=-7;i<7;i++)for(let j=-8;j<8;j++){let x=i*4+2,z=j*4+2,y=height(x,z);let slope=z>10&&z<19?.27:0;let b=box(p,x,y-.19,z,3.98,.36,3.99*Math.sqrt(1+slope*slope),floor);b.rotation.x=-Math.atan(slope)}
 for(let b of blocks){let y=height(b.x,b.z);let m=b.type==='case'?green:b.type==='wall'?pale:b.type==='lab'?dark:b.type==='planter'?pale:pale;box(p,b.x,y+b.h/2,b.z,b.w,b.h,b.d,m);
 if(b.type==='wall')continue;
 box(p,b.x,y+.15,b.z,b.w+.12,.3,b.d+.12,black);box(p,b.x,y+b.h-.06,b.z,b.w+.14,.15,b.d+.14,steel);
 if(b.type==='case'){for(let side of [-1,1]){box(p,b.x+side*b.w*.32,y+b.h*.50,b.z,.13,b.h+.1,b.d+.07,black);box(p,b.x+side*b.w*.32,y+b.h*.75,b.z+b.d/2+.05,.24,.2,.05,yellow)}for(let n=0;n<4;n++)box(p,b.x,y+.36+n*.22,b.z+b.d/2+.013,b.w*.36,.045,.04,dark);sign(p,{x:b.x,y:y+b.h*.78,z:b.z+b.d/2+.024,w:b.w*.32,h:.25,text:'//  CARGO   072',bg:'#a6ac91',fg:'#27332f'})}
 if(b.type==='screen'||b.type==='lab'){for(let t=-b.w/2+.3;t<b.w/2;t+=1.1)box(p,b.x+t,y+b.h*.61,b.z+b.d/2+.03,.045,b.h*.73,.09,edge);box(p,b.x,y+b.h*.33,b.z,b.w+.12,.27,b.d+.12,yellow);for(let n=0;n<4;n++)box(p,b.x+b.w/2+.05,y+b.h*.52+n*.23,b.z,.1,.09,b.d*.82,steel)}
 if(b.type==='planter'){for(let n=0;n<38;n++){let a=n*2.4,x=b.x+Math.sin(n*13)*b.w*.43,z=b.z+Math.cos(n*19)*b.d*.39;let leaf=mesh(p,new T.OctahedronGeometry(1),n%3?green:edge,x,y+b.h+.32,z,.16,.45+n%4*.12,.14);leaf.rotation.z=Math.sin(a)*.45}}}
 // The annex shell is built in framed bays with inset glazing and overhead services.
 for(let k=-3;k<=3;k++){let x=k*7.3;box(p,x,6.6,-28,6.95,3.5,1.3,dark);box(p,x,7,-27.30,6.2,1.9,.11,glass);for(let j=-2;j<=2;j++)box(p,x+j*1.26,7,-27.21,.09,2,.15,black);box(p,x,4.55,-27.93,7.1,.54,1.8,steel);box(p,x+3.53,5,-27.6,.6,10,1.7,edge);box(p,x,9.55,-28,7.2,.44,2,pale);box(p,x,5.04,-27.05,2.5,.09,.18,lamp)}
 for(let side of [-1,1])for(let n=-3;n<4;n++){let z=n*8,x=side*24.55;box(p,x,5.8,z,.9,11.6,1.25,edge);box(p,x-side*.32,7,z,.75,2,7.2,dark);for(let i=-3;i<=3;i++)box(p,x-side*.74,7,z+i,.12,1.45,.13,steel);beam(p,[x,10.8,z],[x-side*5.2,13.8,z],.65,.65,pale);box(p,x-side*.8,5.4,z,.15,.16,4.3,lamp)}
 for(let z of [-20,-5,13,26]){for(let x of [-23,23]){box(p,x,7,z,1.0,14,1.1,pale);box(p,x,2,z,1.25,4,1.4,steel)}for(let y of [13.8,15.25])box(p,0,y,z,48,.28,.45,dark);for(let x=-24;x<24;x+=3)beam(p,[x,13.8,z],[x+3,15.25,z],.16,.27,steel)}
 for(let s of [-1,1])for(let a=0;a<3;a++){let o=cyl(p,s*(21+a*.33),10.5,-1,.13,56,a===0?yellow:steel);o.rotation.x=PI/2}
 // Raised stacks, rooftop air handlers, a distant industrial skyline.
 for(let n=0;n<31;n++){let x=(n*17%93)-44,z=-35-(n*9%23),h=4+(n*7%17);box(p,x,h*.5,z,4+n%6,h,4.6,n%3===0?steel:pale);box(p,x,h+.22,z,4.4+n%6,.42,5,edge);if(n%3===0){cyl(p,x,h+1.4,z,.44,2.8,dark);box(p,x,h*.7,z+2.34,3.3,.5,.1,dark)}}
 for(let n=0;n<12;n++){let r=mesh(p,new T.ConeGeometry(1,1,6),mat(n%2?0x949a8f:0xa2a79b),n*14-86,0,-73-(n%3)*7,20+n%4,18+(n*7%19),12);r.rotation.y=n}
 // Vault A: a suspended magnetic flywheel with a visible hub, segmented rim and turbine blades.
 const X=-5,Y=6.0,Z=-7.4;
 for(let s of [-1,1]){beam(p,[X+s*5.1,.2,Z],[X+s*3.6,Y+.4,Z],.74,.98,edge);beam(p,[X+s*5.6,.2,Z],[X+s*4.1,Y+.7,Z],.17,1.1,yellow);box(p,X+s*4.95,.32,Z,2,.64,2.4,dark)}
 for(let z of [Z-.68,Z+.54]){ring(p,X,Y,z,3.93,.46,dark);ring(p,X,Y,z+.19,4.0,.16,steel);ring(p,X,Y,z+.22,3.51,.085,amber)}
 for(let n=0;n<36;n++){let a=n*PI/18,o=box(p,X+Math.sin(a)*3.91,Y+Math.cos(a)*3.91,Z, .49,.62,1.24,n%6===0?yellow:edge);o.rotation.z=-a}
 for(let n=0;n<22;n++){let a=n*PI/11;beam(p,[X+Math.sin(a)*1.04,Y+Math.cos(a)*1.04,Z],[X+Math.sin(a+.36)*3.45,Y+Math.cos(a+.36)*3.45,Z-.1],.42,.31,n%2?steel:dark)}
 for(let k=0;k<4;k++){let o=cyl(p,X,Y,Z+k*.17,1.3-k*.23,.44,k===2?yellow:dark);o.rotation.x=PI/2}ring(p,X,Y,Z+.8,.54,.08,amber);
 sign(p,{x:-16,y:3.95,z:-15.43,w:9.4,h:2.85,text:'A  /  FLUX',sub:'MAGNETIC RESEARCH     •     VAULT 01',bg:'#c8c7b6',fg:'#353e35'});
 sign(p,{x:9,y:4.1,z:8.04,w:2.85,h:2.55,text:'B ↗',sub:'CULTURE LAB',bg:'#ccba63',fg:'#242d27'});
 sign(p,{x:13,y:3,z:-27.96,w:11,h:2.2,text:'APERTURE',sub:'ANNEX    /    RESEARCH SYSTEMS',bg:'#bcbcaf',fg:'#485149'});
 for(let s of sites){let o=ring(p,s.x,.035,s.z,3.2,.045,yellow);o.rotation.x=-PI/2;for(let n=0;n<16;n++){let a=n*PI/8;let v=box(p,s.x+Math.sin(a)*3.57,.035,s.z+Math.cos(a)*3.57,.16,.045,.43,yellow);v.rotation.y=a}}
 for(let x of [-11,5.7])for(let n=0;n<24;n++){let z=n*1.65-21;box(p,x,height(x,z)+.042,z,.1,.023,1.25,yellow)}
 // Floor stencils and reactor footing use the same maintenance wayfinding as the gates.
 for(let n=0;n<16;n++){let a=(n-7.5)*.21;let v=box(p,-5+Math.sin(a)*4.06,.055,-7.4+Math.cos(a)*4.06,.48,.035,.28,n%2?dark:yellow);v.rotation.y=a}
 for(let n=0;n<2;n++){let x=n?-9.96:-.04;box(p,x,.72,-7.4,1.5,.73,2.12,dark);for(let k=0;k<3;k++)box(p,x-.45+k*.45,.78,-6.30,.23,.37,.035,yellow)}
 for(let n=0;n<6;n++){let x=-22+n*1.18;box(p,x,2.0,7.055,1.11,2.68,.14,n%2?red:mat(0x99523a));box(p,x,3.23,7.16,.72,.08,.04,dark)}
 sign(p,{x:-18.3,y:2.26,z:7.16,w:5.64,h:1.8,text:'07 / W',sub:'WEST SERVICE    •    AUTHORIZED ACCESS',bg:'#984d35',fg:'#f1debc'});
 for(let n=0;n<6;n++){let z=8.65+n*.36,x=7.8;let u=box(p,x,height(x,z)+.07,z,.8,.03,.14,yellow);u.rotation.y=-.45}
 for(let n=0;n<5;n++){let x=7.7+n*.60;box(p,x,2.45,8.07,.48,2.05,.10,steel);for(let j=0;j<6;j++)box(p,x,1.72+j*.255,8.16,.39,.09,.10,dark)}
 sign(p,{x:9,y:.91,z:8.10,w:2.81,h:.43,text:'ANNEX   /   EAST  →',bg:'#353e3e',fg:'#e9d49e'});
 for(let x of [-22.7,23])for(let z of [-24,-9,6,21]){let o=cyl(p,x,8,z,.27,11,red);o.rotation.x=PI/2;for(let k of [-4,-1,2,5]){let collar=cyl(p,x,8,z+k,.32,.19,black);collar.rotation.x=PI/2}}
 for(let z of [-12,7,20]){for(let i=-12;i<12;i++)box(p,i*1.6,height(0,z)+.045,z,1.52,.025,.21,dark)}
 for(let i=0;i<8;i++){let x=-23+i*.84,o=box(p,x,height(x,16)+.09,16,.36,.035,1.2,yellow);o.rotation.y=.46}
}
function soldier(team){let p=new T.Group(),cloth=team?mat(0x704b3f):mat(0x3f5252),plate=team?mat(0x513e35):mat(0x344746),id=team?amber:cyan;
 for(let s of [-1,1]){box(p,s*.16,.46,.015,.235,.65,.27,cloth);box(p,s*.16,.13,-.06,.26,.23,.4,black);box(p,s*.16,.48,-.15,.22,.23,.1,plate)}
 box(p,0,.94,0,.54,.28,.32,black);box(p,0,1.27,0,.62,.56,.36,cloth);box(p,0,1.28,-.19,.49,.38,.12,plate);for(let s of [-1,1]){box(p,s*.33,1.35,0,.2,.29,.3,plate);box(p,s*.33,1.35,-.155,.14,.06,.025,id);beam(p,[s*.34,1.22,0],[s*.22,1.16,-.37],.17,.18,cloth)}
 mesh(p,new T.SphereGeometry(1,8,6),plate,0,1.68,0,.235,.26,.22);box(p,0,1.7,-.17,.37,.11,.1,black);box(p,0,1.72,-.23,.3,.033,.03,id);box(p,.14,1.21,-.43,.11,.16,.56,black);box(p,.14,1.24,-.76,.06,.07,.25,steel);box(p,0,1.26,.22,.43,.52,.21,plate);box(p,0,1.4,.337,.22,.045,.02,id);bake(p);return p}
function rifle(){let g=new T.Group(),body=mat(0x55625c),metal=mat(0x273132),grip=mat(0x383e38),gold=mat(0xc5ad64);
 // Local Z points back towards the shoulder.
 box(g,0,0,.04,.178,.21,.53,body);box(g,0,-.10,.02,.16,.095,.39,metal);box(g,0,.079,-.345,.144,.14,.43,body);box(g,0,.004,-.34,.142,.07,.42,black);
 for(let n=0;n<9;n++){let z=-.52+n*.044;box(g,-.074,.06,z,.012,.063,.022,ink);box(g,.074,.06,z,.012,.063,.022,ink)}
 for(let n=0;n<20;n++)box(g,0,.126,-.5+n*.035,.13,.024,.017,black);
 for(let [z,r,l,m] of [[-.615,.043,.18,steel],[-.752,.052,.17,black]]){let b=cyl(g,0,.065,z,r,l,m);b.rotation.x=PI/2}
 box(g,0,.122,-.615,.05,.12,.04,metal);box(g,0,.19,-.615,.01,.043,.015,lamp);
 let mag=box(g,0,-.222,-.035,.12,.30,.14,metal);mag.rotation.x=-.14;for(let i=0;i<4;i++)box(g,-.061,-.17-i*.045,-.037,.012,.017,.124,steel);
 let hand=box(g,.001,-.20,.22,.12,.22,.13,grip);hand.rotation.x=.25;box(g,0,.005,.37,.13,.145,.25,black);box(g,0,0,.54,.176,.203,.19,body);
 for(let s of [-1,1]){box(g,s*.07,.21,.015,.027,.15,.105,black);box(g,s*.067,.227,.075,.018,.106,.018,steel)}box(g,0,.29,.016,.161,.032,.105,black);box(g,0,.148,.026,.16,.033,.16,steel);
 sign(g,{x:-.091,y:.051,z:.005,w:.211,h:.040,text:'R / 04    RELAY',bg:'#46534e',fg:'#c3caba',rot:-PI/2});
 for(let i=0;i<3;i++){let o=box(g,-.092,.06,.15+i*.039,.011,.042,.015,gold);o.rotation.x=-.36}
 box(g,-.093,.012,-.025,.014,.075,.22,gold);box(g,-.102,.015,-.033,.008,.048,.17,black);box(g,-.106,.018,-.035,.008,.012,.11,cyan);for(let z of [.22,.1,-.18,-.45]){let v=cyl(g,-.091,.066,z,.014,.012,steel);v.rotation.z=PI/2}
 // Armored sleeve, cuff, knuckle plates and articulated glove fingers.
 beam(g,[-.33,-.43,.48],[-.145,-.145,-.29],.177,.18,mat(0x586052));beam(g,[-.19,-.197,-.17],[-.134,-.135,-.29],.19,.19,black);
 box(g,-.073,-.09,-.30,.17,.14,.167,grip);for(let i=0;i<4;i++){let f=box(g,-.092,-.002,-.37+i*.042,.064,.104,.034,black);f.rotation.z=-.17;box(g,-.122,.015,-.37+i*.042,.019,.046,.028,steel)}
 beam(g,[.22,-.37,.58],[.04,-.16,.22],.17,.18,clothMat());box(g,.036,-.14,.20,.16,.17,.16,grip);
 bake(g);return g}
function clothMat(){return mat(0x4b5148)}
export class View{
constructor(canvas){this.r=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});this.r.setPixelRatio(Math.min(window.devicePixelRatio,1.5));this.r.shadowMap.enabled=true;this.r.shadowMap.type=T.PCFSoftShadowMap;this.r.outputColorSpace=T.SRGBColorSpace;this.scene=new T.Scene();this.scene.background=new T.Color(0xd0d4c5);this.scene.fog=new T.FogExp2(0xc0c6be,.011);let skyGeo=new T.SphereGeometry(135,32,16),skyColors=[];let low=new T.Color(0xe4dfcd),high=new T.Color(0x6794a3);for(let k=0;k<skyGeo.attributes.position.count;k++){let c=low.clone().lerp(high,Math.min(1,Math.max(0,skyGeo.attributes.position.getY(k)/92)));skyColors.push(c.r,c.g,c.b)}skyGeo.setAttribute('color',new T.Float32BufferAttribute(skyColors,3));this.scene.add(new T.Mesh(skyGeo,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false}))); this.cam=new T.PerspectiveCamera(64,1,.045,180);this.cam.rotation.order='YXZ';this.scene.add(this.cam);this.scene.add(new T.HemisphereLight(0xeaf5ff,0x938677,1.95));let sun=new T.DirectionalLight(0xffebbf,2.65);sun.position.set(-22,38,15);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-37,right:37,top:38,bottom:-38,far:110});sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.033;sun.shadow.bias=-.0003;this.scene.add(sun);let arch=new T.Group();building(arch);bake(arch);this.scene.add(arch);this.actors=Array.from({length:10},(_,n)=>{let a=soldier(+(n>=5));this.scene.add(a);return a});
 this.weaponScene=new T.Scene();this.wcam=new T.PerspectiveCamera(52,1,.02,8);this.weaponScene.add(new T.HemisphereLight(0xfff7de,0x777f76,2.3));let key=new T.DirectionalLight(0xffe7ba,2.1);key.position.set(-4,5,-2);this.weaponScene.add(key);this.device=new T.Group();box(this.device,0,.22,0,.52,.44,.37,black);for(let k=0;k<4;k++)box(this.device,-.16+k*.1,.31,.195,.065,.12,.025,amber);box(this.device,0,.48,0,.36,.08,.20,yellow);this.scene.add(this.device);this.gun=rifle();this.weaponScene.add(this.gun);this.flare=mesh(this.gun,new T.OctahedronGeometry(1),lamp,0,.066,-.89,.077,.074,.19);this.flash=0;this.kick=0;this.effects=[];this.r.autoClear=false;this.resize();window.addEventListener('resize',()=>this.resize())}
resize(){this.r.setSize(innerWidth,innerHeight,false);this.cam.aspect=this.wcam.aspect=innerWidth/innerHeight;this.cam.updateProjectionMatrix();this.wcam.updateProjectionMatrix()}
shot(p,e,eye){if(p.id===eye){this.kick=1;this.flash=.05}let pts=[new T.Vector3(p.x,height(p.x,p.z)+1.27,p.z),new T.Vector3(e.x,e.y,e.z)];if(p.id!==eye){let l=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:0xffb855,transparent:true,opacity:.7}));this.scene.add(l);this.effects.push({l,t:.065})}}
project(x,y,z){let v=new T.Vector3(x,y,z).project(this.cam);return {x:(v.x*.5+.5)*innerWidth,y:(.5-v.y*.5)*innerHeight,show:v.z<1&&v.z>0&&Math.abs(v.x)<.94&&Math.abs(v.y)<.9}}
draw(m,p,dt,menu,ads,inspect){this.kick=Math.max(0,this.kick-dt*6.6);this.flash-=dt;this.flare.visible=this.flash>0;this.cam.position.set(p.x,height(p.x,p.z)+1.62+p.lift-p.crouch*.57+Math.sin(p.walk*2.8)*.018,p.z);this.cam.rotation.set(p.pitch,p.yaw,0,'YXZ');this.cam.fov=ads?52:64;this.cam.updateProjectionMatrix();
 m.squad.forEach((a,n)=>{let o=this.actors[n];o.visible=a.id!==p.id&&a.hp>0;o.position.set(a.x,height(a.x,a.z)+a.lift+Math.abs(Math.sin(a.walk*3))*.045,a.z);o.rotation.y=a.yaw;o.rotation.z=Math.sin(a.walk*3)*Math.min(.02,a.moving*.005)});
 let k=1-Math.exp(-dt*13),ww=this.gun;let sway=Math.sin(p.walk*2.8)*.009;let reload=p.reload?Math.sin((1-p.reload/1.65)*PI):0;let side=p.slot==='side';ww.position.lerp(new T.Vector3(ads?.004:side?.22:.27,ads?-.177:-.215+sway-reload*.19,-.78+this.kick*.07+(side?.06:0)),k);ww.scale.set(side?.57:.79,side?.61:.79,side?.45:.77);ww.rotation.set(.065+this.kick*.09-reload*.5,ads?0:.10+inspect*.66,-.055-reload*.7-inspect*.45);for(let i=this.effects.length-1;i>=0;i--){let e=this.effects[i];e.t-=dt;if(e.t<0){this.scene.remove(e.l);e.l.geometry.dispose();e.l.material.dispose();this.effects.splice(i,1)}}
 this.device.visible=m.armed!==null||!!m.spike;if(this.device.visible){let d=m.armPosition||m.spike;this.device.position.set(d.x,height(d.x,d.z),d.z)}this.r.clear();this.r.render(this.scene,this.cam);if(!menu){this.r.clearDepth();this.r.render(this.weaponScene,this.wcam)}}
}
