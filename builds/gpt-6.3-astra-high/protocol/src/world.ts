import * as T from "three"
import {walls,sites} from "./map"
import {Batch,V,paint,label,seeded,glow} from "./mesh"
const ink="#253341",slate="#45586a",white="#e3e6de",seam="#85969f",glass="#25546a",sun="#ff672b",gold="#ffc34c",aqua="#42f5e5"
export function world(scene:T.Scene){
 const rand=seeded(6109)
 scene.background=new T.Color(0x9cd7ef)
 scene.fog=new T.FogExp2(0xbedceb,.012)
 const hemi=new T.HemisphereLight(0xd7edff,0xc2b4ac,1.86)
 const light=new T.DirectionalLight(0xffefd5,2.08)
 light.position.set(-27,43,17);light.castShadow=true
 Object.assign(light.shadow.camera,{left:-37,right:37,top:37,bottom:-37,near:.5,far:112})
 light.shadow.mapSize.set(2048,2048);light.shadow.bias=-.00024;light.shadow.normalBias=.022
 scene.add(hemi,light)
 const sky=new T.Mesh(new T.SphereGeometry(140,48,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
 vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 v;
 float hash(vec2 p){return fract(sin(dot(p,vec2(23.23,52.45)))*851.6);}
 float noise(vec2 p){vec2 u=fract(p),q=floor(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(q),hash(q+vec2(1,0)),u.x),mix(hash(q+vec2(0,1)),hash(q+1.),u.x),u.y);}
 void main(){vec3 r=normalize(v);vec2 p=r.xz/(max(.015,r.y)+.07)*vec2(1.7,4.);
 float cloud=noise(p)*.55+noise(2.7*p)*.27+noise(7.*p)*.13+noise(18.*p)*.05;
 vec3 col=mix(vec3(.86,.96,1.),vec3(.15,.59,.87),smoothstep(-.08,.62,r.y));
 gl_FragColor=vec4(mix(col,vec3(1.),smoothstep(.51,.78,cloud)*.84),1.);}`}))
 scene.add(sky)
 const b=new Batch(),lit=new Batch(),far=new Batch()
 // Enclosing skyline and a distant ridge.
 for(let i=0;i<90;i++){
  const a=i*2.4,d=46+rand()*34,x=Math.cos(a)*d,z=Math.sin(a)*d,h=6+rand()**2*24,w=3+rand()*6
  far.gem("#749aa9",x*1.35,0,z*1.35,20,12+rand()*21,18)
  far.box(rand()>.45?"#e1eff0":"#9bbac6",x,h/2,z,w,h,w)
  far.box("#68899a",x,h-.8,z,w+.1,1.2,w+.1)
  far.box("#e8eef0",x,h,z,w+.5,.5,w+.5)
  far.box("#5a7a8e",x,h/2,z,w*.34,h+.3,w+.15)
  if(i%2)far.tube(slate,x,h+2,z,.08,5)
 }
 far.build(scene,undefined,false)
 const floor=paint(3072,3072,c=>{
  c.scale(48,48);c.translate(32,32)
  c.fillStyle="#adb6bd";c.fillRect(-32,-32,64,64)
  const rect=(x:number,z:number,w:number,h:number,col:string)=>{c.fillStyle=col;c.fillRect(x,z,w,h)}
  for(let x=-32;x<32;x+=4)for(let z=-32;z<32;z+=4){
   rect(x,z,3.98,3.98,["#c4c9c9","#c9cece","#c0c7ca","#cbd0d1"][Math.floor(rand()*4)])
   rect(x,z,3.98,.014,"#eef4f4")
   for(let i=0;i<4;i++)rect(x+.1+(i%2)*3.73,z+.1+Math.floor(i/2)*3.73,.04,.04,"#909ca2")
  }
  for(const k of [-1,1]){
   const x=16*k
   rect(x-2.5,-1,5,27,"#495869")
   for(let j=0;j<27;j++){rect(x-2.5,j,5,.018,"#23384b");rect(x-1.9,j,.05,.65,"#c2d0da")}
   for(const i of [-1,1]){
    rect(x+2.34*i,-1,.095,27,gold)
    rect(x+2.16*i,-1,.03,27,white)
    rect(x+2.8*i,0,.35,25,slate)
    for(let j=0;j<150;j++)rect(x+2.8*i+.02,j*.17,.31,.07,ink)
   }
   for(const j of [2,9,15,21]){
    c.fillStyle="#eff3ee";c.font="bold 1.25px Arial";c.textAlign="center";c.fillText(k<0?"A":"B",x,j)
    c.strokeStyle=gold;c.lineWidth=.13
    for(let i=0;i<2;i++){c.beginPath();c.moveTo(x-.65,j-1-i*.4);c.lineTo(x,j-1.3-i*.4);c.lineTo(x+.65,j-1-i*.4);c.stroke()}
   }
   for(const j of [-18,12])rect(k<0?-11:0,j,11,.1,"#f9fafa")
  }
  for(const s of sites){
   c.beginPath();c.arc(s.x,s.z,4.4,0,Math.PI*2);c.fillStyle="#374859";c.fill()
   c.strokeStyle=s.name==="A"?"#ff7435":"#47ffee";c.lineWidth=.19;c.stroke()
   c.setLineDash([.18,.22]);c.beginPath();c.arc(s.x,s.z,4,0,Math.PI*2);c.lineWidth=.28;c.stroke();c.setLineDash([])
   c.fillStyle=white;c.font="bold 4px Arial";c.textAlign="center";c.fillText(s.name,s.x,s.z+1.4)
  }
  for(const w of walls){
   const x=w.x-w.w/2,z=w.z-w.d/2
   for(let j=1;j<=15;j++){const a=j*j*.004;rect(x-a,z-a,w.w+2*a,w.d+2*a,"rgba(22,34,47,.048)")}
  }
  const raw=c.getImageData(0,0,3072,3072),data=raw.data
  for(let i=0;i<data.length;i+=4){const v=(rand()-.5)*12;data[i]+=v;data[i+1]+=v;data[i+2]+=v}
  c.putImageData(raw,0,0)
 })
 const ground=new T.Mesh(new T.PlaneGeometry(64,64),new T.MeshLambertMaterial({map:floor}))
 ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground)
 function plants(x:number,y:number,z:number,w:number,d:number,amount:number){
  for(let i=0;i<amount;i++){
   const X=x+(rand()-.5)*w,Z=z+(rand()-.5)*d,H=.22+rand()*.74
   b.gem(["#197354","#59a543","#96c649","#29834e","#3f9742"][i%5],X,y+H*.27,Z,.13+rand()*.19,H,.18,rand()*1.4,rand()*6,rand()-.5)
  }
 }
 function cable(x:number,z:number,X:number,Z:number,y:number,drop:number,c:string,r:number){
  let a=new V(x,y,z)
  for(let j=1;j<=20;j++){
   const t=j/20,v=new V(x+(X-x)*t,y-drop*t*(1-t)*4,z+(Z-z)*t)
   b.bar(c,a,v,r);a=v
  }
 }
 for(const o of walls){
  const {x,z,w,d,h,kind}=o
  const front=z+d/2,top=kind==="A"||kind==="B",accent=kind==="B"?"#008e94":sun
  if(kind==="crate"){
   b.box(ink,x,h*.5,z,w,h,d,0,0,0,.09)
   b.box("#6a7d89",x,h*.52,z,w+.035,h*.78,d+.035,0,0,0,.08)
   for(const k of [-1,1]){
    const Z=z+k*(d/2+.035),X=x+k*(w/2+.035)
    b.box("#344758",x,h*.53,Z,w*.76,h*.56,.04)
    b.box("#344758",X,h*.53,z,.04,h*.56,d*.76)
    for(let i=0;i<6;i++){
     b.box(slate,x,h*(.32+.08*i),Z+k*.03,w*.7,.055,.03)
     b.box(slate,X+k*.03,h*(.32+.08*i),z,.03,.055,d*.7)
    }
    for(const i of [-1,1]){
     b.box(ink,x+w*.39*i,h*.5,Z,w*.063,h*.95,.12)
     b.box(ink,X,h*.5,z+d*.39*i,.12,h*.95,d*.065)
     for(const Y of [.16,h-.16])b.box(gold,x+w*.39*i,Y,Z+k*.065,w*.066,.12,.04)
     b.bar("#98a7aa",new V(x+i*w*.35,h*.24,Z+k*.09),new V(x-i*w*.35,h*.82,Z+k*.09),.09)
    }
    b.box("#ecf0e9",x,h*.52,Z+k*.15,.46,.25,.02)
    b.box(sun,X+k*.07,h*.6,z,.04,.13,d*.66)
   }
   continue
  }
  b.box(white,x,h/2,z,w,h,d)
  b.box("#536476",x,.42,z,w+.09,.84,d+.09)
  b.box(ink,x,.17,z,w+.18,.34,d+.18)
  b.box(slate,x,h-.16,z,w+.25,.32,d+.25)
  b.box(white,x,h+.1,z,w+.38,.22,d+.38)
  for(const k of [-1,1]){
   const X=x+k*(w/2+.02),Z=z+k*(d/2+.02)
   for(let i=0;i<w;i+=3)b.box(seam,x-w/2+i, h/2,Z,.025,h,.02)
   for(let i=0;i<d;i+=3)b.box(seam,X,h/2,z-d/2+i,.02,h,.025)
   for(let i=1.1;i<h-.5;i+=2){
    b.box(seam,x,i,Z,w,.021,.015);b.box(seam,X,i,z,.015,.021,d)
   }
   if(d>4){
    b.box(glass,X+k*.025,h-1.16,z,.09,1.35,d-.48)
    for(let i=-d/2+.27;i<d/2;i+=1.45)b.box(ink,X+k*.085,h-1.16,z+i,.12,1.38,.066)
    b.box(slate,X+k*.125,h-1.87,z,.32,.16,d-.45)
   }
   if(w>3){
    b.box(glass,x,h-1.15,Z+k*.03,w-.36,1.22,.1)
    for(let i=-w/2+.23;i<w/2;i+=1.4)b.box(ink,x+i,h-1.15,Z+k*.09,.08,1.25,.1)
    b.box(slate,x,h-1.8,Z+k*.12,w-.32,.14,.32)
   }
   for(const j of [-1,1]){
    b.box("#a9b3b6",X,h/2,z+j*(d/2-.16),.22,h,.32)
    b.box(ink,X,1.2,z+j*(d/2-.16),.26,2.4,.34)
    b.box(gold,X,2,z+j*(d/2-.16),.27,.14,.35)
   }
  }
  if(top){
   for(const k of [-1,1]){
    const Z=z+k*(d/2+.22)
    b.box(accent,x-1.1,4.32,Z,4.05,6.83,.18)
    label(scene,kind,x-1.1,4.75,Z+.11*k,3.6,4.9,k<0?Math.PI:0)
    label(scene,"VAULT    /   0"+(kind==="A"?1:2),x-1.1,2,Z+.115*k,3.25,.54,k<0?Math.PI:0)
    b.box(ink,x+2,3.15,Z,1.7,5,.21)
    for(let i=0;i<15;i++)b.box(slate,x+2,1.1+.29*i,Z+.15*k,1.5,.11,.1)
    lit.box("#fd588d",x+1.37,3.1,Z+.23*k,.055,4.66,.055)
    b.box(ink,x,7.75,Z,6.9,.18,.85)
    lit.box("#fffae6",x,7.63,Z+k*.4,6.4,.07,.07)
   }
   // Rooftop vault assembly.
   b.tube(ink,x,h+2.4,z,1.75,4.9)
   for(let j=0;j<13;j++)lit.tube(kind==="A"?"#fc579c":aqua,x,h+.7+j*.27,z,1.78,.115)
   for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    b.box(white,x+Math.sin(a)*1.85,h+2.25,z+Math.cos(a)*1.85,.73,4.6,.52,0,a)
   }
   b.tube(slate,x,h+4.62,z,2.32,.38);b.tube(white,x,h+5.1,z,2.15,.67)
   b.tube(ink,x,h+5.58,z,1.46,.38);b.tube(seam,x,h+6.6,z,.12,2.2)
   lit.tube("#ff4551",x,h+7.8,z,.14,.24)
   const mast=x<0?-26:26
   b.tube(ink,mast,6.6,14,.16,3.9)
   b.tube(gold,mast,8.5,14,.21,.35)
   b.box(ink,x-2.72,h-.42,front+.52,.4,.92,.41)
   b.box(gold,x-2.72,h-.42,front+.74,.38,.083,.07)
   cable(x-2.72,front+.69,mast,14,h-.21,1.92,ink,.055)
   cable(x-2.72,front+.69,mast,14,h-.65,2.04,ink,.04)
  }else if(kind==="relay"||kind==="green"){
   b.box(ink,x,2,front+.09,w*.8,2.8,.19)
   label(scene,kind==="relay"?"◀   A":"B   ▶",x,2.19,front+.21,w*.73,1.65,0,gold)
   if(kind==="relay"){
    for(const k of [-1,1]){
     const X=x+k*(w/2+.22)
     b.box("#283849",X,2.42,z,.23,3.28,d-.6)
     for(let j=0;j<3;j++){
      b.box("#91305f",X+k*.17,2.74+j*.25,z,.23,.2,d-.3)
      lit.box("#ff66a4",X+k*.3,2.77+j*.25,z,.03,.065,d-.3)
     }
     for(let j=1;j<d;j+=2.5)b.box(ink,X+k*.17,2.44,z-d/2+j,.42,3.34,.18)
     if(d>5)label(scene,"APERTURE    /    07",X+k*.42,1.85,z,5.4,.72,k*Math.PI/2)
    }
   }
   plants(x,h+.25,z,w,d,Math.ceil(w*d*3))
   for(const k of [-1,1])for(let i=0;i<d*2;i++){
    const zz=z+(rand()-.5)*d
    for(let j=0;j<rand()*8;j++)b.gem(j%2?"#509b46":"#76ac3e",x+k*(w/2+.22),h-j*.16,zz,.16,.33,.19,rand())
   }
  }
  if(w>=50||d>=50){
   plants(x,h+.17,z,w,d,220)
   for(let i=-24;i<26;i+=6){
    const X=w>50?i:x,Z=w>50?z:i
    b.box("#768995",X,h/2,Z,w>50?.55:w+.45,h+.6,d>50?.55:d+.45)
    b.box(ink,X,1.2,Z,w>50?.62:w+.52,2.4,d>50?.62:d+.52)
    b.box(gold,X,2.4,Z,w>50?.63:w+.54,.32,d>50?.63:d+.54)
   }
  }
 }
 for(const k of [-1,1]){
  const x=k*16
  // Raised service trusses leave the central lanes open.
  for(const z of [1.6,-18.6]){
   b.box(ink,x+k*2,5.12,z,16,.44,1.35)
   b.box("#acbcc2",x+k*2,5.5,z,16,.42,1.41)
   b.box(gold,x+k*2,5.72,z,16,.08,1.44)
   for(let j=0;j<13;j++){
    b.box(slate,k*(10+j*1.3),6.12,z+.6,.075,.94,.075)
    b.box(ink,k*(10+j*1.3),4.92,z,.14,.31,1.56)
   }
   for(const y of [6,6.54])b.box(slate,x+k*2,y,z+.6,16,.07,.07)
   lit.box("#faffff",x,4.87,z,6,.06,.28)
   b.box(ink,x,5.32,z+.82,4.36,.98,.16)
   label(scene,k<0?"A    /    TURBINE":"B    /    HYDRO",x,5.32,z+.91,3.93,.71,0,k<0?"#ffa659":"#5dfddb")
  }
  b.tube(ink,k*9,6.54,14,.145,3.8)
  b.tube(ink,k*24,5.33,8,.12,3.24)
  cable(k*9,14,k*24,8,6.7,1.8,ink,.052)
  cable(k*9,14,k*24,8,6.67,2.2,ink,.037)
  // Greenery and service panels set into the outer walkway.
  for(const z of [-8,1,17]){
   b.box(ink,k*25.9,2.9,z,.4,.44,4.35)
   b.box(gold,k*25.66,3,z,.1,.055,4.15)
   plants(k*25.86,3.15,z,.3,4.14,62)
  }
  const left=k<0
  label(scene,left?"TURBINE   //   01":"GROWTH   //   02",k*25.95,1.87,-8,4.6,.62,-k*Math.PI/2,slate)
  if(!left){
   for(const z of [-13,-7,-1,5,11]){
    b.box(slate,25.85,4.88,z,8,.14,.19)
    b.box(slate,24,5.14,z,.17,.12,6.1)
    b.box(white,21.9,5.16,z,.22,.24,6.1)
    lit.box(aqua,21.9,5.01,z,.16,.05,5.98)
    plants(22,5.35,z,.22,5.9,38)
   }
   for(const h of [1.3,2.4,3.5])lit.box("#9bffe5",25.96,h,-13,.12,.066,8)
  }
  for(let j=0;j<12;j++){
   const X=k*(28+rand()*4),Z=rand()*60-30,H=6+rand()*4
   b.tube("#574f40",X,H*.5,Z,.17,H)
   for(let i=0;i<18;i++)
    b.gem(["#25694e","#51974c","#97bd4e","#387e4a"][i%4],X+rand()*3-1.5,H+rand()*2,Z+rand()*3-1.5,1.5,1.1,1.3,rand())
  }
 }
 b.build(scene);lit.build(scene,glow,false)
}

