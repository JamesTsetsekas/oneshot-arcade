import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import {Geo,blend,tint,type C,type P,type Mesh} from './mesh'
import {pois,props,rng,ground,path,clamp,TAU,dist,inside} from './world'
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
const cream='#fff0c7',gold='#ffb735',dark='#334469',red='#ff5330',wood='#ac603a',teal='#10888c'
export function terrainColor(x:number,z:number):C{
 const h=ground(x,z),road=path(x,z),s=Math.sin
 const noise=.44*s(x*.38+z*.11)+.31*s(z*.57+x*.23)+.25*s(x*1.3-z*.69)
 if(h<1.85+noise*.46)return h<.1?'#64dac9':'#ffdb91'
 if(road<2.1+noise*.75)return blend('#e1a85d','#ffdb88',.52+noise*.45)
 const p=clamp(.45+.28*s(x*.2+z*.15)+.2*s(z*.28)+.25*noise,0,1)
 return blend('#39ac6c','#bade48',p)
}
// Project the static kit into one light mask, then sample it only on terrain and grass.
function bakeSun(mat:ShaderMaterial){
 const c=document.createElement('canvas');c.width=c.height=2048
 const ctx=c.getContext('2d')!
 ctx.scale(2048/384,2048/384);ctx.translate(192,192)
 ctx.fillStyle='rgba(12,37,70,.79)'
 for(const {x,z,w,d,h,kind} of props){
  const u=w/2,v=d/2,dx=h*.61,dz=h*.39
  if(kind==='vent')continue
  ctx.beginPath()
  if(kind==='tree'||kind==='pine'){
   const r=kind==='tree'?3.25*w:2.1*w
   ctx.moveTo(x-.42,z+.33);ctx.lineTo(x+dx,z+dz+.3);ctx.lineTo(x+dx+.44,z+dz-.3);ctx.lineTo(x+.35,z-.35)
   ctx.fill()
   for(let i=0;i<5;i++){
    const a=i*TAU/5;ctx.beginPath()
    ctx.ellipse(x+dx*.65+Math.sin(a)*r*.42,z+dz*.65+Math.cos(a)*r*.39,r*.74,r*.62,.58,0,TAU);ctx.fill()
   }
  }else if(kind==='stone'||kind==='mill'){
   ctx.ellipse(x+dx*.43,z+dz*.43,u*1.2+dx*.52,v*1.1,.55,0,TAU);ctx.fill()
  }else{
   ctx.moveTo(x-u,z-v);ctx.lineTo(x+u,z-v);ctx.lineTo(x+u+dx,z-v+dz);ctx.lineTo(x+u+dx,z+v+dz);ctx.lineTo(x-u+dx,z+v+dz);ctx.lineTo(x-u,z+v);ctx.fill()
  }
 }
 const data=ctx.getImageData(0,0,2048,2048).data
 const texture=RawTexture.CreateRGBATexture(new Uint8Array(data.buffer),2048,2048,mat.getScene(),true,false)
 mat.setTexture('sunMask',texture)
}
export function island(solid:ShaderMaterial,alpha:ShaderMaterial,land:ShaderMaterial){
 bakeSun(land)
 const rand=rng(3483)
 for(let X=-192;X<192;X+=64)for(let Z=-192;Z<192;Z+=64){
  const g=new Geo(),shadow=new Geo(),flora=new Geo(),terrain=new Geo()
  const grid=(i:number,j:number):P=>{const x=i+.35*Math.sin(i*17.3+j*51),z=j+.35*Math.cos(i*31+j*27.2);return [x,ground(x,z),z]}
  for(let x=X;x<X+64;x+=2)for(let z=Z;z<Z+64;z+=2){
   const a=grid(x,z),b=grid(x+2,z),c=grid(x,z+2),d=grid(x+2,z+2)
   if(Math.max(a[1],b[1],c[1],d[1])<-.1)continue
   for(const pts of [[a,b,c],[b,c,d]]){
    const u=pts.reduce((t,p)=>t+p[0],0)/3,v=pts.reduce((t,p)=>t+p[2],0)/3
    const f=clamp(.99+(d[1]-a[1])*.085,.72,1.11)
    terrain.face(pts,terrainColor(u,v),f+rand()*.045)
   }
  }
  for(let i=0;i<3700;i++){
   const x=X+64*rand(),z=Z+64*rand(),y=ground(x,z)
   if(y<1.6)continue
   const road=path(x,z)
   if(road<2.5){
    if(rand()<.19)g.tube(x,y+.028,z,.055+rand()*.12,.06,.055,rand()<.5?'#ffe8a4':'#cf874a',5,.7)
    continue
   }
   const r=rand(),h=.14+rand()*.26
   if(r<.018&&!(Math.abs(x)<5&&z< -15&&z> -23)){flora.blob(x,y+.36,z,2.1,1.5,1.7,'#268a5c',5);flora.blob(x+.7,y+.31,z,1.2,1,.95,'#6cbc49',5);continue}
   const c=r<.38?'#b9e843':r>.78?'#30884c':'#76bf38'
   for(let j=-1;j<2;j++)flora.face([[x-.07,y-.08,z+j*.073],[x+.07,y-.08,z+j*.073],[x+j*.2+.09,y+h*(1-Math.abs(j)*.28),z+.08]],c,1+j*.1)
   if(r<.081)flora.tube(x+.09,y+h,z,.045,.11,.115,r<.042?'#ff7237':r<.06?'#ffda21':'#fffbd9',5)
  }
  for(const b of props){
   if(b.x<X||b.z<Z||b.x>=X+64||b.z>=Z+64)continue
   const {x,y,z,h,w,d,i}=b
   if(b.kind==='tree'||b.kind==='pine'){
    shadow.shadow(x+1.1,z+.65,3.4*w,2.4*w,undefined,.27)
    g.tube(x,y+h*.29-.6,z,w*.61,w*.32,h*.58+1.5,'#79463a',7)
    if(b.kind==='pine'){
     for(let j=0;j<3;j++)g.tube(x,y+h*(.43+.18*j),z,w*(2.45-j*.47),.03,h*.45,['#12675b','#13826b','#2da66c'][j],8)
    }else{
     const warm=i%7===0
     for(let j=0;j<5;j++){
      const a=j*2.4,u=j===4?0:Math.cos(a)*w*1.73,v=j===4?0:Math.sin(a)*w*1.73
      if(j!==4)g.bar([x,y+.27*h,z],[x+u,y+.62*h,z+v],.21*w,'#804936',.13*w)
      g.blob(x+u,y+h*(.6+.06*j),z+v,w*4.4,w*3.57,w*4,warm?['#dc6820','#ed8425','#ffb629','#ffb432','#ffda52'][j]:['#0c785a','#11895a','#38ab50','#5ab837','#8dcf40'][j],7)
     }
    }
   }else if(b.kind==='stone'){
    shadow.shadow(x+.3,z+.3,w*.77,d*.78)
    g.blob(x,y+h*.38,z,w*1.35,h*1.23,d*1.36,i%2?'#8695aa':'#b2b1ab',6)
    g.blob(x-.4*w,y+.28,z+.38*d,w*.6,h*.51,d*.7,'#b4c2bb',5)
   }else if(b.kind==='box'){
    shadow.shadow(x+.26,z+.21,1.48,1.26)
    g.box(x,y+.59,z,1.62,1.47,1.53,'#b8733b')
    for(const s of [-1,1]){
     for(const t of [-1,1])g.box(x+s*.7,y+.65,z+t*.7,.21,1.42,.2,wood)
     g.box(x,y+.65+s*.61,z,1.72,.18,1.62,'#e9a255')
     g.group(x,y+.64,z+s*.793,()=>g.box(0,0,0,1.6,.155,.065,'#efb566'),.66*s)
    }
    g.box(x,y+.68,z,.3,1.39,1.61,dark)
   }else if(b.kind==='house'){
    const roof=pois[i].color
    shadow.shadow(x+1.5,z+1.1,7,5.7,undefined,.35)
    g.box(x,y+h/2-1.5,z,w,h+3,d,cream)
    g.box(x,y+.13,z,w+.12,1.45,d+.12,'#c28254')
    for(let j=0;j<3;j++)g.box(x,y+h-.12+j*.24,z,w+.95-j*.33,.26,d+.95-j*.33,[dark,roof,roof][j])
    for(const s of [-1,1]){
     for(const t of [-1,1]){
      g.box(x+s*3.9,y+h*.5,z+t*3.4,.35,h,.35,wood)
      for(let k=0;k<(h>6?2:1);k++){
       const v=y+1.98+k*2.7
       g.box(x+s*2.42,v,z+t*3.52,1.44,1.76,.15,teal)
       g.box(x+s*2.42,v,z+t*3.61,1.14,1.48,.07,dark)
       g.box(x+s*2.42,v,z+t*3.68,.095,1.55,.09,cream)
       g.box(x+s*2.42,v-.84,z+t*3.66,1.66,.14,.33,wood)
       g.box(x+s*4.02,v,z+t*1.9,.15,1.72,1.45,dark)
       g.box(x+s*4.1,v,z+t*1.9,.11,1.72,.11,cream)
      }
     }
     g.box(x,y+1.46,z+s*3.52,1.86,2.92,.16,wood)
     g.box(x,y+1.32,z+s*3.61,1.51,2.64,.08,'#175468')
     g.box(x+.49,y+1.35,z+s*3.69,.15,.4,.1,gold)
     for(let j=-3;j<4;j++){
      const c=j%2?roof:'#ffdf9a'
      g.group(x+j*.96,y+3.21,z+s*4.38,()=>g.box(0,0,0,.962,.12,1.91,c),0,s*.25)
      g.box(x+j*.96,y+2.85,z+s*5.27,.97,.36,.09,c)
     }
     g.tube(x+s*3.22,y+1.51,z+s*5.14,.085,.072,3.14,wood,6)
    }
    g.box(x,y+h+.64,z,6.7,.17,5.64,roof)
    // Distinct roof silhouettes keep the drop destinations legible from the air.
    const Y=y+h+.72
    if(i===1){
     g.tube(x,Y+1.45,z,3.32,1.65,3,'#e3d5bb',8)
     g.tube(x,Y+4.15,z,2.4,.36,3.4,teal,8)
     g.tube(x,Y+6.4,z,.34,.05,1.62,gold,7)
     for(const s of [-1,1])g.box(x+s*1.6,Y+1.7,z-1.58,.49,2.4,.27,dark)
    }else if(i===2){
     g.tube(x,Y+1.2,z,1.1,.4,2.4,dark)
     g.group(x,Y+2.2,z,()=>{
      g.tube(0,.56,0,.66,3.84,1.22,'#a4dbe3',16)
      g.tube(0,1.18,0,3.84,3.77,.14,cream,16)
      g.ring(0,1.26,0,3.7,.24,teal,16)
      g.bar([0,1,0],[0,3,0],.11,dark);g.blob(0,3,0,.56,.56,.56,red)
     },.38,-.73)
    }else if(i===3){
     g.bar([0+x,Y,z],[x,Y+6,z],.14,wood)
     g.face([[x,Y+5.86,z],[x,Y+.44,z],[x+3.56,Y+1.24,z+.9]],cream)
     g.face([[x-.21,Y+4.7,z],[x-3,Y+1,z-.73],[x-.21,Y+.57,z]],gold)
    }else if(i===4){
     for(const s of [-1,1]){
      const H=s===1?7:4,X=x+s*1.74
      g.tube(X,Y+H/2,z,1.12,.72,H,'#7e3f35',8)
      for(let v=0;v<3;v++)g.tube(X,Y+H-.34-v*.86,z,.94,.91,.41,v?cream:dark,8)
      g.tube(X,Y+H+.04,z,.68,.64,.09,'#ff7e23',8)
     }
    }else if(i===5){
     for(const s of [-1,1])g.group(x+s*1.88,Y+.98,z,()=>g.box(0,0,0,4.55,.28,7.98,roof),-s*.45)
     for(let k=-2;k<=2;k++)g.tube(x+k*1.37,Y+.53,z-2,.55,.52,1.15,'#d5a84c',8)
    }
    g.tube(x+2.8,y+h+1.15,z+2,.55,.53,1.5,cream,8)
    g.tube(x+2.8,y+h+1.92,z+2,.69,.69,.22,roof,8)
    g.bar([x-2.6,y+h,z],[x-2.6,y+h+3.3,z],.063,wood)
    g.face([[x-2.6,y+h+3.3,z],[x-.25,y+h+2.92,z+.18],[x-2.6,y+h+2.13,z]],red)
   }else if(b.kind==='mill'){
    shadow.shadow(x,z,4.6,4.5)
    g.tube(x,y+h*.5-1.5,z,3.54,1.85,h+3,cream,12)
    for(const j of [.12,.63,.82,.97])g.tube(x,y+h*j,z,3.62-j*1.5,3.62-j*1.5,.52,j>.8?dark:teal,12)
    g.tube(x,y+h+1.25,z,2.88,.37,2.8,'#e9502b',12)
    g.tube(x,y+h+2.96,z,.17,.1,1.4,gold)
    for(let j=0;j<10;j++){
     const a=j*TAU/10
     g.group(x+Math.sin(a)*2.24,y+h*.72,z+Math.cos(a)*2.24,()=>g.box(0,0,0,.58,1.77,.28,dark),0,0,a)
    }
   }else{
    g.tube(x,y+.12,z,2.24,2,.34,dark,16)
    g.ring(x,y+.34,z,1.86,.22,'#4cffff')
    for(let i=0;i<5;i++)shadow.ring(x,y+.47+i*.68,z,1.48-i*.09,.072,'#bcffff',24,.56)
   }
  }
  if(terrain.ind.length)terrain.build(land).freezeWorldMatrix()
  if(g.ind.length)g.build(solid).freezeWorldMatrix()
  if(shadow.ind.length)shadow.build(alpha).freezeWorldMatrix()
  if(flora.ind.length){const m=flora.build(land);m.freezeWorldMatrix();m.metadata='grass'}
 }
 const kit=new Geo(),wheels:Mesh[]=[]
 for(const p of pois){
  for(const s of [-1,1]){
   const a=p.x-8,b=p.x+8,c=p.z+(s===1?7:-5)
   const pt=(j:number):P=>[a+(b-a)*j/16,7.2+ground(p.x,p.z)-Math.sin(Math.PI*j/16)*1.9,c+.2*j]
   for(let j=0;j<16;j++){
    const u=pt(j),v=pt(j+1)
    kit.bar(u,v,.027,wood,.027,4)
    kit.face([u,v,[u[0]+.62,u[1]-.86,u[2]+.16]],[red,gold,teal,cream][j%4])
   }
  }
  const g=new Geo()
  for(let j=0;j<5;j++)g.group(0,0,0,()=>{
   g.bar([0,0,0],[0,8.6,0],.14,wood,.073)
   g.face([[.06,1.3,0],[1.77,5.7,.4],[1.33,8.38,.52],[.06,8.6,0]],'#fff4cb')
   g.face([[.06,7.18,-.04],[1.6,6.89,.4],[1.33,8.38,.51],[.06,8.6,-.04]],red)
   g.face([[.06,6.39,-.04],[1.69,6.06,.4],[1.61,6.61,.4],[.06,6.86,-.04]],gold)
  },j*TAU/5)
  g.bar([0,0,-1.04],[0,0,3],.93,dark)
  g.bar([0,0,-1.47],[0,0,-.98],.59,gold,.9)
  const m=g.build(solid);m.position.set(p.x-19,ground(p.x-19,p.z+10)+(p===pois[0]?16:12),p.z+6.7);wheels.push(m)
 }
 kit.build(solid)
 return wheels
}
export function sky(solid:ShaderMaterial,skyMat:ShaderMaterial,water:ShaderMaterial){
 const rand=rng(423)
 const g=new Geo(),o=new Geo(),s=new Geo()
 o.face([[-700,0,-700],[700,0,-700],[700,0,700],[-700,0,700]],cream);o.build(water)
 s.box(0,0,0,1180,1180,1180,cream);const dome=s.build(skyMat);dome.alphaIndex=-1000
 for(let j=0;j<65;j++){
  const a=j*TAU/65,x=Math.sin(a)*(215+rand()*80),z=Math.cos(a)*(225+rand()*70),y=43+rand()*85,w=13+rand()*21
  for(let i=-2;i<=2;i++)g.blob(x+i*w*.72,y-rand()*6,z+i*w*.18,w*1.94,w*(1.25-Math.abs(i)*.39),w*1.55,'#ffffff',7)
  if(j%3===0){
   const h=rand()*57+14
   g.tube(x,h-26,z,2,w*.87,52,'#7187ab',7)
   g.tube(x,h,z,w*.87,w*.76,5,'#5acc88',7)
   for(let i=-2;i<=2;i++)g.tube(x+i*3,h+6,z,3,0,8+rand()*12,'#177c72',6)
  }
 }
 // Long, forked seams of light hang above the Highwake.
 for(let j=0;j<6;j++){
  const a=j*TAU/6
  g.group(0,0,0,()=>{
   let prev:P=[-85,126,165]
   for(let i=1;i<=13;i++){
    const q:P=[-85+15*i,126-i*5+rand()*16,165+rand()*12]
    g.face([prev,q,[q[0]-1,q[1]-1.45,q[2]]],'#aeffff')
    if(i%3===2)g.face([[q[0]-2,q[1]+1,q[2]],q,[q[0]+7,q[1]+17,q[2]]],'#83ffff')
    prev=q
   }
  },0,0,a)
 }
 g.build(solid,'clouds')
 return dome
}
