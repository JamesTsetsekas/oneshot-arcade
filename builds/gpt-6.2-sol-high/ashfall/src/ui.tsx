import { useState, useSyncExternalStore } from 'react'
import type { CSSProperties, FormEvent, ReactNode } from 'react'
import { callings, enemies, relicPower, slots, statNames, xpNeeded } from './content.ts'
import type { Calling, Item } from './content.ts'
import type { Save, Settings } from './persistence.ts'
import type { Session } from './session.ts'
import type { Point } from './world.ts'

export type Panel = 'inventory' | 'skills' | 'character' | 'quest' | 'map' | 'pause' | 'settings' | 'controls' | null
export type Bridge = {
  session: Session | null; saved: Save | null; settings: Settings; panel: Panel
  mode: 'menu' | 'create' | 'play'; status: string; error: string | null
  toast: { id: number; text: string }[]; ready: boolean
  subscribe: (fn: () => void) => () => void; version: () => number; refresh: () => void
  setPanel: (p: Panel) => void; start: (name: string, calling: Calling, visage: number, seed: number) => void
  resume: () => void; menu: () => void; create: () => void; changeSettings: (settings: Settings) => void
  save: () => void
}
type Stage = { act: string; task: string; help: string; target?: string | Point }
const keys = ['Q', 'W', 'E', 'R']
const zoneNumbers = { refuge: '00', march: '01', archive: '02', sanctum: '03' }
const iconPaths: Record<string, string> = {
  star: 'M12 1l2.8 8.2L23 12l-8.2 2.8L12 23l-2.8-8.2L1 12l8.2-2.8zM12 7v10M7 12h10',
  cinder: 'M4 20l5-6m4-11 5 4-5 6-5-4zm2 1 3-3 4 3-3 4M5 16l3 2m2 3 4-7m3 5 3-4',
  veil: 'M6 3c8 0 13 5 13 11L6 3l2 16c6 0 10-2 11-5M4 16 21 6m-5 0 5-.9-.8 5',
  arc: 'M4 19C13 17 19 11 20 3 16 8 10 7 5 14m3 5 1 3M3 17l5-4m2 2 8-8',
  shield: 'M12 2l8 4v6c0 5-4 8-8 10-4-2-8-5-8-10V6l8-4zm-1 5v10m-4-5h8',
  sun: 'M12 6l4 6-4 6-4-6 4-6zm0-5v3m0 16v3M1 12h3m16 0h3M4 4l3 3m10 10 3 3m0-16-3 3M7 17l-3 3',
  chain: 'm10 8 3-4a4 4 0 0 1 6 5l-4 4m-1 3-3 4a4 4 0 0 1-6-5l4-4m0 4 6-6',
  flame: 'M12 22c-7-1-9-7-4-12 .5 3 1 3 2 3-1-4 3-7 4-11 1 5 6 8 6 13 0 4-3 7-8 7zm1 0c4-3 2-5 1-7-1 3-5 4-1 7',
  flag: 'M6 22V3m0 2c6-5 7 3 13-1v10c-6 4-7-4-13 0m-3 8h6',
  arrow: 'M3 21 21 3m-7 1 7-1-1 7M5 15l4 4m0-7 4 4',
  moth: 'M12 9c-3-7-8-7-10-5 0 7 3 9 6 9-4 3-2 7 0 7l4-5 4 5c2 0 4-4 0-7 3 0 6-2 6-9-2-2-7-2-10 5zm0 0v10m-3-16 3 4 3-4',
  flask: 'M9 2h6m-5 0v8L5 17c-2 4 3 5 7 5s9-1 7-5l-5-7V2M7 15h10m-5-2v5',
  coat: 'm7 3 5 3 5-3 4 5-4 3v10H7V11L3 8zm4 6h2m-3 4h4',
  boots: 'M8 2h7l-1 11 5 3v4H4v-3l4-3zM4 20v2h15v-2',
  charm: 'M12 6 7 13l5 8 5-8zm-2-5-3 3-1 6m8-9 3 3 1 6',
  bag: 'M6 9h12l2 11H4zm2 0V6a4 4 0 0 1 8 0v3m-6 5h4',
  map: 'M2 5l6-2 8 3 6-2v15l-6 2-8-3-6 2zm6-2v15m8-12v15',
  quest: 'M6 3h12v18H6zm3 5h6m-6 4h6m-6 4h4',
  character: 'M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm-8 18v-2a8 5 0 0 1 16 0v2z',
  gear: 'M10 2h4l1 4 4 1 3 4-2 3-1 4-4 1-3 3-3-3-4-1-1-4-2-3 3-4 4-1 1-4zm2 6a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',
  mouse: 'M12 2c5 0 8 3 8 8v4c0 5-3 8-8 8s-8-3-8-8v-4c0-5 3-8 8-8zm0 0v9M4 10h16',
}
export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconPaths[name] ?? iconPaths.star}/></svg>
}
export const Brand = ({ large = false }: { large?: boolean }) => <div className={'brand' + (large ? ' brand-large' : '')}><span className="seal"><Icon name="star" size={large ? 29 : 17}/></span><span>ASHFALL <em>COVENANT</em></span></div>
const number = (v: number) => Math.max(0, Math.ceil(v))
export function stage(s: Session): Stage {
  const h = s.hero
  if (s.hunt) return { act: 'TARGET HUNT', task: s.huntRewarded ? 'Claim the Engine’s spoils' : 'Hunt the Orison Engine', help: s.huntRewarded ? 'Collect your reward, then press T to return.' : 'Destroy the Star Conduits to break its ward.', target: { x: 0, z: 22 } }
  if (s.zone === 'refuge') {
    if (!h.spoken) return { act: 'THE LAST HEARTH', task: 'Speak to Keeper Vey', help: 'Click the keeper or press F nearby.', target: 'keeper' }
    if (h.complete && h.cleared.includes('sanctum:0')) return { act: 'COVENANT FULFILLED', task: 'Enter the Hunt Gate', help: 'Fight the Engine again, or open Esc to start Veteran.', target: 'hunt' }
    return { act: h.rescued ? 'THE FORGE REKINDLED' : 'THE ROAD TO ORISON', task: 'Leave Ember Refuge', help: s.origin ? 'Press T to return to your expedition.' : 'Follow the road to the frontier gate.', target: s.origin ? 'smith' : 'march' }
  }
  if (s.zone === 'march') {
    if (!h.waypoint) return { act: 'THE ROAD TO ORISON', task: 'Attune the Ashway Shrine', help: 'Follow the old road through the ash.', target: 'ashway' }
    if (!h.cleared.includes('march:13')) return { act: 'THE ROAD TO ORISON', task: 'Defeat the Toll-Keeper', help: 'Dodge marked attacks. Step outside their edges.', target: { x: 0, z: 63 } }
    return { act: 'THE ROAD TO ORISON', task: 'Enter Hollow Archive', help: 'The sealed passage lies beyond the toll gate.', target: 'archive' }
  }
  if (s.zone === 'archive') {
    if (!h.rescued) return { act: 'A LIGHT BELOW', task: 'Free Artificer Solen', help: 'Clear the jailers around the binding cage.', target: 'rescue' }
    if (!h.shortcut) return { act: 'A LIGHT BELOW', task: 'Raise the inner gate', help: 'Find the counterweight lever. Solen is at the refuge.', target: 'shortcut' }
    return { act: 'A LIGHT BELOW', task: 'Open Orison Sanctum', help: 'Defeat the elite guardian in the inner hall.', target: 'sanctum' }
  }
  if (h.cleared.includes('sanctum:0')) return { act: 'COVENANT FULFILLED', task: 'Return with the star-heart', help: 'Collect the spoils before taking the portal.', target: 'return' }
  return { act: 'HEART OF THE FALLEN STAR', task: s.boss?.phase === 2 ? 'Break the three Star Conduits' : 'Defeat the Orison Engine', help: 'Watch the floor. Evade with Space.', target: { x: 0, z: 22 } }
}
function MapView({ s, full = false }: { s: Session; full?: boolean }) {
  const map = s.map, w = 210, h = full ? 329 : 156
  const x = (v: number) => w / 2 + v * (full ? 4.3 : 3.8)
  const y = (v: number) => h - 13 - v * (h - 27) / map.end
  const seen = Math.max(s.hero.explored[s.zone] ?? 0, s.pos.z + 10)
  const goal = stage(s).target
  const target = typeof goal === 'string' ? map.landmarks.find(m => m.id === goal) : goal
  const id = full ? 'big' : 'min'
  return <svg viewBox={'0 0 ' + w + ' ' + h} className="map-drawing" role="img" aria-label={'Discovered map of ' + map.name}>
    <defs>
      <pattern id={id + 'grid'} width="12" height="12" patternUnits="userSpaceOnUse"><path d="M12 0H0v12" fill="none" stroke="#c4b298" opacity=".1" strokeWidth=".65"/></pattern>
      <clipPath id={id + 'seen'}><rect x="0" y={Math.max(0, y(seen))} width={w} height={h}/></clipPath>
    </defs>
    <rect width={w} height={h} fill={'url(#' + id + 'grid)'}/>
    <g clipPath={'url(#' + id + 'seen)'}>
      <path d={map.road.map((p, i) => (i ? 'L' : 'M') + x(p.x) + ',' + y(p.z)).join(' ')} fill="none" stroke="#826b57" strokeWidth="24" strokeLinejoin="round" opacity=".27"/>
      <path d={map.road.map((p, i) => (i ? 'L' : 'M') + x(p.x) + ',' + y(p.z)).join(' ')} fill="none" stroke="#a28b6d" strokeWidth="1.25" strokeDasharray="2.5 3.5" opacity=".79"/>
      {map.blockers.map((p, i) => <path key={i} d={'M' + (x(p.x)-3) + ',' + (y(p.z)+2) + 'l3,-5 3,5z'} fill="#736860" opacity=".59"/>)}
      {s.getLandmarks().map(m => <rect key={m.id} x={x(m.x)-2} y={y(m.z)-2} width="4" height="4" transform={'rotate(45 ' + x(m.x) + ' ' + y(m.z) + ')'} fill={m.kind === 'waypoint' ? '#93cfbd' : '#c8a879'}/>)}
      {s.actors.filter(a => a.hp > 0 && a.active).map(a => <circle key={a.id} cx={x(a.x)} cy={y(a.z)} r={a.elite ? 2.5 : 1.5} fill="#c67562"/>)}
    </g>
    {target ? <circle cx={x(target.x)} cy={y(target.z)} r="5" fill="#eab47b25" stroke="#dbab76" strokeWidth="1" strokeDasharray="2 1"/> : null}
    <path d="M0 -5L3.8 4 0 2.2-3.8 4Z" transform={'translate(' + x(s.pos.x) + ' ' + y(s.pos.z) + ') rotate(' + s.yaw * 180 / Math.PI + ')'} fill="#d6eee1" stroke="#759987" strokeWidth=".55"/>
    <path d="M185 22l3-9 3 9m-3-9v13" fill="none" stroke="#857966" strokeWidth="1"/><text x="188" y="10" textAnchor="middle" fill="#aa9a81" fontSize="7" fontFamily="monospace">N</text>
  </svg>
}
function Orb({ label, value, max, tone }: { label: string; value: number; max: number; tone: string }) {
  return <div className={'orb-group ' + tone}><div className="orb" role="meter" aria-label={label} aria-valuenow={number(value)} aria-valuemin={0} aria-valuemax={number(max)}><div className="orb-liquid" style={{ height: (100 * value / max) + '%' }}/><span>{number(value)}<small>/{number(max)}</small></span></div><b>{label}</b></div>
}
const toolButtons: [Panel, string, string, string][] = [['inventory','bag','I','Satchel'], ['skills','sun','K','Skills'], ['character','character','C','Warden'], ['quest','quest','J','Journal'], ['map','map','M','Map']]
const potions = [['Mend', '#e17a69'], ['Focus', '#80bfd9'], ['Refresh', '#d3cfba'], ['Fortify', '#d1ac65']]
export function Hud({ b, s }: { b: Bridge; s: Session }) {
  const objective = stage(s), boss = s.boss
  const map = s.map, h = s.hero
  const progress = h.level === 20 ? 1 : h.xp / xpNeeded(h.level)
  return <>
    <header className="game-head"><Brand/><div className="head-right"><span className="expedition"><i/> {s.hunt ? 'TARGET HUNT' : h.difficulty.toUpperCase() + ' EXPEDITION'}</span><button onClick={() => b.setPanel('pause')} title="Pause [Esc]" aria-label="Pause"><Icon name="gear" size={17}/></button></div></header>
    <div className="zone-heading"><div className="eyebrow"><span>{zoneNumbers[s.zone]}</span> / {map.subtitle}</div><h1>{map.name}</h1><div className="zone-rule"/></div>
    <aside className="tracker">
      <div className="map-card"><div className="map-cap"><span><Icon name="map" size={14}/> REGION CHART</span><button onClick={() => b.setPanel('map')} aria-label="Open map"><kbd>M</kbd></button></div><MapView s={s}/></div>
      <div className="objective"><p><Icon name="star" size={14}/> {objective.act}</p><h2>{objective.task}</h2><small>{objective.help}</small></div>
    </aside>
    {boss && <div className="boss-head"><div><Icon name="star" size={16}/><span>{boss.kind === 'engine' ? ['THE AWAKENING', 'STARLOCK · WARD ACTIVE', 'THE FRACTURE'][boss.phase - 1] : 'GATEKEEPER OF VARROW'}</span><Icon name="star" size={16}/></div><h2>{enemies[boss.kind].name}</h2><div className="boss-bar"><i style={{width: 100 * boss.hp / boss.max + '%'}}/></div></div>}
    <div className="toasts" aria-live="polite">{b.toast.map(t => <div key={t.id}><Icon name="star" size={12}/>{t.text}</div>)}</div>
    {s.channel > 0 && <div className="channel">OPENING TOWN GATE<span><i style={{width: (1 - s.channel / 2.1) * 100 + '%'}}/></span></div>}
    {s.nearest() && !b.panel && <div className="interact-hint"><kbd>F</kbd> {s.nearest()?.label}</div>}
    <footer className="hud">
      <div className="hud-upper">
        <div className="hud-profile"><span className="class-icon"><Icon name={h.calling} size={23}/></span><div><b>{h.name}</b><small>LEVEL {h.level} <i/> {s.kit.name.toUpperCase()}</small></div></div>
        <div className="combat-dock">
          <Orb label="VITALITY" value={s.hp} max={s.stats.life} tone="red"/>
          <div className="hot-zone">
            <div className="combat-status"><span className="evade-dots">{[0,1,2].map(i => <i key={i} className={i < s.evade ? 'filled' : ''}/>)}</span><kbd>SPACE</kbd><span>EVADE</span>{s.guard > 0 && <span className="buff">GUARD</span>}{s.stance > 0 && <span className="buff">FURNACE</span>}{s.tonic > 0 && <span className="buff">FORTIFIED</span>}{s.cloak > 0 && <span className="buff">VEILED</span>}</div>
            <div className="skills-dock">
              <div className="skill-btn basic" title={s.kit.basic + ' · Left click enemies'} aria-label={s.kit.basic} style={{'--skill': '#e0ba87'} as CSSProperties}><Icon name={h.calling} size={23}/><kbd>LMB</kbd></div>
              {[s.kit.skills[0].id, ...h.keys].map((id, i) => {
                const skill = s.kit.skills.find(o => o.id === id)!
                const cd = s.cooldowns[id] ?? 0, unlocked = i === 0 || h.ranks[id]
                return <button key={i} className={'skill-btn' + (unlocked ? '' : ' locked') + (s.focus < skill.cost ? ' dry' : '')} title={skill.name + (unlocked ? ' · ' + skill.cost + ' Focus' : ' · Train this skill [K]')} aria-label={skill.name} onClick={() => b.setPanel('skills')} style={{'--skill': skill.color} as CSSProperties}><Icon name={skill.icon} size={23}/>{cd > 0 && <span className="cd" style={{height: 100 * cd / skill.cooldown + '%'}}/>}<kbd>{i === 0 ? 'RMB' : keys[i-1]}</kbd></button>
              })}
            </div>
            <div className="xp-line" title={h.xp + ' / ' + xpNeeded(h.level) + ' XP'}><i style={{width: 100 * progress + '%'}}/></div>
          </div>
          <Orb label="FOCUS" value={s.focus} max={s.stats.focus} tone="blue"/>
        </div>
        <div className="belt"><div className="belt-label">{h.calling === 'cinder' ? <><span>HEAT</span><i><b style={{width: s.heat + '%'}}/></i></> : <><span>TRACE</span><small>MOVE TO MARK</small></>}</div><div className="belt-slots">{potions.map(([name, color], i) => <button key={name} onClick={() => {s.potion(i); b.refresh()}} title={name + ' potion'} aria-label={name + ' potion'} style={{'--potion': color} as CSSProperties}><Icon name="flask" size={17}/><kbd>{i+1}</kbd><strong>{h.belt[i]}</strong></button>)}</div></div>
      </div>
      <div className="hud-lower"><div className="currency"><span className="coin">◈</span> {h.gold} <span>GOLD</span><span className="dust">✦</span> {h.dust} <span>DUST</span></div><nav>{toolButtons.map(([p,i,k,t]) => <button key={p} onClick={() => b.setPanel(p)}><Icon name={i} size={13}/>{t}<kbd>{k}</kbd>{p === 'skills' && h.points > 0 && <i className="pip"/>}</button>)}</nav><button className="return-btn" onClick={() => {s.townGate(); b.refresh()}}><kbd>T</kbd> TOWN GATE</button></div>
    </footer>
  </>
}


