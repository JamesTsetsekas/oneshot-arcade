import { isUtility, itemName, UTILITY, WEAPONS, type UtilityId, type WeaponId } from '../content/weapons';
import { RULES } from '../content/rules';
import type { RosterRow, SelfState, Snapshot, Team } from '../protocol/types';
import type { Settings } from '../client/settings';
import { keyLabel } from '../client/settings';
import { icon } from './icons';
import { MAP_PX, mapImage } from './mapimg';
import { getAnnex, WORLD } from '../map/annex';

const h = (cls: string, parent: HTMLElement, tag = 'div') => { const e = document.createElement(tag); e.className = cls; parent.appendChild(e); return e; };
export interface HudFrame {
  s: Snapshot; self: SelfState | null; view: { x: number; y: number; z: number; yaw: number }; spec: RosterRow | null; first: { mag: number; reserve: number; hp: number; armor: number; helmet: boolean; util: UtilityId[]; weapon: WeaponId | UtilityId } | null; spread: number; fovY: number; scope: number; zoneName: string; prompt: string; act: { label: string; t: number; max: number } | null; blind: number; blindMax: number; fps: number; net: string; dead: boolean; showCross: boolean;
}

/** In-frame HUD: plain DOM writes, no React, so nothing in the interface can stall input or rendering. */
export class Hud {
  root: HTMLElement; private e: Record<string, HTMLElement> = {}; private t = new Map<string, string>(); private radar: CanvasRenderingContext2D; private big: HTMLCanvasElement; private dmg: { a: number; t: number; el: HTMLElement }[] = []; private hitT = 0; private hitK = 0; private pings: { x: number; z: number; y: number; t: number; who: string }[] = []; private pulses: { x: number; z: number; w: number[]; t: number; r: number }[] = [];
  mapOpen = false; private lastSlots = '';
  constructor(parent: HTMLElement, public settings: Settings) {
    this.root = h('hud', parent); const r = this.root, e = this.e;
    e.blind = h('blind', r); e.scope = h('scope', r); e.scope.innerHTML = '<div class="lens"><i class="v"></i><i class="h"></i><b class="m1"></b><b class="m2"></b><b class="m3"></b></div>'; e.hurt = h('hurtv', r); e.dirs = h('dirs', r);
    e.cross = h('cross', r); for (const k of ['t', 'b', 'l', 'r', 'd']) e['c' + k] = h('c ' + k, e.cross); e.hit = h('hitm', r); e.hit.innerHTML = '<i></i><i></i><i></i><i></i>';
    const top = h('top', r); e.aliveL = h('alive l', top); e.scoreL = h('sc l', top); const mid = h('clock', top); e.time = h('time', mid); e.round = h('rnd', mid); e.scoreR = h('sc r', top); e.aliveR = h('alive r', top); e.state = h('state', r);
    const tl = h('tl', r); const c = h('radar', tl, 'canvas') as HTMLCanvasElement; c.width = c.height = 400; this.radar = c.getContext('2d')!; e.zone = h('zone', tl); e.money = h('money', tl);
    e.feed = h('feed', r); e.say = h('say', r); e.caps = h('caps', r);
    const bl = h('bl', r); e.hpbox = h('hpbox', bl); e.hp = h('hp', e.hpbox); const bars = h('bars', e.hpbox); e.hpbar = h('bar', h('track', bars)); e.arbar = h('bar ar', h('track s', bars)); e.arl = h('arl', bars); e.who = h('who', bl);
    const br = h('br', r); e.slots = h('slots', br); const w = (e.wep = h('wep', br)); e.wname = h('wname', w); e.wicon = h('wicon', w, 'img'); e.ammo = h('ammo', w); e.mag = h('mag', e.ammo); e.res = h('res', e.ammo);
    e.prompt = h('prompt', r); e.act = h('act', r); e.actL = h('al', e.act); e.actB = h('ab', h('at', e.act)); e.actT = h('an', e.act); e.banner = h('banner', r); e.spec = h('spec', r); e.hint = h('hint', r); e.radio = h('radio', r); e.toast = h('toast', r); e.dbg = h('dbg', r); e.log = h('dlog', r);
    this.big = h('bigmap', r, 'canvas') as HTMLCanvasElement; this.big.width = this.big.height = 1008; e.marks = h('marks', r);
  }
  private set(k: string, v: string) { if (this.t.get(k) !== v) { this.t.set(k, v); this.e[k].textContent = v; } }
  private html(k: string, v: string) { if (this.t.get(k) !== v) { this.t.set(k, v); this.e[k].innerHTML = v; } }
  private cls(k: string, c: string, on: boolean) { const q = k + '.' + c, v = on ? '1' : ''; if (this.t.get(q) !== v) { this.t.set(q, v); this.e[k].classList.toggle(c, on); } }
  private css(k: string, p: string, v: string) { const q = k + ':' + p; if (this.t.get(q) !== v) { this.t.set(q, v); this.e[k].style.setProperty(p, v); } }
  visible(on: boolean) { this.root.style.display = on ? '' : 'none'; }
  setTeam(t: Team) { this.root.dataset.team = t; }

