export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
export function random(seed){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
export const zones=['The Soot March','Hollow Archive','The Star Chamber']
export const classes=['Cinder Vow','Veil Ranger']
export const book={
 'Cinder Vow':[['Iron Litany',0,0.42,2.25,17],['Brand Arc',18,1.8,4.4,33],['Cinder Ring',30,5.5,5.6,52]],
 'Veil Ranger':[['Quickshot',0,.52,8.4,15],['Splinter Volley',18,2,7.3,29],['Ghostline',26,4.4,9.2,48]]
}
export const exit={x:0,z:-13},shrine={x:-4,z:3}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function loot(seed,tier,zone){const r=random(seed);return {name:['Belltower Seal','Vesper Clasp','Ashglass Signet','Halo of Orison'][zone===2?3:Math.floor(r()*3)],power:2+zone*2+tier*3+Math.floor(r()*4),life:3+Math.floor(r()*14)+tier*3,rarity:zone===2?'Inscribed':'Tempered'}}
export class Expedition{
 constructor(seed=7419,job=classes[0],tier=0){Object.assign(this,{seed,job,tier,zone:0,level:1,xp:0,points:0,force:0,vigor:0,bag:[],gear:null,gold:0,dust:0,artificer:false,heat:0,traces:0,stride:0,kills:0,won:false,elapsed:0,events:[],serial:0,clears:0});this.enter(0)}
 get maxHp(){return 115+this.vigor*18+(this.gear?.life||0)}
 get power(){return this.force*3+(this.gear?.power||0)}
 emit(type,more={}){this.events.push({type,...more})}
 enter(zone){Object.assign(this,{zone,x:0,z:6,face:2.18,goal:null,target:null,hp:this.maxHp,focus:80,potions:3,evades:3,charge:0,cd:[0,0,0],lock:0,dash:0,t:0,dead:false,active:false,cleared:false,claimed:false,drops:[],enemies:[],zones:[],interactGoal:false});this.checkpoint=true
 const groups=zone===0?[[3,0,'Husk'],[-1,-4,'Hound'],[5,-5,'Hound'],[-1,-10,'Toll-Keeper']]:zone===1?[[-3,-1,'Scribe'],[3,-2,'Husk'],[5,-7,'Scribe'],[-1,-9,'Hound'],[1,-11,'Vault Sentinel']]:[[0,-6,'Orison Engine']]
 const r=random(this.seed+zone*91);groups.forEach(([x,z,kind],id)=>{const boss=kind==='Orison Engine',heavy=boss||kind.includes('-')||kind.includes('Sentinel'),hp=(boss?360:heavy?115:kind==='Hound'?42:54)*(1+this.tier*.28);this.enemies.push({id,x:x+(r()-.5)*1.4,z:z+(r()-.5)*1.4,kind,boss,heavy,hp,max:hp,size:boss?1.55:heavy?1.16:.7,cd:.6+r()*.7,state:'idle',timer:0,face:0,pattern:0,hit:0})});this.emit('zone')}
 move(x,z){this.target=null;this.goal={x:clamp(x,-11.7,11.7),z:clamp(z,-14,11)};this.interactGoal=false}
 engage(id){this.target=id;this.interactGoal=false}
 stepTo(a,b,s){const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d<.015)return;const f=Math.min(1,s/d);a.x+=dx*f;a.z+=dz*f;a.face=Math.atan2(dx,dz)}
 cast(i,aim){if(this.dead||this.won||this.cd[i]>0||this.lock>0)return false
 const [name,cost,cool,range,damage]=book[this.job][i];if(this.focus<cost){this.emit('notice',{text:'More Focus needed'});return false}
 const living=this.enemies.filter(e=>e.hp>0),nearest=living.sort((a,b)=>dist(a,aim||this)-dist(b,aim||this))[0],ranger=this.job===classes[1];let target=aim||nearest||{x:this.x+Math.sin(this.face),z:this.z+Math.cos(this.face)}
 this.face=Math.atan2(target.x-this.x,target.z-this.z);const hits=living.filter(e=>{if(dist(e,this)>range+e.size*.5)return false;const dot=Math.cos(Math.atan2(e.x-this.x,e.z-this.z)-this.face);return (!ranger&&i===2)||dot>(i===0?.35:i===1?-.15:.93)}).sort((a,b)=>dist(a,target)-dist(b,target))
 this.cd[i]=cool;this.lock=i===2?.36:.2;this.focus-=cost;if(i===0&&hits.length)this.focus=Math.min(100,this.focus+10);this.emit('cast',{i,name,range,x:this.x,z:this.z,face:this.face,ranger,tx:hits[0]?.x??target.x,tz:hits[0]?.z??target.z})
 for(const e of i===0?hits.slice(0,1):hits){const crit=(++this.serial%6===0);const charge=ranger?(i>0?(e.marks||0)*6:0):i>0?Math.round((this.heat||0)*.44):0;const amount=Math.round((damage+this.power+charge)*(crit?1.55:1));if(ranger){if(i>0)e.marks=0;else if(this.stride>=1.8){e.marks=Math.min(3,(e.marks||0)+1);this.stride=0}}e.hp-=amount;if(e.state==='idle')e.state='hunt';e.hit=.22;this.emit('hit',{x:e.x,z:e.z,amount,crit});if(e.hp<=0){this.kills++;this.gold+=e.heavy?18:7;this.xp+=e.heavy?40:21;if(this.xp>=60){this.xp-=60;this.level++;this.points++;this.hp=Math.min(this.maxHp,this.hp+24);this.emit('level')}if(e.heavy){this.drops.push({x:e.x,z:e.z,item:loot(this.seed+this.kills,this.tier,this.zone)});this.emit('drop')}}}
 if(!ranger&&i>0&&hits.length)this.heat=0;
 if(!this.cleared&&this.enemies.every(e=>e.hp<=0)){this.cleared=true;this.emit('clear')}
 return true}
 dodge(aim){if(this.evades<1||this.dash>0||this.dead)return;this.evades--;this.dash=.29;this.target=null;this.lock=0;if(aim&&dist(aim,this)>.15)this.face=Math.atan2(aim.x-this.x,aim.z-this.z);this.goal=null;this.emit('dash',{x:this.x,z:this.z})}
 potion(){if(this.hp<this.maxHp&&this.potions>0&&!this.dead){this.potions--;this.hp=Math.min(this.maxHp,this.hp+65);this.emit('heal')}}
 interact(){if(this.dead||this.won)return;const objects=[...this.drops.map(o=>({o,type:'loot'})),{o:exit,type:'exit'},{o:shrine,type:'shrine'}].sort((a,b)=>dist(a.o,this)-dist(b.o,this));let {o,type}=objects[0];if(dist(o,this)>3){this.emit('notice',{text:'Move closer to interact'});return}
 if(type==='loot'){this.bag.push(o.item);this.drops=this.drops.filter(d=>d!==o);this.emit('pickup',{text:o.item.name});return}
 if(type==='shrine'){this.hp=this.maxHp;this.focus=100;this.potions=3;this.emit('heal');this.emit('camp');return}
 if(!this.cleared){this.emit('notice',{text:'Defeat the remaining guardians'});return}
 for(const d of this.drops)this.bag.push(d.item);this.drops=[]
 if(this.zone===2){this.won=true;this.clears++;this.emit('win')}else{if(this.zone===1)this.artificer=true;this.enter(this.zone+1)}}
 equip(index){if(!this.bag[index])return;const g=this.gear;this.gear=this.bag.splice(index,1)[0];if(g)this.bag.push(g);this.hp=Math.min(this.hp,this.maxHp)}
 salvage(index){const g=this.bag[index];if(!this.artificer||!g||g.rarity==='Inscribed')return false;this.bag.splice(index,1);this.dust=(this.dust||0)+2;return true}
 temper(){if(!this.artificer||!this.gear||this.gold<18||(this.dust||0)<2)return false;this.gold-=18;this.dust-=2;this.gear.power+=3;return true}
 allocate(key){if(this.points&&['vigor','force'].includes(key)){this.points--;this[key]++;if(key==='vigor')this.hp+=18}}
 replay(){this.tier++;this.seed+=119;this.won=false;this.enter(0)}
 tick(dt,input=null){if(this.dead||this.won)return;this.t+=dt;this.elapsed+=dt;this.focus=Math.min(100,this.focus+dt*2.1);this.lock=Math.max(0,this.lock-dt);this.cd=this.cd.map(c=>Math.max(0,c-dt));if(this.evades<3){this.charge+=dt;if(this.charge>=2.8){this.charge=0;this.evades++}}else this.charge=0
 let enemy=this.enemies.find(e=>e.id===this.target&&e.hp>0);this.walk=false
 if(this.dash>0){this.dash-=dt;this.stepTo(this,{x:this.x+Math.sin(this.face),z:this.z+Math.cos(this.face)},15*dt)}
 else if(this.lock===0){if(input){this.target=null;this.goal=null;this.stepTo(this,{x:this.x+input.x,z:this.z+input.z},5.1*dt);this.walk=true}else if(enemy){if(dist(enemy,this)<=book[this.job][0][3]+enemy.size*.34)this.cast(0,enemy);else{this.stepTo(this,enemy,5.1*dt);this.walk=true}}else if(this.goal){if(dist(this,this.goal)<.15){this.goal=null;if(this.interactGoal){this.interactGoal=false;this.interact()}}else{this.stepTo(this,this.goal,5.1*dt);this.walk=true}}}
 if(this.walk)this.stride=(this.stride||0)+5.1*dt;
 this.x=clamp(this.x,-11.7,11.7);this.z=clamp(this.z,-14,11)
 for(const e of this.enemies){if(e.hp<=0)continue;e.hit=Math.max(0,e.hit-dt);e.cd-=dt;if(e.state==='warn'){e.timer-=dt;if(e.timer<=0){for(const a of [e.mark,...(e.extra||[])])this.emit('blast',{...a});if([e.mark,...(e.extra||[])].some(m=>m.lane?Math.abs((this.x-m.x)*Math.cos(m.angle)-(this.z-m.z)*Math.sin(m.angle))<m.radius+.15&&Math.hypot(this.x-m.x,this.z-m.z)<10:dist(this,m)<m.radius+.18)){const amount=(e.boss?22:e.heavy?16:9)+this.tier*2;this.hp=Math.max(0,this.hp-amount);if(this.job===classes[0])this.heat=Math.min(50,(this.heat||0)+12);this.emit('hurt',{amount});if(this.hp===0){this.dead=true;this.killer=e.kind;this.gold=Math.floor(this.gold*.9);this.emit('death');return}}e.state='recover';e.timer=e.heavy?.95:.65}continue}if(e.state==='recover'){e.timer-=dt;if(e.timer<=0)e.state='hunt';continue}
 const d=dist(this,e);if(e.state==='idle'&&d>(e.boss?12:e.heavy?7.2:6.7))continue;e.state='hunt';let ranged=e.kind==='Scribe'||(e.boss&&e.pattern%2===0)
 if(d<(ranged?9:e.size+1.4)&&e.cd<0){e.pattern++;let radius=e.boss?(e.hp<e.max*.5?3.5:2.9):e.heavy?2.35:1.5;e.mark={x:ranged?this.x:e.x+.7*Math.sin(e.face),z:ranged?this.z:e.z+.7*Math.cos(e.face),radius};e.extra=[];if(e.boss&&e.pattern%2===0){const angle=Math.atan2(this.x-e.x,this.z-e.z);e.mark={x:e.x,z:e.z,lane:true,angle,radius:.84};if(e.hp<e.max*.34||this.tier)e.extra.push({...e.mark,angle:angle+Math.PI/2})}else if(e.boss&&e.hp<e.max*.67){e.extra=[-1,1].map(dir=>({x:this.x+dir*3,z:this.z-1,radius:1.42}))}e.state='warn';e.timer=e.boss?1.3:e.heavy?.95:.76;e.wind=e.timer;e.cd=(e.boss&&e.hp<e.max*.5?1.65:2.5);this.emit('warn',{id:e.id});continue}
 if(d>(ranged?5:1.3+e.size*.36)){this.stepTo(e,{x:this.x+Math.sin(e.id*2.4)*.65,z:this.z+Math.cos(e.id*2.4)*.65},dt*(e.kind==='Hound'?3:e.heavy?1.45:2.05))}else e.face=Math.atan2(this.x-e.x,this.z-e.z)
 }}
 snapshot(){const {events,...save}=this;return JSON.parse(JSON.stringify({...save,version:1}))}
 static restore(data){if(data?.version!==1||!classes.includes(data.job)||!Array.isArray(data.enemies))throw Error('Unknown checkpoint');return Object.assign(new Expedition(data.seed,data.job,data.tier),data,{events:[],target:null,goal:null})}
}
