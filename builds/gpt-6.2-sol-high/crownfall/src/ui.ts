import { HEROES, ITEMS, TALENTS } from './content.ts';
import type { Hero, Talent } from './content.ts';
import { heroIcon, icon } from './icons.ts';
import { FACTIONS, Match } from './sim.ts';

export const timeText=(value:number)=>Math.floor(Math.max(0,value)/60).toString().padStart(2,'0')+':'+Math.floor(Math.max(0,value)%60).toString().padStart(2,'0');
export const keys=['Q','W','E','R','D','F','4','B'];
export type RecordEntry={hero:string;win:boolean;duration:number;stats:string};
export function archive():RecordEntry[] {
  try {const saved:unknown=JSON.parse(localStorage.getItem('crownfall.history')??'[]');return Array.isArray(saved)?saved.filter(e=>e&&typeof e.hero==='string'&&typeof e.win==='boolean'&&Number.isFinite(e.duration)&&typeof e.stats==='string').slice(0,10):[];}
  catch {return [];}
}
export function save(entry:RecordEntry){
  try {localStorage.setItem('crownfall.history',JSON.stringify([entry,...archive()].slice(0,10)));} catch { /* Optional storage. */ }
}
export const escape=(s:string)=>s.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
export const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T|null;
const sigil=()=>`<span class="seal-logo">${icon('crown')}</span>`;
const close=()=>`<button class="icon-button modal-close" data-action="close" aria-label="Close">${icon('cross')}</button>`;
const anchor=(name:string,text:string,symbol:string)=>`<button class="secondary" data-action="${name}">${icon(symbol)}${text}</button>`;

