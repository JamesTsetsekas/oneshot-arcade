export const sites=[{x:-5,z:-4,name:"A",title:"Flux Chamber"},{x:17,z:-12,name:"B",title:"Culture Lab"}];
export const height=(x,z)=>Math.max(0,Math.min(2.4,(z-10)*.27));
export const blocks=[];
function block(x,z,w,d,h,type){blocks.push({x,z,w,d,h,type});}
block(0,-29,52,1.5,9,'wall');block(0,29,52,1.5,9,'wall');block(-26,0,1.5,59,10,'wall');block(26,0,1.5,59,9,'wall');
block(-16,-17,11,3,5.8,'screen');block(-18,5,8,4,3.6,'screen');block(6,-16,3,12,6.6,'lab');block(9,2,3,12,5.6,'lab');block(15,14,8,3,3.2,'screen');
block(-5,10,5,2.5,1.7,'case');block(-13,-3,3,3,2,'case');block(2,-6,3,2.6,1.9,'case');block(18,-4,6,2.4,1.45,'planter');block(16,-20,6,2.4,1.45,'planter');block(-6,-22,5.4,2.5,2,'case');block(-17,18,3,3,2,'case');
export function solid(x,z,r=.38){return blocks.some(b=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r)||Math.abs(x)>25||Math.abs(z)>28}
export function clear(ax,az,bx,bz){let dx=bx-ax,dz=bz-az;for(const b of blocks){if(b.h<1.5)continue;let lo=0,hi=1;for(const [a,d,c,h] of [[ax,dx,b.x,b.w/2],[az,dz,b.z,b.d/2]]){if(Math.abs(d)<.0001){if(Math.abs(a-c)>h){hi=-1;break}}else{let l=(c-h-a)/d,u=(c+h-a)/d;lo=Math.max(lo,Math.min(l,u));hi=Math.min(hi,Math.max(l,u))}}if(lo<=hi)return false}return true}
const nodes=[];for(let x=-24;x<=24;x+=2)for(let z=-26;z<=26;z+=2)if(!solid(x,z,.65))nodes.push({x,z,links:[]});
for(let i=0;i<nodes.length;i++){let a=nodes[i];for(let j=i+1;j<nodes.length;j++){let b=nodes[j];if(Math.hypot(a.x-b.x,a.z-b.z)<2.9&&!solid((a.x+b.x)/2,(a.z+b.z)/2,.6)){a.links.push(j);b.links.push(i)}}}
function nearest(x,z){let best=0,m=Infinity;nodes.forEach((n,i)=>{let d=(n.x-x)**2+(n.z-z)**2;if(d<m){best=i;m=d}});return best}
export function route(ax,az,bx,bz){let from=nearest(ax,az),to=nearest(bx,bz),q=[from],prev=new Map([[from,-1]]);for(let i=0;i<q.length&&!prev.has(to);i++)for(let j of nodes[q[i]].links)if(!prev.has(j)){prev.set(j,q[i]);q.push(j)}let path=[];if(!prev.has(to))return path;for(let i=to;i!==from;i=prev.get(i))path.unshift(nodes[i]);path.push({x:bx,z:bz});return path}
export function callout(x,z){return z>15?'Access Gallery':x>11?'Culture Lab':z<-16?'Security Wing':x<-13?'West Service':z>5?'Transfer Deck':'Flux Chamber'}

