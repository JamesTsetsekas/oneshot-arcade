import { clamp, type Point } from "./content.ts";
import { coast, height, landmarks, mapExtent, path, sites } from "./world.ts";
import type { Circle, Match } from "./simulation.ts";

const base = document.createElement("canvas");
base.width=base.height=500;
const b = base.getContext("2d")!;
const image = b.createImageData(base.width,base.height);
for(let j=0;j<base.height;j++) for(let i=0;i<base.width;i++){
  const x=(i/base.width-.5)*mapExtent*2,z=(.5-j/base.height)*mapExtent*2;
  const h=height(x,z), edge=coast(x,z), land=h>-.95 && edge<1.12;
  const contour=(h+6)%2.5<.31 ? 9 : 0;
  const offset=4*(Math.sin(x*.15+z*.08)+Math.sin(z*.27-x*.11));
  const gradient=clamp((h-height(x+1.6,z-1.6))*44,-18,14);
  const shore=land ? clamp((1.0-edge)*52,0,1) : 0;
  const o=(j*base.width+i)*4;
  image.data[o]=land ? 105 + (1-shore)*55 - contour+gradient+offset : 25+offset*.22;
  image.data[o+1]=land ? 140 + (1-shore)*25 - contour+gradient+offset : 60+offset*.45;
  image.data[o+2]=land ? 105 + (1-shore)*24 - contour+gradient+offset : 57+offset*.45;
  image.data[o+3]=255;
}
b.putImageData(image,0,0);

export function chartPoint(c:HTMLCanvasElement,p:Point) {
  const s=Math.min(c.width,c.height), ox=(c.width-s)/2,oy=(c.height-s)/2;
  return {x:ox+(p.x/mapExtent*.5+.5)*s,z:oy+(.5-p.z/mapExtent*.5)*s};
}
export function readPoint(c:HTMLCanvasElement,clientX:number,clientY:number):Point{
  const rect=c.getBoundingClientRect(), s=Math.min(c.width,c.height);
  const x=(clientX-rect.left)/rect.width*c.width, y=(clientY-rect.top)/rect.height*c.height;
  return {x:clamp((x-c.width/2)/s*mapExtent*2,-mapExtent,mapExtent),z:clamp((c.height/2-y)/s*mapExtent*2,-mapExtent,mapExtent)};
}

export function drawChart(c:HTMLCanvasElement,match:Match|null,marker:Point|null,yaw:number,full=false) {
  const ctx=c.getContext("2d")!;
  const {width:w,height:h}=c, s=Math.min(w,h);
  ctx.fillStyle="#193b35";ctx.fillRect(0,0,w,h);
  ctx.drawImage(base,(w-s)/2,(h-s)/2,s,s);
  const point=(p:Point)=>chartPoint(c,p);
  ctx.strokeStyle="#d9e5ca28";ctx.lineWidth=1;
  for(let i=1;i<8;i++) {
    ctx.beginPath();
    ctx.moveTo((w-s)/2+s*i/8,0);ctx.lineTo((w-s)/2+s*i/8,h);
    ctx.moveTo(0,(h-s)/2+s*i/8);ctx.lineTo(w,(h-s)/2+s*i/8);
    ctx.stroke();
  }
  ctx.lineWidth=full?1.4:.7;ctx.strokeStyle="#eaead0a5";
  if(!match||match.phase==="staging"||match.phase==="insertion") {
    const a=point(path.start),z=point(path.end);
    ctx.setLineDash([6,4]);ctx.beginPath();ctx.moveTo(a.x,a.z);ctx.lineTo(z.x,z.z);ctx.stroke();ctx.setLineDash([]);
    const at=point(match?.ship ?? path.start);
    ctx.fillStyle="#f1db9e";ctx.beginPath();ctx.arc(at.x,at.z,3.8,0,Math.PI*2);ctx.fill();
  }
  const ring=(a:Circle,color:string,dash:number[])=>{
    const p=point(a);
    ctx.strokeStyle=color;ctx.lineWidth=full?2.2:1.2;ctx.setLineDash(dash);
    ctx.beginPath();ctx.arc(p.x,p.z,a.r*s/(2*mapExtent),0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
  };
  if(match&&!match.practice) {
    ring(match.field.current,"#d1a3ff",[]);
    ring(match.field.next,"#bbffe2",full?[6,4]:[2,2]);
    const capsule=match.drops.find(d=>d.type==="capsule"&&d.items.length);
    if(capsule) {
      const p=point(capsule);ctx.fillStyle="#fbd487";ctx.font=full?"900 23px Segoe UI":"900 13px Segoe UI";ctx.fillText("✦",p.x-6,p.z+4);
    }
  }
  ctx.textAlign="center";ctx.textBaseline="middle";
  for(const s of sites) {
    const p=point(s);
    ctx.fillStyle=s.color;ctx.strokeStyle="#f5ebce";ctx.lineWidth=1;
    ctx.beginPath();ctx.rect(p.x-2.4,p.z-2.4,4.8,4.8);ctx.fill();ctx.stroke();
    ctx.font=full?"700 12px Segoe UI":"700 7px Consolas";
    ctx.lineWidth=full?3:2.4;ctx.strokeStyle="#213d32";
    ctx.strokeText(full?s.name.toUpperCase():s.code,p.x,p.z-(full?12:8));
    ctx.fillStyle="#fff4d5";ctx.fillText(full?s.name.toUpperCase():s.code,p.x,p.z-(full?12:8));
  }
  if(full) for(const at of landmarks) {
    const p=point(at);ctx.fillStyle="#e3ddb4";
    ctx.beginPath();ctx.arc(p.x,p.z,2.3,0,Math.PI*2);ctx.fill();
    ctx.font="500 9px Consolas";ctx.strokeStyle="#395248";ctx.lineWidth=2.5;
    ctx.strokeText(at.name,p.x,p.z+10);ctx.fillText(at.name,p.x,p.z+10);
  }
  if(marker) {
    const p=point(marker);
    if(match){
      const a=point(match.player);ctx.strokeStyle="#ffdd9da0";
      ctx.setLineDash([4,3]);ctx.beginPath();ctx.moveTo(a.x,a.z);ctx.lineTo(p.x,p.z);ctx.stroke();ctx.setLineDash([]);
    }
    ctx.fillStyle="#ffd28b";ctx.beginPath();
    ctx.moveTo(p.x,p.z-6);ctx.lineTo(p.x+5,p.z);ctx.lineTo(p.x,p.z+6);ctx.lineTo(p.x-5,p.z);ctx.fill();
  }
  if(match) {
    const p=point(match.player);
    ctx.save();ctx.translate(p.x,p.z);ctx.rotate(yaw);
    ctx.fillStyle="#f7f8e7";ctx.strokeStyle="#1e4b43";ctx.lineWidth=1.6;
    ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(4.4,5);ctx.lineTo(0,2.8);ctx.lineTo(-4.4,5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  }
}
