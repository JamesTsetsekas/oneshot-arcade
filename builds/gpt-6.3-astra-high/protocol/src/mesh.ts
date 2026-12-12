import * as T from "three"
import {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
export const V=T.Vector3
export const solid=new T.MeshLambertMaterial({vertexColors:true,flatShading:false})
solid.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
  float edge=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),4.);
  outgoingLight+=vec3(.035,.056,.081)*edge;
  #include <opaque_fragment>
 `)
}
const cube=new T.BoxGeometry(),cyl=new T.CylinderGeometry(1,1,1,12),leaf=new T.IcosahedronGeometry(1,0)
export class Batch {
 pos:number[]=[];norm:number[]=[];color:number[]=[];idx:number[]=[]
 shape(geo:T.BufferGeometry,col:string,x:number,y:number,z:number,w=1,h=1,d=1,rx=0,ry=0,rz=0){
  const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,"YXZ")).scale(new V(w,h,d)).setPosition(x,y,z)
  const nm=new T.Matrix3().getNormalMatrix(m)
  const {position,normal}=geo.attributes,v=new V(),c=new T.Color(col),base=this.pos.length/3
  for(let i=0;i<position.count;i++){
   v.fromBufferAttribute(position,i).applyMatrix4(m)
   this.pos.push(v.x,v.y,v.z)
   v.fromBufferAttribute(normal,i).applyNormalMatrix(nm);this.norm.push(v.x,v.y,v.z)
   this.color.push(c.r,c.g,c.b)
  }
  if(geo.index)for(const n of geo.index.array)this.idx.push(base+n)
  else for(let i=0;i<position.count;i++)this.idx.push(base+i)
 }
 box(c:string,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0,r=0){
  if(r)this.shape(new RoundedBoxGeometry(w,h,d,1,r),c,x,y,z,1,1,1,rx,ry,rz)
  else this.shape(cube,c,x,y,z,w,h,d,rx,ry,rz)
 }
 tube(c:string,x:number,y:number,z:number,r:number,h:number,rx=0,rz=0){this.shape(cyl,c,x,y,z,r,h,r,rx,0,rz)}
 gem(c:string,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0){this.shape(leaf,c,x,y,z,w,h,d,rx,ry,rz)}
 bar(c:string,a:T.Vector3,b:T.Vector3,w:number,d=w){
  const mid=a.clone().lerp(b,.5),rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),b.clone().sub(a).normalize()),"YXZ")
  this.box(c,mid.x,mid.y,mid.z,w,a.distanceTo(b),d,rot.x,rot.y,rot.z)
 }
 build(parent:T.Object3D,material:T.Material=solid,shadow=true){
  const g=new T.BufferGeometry()
  for(const [key,arr] of [["position",this.pos],["normal",this.norm],["color",this.color]] as const)
   g.setAttribute(key,new T.Float32BufferAttribute(arr,3))
  g.setIndex(this.idx)
  const m=new T.Mesh(g,material);m.castShadow=m.receiveShadow=shadow;parent.add(m);return m
 }
}
export function paint(w:number,h:number,fn:(c:CanvasRenderingContext2D)=>void){
 const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h
 fn(canvas.getContext("2d")!)
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t
}
export function label(parent:T.Object3D,str:string,x:number,y:number,z:number,w:number,h:number,rot=0,color="#ffffff",bg="",italic=false){
 const map=paint(768,Math.max(96,Math.round(768*h/w)),c=>{
  const H=c.canvas.height
  if(bg){c.fillStyle=bg;c.fillRect(0,0,768,H)}
  c.fillStyle=color;c.textAlign="center";c.textBaseline="middle"
  c.font=(italic?"italic ":"")+"800 "+Math.floor(H*1.03)+"px 'Barlow Condensed',Arial"
  c.fillText(str,384,H*.46,750)
 })
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
 m.position.set(x,y,z);m.rotation.y=rot;parent.add(m);return m
}
export function seeded(s:number){return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
export const glow=new T.MeshBasicMaterial({vertexColors:true})

