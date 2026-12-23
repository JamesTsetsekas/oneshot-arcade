import { clamp, type Vec3 } from '../shared/math';
import { settings } from '../client/settings';

export type Surface = 'grass' | 'stone' | 'wood' | 'metal' | 'sand' | 'water';
type Cue = 'gun' | 'step' | 'move' | 'loot' | 'alert' | 'hit' | 'storm';
export interface Caption { text: string; cue: Cue; x: number; z: number; dist: number }
interface Loop { gain: GainNode; pan?: PannerNode; stop(): void; target: number }
const MAX_VOICES = 48;

/** Everything audible is synthesised at runtime: there are no audio files. */
export class AudioEngine {
  ctx: AudioContext | null = null; onCaption: (c: Caption) => void = () => {};
  private master!: GainNode; private sfx!: GainNode; private amb!: GainNode; private mus!: GainNode; private verb!: ConvolverNode; private duck!: GainNode;
  private noise!: AudioBuffer; private brown!: AudioBuffer; private voices = 0; private loops = new Map<string, Loop>();
  private me: Vec3 = { x: 0, y: 0, z: 0 }; occlude: ((x: number, y: number, z: number) => boolean) | null = null;
  private musicT = 0; private step = 0; private mood: 'off' | 'menu' | 'drop' | 'tense' | 'final' = 'off'; private tl = 0; private inside = 0;

