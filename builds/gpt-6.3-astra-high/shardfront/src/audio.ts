import type { Match } from './sim'
export class Sound {
  ac?: AudioContext
  volume = 0.45
  music = 0.22
  last = -1
  note = 0
  limit = 0
  init() {
    try {
      this.ac ??= new AudioContext()
      void this.ac.resume()
    } catch {}
  }
  tone(
    f: number,
    to: number,
    d = 0.1,
    v = 0.13,
    type: OscillatorType = 'sine',
    delay = 0,
    pan = 0,
    music = false,
  ) {
    const ac = this.ac
    if (!ac || !this.volume) return
    const t = ac.currentTime + delay,
      o = ac.createOscillator(),
      gain = ac.createGain(),
      p = ac.createStereoPanner()
    o.type = type
    o.frequency.value = f
    o.frequency.exponentialRampToValueAtTime(to, t + d)
    gain.gain.value = 0.00001
    gain.gain.linearRampToValueAtTime(v * this.volume * (music ? this.music : 1), t + Math.min(d * 0.2, 0.35))
    gain.gain.exponentialRampToValueAtTime(0.00001, t + d)
    p.pan.value = pan
    o.connect(gain).connect(p).connect(ac.destination)
    o.start(t)
    o.stop(t + d)
  }
  ui(type = 'click') {
    if (type === 'bad') this.tone(190, 75, 0.24, 0.16, 'triangle')
    else if (type === 'end' || type === 'win') {
      for (let i = 0; i < 4; i++)
        this.tone(
          210,
          210 * 2 ** (((type === 'end' ? -1 : 1) * [0, 4, 7, 12][i]) / 12),
          1,
          0.23,
          'triangle',
          i * 0.18,
        )
    } else if (type === 'select') {
      this.tone(530, 870, 0.08)
      this.tone(900, 1100, 0.12, 0.07, 'sine', 0.05)
    } else {
      this.tone(720, 430, 0.082, 0.12, 'triangle')
      this.tone(950, 950, 0.072, 0.06, 'sine', 0.035)
    }
  }
  update(m: Match, x: number, z: number) {
    if (!this.ac || m.tick === this.last) return
    let budget = 4
    for (const q of m.fx) {
      if (q.t <= this.last || budget <= 0 || Math.hypot(q.x - x, q.z - z) > 32) continue
      const pan = Math.max(-1, Math.min(1, (q.x - x) / 24))
      if (q.type === 'fire') {
        this.tone(q.f ? 630 : 240, 50, 0.16, 0.13, q.f ? 'sine' : 'sawtooth', 0, pan)
        budget--
      }
      if (q.type === 'death') {
        this.tone(137, 25, 0.58, 0.34, 'sawtooth', 0, pan)
        budget--
      }
      if (q.type === 'pulse') this.tone(470, 920, 0.4, 0.15, 'sine', 0, pan)
    }
    if (m.alerts[0]?.t > this.last) {
      if (m.alerts[0].alarm) {
        this.tone(550, 480, 0.3, 0.17)
        this.tone(550, 480, 0.3, 0.17, 'sine', 0.29)
      } else this.tone(740, 860, 0.17, 0.075)
    }
    if (this.ac.currentTime > this.limit) {
      this.limit = this.ac.currentTime + 1.5
      const a = [110, 110, 87.31, 98, 110, 130.81, 87.31, 98][this.note++ % 8]
      this.tone(a, a, 4, 0.23, 'sine', 0, 0, true)
      this.tone(a * 1.5, a * 1.5, 3, 0.11, 'triangle', 0.2, 0.45, true)
      this.tone(a * 4, a * 4, 1.3, 0.12, 'sine', 0.57, -0.42, true)
      if (m.shots.length) this.tone(160, 42, 0.32, 0.3, 'triangle', 0, 0, true)
    }
    this.last = m.tick
  }
}
