import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {XS,ZS,blocks,taxis,stops,traffic,target,dist} from './rules.js';
const B=new T.BoxGeometry(1,1,1),C=new T.CylinderGeometry(1,1,1,10),ball=new T.IcosahedronGeometry(1,0),mats=new Map();
const mat=c=>{if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.86,flatShading:true}));return mats.get(c)};
let seed=345;const rnd=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
const pick=a=>a[Math.floor(rnd()*a.length)];
export function build(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
 const scene=new T.Scene(),sky=0x9ee1ef;scene.background=new T.Color(sky);scene.fog=new T.FogExp2(0xb6dfeb,.0032);
 const cam=new T.PerspectiveCamera(62,1,.18,800), hemi=new T.HemisphereLight(0xfff3db,0xe7c3af,2.0);scene.add(hemi);
 const sun=new T.DirectionalLight(0xffedc7,2.35);sun.position.set(-95,120,75);scene.add(sun);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 sun.castShadow=true;sun.target.position.set(-65,0,-50);scene.add(sun.target);sun.position.set(-152,160,38);
 Object.assign(sun.shadow.camera,{left:-178,right:178,top:175,bottom:-175,near:1,far:440});sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(4096,4096);sun.shadow.bias=-.00035;sun.shadow.normalBias=.035;
 const skydome=new T.Mesh(new T.SphereGeometry(590,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 pos;void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 pos;void main(){float h=clamp(normalize(pos).y*2.0,0.,1.);vec3 c=mix(vec3(.88,.91,.83),vec3(.29,.72,.9),pow(h,.43));gl_FragColor=vec4(c,1.);}' }));scene.add(skydome);
 const batch=new Map(),dummy=new T.Object3D();let baking=true;
 function shape(g,c,x,y,z,w,h,d,ry=0,rz=0,rx=0,parent=scene){
 let obj;if(baking&&parent===scene){obj=dummy}else{obj=new T.Mesh(g,mat(c));parent.add(obj)}
 obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);obj.scale.set(w,h,d);
 if(obj===dummy){obj.updateMatrix();const key=g.uuid+c;if(!batch.has(key))batch.set(key,{g,c,ms:[]});batch.get(key).ms.push(obj.matrix.clone())}return obj;
 }
 const box=(...a)=>shape(B,...a);
 function rod(a,b,r,color){const v=new T.Vector3(...a),e=new T.Vector3(...b),k=e.clone().sub(v),mid=v.clone().add(e).multiplyScalar(.5);
 let rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),k.clone().normalize()));
 shape(C,color,mid.x,mid.y,mid.z,r,k.length(),r,rot.y,rot.z,rot.x)}
 function sign(txt,x,y,z,w,h,bg,fg,angle=0,parent=scene){
 let cv=document.createElement('canvas');cv.width=768;cv.height=160;let c=cv.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,768,160);c.fillStyle=fg;c.font='italic 900 116px Barlow Condensed,Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(txt,384,85,730);
 let tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;let mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));mesh.position.set(x,y,z);mesh.rotation.y=angle;parent.add(mesh);return mesh}
 // Ocean, islands, sunlight facets and container terminal.
 box(0x229eac,0,-.79,-80,1100,.65,1150);
 for(let i=0;i<660;i++){let x=rnd()*290+10,z=rnd()*540-350;box(pick([0x73d7d0,0x53c4c7,0xb1e6d9]),x,-.448,z,rnd()*5+.4,.015,.08+rnd()*.25)}
 for(let i=0;i<72;i++){let a=i/72*Math.PI*2,r=290+rnd()*115;shape(ball,pick([0x849eb9,0x88a9ba,0x769fa7,0x9da8bd]),Math.sin(a)*r,-10,Math.cos(a)*r-50,25+rnd()*67,16+rnd()*42,35+rnd()*40)}
 for(let i=0;i<48;i++){let x=rnd()*700-350,z=-260-rnd()*100,y=42+rnd()*49;shape(ball,0xfff6dd,x,y,z,10+rnd()*17,1+rnd()*2,5);shape(ball,0xfff7e3,x-2,y+1.5,z,7,3,5)}
 box(0xd9c09d,-72,-.48,-48,163,1,306);box(0xd9bb98,8.5,.3,-48,1.2,1.5,305);
 const road=0x525c69, mark=0xffe4a2,light=0xeedfc5,teal=0x2d777b;
 for(let x of XS){box(road,x,.034,-48,15.8,.07,305);for(let z=-198;z<104;z+=7)if(ZS.every(k=>Math.abs(k-z)>8))box(mark,x,.08,z,.16,.01,3.6)}
 for(let z of ZS){box(road,-72,.04,z,160,.07,15.8);
 for(let x=-148;x<8;x+=8)if(XS.every(k=>Math.abs(k-x)>8))box(mark,x,.09,z,3,.014,.17);
 for(let x of XS){for(let side of [-1,1])for(let j=-5;j<=5;j+=1.6)box(0xe7ddc9,x+j,.092,z+side*8,.74,.02,1.8)}
 }
 for(let x of XS.slice(0,-1))for(let z of ZS.slice(0,-1)){
 box(0xd6c3ac,x+24,.12,z+24,33.7,.25,33.7);
 for(let q=0;q<9;q++){box(0xb4a89c,x+40.3,.256,z+8+4*q,1.1,.012,.035);box(0xb4a89c,x+8+4*q,.256,z+40.3,.035,.012,1.1)}
 }
 let tiles=document.createElement('canvas');tiles.width=tiles.height=128;let tc=tiles.getContext('2d');tc.fillStyle='#eceef1';tc.fillRect(0,0,128,128);
 for(let i=0;i<3700;i++){tc.fillStyle=rnd()<.5?'#b9c0c8':'#ffffff';tc.fillRect(rnd()*128,rnd()*128,1,1)}
 let asphalt=new T.CanvasTexture(tiles);asphalt.wrapS=asphalt.wrapT=T.RepeatWrapping;asphalt.colorSpace=T.SRGBColorSpace;
 mat(road).onBeforeCompile=shader=>{shader.vertexShader='varying vec2 paveUV;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\npaveUV=(instanceMatrix*vec4(transformed,1.)).xz*.18;');shader.uniforms.paving={value:asphalt};shader.fragmentShader='uniform sampler2D paving; varying vec2 paveUV;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(1.),texture2D(paving,paveUV).rgb,.44);')};
 const paints=[0xf6b68b,0xf2ce95,0xe9917b,0x9cc8bd,0xf2d1b2,0xa1c3cb,0xdeac83], signs=['PESCA','ORBIT','COPA','SOL CLUB','POSTE','ARCADE','LIDO','PALMA'];
 blocks.forEach((b,n)=>{
 let {x,z,w,d}=b,h=5+Math.floor(rnd()*4)*2.8,wall=pick(paints),trim=pick([0x28797a,0xd26c47,0x52709a,0x9b5256]);
 box(wall,x,h/2,z,w,h,d);box(light,x,h-.1,z,w+.7,.5,d+.6);box(0xc0aa94,x,h+.24,z,w-.7,.4,d-1);
 box(wall,x-1,h+1.1,z-6,w*.65,2.2,d*.34);box(light,x-1,h+2.2,z-6,w*.68,.24,d*.35);
 for(let k=0;k<3;k++)shape(C,0xb49b85,x-4+k*1.8,h+.8,z+8,.52,1.2,.52);
 for(let sy of [-1,1]){
 let ex=x+sy*(w/2+.06);
 for(let k=-13;k<=13;k+=4.4){
 box(trim,ex,1.66,z+k,.14,3.1,3.1);box(0x427778,ex+sy*.08,1.65,z+k,.09,2.65,2.8);
 for(let y=4.4;y<h-.4;y+=2.8){box(0xfce1bc,ex,y,z+k,.22,1.94,2.1);box(0x4b7983,ex+sy*.14,y,z+k,.09,1.56,1.75);box(light,ex+sy*.2,y-.81,z+k,.38,.15,2.12)}
 }
 for(let k=0;k<24;k++)box(k%2?light:trim,ex+sy*.62,3.38,z-14+k*1.21,1.55,.17,1.22,0,-sy*.16);
 }
 for(let side of [-1,1]){for(let j=-4.6;j<6;j+=3)for(let y=1.7;y<h-.5;y+=2.8){box(0x4b7178,x+j,y,z+side*(d/2+.03),1.8,1.85,.14)}
 box(trim,x,3.3,z+side*(d/2+.15),w,.43,.45)}
 if(b.side===1&&b.i===2){
 let ex=x+w/2+.23;
 for(let k=0;k<3;k++){let sz=z-10+k*8;box(0xead8aa,ex,1.65,sz,.16,2.9,.1);box(0xc7c6ad,ex,2.18,sz,.13,.09,3.1);box(0x37575c,ex+.08,.71,sz,.2,.24,2.8)}
 let col=['#d86448','#316f76','#b75a4c','#418584','#df9052','#726482'][b.j];
 box(0x254857,ex+.32,5.7,z+12,1.9,4.8,.4);
 for(let l=0;l<3;l++)sign(['SOL','INN','BAY','SUN','RIO','TEA'][b.j][l],ex+.32,7.25-l*1.53,z+12.22,1.83,1.55,col,'#fff4c8');
 shape(C,0xb3a696,x,h+2.2,z+9,2.1,3.4,2.1);for(let yy of [1,2.6,3.7])shape(C,0x557078,x,h+yy,z+9,2.16,.13,2.16);
 }
 if(b.side===1){sign(signs[n%signs.length],x+w/2+.2,4.1,z+1,9,1.2,'#237176','#fff1cb',Math.PI/2)}
 });
 // Deco towers crown the inland skyline.
 for(let i=0;i<110;i++){let x=-165-rnd()*125,z=-263+rnd()*435;if(i%3===0){x=-150+rnd()*170;z=-212-rnd()*65}let h=9+rnd()*36,w=5+rnd()*9;
 box(pick(paints),x,h/2,z,w,h,w);box(0xc5d5ce,x,h+1.3,z,w*.71,2.6,w*.71);
 for(let y=4;y<h-1;y+=3)box(0x698d94,x,y,z,w+.1,.75,w+.1)}
 function palm(x,z,size){
 rod([x,.1,z],[x+.65*size,5.4*size,z+.3],.20*size,0x97795b);
 for(let k=0;k<8;k++){let a=k*Math.PI/4+rnd()*.27;
 let v=new T.Vector3(Math.cos(a),0,Math.sin(a)),side=new T.Vector3(-v.z,0,v.x),o=new T.Vector3(x+.65*size,5.4*size,z+.3);
 let vs=[[0,0,0],[1.55,.71,.59],[3.4,-.68,0],[1.55,.71,-.59],[1.55,1.04,0]].map(([l,y,w])=>o.clone().addScaledVector(v,l*size).addScaledVector(side,w*size).add(new T.Vector3(0,y*size,0)));
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,4,1,1,4,2,2,4,3,3,4,0,1,2,0,3,0,2].flatMap(i=>vs[i].toArray()),3));g.computeVertexNormals();let mesh=new T.Mesh(g,mat(k%2?0x38885e:0x539a61));mesh.material.side=T.DoubleSide;scene.add(mesh)}
 }
 for(let z=-192;z<104;z+=16){
 let x=7.35;box(0xffe3ac,x,.66,z, .36,1.3,.36);box(0x20686d,x,1.25,z+8,.12,.14,16);box(0x20686d,x,.72,z+8,.12,.1,16);
 if((z+192)%32===0)palm(7,z+5,.95);
 }
 for(let z=-170;z<95;z+=24){if(ZS.every(a=>Math.abs(a-z)>8))palm(-8,z,1.15)}
 for(let x of XS)for(let z of ZS){
 box(0x3f6266,x-7.1,3.1,z-9,.18,6.2,.18);box(0x3f6266,x-6.45,6.12,z-9,1.5,.14,.16);box(0xffe4a8,x-5.8,6.04,z-9,.78,.2,.48)
 }
 // Port gantries, diagonal steel bracing, stacked freighters.
 for(let n=0;n<4;n++){let z=-160+n*53,x=36+n%2*9;
 box(0xc5b7a4,x,-.08,z,22,.8,47);
 for(let i=0;i<22;i++){let cx=x-7+(i%3)*5,cz=z-17+(Math.floor(i/3)%4)*9,cy=1.6+Math.floor(i/12)*2.7;
 let c=pick([0xc9714d,0x568c8b,0xe4b15e,0x637f9a,0xb35c52]);box(c,cx,cy,cz,4.7,2.62,8.4);for(let k=0;k<8;k++)box(c,cx-2.36,cy,cz-3.6+k, .12,2.5,.12)}
 let y=20+n%2*4,coral=0xe07b42;
 for(let dx of [-6,6])for(let dz of [-5,5]){let a=x+dx,b=z+dz;box(coral,a,y/2,b,.77,y,.77);rod([a,2,b],[x-dx,y-1,b],.18,coral)}
 box(coral,x+6,y,z,30,1.1,1.45);rod([x-6,y,z],[x,y+5,z],.35,coral);rod([x,y+5,z],[x+18,y,z],.19,coral);box(0x455a62,x+19,y-4,z,.1,7,.1);box(0xf0ba60,x+19,y-8,z,3.4,1.5,2.2);
 }
 // Wheel landmark and pier pavilion.
 let wx=18,wz=-99;box(0xf0cc9e,wx,.1,wz,20,1,20);
 for(let side of [-1,1]){rod([wx-5,1,wz+side*2],[wx,11,wz+side*.7],.36,teal);rod([wx+5,1,wz+side*2],[wx,11,wz+side*.7],.36,teal)}
 for(let i=0;i<24;i++){let a=i*Math.PI/12,b=(i+1)*Math.PI/12;let p=[wx+9*Math.cos(a),11+9*Math.sin(a),wz],q=[wx+9*Math.cos(b),11+9*Math.sin(b),wz];rod(p,q,.18,0xf1925e);if(i%2===0){rod([wx,11,wz],p,.065,light);box(i%4?teal:0xe9865b,p[0],p[1]-.65,wz,1.4,.98,1.3)}}
 for(let z of [-33,-160]){for(let x of [-7.8,7.8])box(0x486e73,x,3.7,z,.34,7.4,.45);box(teal,0,7.05,z,16.1,1.73,.48);sign(z===-33?'↗   GALEPORT   /   PIER 04':'NORTH   QUAY',0,7.1,z+.25,14.9,1.38,'#226069','#fff1cf')}
 for(let z of [-201,106])for(let x=-151;x<9;x+=4){box(0xe5c69f,x,.52,z,4,.95,.56);box(x%8===-7?0x43555c:0xe9a55b,x,.89,z,4,.24,.6)}
 // A striped navigation beacon.
 for(let k=0;k<6;k++)shape(C,k%2?0xe77f5e:light,15,1.75+k*2.9,-184,3.4-k*.4,3,3.4-k*.4);
 shape(C,0x2a6f77,15,18,-184,2.3,1.9,2.3);shape(C,light,15,19.3,-184,2.6,.6,2.6);
 for(let z=-178;z<104;z+=19){box(0xa8896f,8.6,.25,z,2.8,.55,16);
 box(0xb78354,8.2,.68,z,1.02,.16,2.7);box(0xaa784e,8.67,1.02,z,.13,.47,2.7);
 for(let k of [-1,1])box(teal,8.2,.42,z+k,.8,.6,.15)}
 const parasol=new T.ConeGeometry(1,1,8);
 for(let i=0;i<19;i++){let z=-172+i*14.4,x=20+rnd()*6;box(0x9e735b,x,-.15,z,12,1,6);shape(C,light,x,1.6,z,.08,3.1,.08);
 shape(parasol,i%2?0xfd926c:0x88cdb7,x,3.25,z,2.3,1.05,2.3)}
 for(let {g,c,ms} of batch.values()){let inst=new T.InstancedMesh(g,mat(c),ms.length);ms.forEach((m,i)=>inst.setMatrixAt(i,m));inst.castShadow=g===B||g===C;inst.receiveShadow=true;scene.add(inst)}baking=false;
 function vehicle(color,taxi=false){
 let p=new T.Group();scene.add(p);const bx=(c,x,y,z,w,h,d)=>box(c,x,y,z,w,h,d,0,0,0,p);
 const dark=0x233240,glass=0x355f6d;
 bx(dark,0,.45,.04,1.95,.48,4.05);bx(color,0,.82,0,2.02,.68,4.18);bx(color,0,1.08,-1.32,1.94,.27,1.35);
 // Tapered glazed canopy with individual pillars and a painted roof.
 let verts=[[-.93,1.12,-1.13],[.93,1.12,-1.13],[.93,1.12,1.27],[-.93,1.12,1.27],[-.77,1.84,-.61],[.77,1.84,-.61],[.77,1.84,.69],[-.77,1.84,.69]];
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0].flatMap(i=>verts[i]),3));g.computeVertexNormals();let m=new T.Mesh(g,mat(glass));m.material.side=T.DoubleSide;p.add(m);
 bx(color,0,1.85,.04,1.66,.14,1.47);for(let side of [-1,1]){
 bx(dark,side*.89,1.48,.02,.09,.63,.12);bx(color,side*1.08,1.28,-.72,.29,.17,.32);
 for(let z of [-1.27,1.31]){shape(C,dark,side*.99,.49,z,.48,.24,.48,0,Math.PI/2,0,p);shape(C,0xc2c5bb,side*1.12,.49,z,.255,.028,.255,0,Math.PI/2,0,p)}
 bx(0xff7055,side*.69,.92,2.102,.51,.23,.07);bx(0xfff5be,side*.73,.91,-2.105,.52,.24,.07)}
 bx(dark,0,.53,2.1,2.09,.2,.16);bx(0xe9dbc4,0,.91,2.12,.56,.18,.04);
 if(taxi){for(let side of [-1,1]){bx(0x246a74,side*1.008,.71,.05,.07,.37,3.48);
 sign('07  /  GALEPORT',side*1.05,.76,.03,1.62,.32,'#236772','#fff2bd',side*Math.PI/2,p)}
 bx(dark,0,.9,2.107,1.91,.32,.06);for(let side of [-1,1]){
 bx(0xf26448,side*.69,.95,2.153,.47,.135,.035);bx(0xffca73,side*.89,.95,2.158,.1,.13,.04);
 bx(0xcad8cc,side*.65,.48,2.23,.48,.055,.08);bx(0x567582,side*.83,1.48,.97,.13,.64,.13);
 for(let k=0;k<3;k++)bx(0xd29a51,side*.47,1.176,1.38+k*.12,.41,.018,.043)}
 for(let j=0;j<3;j++)bx(0x354957,0,1.27+.09*j,1.22-.076*j,1.66,.041,.05);
 bx(0xf8db99,-.5,1.148,-1.55,.25,.042,1);bx(0x214452,0,1.99,.04,1.19,.16,.55);bx(0xffedaa,0,2.19,.04,.99,.33,.43);sign('T A X I',0,2.19,.262,.94,.28,'#ffde6b','#203447',0,p);
 for(let side of [-1,1]){bx(dark,side*1.016,.91,.23,.025,.19,2.2);for(let j=0;j<7;j++)bx(0xffe6ad,side*1.036,.98-(j%2)*.09,-.67+j*.27,.02,.085,.14)}
 bx(color,0,1.22,1.91,2.19,.12,.35);sign('GP • 07',0,.89,2.15,.53,.15,'#244550','#ffe59b',0,p)}
 let shadow=new T.Mesh(new T.PlaneGeometry(2.28,4.67),new T.MeshBasicMaterial({color:0x283435,transparent:true,opacity:.33,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.set(.16,.129,.13);p.add(shadow);
 const parts=p.children.filter(o=>o.isMesh&&o.material.isMeshStandardMaterial),pieces=[];
 for(let mesh of parts){mesh.updateMatrix();let geom=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();geom.applyMatrix4(mesh.matrix);geom.deleteAttribute('uv');let count=geom.attributes.position.count,colors=new Float32Array(count*3);for(let j=0;j<count;j++)mesh.material.color.toArray(colors,j*3);geom.setAttribute('color',new T.BufferAttribute(colors,3));pieces.push(geom);p.remove(mesh)}
 let merged=mergeGeometries(pieces);let body=new T.Mesh(merged,new T.MeshStandardMaterial({vertexColors:true,roughness:.8,flatShading:true,side:T.DoubleSide}));body.receiveShadow=true;p.add(body);pieces.forEach(g=>g.dispose());return p;
 }
 let taxi=vehicle(taxis[0].color,true),cars=traffic(0).map(()=>vehicle(pick([0x6eb9bb,0xddd1aa,0xfb8c68,0x87a2d4,0xc66063,0x9bc684])));
 const ring=new T.Group();scene.add(ring);
 const flat=new T.Mesh(new T.CircleGeometry(5.2,64),new T.MeshBasicMaterial({color:0xb9f745,transparent:true,opacity:.21,depthWrite:false}));flat.rotation.x=-Math.PI/2;ring.add(flat);
 let circ=new T.Mesh(new T.RingGeometry(4.98,5.2,64),new T.MeshBasicMaterial({color:0xe4ff75,side:T.DoubleSide}));circ.rotation.x=-Math.PI/2;ring.add(circ);
 const rider=new T.Group();scene.add(rider);const limb=(c,x,y,z,w,h,d,rz=0)=>box(c,x,y,z,w,h,d,0,rz,0,rider);
 limb(0x225467,0,.94,0,.55,.77,.37);limb(0xc4885d,0,1.59,0,.38,.42,.36);limb(0xffd175,0,1.82,0,.46,.16,.46);for(let k of [-1,1])limb(0x253b50,k*.16,.33,0,.19,.66,.23);limb(0xc4885d,.43,1.4,0,.17,.66,.17,-.5);limb(0x314d63,-.37,.98,0,.16,.49,.2);
 let yaw=0,setup=false,marker=new T.Vector3(),lastId=0;
 return {render(s,dt,menu=false){
 let w=canvas.clientWidth,h=canvas.clientHeight;if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio())){renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
 if(lastId!==s.id){scene.remove(taxi);taxi=vehicle(taxis[s.id].color,true);lastId=s.id}
 taxi.scale.set(s.id===1?.94:1,1,s.id===1?.9:s.id===2?1.12:1);taxi.position.set(s.x,.085,s.z);taxi.rotation.y=-s.yaw;taxi.rotation.z=-Math.sin(s.yaw-s.motion)*.12;
 traffic(s.t).forEach((c,i)=>{cars[i].position.set(c.x,.08,c.z);cars[i].rotation.y=c.dir>0?Math.PI:0});
 let idx=target(s),[tx,tz]=stops[idx];ring.position.set(tx,.14,tz);flat.material.color.setHex(s.fare?0xffd342:0x91e773);circ.material.color.setHex(s.fare?0xffe379:0xcdff9a);
 rider.position.set(tx+2.4,.12,tz);rider.visible=!s.fare;
 let targetYaw=menu?-.52:s.yaw;yaw+=Math.atan2(Math.sin(targetYaw-yaw),Math.cos(targetYaw-yaw))*(setup?1-Math.exp(-dt*6):1);
 let back=menu?9.3:7.55+Math.abs(s.v)*.058, height=menu?3.5:3.9+Math.abs(s.v)*.019;
 cam.position.set(s.x-Math.sin(yaw)*back,height,s.z+Math.cos(yaw)*back);cam.lookAt(s.x+Math.sin(yaw)*7+(menu?-2.5:0),1.42,s.z-Math.cos(yaw)*7);
 // Retract the chase arm when a building blocks the line of sight.
 let dx=cam.position.x-s.x,dz=cam.position.z-s.z;
 for(let f=.12;f<1.01;f+=.09){let xx=s.x+dx*f,zz=s.z+dz*f;if(blocks.some(b=>Math.abs(xx-b.x)<b.w/2+.22&&Math.abs(zz-b.z)<b.d/2+.22)){cam.position.x=s.x+dx*Math.max(.08,f-.1);cam.position.z=s.z+dz*Math.max(.08,f-.1);cam.position.y+=1.5;cam.lookAt(s.x+Math.sin(yaw)*7,1.25,s.z-Math.cos(yaw)*7);break}}
 cam.fov=menu?54:62+Math.abs(s.v)*.22;cam.updateProjectionMatrix();setup=true;
 renderer.render(scene,cam);marker.set(tx,4+Math.sin(s.t*2)*.14,tz).project(cam);
 return {x:(marker.x*.5+.5)*w,y:(.5-marker.y*.5)*h,visible:marker.z<1&&marker.z>0,idx};
 }};
}