export function home(){
  return `<div class="cover">
    <div class="cover-top">${sigil()}<div><strong>CROWNFALL</strong><small>THE BROKEN DIADEM</small></div></div>
    <div class="cover-copy">
      <p class="eyebrow"><span></span> THE BROKEN DIADEM</p>
      <h1>Crownfall</h1>
      <p class="lede">Lead the Lumen Guild across a shattered sky-island. Raise a siege and break the Cinder Court’s Crown Engine.</p>
      <button class="primary" data-action="practice">PLAY PRACTICE ${icon('arrow')}</button>
      <div class="cover-links">${anchor('tutorial','Field Tutorial','book')}${anchor('history','Match History','ring')}</div>
    </div>
    <div class="cover-bottom"><i></i><span>3v3</span> &nbsp; / &nbsp; TWO LANES &nbsp; / &nbsp; SOLO WITH BOTS</div>
    <div class="map-caption"><b>THE BROKEN DIADEM</b><small>ISLE OF THE CROWN ENGINE</small></div>
  </div>`;
}
export function draft(selected:Hero,talents:Talent[],tutorial:boolean){
  return `<div class="draft-wrap">
    <div class="draft-top"><button data-action="home" class="secondary">← &nbsp; Return</button><div>${sigil()} <span>CROWNFALL</span></div><span>${tutorial?'FIELD TUTORIAL':'PRACTICE MATCH'}</span></div>
    <section class="draft panel">
      <div class="draft-head"><p class="eyebrow"><span></span> LUMEN GUILD</p><h1>Choose your hero</h1></div>
      <div class="roster">${HEROES.map(h=>`<button type="button" aria-pressed="${selected.id===h.id}" style="--hero:${h.color}" class="hero-card ${selected.id===h.id?'selected':''}" data-hero="${h.id}">
        <span class="hero-emblem">${icon(heroIcon[h.id])}</span><b>${h.name}</b><small>${h.role}</small></button>`).join('')}</div>
      <div class="draft-detail">
        <div class="draft-name" style="--hero:${selected.color}"><div class="hero-emblem">${icon(heroIcon[selected.id])}</div><div><p class="eyebrow">${selected.title}</p><h2>${selected.name}</h2><p><b>${selected.passive}</b> · ${selected.passiveDetail}</p></div></div>
        <div class="draft-skills">${selected.kit.map((s,i)=>`<div><span class="glyph" style="--ink:${selected.color}">${icon(s.icon)}</span><div><strong>${s.name}</strong><p>${s.detail}</p></div><kbd>${keys[i]}</kbd></div>`).join('')}</div>
      </div>
      <div class="draft-foot"><div><p class="eyebrow">SELECT TWO TALENTS</p><div class="talent-picks">${TALENTS.map(t=>`<button class="${talents.includes(t.id)?'selected':''}" data-talent="${t.id}" title="${t.detail}" aria-pressed="${talents.includes(t.id)}">${icon(t.icon)} <span>${t.name}</span>${talents.includes(t.id)?` <kbd>${talents.indexOf(t.id)===0?'D':'F'}</kbd>`:''}</button>`).join('')}</div></div><button class="primary" data-action="start" ${talents.length!==2?'disabled':''}>ENTER THE ISLAND ${icon('arrow')}</button></div>
    </section>
  </div>`;
}
function slot(name:string,symbol:string,key:string,i:number,color:string,detail:string) {
  return `<div class="slot-wrap"><button class="slot" id="slot-${i}" data-slot="${i}" style="--ink:${color}" title="${escape(name+' · '+detail)}" aria-label="${name} (${key})">
    ${icon(symbol)}<span class="cooldown" id="cd-${i}"></span><kbd>${key}</kbd></button>${i<4?`<button class="rank" id="rank-${i}" title="Rank ${name} (Ctrl+${key})" aria-label="Rank ${name}" data-rank="${i}">+</button><div class="pips" id="pips-${i}"></div>`:''}</div>`;
}
export function hud(m:Match,tutorial:boolean){
  const h=m.player.hero!, hero=h.def, ink=hero.color;
  const slots=hero.kit.map((s,i)=>slot(s.name,s.icon,keys[i],i,ink,s.detail));
  h.talents.forEach((id,i)=>{
    const t=TALENTS.find(t=>t.id===id)!;
    slots.push(slot(t.name,t.icon,keys[i+4],i+4,'#9bdecf',t.detail));
  });
  slots.push(slot('Watch Ward','ward','4',6,'#c3aaff','Place a temporary vision ward nearby.'),slot('Recall','ring','B',7,'#9aedf0','Channel to return to the fountain.'));
  return `<div class="hud">
    <div class="hud-brand">${sigil()}<div><strong>CROWNFALL</strong><small>THE BROKEN DIADEM</small></div></div>
    <div class="matchstrip"><div class="faction blue">${icon('shield')}<span>LUMEN</span><b id="t0">0</b></div><div class="clock"><b id="clock">00:00</b><small id="wave">DEPLOYING</small></div><div class="faction red"><b id="t1">0</b><span>CINDER</span>${icon('crown')}</div></div>
    <div class="utility"><button class="icon-button" data-action="help" title="Field manual" aria-label="Field manual">${icon('book')}</button><button id="sound" class="icon-button" data-action="sound" title="Toggle sound" aria-label="Toggle sound">${icon('sound')}</button></div>
    <section class="mission panel"><p class="eyebrow"><span></span> ${tutorial?'FIELD TUTORIAL':'SIEGE DIRECTIVE'}</p><div id="directive"></div><div class="mission-steps"><i id="step-0"></i><i id="step-1"></i><i id="step-2"></i></div></section>
    <div class="right-feed"><div class="objective panel"><span class="objective-icon">${icon('gem')}</span><div><b>Aether Colossus</b><small id="colossus"></small></div><div class="catalysts"><span id="gale" title="Gale Catalyst grants movement speed outside combat"></span><span id="greave" title="Siege Catalyst increases damage to structures"></span></div></div><div id="feed"></div></div>
    <div class="hint" id="hint"></div><div class="center-message" id="center-message" hidden></div>
    <div class="bottom">
      <section class="status panel">
        <div class="profile-head"><div class="portrait" style="--hero:${ink}">${icon(heroIcon[hero.id])}<span id="level">1</span></div><div><small>${hero.title}</small><strong>${hero.name}</strong></div></div>
        <div class="vital hp"><i id="hp-fill"></i><span id="hp-label"></span></div><div class="vital mp"><i id="mp-fill"></i><span id="mp-label"></span></div>
        <div class="xp"><i id="xp-fill"></i></div><div class="status-line"><span id="combatstats"></span><span title="Last hits">${icon('blade')} <b id="cs">0</b></span></div>
      </section>
      <div class="orders"><div class="combat panel">
        <div class="combat-top"><div class="skill-title"><span class="eyebrow">ABILITIES</span><strong id="point"></strong></div><span class="eyebrow talents-label">TALENTS</span><span class="eyebrow trinkets-label">FIELD KIT</span></div>
        <div class="slot-row">${slots.join('')}</div>
        <div class="combat-foot"><div id="inventory"></div><span class="gold">${icon('gold')} <b id="gold">400</b></span><button class="shop-button" data-action="shop">${icon('shop')} <span>SHOP</span> <kbd>P</kbd></button></div>
      </div><div class="control-strip"> <span><kbd>RMB</kbd> Move / Attack</span> <span><kbd>A</kbd> Attack-move</span> <span><kbd>SPACE</kbd> Center</span> <span><kbd>TAB</kbd> Scoreboard</span></div></div>
      <section class="radar panel"><div><span class="eyebrow">TACTICAL MAP</span><button data-action="expand" aria-label="Expand tactical map" title="Expand map (M)">${icon('expand')}</button></div><canvas id="minimap" width="452" height="274" aria-label="Tactical map"></canvas></section>
    </div>
  </div>`;
}
export function shop(m:Match) {
  const h=m.player.hero!;
  const recommended=h.def.range<3?['plate','spoke']:h.def.id==='suri'?['spoke','river']:['index','river'];
  return `<div class="modal-screen"><section class="modal panel">${close()}<p class="eyebrow"><span></span> LUMEN FOUNTAIN</p><h2>The outfitter</h2>
    <p>${m.shop(m.player)?'Equip gear to strengthen your hero.':'Recall to your fountain to buy or sell.'} <span class="gold">${icon('gold')} ${Math.floor(h.gold)}</span></p>
    <div class="shop-grid">${ITEMS.map(i=>`<article><div class="glyph" style="--ink:${i.color}">${icon(i.icon)}</div><div><b>${i.name}</b><small>${i.detail}</small>${recommended.includes(i.id)?'<em>Recommended</em>':''}</div><div class="shop-actions">${h.items.includes(i.id)
      ?`<button data-sell="${i.id}">Sell ${Math.floor(i.cost*.65)}</button>${h.shopLog?.id===i.id&&m.time-h.shopLog.time<=6?`<button data-undo="${i.id}">Undo</button>`:''}`
      :`<button data-buy="${i.id}" ${!m.shop(m.player)||h.gold<i.cost||h.items.length>=6?'disabled':''}>${i.cost} G</button>`}</div></article>`).join('')}</div>
  </section></div>`;
}
export function scoreboard(m:Match){
  return `<div class="modal-screen"><section class="modal panel">${close()}<p class="eyebrow"><span></span> ${timeText(m.time)} ELAPSED</p><h2>Scoreboard</h2>${([0,1] as const).map(team=>`
    <h3 class="${team===0?'blue':'red'}">${FACTIONS[team]} <span>${m.kills[team]} kills · ${m.broken[team]} structures</span></h3>
    <table><thead><tr><th>Hero</th><th>Lv</th><th>K / D / A</th><th>CS</th><th>Damage</th><th>Wards</th><th>Gear</th></tr></thead><tbody>
    ${m.actors.filter(a=>a.hero&&a.team===team).map(a=>{const h=a.hero!;return `<tr><td>${h.def.name}${a===m.player?' · You':''}</td><td>${h.level}</td><td>${h.kills} / ${h.deaths} / ${h.assists}</td><td>${h.cs}</td><td>${Math.floor(h.damage)}</td><td>${h.wardCount}</td><td>${h.items.map(id=>{const i=ITEMS.find(i=>i.id===id)!;return `<span title="${i.name}" class="table-icon">${icon(i.icon)}</span>`;}).join('')}</td></tr>`;}).join('')}</tbody></table>`).join('')}</section></div>`;
}
export function manual(speed:number){
  return `<div class="modal-screen"><section class="modal panel manual">${close()}<p class="eyebrow"><span></span> LUMEN GUILD</p><h2>Field manual</h2>
    <dl><dt>Move and attack</dt><dd>Right-click ground to move or an enemy to attack. Press A and click to attack-move. Press S or H to stop.</dd>
    <dt>Abilities and talents</dt><dd>Q W E R quick-cast toward the cursor. Click an ability and choose a target for aimed cast. Hold Alt with an ability key to preview. Ctrl + ability key spends a skill point. R unlocks at level 6. D and F use talents.</dd>
    <dt>Economy</dt><dd>Land the final blow for gold. Nearby enemy deaths grant experience. B recalls to base. P opens the shop.</dd>
    <dt>Map and vision</dt><dd>4 places a ward where you aim. G pings. Click the minimap to inspect or right-click to move. Space or F1 centers. Y toggles follow. Wheel zooms. Drag with the middle mouse button to pan.</dd>
    <dt>Siege order</dt><dd>Send minions into tower range first. Break one lane’s Seal and both Core Towers, then destroy the Crown Engine. Defeat the Colossus to empower your waves.</dd></dl>
    <div class="manual-foot"><button class="secondary" data-action="close">Resume match</button><div class="speed-buttons" aria-label="Match speed">${[1,2,4].map(n=>`<button class="secondary" data-speed="${n}" aria-pressed="${speed===n}">${n}×</button>`).join('')}</div><button class="secondary" data-action="leave">Leave match</button></div>
  </section></div>`;
}
export function history(){
  const entries=archive();
  return `<div class="modal-screen"><section class="modal panel">${close()}<p class="eyebrow"><span></span> LOCAL RECORD</p><h2>Match history</h2>${entries.length?entries.map(e=>`<div class="timeline"><span>${timeText(e.duration)}</span><b class="${e.win?'blue':'red'}">${e.win?'Victory':'Defeat'}</b><span>${escape(e.hero)}</span><span>${escape(e.stats)}</span></div>`).join(''):'<p>Completed matches will appear here.</p>'}</section></div>`;
}
export function result(m:Match){
  const h=m.player.hero!,win=m.winner===0;
  return `<div class="modal-screen finish"><section class="modal panel"><div class="result-title">${sigil()}<p class="eyebrow">${FACTIONS[m.winner??0]} CONTROL THE DIADEM</p><h2>${win?'Victory':'Defeat'}</h2><p>${h.def.name} · Level ${h.level} · ${timeText(m.time)}</p></div>
    <div class="results-numbers"><div><b>${h.kills} / ${h.deaths} / ${h.assists}</b><small>K / D / A</small></div><div><b>${h.cs}</b><small>LAST HITS</small></div><div><b>${Math.floor(h.damage)}</b><small>HERO DAMAGE</small></div><div><b>${h.wardCount}</b><small>WARDS</small></div></div>
    <div class="result-build"><div><b>Gear</b><span>${h.items.length?h.items.map(id=>ITEMS.find(i=>i.id===id)!.name).join(' · '):'Empty inventory'}</span></div><div><b>Skill ranks</b><span>${h.ranks.map((rank,i)=>keys[i]+' '+rank).join(' · ')}</span></div></div>
    <h3>Final events</h3>${m.timeline.slice(-6).reverse().map(e=>`<div class="timeline"><span>${timeText(e.time)}</span>${e.text}</div>`).join('')}
    <div class="manual-foot"><button class="secondary" data-action="home">Return to menu</button><button class="primary" data-action="practice">PLAY AGAIN ${icon('arrow')}</button></div>
  </section></div>`;
}