function Modal({ eyebrow, title, children, close, wide = false }: { eyebrow: string; title: string; children: ReactNode; close?: () => void; wide?: boolean }) {
  return <div className="shade"><section className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
    <div className="dialog-head"><div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2></div>{close && <button className="cross" onClick={close} aria-label="Close">×</button>}</div>
    <div className="dialog-body">{children}</div>
  </section></div>
}
const Action = ({ children, onClick, disabled = false }: { children: ReactNode; onClick?: () => void; disabled?: boolean }) => <button className="action" onClick={onClick} disabled={disabled}>{children}</button>
const slotIcon = { weapon: 'cinder', ward: 'shield', coat: 'coat', boots: 'boots', charm: 'charm' }
const rarityClass = (item: Item) => item.rarity.toLowerCase()
const showValue = (stat: string, n: number) => '+' + n + (stat === 'speed' || stat === 'crit' ? '%' : '')
function ItemDetail({ item, title }: { item: Item; title: string }) {
  return <section className={'item-detail ' + rarityClass(item)}><p className="eyebrow">{title}</p><h3><Icon name={slotIcon[item.slot]}/>{item.name}</h3><p className="rarity">{item.rarity} · {item.slot} · Item level {item.level}</p><ul>{item.affixes.map(a => <li key={a.stat}><span>{statNames[a.stat]}</span><b>{showValue(a.stat, a.value)}</b></li>)}</ul>{item.rarity === 'Relic' && <p className="relic-power">{relicPower[item.slot]}</p>}</section>
}
function Inventory({ s, b, forge }: { s: Session; b: Bridge; forge?: boolean }) {
  const [selected, select] = useState('')
  const [query, filter] = useState('')
  const [stash, setStash] = useState(false)
  const [confirm, ask] = useState(false)
  const group = stash ? s.hero.stash : s.hero.inventory
  const item = group.find(a => a.id === selected)
  const visible = group.filter(a => (a.name + ' ' + a.slot + ' ' + a.rarity).toLowerCase().includes(query.toLowerCase()))
  const equipped = item ? s.hero.equipment[item.slot] : undefined
  const protectedItem = item?.favorite || item?.rarity === 'Relic'
  const act = (fn: () => unknown) => { fn(); b.refresh(); b.save(); ask(false) }
  return <div className="inventory-layout">
    <div><div className="section-cap"><b>WORN GEAR</b><span>{s.hero.durability}% integrity</span></div><div className="equipment-list">{slots.map(slot => {
      const worn = s.hero.equipment[slot]
      return <button key={slot} className={worn ? rarityClass(worn) : ''} onClick={() => {select(worn ? 'equipped:' + slot : ''); ask(false)}} disabled={!worn}><Icon name={slotIcon[slot]} size={20}/><span><small>{slot}</small><b>{worn?.name ?? 'Empty'}</b></span></button>
    })}</div>
    {forge && <div className="forge-tools"><h3>The Tempering Table</h3><p>Add +3 to your weapon’s primary affix. Costs 15 gold and 2 dust.</p><Action disabled={s.hero.gold < 15 || s.hero.dust < 2} onClick={() => act(() => s.temper('weapon'))}>Temper weapon</Action><button className="subaction" onClick={() => act(() => s.repair())} disabled={s.hero.gold < 10 || s.hero.durability === 100}>Repair all · 10 gold</button></div>}</div>
    <div><div className="section-cap"><b>{stash ? 'REFUGE STASH' : 'SATCHEL'}</b><span>{group.length} / 24</span></div>
      <div className="list-tools"><input aria-label="Filter items" value={query} onChange={e => filter(e.target.value)} placeholder="Filter items"/><button onClick={() => act(() => group.sort((a,b) => a.slot.localeCompare(b.slot) || b.level - a.level))}>Sort</button>{s.zone === 'refuge' && <button onClick={() => {setStash(!stash); select(''); ask(false)}}>{stash ? 'Satchel' : 'Stash'}</button>}</div>
      <div className="item-grid">{Array.from({length: 24}, (_,i) => {
        const a = visible[i]
        return a ? <button key={a.id} title={a.name} aria-label={a.name} className={rarityClass(a) + (selected === a.id ? ' selected' : '')} onClick={() => {select(a.id); ask(false)}}><Icon name={slotIcon[a.slot]} size={23}/>{a.favorite && <small>✦</small>}</button> : <span key={i}/>
      })}</div>
      <div className="inventory-money"><b>{s.hero.gold}</b> gold <b>{s.hero.dust}</b> dust</div>
    </div>
    <div className="compare">{item ? <><ItemDetail item={item} title={stash ? 'STASHED' : 'SELECTED'}/>{equipped && <ItemDetail item={equipped} title="EQUIPPED"/>}
      <div className="item-actions">
        {!stash && <Action onClick={() => act(() => {s.equip(item.id); select('')})}>Equip</Action>}
        {s.zone === 'refuge' && <button className="subaction" disabled={(stash ? s.hero.inventory : s.hero.stash).length >= 24} onClick={() => act(() => {s.stashItem(item.id, !stash); select('')})}>{stash ? 'Withdraw' : 'Stash'}</button>}
        <button className="subaction" onClick={() => act(() => {item.favorite = !item.favorite})}>{item.favorite ? 'Unfavorite' : 'Favorite'}</button>
        {forge && !stash && !protectedItem && <button className="subaction danger" onClick={() => ask(true)}>Salvage</button>}
      </div>
      {confirm && <div className="confirm"><p>Destroy {item.name} for dust?</p><Action onClick={() => act(() => {s.salvage(item.id); select('')})}>Confirm salvage</Action><button className="subaction" onClick={() => ask(false)}>Cancel</button></div>}
    </> : selected.startsWith('equipped:') ? <ItemDetail item={s.hero.equipment[selected.slice(9) as Item['slot']]!} title="EQUIPPED"/> : <div className="empty"><Icon name="bag" size={39}/><p>Select an item to inspect and compare it.</p></div>}</div>
  </div>
}
function Skills({ s, b }: { s: Session; b: Bridge }) {
  const h = s.hero
  return <><div className="section-cap"><b>{h.points} SKILL POINT{h.points === 1 ? '' : 'S'} AVAILABLE</b><button className="subaction" onClick={() => {s.respec(); b.refresh(); b.save()}}>Reset ranks · {h.level <= 8 ? 'Free' : '30 gold'}</button></div>
    <div className="skill-tree">{s.kit.skills.map((a, i) => {
      const rank = h.ranks[a.id] ?? 0, equipped = h.keys.indexOf(a.id)
      return <article key={a.id} className="skill-node" style={{'--skill': a.color} as CSSProperties}>
        <div className="node-head"><span className="class-icon"><Icon name={a.icon}/></span><div><p className="eyebrow">{a.tags.join(' · ')}</p><h3>{a.name}</h3></div><kbd>{i === 0 ? 'RMB' : keys[equipped] ?? '—'}</kbd></div>
        <p>{a.description}</p><div className="skill-meta">{a.cost} Focus <b>·</b> {a.cooldown}s cooldown {a.damage > 0 && <><b>·</b> {a.damage} base damage</>}</div>
        <div className="node-foot"><button className="subaction" disabled={h.points < 1 || rank >= 3} onClick={() => {s.train(a.id); b.refresh(); b.save()}}>{rank === 0 && i !== 0 ? 'Learn skill' : 'Raise rank'} <b>{rank}/3</b></button>
          {i > 0 && rank > 0 && <label>Assign <select aria-label={'Assign ' + a.name} value={equipped < 0 ? '' : equipped} onChange={e => {s.assign(a.id, Number(e.target.value)); b.refresh(); b.save()}}><option value="" disabled>—</option>{keys.map((k,i) => <option key={k} value={i}>{k}</option>)}</select></label>}</div>
      </article>
    })}</div></>
}
const bindings = [
  ['Left click', 'Move, engage, or interact'], ['Right click', 'Core skill'], ['Shift + Left click', 'Attack in place'], ['Q / W / E / R', 'Assigned skills'],
  ['Space', 'Evade toward cursor'], ['1 – 4', 'Belt potions'], ['F', 'Interact or loot nearby'], ['Alt', 'Toggle extended loot labels'], ['T', 'Channel town gate'],
  ['I / K / C / J', 'Satchel, skills, warden, journal'], ['M / Tab', 'Region chart'], ['Scroll', 'Zoom'], ['Esc', 'Pause or close panel'],
]
function SettingsView({ b }: { b: Bridge }) {
  return <div className="settings-list"><label>Master volume <input type="range" min="0" max="1" step=".01" value={b.settings.volume} onChange={e => b.changeSettings({...b.settings, volume: +e.target.value})}/></label>
    <label>Reduced motion <input type="checkbox" checked={b.settings.reduced} onChange={e => b.changeSettings({...b.settings, reduced: e.target.checked})}/></label>
    <label>Damage numbers <input type="checkbox" checked={b.settings.numbers} onChange={e => b.changeSettings({...b.settings, numbers: e.target.checked})}/></label></div>
}
function Overlays({ b, s }: { b: Bridge; s: Session }) {
  const close = () => b.setPanel(null)
  const dialogClose = () => {s.dialog = null; b.refresh(); b.save()}
  const h = s.hero
  const [confirmExpedition, confirm] = useState(false)
  if (s.death) return <Modal eyebrow="THE ASH REMEMBERS" title="Oath Interrupted"><p>You fell to {s.death}. Your Echo holds part of your gold and a blessing. Your gear lost 5% integrity.</p><Action onClick={() => {s.respawn(); b.refresh(); b.save()}}>Rise at the last waypoint</Action></Modal>
  if (s.dialog === 'intro') return <Modal eyebrow="EMBER REFUGE · KEEPER VEY" title="The Covenant"><div className="story-icon"><Icon name="star" size={48}/></div><p className="story">“The star beneath Varrow has begun to sing again. Every bell on the frontier answered. Then they went silent.”</p><p>Follow the road north and attune Ashway. Find the Artificer below the toll gate. If the Engine still beats, silence it.</p><div className="inline-controls"><span><kbd>LMB</kbd> Move or attack</span><span><kbd>RMB</kbd> Core skill</span><span><kbd>SPACE</kbd> Evade</span></div><Action onClick={dialogClose}>Swear the covenant <span>↗</span></Action></Modal>
  if (s.dialog === 'forge') return <Modal eyebrow="EMBER REFUGE · ARTIFICER SOLEN" title="The Rekindled Forge" close={dialogClose} wide><Inventory s={s} b={b} forge/></Modal>
  if (s.dialog === 'victory') return <Modal eyebrow="ACT I COMPLETE" title="The Star Falls Silent" close={dialogClose}><div className="story-icon"><Icon name="star" size={53}/></div><p className="story">The Engine is still. For the first time in living memory, the road beyond the hearth belongs to the living.</p><div className="victory-stats"><div><b>{h.level}</b>WARDEN LEVEL</div><div><b>{h.kills}</b>THREATS ENDED</div><div><b>{h.difficulty}</b>DIFFICULTY</div></div><p>Veteran and the Hunt Gate are unlocked. Choose a new expedition from the pause menu or revisit the Engine at the refuge.</p><Action onClick={dialogClose}>Return to the hearth</Action></Modal>
  if (!b.panel) return null
  if (b.panel === 'inventory') return <Modal eyebrow="WARDEN EQUIPMENT" title="The Satchel" close={close} wide><Inventory s={s} b={b}/></Modal>
  if (b.panel === 'skills') return <Modal eyebrow={s.kit.name.toUpperCase()} title="Oath Disciplines" close={close} wide><Skills s={s} b={b}/></Modal>
  if (b.panel === 'character') return <Modal eyebrow={'LEVEL ' + h.level + ' · ' + s.kit.name.toUpperCase()} title={h.name} close={close}><div className="stat-table">{Object.entries(s.stats).map(([stat,value]) => <div key={stat}><span>{statNames[stat as keyof typeof statNames]}</span><b>{value.toFixed(value % 1 ? 1 : 0)}{['crit','speed'].includes(stat) ? '%' : ''}</b></div>)}<div><span>Gear integrity</span><b>{h.durability}%</b></div>{h.huntBest !== null && <div><span>Best target hunt</span><b>{h.huntBest.toFixed(1)}s</b></div>}</div></Modal>
  if (b.panel === 'quest') return <Modal eyebrow="ACT I · THE FALLEN STAR" title="Warden’s Journal" close={close}><h3>{stage(s).task}</h3><p>{stage(s).help}</p><ul className="quest-list">{[[h.spoken,'Accept Keeper Vey’s covenant'], [h.waypoint,'Attune the Ashway Shrine'], [h.cleared.includes('march:13'),'Defeat the Toll-Keeper'], [h.rescued,'Free Artificer Solen'], [h.shortcut,'Raise the inner gate'], [h.cleared.includes('sanctum:0'),'Silence the Orison Engine']].map(([done,text]) => <li key={String(text)} className={done ? 'done' : ''}><span>{done ? '✓' : '◇'}</span>{text}</li>)}</ul></Modal>
  if (b.panel === 'map') return <Modal eyebrow={s.map.subtitle} title={s.map.name} close={close}><div className="full-map"><MapView s={s} full/></div><div className="map-key"><span>◆ You</span><span>◇ Objective</span><span>◆ Waypoint</span></div></Modal>
  if (b.panel === 'settings') return <Modal eyebrow="PREFERENCES" title="Settings" close={() => b.setPanel('pause')}><SettingsView b={b}/></Modal>
  if (b.panel === 'controls') return <Modal eyebrow="WARDEN FIELD GUIDE" title="Controls" close={() => b.setPanel('pause')}><div className="bindings">{bindings.map(([a,z]) => <div key={a}><kbd>{a}</kbd><span>{z}</span></div>)}</div></Modal>
  return <Modal eyebrow="EXPEDITION PAUSED" title={s.map.name} close={close}><div className="pause-actions"><Action onClick={close}>Resume expedition</Action><button className="subaction" onClick={() => b.setPanel('controls')}>Controls</button><button className="subaction" onClick={() => b.setPanel('settings')}>Settings</button>
    {h.complete && <button className="subaction" onClick={() => confirm(!confirmExpedition)}>Begin {s.veteran ? 'Normal' : 'Veteran'} expedition</button>}
    {confirmExpedition && <div className="confirm"><p>Start a new seed with your Warden and gear? Unclaimed ground loot and this expedition’s objectives reset.</p><Action onClick={() => {s.newExpedition(s.veteran ? 'Normal' : 'Veteran'); confirm(false); close(); b.save()}}>Begin expedition</Action></div>}
    <button className="subaction" onClick={b.menu}>Save and return to title</button></div></Modal>
}
function Title({ b }: { b: Bridge }) {
  const [options, setOptions] = useState<'settings' | 'controls' | 'credits' | null>(null)
  const [overwrite, ask] = useState(false)
  return <main className="title-ui"><header className="title-top"><Brand/><span>THE VARROW CHRONICLE</span></header>
    <div className="title-hero"><div className="title-emblem"><Icon name="star" size={61}/></div><p className="eyebrow">ACT I / THE FALLEN STAR</p><h1>Ashfall<br/><em>Covenant</em></h1><div className="title-divider"><span/>◇<span/></div><p className="tagline">Beneath the ash, something still beats.</p>
      {!b.ready ? <p>Reading the oath ledger…</p> : <div className="title-actions">{b.saved && <Action onClick={b.resume}>Continue as {b.saved.hero.name} <span>↗</span></Action>}
        <button className={b.saved ? 'subaction' : 'action'} onClick={() => b.saved ? ask(true) : b.create()}>Create Warden <span>↗</span></button>
        {b.saved && <small>LEVEL {b.saved.hero.level} · {b.saved.hero.difficulty.toUpperCase()} · {new Date(b.saved.timestamp).toLocaleDateString()}</small>}</div>}
      {b.status && <p className="save-status" role="status">{b.status}</p>}
    </div><footer className="title-foot"><span>VARROW FRONTIER <i/> OFFLINE SINGLE PLAYER</span><div><button onClick={() => setOptions('controls')}>Controls</button><button onClick={() => setOptions('settings')}>Settings</button><button onClick={() => setOptions('credits')}>Credits</button></div></footer>
    {overwrite && <Modal eyebrow="OATH LEDGER" title="Create a New Warden" close={() => ask(false)}><p>Swearing a new oath replaces the current Warden in the active slot.</p><Action onClick={b.create}>Create new Warden</Action></Modal>}
    {options === 'settings' && <Modal eyebrow="PREFERENCES" title="Settings" close={() => setOptions(null)}><SettingsView b={b}/></Modal>}
    {options === 'controls' && <Modal eyebrow="WARDEN FIELD GUIDE" title="Controls" close={() => setOptions(null)}><div className="bindings">{bindings.map(([a,z]) => <div key={a}><kbd>{a}</kbd><span>{z}</span></div>)}</div></Modal>}
    {options === 'credits' && <Modal eyebrow="THE VARROW CHRONICLE" title="Credits" close={() => setOptions(null)}><p>Ashfall Covenant is an original Oneshot Arcade action RPG. The world, character models, glyphs, textures, and sounds were created in code for this game.</p><p>Built with Babylon.js, React, TypeScript, and Vite.</p></Modal>}
  </main>
}
function Create({ b }: { b: Bridge }) {
  const [calling, choose] = useState<Calling>('cinder')
  const [name, setName] = useState('Warden')
  const [visage, setVisage] = useState(0)
  const [seed, setSeed] = useState('')
  const submit = (e: FormEvent) => { e.preventDefault(); b.start(name, calling, visage, seed ? (+seed >>> 0) : 4172) }
  return <main className="create-ui"><header className="title-top"><Brand/><button className="subaction" onClick={b.menu}>← Back to title</button></header>
    <form className="create-card" onSubmit={submit}><div className="create-top"><p className="eyebrow">THE OATH LEDGER</p><h1>Create Warden</h1><p>Choose how you will answer the star.</p></div>
      <div className="calling-options">{(['cinder', 'veil'] as Calling[]).map(id => <button type="button" key={id} onClick={() => choose(id)} className={'calling-card ' + id + (calling === id ? ' chosen' : '')} aria-pressed={calling === id}>
        <div className="calling-mark"><Icon name={id} size={56}/></div><p className="eyebrow">{callings[id].role}</p><h2>{callings[id].name}</h2><span>{callings[id].text}</span></button>)}</div>
      <div className="create-fields"><label>WARDEN NAME<input maxLength={24} value={name} onChange={e => setName(e.target.value)}/></label><label>VISAGE <select value={visage} onChange={e => setVisage(+e.target.value)}><option value="0">I</option><option value="1">II</option><option value="2">III</option></select></label><label>WORLD SEED <input type="number" min="0" max="4294967295" placeholder="4172" value={seed} onChange={e => setSeed(e.target.value)}/></label></div>
      <button className="action" type="submit">Enter Ember Refuge <span>↗</span></button>
    </form></main>
}
export function App({ b }: { b: Bridge }) {
  useSyncExternalStore(b.subscribe, b.version)
  if (b.error) return <main className="boot-error"><Brand large/><h1>Unable to enter Varrow</h1><p>{b.error}</p><p>Enable hardware acceleration in desktop Chrome or Edge, then reload.</p><Action onClick={() => location.reload()}>Try again</Action></main>
  if (b.mode === 'menu') return <Title b={b}/>
  if (b.mode === 'create') return <Create b={b}/>
  return b.session && <><Hud b={b} s={b.session}/><Overlays b={b} s={b.session}/></>
}

