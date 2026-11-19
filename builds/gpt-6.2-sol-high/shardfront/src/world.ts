import {clamp, dist2} from './data.ts';
import type {Point} from './data.ts';

export const WIDTH=120, DEPTH=96;
export const MAIN=[{x:-39,z:23},{x:39,z:-23}];
export const NATURAL=[{x:-22,z:26},{x:22,z:-26}];
export const CROSSINGS=[-25,0,25];
export const WATCH=[{x:-9,z:-14},{x:9,z:14}];
export const ROCKS=[
  {x:-24,z:9,rx:5.4,rz:3.8},{x:24,z:-9,rx:5.4,rz:3.8},
  {x:-29,z:-26,rx:5.5,rz:3.8},{x:29,z:26,rx:5.5,rz:3.8},
  {x:-51,z:-12,rx:4.6,rz:6.9},{x:51,z:12,rx:4.6,rz:6.9},
  {x:-16,z:42,rx:6.9,rz:3.6},{x:16,z:-42,rx:6.9,rz:3.6},
  {x:-34,z:38,rx:7,rz:2.6},{x:34,z:-38,rx:7,rz:2.6},
  {x:-8,z:-40,rx:3.7,rz:5},{x:8,z:40,rx:3.7,rz:5}
];
export const BRUSH=[{x:-12,z:9,rx:3.4,rz:4},{x:12,z:-9,rx:3.4,rz:4}];
export const inside=(p:Point)=>Math.abs(p.x)<WIDTH/2-1&&Math.abs(p.z)<DEPTH/2-1;
export const fault=(z:number)=>2.2*Math.sin(z*.118);
export const crossing=(z:number)=>CROSSINGS.find(c=>Math.abs(z-c)<(c===0?5.6:4.1));
export const chasm=(x:number,z:number)=>Math.abs(x-fault(z))<4.2;
export const inRock=(p:Point)=>ROCKS.some(r=>((p.x-r.x)/r.rx)**2+((p.z-r.z)/r.rz)**2<1);
export function terrainBlocked(p:Point){return !inside(p)||inRock(p)||(chasm(p.x,p.z)&&crossing(p.z)===undefined);}
export function height(p:Point){return chasm(p.x,p.z)&&crossing(p.z)===undefined?-3.9:0;}
export function visionBlocked(a:Point,b:Point){
  if(dist2(a,b)<19)return false;
  for(const t of [.25,.5,.75]){
    const p={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
    if(inRock(p)||BRUSH.some(r=>((p.x-r.x)/r.rx)**2+((p.z-r.z)/r.rz)**2<.75))return true;
  }
  return false;
}
export type Resource={id:number; kind:'ore'|'flux'; x:number; z:number; amount:number; initial:number};
export function resources():Resource[]{
  const out:Resource[]=[];
  const push=(kind:Resource['kind'],x:number,z:number,n:number)=>out.push({id:out.length,kind,x,z,amount:n,initial:n});
  for(const s of [1,-1]){
    for(const [x,z] of [[-48,17],[-49,21],[-49,25],[-47,29],[-44,32]])push('ore',s*x,s*z,1150);
    push('flux',s*-36,s*13,3000);
    for(const [x,z] of [[-19,35],[-17,32],[-15,29]])push('ore',s*x,s*z,950);
    push('flux',s*-24,s*33,2200);
    for(const [x,z] of [[-36,-19],[-39,-20],[-40,-24]])push('ore',s*x,s*z,900);
    push('flux',s*-35,s*-27,1800);
    push('ore',s*-9,s*3,430);
  }
  return out;
}

const CELL=2, NX=WIDTH/CELL, NZ=DEPTH/CELL;
const cellOf=(p:Point)=>clamp(Math.floor((p.z+DEPTH/2)/CELL),0,NZ-1)*NX+clamp(Math.floor((p.x+WIDTH/2)/CELL),0,NX-1);
const pointOf=(k:number):Point=>({x:(k%NX)*CELL-WIDTH/2+CELL/2,z:Math.floor(k/NX)*CELL-DEPTH/2+CELL/2});
const passable=Array.from({length:NX*NZ},(_,i)=>!terrainBlocked(pointOf(i)));
type HeapNode={id:number; score:number};
function heapPush(heap:HeapNode[],node:HeapNode){
  let at=heap.length; heap.push(node);
  while(at>0){const p=(at-1)>>1;if(heap[p].score<=node.score)break;heap[at]=heap[p];at=p}
  heap[at]=node;
}
function heapPop(heap:HeapNode[]){
  const first=heap[0],last=heap.pop()!;
  if(heap.length===0)return first;
  let at=0;
  while(at*2+1<heap.length){
    let child=2*at+1;
    if(child+1<heap.length&&heap[child+1].score<heap[child].score)child++;
    if(heap[child].score>=last.score)break;
    heap[at]=heap[child];at=child;
  }
  heap[at]=last;return first;
}
export type Blocker=Point&{r:number;id:number};
export function path(start:Point,target:Point,blockers:Blocker[],ignore=-1):Point[]{
  const blocked=(p:Point)=>blockers.some(b=>b.id!==ignore&&dist2(p,b)<(b.r+.17)**2);
  const line=(a:Point,b:Point)=>{
    const count=Math.ceil(Math.sqrt(dist2(a,b))/.8);
    for(let i=1;i<=count;i++){
      const f=i/count,p={x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f};
      if(terrainBlocked(p)||blocked(p))return false;
    }
    return true;
  };
  if(line(start,target))return [target];
  const a=cellOf(start), rawGoal=cellOf(target);
  let b=rawGoal, distance=Infinity;
  if(!passable[b]||blocked(pointOf(b))){
    for(let i=0;i<passable.length;i++){
      if(!passable[i])continue;
      const p=pointOf(i),d=dist2(p,target);
      if(d<distance&&!blocked(p)){distance=d;b=i;}
    }
  }
  if(a===b)return [pointOf(b)];
  const previous=new Int32Array(NX*NZ).fill(-1), costs=new Float32Array(NX*NZ).fill(Infinity);
  const end=pointOf(b),front:HeapNode[]=[];
  heapPush(front,{id:a,score:0}); costs[a]=0;
  while(front.length){
    const cur=heapPop(front).id;
    if(cur===b)break;
    const col=cur%NX,row=Math.floor(cur/NX);
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
      if(col+dx<0||col+dx>=NX||row+dz<0||row+dz>=NZ)continue;
      const n=cur+dx+dz*NX;
      if(!passable[n]||blocked(pointOf(n)))continue;
      if(dx&&dz&&(!passable[cur+dx]||!passable[cur+dz*NX]||blocked(pointOf(cur+dx))||blocked(pointOf(cur+dz*NX))))continue;
      const cost=costs[cur]+(dx&&dz?1.414:1);
      if(cost>=costs[n])continue;
      previous[n]=cur;costs[n]=cost;
      heapPush(front,{id:n,score:cost+Math.sqrt(dist2(pointOf(n),end))/CELL});
    }
  }
  if(previous[b]===-1)return [];
  const raw:Point[]=[];
  for(let n=b;n!==a;n=previous[n])raw.push(pointOf(n));
  raw.reverse();
  if(b===rawGoal&&line(end,target))raw.push(target);
  const out:Point[]=[];
  let last=start, i=0;
  while(i<raw.length){
    let n=i;
    while(n+1<raw.length&&line(last,raw[n+1]))n++;
    last=raw[n];out.push(last);i=n+1;
  }
  return out;
}

