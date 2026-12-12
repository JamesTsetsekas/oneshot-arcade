export const heroes=[
 {name:'Suri Vale',title:'Ember Courier',role:'Marksman',color:'#ee8654',range:7.6,hp:610,atk:42,skills:['Ember Lance','Slipstream','Parcel Charge','Redline Delivery'],desc:['Pierce a line for 135 damage.','Dash toward the cursor and restore 45 health.','Blast a targeted area for 155 damage.','A devastating long-range line shot.'],flavor:'A brass longrifle, a lit fuse, and a delivery to make.'},
 {name:'Brannoch',title:'Bastion Mason',role:'Vanguard',color:'#63bca4',range:3.7,hp:930,atk:55,skills:['Fault Hammer','Anchor Rush','Stone Chorus','Citybreaker'],desc:['Slam nearby enemies for 155 damage.','Lunge forward and gain 85 health.','Restore health and strike adjacent foes.','Leap to the target and shatter a wide area.'],flavor:'An ironclad mason who leads the breach with his hammer.'},
 {name:'Ilyra Quill',title:'Archive Exile',role:'Arcanist',color:'#c790e1',range:7.2,hp:650,atk:38,skills:['Linebreak','Fold Space','Violet Sigil','Final Draft'],desc:['Pierce a line for 150 damage.','Blink toward the cursor and heal 45 health.','Inscribe an explosive rune at the cursor.','Unbind an enormous arcane circle.'],flavor:'She writes the last word in violet fire.'}
];
export const items=[{name:'Sunspoke Lens',cost:180,detail:'+14 attack',ico:'bolt'},{name:'Kilnheart',cost:200,detail:'+160 max health',ico:'guard'},{name:'Quiet Index',cost:220,detail:'+30 spell damage',ico:'star'}];
export const laneY=(x,l)=>l*Math.min(1,Math.max(0,(52-Math.abs(x))/17))*(13+Math.cos(x*.075)*1.6);
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
export const thickets=[{x:-13,y:-8,r:3.6},{x:12,y:8,r:3.6},{x:13,y:-8,r:3},{x:-12,y:8,r:3}];
export function sight(s,team,u){if(u.t===team||building(u)||u.type==='boss')return true;let brush=thickets.find(b=>dist(u,b)<b.r);
 return s.units.some(v=>v.t===team&&v.hp>0&&dist(v,u)<(v.type==='ward'?13:v.type==='hero'?18:building(v)?13:9)&&(!brush||v.type==='ward'||dist(v,brush)<brush.r||dist(v,u)<2))}
export function ward(s,u,p){if(!u.wards||u.hp<=0||dist(u,p)>12||Math.abs(p.x)>55||Math.abs(p.y)>23)return false;u.wards--;u.nextWard||=s.time+32;let w=unit(s,'ward',u.t,p.x,p.y,0);w.until=s.time+45;fx(s,'ring',p,p,'#a2f4ca',{radius:3});return true}
export function game(pick=0){let s={time:0,tick:0,id:0,units:[],events:[],kills:[0,0],buff:[0,0],wave:0,result:null,log:[],pick,bossAt:0};
 for(let t=0;t<2;t++){let d=t?1:-1;
 for(let j=0;j<3;j++){let l=j===1?1:-1,k=(pick+j+t)%3;let u=unit(s,'hero',t,d*(j===2?17:11),0,l,k);u.y=laneY(u.x,l)+j*.9;u.bot=t!==0||j!==0;if(!u.bot)s.player=u}
 for(let l of [-1,1]){unit(s,'spire',t,d*23,laneY(23,l),l);unit(s,'seal',t,d*36,laneY(36,l),l);unit(s,'turret',t,d*45,l*5,l)}
 unit(s,'engine',t,d*52,0,0)}
 unit(s,'boss',2,1,1,0);spawn(s,true);return s}
function unit(s,type,t,x,y,lane,kit=0){let h=heroes[kit],stats={hero:[h.hp,h.atk,h.range,5.5],guard:[105,12,1.9,3.4],bolt:[80,15,5.1,3.4],vanguard:[370,34,3,3.25],spire:[790,38,8,0],seal:[570,0,0,0],turret:[570,38,7,0],engine:[1050,0,0,0],boss:[1250,42,5,0],ward:[50,0,0,0]}[type];
 let [hp,atk,range,speed]=stats,u={id:++s.id,type,t,x,y,lane,kit,hp,max:hp,atk,range,speed,cd:0,spell:[0,0,0,0],mana:100,level:1,xp:0,gold:95,cs:0,kills:0,deaths:0,items:[],power:0,wards:type==='hero'?2:0,face:t===1?-1:1};s.units.push(u);return u}