  frame(f: HudFrame, dt: number) {
    const { s, self } = f, S = this.settings, C = S.cross, rd = s.round, me = s.team, foe: Team = me === 'attack' ? 'defend' : 'attack', prac = rd.phase === 'practice';
    // crosshair: px of the true cone at screen centre
    const px = innerHeight / 2 / Math.tan(f.fovY / 2), sp = Math.tan((f.spread * Math.PI) / 180) * px, gap = C.gap + (C.dynamic ? Math.min(90, sp) : 0); this.css('cross', 'opacity', f.showCross && !f.scope ? '1' : '0');
    this.css('cross', '--g', gap.toFixed(1) + 'px'); this.css('cross', '--l', C.len + 'px'); this.css('cross', '--w', C.thick + 'px'); this.css('cross', '--c', C.color); this.css('cross', '--o', C.outline ? '0 0 0 1px rgba(0,0,0,.75)' : 'none'); this.css('cd', 'display', C.dot ? 'block' : 'none');
    this.css('scope', 'display', f.scope > 0 ? 'block' : 'none'); this.css('scope', '--b', Math.min(14, sp * 0.12).toFixed(1) + 'px');
    // clock
    const armed = rd.phase === 'armed', t = rd.time, m = Math.floor(t / 60), sec = Math.floor(t % 60);
    this.set('time', prac ? '∞' : rd.phase === 'roundEnd' || rd.phase === 'matchEnd' ? '–:––' : armed ? '' : `${m}:${String(sec).padStart(2, '0')}`); this.cls('time', 'low', rd.phase === 'live' && t < 15); this.cls('time', 'armed', armed); this.css('time', '--p', armed ? String(Math.max(0, t / RULES.armedTime)) : '1');
    this.set('round', prac ? 'PRACTICE' : rd.phase === 'buy' ? `BUY · ROUND ${rd.round}` : rd.phase === 'halftime' ? 'SIDES SWAP' : rd.phase === 'warmup' ? 'WARMUP' : armed ? `CIPHER ARMED · ${s.spike.vault}` : `ROUND ${rd.round}`);
    this.set('scoreL', prac ? '' : String(rd.score[me])); this.set('scoreR', prac ? '' : String(rd.score[foe]));
    // damage directions
    this.dmg = this.dmg.filter((d) => { d.t += dt; if (d.t > 1.4) { d.el.remove(); return false; } d.el.style.transform = `rotate(${d.a - f.view.yaw}rad)`; d.el.style.opacity = String(1 - d.t / 1.4); return true; });
    this.hitT = Math.max(0, this.hitT - dt); this.css('hit', 'opacity', this.hitT > 0 ? String(Math.min(1, this.hitT * 8)) : '0'); this.css('hit', '--s', String(1 + this.hitT * 1.6)); void this.hitK;
    const bl = f.blind > 0 ? Math.min(1, f.blind / Math.max(0.9, f.blindMax * 0.45)) : 0; this.css('blind', 'opacity', bl.toFixed(2)); this.cls('blind', 'soft', S.reducedFlash);
    // vitals
    const hp = f.first ? f.first.hp : self?.hp ?? 0, ar = f.first ? f.first.armor : self?.armor ?? 0, hel = f.first ? f.first.helmet : self?.helmet ?? false, on = !!(self || f.first); this.css('hpbox', 'display', on ? '' : 'none'); this.set('hp', String(hp)); this.css('hpbar', 'width', hp + '%'); this.cls('hpbox', 'low', hp <= 30); this.css('arbar', 'width', ar + '%'); this.set('arl', ar > 0 ? `${hel ? 'VEST + HELMET' : 'VEST'} ${ar}` : 'NO ARMOR'); this.css('hurt', 'opacity', on && hp < 45 ? ((45 - hp) / 90).toFixed(2) : '0');
    // weapon
    const w = f.first ? f.first.weapon : self ? cur(self) : null; if (w) { this.set('wname', itemName(w).toUpperCase()); const ic = icon(w, 'flat'); if (this.t.get('wi') !== ic) { this.t.set('wi', ic); (this.e.wicon as HTMLImageElement).src = ic; this.e.wicon.classList.toggle('u', isUtility(w)); } const g = f.first ?? (self ? gun(self) : null); const noAmmo = isUtility(w) || w === 'tool'; this.set('mag', noAmmo ? '' : String(g?.mag ?? 0)); this.set('res', noAmmo ? '' : String(g?.reserve ?? 0)); this.cls('mag', 'low', !noAmmo && (g?.mag ?? 0) <= WEAPONS[w as WeaponId].mag * 0.25); } this.css('wep', 'display', w ? '' : 'none');
    const util = f.first ? f.first.util : self?.arms.util ?? [], slot = self?.arms.slot ?? -1, sk = util.join() + slot + (self?.kit ? 'k' : '') + (self?.spike ? 's' : ''); if (sk !== this.lastSlots) { this.lastSlots = sk; this.e.slots.innerHTML = (self?.spike ? `<div class="sl spike"><img src="${icon('spike')}"/><b>CIPHER</b></div>` : '') + (self?.kit ? '<div class="sl kit"><b>KIT</b></div>' : '') + util.map((u, i) => `<div class="sl ${slot === i + 3 ? 'on' : ''}"><img src="${icon(u)}"/><i>${keyLabel(S.keys[('util' + (i + 1)) as 'util1'])}</i></div>`).join(''); }
    this.set('money', self && (rd.phase === 'buy' || prac) ? '$' + self.money.toLocaleString('en-US') : ''); this.set('zone', f.zoneName.toUpperCase());
    this.set('prompt', f.prompt); this.css('prompt', 'display', f.prompt && !f.act ? '' : 'none');
    this.css('act', 'display', f.act ? '' : 'none'); if (f.act) { this.set('actL', f.act.label); this.css('actB', 'width', Math.min(100, (f.act.t / f.act.max) * 100).toFixed(1) + '%'); this.set('actT', Math.max(0, f.act.max - f.act.t).toFixed(1)); }
    this.html('spec', f.dead ? (f.spec ? `<small>SPECTATING</small><b>${esc(f.spec.name)}</b><span>Click to switch · hold ${keyLabel(S.keys.jump)} to fast-forward</span>` : '<small>ELIMINATED</small>') : ''); this.css('spec', 'display', f.dead ? '' : 'none');
    this.set('hint', rd.phase === 'buy' && self ? `${keyLabel(S.keys.buy)}  buy    ·    Enter  start round` : rd.phase === 'halftime' ? 'Enter  continue' : ''); this.css('hint', 'display', this.t.get('hint') ? '' : 'none');
    this.set('dbg', S.showFps ? `${f.fps.toFixed(0)} fps  ${f.net}` : '');
    this.drawRadar(f, dt); if (this.mapOpen) this.drawBig(f); this.drawMarks(f, dt);
  }
  roster(list: RosterRow[], me: Team, myId: number) {
    const pip = (r: RosterRow, mine: boolean) => `<div class="pip ${r.alive ? '' : 'dead'} ${r.id === myId ? 'me' : ''}"><i style="height:${mine ? r.hp : r.alive ? 100 : 0}%"></i><b>${esc(r.name[0] ?? '')}</b>${mine && r.spike ? '<u></u>' : ''}</div>`;
    const a = list.filter((r) => r.team === me), b = list.filter((r) => r.team !== me); this.html('aliveL', a.map((r) => pip(r, true)).join('')); this.html('aliveR', b.map((r) => pip(r, false)).join(''));
  }
  private blips(x: CanvasRenderingContext2D, f: HudFrame, X: (v: number) => number, Z: (v: number) => number, k: number, names: boolean) {
    const s = f.s, col = s.team === 'attack' ? '#ff9a2b' : '#34d2ff';
    for (const v of s.veils) { x.fillStyle = 'rgba(225,235,240,.42)'; x.beginPath(); x.arc(X(v.x), Z(v.z), v.r * k, 0, 7); x.fill(); } for (const q of s.fires) { x.fillStyle = 'rgba(255,90,20,.7)'; for (const c of q.cells) x.fillRect(X(c[0]) - 0.2 * k, Z(c[2]) - 0.2 * k, 0.42 * k, 0.42 * k); }
    for (const p of this.pulses) { x.fillStyle = `rgba(60,240,215,${0.5 * (1 - p.t / 1.6)})`; for (const w of p.w) { const a = (w * Math.PI) / 4 - Math.PI / 2; x.beginPath(); x.moveTo(X(p.x), Z(p.z)); x.arc(X(p.x), Z(p.z), p.r * k, a - Math.PI / 8, a + Math.PI / 8); x.fill(); } }
    if (s.spike.known && s.spike.state !== 'carried' && s.spike.state !== 'none') { x.fillStyle = '#ff3fa0'; x.save(); x.translate(X(s.spike.x), Z(s.spike.z)); x.rotate(Math.PI / 4); const q = names ? 11 : 9; x.fillRect(-q, -q, q * 2, q * 2); x.restore(); }
    for (const c of s.contacts) { x.fillStyle = `rgba(255,70,60,${1 - c.age / 2.8})`; x.beginPath(); x.arc(X(c.x), Z(c.z), names ? 8 : 9, 0, 7); x.fill(); }
    for (const p of this.pings) { x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(X(p.x), Z(p.z), 6 + (p.t % 1) * 14, 0, 7); x.stroke(); }
    for (const m of s.mates) { const me = f.self && Math.hypot(m.x - f.view.x, m.z - f.view.z) < 0.9; if (me) continue; x.save(); x.translate(X(m.x), Z(m.z)); x.rotate(m.yaw); x.fillStyle = col; x.strokeStyle = 'rgba(0,0,0,.7)'; x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 7.5, 0, 7); x.fill(); x.stroke(); x.beginPath(); x.moveTo(-5, -7); x.lineTo(0, -15); x.lineTo(5, -7); x.fill(); x.restore(); }
    x.save(); x.translate(X(f.view.x), Z(f.view.z)); x.rotate(f.view.yaw); x.fillStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 95, -Math.PI / 2 - 0.78, -Math.PI / 2 + 0.78); x.fill(); x.fillStyle = '#fff'; x.strokeStyle = 'rgba(0,0,0,.8)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, -14); x.lineTo(9, 10); x.lineTo(0, 5); x.lineTo(-9, 10); x.closePath(); x.stroke(); x.fill(); x.restore();
  }
  private drawRadar(f: HudFrame, dt: number) {
    this.pings = this.pings.filter((p) => (p.t += dt) < 6); this.pulses = this.pulses.filter((p) => (p.t += dt) < 1.6);
    const x = this.radar, N = 400, k = 8.6, im = mapImage(); x.save(); x.clearRect(0, 0, N, N); x.beginPath(); x.rect(0, 0, N, N); x.clip(); x.fillStyle = 'rgba(12,16,20,.72)'; x.fillRect(0, 0, N, N); x.translate(N / 2, N * 0.6); x.rotate(-f.view.yaw); x.translate(-f.view.x * k, f.view.z * k); const q = k / MAP_PX; x.drawImage(im, WORLD.x0 * k, -WORLD.z1 * k, im.width * q, im.height * q); this.blips(x, f, (v) => v * k, (v) => -v * k, k, false); x.restore();
  }
  private drawBig(f: HudFrame) { const x = this.big.getContext('2d')!, im = mapImage(), k = MAP_PX; x.clearRect(0, 0, 1008, 1008); x.fillStyle = 'rgba(10,14,18,.92)'; x.fillRect(0, 0, 1008, 1008); x.drawImage(im, 0, 0); const X = (v: number) => (v - WORLD.x0) * k, Z = (v: number) => (WORLD.z1 - v) * k; x.fillStyle = 'rgba(240,246,248,.86)'; x.font = '600 19px "Saira Condensed", sans-serif'; x.textAlign = 'center'; for (const z of getAnnex().zones) if (!z.name.startsWith('Vault')) x.fillText(z.short, Math.max(46, X((z.x0 + z.x1) / 2)), Z((z.z0 + z.z1) / 2) + (z.name === 'Hydro' ? -96 : z.name === 'Turbine' ? 92 : z.name === 'Core' ? 66 : 0)); this.blips(x, f, X, Z, k, true); }
  setMap(on: boolean) { this.mapOpen = on; this.big.style.display = on ? 'block' : 'none'; }
  mapPoint(cx: number, cy: number): { x: number; z: number } | null { const r = this.big.getBoundingClientRect(); if (!this.mapOpen || cx < r.left || cy < r.top || cx > r.right || cy > r.bottom) return null; return { x: WORLD.x0 + ((cx - r.left) / r.width) * 72, z: WORLD.z1 - ((cy - r.top) / r.height) * 72 }; }
  project: (x: number, y: number, z: number) => { x: number; y: number } | null = () => null;
  private drawMarks(f: HudFrame, _dt: number) {
    let out = ''; const sp = f.s.spike, add = (x: number, y: number, z: number, c: string, t: string) => { const p = this.project(x, y, z); if (p) out += `<div class="mk ${c}" style="transform:translate(${p.x.toFixed(0)}px,${p.y.toFixed(0)}px)"><i></i><span>${t}</span></div>`; };
    for (const p of this.pings) add(p.x, p.y + 0.3, p.z, 'ping', `${esc(p.who)} ${Math.hypot(p.x - f.view.x, p.z - f.view.z).toFixed(0)}m`);
    if (sp.known && (sp.state === 'armed' || (sp.state === 'dropped' && f.s.team === 'attack'))) { const d = Math.hypot(sp.x - f.view.x, sp.z - f.view.z); if (d > 3) add(sp.x, sp.y + 0.7, sp.z, 'cy', `${d.toFixed(0)}m`); }
    if (f.s.round.phase === 'live' && f.self?.spike) for (const v of getAnnex().vaults) { const x = (v.x0 + v.x1) / 2, z = (v.z0 + v.z1) / 2, d = Math.hypot(x - f.view.x, z - f.view.z); if (d > 6) add(x, 1.6, z, 'vt', `${v.id} ${d.toFixed(0)}m`); }
    if (this.t.get('mk') !== out) { this.t.set('mk', out); this.e.marks.innerHTML = out; }
  }
  // ---- transient feedback
  hitmark(kill: boolean, head: boolean) { this.hitT = kill ? 0.34 : 0.2; this.e.hit.className = 'hitm' + (kill ? ' kill' : head ? ' head' : ''); }
  hurtFrom(vx: number, vz: number, x: number, z: number) { const el = h('dir', this.e.dirs); this.dmg.push({ a: Math.atan2(x - vx, z - vz), t: 0, el }); if (this.dmg.length > 6) this.dmg.shift()!.el.remove(); }
  kill(k: RosterRow | undefined, v: RosterRow | undefined, a: RosterRow | undefined, w: string, head: boolean, wall: boolean, me: Team, myId: number) {
    const n = (r?: RosterRow) => (r ? `<b class="${r.team === me ? 'ally' : 'foe'} ${r.id === myId ? 'me' : ''}">${esc(r.name)}</b>` : ''); const el = h('kf' + (k?.id === myId ? ' mine' : v?.id === myId ? ' died' : ''), this.e.feed); const img = w === 'spike' ? icon('spike', 'flat') : w === 'fall' ? '' : icon(w as WeaponId, 'flat'); el.innerHTML = `${n(k)}${a ? `<em>+</em>${n(a)}` : ''}${img ? `<img class="${isUtility(w) || w === 'spike' ? 'u' : ''}" src="${img}"/>` : '<em>fell</em>'}${wall ? '<s title="through cover">⟋</s>' : ''}${head ? '<s class="hs">◎</s>' : ''}${n(v)}`; setTimeout(() => el.remove(), 6500); while (this.e.feed.children.length > 6) this.e.feed.firstChild!.remove();
  }
  say(name: string, text: string, own: boolean) { const el = h('sy' + (own ? ' own' : ''), this.e.say); el.innerHTML = `<b>${esc(name)}</b> ${esc(text)}`; setTimeout(() => el.remove(), 6000); while (this.e.say.children.length > 5) this.e.say.firstChild!.remove(); }
  caption(text: string) { if (!this.settings.captions) return; for (const c of Array.from(this.e.caps.children)) if (c.textContent === text) c.remove(); const el = h('cp', this.e.caps); el.textContent = text; setTimeout(() => el.remove(), 2200); while (this.e.caps.children.length > 3) this.e.caps.firstChild!.remove(); }
  banner(kind: 'win' | 'lose' | 'info', title: string, lines: string[], ms: number) { const el = this.e.banner; el.className = 'banner on ' + kind; el.innerHTML = `<h1>${esc(title)}</h1>${lines.map((l) => `<p>${l}</p>`).join('')}`; clearTimeout(this.bt); this.bt = setTimeout(() => (el.className = 'banner'), ms); }
  private bt: ReturnType<typeof setTimeout> | undefined; private tt: ReturnType<typeof setTimeout> | undefined;
  toast(t: string, bad = false) { const e = this.e.toast; e.textContent = t; e.className = 'toast on' + (bad ? ' bad' : ''); clearTimeout(this.tt); this.tt = setTimeout(() => (e.className = 'toast'), 1800); }
  ping(x: number, y: number, z: number, who: string) { this.pings.push({ x, y, z, t: 0, who }); if (this.pings.length > 5) this.pings.shift(); }
  pulse(x: number, z: number, w: number[], r: number) { this.pulses.push({ x, z, w, t: 0, r }); }
  dlog(t: string) { const el = h('dl', this.e.log); el.textContent = t; while (this.e.log.children.length > 9) this.e.log.firstChild!.remove(); setTimeout(() => el.remove(), 9000); }
  radioMenu(items: string[] | null) { this.html('radio', items ? `<h4>RADIO</h4>${items.map((t, i) => `<div><b>${i + 1}</b>${t}</div>`).join('')}` : ''); this.css('radio', 'display', items ? 'block' : 'none'); }
  clear() { for (const k of ['feed', 'say', 'caps', 'log', 'dirs']) this.e[k].innerHTML = ''; this.dmg = []; this.pings = []; this.e.banner.className = 'banner'; this.setMap(false); this.radioMenu(null); }
}
const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]!);
const cur = (s: SelfState): WeaponId | UtilityId => (s.arms.slot >= 3 ? s.arms.util[s.arms.slot - 3] ?? 'tool' : (s.arms.slot === 0 ? s.arms.primary?.id : s.arms.slot === 1 ? s.arms.sidearm?.id : 'tool') ?? 'tool');
const gun = (s: SelfState) => (s.arms.slot === 0 ? s.arms.primary : s.arms.slot === 1 ? s.arms.sidearm : null);
void UTILITY;
