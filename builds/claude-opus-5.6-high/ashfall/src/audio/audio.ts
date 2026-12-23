import type { SimEvent } from '../core/events';
import type { Settings } from '../app/settings';
import type { World } from '../sim/world';
import { SKILLS } from '../content/skills';
import { clamp } from '../core/math';
import { SOUNDS, render } from './synth';

export type Mood = 'menu' | 'refuge' | 'march' | 'archive' | 'boss' | 'silent';
const M = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
/** Chords in D phrygian-ish minor, as MIDI notes. */
const CHORDS: Record<Mood, number[][]> = {
  menu: [[38, 57, 62, 65], [34, 53, 58, 65], [36, 55, 60, 63], [38, 57, 62, 69]], refuge: [[38, 57, 62, 66], [43, 55, 59, 62], [35, 54, 62, 66], [33, 52, 57, 64]], march: [[38, 50, 57, 62], [39, 51, 58, 63], [38, 53, 57, 60], [34, 50, 58, 62]],
  archive: [[38, 50, 53, 57], [39, 51, 55, 58], [36, 51, 55, 60], [38, 53, 57, 63]], boss: [[38, 50, 53, 57], [39, 51, 55, 58], [41, 53, 56, 60], [39, 51, 54, 60]], silent: [[38]],
};
const VOICE = { hitFlesh: 3, hitBone: 3, hitMetal: 3 };

export class GameAudio {
  ctx: AudioContext | null = null; private bus: Record<'master' | 'music' | 'sfx' | 'ambience' | 'ui', GainNode> | null = null; private wet: GainNode | null = null; private cache = new Map<string, AudioBuffer[]>(); private last = new Map<string, number>(); private live = 0;
  mood: Mood = 'silent'; intensity = 0; private want = 0; private nextBar = 0; private bar = 0; private beatT = 0; private beat = 0; private wind: { g: GainNode; f: BiquadFilterNode } | null = null; private st: Settings; lx = 0; lz = 0; captions: (text: string) => void = () => {}; private heartT = 0; private warm = 0;
  constructor(s: Settings) { this.st = s; }
  /** Browsers only allow audio after a gesture; safe to call repeatedly. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try {
      const c = (this.ctx = new AudioContext({ latencyHint: 'interactive' })), g = () => c.createGain(); const master = g(), comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18; master.connect(comp).connect(c.destination);
      this.bus = { master, music: g(), sfx: g(), ambience: g(), ui: g() }; for (const k of ['music', 'sfx', 'ambience', 'ui'] as const) this.bus[k].connect(master);
      const conv = c.createConvolver(), n = Math.floor(c.sampleRate * 2.6), ir = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const k = i / n; lp += (0.5 - 0.42 * k) * (Math.random() * 2 - 1 - lp); d[i] = lp * Math.pow(1 - k, 2.8); } } conv.buffer = ir; this.wet = g(); this.wet.gain.value = 0.5; this.wet.connect(conv).connect(master);
      this.windStart(); this.apply(this.st); this.nextBar = c.currentTime + 0.1; this.beatT = c.currentTime + 0.2;
    } catch { this.ctx = null; }
  }
  apply(s: Settings) { this.st = s; if (!this.bus || !this.ctx) return; const t = this.ctx.currentTime, set = (g: GainNode, v: number) => g.gain.setTargetAtTime(v * v, t, 0.05); set(this.bus.master, s.master); set(this.bus.music, s.music); set(this.bus.sfx, s.sfx); set(this.bus.ambience, s.ambience); set(this.bus.ui, s.ui); }
  suspend(v: boolean) { if (this.ctx) void (v ? this.ctx.suspend() : this.ctx.resume()); }
  private buf(id: string): AudioBuffer | null { const c = this.ctx!, def = SOUNDS[id]; if (!def) return null; let l = this.cache.get(id); if (!l) this.cache.set(id, (l = [])); const want = (VOICE as Record<string, number>)[id] ?? 2; if (l.length < want) { const d = render(def, c.sampleRate, l.length + 1), b = c.createBuffer(1, d.length, c.sampleRate); b.getChannelData(0).set(d); l.push(b); return b; } return l[Math.floor(Math.random() * l.length)]!; }
  /** Render a few sounds per call during quiet moments so combat never pays for synthesis. */
  prewarm() { if (!this.ctx) return; const ids = Object.keys(SOUNDS); if (this.warm < ids.length) this.buf(ids[this.warm++]!); }
  play(id: string, o: { x?: number; z?: number; g?: number; rate?: number; bus?: 'sfx' | 'ui' | 'music'; wet?: number; gap?: number } = {}) {
    const c = this.ctx; if (!c || c.state !== 'running' || !this.bus || this.live > 34) return; const t = c.currentTime, k = this.last.get(id) ?? -1; if (t - k < (o.gap ?? 0.035)) return; this.last.set(id, t);
    let gain = o.g ?? 1, pan = 0; if (o.x !== undefined) { const dx = o.x - this.lx, dz = (o.z ?? 0) - this.lz, d = Math.hypot(dx, dz); if (d > 24) return; gain *= 1 / (1 + (d * d) / 60); pan = clamp(((dx - dz) * 0.707) / 13, -0.85, 0.85); } const b = this.buf(id); if (!b) return;
    const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = (o.rate ?? 1) * (o.bus === 'music' ? 1 : 0.94 + Math.random() * 0.12); const g = c.createGain(); g.gain.value = gain * 0.55; const p = c.createStereoPanner(); p.pan.value = pan; s.connect(g).connect(p).connect(this.bus[o.bus ?? 'sfx']); if (this.wet) { const w = c.createGain(); w.gain.value = (o.wet ?? 0.25) * (this.mood === 'archive' || this.mood === 'boss' ? 1 : 0.5) * (this.st[o.bus ?? 'sfx'] ** 2); p.connect(w).connect(this.wet); } this.live++; s.onended = () => { this.live--; g.disconnect(); p.disconnect(); }; s.start();
  }
  ui(id: string) { this.play(id, { bus: 'ui', wet: 0.1 }); }