export const building=u=>['spire','seal','turret','engine'].includes(u.type);
export function vulnerable(s,u){let up=(type,lane)=>s.units.some(v=>v.t===u.t&&v.type===type&&v.hp>0&&(lane==null||v.lane===lane));if(u.type==='seal')return !up('spire',u.lane);if(u.type==='turret')return !up('seal',1)||!up('seal',-1);if(u.type==='engine')return !up('turret')&&(!up('seal',1)||!up('seal',-1));return true}
function spawn(s,initial=false){s.wave++;for(let t of [0,1])for(let l of [-1,1]){let d=t?1:-1;let breach=s.units.some(u=>u.type==='seal'&&u.t===1-t&&u.lane===l&&u.hp<=0);
 for(let i=0;i<(breach?5:4);i++){let x=d*((initial?3.8:49)+i*1.15);unit(s,i===4?'vanguard':i<2?'guard':'bolt',t,x,laneY(x,l)+(i%2?1:-.8),l)}}}
export function fx(s,kind,a,b,color,extra={}){s.events.push({kind,x:a.x,y:a.y,tx:b.x,ty:b.y,color,...extra});if(s.events.length>220)s.events.shift()}
function announce(s,msg){s.log.unshift(msg);s.log.length=Math.min(5,s.log.length)}
function hurt(s,a,b,amount){if(b.hp<=0||!vulnerable(s,b)||s.result!==null)return;if(building(b)&&!s.units.some(v=>v.t===a.t&&!building(v)&&v.type!=='hero'&&v.hp>0&&dist(v,b)<10))amount*=.5;
 if(b.type==='hero'&&b.kit===1&&b.fortified>s.time)amount*=.78;
 if(s.buff[a.t]>s.time&&!building(a))amount*=1.3;
 if(a===s.player&&b.type!=='engine')fx(s,'number',b,b,'#ffdfa2',{value:Math.round(amount)});b.hp=Math.max(0,b.hp-amount);b.hit=s.time;b.recall=0;if(b.hp)return;
 fx(s,'burst',b,b,b.t?'#ff946e':'#6fdabd');
 if(b.type==='hero'){b.respawn=s.time+7;b.deaths++;s.kills[a.t]!==undefined&&s.kills[a.t]++;if(a.type==='hero')a.kills++;announce(s,heroes[b.kit].name+' has fallen')}
 if(b.type==='boss'){s.buff[a.t]=s.time+55;s.bossAt=s.time+90;announce(s,'Aether Colossus claimed · siege empowered')}
 if(building(b))announce(s,(b.t?'Ember':'Jade')+' '+b.type+' destroyed');if(b.type==='engine')s.result=a.t;
 if(a.type==='hero'){a.gold+=building(b)?100:b.type==='hero'?80:b.type==='boss'?140:22;if(['bolt','guard','vanguard'].includes(b.type))a.cs++}
 for(let u of s.units)if(u.type==='hero'&&u.hp>0&&u.t===a.t&&dist(u,b)<17){u.xp+=building(b)?90:30;if(u.xp>=u.level*65&&u.level<12){u.xp-=u.level*65;u.level++;u.max+=36;u.hp+=36;u.atk+=4}}}
