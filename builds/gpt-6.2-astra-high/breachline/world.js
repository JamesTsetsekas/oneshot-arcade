import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {blocks} from './rules.js';
const V=(x,y,z)=>new T.Vector3(x,y,z), PI=Math.PI;
let seed=43;const r=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const mats=new Map();
function mat(c){if(typeof c!=='string')return c;if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.8}));return mats.get(c)}
function mesh(p,g,c,x,y,z){let m=new T.Mesh(g,mat(c));p.add(m);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;return m}
const cube=new T.BoxGeometry(1,1,1);
function box(p,x,y,z,w,h,d,c){let m=mesh(p,cube,c,x,y,z);m.scale.set(w,h,d);return m}
function cyl(p,x,y,z,rt,rb,h,c,n=12){return mesh(p,new T.CylinderGeometry(rt,rb,h,n),c,x,y,z)}
function rod(p,a,b,rad,c,n=8){let A=V(...a),B=V(...b),v=B.clone().sub(A);let m=cyl(p,0,0,0,rad,rad,v.length(),c,n);m.position.copy(A).addScaledVector(v,.5);m.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return m}
function group(p,x=0,y=0,z=0){let g=new T.Group();p.add(g);g.position.set(x,y,z);return g}
function paint(fn,w=512,h=256){let c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function panel(p,x,y,z,w,h,label,bg='#143b41',fg='#eddcc1',sub='K17   /   RELAY OPERATIONS',angle=0){
 const t=paint((c,W,H)=>{c.fillStyle=bg;c.fillRect(0,0,W,H);c.fillStyle=fg;c.fillRect(19,18,50,5);c.font='bold 15px monospace';c.fillText(sub,79,26);c.font='900 88px Arial';c.fillText(label,15,116,W-30);c.fillRect(20,133,W-40,2);for(let i=0;i<18;i++)c.fillRect(22+i*8,141,2+(i%4),8)},512,160);
 let m=mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,side:T.DoubleSide}),x,y,z);m.rotation.y=angle;return m}