  /* ---------- ambience & music ---------- */
  private windStart() { const c = this.ctx!, n = c.sampleRate * 4, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l += 0.02 * (Math.random() * 2 - 1 - l); d[i] = l * 6; } for (let i = 0; i < 4000; i++) d[i] = d[i]! * (i / 4000) + d[n - 4000 + i]! * (1 - i / 4000); const s = c.createBufferSource(); s.buffer = b; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 400; f.Q.value = 0.7; const g = c.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(this.bus!.ambience); s.start(); this.wind = { g, f }; }
  setMood(m: Mood) { if (m === this.mood) return; this.mood = m; if (this.ctx) this.nextBar = Math.min(this.nextBar, this.ctx.currentTime + 0.3); }
  private tone(freq: number, t: number, a: number, d: number, g: number, type: OscillatorType, cut: number, wet = 0.6) { const c = this.ctx!, o = c.createOscillator(), f = c.createBiquadFilter(), v = c.createGain(); o.type = type; o.frequency.value = freq; o.detune.value = Math.random() * 10 - 5; f.type = 'lowpass'; f.frequency.value = cut; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + a + d); o.connect(f).connect(v); v.connect(this.bus!.music); if (this.wet) { const w = c.createGain(); w.gain.value = wet * this.st.music ** 2; v.connect(w).connect(this.wet); o.onended = () => { v.disconnect(); w.disconnect(); }; } o.start(t); o.stop(t + a + d + 0.05); }
  private chord(t: number, len: number) {
    const m = this.mood; if (m === 'silent') return; const set = CHORDS[m], ch = set[Math.floor(this.bar / 2) % set.length]!; const cut = m === 'refuge' ? 900 : m === 'boss' ? 800 : m === 'archive' ? 640 : 560, g = m === 'boss' ? 0.05 : 0.042;
    ch.forEach((n, i) => { this.tone(M(n), t, len * 0.35, len * 1.1, i ? g : g * 2.1, i ? 'sawtooth' : 'triangle', cut + i * 60); if (i) this.tone(M(n) * 1.004, t, len * 0.4, len, g * 0.8, 'sawtooth', cut, 0.8); });
    // sparse melody: harp by the hearth, bells in the archive, a lone horn on the march
    const scale = [62, 63, 65, 67, 69, 70, 72, 74], warm = [62, 64, 66, 69, 71, 74, 76]; const n = m === 'refuge' || m === 'menu' ? 5 : m === 'archive' ? 2 : m === 'march' ? 2 : 0;
    for (let i = 0; i < n; i++) { if (Math.random() < 0.3) continue; const s = m === 'refuge' ? warm : scale, k = s[Math.floor(Math.random() * s.length)]!, at = t + (i / n) * len + Math.random() * 0.2; if (m === 'march') this.tone(M(k - 12), at, 0.5, 2.2, 0.035, 'sawtooth', 700, 1.2); else if (m === 'archive') { this.tone(M(k), at, 0.005, 2.8, 0.05, 'sine', 4000, 1.4); this.tone(M(k) * 2.76, at, 0.005, 0.9, 0.012, 'sine', 8000, 1); } else { this.tone(M(k), at, 0.006, 1.5, 0.06, 'triangle', 2400, 0.9); } }
  }
  update(dt: number, w: World | null) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime; this.prewarm();
    if (w) { const p = w.player; this.lx = p.x; this.lz = p.z; let n = 0; for (const a of w.actors) if (a.alert && !a.dead && Math.hypot(a.x - p.x, a.z - p.z) < 14) n += a.elite ? 3 : 1; this.want = w.bossActive && !w.bossActive.dead ? 1 : clamp(n / 6, 0, 0.8); this.setMood(w.bossActive && !w.bossActive.dead ? 'boss' : w.plan.theme === 'cell' ? 'archive' : w.plan.theme); this.heartT -= dt; if (!p.dead && p.hp < w.d.maxHp * 0.28 && this.heartT <= 0) { this.heartT = 0.95; this.play('heartbeat', { g: 0.8, wet: 0 }); } } else { this.want = 0; }
    this.intensity += (this.want - this.intensity) * Math.min(1, dt * (this.want > this.intensity ? 1.6 : 0.35));
    if (this.wind) { const k = this.mood === 'march' ? 0.5 : this.mood === 'refuge' ? 0.22 : this.mood === 'menu' ? 0.35 : this.mood === 'archive' ? 0.16 : 0.12; this.wind.g.gain.setTargetAtTime(k * (0.7 + 0.3 * Math.sin(t * 0.3)), t, 0.6); this.wind.f.frequency.setTargetAtTime(Math.max(90, (this.mood === 'archive' || this.mood === 'boss' ? 220 : 380) + 160 * Math.sin(t * 0.17) + 90 * Math.sin(t * 0.43)), t, 0.5); }
    if (t > this.nextBar - 0.15) { const len = this.mood === 'boss' ? 4.2 : 5.6; this.chord(Math.max(t + 0.02, this.nextBar), len); this.nextBar = Math.max(t, this.nextBar) + len; this.bar++; }
    // percussion rises with danger
    const bpm = this.mood === 'boss' ? 116 : 96, step = 60 / bpm / 2; while (this.beatT < t) this.beatT += step; if (this.beatT - t < 0.03) {
      const b = this.beat++ % 16, I = this.intensity; if (I > 0.12) { const pat = this.mood === 'boss' ? [3, 0, 1, 1, 2, 0, 1, 0, 3, 0, 1, 2, 2, 0, 1, 1] : [3, 0, 0, 1, 0, 0, 2, 0, 3, 0, 1, 0, 2, 0, 0, 1], h = pat[b]!; if (h === 3) this.play('drumLow', { bus: 'music', g: 0.9 * I + 0.15, gap: 0, wet: 0.35 }); if (h === 2 && I > 0.3) this.play('drum', { bus: 'music', g: 0.7 * I, gap: 0, wet: 0.3 }); if (h === 1 && I > 0.35) this.play('drum', { bus: 'music', g: 0.38 * I, rate: 1.5, gap: 0 }); if (I > 0.6 && b % 2 === 0) this.play('tick', { bus: 'music', g: 0.35 * I, gap: 0 }); if (I > 0.7 && (b === 4 || b === 12)) this.play('clank', { bus: 'music', g: 0.4, gap: 0, wet: 0.6 });
        if (this.mood === 'boss' || I > 0.55) { const r = CHORDS[this.mood][Math.floor(this.bar / 2) % 4]![0]!; if ([0, 3, 6, 8, 11, 14].includes(b)) this.tone(M(r + (b === 11 ? 1 : 0)), t + 0.02, 0.008, 0.24, 0.1 * I, 'sawtooth', 420, 0.2); } } this.beatT += step;
    }
  }
  step(tile: boolean, x: number, z: number) { this.play(tile ? 'step1' : 'step0', { x, z, g: 0.32, wet: 0.15, gap: 0.12 }); }

  /* ---------- events ---------- */
  event(e: SimEvent, w: World) {
    const cap = (s: string) => this.captions(s);
    switch (e.e) {
      case 'hit': { if (e.dot) break; if (e.toPlayer) { this.play('hurt', { g: 0.9 }); break; } const f = w.byId.get(e.id)?.def?.family; this.play(f === 'machine' || w.byId.get(e.id)?.def?.id === 'warden' ? 'hitMetal' : f === 'dead' ? 'hitBone' : 'hitFlesh', { x: e.x, z: e.z, g: 0.75 }); if (e.crit) this.play('crit', { x: e.x, z: e.z, g: 0.8 }); else if (e.heavy) this.play('heavyHit', { x: e.x, z: e.z, g: 0.7 }); break; }
      case 'block': this.play('block', { x: e.x, z: e.z }); break; case 'dodge': this.play('swingLight', { g: 0.4 }); break;
      case 'kill': this.play(e.family === 'machine' ? 'dieMachine' : e.family === 'beast' ? 'dieBeast' : 'dieFlesh', { x: e.x, z: e.z, g: 0.8 }); break;
      case 'cast': { const s = SKILLS[e.skill]; if (s && !['snareBloom', 'horizonCall'].includes(s.id)) { if (s.sfx.startsWith('bow')) this.play('bowDraw', { g: 0.35 }); else if (s.id === 'ironLitany') this.play('swingHeavy', { g: 0.7 }); else this.play(s.sfx, { g: 0.8 }); } else if (s) this.play(s.sfx, { g: 0.8 }); break; }
      case 'swing': { const s = SKILLS[e.skill]; if (s?.sfx.startsWith('bow')) this.play(s.sfx, { g: 0.8 }); if (e.combo === 2) this.play('heavyHit', { g: 0.6 }); break; }
      case 'enemyCue': this.play(e.cue, { x: e.x, z: e.z, g: e.heavy ? 1 : 0.7, wet: 0.4, gap: 0.12 }); if (e.heavy) { const C: Record<string, string> = { bellLow: 'a deep bell tolls', chainRattle: 'chains rattle', beamCharge: 'the Engine hums, rising', gearWind: 'gears wind up', roar: 'a roar', fuse: 'a hiss, a fuse', frost: 'ice creaks', chant: 'low chanting' }; const s = C[e.cue]; if (s) cap(`[${s}]`); } break;
      case 'enemyStrike': this.play(e.type === 'ember' && e.shape === 'circle' ? 'explosion' : e.shape === 'circle' || e.shape === 'line' ? 'heavyHit' : e.shape === 'projectile' ? 'bolt' : 'lash', { x: e.x, z: e.z, g: 0.8 }); break;
      case 'blast': this.play(({ nova: 'nova', rain: 'rain', snare: 'snare', standard: 'standard', flask: 'flask', erupt: 'burrow', burrow: 'burrow', pulse: 'flameSweep' } as Record<string, string>)[e.look] ?? 'explosion', { x: e.x, z: e.z, g: e.look === 'pulse' ? 0.4 : 0.9, wet: 0.4 }); break;
      case 'impact': if (e.look !== 'arrow' && e.look !== 'splinter') this.play('lash', { x: e.x, z: e.z, g: 0.35 }); break; case 'chain': this.play('chainThrow', { g: 0.7 }); break; case 'detonate': this.play('detonate', { x: e.x, z: e.z }); break;
      case 'loot': if (e.rarity === 'relic') { this.play('dropRelic', { g: 1.1, wet: 0.8 }); cap('[a relic rings against the ground]'); } else if (e.rarity === 'inscribed') this.play('dropInscribed', { x: e.x, z: e.z }); else if (e.rarity === 'tempered') this.play('dropTempered', { x: e.x, z: e.z, g: 0.6 }); break;
      case 'pickup': this.play(e.kind === 'gold' || e.kind === 'dust' ? 'gold' : e.kind === 'globe' ? 'potion' : 'item', { g: 0.55 }); break;
      case 'levelUp': this.play('levelUp', { g: 1.1, wet: 0.7 }); break; case 'evade': this.play('evade', { g: 0.7 }); break; case 'potion': this.play('potion', { g: 0.8 }); break;
      case 'object': this.play(({ chest: 'chest', lever: 'lever', shrine: 'shrine', cage: 'lever', gate: 'gate', seal: 'gate', waypoint: 'waypoint', urn: 'urn', barricade: 'barricade', brazier: 'fuse', spikes: 'spikes' } as Record<string, string>)[e.type] ?? 'item', { x: e.x, z: e.z, g: e.type === 'spikes' ? 0.45 : 0.85, wet: 0.5 }); break;
      case 'invalid': this.play('invalid', { bus: 'ui', g: 0.5, gap: 0.35 }); break; case 'bossStart': this.play('roar', { g: 1, wet: 0.9 }); this.play('bellLow', { g: 1.2, wet: 0.9 }); break; case 'bossPhase': this.play('roar', { g: 1, wet: 0.9 }); this.play('explosion', { g: 0.8 }); break;
      case 'armorBreak': this.play('armorBreak', { x: e.x, z: e.z, g: 1.1 }); cap('[armor shatters]'); break; case 'interrupt': this.play('interrupt', { x: e.x, z: e.z, g: 0.7 }); break; case 'playerDeath': this.play('death', { g: 1.1, wet: 0.9 }); break; case 'quest': this.play('quest', { bus: 'ui', wet: 0.6 }); break; case 'say': this.play('talk', { bus: 'ui' }); break; case 'victory': this.play('victory', { g: 1.1, wet: 0.9 }); break; case 'ui': this.play(e.sound, { bus: 'ui', wet: 0.3 }); break;
      default:
    }
  }
}
