import type { Caption } from '../audio/audio';
import type { circleAt } from '../client/field';
import { STEPS, type Game } from '../client/game';
import { bindName, settings } from '../client/settings';
import { ITEMS, type Stack } from '../shared/content/items';
import { RARITIES, R_MASTER, R_PROTO } from '../shared/content/rarity';
import { AMMO_NAMES, weaponStats } from '../shared/content/weapons';
import { angleDelta, clamp, type Vec3 } from '../shared/math';
import type { GameEvent, MatchMode } from '../shared/protocol';
import { heldWeapon, spreadOf } from '../shared/sim/aim';
import { MODE, type PlayerSim } from '../shared/sim/state';
import { iconOf, rarityColor, rarityMark } from './icons';

const el = (cls: string, parent: HTMLElement, tag = 'div'): HTMLElement => { const e = document.createElement(tag); e.className = cls; parent.appendChild(e); return e; };
const mmss = (s: number): string => { const v = Math.max(0, Math.ceil(s)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const stackName = (s: Stack): string => (s.k === 0 ? weaponStats(s.id, s.r).def.name : s.k === 1 ? ITEMS[s.id]!.name : `${AMMO_NAMES[s.id as 0]} ammo`);
const WHERE = ['ahead', 'ahead right', 'right', 'behind right', 'behind', 'behind left', 'left', 'ahead left'];

/** Exact comparison rows shared by the pickup card and the inventory. Positive delta is always better. */
export function statRows(id: number, r: number, vs: Stack | null): { label: string; value: string; d: number }[] {
  const a = weaponStats(id, r), b = vs && vs.k === 0 ? weaponStats(vs.id, vs.r) : null, row = (label: string, value: string, x: number, y: number | undefined, low = false): { label: string; value: string; d: number } => ({ label, value, d: y === undefined || Math.abs(x - y) < Math.abs(y) * 0.012 ? 0 : (x > y) !== low ? 1 : -1 });
  const dmg = (s: typeof a): number => s.damage * s.def.pellets, rl = (s: typeof a): number => (s.def.shellReload ? s.reload * s.mag : s.reload);
  return [row('Damage', a.def.pellets > 1 ? `${Math.round(a.damage * 10) / 10} × ${a.def.pellets}` : String(Math.round(a.damage)), dmg(a), b ? dmg(b) : undefined), row('Per second', String(Math.round(a.bestDps)), a.bestDps, b?.bestDps), row('Magazine', String(a.mag), a.mag, b?.mag), row('Reload', `${rl(a).toFixed(1)} s`, rl(a), b ? rl(b) : undefined, true), row('Range', a.def.projectile ? 'Projectile' : `${a.def.falloff[1]} m`, a.def.falloff[1], b?.def.falloff[1])];
}

/** Imperative HUD: DOM is built once and only changed values are written each frame. */
export class Hud {
  private q: Record<string, HTMLElement> = {}; private last = new Map<HTMLElement, string>(); private mini: HTMLCanvasElement; private comp: HTMLCanvasElement; private slots: HTMLElement[] = []; private f = 0;
  private dirs: { e: HTMLElement; a: number; t: number }[] = []; private nums: { e: HTMLElement; x: number; y: number; z: number; t: number; v: number; id: number }[] = []; private caps = new Map<string, { t: number; e: HTMLElement }>(); private rings: { e: HTMLElement; t: number }[] = [];
  private hitT = 0; private toastT = 0; private bannerT = 0; private cardKey = '?'; private perfT = 0; private hums = 0; private mode: MatchMode = 'solo'; private slotKey = '';

  constructor(readonly root: HTMLElement, readonly g: Game) {
    const mk = (n: string, cls: string, p: HTMLElement = root): HTMLElement => (this.q[n] = el(cls, p));
    mk('storm', 'h-storm'); mk('low', 'h-low'); mk('flash', 'h-flash');
    const top = mk('top', 'h-top'); this.comp = el('h-compass', top, 'canvas') as HTMLCanvasElement; this.comp.width = 880; this.comp.height = 76; mk('banner', 'h-banner', top);
    const tr = mk('tr', 'h-tr'); const mw = el('h-mini', tr); this.mini = el('', mw, 'canvas') as HTMLCanvasElement; this.mini.width = this.mini.height = 330; mk('field', 'h-field', tr); mk('counts', 'h-counts', tr); mk('feed', 'h-feed', tr);
    const vit = mk('vitals', 'h-vitals'); vit.innerHTML = '<div class="row sh"><b class="n1"></b><div class="bar aegis"><i></i><u></u></div><div class="bar reserve"><i></i></div></div><div class="row hp"><b class="n2"></b><div class="bar health"><u></u><i></i></div></div><div class="energy"><i></i></div>';
    const s = (n: string, c: string): void => { this.q[n] = vit.querySelector(c)!; }; s('nsh', '.n1'); s('nhp', '.n2'); s('ae', '.aegis i'); s('aew', '.aegis u'); s('re', '.reserve i'); s('hpb', '.health i'); s('hpl', '.health u'); s('en', '.energy'); s('eni', '.energy i');
    const br = mk('br', 'h-br'); mk('ammo', 'h-ammo', br); const sl = mk('slots', 'h-slots', br); for (let i = 0; i < 5; i++) this.slots.push(el('slot', sl));
    const x = mk('cross', 'h-cross'); x.innerHTML = '<i class="u"></i><i class="d"></i><i class="l"></i><i class="r"></i><b></b><svg class="ring" viewBox="0 0 64 64"><circle cx="32" cy="32" r="27"/><circle class="v" cx="32" cy="32" r="27"/></svg><div class="hm"><i></i><i></i><i></i><i></i></div>'; this.q['ring'] = x.querySelector('.ring')!; this.q['ringv'] = x.querySelector('.ring .v')!; this.q['hm'] = x.querySelector('.hm')!; mk('dirs', 'h-dirs'); mk('vis', 'h-vis');
    mk('prompt', 'h-prompt'); mk('card', 'h-card'); mk('toast', 'h-toast'); mk('caps', 'h-caps'); mk('air', 'h-air'); mk('steps', 'h-steps'); mk('spec', 'h-spec'); mk('pick', 'h-pick'); mk('perf', 'h-perf'); mk('conn', 'h-conn'); mk('nums', 'h-nums'); mk('nav', 'h-nav'); this.show(false); this.restyle();
  }
  private txt(e: HTMLElement, s: string): void { if (this.last.get(e) !== s) { this.last.set(e, s); e.textContent = s; } }
  private html(e: HTMLElement, s: string): void { if (this.last.get(e) !== s) { this.last.set(e, s); e.innerHTML = s; } }
  private vis(e: HTMLElement, on: boolean): void { const s = on ? '' : 'none'; if (e.style.display !== s) e.style.display = s; }
  show(on: boolean): void { this.root.classList.toggle('on', on); }
  restyle(): void { this.root.style.setProperty('--hud', String(settings.hudScale)); this.root.style.setProperty('--cross', settings.crosshair); this.root.classList.toggle('still', settings.reducedMotion); this.root.classList.toggle('soft', settings.reducedFlash); this.slotKey = ''; this.cardKey = '?'; this.last.clear(); }
  reset(mode: MatchMode): void { this.mode = mode; for (const k of ['feed', 'dirs', 'vis', 'nums', 'pick', 'caps', 'banner', 'toast', 'conn']) { this.q[k]!.innerHTML = ''; this.last.delete(this.q[k]!); } this.dirs = []; this.nums = []; this.caps.clear(); this.rings = []; this.slotKey = ''; this.cardKey = '?'; this.bannerT = this.toastT = 0; this.q['banner']!.classList.remove('on'); this.q['toast']!.classList.remove('on'); this.show(true); }

  toast(s: string): void { if (!s) return; this.txt(this.q['toast']!, s); this.q['toast']!.classList.add('on'); this.toastT = 2; }
  connection(s: string): void { this.txt(this.q['conn']!, s ? `${s} Reconnecting.` : ''); }
  banner(title: string, sub: string, tone = ''): void { const b = this.q['banner']!; this.last.delete(b); b.className = `h-banner on ${tone}`; b.innerHTML = `<strong>${esc(title)}</strong><span>${esc(sub)}</span>`; this.bannerT = 4.2; }
  announce(k: string): void {
    const m: Record<string, [string, string, string]> = { 'field-warn': ['The Calmfield moves soon', 'Check your map', 'violet'], 'field-move': ['The Calmfield is closing', 'The Riftstorm advances', 'violet'], capsule: ['Supply capsule falling', 'Marked on your map', 'gold'], caravan: ['Caravan drone sighted', 'Break its shield for rare cargo', 'gold'], 'caravan-down': ['Caravan drone is down', 'Its cargo is on the ground', 'gold'], final: ['Final field', 'The Calmfield will keep moving', 'violet'], drop: ['The skiff is away', `${bindName('jump')} to jump, ${bindName('map')} for the map`, ''] }; const v = m[k]; if (v) this.banner(...v);
  }
  dead(place: number, by: number): void { this.banner(`Finished ${ordinal(place)}`, by ? `Eliminated by ${this.g.net!.roster.get(by)?.name ?? 'a rival'}` : 'The island won this one', 'coral'); }
  hit(e: Extract<GameEvent, { e: 'hit' }>): void {
    const h = this.q['hm']!; h.className = `hm on ${e.kind.startsWith('head') ? 'head' : e.kind} ${e.kill ? 'kill' : ''}`; h.style.animation = 'none'; void h.offsetWidth; h.style.animation = ''; this.hitT = e.kill ? 0.45 : 0.2;
    if (!settings.damageNumbers) return; const n = this.nums.find((q) => q.id === e.target && q.t < 0.35); if (n) { n.v += e.dmg; n.t = 0; n.e.textContent = String(Math.round(n.v)); if (e.kind.startsWith('head')) n.e.classList.add('head'); if (e.broke) n.e.classList.add('broke'); n.x = e.x; n.y = e.y; n.z = e.z; return; } const d = el(`num ${e.kind.startsWith('head') ? 'head' : e.kind} ${e.broke ? 'broke' : ''}`, this.q['nums']!); d.textContent = String(Math.round(e.dmg)); this.nums.push({ e: d, x: e.x, y: e.y, z: e.z, t: 0, v: e.dmg, id: e.target });
  }
  hurt(e: Extract<GameEvent, { e: 'hurt' }>, yaw: number): void { const f = this.q['flash']!; f.className = `h-flash ${e.broke ? 'broke' : e.cause === 'storm' ? 'st' : ''}`; f.style.animation = 'none'; void f.offsetWidth; f.style.animation = ''; if (e.dx || e.dz) { const a = Math.atan2(e.dx, e.dz), o = this.dirs.find((d) => Math.abs(angleDelta(d.a, a)) < 0.35); if (o) { o.t = 0; o.a = a; } else this.dirs.push({ e: el('dir', this.q['dirs']!), a, t: 0 }); } void yaw; }
  kill(e: Extract<GameEvent, { e: 'kill' }>): void {
    const n = this.g.net!, nm = (id: number): string => `<b class="${id === n.id ? 'me' : ''}">${esc(n.roster.get(id)?.name ?? 'Unknown')}</b>`, how = e.w >= 0 ? `<img src="${iconOf({ k: 0, id: e.w })}" alt="">` : `<em>${({ storm: 'Riftstorm', fall: 'fall', melee: 'melee', heat: 'heat channel', blast: 'wind blast', gun: '' } as Record<string, string>)[e.cause]}</em>`;
    const d = el('k', this.q['feed']!); d.innerHTML = e.killer ? `${nm(e.killer)}${how}${e.head ? '<s>head</s>' : ''}${nm(e.victim)}` : `${nm(e.victim)}<em>lost to the ${({ storm: 'Riftstorm', fall: 'drop', heat: 'heat channel' } as Record<string, string>)[e.cause] ?? 'island'}</em>`; if (e.killer === n.id || e.victim === n.id) d.classList.add('mine'); setTimeout(() => d.remove(), 7000); while (this.q['feed']!.children.length > 5) this.q['feed']!.firstChild!.remove();
    if (e.killer === n.id) this.banner(`Eliminated ${n.roster.get(e.victim)?.name ?? ''}`, `${Math.round(e.dist)} m${e.head ? ', head shot' : ''}`, 'gold'); else if (e.assist.includes(n.id)) this.toast(`Assist on ${n.roster.get(e.victim)?.name ?? 'a rival'}`);
  }
  got(s: Stack, n: number): void { const d = el('p', this.q['pick']!); d.innerHTML = `<img src="${iconOf(s)}" alt="">${s.k === 2 ? '' : rarityMark(s.r)}<span>${s.k === 0 ? `${RARITIES[s.r]!.name} ` : ''}${stackName(s)}${s.k === 0 ? '' : ` +${n}`}</span>`; setTimeout(() => d.remove(), 2600); while (this.q['pick']!.children.length > 4) this.q['pick']!.firstChild!.remove(); }
  caption(c: Caption, yaw: number, p: Vec3): void {
    const a = angleDelta(yaw, Math.atan2(c.x - p.x, c.z - p.z)), sec = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8, near = c.dist < 4;
    if (settings.captions) { const text = `${c.text}${near ? ' nearby' : `, ${WHERE[sec]!}`}`; let o = this.caps.get(text); if (!o) { if (this.caps.size > 4) { const k = this.caps.keys().next().value!; this.caps.get(k)!.e.remove(); this.caps.delete(k); } o = { t: 0, e: el('c', this.q['caps']!) }; o.e.textContent = text; this.caps.set(text, o); } o.t = 0; }
    // Visual sound deliberately reports only a 45 degree sector and a category.
    if (settings.visualSound && !near) { const k = `${c.cue}${sec}`; if (this.rings.some((r) => r.e.dataset['k'] === k && r.t < 0.5)) return; const e = el(`vs ${c.cue}`, this.q['vis']!); e.dataset['k'] = k; e.style.transform = `rotate(${sec * 45}deg)`; e.innerHTML = '<i></i>'; this.rings.push({ e, t: 0 }); }
  }
  hum(b: Vec3, yaw: number, p: Vec3): void { const now = performance.now(); if (now - this.hums < 2600 || !(settings.captions || settings.visualSound)) return; this.hums = now; this.caption({ text: 'Chest hum', cue: 'loot', x: b.x, z: b.z, dist: Math.max(5, Math.hypot(b.x - p.x, b.z - p.z)) }, yaw, p); }

  update(dt: number, t: number, s: PlayerSim | null, fld: ReturnType<typeof circleAt> | null): void {
    const g = this.g, n = g.net!, q = this.q; this.f++; const yaw = g.heading();
    // Vitals follow the watched player while spectating.
    const vv = s ? [s.hp, s.aegis, s.reserve] : n.viewVitals; this.vis(q['vitals']!, !!vv);
    if (vv) { const [hp, ae, re] = vv as [number, number, number]; this.txt(q['nhp']!, String(Math.ceil(hp))); this.txt(q['nsh']!, String(Math.round(ae + re))); q['hpb']!.style.width = `${hp}%`; q['hpl']!.style.width = `${hp}%`; q['ae']!.style.width = `${ae * 2}%`; q['re']!.style.width = `${re * 2}%`; q['aew']!.style.width = s && ae < 50 && s.aegisDelay > 0 ? `${(1 - s.aegisDelay / 8) * 100}%` : '0'; q['vitals']!.classList.toggle('crit', hp < 35); q['vitals']!.classList.toggle('rech', !!s && ae < 50 && s.aegisDelay <= 0); q['low']!.style.opacity = String(clamp((40 - hp) / 40, 0, 0.85)); } else q['low']!.style.opacity = '0';
    this.vis(q['en']!, !!s && s.energy < 4.95); if (s) q['eni']!.style.width = `${s.energy * 20}%`; q['storm']!.style.opacity = String(g.inStorm);
    this.weapon(s); this.cross(dt, s); this.focus(s); this.markers(dt, yaw);
    // Counts, clock and field.
    if (n.mode === 'practice') this.html(q['counts']!, '<span><b>Practice Range</b></span>'); else this.html(q['counts']!, `<span><b>${n.alive}</b> alive</span><span><b>${n.kills}</b> eliminated</span>`);
    let fh = '';
    if (n.phase === 'staging' && n.mode === 'solo') fh = `<strong>${mmss(n.phaseEnds - t)}</strong><span>until the skiff leaves. Press ${bindName('ready')} when ready</span>`; else if (n.mode === 'practice') { const p = g.practice, el2 = Math.max(0.6, p.last - p.t0); fh = `<strong>${p.shots ? Math.round((p.hits / p.shots) * 100) : 0}%</strong><span>accuracy. Last burst ${Math.round(p.dmg)} damage, ${Math.round(p.dmg / el2)} per second</span>`; } else if (fld && n.storm) { const far = g.pos && s ? Math.hypot(g.pos.x - n.storm.bx, g.pos.z - n.storm.bz) - n.storm.br : 0; const last = n.storm.phase === n.storm.count - 1; fh = `<strong class="${fld.moving ? 'mv' : ''}">${mmss(fld.left)}</strong><span>${fld.moving ? (last ? 'final collapse' : 'field closing') : 'until the field moves'}${s && far > 0 ? `<em>${Math.round(far)} m to safety</em>` : ''}${g.inStorm > 0.5 ? `<em class="hot">${n.storm.dps} damage per second</em>` : ''}</span>`; }
    this.html(q['field']!, fh); this.air(s, t);
    if (this.f % 2 === 0) { const m = g.mapState(), c = m.me ?? { x: 0, z: 0, yaw: 0 }; g.chart.draw(this.mini, c.x, c.z, s && (s.mode === MODE.SKIFF || s.mode === MODE.FREEFALL) ? 620 : 210, m, false); } else this.compass(yaw);
    // Practice checklist.
    this.vis(q['steps']!, n.mode === 'practice'); if (n.mode === 'practice' && this.f % 10 === 0) this.html(q['steps']!, `<h4>Range course</h4>${STEPS.map(([k, l]) => `<div class="${g.practice.done.has(k) ? 'ok' : ''}"><i></i>${l}</div>`).join('')}`);
    const spec = !s && !g.net?.sim && n.view !== n.id && n.phase !== 'ended'; this.vis(q['spec']!, spec); if (spec) this.html(q['spec']!, `<span>Watching</span><strong>${esc(n.roster.get(n.view)?.name ?? '')}</strong><span><kbd>${bindName('ads')}</kbd> previous <kbd>${bindName('fire')}</kbd> next <kbd>Esc</kbd> leave</span>`);
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) q['toast']!.classList.remove('on'); if (this.bannerT > 0 && (this.bannerT -= dt) <= 0) q['banner']!.classList.remove('on');
    for (const [k, c] of this.caps) if ((c.t += dt) > 2.2) { c.e.remove(); this.caps.delete(k); }
    this.vis(q['perf']!, settings.perf); if (settings.perf && (this.perfT -= dt) <= 0) { this.perfT = 0.4; const st = g.stage; this.txt(q['perf']!, `${Math.round(1000 / g.frameMs)} fps  ${g.frameMs.toFixed(1)} ms  ${st.engine.getRenderWidth()}×${st.engine.getRenderHeight()}  link ${Math.round(n.rtt * 1000)} ms  correction ${(n.lastCorrection * 100).toFixed(1)} cm`); }
  }

  private weapon(s: PlayerSim | null): void {
    const q = this.q, sel = this.g.slot, key = s ? `${sel}|${s.slots.map((k) => (k ? `${k.k}.${k.id}.${k.r}.${k.k === 1 ? k.n : k.n === 0 ? 'e' : ''}` : '-')).join()}` : '';
    this.vis(q['br']!, !!s && s.mode !== MODE.SKIFF); if (!s) return;
    if (key !== this.slotKey) { this.slotKey = key; s.slots.forEach((k, i) => { const e = this.slots[i]!; e.className = `slot ${i === sel ? 'sel' : ''} ${k ? '' : 'empty'}`; e.style.setProperty('--r', k ? rarityColor(k.r) : 'transparent'); e.innerHTML = `<kbd>${bindName(`slot${i + 1}` as 'slot1')}</kbd>${k ? `<img src="${iconOf(k)}" alt="${stackName(k)}">${rarityMark(k.r)}${k.k === 1 ? `<b>${k.n}</b>` : k.n === 0 ? '<b class="dry">0</b>' : ''}` : ''}`; }); }
    const h = s.slots[s.slot], w = heldWeapon(s), inf = this.g.net!.mode === 'practice';
    if (h && w) this.html(q['ammo']!, `<div class="nm">${rarityMark(h.r)}${RARITIES[h.r]!.name} ${w.def.short}</div><div class="ct ${h.n <= w.mag * 0.25 ? 'lowam' : ''}"><strong>${h.n}</strong><span>${inf ? '∞' : s.ammo[w.def.ammo]}</span><em>${AMMO_NAMES[w.def.ammo]}</em></div>`); else if (h) this.html(q['ammo']!, `<div class="nm">${rarityMark(h.r)}${ITEMS[h.id]!.name}</div><div class="ds">${ITEMS[h.id]!.desc}. ${bindName('fire')} to use</div>`); else this.html(q['ammo']!, '<div class="nm mt">Empty hands</div>');
  }
  private cross(dt: number, s: PlayerSim | null): void {
    const q = this.q, x = q['cross']!, w = s ? heldWeapon(s) : null, on = !!s && (s.mode === MODE.FOOT || s.mode === MODE.ZIP || s.mode === MODE.ASCEND || s.mode === MODE.GRAPPLE); this.vis(x, on); if (this.hitT > 0 && (this.hitT -= dt) <= 0) q['hm']!.classList.remove('on'); if (!s || !on) return;
    const px = w ? (Math.tan(spreadOf(s, w)) / Math.tan(this.g.stage.camera.fov / 2)) * (innerHeight / 2) : 5; x.style.setProperty('--g', `${clamp(px, 3, 130).toFixed(1)}px`); x.classList.toggle('scope', !!w && w.def.adsFov < 0.5 && s.ads > 0.7); x.classList.toggle('shot', w?.def.cls === 'Shotgun');
    const sel = s.slots[s.slot]; let k = -1; if (s.useT > 0 && s.useItem >= 0) k = 1 - s.useT / ITEMS[s.useItem]!.useTime; else if (s.charge > 0 && w) k = s.charge / w.charge; else if (s.reloadT > 0 && w) k = 1 - s.reloadT / (w.reload + (w.def.shellReload ? 0.15 : 0)); else if (this.g.holdProgress > 0) k = this.g.holdProgress; void sel; q['ring']!.classList.toggle('on', k >= 0); if (k >= 0) q['ringv']!.style.strokeDashoffset = String(169.6 * (1 - clamp(k, 0, 1)));
  }
  private focus(s: PlayerSim | null): void {
    const q = this.q, g = this.g, n = g.net!, f = g.focus, key = !s || !f ? '' : `${f.kind}${f.id}|${s.slot}|${s.slots.map((k) => (k ? `${k.k}.${k.id}.${k.r}.${k.n > 0 ? 1 : 0}` : '-')).join()}|${f.kind === 'loot' ? n.loot.get(f.id)?.s.n : ''}`; if (key === this.cardKey) return; this.cardKey = key; const pr = q['prompt']!, cd = q['card']!, E = `<kbd>${bindName('interact')}</kbd>`; this.vis(pr, !!key); this.vis(cd, false); if (!s || !f) return;
    if (f.kind === 'zip') { this.html(pr, `${E}<span>Ride the zipline</span>`); return; } if (f.kind === 'ascender') { this.html(pr, `${E}<span>Take the ascender</span>`); return; }
    if (f.kind === 'box') { const b = n.boxes.get(f.id); if (!b) return; this.html(pr, `${E}<span>Open ${b.type === 'chest' ? (b.vault ? 'vault chest' : 'resonance chest') : b.type === 'locker' ? 'supply locker' : b.type === 'capsule' ? 'supply capsule' : b.type === 'caravan' ? 'caravan cargo' : `${esc(b.label ?? '')}'s cache`}</span>`); return; }
    const l = n.loot.get(f.id); if (!l) return; const it = l.s, fits = g.fits(s, it), cur = s.slots[s.slot] ?? null; this.html(pr, fits ? `${E}<span>Take</span>` : `<small>Hold</small>${E}<span>Swap for ${cur ? stackName(cur) : 'slot'}</span>`);
    this.vis(cd, true); cd.style.setProperty('--r', it.k === 2 ? '#d8cfae' : rarityColor(it.r)); const head = `<header>${it.k === 2 ? '' : rarityMark(it.r)}<div><small>${it.k === 2 ? 'Ammo' : `${RARITIES[it.r]!.name} ${it.k === 0 ? weaponStats(it.id, it.r).def.cls : 'utility'}`}</small><strong>${stackName(it)}${it.k === 0 ? '' : ` × ${it.n}`}</strong></div><img src="${iconOf(it)}" alt=""></header>`;
    if (it.k === 0) { const w = weaponStats(it.id, it.r), vs = cur?.k === 0 ? cur : null; this.html(cd, `${head}<div class="rows">${statRows(it.id, it.r, vs).map((r) => `<div><span>${r.label}</span><b>${r.value}</b><i class="${r.d > 0 ? 'up' : r.d < 0 ? 'dn' : ''}">${r.d > 0 ? 'better' : r.d < 0 ? 'worse' : ''}</i></div>`).join('')}</div><footer><span>${AMMO_NAMES[w.def.ammo]} ammo</span>${it.r === R_MASTER ? `<em>${w.def.masterwork.name}: ${w.def.masterwork.text}</em>` : it.r === R_PROTO ? `<em>${w.def.prototype.name}: ${w.def.prototype.text}</em>` : ''}${vs ? `<span>Compared with ${weaponStats(vs.id, vs.r).def.short}</span>` : ''}</footer>`); } else this.html(cd, `${head}${it.k === 1 ? `<footer><span>${ITEMS[it.id]!.desc}</span></footer>` : ''}`);
  }
  private markers(dt: number, yaw: number): void {
    for (let i = this.dirs.length - 1; i >= 0; i--) { const d = this.dirs[i]!; d.t += dt; if (d.t > 1.4) { d.e.remove(); this.dirs.splice(i, 1); continue; } d.e.style.transform = `rotate(${(angleDelta(yaw, d.a) * 180) / Math.PI}deg)`; d.e.style.opacity = String(Math.min(1, (1.4 - d.t) * 1.6)); }
    for (let i = this.nums.length - 1; i >= 0; i--) { const d = this.nums[i]!; d.t += dt; if (d.t > 0.9) { d.e.remove(); this.nums.splice(i, 1); continue; } const p = this.g.project(d.x, d.y + 0.5 + d.t * (settings.reducedMotion ? 0 : 0.7), d.z); d.e.style.transform = `translate(${p.x + 22}px,${p.y}px) translate(0,-50%) scale(${d.t < 0.08 ? 1.3 : 1})`; d.e.style.opacity = p.on ? String(Math.min(1, (0.9 - d.t) * 3)) : '0'; }
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]!; r.t += dt; if (r.t > 1.5) { r.e.remove(); this.rings.splice(i, 1); } else r.e.style.opacity = String(Math.min(0.9, (1.5 - r.t) * 1.2)); }
  }
  private air(s: PlayerSim | null, t: number): void {
    const a = this.q['air']!, n = this.g.net!, k = n.skiff; if (!s) { this.vis(a, false); return; }
    if (s.mode === MODE.SKIFF && k) { this.vis(a, true); const w = k.open - t; this.html(a, w > 0 ? `<strong>Ramp opens in ${Math.ceil(w)}</strong><span>Look around, press ${bindName('map')} to pick a landing</span>` : `<strong><kbd>${bindName('jump')}</kbd> Jump</strong><span>${bindName('marker')} marks where you are looking. Forced drop in ${Math.max(0, Math.ceil(k.t1 - t))} s</span>`); return; }
    if (s.mode === MODE.FREEFALL || s.mode === MODE.GLIDE) { this.vis(a, true); const alt = Math.max(0, Math.round(this.g.altitude())); this.html(a, `<strong>${alt} m</strong><span>${s.mode === MODE.FREEFALL ? `<kbd>${bindName('sail')}</kbd> open wing-sail. Look down to dive. Opens itself at 48 m` : 'Wing-sail open. Look down to descend faster'}</span>`); return; } this.vis(a, false);
  }
  private compass(yaw: number): void {
    const c = this.comp, x = c.getContext('2d')!, W = c.width, H = c.height, n = this.g.net!, m = this.g.mapState(); x.clearRect(0, 0, W, H); const px = W / ((120 * Math.PI) / 180), at = (a: number): number => W / 2 + angleDelta(yaw, a) * px; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    for (let d = 0; d < 360; d += 15) { const X = at((d * Math.PI) / 180); if (X < 14 || X > W - 14) continue; const e = 1 - Math.abs(X - W / 2) / (W / 2), big = d % 45 === 0; x.globalAlpha = Math.min(1, e * 2.2); x.fillStyle = '#fff3d9'; x.strokeStyle = 'rgba(12,30,35,.75)'; x.lineWidth = 5; x.lineJoin = 'round'; if (big) { const l = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][d / 45]!; x.font = `700 ${l.length === 1 ? 32 : 24}px "Barlow Condensed"`; x.strokeText(l, X, 34); x.fillText(l, X, 34); } else { x.font = '600 18px "Barlow Condensed"'; x.strokeText(String(d), X, 31); x.fillText(String(d), X, 31); } x.fillRect(X - 1, 42, 2, big ? 10 : 6); }
    x.globalAlpha = 1; x.fillStyle = '#e8794f'; x.beginPath(); x.moveTo(W / 2 - 8, 60); x.lineTo(W / 2 + 8, 60); x.lineTo(W / 2, 50); x.fill();
    if (m.me) { const pin = (wx: number, wz: number, col: string, label: string): void => { const X = clamp(at(Math.atan2(wx - m.me!.x, wz - m.me!.z)), 16, W - 16); x.fillStyle = col; x.strokeStyle = '#10262b'; x.lineWidth = 3; x.beginPath(); x.moveTo(X, 58); x.lineTo(X - 9, 46); x.lineTo(X + 9, 46); x.closePath(); x.stroke(); x.fill(); x.font = '600 18px "Barlow Condensed"'; x.lineWidth = 4; x.strokeText(label, X, 74); x.fillText(label, X, 74); }; for (const p of n.pings) pin(p.x, p.z, p.kind === 'capsule' ? '#ffc04a' : '#c79bff', p.kind === 'capsule' ? 'Capsule' : 'Caravan'); if (m.marker) pin(m.marker.x, m.marker.z, '#58ead8', `${Math.round(Math.hypot(m.marker.x - m.me.x, m.marker.z - m.me.z))} m`); }
  }
}
export function ordinal(n: number): string { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`; }
