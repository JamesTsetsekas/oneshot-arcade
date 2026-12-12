export class Sound {
  ctx?: AudioContext
  master?: GainNode
  motor?: OscillatorNode
  gain?: GainNode
  enabled = true
  beat = 0
  init() {
    if (!this.enabled) return
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    if (!window.AudioContext) return
    const ctx = (this.ctx = new AudioContext())
    const out = (this.master = ctx.createGain())
    out.gain.value = 0.39
    out.connect(ctx.destination)
    const tone = (this.motor = ctx.createOscillator())
    tone.type = 'triangle'
    tone.frequency.value = 65
    const gain = (this.gain = ctx.createGain())
    gain.gain.value = 0
    tone.connect(gain)
    gain.connect(out)
    tone.start()
  }
  note(hz: number, duration: number, delay = 0, wave: OscillatorType = 'sine', vol = 0.3, end = hz) {
    const c = this.ctx
    if (!c || !this.enabled) return
    const t = c.currentTime + delay,
      o = c.createOscillator(),
      v = c.createGain()
    o.type = wave
    o.frequency.setValueAtTime(hz, t)
    o.frequency.exponentialRampToValueAtTime(end, t + duration)
    v.gain.setValueAtTime(0.001, t)
    v.gain.linearRampToValueAtTime(vol, t + 0.016)
    v.gain.exponentialRampToValueAtTime(0.001, t + duration)
    o.connect(v)
    v.connect(this.master!)
    o.start(t)
    o.stop(t + duration)
  }
  play(id: string) {
    if (id === 'reward' || id === 'start')
      [392, 587, 784, 988]
        .slice(0, id === 'start' ? 2 : 4)
        .forEach((n, i) => this.note(n, 0.44, i * 0.096))
    else if (id === 'pulse') this.note(1190, 0.38, 0, 'triangle', 0.57, 76)
    else if (id === 'horn') {
      this.note(311, 0.54, 0, 'sawtooth', 0.12)
      this.note(392, 0.54, 0, 'sawtooth', 0.12)
    } else if (id === 'alert') {
      this.note(587, 0.32)
      this.note(440, 0.41, 0.19)
    } else this.note(id === 'crash' ? 179 : 93, 0.22, 0, 'sawtooth', 0.33, 35)
  }
  update(speed: number | null, paused: boolean, alert: number) {
    const c = this.ctx
    if (!c) return
    this.master!.gain.setTargetAtTime(this.enabled && !paused ? 0.42 : 0, c.currentTime, 0.043)
    this.gain!.gain.setTargetAtTime(speed === null ? 0 : 0.18, c.currentTime, 0.09)
    this.motor!.frequency.setTargetAtTime(49 + ((Math.abs(speed || 0) * 9) % 88), c.currentTime, 0.06)
    if (!paused && c.currentTime > this.beat) {
      if (alert) this.note(410, 0.71, 0, 'sine', 0.11, 814)
      else if (speed === null) {
        this.note(128, 2.5, 0, 'sine', 0.08)
        this.note(160, 2.6, 0.08, 'sine', 0.07)
      }
      this.beat = c.currentTime + (alert ? 1.12 : 21)
    }
  }
}
