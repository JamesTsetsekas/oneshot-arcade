import {useState,type CSSProperties} from 'react'
import {Icon,Sigil} from './icons'
import {locations,classes,keys,ends,slots,affixes,attributes,statHelp,rolls,passives,passiveInfo,caps,capInfo,rarity,tints,icons,species,type Item} from './content'
import {Game, type Save} from './game'
const potions=['Life • Restore 55%','Focus • Refill','Cleanse • Refresh steps and remove slow','Tonic • +45% Ward for 16s']
const panels=['inventory','skills','character','journal']
const menuIcons=['bag','sun','person','book']
export const shortcuts=['i','k','c','j']
const color=(c:string)=>({'--tint':c} as CSSProperties)
const fmt=(n:number)=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
const title=(s:string)=>s[0].toUpperCase()+s.slice(1)
export function Atlas({g,large=false}:{g:Game,large?:boolean}){
 const s=g.s,p=s.p,w=large?352:160,r=large?8:6.4
 const X=(x:number,y:number)=>w/2+((x-p.x)+(y-p.y))*r*.707
 const Y=(x:number,y:number)=>w/2+((x-p.x)-(y-p.y))*r*.707
 const len=Math.min(ends[s.z]+1,g.z.seen)
 return <svg width={w} height={w} className="atlas" viewBox={'0 0 '+w+' '+w}>
 <g transform={'translate('+X(0,0)+','+Y(0,0)+') rotate(45)'} stroke="#857658" fill="#24252a">
 <rect x={-6.6*r} width={13.2*r} y={-len*r} height={(len+6.6)*r}/>
 {[-5,-3,-1,1,3,5].map(i=><path key={i} stroke="#433f39" strokeDasharray="1 5" d={'M'+i*r+' '+-len*r+'v'+(len+6)*r}/>)}
 <path d={'M0 '+-len*r+'V'+6*r} strokeDasharray="3 6" fill="none"/>
 </g>
 {g.z.objects.filter(o=>o.y<=len&&g.visible(o)&&!o.item).map((o,i)=><rect key={i} x={X(o.x,o.y)-3.5} y={Y(o.x,o.y)-3.5} width={7} height={7} fill={o===g.goal?'#ffd346':o.type==='way'||o.type==='shrine'?'#52dede':'#ae9b76'}/>)}
 {g.z.mobs.map(m=>m.hp>0&&m.y<=len&&<circle key={m.id} cx={X(m.x,m.y)} cy={Y(m.x,m.y)} r={m.k>=10?5:2.6} fill="#ff6042"/>)}
 <path transform={'translate('+w/2+' '+w/2+') rotate('+(45+s.a*57.3)+')'} d="M0 -11L7 9L0 5L-7 9Z" fill="#ffefb6" stroke="#2c2117"/>
 </svg>
}
function Orb({v,max,blue=false}:{v:number,max:number,blue?:boolean}){
 return <div className={'orb '+(blue?'blue':'')}><div className="glass"><div className="liquid" style={{height:(v/max*100)+'%'}}/><div className="count"><small>{blue?'Focus':'Life'}</small>{Math.ceil(v)}<em> / {max}</em></div></div><i>◆</i></div>
}
export function Hud({g}:{g:Game}){
 const s=g.s,b=g.boss,stats=g.stats
 return <>
 <div className="location"><Sigil/><div><h3>{locations[s.z]}</h3><small>{s.veteran?'Veteran':'Normal'} <span>◆</span> {s.hunt?'Target Hunt':'Story Expedition'}</small></div></div>
 <div className="compass" onClick={()=>g.open('map')}><Atlas g={g}/><b>N</b><i>Tab</i></div>
 <div className="quest" onClick={()=>g.open('journal')}><small>◆ &nbsp; {s.won?'Act complete':s.hunt?'Target Hunt':'The buried star'}</small>{!s.z&&s.accepted&&!s.won?'Enter the Soot March':g.objective[0]}</div>
 {b&&<div className="boss"><h3>{species[b.k][0]}</h3><div><i style={{width:b.hp/b.max*100+'%'}}/></div><small>{g.z.mobs.some(m=>m.k===12&&m.hp>0)?'Ward active • Break conduits':'Phase '+['','I','II','III'][b.phase]}</small></div>}
 <div className="buffs">{[[g.guard,'Guard'],[g.tonic,'Ward'],[g.haste,'Furnace'],[g.veil,'Veil'],[g.slow,'Slowed'],[g.bless,'Echo']].map(([n,l])=>Number(n)>0?<small key={l}>{l} {Math.ceil(+n)}s</small>:null)}</div>
 {g.channel>0&&<div className="chann">Returning to Ember Refuge • {g.channel.toFixed(1)}</div>}
 <div className="hud">
 <div className="rack belt">{s.belt.map((v,i)=><button key={i} title={potions[i]} onClick={()=>g.use(i)} style={color(['#ff4d3e','#579dfb','#dfecff','#ffbb3f'][i])}><Icon name="bottle"/><kbd>{i+1}</kbd><small>{v}</small></button>)}</div>
 <Orb v={s.hp} max={stats.hp}/>
 <div className="bar">
 <div className="level"><span>Lv. {s.level} &nbsp; {classes[s.hero]}</span><div className="steps" title="Space • Evade">{[0,1,2].map(i=><i className={g.step>=i+1?'charged':''} key={i}/>)}</div><span>{s.hero?'Trace • '+g.z.mobs.filter(m=>m.mark&&m.hp>0).length:'Heat • '+Math.floor(s.heat)}</span></div>
 <div className="rack">{g.book.map((b,i)=><button key={i} className={s.skills[i]?'skill':'skill locked'} style={color(b.color)} onClick={()=>s.skills[i]?g.cast(i,g.aim):g.open('skills')}><Icon name={b.icon}/>{!s.skills[i]&&<aside><Icon name="lock"/></aside>}{g.cd[i]>.01&&<strong>{g.cd[i].toFixed(1)}</strong>}<kbd>{keys[i]}</kbd><div className="tip"><h4>{b.name}</h4>{b.info}<small>{s.skills[i]?b.cost+' Focus  •  '+b.cd+'s':'Learn in Skills'}</small></div></button>)}</div>
 <div className="xp" title={s.xp+' / '+g.threshold+' XP'}><i style={{width:(s.level===20?100:s.xp/g.threshold*100)+'%'}}/></div>
 </div>
 <Orb v={s.focus} max={stats.focus} blue/>
 <div className="rack tools">{panels.map((l,i)=><button title={title(l)} key={i} onClick={()=>g.open(s.won&&i===3?'victory':l)}><Icon name={menuIcons[i]}/><kbd>{shortcuts[i]}</kbd>{((i===1&&s.sp)||(i===2&&s.ap))?<small>+</small>:null}</button>)}</div>
 </div>
 {s.z===0&&!s.accepted&&<div className="hint">Click to move &nbsp; • &nbsp; Click Vesper or press F to speak &nbsp; • &nbsp; Esc for controls</div>}
 {s.z===1&&!s.kills&&<div className="hint">Click a foe to attack &nbsp; • &nbsp; Right click for core skill &nbsp; • &nbsp; Space to evade</div>}
 </>
}
function Gear({it,s}:{it:Item,s:Save}){
 return <div className="card" style={color(tints[it.tier])}><Icon name={!it.slot&&s.hero?'arrow':icons[it.slot]}/><h4>{it.name}</h4><small>{rarity[it.tier]} • {slots[it.slot]} • Lv. {it.level}</small>
 {it.stats.map((n,i)=>n?<div key={i}>+{n} {affixes[i]}</div>:null)}
 {it.temper?<small>Tempered {it.temper} / 3</small>:null}</div>
}
function Items({g}:{g:Game}){
 const [id,set]=useState(-1),[confirm,ask]=useState(-1)
 const s=g.s,smith=g.panel==='smith',stash=g.panel==='stash',list=smith?s.gear:[...s.bag,...(stash?s.stash:[])]
 const it=list.find(it=>it.id===id)||list[0],old=it&&s.gear.find(x=>x.slot===it.slot)
 const inStash=s.stash.includes(it),inBag=s.bag.includes(it)
 const moved=()=>{if(!it||!inStash&&s.stash.length>=60||inStash&&s.bag.length>=60)return g.msg('No more space')
 const a=inStash?s.stash:s.bag,b=inStash?s.bag:s.stash;a.splice(a.indexOf(it),1);b.push(it);g.save()}
 return <>
 <div className="between"><small>{s.gold} Gold &nbsp; ◆ &nbsp; {s.dust} Dust</small><small>{s.bag.length} / 60 carried</small></div>
 <div className="gear">{slots.map((l,i)=>{
  let v=s.gear.find(a=>a.slot===i)
  return <button key={l} title={v?v.name+' • '+v.stats.map((n,i)=>n?'+'+n+' '+affixes[i]:'').filter(Boolean).join(', '):l} style={color(v?tints[v.tier]:'#514c47')} onClick={()=>{if(v&&smith)set(v.id)}}><Icon name={!i&&s.hero?'arrow':icons[i]}/></button>
 })}</div>
 {smith?<p>Select equipped gear to temper. Each item accepts three upgrades.</p>:<>
 <div className="between"><small>Backpack</small><button onClick={()=>{s.bag.sort((a,b)=>b.tier-a.tier||a.slot-b.slot);g.save()}}>Sort</button></div>
 {[s.bag,...(stash?[s.stash]:[])].map((a,j)=><div key={j}>{j===1&&<small>Stash</small>}<div className="grid">{Array.from({length:Math.max(stash?10:20,10*Math.ceil(a.length/10))},(_,i)=>a[i]?<button key={i} className={it===a[i]?'selected':''} onClick={()=>{set(a[i].id);ask(-1)}} style={color(tints[a[i].tier])}><Icon name={!a[i].slot&&s.hero?'arrow':icons[a[i].slot]}/>{a[i].fav&&'★'}</button>:<i key={i}/>)}</div></div>)}
 </>}
 {it?<><div className="cards"><Gear it={it} s={s}/>{!smith&&old&&<div><small>Equipped</small><Gear it={old} s={s}/></div>}</div>
 <div className="actions">
 {smith?<><small>{1+(it.temper||0)} Dust + 15 gold each</small>{[0,1,2].map(i=><button key={i} onClick={()=>g.forge(it,i)}>+{rolls[i]} {affixes[i]}</button>)}</>:<>
 {inBag&&<button className="gold" onClick={()=>g.equip(it)}>Equip</button>}
 {stash&&<button onClick={moved}>{inStash?'Withdraw':'Store'}</button>}
 <button onClick={()=>{it.fav=!it.fav;g.save()}}>{it.fav?'Unpin':'Favorite'}</button>
 {inBag&&!it.fav&&it.tier<3&&<button onClick={()=>{if(it.id===confirm){g.salvage(it);ask(-1)}else ask(it.id)}}>{confirm===it.id?'Confirm':'Salvage'} • {it.tier+1} dust</button>}
 </>}
 </div></>:<p>Empty. Click a coffer or a fallen item to collect it.</p>}
 </>
}
function Skills({g}:{g:Game}){
 let s=g.s,c=s.hero
 return <><div className="between"><small>{s.sp} skill {s.sp===1?'point':'points'}</small><button onClick={()=>g.respec()}>Reset skills & stats • {s.level>8?'40 gold':'free'}</button></div>
 {s.skills.map((n,i)=>{
  let max=i>=13||i===4&&s.hero||i===5&&!s.hero||i===6&&!s.hero?1:3,b=g.book[i],name=b?.name||passives[c][i-7]||caps[c][i-13],info=b?.info||passiveInfo[c][i-7]||capInfo[c][i-13]
  return <div className="node" key={i}><div style={color(b?.color||'#dbb673')}><Icon name={b?.icon||'sun'}/></div><div><h4>{keys[i]&&keys[i]+'  ·  '}{name} <em>{n}/{max}</em></h4><span>{info} {b&&b.power>0&&Math.round(b.power*(1+Math.max(0,n-1)*.24)*100)+'% power'}</span></div><button disabled={!s.sp||n===max} onClick={()=>g.learn(i)}>+</button></div>
 })}
 </>
}
function Controls(){
 return <div className="controls">{[['Move / attack','Click ground / enemy'],['Core skill','Right click'],['Active skills','Q  W  E  R  D'],['Stand / evade','Shift / Space'],['Potions','1 – 4'],['Interact / labels','F / Alt'],['Town gate','Hold T for 2s'],['Inventory / skills','I / K'],['Character / journal','C / J'],['Map / zoom','Tab or M / wheel'],['Pause / resume','Escape']].map(([a,b])=><div key={a} className="between"><span>{a}</span><b>{b}</b></div>)}</div>
}
export function Panel({g,home}:{g:Game,home:()=>void}){
 const s=g.s,t=g.panel,end=t==='victory',pause=t==='pause',die=t==='death',help=t==='tutorial'
 const names:Record<string,string>={way:'Ashway',vendor:'Merchant',smith:'Artificer',quest:'Vesper',death:'Your echo remains',victory:'Act complete',pause:'Paused',tutorial:'The Warden’s path'}
 return <div className="cover" onMouseDown={e=>{if(e.target===e.currentTarget&&!die&&!help)g.open()}}>
 <section className={'panel '+(die||end?'central':'')}>
 <div className="head"><h2>{names[t]||title(t)}</h2>{!die&&!help&&<button onClick={()=>g.open()}>×</button>}</div>
 {panels.includes(t)&&<nav>{panels.map(l=><button className={t===l?'selected':''} key={l} onClick={()=>g.open(l)}>{title(l)}</button>)}</nav>}
 {t==='skills'&&<Skills g={g}/>}
 {['inventory','smith','stash'].includes(t)&&<Items g={g}/>}
 {t==='character'&&<><h3>{classes[s.hero]} • Level {s.level}</h3><p>{s.xp} / {g.threshold} XP &nbsp; • &nbsp; {s.ap} attribute points</p>
 {attributes.map((a,i)=><div key={a} className="between row"><b>{a} {s.attributes[i]}</b><span>{statHelp[i]}</span><button disabled={!s.ap} onClick={()=>{s.ap--;s.attributes[i]++;g.save()}}>+</button></div>)}
 {Object.entries(g.stats).map(([k,v])=><div className="between row" key={k}><span>{title(k)}</span><b>{Math.round(v*10)/10}</b></div>)}
 <div className="row">Durability {s.durability}% • Repair at the Merchant</div></>}
 {(t==='quest'||t==='journal')&&<><small>The buried star</small><p>“The sky fell in silence. Now something under the Archive sings with all the voices we buried.”</p>
 <p>Take the north gate to the Soot March. Light the Ashway and free the Artificer. The Toll-Keeper holds the only road into the crypt.</p>
 <h4>◆ &nbsp; {g.objective[0]}</h4><p>{locations[g.objective[1]]} &nbsp; • &nbsp; Follow the golden arrow.</p>
 {t==='quest'&&<button className="gold" onClick={()=>{s.accepted=true;g.open();g.save()}}>{s.accepted?'Farewell':'Accept the covenant'}</button>}
 {s.unlocked&&<button onClick={()=>g.open('victory')}>Expeditions</button>}</>}
 {t==='way'&&<><p>Travel instantly. Ember Refuge restores Life and Focus.</p>{s.z!==0&&<button className="gold" onClick={()=>g.travelTo(0)}>Ember Refuge</button>}
 {locations.map((name,i)=>i>0&&i<=s.last&&<button key={i} onClick={()=>g.travelTo(i,i===1?(s.hunt===1?26:s.way?12:0):0)}>{name}</button>)}
 {!s.last&&!s.z&&<p>Take the Soot March gate to discover your first route.</p>}
 {s.unlocked&&<button onClick={()=>g.open('victory')}>Expeditions</button>}</>}
 {t==='vendor'&&<><small>{s.gold} gold • belt limit 5</small>{potions.map((p,i)=><div key={p} className="between row">{p} ({s.belt[i]})<button disabled={s.gold<10||s.belt[i]>=5} onClick={()=>g.buy(i)}>10 gold</button></div>)}
 <button disabled={s.gold<15||s.durability===100} onClick={()=>{s.durability=100;s.gold-=15;g.save()}}>Repair all • 15 gold</button></>}
 {die&&<><p>Felled by {s.cause}</p><p>Recover {s.echo?.gold} gold and a temporary life blessing at your Echo. Equipment lost 5% durability.</p><button className="gold" onClick={()=>g.respawn()}>Rise at checkpoint</button></>}
 {end&&<><Sigil/><h3>{s.hunt===1?'The toll is paid':'The Engine falls silent'}</h3><p>{classes[s.hero]} • Level {s.level} • {s.kills} fallen • {fmt(s.record)}</p>
 <small>Veteran unlocked • {s.victories} victories</small>
 <p>Collect your loot before starting another journey. A new route replaces the current world.</p>
 {s.z!==0&&<button onClick={()=>g.travelTo(0)}>Return to the Refuge</button>}
 {[false,true].map(v=><div className="row" key={String(v)}><small>{v?'Veteran':'Normal'}</small><div className="actions">{['New story','Toll hunt','Engine hunt'].map((l,i)=><button key={l} onClick={()=>g.replay([0,1,4][i],v)}>{l}</button>)}</div></div>)}
 <small>Ashfall Covenant • Design, code & art by Astra</small></>}
 {t==='map'&&<div className="central"><h3>{locations[s.z]}</h3><Atlas g={g} large/><p>Gold • Objective &nbsp; Red • Hostiles &nbsp; Cyan • Ashway</p></div>}
 {(pause||help)&&<>{help&&<p>Find Vesper in Ember Refuge. Click an enemy once to keep attacking. Move out of red circles before they fill.</p>}<Controls/>
 {pause&&<div className="options">{(Object.keys(s.settings) as (keyof Save['settings'])[]).map(k=><button key={k} onClick={()=>{s.settings[k]=!s.settings[k];g.save()}}>{title(k)} {s.settings[k]?'on':'off'}</button>)}</div>}
 <div className="actions"><button className="gold" onClick={()=>g.open()}>{help?'Enter Ember Refuge':'Resume'}</button>{pause&&<button onClick={home}>Save & title</button>}</div></>}
 </section></div>
}
export function Start({g,saved,choose,start,when}:{g:Game,saved:boolean,choose:(i:number)=>void,start:(cont:boolean)=>void,when:string}){
 const [replace,set]=useState(false),s=g.s
 return <main><div className="intro">
 <div className="mark"><span/><Sigil/><span/></div><h1>Ashfall</h1><h2>Covenant</h2>
 <div className="rule"><small>Choose your Warden</small></div>
 {classes.map((l,i)=><button key={l} className={'class '+(s.hero===i?'selected':'')} onClick={()=>choose(i)}><Icon name={i?'volley':'mace'}/><div><h3>{l}</h3><span>{i?'Bow & traps   •   Mark and detonate prey':'Mace & shield   •   Turn pain into flame'}</span></div><b>{s.hero===i?'◆':'◇'}</b></button>)}
 <div className="dyes"><small>Mantle</small>{['Oathbound','Moonsteel'].map((l,i)=><button className={s.variant===i?'selected':''} key={l} onClick={()=>{s.variant=i;g.changed()}}>{l}</button>)}</div>
 {saved&&!replace&&<button className="gold start" onClick={()=>start(true)}>Continue <em>{when}</em></button>}
 <button className={saved&&!replace?'start':'start gold'} onClick={()=>saved&&!replace?set(true):start(false)}>{replace?'Replace saved Warden': 'Create Warden'} &nbsp; ›</button>
 {replace&&<button onClick={()=>set(false)}>Cancel</button>}
 </div><div className="tag"><small>Act I &nbsp; ◆ &nbsp; Varrow</small><h3>{classes[s.hero]}</h3></div></main>
}

