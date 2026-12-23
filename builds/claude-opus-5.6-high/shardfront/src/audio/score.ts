/** Adaptive score: four stems generated live over a shared clock, blended by battle intensity. */
export type Mood = 'menu' | 'economy' | 'threat' | 'battle' | 'endgame';

const BPM = 88;
const STEP = 60 / BPM / 4;
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
/** Four-bar cycle, D Dorian with a borrowed chord. Roots and chord tones as MIDI numbers. */
const CHORDS = [[38, 57, 60, 65, 69], [34, 58, 62, 65, 70], [41, 57, 60, 64, 72], [36, 55, 60, 64, 67]];
const DARK = [[38, 57, 62, 65, 68], [39, 58, 63, 67, 70], [38, 57, 60, 65, 69], [33, 57, 61, 64, 67]];

export class Score {
  private readonly stems: Record<'pad' | 'pulse' | 'drums' | 'brass', GainNode>;
  private next = 0;
  private step = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private heat = 0;
  mood: Mood = 'menu';
  private readonly noise: AudioBuffer;
  private readonly echo: DelayNode;

  constructor(private readonly ctx: AudioContext, out: AudioNode) {
    const g = (v: number) => { const n = ctx.createGain(); n.gain.value = v; n.connect(out); return n; };
    this.stems = { pad: g(0.5), pulse: g(0), drums: g(0), brass: g(0) };
    this.echo = ctx.createDelay(1);
    this.echo.delayTime.value = STEP * 3;
    const fb = ctx.createGain();
    fb.gain.value = 0.38;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    this.echo.connect(fb).connect(this.echo);
    this.echo.connect(wet).connect(out);
    this.noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  start(): void { if (this.timer) return; this.next = this.ctx.currentTime + 0.1; this.timer = setInterval(() => this.pump(), 60); }
  stop(): void { if (this.timer) clearInterval(this.timer); this.timer = null; }

  /** `danger` is recent damage around the player, 0..1. Rises fast, falls slowly: no flapping. */
  intensity(danger: number, dt: number, playing: boolean, endgame: boolean): void {
    this.heat += (danger - this.heat) * (1 - Math.exp(-dt * (danger > this.heat ? 1.6 : 0.09)));
    let m: Mood = this.mood;
    if (!playing) m = 'menu';
    else if (m === 'menu') m = 'economy';
    else if (m === 'battle' || m === 'endgame') { if (this.heat < 0.3) m = 'threat'; else m = endgame ? 'endgame' : 'battle'; }
    else if (this.heat > 0.55) m = endgame ? 'endgame' : 'battle';
    else if (m === 'economy' && this.heat > 0.16) m = 'threat';
    else if (m === 'threat' && this.heat < 0.06) m = 'economy';
    if (m === this.mood) return;
    this.mood = m;
    const t = this.ctx.currentTime;
    const mix = { menu: [0.55, 0.12, 0, 0], economy: [0.5, 0.3, 0.1, 0], threat: [0.42, 0.42, 0.42, 0.1], battle: [0.3, 0.45, 0.72, 0.4], endgame: [0.4, 0.5, 0.8, 0.55] }[m];
    (['pad', 'pulse', 'drums', 'brass'] as const).forEach((k, i) => this.stems[k].gain.setTargetAtTime(mix[i], t, m === 'battle' || m === 'endgame' ? 0.6 : 2.2));
  }

  private pump(): void {
    if (this.ctx.state !== 'running') { this.next = this.ctx.currentTime + 0.1; return; }
    if (this.next < this.ctx.currentTime - 0.3) this.next = this.ctx.currentTime + 0.05;
    while (this.next < this.ctx.currentTime + 0.22) { this.play(this.step, this.next); this.next += STEP; this.step = (this.step + 1) % 256; }
  }

  private tone(to: AudioNode, type: OscillatorType, f: number, t: number, dur: number, a: number, r: number, vol: number, cut: number, sweep = 1): void {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const l = this.ctx.createBiquadFilter();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (sweep !== 1) o.frequency.exponentialRampToValueAtTime(f * sweep, t + dur);
    l.type = 'lowpass';
    l.frequency.value = cut;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.setTargetAtTime(0, t + dur, r);
    o.connect(l).connect(g).connect(to);
    o.start(t);
    o.stop(t + dur + r * 6);
  }
  private hit(t: number, lo: number, hi: number, dur: number, vol: number): void {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = Math.sqrt(lo * hi);
    f.Q.value = f.frequency.value / (hi - lo);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f).connect(g).connect(this.stems.drums);
    s.start(t);
    s.stop(t + dur);
  }

  private play(i: number, t: number): void {
    const s = i % 16;
    const bar = Math.floor(i / 16);
    const tense = this.mood === 'battle' || this.mood === 'endgame';
    const c = (tense ? DARK : CHORDS)[Math.floor(bar / 2) % 4];
    if (i % 32 === 0) for (const [k, m] of c.entries()) {
      this.tone(this.stems.pad, 'sawtooth', hz(m) * (1 + (k % 2 ? 0.002 : -0.002)), t, STEP * 27, 1.4, 1.1, k ? 0.06 : 0.12, k ? 620 : 240);
      if (k) this.tone(this.stems.pad, 'sine', hz(m + 12), t + k * 0.09, STEP * 24, 1.8, 1.2, 0.03, 3000);
    }
    // sparse bell motif, changes every eight bars
    const bell = [0, 6, 14, 22, 27][(i % 64) % 5];
    if (i % 32 === bell && (bar + s) % 3 !== 1) { const m = c[1 + ((bar * 3 + s) % 4)] + 12; this.tone(this.echo, 'sine', hz(m), t, 0.05, 0.004, 0.32, 0.09, 5000); this.tone(this.echo, 'sine', hz(m) * 2.76, t, 0.02, 0.002, 0.08, 0.025, 8000); }
    // pulse: arpeggiated plucks
    if ([0, 3, 6, 8, 11, 14].includes(s)) { const m = c[1 + ((s * 5 + bar) % 4)]; this.tone(this.stems.pulse, 'triangle', hz(m), t, 0.05, 0.004, 0.09, 0.2, 1700); }
    if (s % 4 === 0) this.tone(this.stems.pulse, 'square', hz(c[0]), t, 0.12, 0.005, 0.05, 0.12, 320);
    // drums
    if (s === 0 || s === 10 || (tense && s === 6)) this.tone(this.stems.drums, 'sine', 118, t, 0.11, 0.002, 0.07, 0.85, 900, 0.36);
    if (s === 4 || s === 12) { this.hit(t, 700, 3400, 0.16, 0.5); this.tone(this.stems.drums, 'triangle', 210, t, 0.05, 0.002, 0.04, 0.3, 1400, 0.6); }
    if (s % 2 === 0) this.hit(t, 6500, 11000, s % 4 === 2 ? 0.07 : 0.035, 0.16);
    if (tense && bar % 4 === 3 && s >= 12) this.hit(t, 240, 900, 0.14, 0.5);
    // brass swells
    if (i % 32 === 16) for (const m of [c[0] + 12, c[2], c[3]]) this.tone(this.stems.brass, 'sawtooth', hz(m), t, STEP * 9, 0.22, 0.3, 0.14, 1150);
    if (this.mood === 'endgame' && s % 8 === 4) this.tone(this.stems.brass, 'square', hz(c[0] + 24), t, 0.09, 0.005, 0.05, 0.12, 900);
  }
}
