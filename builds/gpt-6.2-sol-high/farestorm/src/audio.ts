import type { Shift } from './sim.ts';

const bass = [46, 46, 0, 58, 43, 43, 0, 55, 41, 41, 53, 0, 48, 48, 55, 60];
const accents = [0, 0, 72, 0, 0, 70, 0, 65, 0, 0, 69, 0, 0, 67, 0, 72];
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

export class AudioDesk {
  private context?: AudioContext;
  private bus?: GainNode;
  private motor?: OscillatorNode;
  private engineGain?: GainNode;
  private slipGain?: GainNode;
  private noise?: AudioBuffer;
  private beatAt = 0;
  private beat = 0;
  private heard = 0;
  private shift?: Shift;
  private second = 60;
  private playing = false;
  muted = false;

  unlock() {
    if (!this.context) {
      try {
        const ctx = new AudioContext();
        this.context = ctx;
        this.bus = ctx.createGain();
        this.bus.gain.value = 0;
        const limiter = ctx.createDynamicsCompressor();
        this.bus.connect(limiter).connect(ctx.destination);
        const low = ctx.createBiquadFilter();
        low.type = 'lowpass';
        low.frequency.value = 230;
        this.motor = ctx.createOscillator();
        this.motor.type = 'sawtooth';
        this.motor.frequency.value = 42;
        this.engineGain = ctx.createGain();
        this.engineGain.gain.value = 0;
        this.motor.connect(low).connect(this.engineGain).connect(this.bus);
        this.motor.start();
        this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const samples = this.noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * .75;
        const tire = ctx.createBufferSource();
        tire.buffer = this.noise;
        tire.loop = true;
        const band = ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.value = 1400;
        band.Q.value = 1.4;
        this.slipGain = ctx.createGain();
        this.slipGain.gain.value = 0;
        tire.connect(band).connect(this.slipGain).connect(this.bus);
        tire.start();
      } catch { return; }
    }
    void this.context.resume().catch(() => {});
  }
  tick(shift: Shift, running: boolean) {
    const ctx = this.context;
    if (!ctx || !this.bus || !this.motor || !this.engineGain || !this.slipGain) return;
    const time = ctx.currentTime;
    const active = running && !this.muted;
    this.bus.gain.setTargetAtTime(this.muted ? 0 : running ? .53 : .16, time, .09);
    this.motor.frequency.setTargetAtTime(41 + shift.taxi.speed * 3.3 + (shift.pulse.active ? 16 : 0), time, .085);
    this.engineGain.gain.setTargetAtTime(active ? .042 + shift.taxi.speed * .0016 : 0, time, .085);
    this.slipGain.gain.setTargetAtTime(active ? Math.max(0, Math.abs(shift.taxi.slide) - .10) * .26 : 0, time, .055);
    if (shift !== this.shift) {
      this.shift = shift;
      this.heard = 0;
      this.second = 60;
    }
    if (active && !this.playing) {
      this.beatAt = time + .02;
      this.beat = 0;
    }
    this.playing = active;
    if (!active) return;
    if (this.beatAt < time - .24) this.beatAt = time;
    if (this.beatAt < time + .095) {
      const i = this.beat % 16;
      if (bass[i]) this.tone(hz(bass[i]), this.beatAt, .118, .105, 'triangle');
      if (accents[i]) {
        this.tone(hz(accents[i]), this.beatAt, .09, .04, 'square');
        this.tone(hz(accents[i] + 4), this.beatAt, .075, .023, 'triangle');
      }
      if (i % 4 === 0 || i === 10) this.tone(130, this.beatAt, .13, .18, 'sine', 46);
      if (i % 4 === 2) this.percussion(this.beatAt, 5000, .04, .05);
      if (i === 4 || i === 12) this.percussion(this.beatAt, 1900, .12, .11);
      this.beatAt += .123;
      this.beat++;
    }
    if (shift.notice && shift.notice.sequence !== this.heard) {
      this.heard = shift.notice.sequence;
      if (shift.notice.kind === 'fare') {
        [69, 73, 76, 81].forEach((n, i) => this.tone(hz(n), time + .075 * i, .22, .17, 'triangle'));
      } else if (shift.notice.kind === 'bad') {
        this.percussion(time, 510, .18, .2);
      } else {
        this.tone(shift.notice.kind === 'radio' ? 640 : 810, time, .10, .105, 'triangle', 910);
      }
    }
    const sec = Math.ceil(shift.clock);
    if (sec < 11 && sec !== this.second) this.tone(375 + (10 - sec) * 22, time, .11, .115, 'triangle');
    this.second = sec;
  }
  private tone(frequency: number, at: number, duration: number, volume: number, type: OscillatorType, end = frequency) {
    const ctx = this.context!, bus = this.bus!;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, at);
    osc.frequency.exponentialRampToValueAtTime(end, at + duration);
    gain.gain.setValueAtTime(.001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + .005);
    gain.gain.exponentialRampToValueAtTime(.001, at + duration);
    osc.connect(gain).connect(bus);
    osc.start(at);
    osc.stop(at + duration + .01);
  }
  private percussion(at: number, frequency: number, duration: number, volume: number) {
    const ctx = this.context!, bus = this.bus!;
    const sample = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    sample.buffer = this.noise!;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(.001, at + duration);
    sample.connect(filter).connect(gain).connect(bus);
    sample.start(at, .1, duration);
  }
  close() { if (this.context) void this.context.close(); }
}