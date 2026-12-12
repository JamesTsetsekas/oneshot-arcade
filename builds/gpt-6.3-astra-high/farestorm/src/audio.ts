import type { Sound, Game } from './game'
export class Mix {
  ctx?: AudioContext
  master?: GainNode
  engine?: OscillatorNode
  load?: GainNode
  noise?: AudioBuffer
  enabled = true
  music = true
  beat = 0
  next = 0
  init() {
    if (this.ctx) {
      void this.ctx.resume()
      return
    }
    const c = (this.ctx = new AudioContext())
    const gain = (this.master = c.createGain())
    gain.gain.value = this.enabled ? 0.34 : 0
    gain.connect(c.destination)
    const low = c.createBiquadFilter()
    low.frequency.value = 256
    low.connect(gain)
    this.load = c.createGain()
    this.load.gain.value = 0
    this.load.connect(low)
    this.engine = c.createOscillator()
    this.engine.type = 'sawtooth'
    this.engine.connect(this.load)
    this.engine.start()
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
    const d = this.noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  tone(
    hz: number,
    sec: number,
    vol: number,
    type: OscillatorType = 'sine',
    delay = 0,
    end = hz,
  ) {
    const c = this.ctx
    if (!c || !this.enabled) return
    const a = c.currentTime + delay,
      o = c.createOscillator(),
      g = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(hz, a)
    o.frequency.exponentialRampToValueAtTime(end, a + sec)
    g.gain.setValueAtTime(0.0001, a)
    g.gain.linearRampToValueAtTime(vol, a + 0.009)
    g.gain.exponentialRampToValueAtTime(0.0001, a + sec)
    o.connect(g)
    g.connect(this.master!)
    o.start(a)
    o.stop(a + sec)
  }
  hiss(v: number, d: number, f: number) {
    const c = this.ctx
    if (!c || !this.enabled) return
    const o = c.createBufferSource(),
      g = c.createGain(),
      b = c.createBiquadFilter()
    o.buffer = this.noise!
    b.type = 'bandpass'
    b.frequency.value = f
    g.gain.setValueAtTime(v, c.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + d)
    o.connect(b)
    b.connect(g)
    g.connect(this.master!)
    o.start()
    o.stop(c.currentTime + d)
  }
  play = (s: Sound) => {
    if (s === 'hit') {
      this.hiss(0.95, 0.39, 460)
      this.tone(146, 0.32, 0.6, 'triangle', 0, 29)
      return
    }
    if (s === 'boost') {
      this.hiss(0.53, 0.7, 1740)
      this.tone(109, 0.64, 0.3, 'sawtooth', 0, 620)
      return
    }
    const phrase = {
      win: [523, 659, 784, 1047],
      pickup: [660, 880, 988],
      fail: [440, 330, 220],
      start: [330, 494, 659],
      style: [880, 1175],
      end: [523, 440, 392, 523],
      warn: [660, 660],
    }[s]
    phrase.forEach((n, i) => this.tone(n, 0.28, 0.28, 'triangle', i * 0.085))
  }
  tick(g: Game, active: boolean) {
    const c = this.ctx
    if (!c) return
    const t = c.currentTime
    this.master!.gain.setTargetAtTime(this.enabled ? 0.34 : 0, t, 0.03)
    this.load!.gain.setTargetAtTime(
      active ? 0.078 + Math.min(1, g.speed / 100) * 0.056 : 0,
      t,
      0.06,
    )
    this.engine!.frequency.setTargetAtTime(
      46 + g.speed * 0.67 + (g.speed % 41) * 1.4 + g.taxi * 6,
      t,
      0.05,
    )
    if (!active || !this.enabled || t < this.next) return
    this.next = Math.max(t + 0.08, this.next + 0.119)
    if (g.skid) this.hiss(0.34, 0.25, 2370)
    if (!this.music) return
    const i = this.beat++ % 64,
      n = [110, 130.81, 87.31, 98][Math.floor(i / 16)]
    if (i % 4 === 0 || i % 16 === 11) this.tone(145, 0.22, 0.55, 'sine', 0, 38)
    if (i % 8 === 4) this.hiss(0.38, 0.21, 1500)
    if (i % 2 === 0) this.hiss(0.115, 0.085, 7400)
    if ([0, 3, 6, 8, 10, 13].includes(i % 16))
      this.tone(n * (i % 16 === 6 ? 1 : 0.5), 0.23, 0.31, 'triangle')
    if (i % 8 === 2 || i % 8 === 7) {
      for (const p of [2, 3, 4.75]) this.tone(n * p, 0.147, 0.064, 'square')
    }
    if (i >= 32 && i % 2 === 1)
      this.tone(
        440 * [1, 1.5, 1.2, 1, 1.78, 2, 1.5, 1.33][(i >> 1) % 8],
        0.17,
        0.11,
        'triangle',
      )
  }
}
