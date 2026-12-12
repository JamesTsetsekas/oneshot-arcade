export const TAU = Math.PI*2, clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(x,a))
export type Point = {x:number,z:number}
export type Vec = Point & {y:number}
export const dist=(a:Point,b:Point)=>Math.hypot(b.x-a.x,b.z-a.z)
export function rng(seed:number){return ()=>{seed=Math.imul(1664525,seed)+1013904223|0;return (seed>>>0)/4294967296}}
export const pois=[
  {name:'Aerie Market',x:0,z:0,color:'#e56642'},
  {name:'Wind Abbey',x:4,z:109,color:'#328aa0'},
  {name:'Sunken Array',x:98,z:49,color:'#308b90'},
  {name:'Breaker Docks',x:78,z:-88,color:'#437793'},
  {name:'Kilnworks',x:-77,z:-77,color:'#c95834'},
  {name:'Orchard Steps',x:-104,z:44,color:'#d89836'}
]
const sin=Math.sin,cos=Math.cos
export function edge(x:number,z:number){
 const a=Math.atan2(x,z)
 return 162+12*sin(5*a)+5*cos(9*a)-Math.hypot(x,z)
}
export function ground(x:number,z:number){
 const d=x*x+z*z
 const hills= 6+3.2*sin(x*.061+z*.034)+3*cos(z*.069)+1.4*sin(x*.12)*sin(z*.115)
 const abbey=14*Math.exp(-((x-4)**2+(z-109)**2)/1900)
 return Math.max(-4,Math.min(6+clamp((d-500)/2600,0,1)*(hills+abbey-6), edge(x,z)*.46))
}
export function path(x:number,z:number){
 let v=1e4
 for(const p of pois){
  const t=clamp((x*p.x+z*p.z)/(p.x*p.x+p.z*p.z||1),0,1)
  const a=x-t*p.x,b=z-t*p.z
  v=Math.min(v,a*a+b*b)
 }
 return Math.min(Math.sqrt(v),Math.abs(x)+Math.max(0,Math.abs(z)-34))
}
export type Prop=Vec & {kind:string,w:number,d:number,h:number,i:number}
export const props:Prop[]=[], blocks:Prop[]=[], sockets:Point[]=[], caches:Point[]=[], vents:Point[]=[]
function add(kind:string,x:number,z:number,w:number,d:number,h:number,i:number){
 const a={kind,x,z,w,d,h,y:ground(x,z),i}
 props.push(a)
 if(kind!=='vent')blocks.push(a)
}
const rand=rng(9032)
for(const [i,p] of pois.entries()){
 const x=p.x,z=p.z
 for(const [j,[dx,dz]] of [[-12,1],[12,8],[11,-10],[-9,18]].entries()){
  add('house',x+dx,z+dz,8,7,5+(j+i)%3*1.35,i)
  sockets.push({x:x+dx,z:z+dz-5})
 }
 add('mill',x-19,z+10,5,5,i?14:18,i)
 for(const [dx,dz] of [[-6,-9],[6,1],[4,16],[-5,10],[12,-17],[-16,-12],[2,-23]]){
  add('box',x+dx,z+dz,1.7,1.6,1.36,i)
  sockets.push({x:x+dx+1.8,z:z+dz})
 }
 for(const [dx,dz] of [[-3,-13],[5,6],[-15,7],[14,16]])caches.push({x:x+dx,z:z+dz})
 vents.push({x:x+19,z:z-2})
 add('vent',x+19,z-2,4,4,0,i)
}
for(const [x,z] of [[0,-96],[13,-54],[-43,0],[55,-18],[0,60],[-57,93],[39,106],[-38,-114]]){
 add('box',x-2.8,z,1.7,1.6,1.36,0)
 add('box',x-2.8,z+1.75,1.7,1.6,1.36,0)
 caches.push({x:x+.7,z:z+1.5})
 sockets.push({x:x-1.1,z:z-.3})
}
export const inside=(x:number,z:number,b:Prop,r=0)=>Math.abs(b.x-x)<b.w/2+r&&Math.abs(b.z-z)<b.d/2+r
for(let i=0;i<620;i++){
 const x=rand()*340-170,z=rand()*340-170
 if(ground(x,z)<1||path(x,z)<4||pois.some(p=>dist({x,z},p)<22)||props.some(p=>inside(x,z,p,2.4))||caches.some(p=>dist({x,z},p)<3))continue
 const s=.65+rand()*.85, k=rand()
 if(k<.36)add('stone',x,z,3*s,2.6*s,2.3*s,i)
 else add(k>.69?'pine':'tree',x,z,.85*s,.85*s,7.8*s,i)
 if(i%6===0)sockets.push({x:x+2.6,z})
}
for(const [x,z] of [[-6,-17],[9,-17],[-19,-7],[18,16],[6,25],[-4,25],[-14,26],[20,-15]]) add('tree',x,z,.9,.9,8,2)
export function floor(x:number,z:number,y:number){
 let g=ground(x,z)
 for(const b of blocks)if(b.h+b.y<=y+.25&&inside(x,z,b,.22))g=Math.max(g,b.h+b.y)
 return Math.max(g,-.65)
}
export function resolve(a:Vec,r=.4){
 for(const b of blocks){
  if(a.y>=b.y+b.h-.05||!inside(a.x,a.z,b,r))continue
  const dx=a.x-b.x,dz=a.z-b.z,ox=b.w/2+r-Math.abs(dx),oz=b.d/2+r-Math.abs(dz)
  if(ox<oz)a.x+=Math.sign(dx||1)*ox
  else a.z+=Math.sign(dz||1)*oz
 }
 a.x=clamp(a.x,-177,177);a.z=clamp(a.z,-177,177)
}
// Segment fraction of first intersection with cover or the terrain.
export function trace(a:Vec,b:Vec,pad=0){
 const x=b.x-a.x||1e-7,y=b.y-a.y||1e-7,z=b.z-a.z||1e-7
 let f=1
 for(const c of blocks){
  const dx=c.x-a.x,dz=c.z-a.z,w=c.w/2+pad,d=c.d/2+pad
  if(Math.abs(dx)>Math.abs(x)+w||Math.abs(dz)>Math.abs(z)+d)continue
  const p=(dx-w)/x,q=(dx+w)/x,r=(dz-d)/z,s=(dz+d)/z,u=(c.y-3-a.y)/y,v=(c.y+c.h+pad-a.y)/y
  const t=Math.max(0,Math.min(p,q),Math.min(r,s),Math.min(u,v))
  if(t<f&&t<Math.min(Math.max(p,q),Math.max(r,s),Math.max(u,v)))f=t
 }
 const step=1.4/Math.hypot(x,y,z)
 for(let t=step;t<f;t+=step)if(a.y+y*t<ground(a.x+x*t,a.z+z*t)+pad)return t
 return f
}