const steel='#364c50',dark='#233538',ivory='#d3cbb6',orange='#e77736',teal='#397b7b',rail='#edb254';
function stripes(p,x,y,z,w,h){box(p,x,y,z,w,h,.04,'#d8a34b');for(let i=-w/2+.19;i<w/2-.13;i+=.52){let b=box(p,x+i,y,z+.025,.22,h*1.02,.032,dark);b.rotation.z=-.36}}
function building(p,x,z,w,d,h,bay){let col=bay?teal:ivory;box(p,x,h/2,z,w,h,d,col);box(p,x,.26,z,w+.1,.52,d+.1,steel);
 for(let i=-w/2+.5;i<w/2;i+=2.5){box(p,x+i,h/2,z+d/2+.02,.07,h,.08,bay?'#609392':'#aaa99c');box(p,x+i,h/2,z-d/2,.08,h,.1,steel)}
 for(let i=-d/2+.2;i<d/2;i+=2.4){for(let sign of [-1,1]){let X=x+sign*w/2;box(p,X,h*.52,z+i,.12,h*.91,.13,bay?'#79a49b':'#acafa2');box(p,X+sign*.07,h*.72,z+i+.92,.06,1.10,1.52,'#324d52');box(p,X+sign*.13,h*.71,z+i+.92,.06,.075,1.55,'#90a5a0')}}
 box(p,x,h+.12,z,w+.5,.28,d+.55,steel);box(p,x,h-.32,z,w+.19,.13,d+.2,orange);
 box(p,x-1,h+.62,z,4,1.1,2.5,'#a8aca4');for(let i=0;i<12;i++)box(p,x-2.85+i*.31,h+.62,z+1.27,.11,.78,.04,steel);
 let doorX=x+w*.19,Z=z+d/2;box(p,doorX,1.66,Z+.11,3.7,3.32,.21,dark);for(let i=0;i<12;i++)box(p,doorX,.2+i*.25,Z+.23,3.48,.21,.08,bay?'#537477':'#84948e');
 for(let s of [-1,1])box(p,doorX+s*1.94,1.72,Z+.15,.21,3.44,.29,orange);box(p,doorX,3.58,Z+.37,4.23,.18,.88,steel);box(p,doorX,3.47,Z+.44,1.7,.08,.18,'#ffe1a3');
 panel(p,x-w*.25,h*.51,Z+.10,w*.37,1.9,bay?'M–02':'OPS  //  01',bay?'#c46a36':'#26474a', '#f4e5c9',bay?'EAST   /   ENGINEERING':'WEST   /   OPERATIONS');
 let side=bay?-1:1;panel(p,x+side*(w/2+.13),h*.32,z,4,1.38,bay?'BAY  02':'OPS  01','#dfd8bd','#294c4d','RELAY STATION  /  K-17',side*PI/2)
}
function dish(p,x,z){let hub=group(p,x,9.2,z);hub.rotation.z=.29;hub.rotation.x=1.05; // bowl opens toward sky and courtyard
 const N=36,R=7.7;
 function pt(t,a){return [Math.cos(a)*R*t,t*t*2,Math.sin(a)*R*t]}
 for(let j=0;j<5;j++)for(let i=0;i<N;i++){let a=i*2*PI/N,b=(i+1)*2*PI/N,t=j/5,u=(j+1)/5;let vs=[...pt(t,a),...pt(u,b),...pt(u,a),...pt(t,a),...pt(t,b),...pt(u,b)];let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.computeVertexNormals();let col=(i%9===0&&j>2)?'#c6764b':['#d8d3bc','#bfbfac','#c8cab7','#d5d1ba'][(i+2*j)%4];mat(col).side=T.DoubleSide;mesh(hub,g,col,0,0,0);
 if(j===4)rod(hub,pt(1,a),pt(1,b),.11,steel);if(i%3===0)rod(hub,pt(t,a),pt(u,a),.055,'#88948b');
 if(j===2||j===3)rod(hub,pt(u,a),pt(u,b),.031,'#9caa9d')}
 for(let i=0;i<3;i++)rod(hub,pt(.91,i*2*PI/3),[0,5.7,0],.116,'#545f58');for(let i=0;i<36;i++){let a=2*PI*i/36;let loc=pt(.96,a);let bolt=cyl(hub,loc[0],loc[1]+.035,loc[2],.065,.065,.07,steel,6)}cyl(hub,0,5.65,0,.4,.26,.8,orange);cyl(hub,0,.19,0,1,.8,.6,'#8b9b92');
 for(let k of [-1,1]){rod(p,[x+k*2,3.6,z],[x+k*.7,9.6,z],.49,ivory);rod(p,[x+k*1.8,3.8,z-1.3],[x,7,z+1],.27,steel)}
}
function tower(p,x,z,h){for(let i of [-1,1])for(let j of [-1,1])rod(p,[x+i*1.5,0,z+j*1.5],[x+i*.36,h,z+j*.36],.10,steel);
 for(let i=0;i<h-2;i+=2.5){let w=1.5-1.14*i/h,n=w-1.14*2.5/h;for(let s of [-1,1]){rod(p,[x-s*w,i,z+w],[x+s*n,i+2.5,z+n],.06,steel);rod(p,[x+w,i,z-s*w],[x+n,i+2.5,z+s*n],.06,steel)}}
 rod(p,[x,h-1,z],[x,h+4,z],.1,orange);box(p,x,h-1,z,2.2,.18,2.2,ivory)}
function mergeStatic(world){
 world.updateMatrixWorld(true);let bins=new Map();world.traverse(m=>{if(!m.isMesh)return;let g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(new T.Matrix4().copy(world.matrixWorld).invert().multiply(m.matrixWorld));for(let a of Object.keys(g.attributes))if(!['position','normal','uv'].includes(a))g.deleteAttribute(a);if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));if(!bins.has(m.material))bins.set(m.material,[]);bins.get(m.material).push(g)});world.clear();for(let [m,gs] of bins){let mesh=new T.Mesh(mergeGeometries(gs),m);mesh.castShadow=true;mesh.receiveShadow=true;world.add(mesh);gs.forEach(g=>g.dispose())}}
