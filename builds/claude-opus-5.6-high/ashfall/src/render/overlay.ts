import type { SimEvent } from '../core/events';
import type { World } from '../sim/world';
import type { Settings } from '../app/settings';
import type { View } from './view';
import { clamp } from '../core/math';

interface Num { x: number; y: number; z: number; vx: number; t: number; life: number; text: string; c: string; size: number; crit: boolean; id: number; amount: number; dot: boolean }
const COL = { physical: '#f1ece2', ember: '#ffa04a', frost: '#a9dcff', blight: '#c99bff' };
/** Damage numbers and enemy bars on a 2D canvas above the scene. Pooled, capped, and merged for damage over time. */
export class Overlay {
  private g: CanvasRenderingContext2D; private nums: Num[] = []; private shown = new Map<number, number>(); private dpr = 1;
  constructor(public canvas: HTMLCanvasElement) { this.g = canvas.getContext('2d')!; }
  resize() { this.dpr = Math.min(2, window.devicePixelRatio || 1); this.canvas.width = this.canvas.clientWidth * this.dpr; this.canvas.height = this.canvas.clientHeight * this.dpr; }
  event(e: SimEvent, s: Settings) {
    if (e.e === 'hit') {
      if (!e.toPlayer) this.shown.set(e.id, 5);
      if (s.damageNumbers === 'off' || (s.damageNumbers === 'crits' && !e.crit && !e.toPlayer) || e.amount < 1) return;
      if (e.dot) { const m = this.nums.find((n) => n.dot && n.id === e.id && n.t < 0.45); if (m) { m.amount += e.amount; m.text = String(Math.round(m.amount)); return; } }
      this.add({ x: e.x, y: e.h + 0.2, z: e.z, text: String(Math.round(e.amount)), c: e.toPlayer ? '#ff5a4a' : e.crit ? '#ffd166' : COL[e.type], size: e.toPlayer ? 22 : e.crit ? 30 : e.dot ? 15 : 19, crit: e.crit, id: e.id, amount: e.amount, dot: e.dot });
    } else if (e.e === 'dodge') this.word(e.x, e.z, 'Evaded', '#8fe8d6'); else if (e.e === 'block') this.word(e.x, e.z, 'Blocked', '#f0d9a0'); else if (e.e === 'interrupt') this.word(e.x, e.z, 'Interrupted', '#8fe8d6'); else if (e.e === 'armorBreak') this.word(e.x, e.z, 'ARMOR BROKEN', '#ffd166', 26); else if (e.e === 'detonate') this.word(e.x, e.z, `${e.marks}× Trace`, '#8ff5e2'); else if (e.e === 'heal' && e.amount >= 8) this.add({ x: e.x, y: 2.1, z: e.z, text: `+${Math.round(e.amount)}`, c: '#7fe08a', size: 18, crit: false, id: -1, amount: 0, dot: false });
  }
  private word(x: number, z: number, text: string, c: string, size = 17) { this.add({ x, y: 2.2, z, text, c, size, crit: false, id: -2, amount: 0, dot: false }); }
  private add(n: Omit<Num, 'vx' | 't' | 'life'>) { if (this.nums.length > 60) this.nums.shift(); this.nums.push({ ...n, vx: (Math.random() - 0.5) * 1.1, t: 0, life: n.crit ? 0.95 : 0.75 }); }
  draw(dt: number, w: World, v: View, s: Settings) {
    const g = this.g, D = this.dpr; g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);
    for (const [k, t] of this.shown) { if (t - dt <= 0) this.shown.delete(k); else this.shown.set(k, t - dt); }
    for (const a of w.actors) {
      const av = v.actors.get(a.id); if (!av || a.dead || a.boss || a.state === 'burrow' || av.seen < 0.5 || a.def!.id === 'dummy' && !this.shown.has(a.id)) continue; const hov = v.hover === a.id; if (!(s.healthBars === 'always' || this.shown.has(a.id) || hov || a.elite)) continue;
      const p = v.project(av.x, a.height * a.scale + 0.38, av.z); if (!p.ok) continue; const W = a.elite ? 84 : 46, h = a.elite ? 7 : 5, x = Math.round(p.x - W / 2), y = Math.round(p.y); g.globalAlpha = 0.95; g.fillStyle = '#0a0708'; g.fillRect(x - 1, y - 1, W + 2, h + 2); g.fillStyle = '#3a1512'; g.fillRect(x, y, W, h); const f = clamp(a.hp / a.maxHp, 0, 1); g.fillStyle = a.ward > 0 ? '#a274e0' : a.elite ? '#e79a3c' : '#c7372b'; g.fillRect(x, y, W * f, h); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x, y, W * f, 1.5);
      if (a.elite) { g.font = '700 13px "Alegreya Sans", sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(8,5,6,.9)'; g.fillStyle = a.elite.template === 'revenant' ? '#d3b0ff' : a.elite.template === 'warlord' ? '#ff9a6b' : '#ffd98a'; g.strokeText(a.elite.title, p.x, y - 5); g.fillText(a.elite.title, p.x, y - 5); }
      // wind-up pip: a second, colour-independent tell for heavy attacks
      const ac = a.action; if (ac?.attack?.heavy && ac.t < ac.windup) { g.fillStyle = '#ffd9b0'; g.fillRect(x, y + h + 2, W * (ac.t / ac.windup), 2); }
    }
    g.globalAlpha = 1; g.textAlign = 'center'; g.lineJoin = 'round';
    for (const n of this.nums) { n.t += dt; const k = n.t / n.life; if (k >= 1) continue; const p = v.project(n.x + n.vx * k * 0.5, n.y + (n.crit ? 0.9 : 0.75) * (1 - (1 - k) * (1 - k)), n.z - n.vx * k * 0.5); if (!p.ok) continue; const pop = n.crit ? 1 + 0.7 * Math.max(0, 1 - n.t * 9) : 1 + 0.25 * Math.max(0, 1 - n.t * 10); g.globalAlpha = k > 0.6 ? (1 - k) / 0.4 : 1; g.font = `${n.crit ? 800 : 700} ${Math.round(n.size * pop)}px Grenze, serif`; g.lineWidth = 3.5; g.strokeStyle = 'rgba(10,6,6,.85)'; g.strokeText(n.text, p.x, p.y); g.fillStyle = n.c; g.fillText(n.text, p.x, p.y); }
    g.globalAlpha = 1; this.nums = this.nums.filter((n) => n.t < n.life);
  }
  clear() { this.nums = []; this.shown.clear(); }
}
