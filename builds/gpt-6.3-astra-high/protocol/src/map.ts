export type Point = {x:number,z:number}
export const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
export const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x))
export const sites=[{x:-16,z:-6,name:"A"},{x:16,z:-6,name:"B"}]
export const siteAt=(p:Point)=>sites.findIndex(s=>dist(s,p)<=4.4)
export const callout=(p:Point)=> p.z>17?"Freight Yard":p.z< -17?"Security Atrium":Math.abs(p.x)<8?"Calibration":p.x<0?p.z>1?"Relay Walk":"Turbine Hall":p.z>1?"Glass Walk":"Hydroponics"
export type Wall=Point & {w:number,d:number,h:number,kind:string}
export const walls:Wall[]=[]
function add(x:number,z:number,w:number,d:number,h:number,kind="lab"){ walls.push({x,z,w,d,h,kind}) }
add(0,27,54,2,5);add(0,-27,54,2,6);add(-27,0,2,54,5);add(27,0,2,54,5)
for(const side of [-1,1]){
 const put=(x:number,z:number,w:number,d:number,h:number,k?:string)=>add(x*side,z,w,d,h,k)
 put(8.5,10,5,14,7,side<0?"relay":"green")
 put(8,-8,5,10,5)
 put(18,-13.7,7,4.4,8,side<0?"A":"B")
 put(23,10,6,9,3.8,"green")
 put(13,4.4,3.9,3,2.9,"crate")
 put(22,-2,3,4,2.8,"crate")
 put(18.7,-7,2,2.4,1.95,"crate")
 put(11.8,-18.2,2.5,2.5,2.5,"crate")
 put(18,19.5,3.4,3.4,2.6,"crate")
 put(4,21,3,3,2,"crate")
 put(3.5,-16.3,4,3,3.4)
}
add(0,6,4,4,3.5,"relay");add(0,-3,3.8,5,2.6,"crate")
add(0,-21,6,2,2.6,"green")
export function free(x:number,z:number,r=.35) {
 return Math.abs(x)<=26-r && Math.abs(z)<=26-r && !walls.some(b=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r)
}
// Distance to the first solid along a ray. All gameplay solids extend from grade.
export function trace(o:Point, y:number, dx:number,dy:number,dz:number,limit=90,r=0){
 let hit=dy<0?Math.min(limit,-y/dy):limit
 const ix=1/(dx||1e-10),iz=1/(dz||1e-10)
 for(const b of walls){
  const l=(b.x-b.w/2-r-o.x)*ix,u=(b.x+b.w/2+r-o.x)*ix
  const f=(b.z-b.d/2-r-o.z)*iz,t=(b.z+b.d/2+r-o.z)*iz
  const enter=Math.max(0,Math.min(l,u),Math.min(f,t))
  if(enter>=hit)continue
  const leave=Math.min(Math.max(l,u),Math.max(f,t))
  if(enter>leave)continue
  if(y+dy*enter<=b.h)hit=enter
  else if(dy<0 && (b.h-y)/dy<=leave)hit=Math.min(hit,(b.h-y)/dy)
 }
 return hit
}
export function clear(a:Point,b:Point,r=0){
 return trace(a,1,b.x-a.x,0,b.z-a.z,1,r)>=1
}
// Visibility graph around expanded corners, with a precomputed shortest-path table.
export const nodes:Point[]=[]
for(const b of walls)for(const i of [-1,1])for(const j of [-1,1]){
 const x=b.x+i*(b.w/2+.55),z=b.z+j*(b.d/2+.55)
 if(free(x,z,.42))nodes.push({x,z})
}
const cost=nodes.map(a=>nodes.map(b=>clear(a,b,.4)?dist(a,b):Infinity))
for(let k=0;k<nodes.length;k++)for(let i=0;i<nodes.length;i++)for(let j=0;j<nodes.length;j++)
 cost[i][j]=Math.min(cost[i][j],cost[i][k]+cost[k][j])
export function route(a:Point,b:Point){
 if(clear(a,b,.33))return b
 let best=Infinity,via=b
 const ends=nodes.map(n=>clear(n,b,.34)?dist(n,b):Infinity)
 nodes.forEach((n,i)=>{
  const d=dist(a,n)
  if(d<.12||!clear(a,n,.32))return
  for(let j=0;j<nodes.length;j++){
   const estimate=d+cost[i][j]+ends[j]
   if(estimate<best){best=estimate;via=n}
  }
 })
 return via
}