export function environment(scene){
 let p=group(scene);
 const floor=paint((c,W,H)=>{c.fillStyle='#95a09a';c.fillRect(0,0,W,H);for(let i=0;i<22000;i++){let n=Math.floor(r()*140+58);c.fillStyle='rgba('+n+','+n+','+n+',.15)';c.fillRect(r()*W,r()*H,1+r()*3,1+r()*2)}c.strokeStyle='#77817d';c.lineWidth=2;c.strokeRect(0,0,W,H);for(let i=0;i<4;i++){c.fillStyle='#586563';c.fillRect(i%2?W-6:5,i>1?H-6:5,2,2)}},512,512);floor.wrapS=floor.wrapT=T.RepeatWrapping;floor.repeat.set(17,18);
 let ground=mesh(p,new T.PlaneGeometry(64,72),new T.MeshStandardMaterial({map:floor}),0,-.015,0);ground.rotation.x=-PI/2;
 for(let x of [-12.9,12.9]){box(p,x,.003,0,.095,.012,65,'#e7c37a');box(p,x+.24,.003,0,.045,.012,65,'#e7c37a')}
 for(let z=-30;z<33;z+=4)box(p,2,.005,z,.13,.012,1.8,'#d1cfc0');
 for(let z of [-23,15]){box(p,0,.008,z,58,.015,.34,'#566461');for(let x=-28;x<29;x+=.46)box(p,x,.014,z,.075,.02,.32,'#97a09a')}
 for(let [x,z,w,d,h,type] of blocks){
 if(type==='station'||type==='bay'){building(p,x,z,w,d,h,type==='bay');continue}
 if(type==='dish'){box(p,x,h/2,z,w,h,d,'#9eb0a7');box(p,x,h,z,w+.23,.23,d+.22,steel);panel(p,x,2,z+d/2+.04,6.2,1.65,'K–17','#234c4f','#fae7b7','CARRIER ARRAY   /   UPLINK');dish(p,x,z);continue}
 if(type==='cargo'){box(p,x,h/2,z,w,h,d,orange);for(let j=-w/2+.18;j<w/2;j+=.39)for(let s of [-1,1])box(p,x+j,h/2,z+s*d/2,.11,h-.2,.13,'#c36132');
 for(let s of [-1,1]){box(p,x,h-.06,z+s*d/2,w+.08,.16,.16,steel);box(p,x,.1,z+s*d/2,w+.08,.2,.16,steel);for(let i of [-1,1])box(p,x+i*w/2,h/2,z+s*d/2,.16,h,.16,steel)}
 panel(p,x-.5,1.8,z+d/2+.09,2.45,.8,'K / 17','#a94e2c','#f1d7ad','FREIGHT    0062');continue}
 if(type==='crate'){box(p,x,h/2,z,w,h,d,'#586b62');for(let s of [-1,1]){box(p,x+s*w*.36,h*.5,z,.16,h+.1,d+.07,'#afad8f');box(p,x,h-.1,z+s*d/2,w,.15,.09,dark)}panel(p,x,.83,z+d/2+.015,1.25,.48,'FIELD','#374741','#decfa2','TRANSIT CASE');continue}
 box(p,x,h/2,z,w,h,d,'#b9b9a7');box(p,x,.16,z,w+.25,.32,d+.24,'#838d84');stripes(p,x,h*.72,z+d/2+.03,w-.26,.22)}
 // Perimeter windbreaks with open upper sections and a view out to sea.
 for(let s of [-1,1])for(let z=-32;z<=32;z+=4){box(p,s*29.6,.92,z,.6,1.84,4,ivory);box(p,s*29.6,2.55,z,.14,1.4,.14,steel);box(p,s*29.6,3.13,z,.12,.11,4.02,steel);box(p,s*29.6,2.54,z,.1,.085,4.02,steel)}
 for(let s of [-1,1])for(let x=-28;x<=28;x+=4){box(p,x,1,s*33.7,4,2,.8,ivory);box(p,x,2.15,s*33.7,4,.3,.9,steel)}
 function lamp(x,z){box(p,x,3.5,z,.16,7,.16,steel);rod(p,[x,6.95,z],[x+.85,7.4,z],.08,steel);box(p,x+1,7.39,z,.76,.16,.44,steel);box(p,x+1,7.28,z,.6,.03,.34,'#ffe5a4')}
 for(let z of [-24,-2,23])for(let x of [-28,28])lamp(x,z);
 tower(p,-14,-32,16);tower(p,31,-18,13);tower(p,-41,7,22);
 for(let j=0;j<3;j++){let pts=[];for(let i=0;i<=16;i++){let t=i/16;pts.push([-14+45*t,14-2*t-4*Math.sin(t*PI),-32+14*t+j*.23])}for(let i=1;i<pts.length;i++)rod(p,pts[i-1],pts[i],.026,dark,4)}
 // distant port crane and coastal ridges
 for(let i=0;i<2;i++){let x=32+i*13,z=-48-i*8,h=18-i*4;box(p,x,h*.5,z,1.4,h,1.4,'#ab7251');box(p,x-4,h,z,19,.7,1,'#bb7951');rod(p,[x-13,h,z],[x,h+3,z],.08,steel);rod(p,[x,h+3,z],[x+5,h,z],.085,steel);rod(p,[x-11,h,z],[x-11,6,z],.055,steel);box(p,x-1,h-1,z,2.5,2,2,steel)}
 // Equipment compound details, weather seals and deck markings.
 const occlusion=paint((c,w,h)=>{let g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);g.addColorStop(0,'rgba(20,31,30,.55)');g.addColorStop(.68,'rgba(20,31,30,.24)');g.addColorStop(1,'rgba(20,31,30,0)');c.fillStyle=g;c.fillRect(0,0,w,h)},128,128);
 let occMat=new T.MeshBasicMaterial({map:occlusion,transparent:true,depthWrite:false});
 for(let [x,z,w,d,h,type] of blocks){
 let o=mesh(p,new T.PlaneGeometry(w*1.6+1,d*1.6+1),occMat,x,.027,z);o.rotation.x=-PI/2;o.castShadow=false;
 if(type==='station'||type==='bay'){
 let s=type==='bay'?-1:1,X=x+s*(w/2+.17);
 for(let k=0;k<2;k++){
 let Y=.60+k*.24;rod(p,[X,Y,z-d/2+.3],[X,Y,z+d/2-.4],.083,k?'#a3aca1':'#a6794b');
 for(let zz=z-d/2+.75;zz<z+d/2;zz+=2.7)box(p,X,Y,zz,.21,.22,.08,steel)}
 let cx=x-w*.2,cz=z+d*.19;
 for(let i=0;i<2;i++){cyl(p,cx+i*1.16,h+1.19,cz,.32,.34,2.25,'#929f99');cyl(p,cx+i*1.16,h+2.35,cz,.42,.4,.14,steel);cyl(p,cx+i*1.16,h+1.65,cz,.341,.341,.28,orange)}
 for(let i=-1;i<=1;i++){let zz=z+i*2.7;box(p,X+s*.17,2.23,zz,.48,.94,1.50,'#9ba79d');for(let j=0;j<6;j++)box(p,X+s*.42,1.9+j*.119,zz,.018,.046,1.24,'#516363')}
 for(let i=0;i<5;i++){let zz=z-d*.36+i*.32;box(p,X+s*.10,h*.6,zz,.2,.075,.18,orange)}
 // roof guard and ladder
 for(let sign of [-1,1]){rod(p,[x-w*.4, h+1.03,z+sign*d*.45],[x+w*.4,h+1.03,z+sign*d*.45],.044,steel);for(let k=-2;k<=2;k++)rod(p,[x+k*w*.2,h+.17,z+sign*d*.45],[x+k*w*.2,h+1.05,z+sign*d*.45],.041,steel)}
 let lx=x-w*.42,zz=z+d/2+.19;for(let q of [-1,1])rod(p,[lx+q*.32,.42,zz],[lx+q*.32,h+.64,zz],.053,rail);for(let y=.58;y<h+.5;y+=.37)rod(p,[lx-.32,y,zz],[lx+.32,y,zz],.036,'#9ea699');
 }
 if(type==='cargo'){for(let s of [-1,1])for(let j=0;j<2;j++){let xx=x+s*w/2,zz=z+(j-.5)*d*.50;box(p,xx,h*.50,zz,.07,h-.19,d*.47,'#c56a3d');for(let q of [-1,1]){rod(p,[xx+s*.078,.26,zz+q*d*.13],[xx+s*.078,h-.26,zz+q*d*.13],.046,'#a9ad99');box(p,xx+s*.096,h*.43,zz+q*d*.13,.085,.065,.34,steel)}}
 panel(p,x-w/2-.11,h*.69,z+.33,1.48,.49,'F–06','#af5833','#f1d6a1','FREIGHT / 17',-PI/2)}
 if(type==='dish'){for(let s of [-1,1]){let Z=z+s*d/2;box(p,x,.22,Z,w+.25,.33,.22,steel);box(p,x,3.1,Z,w+.04,.14,.14,orange);for(let k of [-1,1])box(p,x+k*(w/2-.25),1.62,Z,.16,3.22,.15,steel)}
 for(let k=0;k<5;k++)box(p,x+1+k*.49,2.9,z+d/2+.1,.25,.14,.15,'#d7ddc4');for(let i=0;i<2;i++){cyl(p,x+(i-.5)*3,4.1,z,1.1,1.24,.7,steel);cyl(p,x+(i-.5)*3,4.47,z,1.1,1.1,.13,orange)}}
 }
 function deck(x,z,w,h,label,turn=0){let t=paint((c,W,H)=>{c.fillStyle='#dedbc0';c.font='900 97px Arial';c.fillText(label,0,H*.76,W);c.fillRect(0,H*.87,W,3);for(let i=0;i<500;i++)c.clearRect(r()*W,r()*H,r()*5+1,2)},512,128);let m=mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,transparent:true,opacity:.76,depthWrite:false}),x,.04,z);m.rotation.set(-PI/2,0,turn);m.castShadow=false}
 deck(4,20,5.4,2.0,'17   /   APRON');deck(3,-3,4,1.2,'ARRAY   ↑');deck(-12,-17,4,1.2,'SERVICE');
 for(let i=0;i<4;i++)for(let s of [-1,1]){let a=box(p,4+s*.48,.033,16.8-i*.69,.15,.014,1.38,'#d3cba8');a.rotation.y=s*.8}
 // Boundary bollards and relay beacons anchored to concrete cover.
 for(let [x,z,w,d,h,type] of blocks.filter(b=>b[5]==='wall')){for(let s of [-1,1]){box(p,x+s*(w/2-.32),h+.08,z,.24,.16,.31,steel);box(p,x+s*(w/2-.32),h+.23,z,.17,.14,.22,'#f2c467')}}


 mergeStatic(p);
 let sea=mesh(scene,new T.PlaneGeometry(1100,1100),new T.MeshBasicMaterial({color:0x729fa6}),0,-2.5,0);sea.rotation.x=-PI/2;
 for(let i=0;i<64;i++){let a=2*PI*i/64,rr=138+r()*65,h=8+r()*20;let m=mesh(scene,new T.ConeGeometry(13+r()*28,h,5),new T.MeshBasicMaterial({color:i%2?0x929f9b:0x9eaaa2}),rr*Math.cos(a),h/2-7,rr*Math.sin(a));m.rotation.y=r()*6}
 let sky=new T.Mesh(new T.SphereGeometry(450,36,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{},vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 v;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){vec3 d=normalize(v);float h=max(0.,d.y);vec3 c=mix(vec3(.94,.87,.71),vec3(.30,.63,.74),smoothstep(-.03,.56,h));vec2 p=d.xz/(.25+h)*4.;float n=noise(p*vec2(.8,2.))+noise(p*3.)*.35+noise(p*8.)*.12;c=mix(c,vec3(.96,.92,.80),smoothstep(.77,1.14,n)*smoothstep(.035,.18,h)*.77);gl_FragColor=vec4(c,1.);}`}));
 scene.add(sky);scene.fog=new T.FogExp2(0xc6d1c3,.0078);
 scene.add(new T.HemisphereLight(0xeaf3ff,0x9ab4bb,2.00));let sun=new T.DirectionalLight(0xffe9c6,2.75);sun.position.set(-24,40,21);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-42,right:42,top:45,bottom:-45,far:110});sun.shadow.normalBias=.025;sun.shadow.bias=-.00025;scene.add(sun)
}

function ball(p,x,y,z,w,h,d,c){let m=mesh(p,new T.SphereGeometry(1,10,7),c,x,y,z);m.scale.set(w,h,d);return m}
function bodyPart(p,x,y,z,w,h,d,c,tilt=0){let m=box(p,x,y,z,w,h,d,c);m.rotation.x=tilt;return m}
export function soldier(scene,team,id){
 let root=group(scene),g=group(root);let suit=team?'#665c53':'#657877',vest=team?'#494746':'#3c5258',light=team?'#ff784a':'#84d8c3';
 let legs=[-1,1].map(s=>{let l=group(g,s*.139,.88,0);bodyPart(l,0,-.19,0,.225,.43,.24,suit,.09);box(l,0,-.42,-.07,.228,.17,.16,vest);bodyPart(l,0,-.58,.028,.19,.36,.21,suit,-.06);box(l,0,-.8,-.056,.212,.19,.34,'#353e40');return l});
 box(g,0,.91,0,.50,.24,.3,vest);ball(g,0,1.23,0,.34,.39,.20,suit);box(g,0,1.27,-.025,.54,.49,.33,vest);
 for(let s of [-1,1]){box(g,s*.20,1.32,-.203,.07,.39,.03,suit);box(g,s*.135,1.13,-.22,.19,.18,.11,'#62675d');rod(g,[s*.30,1.42,0],[s*.38,1.18,-.07],.114,suit);rod(g,[s*.38,1.18,-.07],[s*.14,1.28,-.36],.09,vest);box(g,s*.298,1.39,-.077,.13,.12,.13,light)}
 box(g,0,1.30,.24,.42,.49,.21,vest);box(g,0,1.41,.35,.27,.073,.025,light);
 ball(g,0,1.67,0,.204,.24,.193,'#3e494a');ball(g,0,1.77,0,.226,.177,.215,suit);box(g,0,1.72,-.174,.37,.106,.085,'#202e32');box(g,0,1.73,-.22,.302,.043,.014,light);
 box(g,.13,1.29,-.39,.13,.14,.48,'#273637');box(g,.13,1.30,-.69,.07,.064,.20,'#333f41');legs.forEach(l=>{mergeStatic(l);g.remove(l)});mergeStatic(g);legs.forEach(l=>g.add(l));return {root,legs,g}}
function labelSmall(p,x,y,z,text,w,h){let t=paint((c,W,H)=>{c.fillStyle='#c6c6ac';c.font='bold 46px monospace';c.fillText(text,2,52,W-3)},384,64);
 let m=mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}),x,y,z);m.rotation.y=-PI/2}
export function weapon(scene,kit){
 let p=group(scene),body=group(p),gun='#354044',upper=kit===2?'#757e70':'#62716f',trim='#222e33',metal='#88948f',ochre='#d79643',glove='#5c6257',plate='#414a43';
 let short=kit===3?.54:kit===1?.81:1;
 // receiver and stepped chassis
 box(body,0,-.005,-.13,.126,.128,.48,gun);box(body,0,.061,-.16,.12,.06,.55,upper);
 box(body,0,-.035,.135,.104,.09,.17,trim);bodyPart(body,0,-.063,.245,.125,.138,.24,upper,.08);box(body,0,-.076,.365,.142,.169,.024,trim);
 for(let s of [-1,1]){box(body,s*.064,.002,-.12,.011,.089,.42,upper);box(body,s*.071,.014,-.19,.008,.043,.14,trim);box(body,s*.077,.015,-.16,.01,.019,.071,metal);
 for(let z of [-.328,-.08,.053]){let bolt=cyl(body,s*.073,-.016,z,.009,.009,.009,'#a8b2a6',6);bolt.rotation.z=PI/2}
 }
 labelSmall(body,-.072,-.018,-.077,kit===3?'P9  /  RELAY':'K17 • '+['JACKAL','KESTREL','MESA'][kit],.16,.024);
 bodyPart(body,0,-.153,-.235,.093,.225,.105,gun,-.21);for(let i=0;i<4;i++)bodyPart(body,-.048,-.115-i*.034,-.237-i*.007,.009,.013,.081,metal,-.21);
 bodyPart(body,0,-.127,-.005,.089,.19,.085,trim,.24);
 box(body,0,-.11,-.109,.026,.015,.13,upper);
 let front=group(body,0,0,-.375);front.scale.z=short;box(front,0,.02,-.12,.132,.118,.26,upper);
 for(let s of [-1,1])for(let i=0;i<5;i++){box(front,s*.067,.036,-.03-i*.047,.009,.03,.030,trim);box(front,s*.067,-.001,-.03-i*.047,.009,.019,.030,trim)}
 rod(front,[0,.026,-.25],[0,.026,-.46],.028,trim,16);rod(front,[0,.026,-.39],[0,.026,-.493],.041,gun,12);
 for(let i=0;i<3;i++)rod(front,[0,.026,-.412-i*.025],[0,.026,-.42-i*.025],.043,metal,10);
 box(body,0,.104,-.246,.087,.029,.72*short,trim);for(let i=0;i<19*short;i++)box(body,0,.125,.08-i*.035,.105,.019,.018,upper);
 let optic=group(body,0,.133,-.184);box(optic,0,.008,0,.125,.031,.122,trim);box(optic,0,.035,-.008,.146,.036,.096,upper);
 for(let s of [-1,1]){let m=box(optic,s*.066,.088,-.01,.018,.109,.082,trim);m.rotation.z=s*.11}
 box(optic,0,.143,-.011,.13,.016,.08,trim);box(optic,0,.143,.031,.13,.008,.005,metal);
 let glass=new T.MeshBasicMaterial({color:'#54c8bd',transparent:true,opacity:.12,depthWrite:false});box(optic,0,.089,-.04,.12,.088,.002,glass);
 box(body,-.077,-.003,.018,.02,.017,.05,ochre);box(body,-.076,.033,-.302,.009,.028,.045,ochre);
 // articulated gloves, cuff webbing and sleeves
 const arm=(a,b,rad,color)=>rod(p,a,b,rad,color,10);
 arm([-.31,-.39,.28],[-.109,-.144,-.36],.082,'#71796d');arm([-.153,-.203,-.217],[-.115,-.148,-.315],.085,plate);arm([-.143,-.186,-.247],[-.136,-.176,-.259],.088,ochre);
 ball(p,-.078,-.091,-.376,.073,.083,.10,glove);for(let i=0;i<4;i++){let m=box(p,-.045,-.061,-.32-i*.038,.101,.05,.032,plate);m.rotation.z=-.42}
 arm([.21,-.34,.42],[.068,-.165,.07],.086,'#6c766a');arm([.096,-.20,.132],[.069,-.167,.075],.09,trim);ball(p,.036,-.119,.014,.074,.085,.087,glove);
 if(kit===3){body.scale.set(.89,.88,.55);p.children.slice(1,8).forEach(m=>m.position.z+=.14)}
 mergeStatic(p);return p}


