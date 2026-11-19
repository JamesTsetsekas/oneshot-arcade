export const XS=[-144,-96,-48,0], ZS=[-192,-144,-96,-48,0,48,96];
export const taxis=[
 {name:'Breaker',class:'Sport sedan',color:0xffb526,acc:10.6,turn:1.60,max:39},
 {name:'Gull',class:'City compact',color:0x69ddc5,acc:11.7,turn:1.95,max:34},
 {name:'Tempest',class:'Tour wagon',color:0xf68989,acc:9.7,turn:1.48,max:44}
];
export const stops=[
 [3,1,'Ferry Gate'],[3,-91,'Signal House'],[-46,-54,'Citrus Arcade'],[-99,-140,'Tram Exchange'],[-141,-91,'Sunset Cinema'],[-43,51,'Palm Court'],[-92,91,'Marina Hall'],[-140,3,'Coral Market'],[2,-182,'North Pier'],[-97,-48,'Bluebird Café'],[-46,-185,'Cloud Plaza'],[-142,50,'Studio Row']
];
export const people=[['Mika','Ferry pilot'],['Sol','Record dealer'],['Paz','Market cook'],['Ida','Set designer'],['Nico','Surf coach']];
export const bounds=[-152,8,-200,104];
export const blocks=[];
for(let i=0;i<3;i++)for(let j=0;j<6;j++){
 const x=XS[i]+24,z=ZS[j]+24;
 for(const side of [-1,1]) blocks.push({x:x+side*10.25,z,w:14.5,d:32,i,j,side});
}
export const dist=(a,x,z)=>Math.hypot(a.x-x,a.z-z);
export const target=s=>s.fare?s.fare.to:s.candidates.includes(s.choice)?s.choice:nearest(s);
export function trip(s,from){let to=(from+1+s.delivered*2)%stops.length;if(to===from)to=(to+1)%stops.length;return to}
export function tier(s,from){let d=dist({x:stops[from][0],z:stops[from][1]},...stops[trip(s,from)]);return d<101?'SHORT':d<161?'MEDIUM':'LONG'}
export function route(s,to){
 let [tx,tz]=stops[to], x=XS.reduce((a,b)=>Math.abs(s.x-a)<Math.abs(s.x-b)?a:b),xt=XS.reduce((a,b)=>Math.abs(tx-a)<Math.abs(tx-b)?a:b);
 if(x===xt)return [[tx,tz]];
 let z=ZS.reduce((a,b)=>Math.abs(s.z-a)+Math.abs(tz-a)<=Math.abs(s.z-b)+Math.abs(tz-b)?a:b);
 return [[x,z],[xt,z],[tx,tz]].filter(([a,b])=>dist(s,a,b)>8);
}
export function traffic(t){
 return XS.flatMap((x,i)=>[-1,1].flatMap((d,k)=>[0,1].map(n=>{
 let p=((t*(7+i)*d+480+i*51+k*80+n*146)%600+600)%600;
 return {x:x-d*3,z:-197+(p>300?600-p:p),dir:p>300?-d:d};
 })));
}
export function create(id=0){
 return {id,x:3,z:19,yaw:0,v:0,motion:0,time:60,t:0,score:0,tips:0,delivered:0,hits:0,boost:40,pulse:0,chain:0,best:0,streak:0,boosting:false,candidates:[0,2,3,5,7],fare:null,patience:0,par:0,tip:0,choice:null,clean:0,cool:0,near:{},stopped:0,drift:0,reset:0,resetHeld:false,alley:null,found:[],lastStyle:'',repeat:0,grace:0,end:false,events:[]};
}
export const nearest=s=>s.candidates.reduce((a,b)=>dist(s,...stops[a])<=dist(s,...stops[b])?a:b);
function style(s,kind,n){
 if(s.boosting)return;
 s.chain++;s.best=Math.max(s.best,s.chain);s.streak=3.5;s.pulse=Math.min(5,1+Math.floor(s.chain/2));let v=n*s.pulse;
 s.repeat=kind===s.lastStyle?s.repeat+1:0;s.lastStyle=kind;v=Math.round(v/(1+s.repeat*.6));s.tip+=s.fare?v:0;s.boost=Math.min(100,s.boost+9/(1+s.repeat*.6));s.events.push([kind,'+'+v+' STYLE']);
}
function crash(s){
 if(s.cool>0)return;
 s.hits++;s.clean=0;s.cool=1;s.v*=-.16;s.chain=0;s.pulse=0;s.drift=0;s.events.push(['Fender tap','CHAIN RESET']);
}
export function advance(s,k,dt=1/60){
 if(s.end)return;
 s.t+=dt;s.time-=dt;s.cool=Math.max(0,s.cool-dt);s.streak-=dt;if(s.streak<=0){s.chain=0;s.pulse=0}
 const car=taxis[s.id],old=s.v;
 s.boosting=!!k.boost&&s.boost>0&&s.v>2&&k.go;
 if(s.boosting)s.boost=Math.max(0,s.boost-35*dt);
 const push=k.go?car.acc*(s.boosting?2:1):k.brake?(s.v>0?-27:-7):0;
 s.v+=push*dt;s.v*=Math.exp(-dt*(k.go?.12:k.drift?1.24:.42));s.v=Math.max(-8,Math.min(car.max*(s.boosting?1.18:1),s.v));
 if(Math.abs(s.v)<.08&&!push)s.v=0;
 let steer=(Number(k.right||0)-Number(k.left||0));
 s.yaw+=steer*car.turn*(k.drift?1.52:1)*Math.min(1,Math.abs(s.v)/5)*Math.sign(s.v)*dt;
 let diff=Math.atan2(Math.sin(s.yaw-s.motion),Math.cos(s.yaw-s.motion));
 s.motion+=diff*(1-Math.exp(-dt*(k.drift?2.0:10)));
 if(k.drift&&Math.abs(steer)>.2&&s.v>9)s.drift+=dt;
 else{if(s.drift>.45)style(s,'Snap drift',Math.round(Math.min(2,s.drift)*55));s.drift=0}
 let nx=s.x+Math.sin(s.motion)*s.v*dt,nz=s.z-Math.cos(s.motion)*s.v*dt;
 if(nx<bounds[0]||nx>bounds[1]||nz<bounds[2]||nz>bounds[3]||blocks.some(b=>Math.abs(nx-b.x)<b.w/2+.7&&Math.abs(nz-b.z)<b.d/2+.9)){
 if(Math.abs(s.v)>4)crash(s);else s.v=0;
 }else {s.x=nx;s.z=nz}
 traffic(s.t).forEach((c,i)=>{
 let d=dist(s,c.x,c.z);
 if(d<2.3&&s.cool<=0){crash(s);s.x+=Math.sign(s.x-c.x||1)*.8}
 else if(d<4.8&&old>14&&d>2.5&&s.cool===0&&(s.near[i]??-99)<s.t-8){
 s.near[i]=s.t;style(s,'Close pass',80)}
 });
 // The service cuts cross whole blocks. Reversing out of the entry pays nothing.
 const col=Math.round((s.x+120)/48),row=Math.floor((s.z+192)/48),cz=-168+row*48;
 let inside=col>=0&&col<3&&row>=0&&row<6&&Math.abs(s.x-(-120+col*48))<2.9&&Math.abs(s.z-cz)<16;
 if(inside&&!s.alley)s.alley={col,row,entry:s.z};
 if(!inside&&s.alley){let a=s.alley,key=a.col*6+a.row;if(Math.abs(s.z-a.entry)>28&&!s.found.includes(key)){s.found.push(key);style(s,'Service cut',150)}s.alley=null}
 if(k.reset&&!s.resetHeld){s.reset+=dt;if(s.reset>=1.5){s.x=XS.reduce((a,b)=>Math.abs(s.x-a)<Math.abs(s.x-b)?a:b)+1;s.yaw=s.motion=0;s.v=0;s.time-=3;s.resetHeld=true;s.reset=0;s.events.push(['Back on route','−3 SEC'])}}else if(!k.reset){s.reset=0;s.resetHeld=false}
 if(s.fare){s.clean=s.v>15&&s.cool===0?s.clean+dt:0;if(s.clean>=10){style(s,'Clean sector',110);s.clean=0}s.patience-=dt;if(s.patience< -2){s.events.push(['Fare expired','FIND A NEW RIDER']);s.fare=null;s.tip=0}}
 let idx=s.fare?s.fare.to:nearest(s),d=dist(s,...stops[idx]);
 if(d<5.8&&Math.abs(s.v)<2.4)s.stopped+=dt;else s.stopped=0;
 if(s.stopped>.24){
 s.stopped=0;
 if(!s.fare){
 let to=trip(s,idx);s.choice=null;s.clean=0;
 s.fare={from:idx,to};s.par=20+dist(s,...stops[to])*.13;s.patience=s.par;s.tip=0;s.events.push(['Rider aboard',stops[to][2]]);
 }else{
 const grade=s.patience/s.par>.25?'Blazing':s.patience/s.par>.1?'Fast':s.patience>0?'Close':'Late';
 const extra=grade==='Blazing'?6:grade==='Fast'?4:grade==='Close'?2:1;
 const points=250+Math.round(dist({x:stops[s.fare.from][0],z:stops[s.fare.from][1]},...stops[idx])*2+Math.max(s.patience,0)*5)+s.tip+(d<3?100:0);
 s.score+=points;s.tips+=s.tip;s.delivered++;s.boost=Math.min(100,s.boost+25);s.time+=extra;
 s.events.push([grade+' delivery','+$'+points+'  /  +'+extra+' SEC']);s.fare=null;
 s.candidates=Array.from({length:5},(_,i)=>(idx+1+i*2)%stops.length);
 }
 }
 if(s.time<=0){s.grace+=dt;s.time=0;if(!(s.fare&&d<5.8&&s.grace<=2))s.end=true}
}
export const grade=s=>s.score>=3200?'S':s.score>=2000?'A':s.score>=1000?'B':s.score>0?'C':'D';