export function move(s,u,p){if(u.hp<=0)return;u.recall=0;u.target=null;u.attackMove=false;u.dest={x:clamp(p.x,-55,55),y:clamp(p.y,-23,23)}}
function walk(u,p,speed){let d=dist(u,p);if(d<.14)return true;let f=Math.min(1,speed/30/d);if(u.type==='hero'&&u.kit===0)u.heat=Math.min(36,(u.heat||0)+d*f*2);u.x+=(p.x-u.x)*f;u.y+=(p.y-u.y)*f;u.face=p.x>=u.x?1:-1;return false}
export function cast(s,u,i,p){if(s.result!==null||u.hp<=0||!Number.isInteger(i)||i<0||i>3||!Number.isFinite(p.x+p.y))return false;
 let cost=[14,12,23,38][i];if(u.spell[i]>s.time||u.mana<cost)return false;
 u.recall=0;u.spell[i]=s.time+[3.4,6,6.5,18][i];u.mana-=cost;
 let d=dist(u,p)||1,dx=(p.x-u.x)/d,dy=(p.y-u.y)/d,k=u.kit,col=heroes[k].color;
 let end={x:u.x+dx*Math.min(d,i===1?6:13),y:u.y+dy*Math.min(d,i===1?6:13)};
 if(i===1||(i===3&&k===1)){fx(s,'beam',u,end,col);move(s,u,end);u.x=u.dest.x;u.y=u.dest.y;u.dest=null;u.hp=Math.min(u.max,u.hp+(k===1?85:45));if(i===1)return true}
 let line=k!==1&&(i===0||(i===3&&k===0)),len=i===3?25:15,center=k===1?u:end,r=i===3?6.5:4.2;
 if(i===3&&k!==1){
 let dest=line?{x:u.x+dx*len,y:u.y+dy*len}:end;
 fx(s,'tell',line?u:center,dest,col,{radius:line?0:r});
 (s.pending??=[]).push({when:s.time+.64,u,x:u.x,y:u.y,dx,dy,line,dest,center:{x:center.x,y:center.y},radius:r,col});return true}
 if(line)fx(s,'beam',u,{x:u.x+dx*len,y:u.y+dy*len},col,{ult:i===3});else fx(s,'ring',center,center,col,{radius:r});
 if(k===1&&i===2)u.hp=Math.min(u.max,u.hp+90);
 for(let v of s.units){if(v.t===u.t||v.hp<=0)continue;let ax=v.x-u.x,ay=v.y-u.y,f=ax*dx+ay*dy;
 if(line?f>=-1&&f<=len&&Math.abs(ax*dy-ay*dx)<(i===3?2.3:1.6):dist(v,center)<=r){let bonus=0;if(k===2&&!building(v)){v.annotation=(v.annotation||0)|(1<<i);if((v.annotation&5)===5){bonus=45;v.annotation=0}}hurt(s,u,v,([135,0,155,310][i]+u.power+(k===1?20:0)+bonus)*(building(v)?.58:1))}}
 return true}
