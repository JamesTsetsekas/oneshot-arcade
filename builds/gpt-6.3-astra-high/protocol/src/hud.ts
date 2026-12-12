import {Match,Actor,Fx,obscured} from "./sim"
import {walls,sites,dist,callout,clear,clamp} from "./map"
import {guns} from "./content"
import {Renderer} from "./render"
const blue="#5bf3f6",lime="#d5fd59",red="#ff7256",amber="#ffce59",white="#f8fbfb",soft="#b5c5cc",ink="#0a1621e8"
export const clock=(s:number)=>Math.floor(Math.ceil(Math.max(s,0))/60)+":"+String(Math.ceil(Math.max(0,s))%60).padStart(2,"0")
export class Hud{
 c:CanvasRenderingContext2D
 hit=0;hurt=0;kill=0;head=false;killed="";direction=0
 feed:{a:string,b:string,t:number,team:number,head:boolean,gun:string}[]=[]
 constructor(public canvas:HTMLCanvasElement){
  canvas.width=1920;canvas.height=1080;this.c=canvas.getContext("2d")!;this.c.scale(1.5,1.5)
 }
 event(e:Fx){
  if(e.kind==="hit"){
   if(!e.p.id){this.hit=.18;this.head=!!e.head}
   if(e.victim?.id===0){this.hurt=.56;this.direction=Math.atan2(e.p.x-e.victim.x,e.victim.z-e.p.z)}
  }
  if(e.kind==="kill"){
   if(!e.p.id){this.kill=1.9;this.killed=e.victim!.name}
   this.feed.unshift({a:e.p.name,b:e.victim!.name,t:4,team:e.p.team,head:!!e.head,gun:e.p.spec.name})
  }
 }
 draw(m:Match,p:Actor,r:Renderer,dt:number,map:boolean,zoom:boolean,color:string,dynamic:boolean){
  const c=this.c
  c.clearRect(0,0,1280,720)
  const rect=(x:number,y:number,w:number,h:number,col:string)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  const poly=(arr:number[],col:string)=>{
   c.fillStyle=col;c.beginPath();for(let i=0;i<arr.length;i+=2)c.lineTo(arr[i],arr[i+1]);c.closePath();c.fill()
  }
  const circle=(x:number,y:number,r:number,col:string)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()}
  const text=(s:string|number,x:number,y:number,size=14,col=white,align:CanvasTextAlign="center",font=0)=>{
   c.fillStyle=col;c.textAlign=align;c.textBaseline="middle"
   c.font=font===2?`500 ${size}px 'IBM Plex Mono'`:font===1?`800 ${size}px Barlow`:`800 ${size}px 'Barlow Condensed'`
   c.fillText(String(s),x,y)
  }
  const stroke=(x:number,y:number,r:number,col:string,width=1,from=0,to=6.284)=>{
   c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.arc(x,y,r,from,to);c.stroke()
  }
  const shade=c.createLinearGradient(0,0,0,720)
  shade.addColorStop(0,"#0715267a");shade.addColorStop(.18,"#07152600");shade.addColorStop(.71,"#00000000");shade.addColorStop(1,"#000b1ab0")
  c.fillStyle=shade;c.fillRect(0,0,1280,720)
  const buy=m.phase==="buy",armed=m.phase==="armed",me=m.me
  this.hit-=dt;this.hurt-=dt;this.kill-=dt;this.feed=this.feed.filter(f=>(f.t-=dt)>0)
  if(zoom){
   stroke(640,360,860,"#05090b",1080)
   rect(320,359.5,640,1,ink);rect(639.5,40,1,640,ink)
   for(let i=-3;i<=3;i++)rect(640+i*48,355,1,10,ink)
  }
  if(m.clouds.some(s=>dist(s,p)<3.2))rect(0,0,1280,720,"#8897a2")
  if(this.hurt>0){
   const grad=c.createRadialGradient(640,360,170,640,360,667)
   grad.addColorStop(0,"#fb320000");grad.addColorStop(1,"#e53216")
   c.globalAlpha=this.hurt;c.fillStyle=grad;c.fillRect(0,0,1280,720);c.globalAlpha=1
   const angle=this.direction-p.yaw-Math.PI/2
   stroke(640,360,90,red,5,angle-.37,angle+.37)
  }
  for(const a of m.players){
   if(a===p||a.team||!a.alive||dist(p,a)<.86||!clear(a,p)||obscured(a,p,m.clouds))continue
   const q=r.project(a.x,a.eye+.53,a.z)
   if(q.on&&q.y>80&&(q.x>215||q.y>261)){
    c.shadowColor="#000";c.shadowBlur=4
    text(a.name.toUpperCase(),q.x,q.y-12,11,white,"center",1)
    poly([q.x-5,q.y-4,q.x+5,q.y-4,q.x,q.y+2],a.id===m.carrier?lime:blue)
    c.shadowBlur=0
   }
  }
  if(m.carrier<0&&(armed||!m.attack)&&m.active){
   const q=r.project(m.spike.x,1.24,m.spike.z)
   if(q.on&&dist(p,m.spike)>2.4){
    rect(q.x-47,q.y-11,94,22,ink);text("CIPHER  "+Math.ceil(dist(p,m.spike))+"m",q.x,q.y,12,armed?red:lime)
   }
  }
  // Radar stays north-up and shows only the friendly roster.
  function radar(big:boolean){
   const x=big?640:111,y=big?360:111,R=big?291:89,k=big?9.7:3.35
   c.save();c.translate(x,y)
   if(big){rect(-307,-307,614,614,"#06121bf5");text("APERTURE  /  ANNEX",0,-280,16,white,"center",2)}
   else{
    circle(0,0,R+3,"#0a1522c9");stroke(0,0,R+2,"#ffffff99",1.3)
    c.beginPath();c.arc(0,0,R,0,6.284);c.clip()
   }
   c.translate(big?0:-p.x*k,big?0:-p.z*k)
   rect(-26*k,-26*k,52*k,52*k,"#405261")
   for(let i=-26;i<26;i+=4){rect(i*k,-26*k,.5,52*k,"#ffffff14");rect(-26*k,i*k,52*k,.5,"#ffffff14")}
   for(const w of walls){
    const X=(w.x-w.w/2)*k,Y=(w.z-w.d/2)*k
    rect(X,Y,w.w*k,w.d*k,"#82939e");rect(X+.85,Y+.85,w.w*k-1.7,w.d*k-1.7,"#172332")
   }
   for(const s of sites){
    const a=s.x*k,b=s.z*k
    circle(a,b,4.3*k,"#efd57143");stroke(a,b,4.3*k,amber,1)
    text(s.name,a,b,big?33:19,amber)
   }
   if(big){text("MID",0,0,15,soft);text("FREIGHT",0,23*k,16,soft);text("ATRIUM",0,-24*k,16,soft)}
   c.save();c.translate(p.x*k,p.z*k);c.rotate(p.yaw)
   const g=c.createRadialGradient(0,0,0,0,0,20*k)
   g.addColorStop(0,"#faffff55");g.addColorStop(1,"#faffff00")
   c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.arc(0,0,k*20,-2.36,-.78);c.fill();c.restore()
   for(const a of m.players)if(a.alive&&!a.team&&p!==a){
    circle(a.x*k,a.z*k,big?6:4,ink);circle(a.x*k,a.z*k,big?5:3,a.id===m.carrier?lime:blue)
   }
   if(m.carrier<0&&(armed||!m.attack))rect(m.spike.x*k-4,m.spike.z*k-4,8,8,armed?red:lime)
   c.translate(p.x*k,p.z*k);c.rotate(p.yaw)
   poly([0,-9,7,7,0,4,-7,7],ink);poly([0,-7,5,5,0,3,-5,5],white);c.restore()
  }
  radar(false)
  rect(39,209,144,26,ink);text(callout(p).toUpperCase(),111,222,15,white)
  poly([105,15,111,6,117,15],white)
  // Team strip
  rect(554,15,172,49,ink);rect(554,15,42,49,"#256879");rect(684,15,42,49,"#833933")
  text(m.score[0],575,39,32);text(m.score[1],705,39,32)
  text(clock(m.time),640,37,29,armed||m.time<=10&&m.active?red:white)
  text("RND "+String(m.round).padStart(2,"0"),640,55,10,soft,"center",2)
  for(let i=0;i<10;i++){
   const a=m.players[i],x=i<5?534-i*31:746+(i-5)*31,col=i<5?blue:red
   rect(x-14,16,28,36,a.alive?ink:"#0a152282");rect(x-14,50,28,2,a.alive?col:"#606c70")
   if(a.alive){
    poly([x-7,29,x-4,24,x+4,24,x+7,29,x+6,36,x,40,x-6,36],col)
    rect(x-6,30,12,3,ink)
    poly([x-9,44,x-8,39,x-5,38,x,42,x+5,38,x+8,39,x+9,44],col)
   }else text("×",x,34,22,soft)
  }
  this.feed.slice(0,5).forEach((f,i)=>{
   const y=28+i*31
   rect(994,y,261,27,ink);rect(994,y,3,27,f.team?red:blue)
   text(f.a,1008,y+13,14,f.team?red:blue,"left",1);text(f.gun.toUpperCase()+(f.head?"  ✦":""),1125,y+13,11,soft,"center",2);text(f.b,1241,y+13,14,f.team?blue:red,"right",1)
  })
  if(!zoom&&p.alive){
   const d=4+(dynamic?p.speed*1.4+p.burst*clamp(p.recovery*3)*.45:0)
   c.save();c.translate(640,360)
   for(let i=0;i<4;i++){c.rotate(Math.PI/2);rect(-1.5,d-1,3,8,"#000b");rect(-.85,d,1.7,6,color)}
   circle(0,0,1,color);c.restore()
  }
  if(this.hit>0){
   c.save();c.translate(640,360);c.rotate(.785)
   for(let i=0;i<4;i++){c.rotate(Math.PI/2);rect(-1.25,9,2.5,9,this.head?amber:white)}
   c.restore()
  }
  // Vitals
  poly([28,636,267,636,251,695,28,695],ink);rect(28,636,4,59,blue)
  rect(49,654,20,6,blue);rect(56,647,6,20,blue)
  text(p.hp,79,656,37,p.hp<35?red:white,"left")
  poly([159,649,168,646,177,649,176,660,168,667,160,660],soft)
  text(p.bag.armor,187,656,29,white,"left")
  for(let i=0;i<10;i++)rect(49+i*19.3,680,17.5,5,i*10<p.hp?p.hp<35?red:blue:"#ffffff29")
  poly([1008,695,1024,636,1252,636,1252,695],ink);rect(1248,636,4,59,lime)
  text(p.weapon.ammo,1172,663,45,p.weapon.ammo<=5?amber:white,"right")
  text("/ "+p.weapon.reserve,1181,668,18,soft,"left",1)
  text(p.spec.name.toUpperCase(),1040,677,17,white,"left")
  // Small equipment silhouette
  c.save();c.translate(1039,649)
  if(p.weapon.id)poly([0,4,20,4,20,1,47,1,47,3,64,3,64,12,53,10,48,15,44,15,45,9,36,9,34,16,27,15,29,8,18,8,18,6,0,6],white)
  else poly([0,1,32,1,32,5,30,6,33,16,25,16,21,7,0,6],white)
  c.restore()
  const gear=[[p.bag.slots[0].id?guns[p.bag.slots[0].id].name:"Empty","1"],["Vela","2"],[p.bag.veil?"Veil":"—","4"]]
  gear.forEach(([name,key],i)=>{
   const x=515+i*85,sel=p.slot===i
   rect(x,661,80,31,sel?ink:"#08131ca8");if(sel)rect(x,690,80,2,lime)
   text(key,x+12,676,11,sel?lime:soft,"center",2);text(name.toUpperCase(),x+48,676,13,sel?white:soft)
  })
  if(p.id===m.carrier||p.bag.kit){
   rect(28,601,135,28,ink);poly([40,615,47,608,54,615,47,622],lime)
   text(p.bag.kit?"DISARM KIT":"CIPHER SPIKE",62,615,14,lime,"left")
  }
  if(p.reload>0){rect(594,414,92,22,ink);text("RELOADING",640,425,13);rect(594,437,92*(1-p.reload/p.spec.reload),3,lime)}
  if(buy){
   rect(455,82,370,76,ink);rect(455,82,370,3,lime)
   text((m.swapped?"SIDE SWAP   /   ":"")+(m.attack?"DEFEND THE VAULTS":"BREACH A VAULT"),640,106,22)
   text("$"+me.cash+"     [B] BUY     [ENTER] START ROUND",640,136,13,lime,"center",2)
  }else if(m.active){
   const goal=armed?(m.attack?"DISARM":"DEFEND")+"  /  VAULT "+sites[m.vault].name:m.attack?"HOLD  /  A + B":m.carrier===0?"ARM  /  A OR B":m.carrier<0?"RECOVER CIPHER":"ESCORT CIPHER"
   rect(561,69,158,24,ink);text(goal,640,81,12,armed?red:lime,"center",2)
   if(!armed&&m.attack&&m.reportUntil>m.elapsed){
    rect(30,248,169,25,ink);text("CONTACT  /  LANE "+sites[m.recon].name,114,260,12,amber,"center",2)
   }
   let msg=""
   if(!me.alive)msg=p.alive?p.name.toUpperCase()+"   /   [CLICK] NEXT   [SPACE] 4×":"TEAM DOWN    /    [SPACE] 4×"
   else if(m.canUse(p))msg=p.speed>.6?"STOP TO INTERACT":"HOLD [E]   "+(armed?"DISARM":"ARM CIPHER")
   else if(m.drops.some(d=>dist(p,d)<1.7&&clear(p,d)))msg="[E]  SWAP PRIMARY"
   else if(this.kill>0)msg="ELIMINATED   /   "+this.killed.toUpperCase()
   if(msg){
    rect(490,557,300,35,ink);text(msg,640,574,16,lime)
    if(p.interact)rect(490,591,p.interact/m.duration(p)*300,4,lime)
   }
  }else if(m.phase==="end"){
   rect(426,137,428,123,ink);rect(426,137,428,3,m.winner?red:blue)
   text(m.winner?"ROUND LOST":"ROUND WON",640,174,38,m.winner?red:blue)
   text(m.reason.toUpperCase(),640,211,14,white,"center",2)
   text(m.roundKills+" ELIM   /   $"+me.cash+" BALANCE",640,239,12,soft,"center",2)
  }
  if(map)radar(true)
 }
}