  /** Must follow a user gesture. */
  start(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
    const c = this.ctx, g = (v: number, to: AudioNode): GainNode => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.16; comp.connect(c.destination);
    this.master = g(1, comp); this.sfx = g(1, this.master); this.amb = g(1, this.master); this.duck = g(1, this.master); this.mus = g(1, this.duck);
    const mk = (sec: number, brown: boolean): AudioBuffer => { const b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = w; } if (brown) for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i]! * k + d[d.length - 4000 + i]! * (1 - k); } return b; };
    this.noise = mk(2, false); this.brown = mk(4, true);
    this.verb = c.createConvolver(); const ir = c.createBuffer(2, c.sampleRate * 1.9, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) { const t = i / c.sampleRate; d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 3.4) * (t < 0.012 ? 0 : 1) * 0.6; } } this.verb.buffer = ir; const vg = g(0.5, this.sfx); this.verb.connect(vg);
    this.volumes();
  }
  volumes(): void { if (!this.ctx) return; const t = this.ctx.currentTime, s = settings; this.master.gain.setTargetAtTime(s.master, t, 0.03); this.sfx.gain.setTargetAtTime(s.sfx, t, 0.03); this.amb.gain.setTargetAtTime(s.ambience, t, 0.03); this.mus.gain.setTargetAtTime(s.music * 0.6, t, 0.05); }
  suspend(on: boolean): void { if (!this.ctx) return; if (on) void this.ctx.suspend(); else void this.ctx.resume(); }

  listener(p: Vec3, f: Vec3, me: Vec3, dt: number): void {
    this.me = me; const c = this.ctx; if (!c) return; const l = c.listener, t = c.currentTime;
    if (l.positionX) { l.positionX.setTargetAtTime(p.x, t, 0.02); l.positionY.setTargetAtTime(p.y, t, 0.02); l.positionZ.setTargetAtTime(-p.z, t, 0.02); l.forwardX.setTargetAtTime(f.x, t, 0.02); l.forwardY.setTargetAtTime(f.y, t, 0.02); l.forwardZ.setTargetAtTime(-f.z, t, 0.02); } else { l.setPosition(p.x, p.y, -p.z); l.setOrientation(f.x, f.y, -f.z, 0, 1, 0); }
    for (const [k, o] of this.loops) { o.gain.gain.setTargetAtTime(o.target, t, 0.12); if (o.target <= 0.001 && o.gain.gain.value < 0.002) { o.stop(); this.loops.delete(k); } }
    this.music(dt);
  }
  setInside(k: number): void { this.inside = k; }

  // ------------------------------------------------------------ voices

  /** Output chain for one voice: optional panner, occlusion filter, distance-dependent reverb send. */
  private out(p: Vec3 | null, vol: number, ref = 6, max = 300, wet = 0.15): AudioNode | null {
    const c = this.ctx; if (!c || this.voices >= MAX_VOICES) return null;
    const g = c.createGain(); g.gain.value = vol; this.voices++; setTimeout(() => { this.voices--; g.disconnect(); }, 2600);
    if (!p) { g.connect(this.sfx); if (wet > 0) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.verb); } return g; }
    const d = Math.hypot(p.x - this.me.x, p.y - this.me.y, p.z - this.me.z); if (d > max) { return null; }
    const f = c.createBiquadFilter(); f.type = 'lowpass'; const oc = d > 3 && this.occlude?.(p.x, p.y, p.z); f.frequency.value = clamp(19000 * Math.exp(-d / 95), 700, 19000) * (oc ? 0.28 : 1);
    const n = c.createPanner(); n.panningModel = 'HRTF'; n.distanceModel = 'inverse'; n.refDistance = ref; n.rolloffFactor = 1.15; n.maxDistance = 1000; n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = -p.z;
    g.connect(f); f.connect(n); n.connect(this.sfx); const w = c.createGain(); w.gain.value = wet + this.inside * 0.35 + clamp(d / 160, 0, 0.5); n.connect(w); w.connect(this.verb);
    return g;
  }
  private env(g: AudioParam, t: number, a: number, peak: number, dec: number): void { g.setValueAtTime(0.0001, t); g.exponentialRampToValueAtTime(peak, t + a); g.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  private hiss(o: AudioNode, t: number, type: BiquadFilterType, f0: number, f1: number, q: number, a: number, peak: number, dec: number): void {
    const c = this.ctx!, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + a + dec);
    const g = c.createGain(); this.env(g.gain, t, a, peak, dec); s.connect(f); f.connect(g); g.connect(o); s.start(t, Math.random() * 1.5); s.stop(t + a + dec + 0.05);
  }
  private tone(o: AudioNode, t: number, type: OscillatorType, f0: number, f1: number, a: number, peak: number, dec: number): void {
    const c = this.ctx!, s = c.createOscillator(); s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + dec * 0.8); const g = c.createGain(); this.env(g.gain, t, a, peak, dec); s.connect(g); g.connect(o); s.start(t); s.stop(t + a + dec + 0.05);
  }
  private say(text: string, cue: Cue, p: Vec3): void { const d = Math.hypot(p.x - this.me.x, p.z - this.me.z); this.onCaption({ text, cue, x: p.x, z: p.z, dist: d }); }

  // ------------------------------------------------------------ cues

  gun(w: number, p: Vec3 | null, quiet = false): void {
    if (p) this.say(['Rifle fire', 'Carbine fire', 'Shotgun blast', 'Shotgun blast', 'SMG fire', 'Marksman shot', 'Rail shot', 'Pistol shot', 'Launcher thump'][w]!, 'gun', p);
    const d = p ? Math.hypot(p.x - this.me.x, p.y - this.me.y, p.z - this.me.z) : 0, o = this.out(p, (quiet ? 0.45 : 1) * (p ? 1.5 : 0.62), 9, 330, 0.24); if (!o) return;
    const t = this.ctx!.currentTime + Math.min(0.35, d / 520), r = 0.96 + Math.random() * 0.08; // sound arrives late from afar
    const [body, crack, tail, pitch] = ([[0.5, 0.8, 0.2, 170], [0.42, 0.85, 0.15, 210], [1, 1, 0.42, 95], [0.8, 0.9, 0.3, 125], [0.3, 0.7, 0.1, 260], [0.8, 1, 0.45, 130], [0.7, 0.7, 0.7, 90], [0.35, 0.8, 0.14, 240], [0.9, 0.2, 0.3, 80]] as const)[w]!;
    this.hiss(o, t, 'bandpass', 2600 * r, 700, 0.6, 0.001, crack, 0.055 + tail * 0.12); this.hiss(o, t, 'lowpass', 1300 * r, 160, 0.5, 0.002, body, 0.12 + tail * 0.5); this.tone(o, t, 'triangle', pitch * 2 * r, pitch * 0.45, 0.001, body, 0.1 + tail * 0.15);
    // Each weapon carries a pitched pipe resonance: they are built like wind instruments.
    const pipe = [523, 659, 196, 247, 784, 392, 1175, 587, 165][w]!; this.tone(o, t + 0.004, w === 6 ? 'sawtooth' : 'sine', pipe * r, pipe * (w === 6 ? 0.5 : 0.92), 0.002, w === 8 ? 0.7 : 0.16, w === 6 ? 0.4 : 0.11);
    if (w === 6) this.tone(o, t, 'sine', 2350, 300, 0.001, 0.25, 0.5);
  }
  impact(p: Vec3): void { const o = this.out(p, 0.35, 3, 40, 0.1); if (!o) return; const t = this.ctx!.currentTime; this.hiss(o, t, 'bandpass', 3400, 900, 1.5, 0.001, 0.7, 0.05); }
  footstep(s: Surface, p: Vec3 | null, loud: number): void {
    const o = this.out(p, loud * (p ? 1.5 : 0.24), 3.4, 30, 0.08); if (!o) return; if (p && loud > 0.4) this.say('Footsteps', 'step', p); const t = this.ctx!.currentTime, r = 0.88 + Math.random() * 0.24;
    const [f, q, h, thump] = ({ grass: [900, 0.6, 0.35, 0.18], stone: [1900, 1.1, 0.3, 0.3], wood: [620, 2.2, 0.4, 0.5], metal: [2500, 4.5, 0.45, 0.28], sand: [650, 0.5, 0.45, 0.1], water: [1200, 0.7, 0.7, 0.15] } as const)[s];
    this.hiss(o, t, 'bandpass', f * r, f * 0.55, q, 0.004, h, s === 'water' ? 0.16 : 0.07); this.tone(o, t, 'sine', 120 * r, 55, 0.002, thump, 0.07); if (s === 'metal') this.tone(o, t, 'triangle', 640 * r, 610, 0.001, 0.09, 0.12);
  }
  hit(kind: string, kill: boolean, broke: boolean): void {
    const o = this.out(null, 0.42, 1, 1, 0); if (!o) return; const t = this.ctx!.currentTime;
    if (kind.startsWith('head')) { this.tone(o, t, 'triangle', 1760, 1700, 0.001, 0.6, 0.09); this.tone(o, t + 0.045, 'triangle', 2350, 2300, 0.001, 0.5, 0.12); } else if (kind === 'shield') { this.tone(o, t, 'sine', 1250, 900, 0.001, 0.5, 0.07); this.hiss(o, t, 'highpass', 5200, 4000, 0.7, 0.001, 0.2, 0.04); } else { this.tone(o, t, 'square', 420, 220, 0.001, 0.2, 0.05); this.hiss(o, t, 'bandpass', 1500, 700, 1, 0.001, 0.4, 0.04); }
    if (broke) { this.hiss(o, t + 0.02, 'highpass', 3000, 7500, 0.8, 0.002, 0.6, 0.24); this.tone(o, t + 0.02, 'sine', 2100, 500, 0.001, 0.35, 0.25); }
    if (kill) [523, 784, 1047].forEach((f, i) => this.tone(o, t + 0.06 + i * 0.07, 'triangle', f, f, 0.003, 0.5, 0.26));
  }
  hurt(shield: boolean, broke: boolean, cause: string): void {
    const o = this.out(null, 0.55, 1, 1, 0.1); if (!o) return; const t = this.ctx!.currentTime;
    if (cause === 'storm') { this.hiss(o, t, 'bandpass', 900, 2400, 3, 0.02, 0.4, 0.18); this.tone(o, t, 'sawtooth', 130, 70, 0.01, 0.12, 0.2); return; }
    if (shield) { this.tone(o, t, 'sine', 640, 380, 0.001, 0.5, 0.11); this.hiss(o, t, 'highpass', 3500, 2500, 0.7, 0.001, 0.25, 0.06); } else { this.tone(o, t, 'sine', 170, 65, 0.001, 0.9, 0.14); this.hiss(o, t, 'lowpass', 900, 200, 0.6, 0.001, 0.6, 0.09); }
    if (broke) { this.hiss(o, t, 'highpass', 2200, 8000, 0.6, 0.002, 0.8, 0.35); this.tone(o, t, 'triangle', 900, 180, 0.001, 0.5, 0.4); }
  }
  ui(k: 'click' | 'hover' | 'back' | 'open' | 'slot' | 'error' | 'ready'): void {
    const o = this.out(null, 0.2, 1, 1, 0.05); if (!o) return; const t = this.ctx!.currentTime;
    if (k === 'click') { this.tone(o, t, 'triangle', 587, 587, 0.002, 0.6, 0.08); this.tone(o, t + 0.03, 'triangle', 880, 880, 0.002, 0.5, 0.1); } else if (k === 'hover') this.tone(o, t, 'sine', 740, 740, 0.002, 0.18, 0.04); else if (k === 'back') this.tone(o, t, 'triangle', 660, 440, 0.002, 0.5, 0.1); else if (k === 'open') this.hiss(o, t, 'bandpass', 700, 2400, 1, 0.02, 0.4, 0.1); else if (k === 'slot') { this.hiss(o, t, 'bandpass', 2400, 1500, 3, 0.001, 0.8, 0.03); this.tone(o, t, 'sine', 300, 260, 0.001, 0.4, 0.04); } else if (k === 'error') { this.tone(o, t, 'square', 180, 160, 0.003, 0.3, 0.09); this.tone(o, t + 0.1, 'square', 150, 130, 0.003, 0.3, 0.1); } else [392, 523, 659].forEach((f, i) => this.tone(o, t + i * 0.06, 'triangle', f, f, 0.003, 0.5, 0.25));
  }
  /** Rarity has its own rising motif, so value is audible as well as visible. */
  pickup(kind: number, r: number): void {
    const o = this.out(null, 0.26, 1, 1, 0.15); if (!o) return; const t = this.ctx!.currentTime; if (kind === 2) { for (let i = 0; i < 3; i++) this.hiss(o, t + i * 0.035, 'bandpass', 3800, 2600, 5, 0.001, 0.8, 0.025); return; }
    const sc = [440, 554, 659, 831, 988, 1319]; for (let i = 0; i <= r + 1; i++) this.tone(o, t + i * 0.055, 'triangle', sc[i]!, sc[i]!, 0.003, 0.5, 0.16 + r * 0.05);
  }
  alarm(k: 'warn' | 'move' | 'supply' | 'final' | 'launch' | 'win' | 'lose' | 'tick'): void {
    const o = this.out(null, 0.34, 1, 1, 0.4); if (!o) return; const t = this.ctx!.currentTime, seq = (ns: number[], gap: number, dec: number, ty: OscillatorType = 'triangle'): void => ns.forEach((f, i) => { this.tone(o, t + i * gap, ty, f, f, 0.01, 0.5, dec); this.tone(o, t + i * gap, 'sine', f / 2, f / 2, 0.01, 0.4, dec); });
    if (k === 'warn') seq([440, 415], 0.32, 0.5); else if (k === 'move') seq([330, 311, 294], 0.26, 0.7, 'sawtooth'); else if (k === 'supply') seq([659, 988, 784], 0.13, 0.5); else if (k === 'final') seq([220, 262, 311, 370], 0.2, 0.9, 'sawtooth'); else if (k === 'launch') { seq([262, 392, 523, 659], 0.12, 0.7); this.hiss(o, t, 'bandpass', 200, 1600, 0.8, 0.8, 0.5, 1.2); } else if (k === 'win') seq([523, 659, 784, 1047, 784, 1047, 1319], 0.13, 0.8); else if (k === 'lose') seq([392, 349, 294, 196], 0.22, 0.9); else this.tone(o, t, 'sine', 880, 880, 0.002, 0.5, 0.06);
  }

  /** Semantic world sounds sent by the server or predicted locally. */
  world(k: string, p: Vec3 | null, v = 0): void {
    const near = (vol: number, ref = 4, max = 60, wet = 0.15): AudioNode | null => this.out(p, vol * (p ? 1.5 : 0.5), ref, max, wet), c = this.ctx; if (!c) return; const t = c.currentTime; let o: AudioNode | null;
    switch (k) {
      case 'jump': if ((o = near(0.3, 3, 20))) this.hiss(o, t, 'bandpass', 600, 1300, 1, 0.01, 0.5, 0.08); break;
      case 'land': case 'touchdown': if ((o = near(clamp(0.3 + v * 0.05, 0.3, 1), 4, 34))) { this.tone(o, t, 'sine', 110, 45, 0.001, 0.9, 0.14); this.hiss(o, t, 'lowpass', 900, 200, 0.6, 0.001, 0.7, 0.12); } break;
      case 'slide': if (p) this.say('Slide', 'move', p); if ((o = near(0.5, 4, 30))) this.hiss(o, t, 'bandpass', 1500, 500, 0.7, 0.04, 0.7, 0.6); break;
      case 'mantle': if ((o = near(0.4, 3, 24))) { this.hiss(o, t, 'bandpass', 800, 1500, 1.2, 0.02, 0.5, 0.12); this.tone(o, t + 0.12, 'sine', 140, 70, 0.001, 0.6, 0.09); } break;
      case 'vent': if (p) this.say('Air vent', 'move', p); if ((o = near(0.9, 8, 80, 0.3))) { this.hiss(o, t, 'bandpass', 300, 1800, 0.7, 0.05, 1, 0.9); this.tone(o, t, 'sine', 196, 392, 0.05, 0.4, 0.6); } break;
      case 'zip': if (p) this.say('Zipline', 'move', p); if ((o = near(0.5, 6, 70))) { this.hiss(o, t, 'bandpass', 2600, 3400, 7, 0.05, 0.8, 0.5); this.tone(o, t, 'sawtooth', 210, 320, 0.05, 0.12, 0.5); } break;
      case 'ascend': if ((o = near(0.5, 6, 60))) { this.tone(o, t, 'triangle', 196, 294, 0.05, 0.6, 0.6); this.hiss(o, t, 'bandpass', 500, 900, 2, 0.05, 0.4, 0.5); } break;
      case 'sail': if (p) this.say('Wing-sail', 'move', p); if ((o = near(0.9, 8, 90))) { this.hiss(o, t, 'lowpass', 400, 1900, 0.7, 0.02, 1, 0.28); this.hiss(o, t + 0.12, 'bandpass', 900, 500, 0.8, 0.02, 0.5, 0.4); } break;
      case 'freefall': case 'jump-out': if ((o = near(0.6, 8, 120))) this.hiss(o, t, 'bandpass', 300, 1200, 0.7, 0.15, 0.8, 0.8); break;
      case 'splash': if (p) this.say('Splash', 'move', p); if ((o = near(0.8, 5, 45))) this.hiss(o, t, 'bandpass', 700, 1700, 0.6, 0.01, 1, 0.45); break;
      case 'grapple': if (p) this.say('Grapple', 'move', p); if ((o = near(0.6, 6, 60))) { this.hiss(o, t, 'bandpass', 2000, 4200, 3, 0.005, 0.8, 0.25); this.tone(o, t, 'square', 180, 620, 0.01, 0.12, 0.4); } break;
      case 'melee': if ((o = near(0.5, 3, 20))) this.hiss(o, t, 'bandpass', 500, 2200, 1.2, 0.03, 0.8, 0.14); break;
      case 'reload-start': if ((o = near(0.35, 3, 18, 0.05))) { this.hiss(o, t, 'bandpass', 2300, 1400, 4, 0.001, 0.9, 0.04); this.tone(o, t + 0.02, 'triangle', 320, 240, 0.001, 0.4, 0.06); } break;
      case 'reload-done': if ((o = near(0.42, 3, 18, 0.05))) { this.hiss(o, t, 'bandpass', 3100, 1800, 4, 0.001, 1, 0.035); this.hiss(o, t + 0.07, 'bandpass', 1900, 1100, 4, 0.001, 1, 0.05); } break;
      case 'shell': if ((o = near(0.4, 3, 18, 0.05))) { this.hiss(o, t, 'bandpass', 1500, 1000, 5, 0.001, 1, 0.045); this.tone(o, t, 'triangle', 420, 300, 0.001, 0.35, 0.05); } break;
      case 'charge': if (p) this.say('Rail charging', 'gun', p); if ((o = near(0.4, 8, 70))) { this.tone(o, t, 'sawtooth', 260, 1180, 0.4, 0.2, 0.18); this.tone(o, t, 'sine', 520, 2350, 0.4, 0.5, 0.18); } break;
      case 'use-start': if ((o = near(0.4, 3, 16))) { this.hiss(o, t, 'bandpass', 1300, 2600, 2, 0.02, 0.5, 0.2); this.tone(o, t, 'sine', 330, 440, 0.02, 0.3, 0.25); } break;
      case 'use-done': if ((o = near(0.4, 3, 16))) [523, 659, 880].forEach((f, i) => this.tone(o!, t + i * 0.05, 'sine', f, f, 0.004, 0.5, 0.2)); break;
      case 'chest-open': if (p) this.say('Chest opened', 'loot', p); if ((o = near(0.7, 5, 40, 0.3))) { this.hiss(o, t, 'bandpass', 500, 1500, 1.5, 0.01, 0.6, 0.2); [392, 494, 587, 784].forEach((f, i) => this.tone(o!, t + 0.06 + i * 0.06, 'sine', f, f, 0.004, 0.45, 0.5)); } break;
      case 'drop': if ((o = near(0.4, 3, 16))) this.tone(o, t, 'sine', 180, 90, 0.001, 0.7, 0.08); break;
      case 'beacon': if (p) this.say('Echo Beacon', 'alert', p); if ((o = near(0.7, 6, 60, 0.4))) [880, 1175, 880].forEach((f, i) => this.tone(o!, t + i * 0.14, 'sine', f, f * 0.98, 0.004, 0.5, 0.4)); break;
      case 'shield-break': if (p) { this.say('Shield broken', 'hit', p); if ((o = near(0.6, 6, 50))) this.hiss(o, t, 'highpass', 2600, 7800, 0.7, 0.002, 0.8, 0.3); } break;
      case 'aegis-up': if ((o = near(0.4))) { this.tone(o, t, 'sine', 330, 990, 0.25, 0.5, 0.35); this.tone(o, t, 'triangle', 165, 495, 0.25, 0.25, 0.35); } break;
      case 'impact': if (p) this.impact(p); break;
      case 'capsule-land': if (p) this.say('Supply capsule landed', 'loot', p); if ((o = near(1.2, 14, 200, 0.5))) { this.tone(o, t, 'sine', 90, 34, 0.001, 1, 0.5); this.hiss(o, t, 'lowpass', 1200, 120, 0.6, 0.002, 0.9, 0.6); } break;
      case 'thunder': if ((o = this.out(null, 0.16, 1, 1, 0.7))) { this.hiss(o, t, 'lowpass', 240, 60, 0.5, 0.25, 1, 2); } break;
      default: break;
    }
  }
  boom(k: string, p: Vec3): void {
    this.say(k === 'mist' ? 'Mist capsule' : 'Wind blast', 'gun', p); const o = this.out(p, k === 'mist' ? 0.9 : 1.6, 10, 220, 0.4); if (!o) return; const t = this.ctx!.currentTime;
    if (k === 'mist') { this.hiss(o, t, 'bandpass', 1800, 600, 0.6, 0.02, 0.8, 1.2); return; } this.tone(o, t, 'sine', 150, 32, 0.002, 1, 0.45); this.hiss(o, t, 'lowpass', 2600, 160, 0.5, 0.003, 1, 0.55); this.tone(o, t, 'triangle', 294, 98, 0.002, 0.4, 0.5);
  }

  // ------------------------------------------------------------ loops

  /** Create on demand, then steer volume, pitch and position each frame. Zero volume retires the loop. */
  loop(k: 'wind' | 'storm' | 'hum' | 'drone' | 'zipline' | 'sea' | 'machine', vol: number, p: Vec3 | null = null, tune = 1): void {
    const c = this.ctx; if (!c) return; let l = this.loops.get(k);
    if (!l) {
      if (vol <= 0.004) return; const g = c.createGain(); g.gain.value = 0; const stops: AudioScheduledSourceNode[] = []; let pan: PannerNode | undefined;
      const ns = (f: number, q: number, type: BiquadFilterType, lv: number, lfo = 0): void => { const s = c.createBufferSource(); s.buffer = this.brown; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const a = c.createGain(); a.gain.value = lv; s.connect(b); b.connect(a); a.connect(g); s.start(0, Math.random() * 3); stops.push(s); if (lfo) { const o = c.createOscillator(), d = c.createGain(); o.frequency.value = lfo; d.gain.value = f * 0.35; o.connect(d); d.connect(b.frequency); o.start(); stops.push(o); } };
      const os = (f: number, ty: OscillatorType, lv: number): void => { const s = c.createOscillator(); s.type = ty; s.frequency.value = f; const a = c.createGain(); a.gain.value = lv; s.connect(a); a.connect(g); s.start(); stops.push(s); };
      if (k === 'wind') { ns(420, 0.8, 'bandpass', 1.6, 0.13); ns(1400, 1.5, 'bandpass', 0.5, 0.21); } else if (k === 'storm') { ns(150, 0.7, 'lowpass', 1.6, 0.09); ns(900, 3, 'bandpass', 0.8, 0.31); os(55, 'sawtooth', 0.05); os(82.6, 'sine', 0.12); } else if (k === 'hum') { os(196, 'sine', 0.3); os(294.5, 'sine', 0.22); os(392.8, 'sine', 0.12); os(589, 'sine', 0.05); } else if (k === 'drone') { os(98, 'sawtooth', 0.12); os(147.4, 'triangle', 0.2); ns(700, 2, 'bandpass', 0.7, 7); } else if (k === 'zipline') { ns(2600, 6, 'bandpass', 1.3, 3); os(180, 'sawtooth', 0.04); } else if (k === 'sea') ns(500, 0.5, 'lowpass', 1.2, 0.12); else { os(61, 'sawtooth', 0.1); ns(260, 1.5, 'bandpass', 1.2, 0.7); }
      if (p) { pan = c.createPanner(); pan.panningModel = 'equalpower'; pan.refDistance = 4; pan.rolloffFactor = 1.4; g.connect(pan); pan.connect(this.amb); } else g.connect(this.amb);
      l = { gain: g, ...(pan ? { pan } : {}), stop: () => { for (const s of stops) try { s.stop(); } catch { /* already stopped */ } g.disconnect(); pan?.disconnect(); }, target: 0 }; this.loops.set(k, l);
    }
    l.target = vol * tune; if (p && l.pan) { const t = c.currentTime; l.pan.positionX.setTargetAtTime(p.x, t, 0.03); l.pan.positionY.setTargetAtTime(p.y, t, 0.03); l.pan.positionZ.setTargetAtTime(-p.z, t, 0.03); }
  }
  silence(): void { for (const l of this.loops.values()) l.target = 0; }

  // ------------------------------------------------------------ generative score

  setMood(m: AudioEngine['mood']): void { if (m === this.mood) return; this.mood = m; this.step = 0; if (this.ctx) this.musicT = this.ctx.currentTime + 0.1; }
  /** D-dorian themes built from plucks, breathy pads and a soft pulse, scheduled a little ahead. */
  private music(dt: number): void {
    const c = this.ctx; if (!c || this.mood === 'off' || settings.music <= 0.001) return; this.tl += dt; if (this.musicT < c.currentTime) this.musicT = c.currentTime + 0.05;
    const spb = { menu: 0.3, drop: 0.25, tense: 0.36, final: 0.27, off: 1 }[this.mood];
    while (this.musicT < c.currentTime + 0.35) { this.beat(this.musicT, this.step++, spb); this.musicT += spb; }
  }
  private beat(t: number, i: number, spb: number): void {
    const m = this.mood, D = [0, 2, 3, 5, 7, 9, 10], hz = (deg: number, oct: number): number => 146.83 * Math.pow(2, oct + Math.floor(deg / 7) + D[((deg % 7) + 7) % 7]! / 12);
    const bar = Math.floor(i / 8) % 8, s = i % 8, chords = m === 'menu' || m === 'drop' ? [0, 3, 6, 4, 0, 5, 3, 4] : [0, 0, 5, 5, 3, 3, 4, 4], root = chords[bar]!, rnd = (n: number): number => { const x = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
    const note = (f: number, at: number, len: number, v: number, ty: OscillatorType, cut: number): void => { const c = this.ctx!, o = c.createOscillator(), g = c.createGain(), b = c.createBiquadFilter(); o.type = ty; o.frequency.value = f; o.detune.value = (rnd(3) - 0.5) * 8; b.type = 'lowpass'; b.frequency.setValueAtTime(cut, at); b.frequency.exponentialRampToValueAtTime(cut * 0.35, at + len); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(v, at + (len > 1 ? 0.5 : 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, at + len); o.connect(b); b.connect(g); g.connect(this.mus); if (len < 1) { const w = this.ctx!.createGain(); w.gain.value = 0.25; g.connect(w); w.connect(this.verb); } o.start(at); o.stop(at + len + 0.05); };
    if (m === 'menu' || m === 'drop') {
      if (s === 0) for (const d of [0, 2, 4]) note(hz(root + d, 0), t, spb * 8.6, 0.05, 'sawtooth', 700);
      if (s === 0 || s === 5) note(hz(root, -1), t, spb * 2.6, 0.18, 'triangle', 500);
      const arp = [0, 2, 4, 7, 4, 2, 9, 4][s]!; if (rnd(1) < 0.86) note(hz(root + arp, 1), t, 0.5, 0.08 + rnd(2) * 0.04, 'triangle', 3200);
      if (bar % 2 === 1 && [0, 3, 6].includes(s)) note(hz(root + [4, 7, 9][s / 3]!, 1), t, 0.9, 0.09, 'sine', 4000);
      if (m === 'drop' && s % 2 === 0) this.thud(t, s % 4 === 0 ? 0.34 : 0.14);
    } else {
      if (s === 0) for (const d of [0, 4]) note(hz(root + d, -1), t, spb * 8.6, 0.06, 'sawtooth', 380);
      if (m === 'final' ? s % 2 === 0 : s === 0 || s === 3) this.thud(t, m === 'final' ? 0.3 : 0.18);
      if (rnd(1) < (m === 'final' ? 0.6 : 0.24)) note(hz(root + [0, 2, 4, 6][Math.floor(rnd(4) * 4)]!, m === 'final' ? 1 : 0), t, 0.45, 0.06, 'triangle', 1700);
    }
  }
  private thud(t: number, v: number): void { const c = this.ctx!, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(105, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(g); g.connect(this.mus); o.start(t); o.stop(t + 0.25); }
}