export const atShop=u=>u.hp>0&&Math.hypot(u.x-(u.t?52:-52),u.y)<7;
export function buy(s,u,i){let it=items[i];if(!it||!atShop(u)||u.gold<it.cost||u.items.length>=6)return false;u.gold-=it.cost;u.items.push(i);if(i===0)u.atk+=14;if(i===1){u.max+=160;u.hp+=160}if(i===2)u.power+=30;return true}
export function recall(s,u){if(u.hp<=0||u.recall)return;u.dest=null;u.target=null;u.recall=s.time+3}
export function step(s){if(s.result!==null)return;s.time=++s.tick/30;if(s.tick%420===0)spawn(s);if(s.tick%5===1){for(let u of s.units)u.seen=[sight(s,0,u),sight(s,1,u)]}if(s.bossAt&&s.time>=s.bossAt){unit(s,'boss',2,1,1,0);s.bossAt=0}
 for(let e of s.pending||[]){if(e.when>s.time||e.done)continue;e.done=true;if(e.u.hp<=0)continue;
 fx(s,e.line?'beam':'ring',e.line?e:e.center,e.dest,e.col,{ult:true,radius:e.radius});
 for(let v of s.units){if(v.t===e.u.t||v.hp<=0)continue;let x=v.x-e.x,y=v.y-e.y,f=x*e.dx+y*e.dy;if(e.line?f>=-1&&f<=25&&Math.abs(x*e.dy-y*e.dx)<2.3:dist(v,e.center)<=e.radius)hurt(s,e.u,v,(310+e.u.power)*(building(v)?.58:1))}}
 if(s.pending)s.pending=s.pending.filter(e=>!e.done);
 for(let u of s.units){if(u.hp<=0){if(u.respawn&&u.respawn<=s.time){u.hp=u.max;u.x=u.t?51:-51;u.y=0;u.respawn=0;u.dest=null;u.target=null;u.mana=100}continue}
 let hero=u.type==='hero';if(hero){u.mana=Math.min(100,u.mana+.12);if(s.tick%30===0){u.gold+=2;u.hp=Math.min(u.max,u.hp+(atShop(u)?70:2))}if(u.recall){if(s.time>=u.recall){u.x=u.t?52:-52;u.y=0;u.recall=0;u.hp=u.max;u.mana=100}continue}}
 if(u.type==='ward'&&s.time>u.until)u.hp=0;if(hero&&u.nextWard&&s.time>=u.nextWard){u.wards++;u.nextWard=u.wards<2?s.time+32:0}if(!u.atk)continue;
 if(u.bot&&hero){if(s.tick%150===u.id%150&&u.wards&&thickets.some(b=>dist(b,u)<6)&&!s.units.some(v=>v.t===u.t&&v.type==='ward'&&dist(v,u)<8))ward(s,u,u);if(atShop(u)&&u.gold>=180)buy(s,u,u.items.length%3);
 if(u.hp<u.max*.19)u.retreat=true;if(u.retreat){if(u.hp>u.max*.78)u.retreat=false;else{walk(u,{x:u.t?52:-52,y:0},u.speed);continue}}}
 if(!u.bot&&hero&&u.dest&&(!u.attackMove||!s.units.some(v=>v.t!==u.t&&v.hp>0&&v.seen?.[u.t]!==false&&vulnerable(s,v)&&dist(u,v)<u.range+.6))){if(walk(u,u.dest,u.speed))u.dest=null;continue}
 let enemy=u.target&&s.units.find(v=>v.id===u.target&&v.hp>0&&v.seen?.[u.t]!==false&&vulnerable(s,v));if(!enemy)u.target=null;
 if(!enemy){let best=Infinity;for(let v of s.units){if(v.t===u.t||v.hp<=0||v.seen?.[u.t]===false||!vulnerable(s,v)||(v.t===2&&u.bot)||(u.type==='boss'&&(!v.hit&&dist(v,u)>3)))continue;
 let d=dist(u,v);if(d>(hero&&u.bot?9.5:u.range+.6))continue;let score=d+(building(u)&&v.type==='hero'?9:0);if(score<best){best=score;enemy=v}}}
 if(enemy&&dist(u,enemy)<=u.range+.65){if(u.cd<=s.time){u.face=enemy.x>=u.x?1:-1;u.cd=s.time+(hero?.87:building(u)?1.12:1.3);fx(s,'shot',u,enemy,u.t===0?'#a8fbd2':u.t===1?'#ff987a':'#de99ff');let hit=u.atk+(u.kit===0&&hero?(u.heat||0):0);u.heat=0;if(hero&&u.kit===1&&enemy.type==='hero')u.fortified=s.time+3;hurt(s,u,enemy,hit);
 if(u.bot&&hero&&enemy.hp>0&&s.time>3){if(enemy.type==='hero'&&s.time>30&&u.mana>64&&u.spell[3]<=s.time)cast(s,u,3,enemy);else if(u.mana>25)cast(s,u,0,enemy)}}continue}
 if(!u.speed)continue;if(enemy&&(u.bot||u.target)){walk(u,enemy,u.speed);continue}
 if(hero&&!u.bot)continue;let dir=u.t?-1:1,goalX=52*dir,core=s.units.find(v=>v.t===1-u.t&&v.type==='turret'&&v.hp>0&&vulnerable(s,v));if(core&&Math.abs(u.x)>36&&u.x*dir>0){walk(u,core,u.speed);continue}
 let nx=dir>0?Math.min(goalX,u.x+2):Math.max(goalX,u.x-2);walk(u,{x:nx,y:laneY(nx,u.lane)+(u.id%3-1)*.65},u.speed)}
 // Nearby allies yield a little space to each other as the formations converge.
 if(s.tick%3===0){let actors=s.units.filter(u=>u.speed&&u.hp>0);for(let i=0;i<actors.length;i++){let a=actors[i];for(let j=i+1;j<actors.length;j++){let b=actors[j];if(a.t!==b.t)continue;let x=b.x-a.x,y=b.y-a.y,d=Math.hypot(x,y),r=(a.type==='hero'||b.type==='hero')?1.95:1;if(d>=r)continue;let n=(r-d)*.23/(d||1);a.x-=x*n;a.y-=y*n;b.x+=x*n;b.y+=y*n}}}
 s.units=s.units.filter(u=>u.hp>0||u.type==='hero'||building(u))}

