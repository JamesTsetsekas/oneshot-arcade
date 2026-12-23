import { DEFS } from '../faction-data';
import type { Settings } from '../persistence/types';
import type { View, World } from '../renderer/views';
import type { SimEvent } from '../simulation-core/state';
import { Score } from './score';
import { RATE, render, SOUNDS, voice, type VoiceKind } from './synth';

type Bus = 'sfx' | 'voice' | 'ui' | 'music';
export const MAX_SPATIAL = 32;
const MAX_UI = 8;

interface Playing { end: number; name: string; loud: number; node: AudioBufferSourceNode }

/** Thin mixer over Web Audio: buses, pooled and limited spatial voices, music. */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private buses!: Record<Bus, GainNode>;
  private buffers = new Map<string, AudioBuffer>();
  private playing: Playing[] = [];
  private uiPlaying: Playing[] = [];
  private lastAt = new Map<string, number>();
  private score: Score | null = null;
  private danger = 0;
  private muted = false;
  /** listener: camera ground position and height */
  ear = { x: 80, z: 80, h: 40, yaw: 0 };
  /** set when the browser refuses audio */
  failed = false;

  constructor(private readonly settings: () => Settings) {}

  /** Must be called from a user gesture the first time. */
  unlock(): void {
    if (this.failed) return;
    if (this.ctx) { if (this.ctx.state === 'suspended' && !this.muted) void this.ctx.resume().catch(() => {}); return; }
    try {
      const ctx = new AudioContext({ latencyHint: 'interactive' });
      this.ctx = ctx;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 5;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;
      this.master = ctx.createGain();
      this.master.connect(comp).connect(ctx.destination);
      const bus = () => { const g = ctx.createGain(); g.connect(this.master); return g; };
      this.buses = { sfx: bus(), voice: bus(), ui: bus(), music: bus() };
      this.applySettings();
      this.score = new Score(ctx, this.buses.music);
      this.score.start();
      void ctx.resume().catch(() => {});
    } catch { this.failed = true; }
  }
  get running(): boolean { return this.ctx?.state === 'running'; }
  get mood(): string { return this.score?.mood ?? 'off'; }
  get voices(): number { return this.playing.length; }

  applySettings(): void {
    if (!this.ctx) return;
    const s = this.settings();
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : s.master, t, 0.05);
    this.buses.sfx.gain.setTargetAtTime(s.sfx, t, 0.05);
    this.buses.voice.gain.setTargetAtTime(s.voice, t, 0.05);
    this.buses.ui.gain.setTargetAtTime(s.ui, t, 0.05);
    this.buses.music.gain.setTargetAtTime(s.music * 0.8, t, 0.05);
  }
  /** Hidden tab: stop the audio clock entirely. */
  suspend(on: boolean): void {
    this.muted = on;
    if (!this.ctx) return;
    if (on) void this.ctx.suspend().catch(() => {}); else void this.ctx.resume().catch(() => {});
    this.applySettings();
  }

  private buffer(key: string, make: () => Float32Array): AudioBuffer {
    let b = this.buffers.get(key);
    if (!b) {
      const d = make();
      b = this.ctx!.createBuffer(1, d.length, RATE);
      b.getChannelData(0).set(d);
      this.buffers.set(key, b);
    }
    return b;
  }
  private sound(name: string): { b: AudioBuffer; level: number } | null {
    const s = SOUNDS[name];
    if (!s) return null;
    const n = Math.floor(Math.random() * s[3]);
    const b = this.buffer(`${name}.${n}`, () => render(s[0], s[1](1 + (n - (s[3] - 1) / 2) * 0.09), n * 97 + name.length * 13 + name.charCodeAt(0)));
    return { b, level: s[2] };
  }

  private launch(b: AudioBuffer, bus: Bus, gain: number, pan: number, rate: number): AudioBufferSourceNode {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = gain;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    src.connect(g).connect(p).connect(this.buses[bus]);
    src.start();
    return src;
  }

  ui(name: string, minGap = 0.04): void {
    if (!this.ctx || !this.running) return;
    const t = this.ctx.currentTime;
    if (t - (this.lastAt.get(name) ?? -9) < minGap) return;
    this.uiPlaying = this.uiPlaying.filter((q) => q.end > t);
    if (this.uiPlaying.length >= MAX_UI) return;
    const s = this.sound(name);
    if (!s) return;
    this.lastAt.set(name, t);
    this.uiPlaying.push({ end: t + s.b.duration, name, loud: 1, node: this.launch(s.b, 'ui', s.level, 0, 1) });
  }

  /** Positional sound. Quiet and distant requests lose to loud and near ones when voices run out. */
  at(name: string, x: number, z: number, scale = 1, bus: Bus = 'sfx', buf?: { b: AudioBuffer; level: number }): void {
    if (!this.ctx || !this.running) return;
    const e = this.ear;
    const c = Math.cos(e.yaw);
    const s = Math.sin(e.yaw);
    const rx = (x - e.x) * c - (z - e.z) * s;
    const rz = (x - e.x) * s + (z - e.z) * c;
    const d = Math.hypot(rx, rz, e.h * 0.35);
    const reach = 26 + e.h * 0.9;
    const gain = scale * Math.max(0, 1 - d / reach) ** 1.5;
    if (gain < 0.02) return;
    const t = this.ctx.currentTime;
    if (t - (this.lastAt.get(name) ?? -9) < 0.028) return;
    this.playing = this.playing.filter((q) => q.end > t);
    if (this.playing.filter((q) => q.name === name).length >= 5) return;
    if (this.playing.length >= MAX_SPATIAL) {
      let q = this.playing[0];
      for (const p of this.playing) if (p.loud < q.loud) q = p;
      if (q.loud >= gain) return;
      try { q.node.stop(); } catch { /* already ended */ }
      this.playing.splice(this.playing.indexOf(q), 1);
    }
    const snd = buf ?? this.sound(name);
    if (!snd) return;
    this.lastAt.set(name, t);
    const node = this.launch(snd.b, bus, gain * snd.level, Math.max(-0.85, Math.min(0.85, rx / (reach * 0.6))), 0.95 + Math.random() * 0.1);
    this.playing.push({ end: t + snd.b.duration, name, loud: gain, node });
  }

  /** Unit answer. Globally rate limited so a busy player is not chattered at. */
  speak(v: View | null, kind: VoiceKind, gap = 0.32): void {
    if (!this.ctx || !this.running || !v?.def || v.def.kind !== 'unit') return;
    const t = this.ctx.currentTime;
    if (t - (this.lastAt.get('speech') ?? -9) < gap) return;
    this.lastAt.set('speech', t);
    const d = v.def;
    const take = Math.floor(Math.random() * 3);
    const b = this.buffer(`v.${d.id}.${kind}.${take}`, () => voice(d.faction === 'chorus', d.idx, d.radius, kind, take));
    this.at(`v.${d.id}`, v.x, v.z, 1.15, 'voice', { b, level: 0.55 });
  }

  event(e: SimEvent, w: World): void {
    const d = e.type !== undefined && e.type >= 0 ? DEFS[e.type] : undefined;
    const target = e.id ? w.views.get(e.id) : undefined;
    switch (e.k) {
      case 'shot': if (d) this.at(d.id, e.x, e.z); break;
      case 'melee': if (d) this.at(d.id, e.x, e.z); break;
      case 'hit': {
        const td = target?.def;
        this.at(td?.kind === 'structure' || !td ? 'hitWall' : td.tags.includes('mech') ? 'hitMetal' : 'hitFlesh', e.x, e.z);
        if (target && w.mine(target)) {
          this.danger = Math.min(1, this.danger + 0.05);
          if (td?.kind === 'unit' && target.hp < target.maxHp * 0.6) { const t = this.ctx?.currentTime ?? 0; if (t - (this.lastAt.get('bark') ?? -9) > 7) { this.lastAt.set('bark', t); this.speak(target, 'hurt', 1.5); } }
        } else this.danger = Math.min(1, this.danger + 0.012);
        break;
      }
      case 'shield': this.at('shield', e.x, e.z); break;
      case 'blast': this.at('blast', e.x, e.z); break;
      case 'erupt': this.at('erupt', e.x, e.z); break;
      case 'death': this.at(!d || d.kind === 'structure' || d.tags.includes('massive') ? 'dieBig' : d.faction === 'helix' ? 'dieHelix' : 'dieChorus', e.x, e.z); break;
      case 'place': this.at(d?.faction === 'chorus' ? 'placeChorus' : 'placeHelix', e.x, e.z); break;
      case 'deposit': this.at('deposit', e.x, e.z, 0.8); break;
      case 'cast': if (e.s && SOUNDS[e.s]) this.at(e.s, e.x, e.z); break;
      case 'rootstep': this.at('rootstep', e.x, e.z); break;
      case 'deploy': this.at('emplace', e.x, e.z, 0.7); break;
      case 'pod': this.ui('pod'); break;
      case 'pulse': this.ui('pulse'); break;
    }
  }

  /** Ambient work sounds and music, once per frame. */
  frame(dt: number, w: World | null, playing: boolean): void {
    if (!this.ctx) return;
    this.danger = Math.max(0, this.danger - dt * 0.14);
    this.score?.intensity(this.danger, dt, playing, w?.hud?.endgame ?? false);
    if (!w || !playing || w.paused || Math.random() > dt * 7) return;
    // One random working unit makes a sound; many workers simply get picked more often.
    const busy: View[] = [];
    for (const v of w.views.values()) if (v.def?.worker && v.flags & 192) busy.push(v);
    if (!busy.length) return;
    const v = busy[Math.floor(Math.random() * busy.length)];
    this.at(v.flags & 64 ? (v.def!.faction === 'helix' ? 'mineHelix' : 'mineChorus') : 'weldLoop', v.x, v.z);
  }
}
