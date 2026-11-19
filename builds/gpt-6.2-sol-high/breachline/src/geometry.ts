import { blocks, field, type Block, type Point } from './content.ts';

export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(n,b));
export const distance = (a: Point,b: Point) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
export const angleDelta = (a: number,b: number) => Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const direction = (yaw: number, pitch: number): Point => ({
  x: Math.sin(yaw)*Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw)*Math.cos(pitch),
});

export function rayBox(o: Point, d: Point, min: Point, max: Point, limit: number) {
  let start = 0, end = limit;
  for (const axis of ['x','y','z'] as const) {
    if (Math.abs(d[axis]) < 1e-8) {
      if (o[axis] < min[axis] || o[axis] > max[axis]) return Infinity;
      continue;
    }
    const a = (min[axis]-o[axis])/d[axis], b = (max[axis]-o[axis])/d[axis];
    start = Math.max(start, Math.min(a,b));
    end = Math.min(end, Math.max(a,b));
    if (start > end) return Infinity;
  }
  return start;
}
export function wallRay(o: Point,d: Point,limit: number) {
  let best = limit;
  for (const b of blocks) {
    const t = rayBox(o,d,{x:b.x-b.w/2,y:b.y,z:b.z-b.d/2},{x:b.x+b.w/2,y:b.y+b.h,z:b.z+b.d/2},best);
    if (t < best) best = t;
  }
  if (d.y < 0 && o.y>0) best = Math.min(best, -o.y/d.y);
  return best;
}
export function lineClear(a: Point,b: Point) {
  const length = distance(a,b);
  return length < .01 || wallRay(a,{x:(b.x-a.x)/length,y:(b.y-a.y)/length,z:(b.z-a.z)/length},length) >= length-.015;
}
export const overlaps = (x: number, z: number, b: Block, margin: number) =>
  Math.abs(x-b.x) < b.w/2+margin && Math.abs(z-b.z) < b.d/2+margin;
export function obstruction(x: number,y: number,z: number,height: number, radius = .37) {
  return blocks.find(b => y+height>b.y+.016 && y < b.y+b.h-.025 && overlaps(x,z,b,radius));
}
export function floor(x: number,z: number,from: number) {
  let y = 0;
  for (const b of blocks) if (b.y+b.h <= from+.045 && overlaps(x,z,b,.21)) y = Math.max(y,b.y+b.h);
  return y;
}

const step = 2.5, width = 33, depth = 29;
const points = Array.from({length:width*depth}, (_,i) => ({
  x: (i%width-(width-1)/2)*step, y:0, z:(Math.floor(i/width)-(depth-1)/2)*step,
}));
const open = points.map(p => !obstruction(p.x,0,p.z,1.8,.65));
const neighbors = points.map((p,i) => {
  const result: number[] = [];
  if (!open[i]) return result;
  for (const j of [i-1,i+1,i-width,i+width]) {
    if (open[j] && distance(p,points[j])<step+.01 &&
      !obstruction((p.x+points[j].x)/2,0,(p.z+points[j].z)/2,1.8,.66)) result.push(j);
  }
  return result;
});
function nearest(p: Point) {
  const i = clamp(Math.round(p.x/step+(width-1)/2),0,width-1);
  const j = clamp(Math.round(p.z/step+(depth-1)/2),0,depth-1);
  let best = -1, score = Infinity;
  for (let z = Math.max(0,j-3); z <= Math.min(depth-1,j+3); z++) {
    for (let x = Math.max(0,i-3); x <= Math.min(width-1,i+3); x++) {
      const k = z*width+x;
      if (!open[k]) continue;
      const dist = Math.hypot(p.x-points[k].x,p.z-points[k].z);
      if (dist < score && lineClear({...p,y:.5},{...points[k],y:.5})) { best=k; score=dist; }
    }
  }
  return best;
}
export function findPath(from: Point,to: Point) {
  const start = nearest(from), goal = nearest(to);
  if (start < 0 || goal < 0) return [];
  const todo = [start], prev = new Map<number,number>(), costs = new Map([[start,0]]);
  const heuristic = (i: number) => Math.abs(points[i].x-points[goal].x)+Math.abs(points[i].z-points[goal].z);
  while (todo.length) {
    let index = 0;
    for (let j=1;j<todo.length;j++) {
      if (costs.get(todo[j])!+heuristic(todo[j]) < costs.get(todo[index])!+heuristic(todo[index])) index=j;
    }
    const current = todo.splice(index,1)[0];
    if (current === goal) {
      const path = [points[goal]];
      let next = goal;
      while (prev.has(next)) { next=prev.get(next)!; path.push(points[next]); }
      return path.reverse();
    }
    for (const j of neighbors[current]) {
      const cost = costs.get(current)!+step;
      if (cost >= (costs.get(j) ?? Infinity)) continue;
      costs.set(j,cost); prev.set(j,current);
      if (!todo.includes(j)) todo.push(j);
    }
  }
  return [];
}
export const clampPosition = (x: number,z: number) => ({
  x: clamp(x,-field.x+.8,field.x-.8), z: clamp(z,-field.z+.8,field.z-.8),
});

