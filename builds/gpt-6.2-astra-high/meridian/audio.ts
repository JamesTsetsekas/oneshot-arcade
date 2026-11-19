export class Sound {
  ctx?: AudioContext;
  motor?: OscillatorNode;
  volume?: GainNode;
  muted = false;
  radio = false;
  lastBeat = -1;
  beat(time: number) {
    if (!this.radio || this.muted || !this.ctx) return;
    let step = Math.floor(time * 3.4);
    if (step === this.lastBeat) return;
    this.lastBeat = step;
    let roots = [110, 87.31, 98, 82.4],
      root = roots[Math.floor(step / 8) % 4];
    if (step % 2 === 0) this.tone(root, 0.24, "sine");
    if (step % 4 === 0) this.tone(55, 0.12, "triangle");
    if (step % 8 === 3 || step % 8 === 5)
      this.tone(root * (step % 8 === 3 ? 3 : 3.75), 0.3);
    if (step % 2) this.tone(1660, 0.025, "sine");
  }
  start() {
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.motor = this.ctx.createOscillator();
        this.volume = this.ctx.createGain();
        this.volume.gain.value = 0;
        this.motor.type = "triangle";
        this.motor.connect(this.volume);
        this.volume.connect(this.ctx.destination);
        this.motor.start();
      }
      if (this.ctx.state === "suspended")
        void this.ctx.resume().catch(() => {});
    } catch {}
  }
  update(speed: number, vehicle: boolean) {
    if (!this.ctx || !this.motor || !this.volume) return;
    let t = this.ctx.currentTime;
    this.motor.frequency.setTargetAtTime(36 + Math.abs(speed) * 2.8, t, 0.09);
    this.volume.gain.setTargetAtTime(
      vehicle && !this.muted
        ? 0.013 + Math.min(0.021, Math.abs(speed) * 0.001)
        : 0,
      t,
      0.08,
    );
  }
  tone(f: number, d = 0.16, type: OscillatorType = "sine", delay = 0) {
    if (!this.ctx || this.muted) return;
    let t = this.ctx.currentTime + delay,
      o = this.ctx.createOscillator(),
      g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.048, t + 0.016);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t);
    o.stop(t + d + 0.01);
  }
  chime() {
    [400, 506, 635].forEach((f, i) => this.tone(f, 0.17, "sine", i * 0.075));
  }
}
