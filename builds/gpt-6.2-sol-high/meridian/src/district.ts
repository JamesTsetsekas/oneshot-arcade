export type Point = { x: number; z: number };
export type Rect = Point & { w: number; d: number; h: number };
export const xs = [-144,-72,0,72,144];
export const zs = [-108,-36,36,108,180];
export const halfRoad = 9;
export const start = { x: 7, z: -99 };
export const safehouse = { x: -13, z: -99 };
export const market = { x: 61, z: -96 };
export const manifest = { x: 131, z: -24 };
export const repair = { x: 132, z: -99 };
export const courierStops: Point[] = [{x:-60,z:-24},{x:84,z:48},{x:-83,z:97},{x:12,z:119}];

export function rand(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export const blocks = xs.slice(0,-1).flatMap((x,i) => zs.slice(0,-1).map((z,j) => ({
  x:x+36,z:z+36,i,j,market:i===2&&j===0,foundry:i===3&&j===1
})));

export const buildings = blocks.flatMap(b => {
  const random = rand(197 + b.i*1751 + b.j*819);
  const mid = {x:b.x,z:b.z};
  if (b.market) return [{...mid,z:b.z+13,w:49,d:22,h:11,style:4,seed:770}];
  if (b.foundry) return [
    {...mid,x:b.x-12,z:b.z-7,w:26,d:33,h:10,style:5,seed:431},
    {...mid,x:b.x+14,z:b.z+8,w:17,d:30,h:14,style:5,seed:670}
  ];
  return [-14,14].flatMap((dx,i) => [-14,14].map((dz,j) => ({
    x:b.x+dx,z:b.z+dz,w:20+random()*5,d:19+random()*6,
    h: (b.j===2?11:6) + random()*(b.j===2?34:19),
    style:Math.floor(random()*4),seed:19737+b.i*346+b.j*34+i*6+j
  })));
});

export function distance(a: Point,b: Point) { return Math.hypot(a.x-b.x,a.z-b.z); }
export function angleDelta(from: number,to: number) { return Math.atan2(Math.sin(to-from),Math.cos(to-from)); }
export function blocked(x: number,z: number,r: number,y=0) {
  if (x-r < -159 || x+r > 160 || z-r < -122 || z+r > 195) return true;
  return buildings.some(b => y<b.h && Math.abs(x-b.x)<b.w/2+r && Math.abs(z-b.z)<b.d/2+r);
}
export function lineClear(a: Point,b: Point) {
  // Slab intersection against building footprints.
  return !buildings.some(box => {
    let near = 0, far = 1;
    for (const [origin, delta, center, half] of [[a.x,b.x-a.x,box.x,box.w/2],[a.z,b.z-a.z,box.z,box.d/2]]) {
      if (Math.abs(delta)<1e-7) {
        if (origin<=center-half || origin>=center+half) return false;
        continue;
      }
      const u=(center-half-origin)/delta, v=(center+half-origin)/delta;
      near=Math.max(near,Math.min(u,v));
      far=Math.min(far,Math.max(u,v));
      if (near>=far) return false;
    }
    return true;
  });
}
export function closest(value: number, list: number[]) {
  return list.reduce((a,b)=>Math.abs(b-value)<Math.abs(a-value)?b:a);
}
export function route(a: Point,b: Point): Point[] {
  const enterX = Math.abs(closest(a.x,xs)-a.x) < Math.abs(closest(a.z,zs)-a.z);
  const leaveX = Math.abs(closest(b.x,xs)-b.x) < Math.abs(closest(b.z,zs)-b.z);
  const p = enterX ? {x:closest(a.x,xs),z:a.z} : {x:a.x,z:closest(a.z,zs)};
  const q = leaveX ? {x:closest(b.x,xs),z:b.z} : {x:b.x,z:closest(b.z,zs)};
  const corner = enterX ? {x:p.x,z:q.z} : {x:q.x,z:p.z};
  if (enterX===leaveX && (enterX?p.x!==q.x:p.z!==q.z)) {
    if (enterX) corner.z=closest((p.z+q.z)/2,zs); else corner.x=closest((p.x+q.x)/2,xs);
  }
  const turn = enterX ? {x:q.x,z:corner.z} : {x:corner.x,z:q.z};
  const path=[p,corner,turn,q,b];
  return (lineClear(a,b)?[b]:path).filter((v,i,arr)=>distance(v,i?arr[i-1]:a)>1);
}


